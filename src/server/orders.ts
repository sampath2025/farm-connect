import { and, asc, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db/client";
import {
    addresses,
    deliveries,
    deliverySlots,
    deliveryZones,
    farms,
    listings,
    orderItems,
    orders,
    restaurants,
} from "@/db/schema";
import { istDate, nextRouteDate } from "@/lib/delivery-date";
import { priceOrder, unitPricePaise } from "@/lib/pricing";
import { assertCreditAvailable, creditDueOn } from "./credit";
import { DomainError } from "./errors";
import { createPayoutsForOrder } from "./payouts";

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
    })
    .superRefine((value, ctx) => {
        if (value.buyerType === "restaurant" && !value.restaurantId) {
            ctx.addIssue({ code: "custom", path: ["restaurantId"], message: "Restaurant orders need a restaurant." });
        }
        if (value.paymentMethod === "credit" && value.buyerType !== "restaurant") {
            ctx.addIssue({ code: "custom", path: ["paymentMethod"], message: "Pay later is for restaurants." });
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
        }

        let zone: typeof deliveryZones.$inferSelect | null = null;
        let deliveryDate = nextRouteDate(now);
        if (data.buyerType === "household") {
            const [slot] = await tx.select().from(deliverySlots).where(eq(deliverySlots.id, data.deliverySlotId!));
            if (!slot) throw new DomainError("not_found", "Delivery slot not found.");
            if (slot.startsAt <= now) throw new DomainError("slot_passed", "That delivery slot has already started.");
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
            .select()
            .from(listings)
            .where(inArray(listings.id, data.items.map((item) => item.listingId)));
        const byId = new Map(rows.map((row) => [row.id, row]));

        const lines = data.items.map((item) => {
            const listing = byId.get(item.listingId);
            if (!listing || listing.status !== "active") {
                throw new DomainError("listing_unavailable", "One of the items is no longer available.");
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

        const paymentDueOn = data.paymentMethod === "credit" ? creditDueOn(now) : null;
        if (data.paymentMethod === "credit") {
            await assertCreditAvailable(tx, data.restaurantId!, totals.totalPaise, creditDueOn(now, 0));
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
                paymentDueOn,
                notes: data.notes,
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

        return order;
    });
}

export async function getOrdersForBuyer(db: Database, buyerId: string) {
    return db.query.orders.findMany({
        where: eq(orders.buyerId, buyerId),
        orderBy: desc(orders.createdAt),
        with: { items: { with: { listing: true } }, delivery: true, deliverySlot: true },
    });
}

/** Orders that include at least one of this farmer's listings, with only that farmer's lines. */
export async function getOrdersForFarmer(db: Database, farmerId: string) {
    const rows = await db
        .select({ order: orders, item: orderItems, listing: listings })
        .from(orderItems)
        .innerJoin(orders, eq(orderItems.orderId, orders.id))
        .innerJoin(listings, eq(orderItems.listingId, listings.id))
        .innerJoin(farms, eq(listings.farmId, farms.id))
        .where(eq(farms.ownerId, farmerId))
        .orderBy(desc(orders.createdAt));

    const grouped = new Map<string, { order: typeof orders.$inferSelect; lines: { item: typeof orderItems.$inferSelect; listing: typeof listings.$inferSelect }[] }>();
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
            quantity: sql<number>`sum(${orderItems.quantity})::int`,
            orders: sql<number>`count(distinct ${orders.id})::int`,
            earningsPaise: sql<number>`sum(${orderItems.quantity} * ${orderItems.basePricePaise})::int`,
        })
        .from(orderItems)
        .innerJoin(orders, eq(orderItems.orderId, orders.id))
        .innerJoin(listings, eq(orderItems.listingId, listings.id))
        .innerJoin(farms, eq(listings.farmId, farms.id))
        .where(
            and(
                eq(farms.ownerId, farmerId),
                eq(orders.deliveryDate, deliveryDate),
                inArray(orders.status, ["pending", "confirmed"])
            )
        )
        .groupBy(listings.id, listings.title)
        .orderBy(listings.title);
}

/** The delivery partner's board: everything not yet delivered or cancelled. */
export async function getOpenOrders(db: Database) {
    return db.query.orders.findMany({
        where: inArray(orders.status, ["pending", "confirmed", "out_for_delivery"]),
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
    options: { onlyFrom?: z.infer<typeof orderStatusSchema>[] } = {}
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
        return updated;
    });
}

/** A buyer can cancel their own order until it's confirmed for delivery. */
export async function cancelOrderAsBuyer(db: Database, buyerId: string, orderId: string) {
    const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
    if (!order || order.buyerId !== buyerId) throw new DomainError("not_found", "Order not found.");
    return updateOrderStatus(db, orderId, "cancelled", undefined, { onlyFrom: ["pending"] });
}

const brokerSteps = ["confirmed", "out_for_delivery", "delivered", "cancelled"] as const;

/** The delivery partner confirms, dispatches, delivers or cancels an order. */
export async function advanceOrderAsBroker(
    db: Database,
    brokerId: string,
    orderId: string,
    next: (typeof brokerSteps)[number]
) {
    z.enum(brokerSteps).parse(next);
    return updateOrderStatus(db, orderId, next, brokerId);
}

export async function getOrderCountsByStatus(db: Database) {
    const rows = await db
        .select({ status: orders.status, count: sql<number>`count(*)::int` })
        .from(orders)
        .groupBy(orders.status);
    return Object.fromEntries(rows.map((row) => [row.status, row.count])) as Partial<Record<(typeof orders.$inferSelect)["status"], number>>;
}

