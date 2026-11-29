import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DbHandle } from "@/db/client";
import { deliveries, deliverySlots, listings } from "@/db/schema";
import { DomainError } from "../errors";
import { getMarketplaceListings } from "../listings";
import { getOpenOrders, getOrdersForFarmer, placeOrder, updateOrderStatus } from "../orders";
import { freshDatabase } from "./helpers";

let handle: DbHandle;

beforeEach(async () => {
    handle = await freshDatabase();
});
afterEach(async () => {
    await handle.close();
});

async function slotFor(zoneId: string) {
    const [slot] = await handle.db.select().from(deliverySlots).where(eq(deliverySlots.zoneId, zoneId)).limit(1);
    return slot;
}

async function stockOf(listingId: string) {
    const [row] = await handle.db.select().from(listings).where(eq(listings.id, listingId));
    return row;
}

describe("marketplace", () => {
    it("shows each buyer type its own minimum order and the margin price", async () => {
        const forRestaurant = await getMarketplaceListings(handle.db, { buyerType: "restaurant" });
        const forHome = await getMarketplaceListings(handle.db, { buyerType: "household" });
        const onions = (list: typeof forHome) => list.find((l) => l.id === "l2")!;

        expect(forRestaurant).toHaveLength(8);
        expect(onions(forRestaurant).minOrder).toBe(5);
        expect(onions(forHome).minOrder).toBe(1);
        expect(onions(forHome).pricePaise).toBe(4600);
    });

    it("filters by search text and category", async () => {
        const results = await getMarketplaceListings(handle.db, { search: "onion" });
        expect(results.map((l) => l.id)).toEqual(["l2"]);
        const fruit = await getMarketplaceListings(handle.db, { category: "fruit" });
        expect(fruit.every((l) => l.product.category === "fruit")).toBe(true);
    });
});

describe("restaurant orders", () => {
    it("reserves stock, prices with margin and schedules a delivery", async () => {
        const order = await placeOrder(handle.db, {
            buyerId: "u2",
            buyerType: "restaurant",
            restaurantId: "r-u2",
            deliveryAddressId: "a-u2",
            items: [{ listingId: "l2", quantity: 10 }],
        });

        expect(order.totalPaise).toBe(46000);
        expect(order.marginPaise).toBe(6000);
        expect(order.deliveryFeePaise).toBe(0);
        expect((await stockOf("l2")).quantityAvailable).toBe(190);
        const [delivery] = await handle.db.select().from(deliveries).where(eq(deliveries.orderId, order.id));
        expect(delivery.status).toBe("scheduled");
    });

    it("rejects quantities below the restaurant minimum", async () => {
        await expect(
            placeOrder(handle.db, {
                buyerId: "u2",
                buyerType: "restaurant",
                restaurantId: "r-u2",
                deliveryAddressId: "a-u2",
                items: [{ listingId: "l2", quantity: 2 }],
            })
        ).rejects.toMatchObject({ code: "below_minimum" });
    });

    it("refuses to order for someone else's restaurant", async () => {
        await expect(
            placeOrder(handle.db, {
                buyerId: "u2",
                buyerType: "restaurant",
                restaurantId: "r-u5",
                deliveryAddressId: "a-u2",
                items: [{ listingId: "l2", quantity: 10 }],
            })
        ).rejects.toMatchObject({ code: "forbidden" });
    });
});

