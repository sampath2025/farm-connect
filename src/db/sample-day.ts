import { createHash } from "node:crypto";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { and, eq, gte, inArray, isNotNull, isNull, like, lt, ne, notInArray, or } from "drizzle-orm";
import type { Database } from "./client";
import {
    accounts,
    addresses,
    appState,
    deliveries,
    farmBlocks,
    farms,
    listingReports,
    listings,
    orderEvents,
    orderItems,
    orders,
    payouts,
    users,
} from "./schema";
import { DEMO_ADDRESSES, DEMO_CUSTOMERS, DEMO_FARMS, SAMPLE_LISTING_IDS, sampleListingRows } from "./seed";
import { addDays, istDate } from "@/lib/delivery-date";
import { DEMO_PIN, SAMPLE_USER_IDS } from "@/lib/demo";
import { MOCK_USERS } from "@/lib/mock-data";
import { priceOrder, unitPricePaise, type BuyerType } from "@/lib/pricing";
import { ensureSlots } from "@/server/slots";
import { DELIVERY_ZONES } from "./catalogue";

/**
 * The sample accounts are shared by everyone who looks around, so they drift: stock runs out, test
 * listings pile up, the last open order gets delivered, and orders from weeks ago sit there as "out
 * for delivery". This keeps them ready for the next visitor:
 *
 * - every two hours, the shop goes back to its own listings and prices, and an order is put back on
 *   the go for the delivery partner if none is left;
 * - on the first visit of a day, everything whose day has passed is closed too.
 *
 * It runs on a visit, not a timer, and only ever touches sample accounts. What visitors left behind
 * is archived or closed, not deleted. The only rows it removes are the example orders it made
 * itself, and addresses nobody ordered to.
 */

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

const STATE_KEY = "sample_day";
const REFRESH_HOURS = 2;
const sampleUsers = [...SAMPLE_USER_IDS];
const at = (date: string, time: string) => new Date(`${date}T${time}:00+05:30`);

/** Such as "2026-12-24/07": the day, and which two hours of it. */
function periodOf(now: Date) {
    const day = istDate(now);
    const hours = (now.getTime() - at(day, "00:00").getTime()) / 3_600_000;
    return `${day}/${String(Math.floor(hours / REFRESH_HOURS)).padStart(2, "0")}`;
}

// The period each open database was last tidied in, so most visits cost no query at all.
const tidied = new WeakMap<object, string>();

export async function ensureSampleDay(db: Database, now = new Date()) {
    const today = istDate(now);
    const period = periodOf(now);
    if (tidied.get(db) === period) return false;

    const did = await db.transaction(async (tx) => {
        const [before] = await tx.select({ value: appState.value }).from(appState).where(eq(appState.key, STATE_KEY));
        // Claims the period. A second visitor at the same moment waits here for the first one's
        // transaction, then finds the period already claimed.
        const claimed = await tx
            .insert(appState)
            .values({ key: STATE_KEY, value: period, updatedAt: now })
            .onConflictDoUpdate({ target: appState.key, set: { value: period, updatedAt: now }, setWhere: ne(appState.value, period) })
            .returning({ key: appState.key });
        if (claimed.length === 0) return false;

        const sampleFarms = await tx.select({ id: farms.id }).from(farms).where(inArray(farms.id, DEMO_FARMS.map((f) => f.id)));
        if (sampleFarms.length < DEMO_FARMS.length) return false;
        await tidyShop(tx, now);
        if (!before?.value.startsWith(today)) await closeOldDays(tx, today, now);
        await addExampleOrders(tx, today, period, now);
        return true;
    });
    tidied.set(db, period);
    return did;
}

