import { randomInt } from "node:crypto";
import { and, asc, desc, eq, getTableColumns, gte, inArray, lt, sql } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db/client";
import { addresses, deliveries, deliverySlots, deliveryZones, farms, listings, orderEvents, orderItems, orders, products, restaurants } from "@/db/schema";
import { describeDeliveryDate, istDate, nextRouteDate } from "@/lib/delivery-date";
import { formatPaise, priceOrder, unitPricePaise } from "@/lib/pricing";
import { DomainError } from "./errors";
import { createPayoutsForOrder } from "./payouts";
import { deliveryIsOpen } from "./partners";
import { slotIsOpen } from "./slots";
import { farmsIn, ordersIn, worldOf, type World } from "./world";

/** A fresh 4-digit handover code, like "0427". The buyer reads it out when the order arrives. */
export function generateDeliveryCode(): string {
    return String(randomInt(0, 10_000)).padStart(4, "0");
}

/** Whether an order has a handover code, without revealing it: older orders may not. */
const hasDeliveryCode = () => sql<boolean>`${orders.deliveryCode} is not null`.as("has_delivery_code");

// Order columns without the handover code, for every view except the buyer's own.
const { deliveryCode: _hiddenCode, ...orderColumnsWithoutCode } = getTableColumns(orders);
void _hiddenCode;

export const placeOrderSchema = z
    .object({
        buyerId: z.string().min(1),
        buyerType: z.enum(["restaurant", "household"]),
        restaurantId: z.string().min(1).optional(),
        deliveryAddressId: z.string().min(1),
        deliverySlotId: z.string().min(1).optional(),
        paymentMethod: z.enum(["cash_on_delivery", "online", "credit"]).default("cash_on_delivery"),
        notes: z.string().trim().max(500).optional(),
        items: z
            .array(z.object({ listingId: z.string().min(1), quantity: z.number().int().positive() }))
            .min(1)
            .max(50),
        /** What the buyer saw as the total. If prices moved since, they get to look again before ordering. */
        expectedTotalPaise: z.number().int().nonnegative().optional(),
    })
    .superRefine((value, ctx) => {
        if (value.buyerType === "restaurant" && !value.restaurantId) {
            ctx.addIssue({ code: "custom", path: ["restaurantId"], message: "Restaurant orders need a restaurant." });
        }
        // Pay later was retired in Dec 2026 (Google Play treats it as a financial feature). Earlier unpaid
        // pay-later orders can still be collected, but no new order can use it.
        if (value.paymentMethod === "credit") {
            ctx.addIssue({ code: "custom", path: ["paymentMethod"], message: "Orders are paid on delivery." });
        }
        if (value.buyerType === "household" && !value.deliverySlotId) {
            ctx.addIssue({ code: "custom", path: ["deliverySlotId"], message: "Home delivery needs a delivery slot." });
        }
        const ids = value.items.map((item) => item.listingId);
        if (new Set(ids).size !== ids.length) {
            ctx.addIssue({ code: "custom", path: ["items"], message: "Each listing can appear only once." });
        }
    });
export type PlaceOrderInput = z.input<typeof placeOrderSchema>;

/**
 * Places a restaurant or home-delivery order in one transaction:
 * checks ownership, stock, minimums and slot capacity, prices it, reserves stock and the slot,
 * and schedules a delivery.
 */
