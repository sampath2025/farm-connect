import { and, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DbHandle } from "@/db/client";
import { listings, orders, users } from "@/db/schema";
import { getBundles } from "../bundles";
import { getCartItems, getMarketplaceListings } from "../listings";
import { advanceOrderAsBroker, advanceRunAsBroker, getDeliveryRun, getOpenOrders, getOrderCountsByStatus, getRunDates, getSampleCodes, placeOrder } from "../orders";
import { deliveryIsOpen, promoteAdmins, setPartnerApproval } from "../partners";
import { getDuePayouts, markPayoutPaid } from "../payouts";
import { addAddress, ensureRestaurant } from "../profile";
import { getAvailableSlots } from "../slots";
import { addBuyer, addRealFarm, freshDatabase } from "./helpers";

/** The sample accounts and real people share one database and must never meet in it. */

let handle: DbHandle;
const NOW = new Date("2026-12-01T06:00:00Z");

beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    handle = await freshDatabase();
    await addRealFarm(handle.db, NOW);
    await addBuyer(handle.db, "buyer");
});
afterEach(async () => {
    vi.useRealTimers();
    await handle.close();
});

async function realOrder(quantity = 2) {
    const { address } = await addAddress(handle.db, "buyer", { line1: "3-4-56 Subhash Nagar", city: "Nizamabad", state: "Telangana", pincode: "503002" });
    const [slot] = await getAvailableSlots(handle.db, "z-nzb", "live", NOW);
    return placeOrder(handle.db, { buyerId: "buyer", buyerType: "household", deliveryAddressId: address.id, deliverySlotId: slot.id, items: [{ listingId: "l-real", quantity }] });
}

async function sampleOrder() {
    const [slot] = await getAvailableSlots(handle.db, "z-nzb", "sample", NOW);
    return placeOrder(handle.db, { buyerId: "c1", buyerType: "household", deliveryAddressId: "a-c1b", deliverySlotId: slot.id, items: [{ listingId: "l2", quantity: 2 }] });
}

describe("real people and sample accounts", () => {
    it("see only their own side of the shop", async () => {
        const real = await getMarketplaceListings(handle.db, "buyer", { buyerType: "household" });
        expect(real.map((l) => l.id)).toEqual(["l-real"]);
        const sample = await getMarketplaceListings(handle.db, "c1", { buyerType: "household" });
        expect(sample).toHaveLength(12);
        expect(sample.some((l) => l.id === "l-real")).toBe(false);

        const [box] = await getBundles(handle.db, "buyer", "household");
        expect(box.lines.map((l) => l.listingId)).toEqual(["l-real"]);
        expect((await getCartItems(handle.db, "buyer", "household", ["l-real", "l2"])).map((l) => l.listingId)).toEqual(["l-real"]);
    });

    it("can't order across, whatever the browser sends", async () => {
        const { address } = await addAddress(handle.db, "buyer", { line1: "3-4-56 Subhash Nagar", city: "Nizamabad", state: "Telangana", pincode: "503002" });
        const [liveSlot] = await getAvailableSlots(handle.db, "z-nzb", "live", NOW);
        const [sampleSlot] = await getAvailableSlots(handle.db, "z-nzb", "sample", NOW);
        const base = { buyerId: "buyer", buyerType: "household" as const, deliveryAddressId: address.id };
        await expect(placeOrder(handle.db, { ...base, deliverySlotId: liveSlot.id, items: [{ listingId: "l2", quantity: 1 }] })).rejects.toMatchObject({ code: "listing_unavailable" });
        await expect(placeOrder(handle.db, { ...base, deliverySlotId: sampleSlot.id, items: [{ listingId: "l-real", quantity: 1 }] })).rejects.toMatchObject({ code: "not_found" });
    });

    it("keep a real buyer's name, address and order away from the open sample delivery account", async () => {
        const real = await realOrder();
        const sample = await sampleOrder();

        expect((await getOpenOrders(handle.db, "sample")).map((o) => o.id)).toEqual([sample.id]);
        expect((await getOpenOrders(handle.db, "live")).map((o) => o.id)).toEqual([real.id]);
        expect((await getDeliveryRun(handle.db, real.deliveryDate!, "sample")).map((o) => o.id)).not.toContain(real.id);
        expect((await getRunDates(handle.db, "live"))[0].open).toBe(1);
        expect(await getOrderCountsByStatus(handle.db, "live")).toEqual({ pending: 1 });

        await expect(advanceOrderAsBroker(handle.db, "u3", real.id, "confirmed")).rejects.toMatchObject({ code: "not_found" });
        await expect(advanceOrderAsBroker(handle.db, "real-partner", sample.id, "confirmed")).rejects.toMatchObject({ code: "not_found" });
        expect(await advanceRunAsBroker(handle.db, "u3", real.deliveryDate!, "confirmed")).toBe(1);
        const [untouched] = await handle.db.select().from(orders).where(eq(orders.id, real.id));
        expect(untouched.status).toBe("pending");
    });

    it("shows delivery codes to the sample delivery account only, never for a real order", async () => {
        await realOrder();
        const sample = await sampleOrder();
        expect(await getSampleCodes(handle.db, "sample")).toEqual({ [sample.id]: sample.deliveryCode });
        expect(await getSampleCodes(handle.db, "live")).toEqual({});
    });

    it("keep each side's payments to farmers apart", async () => {
        const real = await realOrder();
        await advanceOrderAsBroker(handle.db, "real-partner", real.id, "confirmed");
        await advanceOrderAsBroker(handle.db, "real-partner", real.id, "out_for_delivery");
        await advanceOrderAsBroker(handle.db, "real-partner", real.id, "delivered", real.deliveryCode!);
        const [due] = await getDuePayouts(handle.db, "2027-01-01", "live");
        expect(due.farmName).toBe("Lakshmi's Field");
        expect(await getDuePayouts(handle.db, "2027-01-01", "sample")).toEqual([]);
        await expect(markPayoutPaid(handle.db, due.payout.id, { reference: "UPI 1" + "234" }, "sample")).rejects.toMatchObject({ code: "not_found" });
    });
});

