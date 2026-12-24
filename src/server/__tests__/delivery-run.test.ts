import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DbHandle } from "@/db/client";
import { orders } from "@/db/schema";
import { buildRun } from "@/lib/delivery-run";
import {
    advanceOrderAsBroker,
    advanceRunAsBroker,
    CODE_TRIES,
    CODE_WINDOW_MINUTES,
    getDeliveryRun,
    getOpenOrders,
    getOrdersForBuyer,
    getOrdersForFarmer,
    getRunDates,
    placeOrder,
    updateOrderStatus,
} from "../orders";
import { getAvailableSlots } from "../slots";
import { freshDatabase } from "./helpers";

let handle: DbHandle;
// 11:30 am IST on 1 Dec 2026: restaurant orders go on tomorrow morning's route.
const NOW = new Date("2026-12-01T06:00:00Z");
const ROUTE_DAY = "2026-12-02";

beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    handle = await freshDatabase();
});
afterEach(async () => {
    vi.useRealTimers();
    await handle.close();
});

function restaurantOrder(items = [{ listingId: "l2", quantity: 10 }]) {
    return placeOrder(handle.db, { buyerId: "u2", buyerType: "restaurant", restaurantId: "r-u2", deliveryAddressId: "a-u2", items }, NOW);
}

async function homeOrderTomorrow() {
    const slots = await getAvailableSlots(handle.db, "z-nzb", "sample", NOW);
    const slot = slots.find((s) => s.startsAt.toISOString().startsWith(ROUTE_DAY))!;
    return placeOrder(handle.db, { buyerId: "c1", buyerType: "household", deliveryAddressId: "a-c1b", deliverySlotId: slot.id, items: [{ listingId: "l4", quantity: 2 }] }, NOW);
}

async function onTheRoad() {
    const order = await restaurantOrder();
    await advanceOrderAsBroker(handle.db, "u3", order.id, "confirmed");
    await advanceOrderAsBroker(handle.db, "u3", order.id, "out_for_delivery");
    return order;
}

describe("delivery code", () => {
    it("gives every new order a 4-digit code the buyer can see", async () => {
        const first = await restaurantOrder();
        const second = await restaurantOrder([{ listingId: "l4", quantity: 10 }]);
        expect(first.deliveryCode).toMatch(/^\d{4}$/);
        expect(second.deliveryCode).toMatch(/^\d{4}$/);

        const mine = await getOrdersForBuyer(handle.db, "u2");
        expect(mine.find((o) => o.id === first.id)?.deliveryCode).toBe(first.deliveryCode);
    });

    it("keeps the code out of the delivery partner's and the farmer's views", async () => {
        const order = await restaurantOrder();
        const open = await getOpenOrders(handle.db, "sample");
        expect(open.find((o) => o.id === order.id)).not.toHaveProperty("deliveryCode");
        const [forFarmer] = await getOrdersForFarmer(handle.db, "u1");
        expect(forFarmer.order).not.toHaveProperty("deliveryCode");
        const run = await getDeliveryRun(handle.db, ROUTE_DAY, "sample");
        expect(run[0]).not.toHaveProperty("deliveryCode");
        expect(run[0].hasDeliveryCode).toBe(true);
    });

    it("only marks an order delivered with the buyer's code", async () => {
        const order = await onTheRoad();
        const wrong = order.deliveryCode === "0000" ? "1111" : "0000";

        await expect(advanceOrderAsBroker(handle.db, "u3", order.id, "delivered")).rejects.toMatchObject({ code: "wrong_delivery_code" });
        await expect(advanceOrderAsBroker(handle.db, "u3", order.id, "delivered", wrong)).rejects.toMatchObject({ code: "wrong_delivery_code" });
        const [still] = await handle.db.select().from(orders).where(eq(orders.id, order.id));
        expect(still.status).toBe("out_for_delivery");

        const delivered = await advanceOrderAsBroker(handle.db, "u3", order.id, "delivered", ` ${order.deliveryCode} `);
        expect(delivered.status).toBe("delivered");
    });

    it("stops after five wrong codes for 15 minutes, even with the right one", async () => {
        const order = await onTheRoad();
        const wrong = order.deliveryCode === "0000" ? "1111" : "0000";
        const deliver = (code: string) => advanceOrderAsBroker(handle.db, "u3", order.id, "delivered", code);
        for (let i = 0; i < CODE_TRIES; i++) await expect(deliver(wrong)).rejects.toMatchObject({ code: "wrong_delivery_code" });
        await expect(deliver(order.deliveryCode!)).rejects.toThrow(/Too many wrong codes/);

        vi.setSystemTime(new Date(NOW.getTime() + (CODE_WINDOW_MINUTES + 1) * 60_000));
        await expect(deliver(order.deliveryCode!)).resolves.toMatchObject({ status: "delivered" });
    });

    it("can't be guessed by trying many codes at once", async () => {
        const order = await onTheRoad();
        const guesses = Array.from({ length: 20 }, (_, i) => String(i).padStart(4, "0")).filter((code) => code !== order.deliveryCode);
        const results = await Promise.allSettled(guesses.map((code) => advanceOrderAsBroker(handle.db, "u3", order.id, "delivered", code)));
        const refused = results.filter((r) => r.status === "rejected" && /Too many/.test(String(r.reason.message)));
        expect(refused).toHaveLength(guesses.length - CODE_TRIES);
    });

    it("still delivers an older order that has no code", async () => {
        const order = await onTheRoad();
        await handle.db.update(orders).set({ deliveryCode: null }).where(eq(orders.id, order.id));
        const delivered = await advanceOrderAsBroker(handle.db, "u3", order.id, "delivered");
        expect(delivered.status).toBe("delivered");
    });

    it("doesn't ask for a code to confirm or dispatch", async () => {
        const order = await restaurantOrder();
        await expect(advanceOrderAsBroker(handle.db, "u3", order.id, "confirmed")).resolves.toMatchObject({ status: "confirmed" });
    });
});