export async function placeOrder(db: Database, input: PlaceOrderInput, now = new Date()) {
    const data = placeOrderSchema.parse(input);
    const world = worldOf(data.buyerId);
    if (!(await deliveryIsOpen(db, world))) {
        throw new DomainError("not_open_yet", "Orders open as soon as a delivery partner joins in your area. Your basket is saved.");
    }

    return db.transaction(async (tx) => {
        const [address] = await tx.select().from(addresses).where(eq(addresses.id, data.deliveryAddressId));
        if (!address || address.userId !== data.buyerId) {
            throw new DomainError("not_found", "Delivery address not found.");
        }

        if (data.buyerType === "restaurant") {
            const [restaurant] = await tx.select().from(restaurants).where(eq(restaurants.id, data.restaurantId!));
            if (!restaurant || restaurant.ownerId !== data.buyerId) {
                throw new DomainError("forbidden", "You can only order for your own restaurant.");
            }
            if (!address.zoneId) throw new DomainError("slot_wrong_zone", "We don't deliver to that PIN code yet.");
        }

        let zone: typeof deliveryZones.$inferSelect | null = null;
        let deliveryDate = nextRouteDate(now);
        if (data.buyerType === "household") {
            const [slot] = await tx.select().from(deliverySlots).where(eq(deliverySlots.id, data.deliverySlotId!));
            if (!slot || slot.sample !== (world === "sample")) throw new DomainError("not_found", "Delivery slot not found.");
            if (!slotIsOpen(slot, now)) throw new DomainError("slot_passed", "Orders for that slot have closed. Pick a later one.");
            if (!address.zoneId || slot.zoneId !== address.zoneId) {
                throw new DomainError("slot_wrong_zone", "That delivery slot doesn't cover this address.");
            }
            const reserved = await tx
                .update(deliverySlots)
                .set({ booked: sql`${deliverySlots.booked} + 1` })
                .where(and(eq(deliverySlots.id, slot.id), lt(deliverySlots.booked, deliverySlots.capacity)))
                .returning({ id: deliverySlots.id });
            if (reserved.length === 0) throw new DomainError("slot_full", "That delivery slot is full.");
            [zone] = await tx.select().from(deliveryZones).where(eq(deliveryZones.id, address.zoneId));
            deliveryDate = istDate(slot.startsAt);
        }

        const rows = await tx
            .select({ listing: listings })
            .from(listings)
            .innerJoin(farms, eq(listings.farmId, farms.id))
            .where(and(inArray(listings.id, data.items.map((item) => item.listingId)), farmsIn(world)));
        const byId = new Map(rows.map(({ listing }) => [listing.id, listing]));

        const lines = data.items.map((item) => {
            const listing = byId.get(item.listingId);
            if (!listing || listing.status !== "active" || listing.hiddenAt) {
                throw new DomainError("listing_unavailable", listing ? `${listing.title} is no longer available.` : "One of the items is no longer available.");
            }
            if (listing.availableFrom > deliveryDate) {
                throw new DomainError("not_ready_yet", `${listing.title} is harvested from ${describeDeliveryDate(listing.availableFrom, now)}. Pick a later delivery, or take it out of this order.`);
            }
            const minimum =
                data.buyerType === "restaurant" ? listing.minOrderRestaurant : listing.minOrderHousehold;
            if (item.quantity < minimum) {
                throw new DomainError("below_minimum", `${listing.title}: minimum order is ${minimum}.`);
            }
            if (item.quantity > listing.quantityAvailable) {
                throw new DomainError("out_of_stock", `${listing.title}: only ${listing.quantityAvailable} left.`);
            }
            return { listing, quantity: item.quantity };
        });

        // Reserve stock with a guarded update so two buyers can't both take the last units.
        for (const { listing, quantity } of lines) {
            const updated = await tx
                .update(listings)
                .set({
                    quantityAvailable: sql`${listings.quantityAvailable} - ${quantity}`,
                    status: sql`case when ${listings.quantityAvailable} - ${quantity} = 0 then 'sold_out'::listing_status else ${listings.status} end`,
                })
                .where(and(eq(listings.id, listing.id), gte(listings.quantityAvailable, quantity)))
                .returning({ id: listings.id });
            if (updated.length === 0) {
                throw new DomainError("out_of_stock", `${listing.title}: not enough stock left.`);
            }
        }

        const totals = priceOrder(
            lines.map(({ listing, quantity }) => ({ basePricePaise: listing.basePricePaise, quantity })),
            data.buyerType,
            zone
        );
        if (data.expectedTotalPaise !== undefined && data.expectedTotalPaise !== totals.totalPaise) {
            throw new DomainError("price_changed", `A price changed while you were shopping. The new total is ${formatPaise(totals.totalPaise)}.`);
        }

        const [order] = await tx
            .insert(orders)
            .values({
                buyerId: data.buyerId,
                buyerType: data.buyerType,
                restaurantId: data.restaurantId,
                deliveryAddressId: address.id,
                deliverySlotId: data.deliverySlotId,
                deliveryDate,
                paymentMethod: data.paymentMethod,
                notes: data.notes,
                deliveryCode: generateDeliveryCode(),
                ...totals,
            })
            .returning();

        await tx.insert(orderItems).values(
            lines.map(({ listing, quantity }) => ({
                orderId: order.id,
                listingId: listing.id,
                quantity,
                basePricePaise: listing.basePricePaise,
                unitPricePaise: unitPricePaise(listing.basePricePaise, data.buyerType),
            }))
        );

        await tx.insert(deliveries).values({ orderId: order.id });
        await tx.insert(orderEvents).values({ orderId: order.id, status: "pending", actorId: data.buyerId, at: now });

        return order;
    });
}

const timelineEvents = { columns: { status: true, at: true }, orderBy: asc(orderEvents.at) } as const;

