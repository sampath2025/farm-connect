import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DbHandle } from "@/db/client";
import { listings, orders, restaurants } from "@/db/schema";
import { creditDueOn, getCreditReceivables, getCreditSummary, markCreditPaid } from "../credit";
import { placeOrder, updateOrderStatus } from "../orders";
import { freshDatabase } from "./helpers";

let handle: DbHandle;
beforeEach(async () => {
    handle = await freshDatabase();
});
afterEach(async () => {
    await handle.close();
});

const NOW = new Date("2026-12-01T06:00:00Z");
const onCredit = (quantity: number) => ({
    buyerId: "u2",
    buyerType: "restaurant" as const,
    restaurantId: "r-u2",
    deliveryAddressId: "a-u2",
    paymentMethod: "credit" as const,
    items: [{ listingId: "l2", quantity }],
});

describe("pay-later credit", () => {
    it("works out the due date in IST", () => {
        expect(creditDueOn(new Date("2026-12-01T20:00:00Z"))).toBe("2026-12-09");
        expect(creditDueOn(NOW)).toBe("2026-12-08");
    });

    it("places a pay-later order due in seven days and counts it against the limit", async () => {
        const order = await placeOrder(handle.db, onCredit(10), NOW);
        expect(order).toMatchObject({ paymentMethod: "credit", paymentStatus: "unpaid", paymentDueOn: "2026-12-08" });

        const summary = await getCreditSummary(handle.db, "r-u2", "2026-12-01");
        expect(summary.limitPaise).toBe(2_500_000);
        expect(summary.outstandingPaise).toBe(order.totalPaise);
        expect(summary.availablePaise).toBe(2_500_000 - order.totalPaise);
        expect(summary.nextDueOn).toBe("2026-12-08");
    });

    it("refuses an order over the limit and leaves stock alone", async () => {
        await handle.db.update(restaurants).set({ creditLimitPaise: 50_000 }).where(eq(restaurants.id, "r-u2"));
        await placeOrder(handle.db, onCredit(10), NOW); // ₹460
        await expect(placeOrder(handle.db, onCredit(5), NOW)).rejects.toMatchObject({ code: "credit_unavailable" });
        const [onions] = await handle.db.select().from(listings).where(eq(listings.id, "l2"));
        expect(onions.quantityAvailable).toBe(190);
    });

    it("blocks new pay-later orders while one is overdue", async () => {
        await placeOrder(handle.db, onCredit(10), new Date("2026-11-20T06:00:00Z"));
        await expect(placeOrder(handle.db, onCredit(5), NOW)).rejects.toThrow(/overdue/);
        expect((await getCreditSummary(handle.db, "r-u2", "2026-12-01")).availablePaise).toBe(0);
    });

    it("keeps a delivered pay-later order unpaid until the payment is recorded", async () => {
        const order = await placeOrder(handle.db, onCredit(10), NOW);
        await updateOrderStatus(handle.db, order.id, "confirmed", "u3");
        await updateOrderStatus(handle.db, order.id, "out_for_delivery");
        const delivered = await updateOrderStatus(handle.db, order.id, "delivered");
        expect(delivered.paymentStatus).toBe("unpaid");

        expect((await getCreditReceivables(handle.db)).map((r) => r.order.id)).toEqual([order.id]);
        await markCreditPaid(handle.db, [order.id], NOW);
        const [after] = await handle.db.select().from(orders).where(eq(orders.id, order.id));
        expect(after.paymentStatus).toBe("paid");
        expect((await getCreditSummary(handle.db, "r-u2", "2026-12-01")).outstandingPaise).toBe(0);
        await expect(markCreditPaid(handle.db, [order.id])).rejects.toMatchObject({ code: "not_found" });
    });

    it("frees the credit when a pay-later order is cancelled", async () => {
        const order = await placeOrder(handle.db, onCredit(10), NOW);
        await updateOrderStatus(handle.db, order.id, "cancelled");
        expect((await getCreditSummary(handle.db, "r-u2", "2026-12-01")).outstandingPaise).toBe(0);
    });

    it("is only for restaurants", async () => {
        await expect(
            placeOrder(handle.db, {
                buyerId: "c2",
                buyerType: "household",
                deliveryAddressId: "a-c2",
                deliverySlotId: "x",
                paymentMethod: "credit",
                items: [{ listingId: "l6", quantity: 3 }],
            })
        ).rejects.toThrow(/restaurants/);
    });
});