describe("when real orders are open", () => {
    it("waits for an approved delivery partner, and says so", async () => {
        await setPartnerApproval(handle.db, "real-partner", false);
        expect(await deliveryIsOpen(handle.db, "live")).toBe(false);
        expect(await deliveryIsOpen(handle.db, "sample")).toBe(true);
        await expect(realOrder()).rejects.toMatchObject({ code: "not_open_yet" });

        await setPartnerApproval(handle.db, "real-partner", true);
        await expect(realOrder()).resolves.toMatchObject({ status: "pending" });
    });

    it("never approves the sample delivery account or someone who isn't a delivery partner", async () => {
        await expect(setPartnerApproval(handle.db, "u3", true)).rejects.toMatchObject({ code: "not_found" });
        await expect(setPartnerApproval(handle.db, "buyer", true)).rejects.toMatchObject({ code: "not_found" });
    });

    it("makes admins only of accounts that already exist, and never of a sample one", async () => {
        expect(await promoteAdmins(handle.db, " Buyer@mail.test, nobody@mail.test, chef@example.com ,")).toEqual({ listed: 3, promoted: 1 });
        const [admin] = await handle.db.select().from(users).where(eq(users.id, "buyer"));
        expect(admin.role).toBe("admin");
        expect(await handle.db.select().from(users).where(and(eq(users.id, "u2"), eq(users.role, "admin")))).toEqual([]);
        expect(await promoteAdmins(handle.db, undefined)).toEqual({ listed: 0, promoted: 0 });
    });
});

describe("what a buyer is told at checkout", () => {
    it("asks them to look again when the total isn't the one they saw", async () => {
        const [slot] = await getAvailableSlots(handle.db, "z-nzb", "sample", NOW);
        const order = { buyerId: "c1", buyerType: "household" as const, deliveryAddressId: "a-c1b", deliverySlotId: slot.id, items: [{ listingId: "l2", quantity: 10 }] };
        // 10 kg at ₹46 plus ₹49 delivery.
        await expect(placeOrder(handle.db, { ...order, expectedTotalPaise: 46_000 })).rejects.toThrow(/new total is ₹509/);
        await expect(placeOrder(handle.db, { ...order, expectedTotalPaise: 50_900 })).resolves.toMatchObject({ totalPaise: 50_900 });
    });

    it("won't promise produce before it is harvested, and names it", async () => {
        await handle.db.update(listings).set({ availableFrom: "2026-12-04" }).where(eq(listings.id, "l2"));
        const slots = await getAvailableSlots(handle.db, "z-nzb", "sample", NOW);
        const order = { buyerId: "c1", buyerType: "household" as const, deliveryAddressId: "a-c1b", items: [{ listingId: "l2", quantity: 1 }] };
        const early = slots.find((s) => s.startsAt.toISOString().startsWith("2026-12-02"))!;
        const later = slots.find((s) => s.startsAt.toISOString().startsWith("2026-12-04"))!;
        await expect(placeOrder(handle.db, { ...order, deliverySlotId: early.id })).rejects.toThrow(/Ankapur Red Onions is harvested from/);
        await expect(placeOrder(handle.db, { ...order, deliverySlotId: later.id })).resolves.toBeTruthy();
    });

    it("names the item that's gone", async () => {
        await handle.db.update(listings).set({ status: "expired" }).where(eq(listings.id, "l2"));
        await expect(sampleOrder()).rejects.toThrow("Ankapur Red Onions is no longer available.");
    });

    it("doesn't take a restaurant's order for a town we don't deliver to", async () => {
        await addBuyer(handle.db, "chef", "restaurant");
        const restaurant = await ensureRestaurant(handle.db, "chef", "Meera's");
        const { address } = await addAddress(handle.db, "chef", { line1: "5 MG Road", city: "Pune", state: "Maharashtra", pincode: "411001" });
        await expect(
            placeOrder(handle.db, { buyerId: "chef", buyerType: "restaurant", restaurantId: restaurant.id, deliveryAddressId: address.id, items: [{ listingId: "l-real", quantity: 5 }] })
        ).rejects.toThrow(/don't deliver to that PIN code/);
    });
});