describe("delivery run", () => {
    it("lists a day's orders with farms to collect from and drops by window", async () => {
        const route = await restaurantOrder([
            { listingId: "l2", quantity: 10 },
            { listingId: "l4", quantity: 10 },
        ]);
        const home = await homeOrderTomorrow();
        const cancelled = await restaurantOrder([{ listingId: "l5", quantity: 5 }]);
        await updateOrderStatus(handle.db, cancelled.id, "cancelled");

        const rows = await getDeliveryRun(handle.db, ROUTE_DAY, "sample");
        expect(rows.map((o) => o.id).sort()).toEqual([route.id, home.id].sort());
        const run = buildRun(rows);
        expect(run.pickups.length).toBeGreaterThanOrEqual(1);
        expect(run.pickups.flatMap((p) => p.items.map((i) => i.listingId)).sort()).toEqual(["l2", "l4"]);
        expect(run.drops[0].drops.map((d) => d.id)).toEqual([route.id]);
        expect(run.drops[1].drops.map((d) => d.id)).toEqual([home.id]);
        expect(rows.find((o) => o.id === route.id)?.restaurant?.name).toBe("Indur Spice Kitchen");
    });

    it("lists the days that still have open orders", async () => {
        await restaurantOrder();
        await restaurantOrder([{ listingId: "l4", quantity: 10 }]);
        expect(await getRunDates(handle.db, "sample")).toEqual([{ date: ROUTE_DAY, open: 2 }]);
    });

    it("confirms a whole day, then sends it out, in one tap each", async () => {
        const a = await restaurantOrder();
        const b = await homeOrderTomorrow();
        expect(await advanceRunAsBroker(handle.db, "u3", ROUTE_DAY, "out_for_delivery")).toBe(0);
        expect(await advanceRunAsBroker(handle.db, "u3", ROUTE_DAY, "confirmed")).toBe(2);
        expect(await advanceRunAsBroker(handle.db, "u3", ROUTE_DAY, "out_for_delivery")).toBe(2);

        const statuses = await handle.db.select({ id: orders.id, status: orders.status }).from(orders);
        expect(statuses.filter((o) => [a.id, b.id].includes(o.id)).every((o) => o.status === "out_for_delivery")).toBe(true);
        // Nothing for another day moved.
        expect(await advanceRunAsBroker(handle.db, "u3", "2026-12-03", "confirmed")).toBe(0);
    });
});