export async function getOrdersForBuyer(db: Database, buyerId: string) {
    return db.query.orders.findMany({
        where: eq(orders.buyerId, buyerId),
        orderBy: desc(orders.createdAt),
        limit: 50,
        with: { items: { with: { listing: true } }, delivery: true, deliverySlot: true, events: timelineEvents },
    });
}

/**
 * One of the buyer's own orders with everything its tracking page shows: the timeline, the
 * address, the slot and each item's farm. Another buyer's order reads as not found.
 */
export async function getOrderForBuyer(db: Database, buyerId: string, orderId: string) {
    const order = await db.query.orders.findFirst({
        where: and(eq(orders.id, orderId), eq(orders.buyerId, buyerId)),
        with: {
            items: { with: { listing: { with: { product: true, farm: { columns: { name: true, district: true } } } } } },
            deliveryAddress: true,
            deliverySlot: true,
            delivery: { columns: { pickedUpAt: true, deliveredAt: true } },
            events: timelineEvents,
        },
    });
    return order ?? null;
}

/** Orders that include at least one of this farmer's listings, with only that farmer's lines. */
export async function getOrdersForFarmer(db: Database, farmerId: string) {
    const rows = await db
        .select({ order: orderColumnsWithoutCode, item: orderItems, listing: listings })
        .from(orderItems)
        .innerJoin(orders, eq(orderItems.orderId, orders.id))
        .innerJoin(listings, eq(orderItems.listingId, listings.id))
        .innerJoin(farms, eq(listings.farmId, farms.id))
        .where(eq(farms.ownerId, farmerId))
        .orderBy(desc(orders.createdAt));

    type FarmerOrder = Omit<typeof orders.$inferSelect, "deliveryCode">;
    const grouped = new Map<string, { order: FarmerOrder; lines: { item: typeof orderItems.$inferSelect; listing: typeof listings.$inferSelect }[] }>();
    for (const { order, item, listing } of rows) {
        const entry = grouped.get(order.id) ?? { order, lines: [] };
        entry.lines.push({ item, listing });
        grouped.set(order.id, entry);
    }
    return [...grouped.values()];
}

/**
 * What a farmer has to harvest and pack for one delivery day: the open orders' quantities per listing,
 * so they pick to order instead of guessing (Ninjacart's pre-harvest model).
 */
export async function getHarvestList(db: Database, farmerId: string, deliveryDate: string) {
    return db
        .select({
            listingId: listings.id,
            title: listings.title,
            unit: products.unit,
            quantity: sql<number>`sum(${orderItems.quantity})::int`,
            orders: sql<number>`count(distinct ${orders.id})::int`,
            earningsPaise: sql<number>`sum(${orderItems.quantity} * ${orderItems.basePricePaise})::int`,
        })
        .from(orderItems)
        .innerJoin(orders, eq(orderItems.orderId, orders.id))
        .innerJoin(listings, eq(orderItems.listingId, listings.id))
        .innerJoin(products, eq(listings.productId, products.id))
        .innerJoin(farms, eq(listings.farmId, farms.id))
        .where(
            and(
                eq(farms.ownerId, farmerId),
                eq(orders.deliveryDate, deliveryDate),
                inArray(orders.status, ["pending", "confirmed"])
            )
        )
        .groupBy(listings.id, listings.title, products.unit)
        .orderBy(listings.title);
}

/** The delivery partner's board: everything in their world not yet delivered or cancelled. */
export async function getOpenOrders(db: Database, world: World) {
    return db.query.orders.findMany({
        columns: { deliveryCode: false },
        extras: { hasDeliveryCode: hasDeliveryCode() },
        where: and(inArray(orders.status, ["pending", "confirmed", "out_for_delivery"]), ordersIn(world)),
        orderBy: [asc(orders.deliveryDate), desc(orders.createdAt)],
        with: {
            restaurant: true,
            deliveryAddress: true,
            deliverySlot: true,
            items: { with: { listing: true } },
            delivery: true,
        },
    });
}

const allowedTransitions: Record<string, string[]> = {
    pending: ["confirmed", "cancelled"],
    confirmed: ["out_for_delivery", "cancelled"],
    out_for_delivery: ["delivered"],
    delivered: [],
    cancelled: [],
};

export const orderStatusSchema = z.enum(["pending", "confirmed", "out_for_delivery", "delivered", "cancelled"]);

