import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DbHandle } from "@/db/client";
import { accounts, addresses, farms, listings, orders, sessions, users } from "@/db/schema";
import { deleteAccount } from "../account";
import { placeOrder } from "../orders";
import { addAddress } from "../profile";
import { getAvailableSlots } from "../slots";
import { addRealFarm, freshDatabase } from "./helpers";

let handle: DbHandle;
const NOW = new Date("2026-12-01T06:00:00Z");

beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOW });
    handle = await freshDatabase();
    await addRealFarm(handle.db, NOW);
});
afterEach(async () => {
    vi.useRealTimers();
    await handle.close();
});

/** A real (non-demo) account with a password sign-in and a live session. */
async function newUser(id: string, role: "customer" | "farmer" = "customer") {
    const db = handle.db;
    await db.insert(users).values({ id, name: "Lakshmi", email: `${id}@mail.test`, role, phone: "9000000000" });
    await db.insert(accounts).values({ id: `acc-${id}`, userId: id, accountId: id, providerId: "credential", password: "hash" });
    await db.insert(sessions).values({ id: `ses-${id}`, userId: id, token: `tok-${id}`, expiresAt: new Date("2027-01-01") });
}

async function orderFrom(userId: string) {
    const { address } = await addAddress(handle.db, userId, { line1: "3-4-56 Subhash Nagar", city: "Nizamabad", state: "Telangana", pincode: "503002" });
    const [slot] = await getAvailableSlots(handle.db, "z-nzb", "live");
    const order = await placeOrder(handle.db, {
        buyerId: userId,
        buyerType: "household",
        deliveryAddressId: address.id,
        deliverySlotId: slot.id,
        items: [{ listingId: "l-real", quantity: 2 }],
    });
    return { order, address };
}

describe("deleting an account", () => {
    it("removes someone with no orders completely", async () => {
        await newUser("u-new");
        await addAddress(handle.db, "u-new", { line1: "Plot 9, Pragathi Nagar", city: "Nizamabad", state: "Telangana", pincode: "503001" });

        expect(await deleteAccount(handle.db, "u-new")).toEqual({ anonymised: false });
        expect(await handle.db.select().from(users).where(eq(users.id, "u-new"))).toHaveLength(0);
        expect(await handle.db.select().from(addresses).where(eq(addresses.userId, "u-new"))).toHaveLength(0);
        expect(await handle.db.select().from(sessions).where(eq(sessions.userId, "u-new"))).toHaveLength(0);
    });

    it("removes a farmer's farm and listings when nobody has ordered from them", async () => {
        await newUser("u-farm", "farmer");
        await handle.db.insert(farms).values({ id: "f-new", ownerId: "u-farm", name: "Lakshmi's Field", district: "Nizamabad", state: "Telangana" });
        await handle.db.insert(listings).values({ id: "l-new", farmId: "f-new", productId: "p2", title: "Onions", quantityAvailable: 10, basePricePaise: 4000, availableFrom: "2026-12-01" });

        await deleteAccount(handle.db, "u-farm");
        expect(await handle.db.select().from(farms).where(eq(farms.id, "f-new"))).toHaveLength(0);
        expect(await handle.db.select().from(listings).where(eq(listings.id, "l-new"))).toHaveLength(0);
    });

    it("refuses while an order is still on its way", async () => {
        await newUser("u-busy");
        await orderFrom("u-busy");
        await expect(deleteAccount(handle.db, "u-busy")).rejects.toThrow(/haven't been delivered/);
        expect(await handle.db.select().from(users).where(eq(users.id, "u-busy"))).toHaveLength(1);
    });

    it("anonymises someone with past orders and keeps the orders", async () => {
        await newUser("u-past");
        const { order, address } = await orderFrom("u-past");
        await handle.db.update(orders).set({ status: "delivered", notes: "Ring twice" }).where(eq(orders.id, order.id));
        const { address: spare } = await addAddress(handle.db, "u-past", { line1: "Flat 2, Vinayak Nagar", city: "Nizamabad", state: "Telangana", pincode: "503003" });

        expect(await deleteAccount(handle.db, "u-past")).toEqual({ anonymised: true });

        const [user] = await handle.db.select().from(users).where(eq(users.id, "u-past"));
        expect(user).toMatchObject({ name: "Deleted account", email: "deleted-u-past@deleted.invalid", phone: null });
        expect(await handle.db.select().from(accounts).where(eq(accounts.userId, "u-past"))).toHaveLength(0);
        expect(await handle.db.select().from(sessions).where(eq(sessions.userId, "u-past"))).toHaveLength(0);

        const [kept] = await handle.db.select().from(orders).where(eq(orders.id, order.id));
        expect(kept).toMatchObject({ status: "delivered", notes: null, deliveryCode: null });
        const [onOrder] = await handle.db.select().from(addresses).where(eq(addresses.id, address.id));
        expect(onOrder).toMatchObject({ line1: "Address removed", line2: null, pincode: "503002" });
        expect(await handle.db.select().from(addresses).where(eq(addresses.id, spare.id))).toHaveLength(0);
    });

    it("never deletes the shared sample accounts", async () => {
        await expect(deleteAccount(handle.db, "c1")).rejects.toThrow(/sample accounts are shared/);
        await expect(deleteAccount(handle.db, "u1")).rejects.toThrow(/sample accounts are shared/);
    });
});
