import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DbHandle } from "@/db/client";
import { farms, listings, payouts } from "@/db/schema";
import { placeOrder, updateOrderStatus } from "../orders";
import { getDuePayouts, getPayoutsForFarmer, markPayoutPaid, payoutDueOn } from "../payouts";
import { freshDatabase } from "./helpers";

let handle: DbHandle;

beforeEach(async () => {
    handle = await freshDatabase();
});
afterEach(async () => {
    await handle.close();
});

async function ownerOf(listingId: string) {
    const [listing] = await handle.db.select().from(listings).where(eq(listings.id, listingId));
    const [farm] = await handle.db.select().from(farms).where(eq(farms.id, listing.farmId));
    return { farmId: farm.id, ownerId: farm.ownerId };
}

async function deliver(items: { listingId: string; quantity: number }[]) {
    const order = await placeOrder(handle.db, {
        buyerId: "u2",
        buyerType: "restaurant",
        restaurantId: "r-u2",
        deliveryAddressId: "a-u2",
        items,
    });
    await updateOrderStatus(handle.db, order.id, "confirmed", "u3");
    await updateOrderStatus(handle.db, order.id, "out_for_delivery");
    await updateOrderStatus(handle.db, order.id, "delivered");
    return order;
}

describe("farmer payouts", () => {
    it("is due the next IST day", () => {
        expect(payoutDueOn(new Date("2026-12-01T06:00:00Z"))).toBe("2026-12-02");
        // 11:30 pm IST on the 1st is still the 1st in India.
        expect(payoutDueOn(new Date("2026-12-01T18:00:00Z"))).toBe("2026-12-02");
        expect(payoutDueOn(new Date("2026-12-01T18:31:00Z"))).toBe("2026-12-03");
    });

    it("pays each farm its base price for a delivered order, keeping the margin", async () => {
        const order = await deliver([{ listingId: "l2", quantity: 10 }]);
        const { farmId, ownerId } = await ownerOf("l2");

        const rows = await handle.db.select().from(payouts).where(eq(payouts.orderId, order.id));
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({ farmId, amountPaise: 40000, status: "pending" });
        expect(order.totalPaise - rows[0].amountPaise).toBe(order.marginPaise);

        const summary = await getPayoutsForFarmer(handle.db, ownerId);
        expect(summary).toMatchObject({ pendingPaise: 40000, paidPaise: 0, nextDueOn: rows[0].dueOn });
    });

    it("splits an order across farms and creates nothing for undelivered orders", async () => {
        const a = await ownerOf("l2");
        const b = await ownerOf("l4");
        const order = await deliver([
            { listingId: "l2", quantity: 10 },
            { listingId: "l4", quantity: 10 },
        ]);
        const rows = await handle.db.select().from(payouts).where(eq(payouts.orderId, order.id));
        expect(new Set(rows.map((r) => r.farmId))).toEqual(new Set([a.farmId, b.farmId]));

        const open = await placeOrder(handle.db, { buyerId: "u5", buyerType: "restaurant", restaurantId: "r-u5", deliveryAddressId: "a-u5", items: [{ listingId: "l2", quantity: 5 }] });
        await updateOrderStatus(handle.db, open.id, "confirmed", "u3");
        expect(await handle.db.select().from(payouts).where(eq(payouts.orderId, open.id))).toEqual([]);
    });

    it("lists what's due and records a transfer once", async () => {
        const order = await deliver([{ listingId: "l2", quantity: 10 }]);
        const [row] = await handle.db.select().from(payouts).where(eq(payouts.orderId, order.id));

        expect(await getDuePayouts(handle.db, "2000-01-01", "sample")).toEqual([]);
        const due = await getDuePayouts(handle.db, row.dueOn, "sample");
        expect(due.map((d) => d.payout.id)).toEqual([row.id]);

        await expect(markPayoutPaid(handle.db, row.id, { reference: "x" }, "sample")).rejects.toThrow(/reference/);
        const paid = await markPayoutPaid(handle.db, row.id, { reference: "UPI 4471" }, "sample");
        expect(paid).toMatchObject({ status: "paid", reference: "UPI 4471" });
        await expect(markPayoutPaid(handle.db, row.id, { reference: "UPI 4471" }, "sample")).rejects.toMatchObject({ code: "not_found" });
        expect(await getDuePayouts(handle.db, row.dueOn, "sample")).toEqual([]);
    });
});