/** Moves an order along pending → confirmed → out_for_delivery → delivered, keeping its delivery in step. */
export async function updateOrderStatus(
    db: Database,
    orderId: string,
    next: z.infer<typeof orderStatusSchema>,
    brokerId?: string,
    options: {
        onlyFrom?: z.infer<typeof orderStatusSchema>[];
        /** The code the buyer read out. When set to check, an order with a code is only delivered if it matches. */
        handover?: { code: string | undefined };
        /** Who made the change, for the order's timeline. Defaults to the delivery partner. */
        actorId?: string;
    } = {}
) {
    orderStatusSchema.parse(next);
    return db.transaction(async (tx) => {
        // Lock the row so two people can't move the same order at once.
        const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
        if (!order) throw new DomainError("not_found", "Order not found.");
        if (options.onlyFrom && !options.onlyFrom.includes(order.status)) {
            throw new DomainError("invalid_transition", "This order is already on its way and can't be cancelled here.");
        }
        if (!allowedTransitions[order.status].includes(next)) {
            throw new DomainError("invalid_transition", `Can't move an order from ${order.status} to ${next}.`);
        }
        if (next === "delivered" && options.handover && order.deliveryCode && options.handover.code?.trim() !== order.deliveryCode) {
            throw new DomainError("wrong_delivery_code", "That code doesn't match. Ask the buyer for the 4-digit code on their order.");
        }

        if (next === "cancelled") {
            const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
            for (const item of items) {
                await tx
                    .update(listings)
                    .set({
                        quantityAvailable: sql`${listings.quantityAvailable} + ${item.quantity}`,
                        status: sql`case when ${listings.status} = 'sold_out' then 'active'::listing_status else ${listings.status} end`,
                    })
                    .where(eq(listings.id, item.listingId));
            }
            if (order.deliverySlotId) {
                await tx
                    .update(deliverySlots)
                    .set({ booked: sql`greatest(${deliverySlots.booked} - 1, 0)` })
                    .where(eq(deliverySlots.id, order.deliverySlotId));
            }
        }

        const now = new Date();
        const delivery =
            next === "confirmed"
                ? { brokerId: brokerId ?? null }
                : next === "out_for_delivery"
                  ? { status: "in_transit" as const, pickedUpAt: now }
                  : next === "delivered"
                    ? { status: "delivered" as const, deliveredAt: now }
                    : next === "cancelled"
                      ? { status: "failed" as const }
                      : null;
        if (delivery) await tx.update(deliveries).set(delivery).where(eq(deliveries.orderId, orderId));
        if (next === "delivered") await createPayoutsForOrder(tx, orderId, now);

        const paid = next === "delivered" && order.paymentMethod === "cash_on_delivery";
        const [updated] = await tx
            .update(orders)
            .set({ status: next, ...(paid ? { paymentStatus: "paid" as const } : {}) })
            .where(eq(orders.id, orderId))
            .returning();
        await tx.insert(orderEvents).values({ orderId, status: next, actorId: options.actorId ?? brokerId ?? null, at: now });
        return updated;
    });
}

/** A buyer can cancel their own order until it's confirmed for delivery. */
export async function cancelOrderAsBuyer(db: Database, buyerId: string, orderId: string) {
    const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
    if (!order || order.buyerId !== buyerId) throw new DomainError("not_found", "Order not found.");
    return updateOrderStatus(db, orderId, "cancelled", undefined, { onlyFrom: ["pending"], actorId: buyerId });
}

const brokerSteps = ["confirmed", "out_for_delivery", "delivered", "cancelled"] as const;

/**
 * The delivery partner confirms, dispatches, delivers or cancels an order. Marking it delivered
 * needs the buyer's 4-digit code, so an order can't be closed without reaching the buyer.
 */
export async function advanceOrderAsBroker(
    db: Database,
    brokerId: string,
    orderId: string,
    next: (typeof brokerSteps)[number],
    code?: string
) {
    z.enum(brokerSteps).parse(next);
    const [order] = await db.select({ buyerId: orders.buyerId, status: orders.status, code: orders.deliveryCode }).from(orders).where(eq(orders.id, orderId));
    // An order from the other world doesn't exist as far as this delivery partner is concerned.
    if (!order || worldOf(order.buyerId) !== worldOf(brokerId)) throw new DomainError("not_found", "Order not found.");
    if (next === "delivered" && order.status === "out_for_delivery" && order.code) await spendCodeTry(db, orderId);
    return updateOrderStatus(db, orderId, next, brokerId, { handover: { code } });
}

export const CODE_TRIES = 5;
export const CODE_WINDOW_MINUTES = 15;

/**
 * Spends one try at an order's delivery code. Five in 15 minutes is plenty for a misheard digit and far
 * too few to guess one of 10,000 codes. The count is kept outside the delivery's own transaction, which
 * rolls back on a wrong code, and it goes up before the code is checked, so trying many at once doesn't help.
 */
