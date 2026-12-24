import { eq, inArray } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DbHandle } from "@/db/client";
import { ensureSampleDay } from "@/db/sample-day";
import { addresses, listings, orders, payouts, users } from "@/db/schema";
import { istDate } from "@/lib/delivery-date";
import { getMarketplaceListings } from "../listings";
import { advanceOrderAsBroker, getOpenOrders, getOrderForBuyer, getOrdersForBuyer, getRunDates, getSampleCodes, placeOrder } from "../orders";
import { getAvailableSlots } from "../slots";
import { addBuyer, addRealFarm, freshDatabase } from "./helpers";

let handle: DbHandle;
const NOW = new Date("2026-12-24T06:00:00Z");
const hoursLater = (hours: number) => new Date(NOW.getTime() + hours * 3_600_000);

beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    handle = await freshDatabase();
});
afterEach(async () => {
    vi.useRealTimers();
    await handle.close();
});

const byStatus = async () => {
    const open = await getOpenOrders(handle.db, "sample");
    return open.map((o) => `${o.buyerType} ${o.status} ${o.deliveryDate}`).sort();
};

describe("the sample accounts each day", () => {
    it("open with an order to deliver today, one to confirm for tomorrow, and past ones for every role", async () => {
        expect(await ensureSampleDay(handle.db, NOW)).toBe(true);
        expect(await byStatus()).toEqual(["household pending 2026-12-25", "restaurant confirmed 2026-12-24"]);
        expect((await getOrdersForBuyer(handle.db, "c1")).map((o) => o.status).sort()).toEqual(["delivered", "pending"]);
        expect((await getOrdersForBuyer(handle.db, "u2")).map((o) => o.status).sort()).toEqual(["confirmed", "delivered"]);
        expect((await handle.db.select().from(payouts)).map((p) => p.status).sort()).toContain("pending");

        const tracked = (await getOrdersForBuyer(handle.db, "c1")).find((o) => o.status === "pending")!;
        const full = (await getOrderForBuyer(handle.db, "c1", tracked.id))!;
        expect(full.deliverySlot).toBeTruthy();
        // It says what a real order would: the totals add up and it went in before the cut-off.
        expect(full.totalPaise).toBe(full.subtotalPaise + full.deliveryFeePaise + full.smallCartFeePaise);
        expect(full.items.reduce((sum, i) => sum + i.unitPricePaise * i.quantity, 0)).toBe(full.subtotalPaise);
    });

    it("do nothing more until two hours have passed", async () => {
        await ensureSampleDay(handle.db, NOW);
        expect(await ensureSampleDay(handle.db, new Date(NOW.getTime() + 60_000))).toBe(false);
        expect(await getOpenOrders(handle.db, "sample")).toHaveLength(2);
    });

    it("always leave the next visitor something to deliver, even after the last one finished it all", async () => {
        await ensureSampleDay(handle.db, NOW);
        const codes = await getSampleCodes(handle.db, "sample");
        for (const order of await getOpenOrders(handle.db, "sample")) {
            if (order.status === "pending") await advanceOrderAsBroker(handle.db, "u3", order.id, "confirmed");
            await advanceOrderAsBroker(handle.db, "u3", order.id, "out_for_delivery");
            await advanceOrderAsBroker(handle.db, "u3", order.id, "delivered", codes[order.id]);
        }
        expect(await getOpenOrders(handle.db, "sample")).toEqual([]);

        expect(await ensureSampleDay(handle.db, hoursLater(2))).toBe(true);
        expect(await byStatus()).toEqual(["household pending 2026-12-25", "restaurant confirmed 2026-12-24"]);
        // With one still open, the next round adds nothing.
        await ensureSampleDay(handle.db, hoursLater(4));
        expect(await getOpenOrders(handle.db, "sample")).toHaveLength(2);
    });

    it("put the shop back: visitors' listings archived, prices and stock as they were", async () => {
        await handle.db.insert(listings).values({ id: "l-visitor", farmId: "f-u1", productId: "p2", title: "Nzb onions", quantityAvailable: 5, basePricePaise: 100, availableFrom: "2026-12-01", createdAt: NOW });
        await handle.db.update(listings).set({ status: "sold_out", quantityAvailable: 0, basePricePaise: 1, title: "Edited" }).where(eq(listings.id, "l2"));
        await ensureSampleDay(handle.db, NOW);
        const shop = await getMarketplaceListings(handle.db, "c1", { buyerType: "household" });
        expect(shop).toHaveLength(12);
        expect(shop.find((l) => l.id === "l2")).toMatchObject({ title: "Ankapur Red Onions", quantityAvailable: 200, pricePaise: 4_600, availableFrom: "2026-12-24" });
        // Archived, not deleted.
        const [visitor] = await handle.db.select().from(listings).where(eq(listings.id, "l-visitor"));
        expect(visitor.status).toBe("expired");
    });

    it("close orders whose day has gone, and forget what visitors typed", async () => {
        const placed = new Date("2026-12-01T06:00:00Z");
        const [slot] = await getAvailableSlots(handle.db, "z-nzb", "sample", placed);
        const order = { buyerId: "c1", buyerType: "household" as const, deliveryAddressId: "a-c1b", deliverySlotId: slot.id, notes: "My real gate code", items: [{ listingId: "l2", quantity: 2 }] };
        const forgotten = await placeOrder(handle.db, order, placed);
        const onTheWay = await placeOrder(handle.db, order, placed);
        await advanceOrderAsBroker(handle.db, "u3", onTheWay.id, "confirmed");
        await handle.db.insert(addresses).values({ id: "a-typed", userId: "c1", label: "Me", line1: "My real street", city: "Nizamabad", state: "Telangana", pincode: "503001", zoneId: "z-nzb" });
        await handle.db.update(users).set({ phone: "+919848012345" }).where(eq(users.id, "c1"));

        await ensureSampleDay(handle.db, NOW);
        const rows = await handle.db.select().from(orders).where(inArray(orders.id, [forgotten.id, onTheWay.id]));
        expect(rows.find((o) => o.id === forgotten.id)).toMatchObject({ status: "cancelled", notes: null });
        expect(rows.find((o) => o.id === onTheWay.id)).toMatchObject({ status: "delivered", paymentStatus: "paid", notes: null });
        expect(await handle.db.select().from(addresses).where(eq(addresses.id, "a-typed"))).toEqual([]);
        expect((await handle.db.select().from(users).where(eq(users.id, "c1")))[0].phone).toBeNull();
        expect((await getRunDates(handle.db, "sample")).every((d) => d.date! >= istDate(NOW))).toBe(true);
    });

    it("clear their own old examples as the days go by, so the lists stay short", async () => {
        for (let day = 0; day < 6; day++) await ensureSampleDay(handle.db, hoursLater(day * 24));
        expect((await getOrdersForBuyer(handle.db, "c1")).length).toBeLessThanOrEqual(6);
        expect(await getOpenOrders(handle.db, "sample")).toHaveLength(2);
    });

    it("never touch a real person's listing, order or address", async () => {
        await addRealFarm(handle.db, NOW);
        await addBuyer(handle.db, "buyer");
        await handle.db.insert(addresses).values({ id: "a-real", userId: "buyer", line1: "Real street", city: "Nizamabad", state: "Telangana", pincode: "503001", zoneId: "z-nzb" });
        const [slot] = await getAvailableSlots(handle.db, "z-nzb", "live", NOW);
        const order = await placeOrder(handle.db, { buyerId: "buyer", buyerType: "household", deliveryAddressId: "a-real", deliverySlotId: slot.id, notes: "Ring twice", items: [{ listingId: "l-real", quantity: 1 }] }, NOW);

        await ensureSampleDay(handle.db, hoursLater(24 * 10));
        expect((await handle.db.select().from(orders).where(eq(orders.id, order.id)))[0]).toMatchObject({ status: "pending", notes: "Ring twice" });
        expect((await handle.db.select().from(addresses).where(eq(addresses.id, "a-real")))[0].line1).toBe("Real street");
        expect((await handle.db.select().from(listings).where(eq(listings.id, "l-real")))[0]).toMatchObject({ status: "active", quantityAvailable: 99 });
    });
});