describe("home delivery orders", () => {
    it("books a slot and charges the zone delivery fee", async () => {
        const slot = await slotFor("z-mum-w");
        const order = await placeOrder(handle.db, {
            buyerId: "c1",
            buyerType: "household",
            deliveryAddressId: "a-c1b",
            deliverySlotId: slot.id,
            items: [{ listingId: "l7", quantity: 2 }],
        });

        expect(order.subtotalPaise).toBe(4600);
        expect(order.deliveryFeePaise).toBe(4900);
        expect(order.smallCartFeePaise).toBe(2500);
        expect(order.totalPaise).toBe(12000);
        const [after] = await handle.db.select().from(deliverySlots).where(eq(deliverySlots.id, slot.id));
        expect(after.booked).toBe(1);
    });

    it("rejects an address outside every delivery zone", async () => {
        const slot = await slotFor("z-mum-w");
        await expect(
            placeOrder(handle.db, {
                buyerId: "c1",
                buyerType: "household",
                deliveryAddressId: "a-c1",
                deliverySlotId: slot.id,
                items: [{ listingId: "l7", quantity: 1 }],
            })
        ).rejects.toMatchObject({ code: "slot_wrong_zone" });
    });

    it("rejects a full slot and leaves stock untouched", async () => {
        const slot = await slotFor("z-pune");
        await handle.db.update(deliverySlots).set({ booked: slot.capacity }).where(eq(deliverySlots.id, slot.id));

        await expect(
            placeOrder(handle.db, {
                buyerId: "c2",
                buyerType: "household",
                deliveryAddressId: "a-c2",
                deliverySlotId: slot.id,
                items: [{ listingId: "l6", quantity: 3 }],
            })
        ).rejects.toBeInstanceOf(DomainError);
        expect((await stockOf("l6")).quantityAvailable).toBe(200);
    });

    it("needs a delivery slot", async () => {
        await expect(
            placeOrder(handle.db, {
                buyerId: "c2",
                buyerType: "household",
                deliveryAddressId: "a-c2",
                items: [{ listingId: "l6", quantity: 3 }],
            })
        ).rejects.toThrow(/delivery slot/);
    });
});

describe("stock", () => {
    it("marks a listing sold out at zero and rejects overselling", async () => {
        const base = { buyerId: "u2", buyerType: "restaurant" as const, restaurantId: "r-u2", deliveryAddressId: "a-u2" };
        await placeOrder(handle.db, { ...base, items: [{ listingId: "l5", quantity: 45 }] });
        expect((await stockOf("l5")).status).toBe("sold_out");

        await expect(placeOrder(handle.db, { ...base, items: [{ listingId: "l5", quantity: 5 }] })).rejects.toMatchObject({
            code: "listing_unavailable",
        });
    });
});

describe("order lifecycle", () => {
    it("moves through delivery and marks cash on delivery as paid", async () => {
        const order = await placeOrder(handle.db, {
            buyerId: "u5",
            buyerType: "restaurant",
            restaurantId: "r-u5",
            deliveryAddressId: "a-u5",
            items: [{ listingId: "l4", quantity: 20 }],
        });

        await updateOrderStatus(handle.db, order.id, "confirmed", "u3");
        await updateOrderStatus(handle.db, order.id, "out_for_delivery");
        const delivered = await updateOrderStatus(handle.db, order.id, "delivered");

        expect(delivered.paymentStatus).toBe("paid");
        const [delivery] = await handle.db.select().from(deliveries).where(eq(deliveries.orderId, order.id));
        expect(delivery).toMatchObject({ status: "delivered", brokerId: "u3" });
        await expect(updateOrderStatus(handle.db, order.id, "cancelled")).rejects.toMatchObject({
            code: "invalid_transition",
        });
    });

    it("returns stock and the slot when cancelled", async () => {
        const slot = await slotFor("z-pune");
        const order = await placeOrder(handle.db, {
            buyerId: "c2",
            buyerType: "household",
            deliveryAddressId: "a-c2",
            deliverySlotId: slot.id,
            items: [{ listingId: "l6", quantity: 3 }],
        });
        await updateOrderStatus(handle.db, order.id, "cancelled");

        expect((await stockOf("l6")).quantityAvailable).toBe(200);
        const [after] = await handle.db.select().from(deliverySlots).where(eq(deliverySlots.id, slot.id));
        expect(after.booked).toBe(0);
    });

    it("shows a farmer only their own lines and the broker every open order", async () => {
        const order = await placeOrder(handle.db, {
            buyerId: "u2",
            buyerType: "restaurant",
            restaurantId: "r-u2",
            deliveryAddressId: "a-u2",
            items: [
                { listingId: "l2", quantity: 10 },
                { listingId: "l4", quantity: 10 },
            ],
        });

        const forU1 = await getOrdersForFarmer(handle.db, "u1");
        expect(forU1).toHaveLength(1);
        expect(forU1[0].lines.map((line) => line.listing.id)).toEqual(["l2"]);

        const open = await getOpenOrders(handle.db);
        expect(open.map((o) => o.id)).toContain(order.id);
        expect(open[0].items).toHaveLength(2);
    });
});