async function spendCodeTry(db: Database, orderId: string, now = new Date()) {
    const windowStart = new Date(now.getTime() - CODE_WINDOW_MINUTES * 60_000);
    const fresh = sql`(${orders.codeTriesSince} is null or ${orders.codeTriesSince} <= ${windowStart})`;
    const spent = await db
        .update(orders)
        .set({
            codeTries: sql`case when ${fresh} then 1 else ${orders.codeTries} + 1 end`,
            codeTriesSince: sql`case when ${fresh} then ${now} else ${orders.codeTriesSince} end`,
        })
        .where(and(eq(orders.id, orderId), sql`(${fresh} or ${orders.codeTries} < ${CODE_TRIES})`))
        .returning({ id: orders.id });
    if (spent.length === 0) {
        throw new DomainError("wrong_delivery_code", `Too many wrong codes. Ask the buyer to open the order in their app, and try again in ${CODE_WINDOW_MINUTES} minutes.`);
    }
}

/** The codes for open sample orders, so someone looking around can finish a delivery alone. Always empty for real ones. */
export async function getSampleCodes(db: Database, world: World): Promise<Record<string, string>> {
    if (world !== "sample") return {};
    const rows = await db
        .select({ id: orders.id, code: orders.deliveryCode })
        .from(orders)
        .where(and(ordersIn("sample"), inArray(orders.status, ["pending", "confirmed", "out_for_delivery"])));
    return Object.fromEntries(rows.flatMap((row) => (row.code ? [[row.id, row.code]] : [])));
}

/**
 * One tap for a whole run: confirms every pending order for a delivery day, or sends every
 * confirmed one out once the farm pickups are done. Returns how many orders moved.
 */
export async function advanceRunAsBroker(
    db: Database,
    brokerId: string,
    deliveryDate: string,
    next: "confirmed" | "out_for_delivery"
) {
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(deliveryDate);
    const from = next === "confirmed" ? "pending" : "confirmed";
    const due = await db
        .select({ id: orders.id })
        .from(orders)
        .where(and(eq(orders.deliveryDate, deliveryDate), eq(orders.status, from), ordersIn(worldOf(brokerId))));
    let moved = 0;
    for (const { id } of due) {
        // Each order moves in its own transaction; one that changed meanwhile is skipped, not fatal.
        try {
            await updateOrderStatus(db, id, next, brokerId, { onlyFrom: [from] });
            moved += 1;
        } catch (error) {
            if (!(error instanceof DomainError)) throw error;
        }
    }
    return moved;
}

const OPEN_OR_DONE = ["pending", "confirmed", "out_for_delivery", "delivered"] as const;

/**
 * Everything on one delivery day's run: each order with its buyer, address, slot and items, and
 * each item's farm and pickup address. Cancelled orders are left out. The handover code is not
 * included; only the buyer sees it.
 */
export async function getDeliveryRun(db: Database, deliveryDate: string, world: World) {
    return db.query.orders.findMany({
        columns: { deliveryCode: false },
        extras: { hasDeliveryCode: hasDeliveryCode() },
        where: and(eq(orders.deliveryDate, deliveryDate), inArray(orders.status, [...OPEN_OR_DONE]), ordersIn(world)),
        orderBy: asc(orders.createdAt),
        with: {
            // The number the buyer gave at checkout, so the delivery partner can call about a drop.
            buyer: { columns: { name: true, phone: true } },
            restaurant: { columns: { name: true } },
            deliveryAddress: true,
            deliverySlot: true,
            items: {
                with: {
                    listing: {
                        columns: { id: true, title: true },
                        with: { product: { columns: { unit: true } }, farm: { columns: { id: true, name: true, district: true }, with: { address: true } } },
                    },
                },
            },
        },
    });
}

/** Delivery days that still have orders to move, earliest first, with how many are open on each. */
export async function getRunDates(db: Database, world: World) {
    return db
        .select({ date: orders.deliveryDate, open: sql<number>`count(*)::int` })
        .from(orders)
        .where(and(inArray(orders.status, ["pending", "confirmed", "out_for_delivery"]), sql`${orders.deliveryDate} is not null`, ordersIn(world)))
        .groupBy(orders.deliveryDate)
        .orderBy(asc(orders.deliveryDate));
}

export async function getOrderCountsByStatus(db: Database, world: World) {
    const rows = await db
        .select({ status: orders.status, count: sql<number>`count(*)::int` })
        .from(orders)
        .where(ordersIn(world))
        .groupBy(orders.status);
    return Object.fromEntries(rows.map((row) => [row.status, row.count])) as Partial<Record<(typeof orders.$inferSelect)["status"], number>>;
}