/** Visitors' own listings are archived; the sample ones go back to their own words, price and full stock. */
async function tidyShop(tx: Tx, now: Date) {
    const farmIds = DEMO_FARMS.map((f) => f.id);
    const rows = sampleListingRows(now);
    await tx
        .update(listings)
        .set({ status: "expired" })
        .where(and(inArray(listings.farmId, tx.select({ id: farms.id }).from(farms).where(inArray(farms.ownerId, sampleUsers))), notInArray(listings.id, SAMPLE_LISTING_IDS), ne(listings.status, "expired")));
    for (const { id, ...fields } of rows) {
        await tx.update(listings).set({ ...fields, hiddenAt: null }).where(and(eq(listings.id, id), inArray(listings.farmId, farmIds)));
    }
}

async function closeOldDays(tx: Tx, today: string, now: Date) {
    const farmIds = DEMO_FARMS.map((f) => f.id);
    for (const user of [...MOCK_USERS, ...DEMO_CUSTOMERS]) {
        await tx.update(users).set({ name: user.name, phone: null }).where(eq(users.id, user.id));
    }

    // Reports and blocks made while looking around.
    await tx.delete(listingReports).where(inArray(listingReports.reporterId, sampleUsers));
    await tx.delete(farmBlocks).where(inArray(farmBlocks.userId, sampleUsers));

    // Addresses a visitor typed must not greet the next one. Unused ones go; used ones lose their details.
    const seeded = DEMO_ADDRESSES.map((a) => a.id);
    const typed = await tx.select({ id: addresses.id }).from(addresses).where(and(inArray(addresses.userId, sampleUsers), notInArray(addresses.id, seeded)));
    if (typed.length > 0) {
        const typedIds = typed.map((a) => a.id);
        const used = (await tx.select({ id: orders.deliveryAddressId }).from(orders).where(inArray(orders.deliveryAddressId, typedIds))).map((o) => o.id);
        const unused = typedIds.filter((id) => !used.includes(id));
        if (unused.length > 0) await tx.delete(addresses).where(inArray(addresses.id, unused));
        if (used.length > 0) await tx.update(addresses).set({ label: "Sample", line1: "Sample address", line2: null }).where(inArray(addresses.id, used));
    }
    await tx.update(orders).set({ notes: null }).where(and(inArray(orders.buyerId, sampleUsers), isNotNull(orders.notes)));

    // Orders whose day has gone: on the way becomes delivered, never confirmed becomes cancelled.
    const stale = await tx
        .select({ id: orders.id, status: orders.status, deliveryDate: orders.deliveryDate, createdAt: orders.createdAt })
        .from(orders)
        .where(
            and(
                inArray(orders.buyerId, sampleUsers),
                inArray(orders.status, ["pending", "confirmed", "out_for_delivery"]),
                or(lt(orders.deliveryDate, today), and(isNull(orders.deliveryDate), lt(orders.createdAt, at(today, "00:00"))))
            )
        );
    for (const order of stale) {
        const closedAt = at(order.deliveryDate ?? istDate(order.createdAt), "09:10");
        if (order.status === "pending") {
            await tx.update(orders).set({ status: "cancelled" }).where(eq(orders.id, order.id));
            await tx.update(deliveries).set({ status: "failed" }).where(eq(deliveries.orderId, order.id));
            await tx.insert(orderEvents).values({ orderId: order.id, status: "cancelled", actorId: null, at: closedAt });
        } else {
            await tx.update(orders).set({ status: "delivered", paymentStatus: "paid", paidAt: closedAt }).where(eq(orders.id, order.id));
            await tx.update(deliveries).set({ status: "delivered", deliveredAt: closedAt }).where(eq(deliveries.orderId, order.id));
            await tx.insert(orderEvents).values({ orderId: order.id, status: "delivered", actorId: null, at: closedAt });
        }
    }
    // Payments nobody recorded.
    await tx
        .update(payouts)
        .set({ status: "paid", paidAt: now, reference: "Sample" })
        .where(and(inArray(payouts.farmId, farmIds), eq(payouts.status, "pending"), lt(payouts.dueOn, today)));
    await tx
        .update(orders)
        .set({ paymentStatus: "paid", paidAt: now })
        .where(and(inArray(orders.buyerId, sampleUsers), eq(orders.paymentStatus, "unpaid"), eq(orders.status, "delivered")));

    // Example orders more than a day old make way for today's.
    const old = and(inArray(orders.buyerId, sampleUsers), like(orders.id, `%${EXAMPLE_MARK}%`), lt(orders.createdAt, at(addDays(today, -1), "00:00")));
    await tx.delete(payouts).where(inArray(payouts.orderId, tx.select({ id: orders.id }).from(orders).where(old)));
    await tx.delete(orders).where(old);
}

