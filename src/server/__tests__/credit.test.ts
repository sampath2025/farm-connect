import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DbHandle } from "@/db/client";
import { listings, orders } from "@/db/schema";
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
const restaurantOrder = (quantity: number, paymentMethod?: "cash_on_delivery" | "credit") => ({
    buyerId: "u2",
    buyerType: "restaurant" as const,
    restaurantId: "r-u2",
    deliveryAddressId: "a-u2",
    ...(paymentMethod ? { paymentMethod } : {}),
    items: [{ listingId: "l2", quantity }],
});

/** An order placed before pay later was retired: placed as cash, then turned into an unpaid pay-later one. */
async function earlierPayLaterOrder(quantity: number, placedAt = NOW) {
    const order = await placeOrder(handle.db, restaurantOrder(quantity), NOW);
    const [updated] = await handle.db
        .update(orders)
        .set({ paymentMethod: "credit", paymentDueOn: creditDueOn(placedAt), createdAt: placedAt })
        .where(eq(orders.id, order.id))
        .returning();
    return updated;
}

describe("pay later is retired", () => {
    it("refuses new pay-later orders and leaves stock alone", async () => {
        await expect(placeOrder(handle.db, restaurantOrder(10, "credit"), NOW)).rejects.toThrow(/paid on delivery/);
        await expect(
            placeOrder(handle.db, {
                buyerId: "c2",
                buyerType: "household",
                deliveryAddressId: "a-c2",
                deliverySlotId: "x",
                paymentMethod: "credit",
                items: [{ listingId: "l6", quantity: 3 }],
            })
        ).rejects.toThrow(/paid on delivery/);
        const [onions] = await handle.db.select().from(listings).where(eq(listings.id, "l2"));
        expect(onions.quantityAvailable).toBe(200);
    });

    it("places restaurant orders as pay on delivery with nothing due later", async () => {
        const order = await placeOrder(handle.db, restaurantOrder(10), NOW);
        expect(order).toMatchObject({ paymentMethod: "cash_on_delivery", paymentDueOn: null });
        expect((await getCreditSummary(handle.db, "r-u2", "2026-12-01")).unpaid).toEqual([]);
    });
});

describe("collecting earlier pay-later orders", () => {
    it("works out the due date in IST", () => {
        expect(creditDueOn(new Date("2026-12-01T20:00:00Z"))).toBe("2026-12-09");
        expect(creditDueOn(NOW)).toBe("2026-12-08");
    });

    it("shows what a restaurant still owes, oldest due first", async () => {
        const older = await earlierPayLaterOrder(10, new Date("2026-11-20T06:00:00Z"));
        const newer = await earlierPayLaterOrder(5);
        const summary = await getCreditSummary(handle.db, "r-u2", "2026-12-01");
        expect(summary.unpaid.map((o) => o.id)).toEqual([older.id, newer.id]);
        expect(summary.outstandingPaise).toBe(older.totalPaise + newer.totalPaise);
        expect(summary.overduePaise).toBe(older.totalPaise);
        expect(summary.nextDueOn).toBe("2026-11-27");
    });

    it("keeps a delivered earlier order unpaid until the payment is recorded", async () => {
        const order = await earlierPayLaterOrder(10);
        await updateOrderStatus(handle.db, order.id, "confirmed", "u3");
        await updateOrderStatus(handle.db, order.id, "out_for_delivery");
        const delivered = await updateOrderStatus(handle.db, order.id, "delivered");
        expect(delivered.paymentStatus).toBe("unpaid");

        expect((await getCreditReceivables(handle.db, "sample")).map((r) => r.order.id)).toEqual([order.id]);
        await markCreditPaid(handle.db, [order.id], "sample", NOW);
        const [after] = await handle.db.select().from(orders).where(eq(orders.id, order.id));
        expect(after.paymentStatus).toBe("paid");
        expect((await getCreditSummary(handle.db, "r-u2", "2026-12-01")).outstandingPaise).toBe(0);
        await expect(markCreditPaid(handle.db, [order.id], "sample")).rejects.toMatchObject({ code: "not_found" });
    });

    it("drops a cancelled earlier order from what is owed", async () => {
        const order = await earlierPayLaterOrder(10);
        await updateOrderStatus(handle.db, order.id, "cancelled");
        expect((await getCreditSummary(handle.db, "r-u2", "2026-12-01")).outstandingPaise).toBe(0);
    });
});
