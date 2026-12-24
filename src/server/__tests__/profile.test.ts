import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DbHandle } from "@/db/client";
import { deliverySlots, deliveries, listings } from "@/db/schema";
import { getCheckoutData } from "../checkout";
import { updateListing } from "../listings";
import { advanceOrderAsBroker, cancelOrderAsBuyer, placeOrder } from "../orders";
import { addAddress, ensureRestaurant } from "../profile";
import { getAvailableSlots, SLOT_DAYS } from "../slots";
import { freshDatabase } from "./helpers";

let handle: DbHandle;
const SEEDED_AT = new Date("2026-12-01T00:00:00Z");
// The demo data is seeded for 1 Dec 2026, so the tests run at 11:30 am IST that day. Without a
// fixed clock, placing an order fails once the real date passes the seeded delivery slots.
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
    const [slot] = await getAvailableSlots(handle.db, "z-nzb", "sample", SEEDED_AT);
    return placeOrder(handle.db, {
        buyerId: "c1",
        buyerType: "household",
        deliveryAddressId: "a-c1b",
        deliverySlotId: slot.id,
        items: [{ listingId: "l2", quantity: 2 }],
    });
}

describe("addresses and zones", () => {
    it("links a new address to the zone that covers its PIN code", async () => {
        const covered = await addAddress(handle.db, "c2", { label: "Office", line1: "12 Main Road, Shakkarnagar", city: "Bodhan", state: "Telangana", pincode: "503180" });
        expect(covered.zone?.id).toBe("z-bodhan");

        const outside = await addAddress(handle.db, "c2", { line1: "1 Market Road", city: "Armoor", state: "Telangana", pincode: "503224" });
        expect(outside.zone).toBeNull();
        expect(outside.address.zoneId).toBeNull();
    });

    it("rejects a PIN code that isn't six digits", async () => {
        await expect(addAddress(handle.db, "c2", { line1: "1 Market Road", city: "Bodhan", state: "TS", pincode: "5031" })).rejects.toThrow(/PIN/);
    });

    it("gives checkout only future slots with room, per zone", async () => {
        const slots = await getAvailableSlots(handle.db, "z-nzb", "sample", SEEDED_AT);
        expect(slots).toHaveLength(SLOT_DAYS * 2);
        await handle.db.update(deliverySlots).set({ booked: 20 }).where(eq(deliverySlots.id, slots[0].id));
        expect(await getAvailableSlots(handle.db, "z-nzb", "sample", SEEDED_AT)).toHaveLength(SLOT_DAYS * 2 - 1);

        const { addresses, slotsByZone } = await getCheckoutData(handle.db, "c1", true, SEEDED_AT);
        expect(addresses.map((a) => a.zone?.id ?? null)).toEqual([null, "z-nzb"]);
        expect(Object.keys(slotsByZone)).toEqual(["z-nzb"]);
        expect(slotsByZone["z-nzb"][0].spotsLeft).toBe(20);
    });
});

describe("restaurants", () => {
    it("reuses an existing restaurant and creates one for a new account", async () => {
        expect((await ensureRestaurant(handle.db, "u2", "ignored")).id).toBe("r-u2");
        const created = await ensureRestaurant(handle.db, "c2", "Karthik's Tiffin Centre");
        expect(created.name).toBe("Karthik's Tiffin Centre");
        expect((await ensureRestaurant(handle.db, "c2", "Again")).id).toBe(created.id);
    });
});

describe("who can move an order", () => {
    it("lets the buyer cancel only their own pending order", async () => {
        const order = await homeOrder();
        await expect(cancelOrderAsBuyer(handle.db, "c2", order.id)).rejects.toThrow(/not found/);

        const cancelled = await cancelOrderAsBuyer(handle.db, "c1", order.id);
        expect(cancelled.status).toBe("cancelled");
        const [onions] = await handle.db.select().from(listings).where(eq(listings.id, "l2"));
        expect(onions.quantityAvailable).toBe(200);
    });

    it("stops the buyer cancelling once the delivery partner has confirmed", async () => {
        const order = await homeOrder();
        await advanceOrderAsBroker(handle.db, "u3", order.id, "confirmed");
        await expect(cancelOrderAsBuyer(handle.db, "c1", order.id)).rejects.toThrow(/on its way/);
    });

    it("takes an order through to delivered and records the delivery partner", async () => {
        const order = await homeOrder();
        await advanceOrderAsBroker(handle.db, "u3", order.id, "confirmed");
        await advanceOrderAsBroker(handle.db, "u3", order.id, "out_for_delivery");
        const delivered = await advanceOrderAsBroker(handle.db, "u3", order.id, "delivered", order.deliveryCode!);
        expect(delivered.paymentStatus).toBe("paid");

        const [delivery] = await handle.db.select().from(deliveries).where(eq(deliveries.orderId, order.id));
        expect(delivery.brokerId).toBe("u3");
        expect(delivery.status).toBe("delivered");
    });

    it("rejects a step the delivery partner isn't allowed to set", async () => {
        const order = await homeOrder();
        // @ts-expect-error "pending" isn't a delivery partner step
        await expect(advanceOrderAsBroker(handle.db, "u3", order.id, "pending")).rejects.toThrow();
    });
});

describe("farmer stock edits", () => {
    it("marks a listing sold out at zero and active again when restocked", async () => {
        expect((await updateListing(handle.db, "u1", "l2", { quantityAvailable: 0 })).status).toBe("sold_out");
        expect((await updateListing(handle.db, "u1", "l2", { quantityAvailable: 30 })).status).toBe("active");
    });
});