/** Two orders to take through delivery, and two already delivered, so every role opens on something real to do. */
const EXAMPLES = [
    { key: "home-new", buyerId: "c1", buyerType: "household", restaurantId: null, addressId: "a-c1b", day: 1, status: "pending", code: "4827", items: [["l2", 2], ["l6", 2], ["l3", 1], ["l7", 2]] },
    { key: "kitchen-today", buyerId: "u2", buyerType: "restaurant", restaurantId: "r-u2", addressId: "a-u2", day: 0, status: "confirmed", code: "6153", items: [["l2", 25], ["l6", 25], ["l5", 5], ["l7", 20]] },
    { key: "home-done", buyerId: "c1", buyerType: "household", restaurantId: null, addressId: "a-c1b", day: -1, status: "delivered", code: "3098", items: [["l10", 1], ["l12", 1], ["l5", 1]] },
    { key: "kitchen-done", buyerId: "u2", buyerType: "restaurant", restaurantId: "r-u2", addressId: "a-u2", day: -2, status: "delivered", code: "7741", items: [["l2", 30], ["l3", 10]] },
] as const satisfies readonly {
    key: string;
    buyerId: string;
    buyerType: BuyerType;
    restaurantId: string | null;
    addressId: string;
    day: number;
    status: "pending" | "confirmed" | "delivered";
    code: string;
    items: readonly (readonly [string, number])[];
}[];

/** In the middle of every example order's id, so they can be told from orders visitors placed. */
const EXAMPLE_MARK = "-5a3e-4000-8000-";

/** The same id for the same example in the same period, shaped like any other order id. */
export function exampleId(when: string, key: string) {
    const hex = createHash("sha256").update(`farmconnect-sample:${when}:${key}`).digest("hex");
    return `${hex.slice(0, 8)}${EXAMPLE_MARK}${hex.slice(20, 32)}`;
}

