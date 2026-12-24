import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DbHandle } from "@/db/client";
import { buildTimeline } from "@/lib/order-timeline";
import { advanceOrderAsBroker, cancelOrderAsBuyer, getOrderForBuyer, getOrdersForBuyer, placeOrder } from "../orders";
import { getAvailableSlots } from "../slots";
import { freshDatabase } from "./helpers";

let handle: DbHandle;
// 11:30 am IST on 1 Dec 2026.
const NOW = new Date("2026-12-01T06:00:00Z");

beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    handle = await freshDatabase();
});
afterEach(async () => {
    vi.useRealTimers();
    await handle.close();
});

async function homeOrder() {
    const slots = await getAvailableSlots(handle.db, "z-nzb", "sample", NOW);
    return placeOrder(handle.db, { buyerId: "c1", buyerType: "household", deliveryAddressId: "a-c1b", deliverySlotId: slots[0].id, items: [{ listingId: "l4", quantity: 2 }] }, NOW);
}

describe("order timeline", () => {
    it("records each step with its time, in order", async () => {
        const order = await homeOrder();
        vi.setSystemTime(new Date("2026-12-01T07:00:00Z"));
        await advanceOrderAsBroker(handle.db, "u3", order.id, "confirmed");
        vi.setSystemTime(new Date("2026-12-01T08:00:00Z"));
        await advanceOrderAsBroker(handle.db, "u3", order.id, "out_for_delivery");
        vi.setSystemTime(new Date("2026-12-01T08:30:00Z"));
        await advanceOrderAsBroker(handle.db, "u3", order.id, "delivered", order.deliveryCode!);

        const tracked = await getOrderForBuyer(handle.db, "c1", order.id);
        expect(tracked?.events.map((event) => [event.status, event.at.toISOString()])).toEqual([
            ["pending", "2026-12-01T06:00:00.000Z"],
            ["confirmed", "2026-12-01T07:00:00.000Z"],
            ["out_for_delivery", "2026-12-01T08:00:00.000Z"],
            ["delivered", "2026-12-01T08:30:00.000Z"],
        ]);
        expect(buildTimeline(tracked!, new Date("2026-12-01T09:00:00Z")).headline).toBe("Delivered today at 2:00 pm");
    });

    it("does not record a step that was refused", async () => {
        const order = await homeOrder();
        await advanceOrderAsBroker(handle.db, "u3", order.id, "confirmed");
        await advanceOrderAsBroker(handle.db, "u3", order.id, "out_for_delivery");
        await expect(advanceOrderAsBroker(handle.db, "u3", order.id, "delivered", "wrong")).rejects.toMatchObject({ code: "wrong_delivery_code" });

        const [listed] = await getOrdersForBuyer(handle.db, "c1");
        expect(listed.events.map((event) => event.status)).toEqual(["pending", "confirmed", "out_for_delivery"]);
    });

    it("records the buyer's own cancel", async () => {
        const order = await homeOrder();
        await cancelOrderAsBuyer(handle.db, "c1", order.id);
        const tracked = await getOrderForBuyer(handle.db, "c1", order.id);
        expect(tracked?.events.map((event) => event.status)).toEqual(["pending", "cancelled"]);
        expect(buildTimeline(tracked!, NOW).steps.at(-1)?.state).toBe("cancelled");
    });

    it("shows the tracking page only to the buyer who placed the order", async () => {
        const order = await homeOrder();
        expect(await getOrderForBuyer(handle.db, "c1", order.id)).not.toBeNull();
        expect(await getOrderForBuyer(handle.db, "u2", order.id)).toBeNull();
        expect(await getOrderForBuyer(handle.db, "c1", "no-such-order")).toBeNull();
    });

    it("loads what the tracking page shows: address, slot and each item's farm", async () => {
        const order = await homeOrder();
        const tracked = await getOrderForBuyer(handle.db, "c1", order.id);
        expect(tracked?.deliveryAddress.id).toBe("a-c1b");
        expect(tracked?.deliverySlot?.startsAt).toBeInstanceOf(Date);
        expect(tracked?.items[0].listing.farm.name).toBeTruthy();
        expect(tracked?.items[0].listing.product.unit).toBeTruthy();
    });
});