async function addExampleOrders(tx: Tx, today: string, period: string, now: Date) {
    await ensureSlots(tx, "sample", now);
    const priced = new Map(sampleListingRows(now).map((row) => [row.id, row]));
    const zone = DELIVERY_ZONES[0];
    const open = await tx
        .select({ status: orders.status })
        .from(orders)
        .where(and(inArray(orders.buyerId, sampleUsers), inArray(orders.status, ["pending", "confirmed", "out_for_delivery"]), gte(orders.deliveryDate, today)));
    const waiting = open.some((o) => o.status === "pending");
    const underway = open.some((o) => o.status !== "pending");

    for (const example of EXAMPLES) {
        // A delivered example is made once a day. An open one comes back whenever visitors have finished the last.
        if (example.status === "pending" ? waiting : example.status === "confirmed" && underway) continue;
        const id = exampleId(example.status === "delivered" ? today : period, example.key);
        const deliveryDate = addDays(today, example.day);
        const done = example.status === "delivered";
        const items = example.items.map(([listingId, quantity]) => ({ listing: priced.get(listingId)!, quantity }));
        const totals = priceOrder(items.map(({ listing, quantity }) => ({ basePricePaise: listing.basePricePaise, quantity })), example.buyerType, zone);
        // Placed the evening before it arrives. One for tomorrow was placed an hour ago, and never
        // after 8:15 pm, so it always went in before the 10 pm cut-off.
        const placedAt = example.day <= 0 ? at(addDays(deliveryDate, -1), "18:20") : new Date(Math.min(now.getTime() - 60 * 60 * 1000, at(today, "20:15").getTime()));
        const confirmedAt = new Date(placedAt.getTime() + 35 * 60 * 1000);
        const slotId = example.buyerType === "household" && !done ? `slot-sample-${zone.id}-${deliveryDate}-am` : null;

        const inserted = await tx
            .insert(orders)
            .values({
                id,
                buyerId: example.buyerId,
                buyerType: example.buyerType,
                restaurantId: example.restaurantId,
                deliveryAddressId: example.addressId,
                deliverySlotId: slotId,
                deliveryDate,
                status: example.status,
                paymentMethod: "cash_on_delivery",
                paymentStatus: done ? "paid" : "unpaid",
                paidAt: done ? at(deliveryDate, "08:40") : null,
                deliveryCode: example.code,
                createdAt: placedAt,
                updatedAt: done ? at(deliveryDate, "08:40") : placedAt,
                ...totals,
            })
            .onConflictDoNothing()
            .returning({ id: orders.id });
        if (inserted.length === 0) continue;

        await tx.insert(orderItems).values(
            items.map(({ listing, quantity }) => ({
                orderId: id,
                listingId: listing.id,
                quantity,
                basePricePaise: listing.basePricePaise,
                unitPricePaise: unitPricePaise(listing.basePricePaise, example.buyerType),
            }))
        );
        await tx.insert(deliveries).values({
            orderId: id,
            brokerId: example.status === "pending" ? null : "u3",
            status: done ? "delivered" : "scheduled",
            pickedUpAt: done ? at(deliveryDate, "06:15") : null,
            deliveredAt: done ? at(deliveryDate, "08:40") : null,
        });

        const events: { status: "pending" | "confirmed" | "out_for_delivery" | "delivered"; actorId: string; at: Date }[] = [
            { status: "pending", actorId: example.buyerId, at: placedAt },
        ];
        if (example.status !== "pending") events.push({ status: "confirmed", actorId: "u3", at: confirmedAt });
        if (done) {
            events.push({ status: "out_for_delivery", actorId: "u3", at: at(deliveryDate, "06:15") });
            events.push({ status: "delivered", actorId: "u3", at: at(deliveryDate, "08:40") });
        }
        await tx.insert(orderEvents).values(events.map((event) => ({ orderId: id, ...event })));

        if (done) {
            const perFarm = new Map<string, number>();
            for (const { listing, quantity } of items) {
                perFarm.set(listing.farmId, (perFarm.get(listing.farmId) ?? 0) + listing.basePricePaise * quantity);
            }
            const dueOn = addDays(deliveryDate, 1);
            await tx.insert(payouts).values(
                [...perFarm].map(([farmId, amountPaise]) => ({
                    farmId,
                    orderId: id,
                    amountPaise,
                    dueOn,
                    status: dueOn < today ? ("paid" as const) : ("pending" as const),
                    paidAt: dueOn < today ? at(dueOn, "11:00") : null,
                    reference: dueOn < today ? "Sample" : null,
                }))
            );
        }
    }
}

const pinChecked = new WeakMap<object, Promise<void>>();

/**
 * Makes sure the sample accounts open with the public PIN. Databases seeded before December 2026
 * hold a longer password that doesn't fit the PIN box, so a reviewer typing the details from Play
 * Console couldn't get in. Checked once per server start, just before the first sample sign-in.
 */
export function ensureSamplePin(db: Database) {
    let check = pinChecked.get(db);
    if (!check) {
        check = (async () => {
            const [row] = await db.select({ password: accounts.password }).from(accounts).where(and(eq(accounts.userId, "c1"), eq(accounts.providerId, "credential")));
            if (!row) return;
            if (row.password && (await verifyPassword({ hash: row.password, password: DEMO_PIN }))) return;
            const password = await hashPassword(DEMO_PIN);
            await db.update(accounts).set({ password }).where(and(inArray(accounts.userId, sampleUsers), eq(accounts.providerId, "credential")));
        })().catch((error) => {
            // Try again on the next sign-in rather than remembering a failure.
            pinChecked.delete(db);
            throw error;
        });
        pinChecked.set(db, check);
    }
    return check;
}
