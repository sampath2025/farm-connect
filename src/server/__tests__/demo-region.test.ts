import { eq, inArray } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DbHandle } from "@/db/client";
import { addresses, deliverySlots, deliveryZones, farms, listings, products, users } from "@/db/schema";
import { BROKEN_IMAGES, seed } from "@/db/seed";
import { MOCK_PRODUCTS } from "@/lib/mock-data";
import { freshDatabase } from "./helpers";

let handle: DbHandle;
beforeEach(async () => {
    handle = await freshDatabase();
});
afterEach(async () => {
    await handle.close();
});

/** Puts a few rows back the way the Maharashtra demo seeded them, as on the live demo database. */
async function rewindToMaharashtra() {
    const db = handle.db;
    await db.insert(deliveryZones).values([
        { id: "z-mum-w", name: "Mumbai West", city: "Mumbai", pincodes: ["400050"] },
        { id: "z-pune", name: "Pune Central", city: "Pune", pincodes: ["411001"] },
    ]);
    await db.update(addresses).set({ zoneId: "z-mum-w", line1: "14 Hill Road, Bandra West", city: "Mumbai", state: "Maharashtra", pincode: "400050" }).where(eq(addresses.id, "a-u2"));
    await db.insert(addresses).values({ id: "a-real", userId: "c2", line1: "5 MG Road", city: "Pune", state: "Maharashtra", pincode: "411001", zoneId: "z-pune" });
    await db.update(addresses).set({ zoneId: "z-mum-w" }).where(eq(addresses.zoneId, "z-nzb"));
    await db.update(addresses).set({ zoneId: "z-pune" }).where(eq(addresses.zoneId, "z-bodhan"));
    await db.update(deliverySlots).set({ zoneId: "z-mum-w" }).where(eq(deliverySlots.zoneId, "z-nzb"));
    await db.update(deliverySlots).set({ zoneId: "z-pune" }).where(eq(deliverySlots.zoneId, "z-bodhan"));
    await db.delete(deliveryZones).where(inArray(deliveryZones.id, ["z-nzb", "z-bodhan"]));
    await db.update(users).set({ name: "Kisan Mandi (Farmers Market)" }).where(eq(users.id, "u1"));
    await db.update(farms).set({ name: "Kisan Mandi Farms", district: "Nashik", state: "Maharashtra" }).where(eq(farms.id, "f-u1"));
    // A name the visitor changed themselves on the live demo.
    await db.update(farms).set({ name: "My Own Farm" }).where(eq(farms.id, "f-u4"));
    await db.update(products).set({ name: "Kashmir Apples" }).where(eq(products.id, "p7"));
    await db.update(listings).set({ title: "Kashmiri Apples", basePricePaise: 150_000 }).where(eq(listings.id, "l8"));
    await db.delete(listings).where(eq(listings.id, "l12"));
    await db.delete(products).where(eq(products.id, "p12"));
}

describe("moving the live demo to Nizamabad", () => {
    it("renames the Maharashtra demo data and moves its zones, once", async () => {
        await rewindToMaharashtra();
        expect(await seed(handle.db)).toEqual({ seeded: false });

        const zones = await handle.db.select().from(deliveryZones);
        expect(zones.map((z) => z.id).sort()).toEqual(["z-bodhan", "z-nzb"]);

        const [kitchen] = await handle.db.select().from(addresses).where(eq(addresses.id, "a-u2"));
        expect(kitchen).toMatchObject({ zoneId: "z-nzb", line1: "14 Hyderabad Road, Vinayak Nagar", city: "Nizamabad", state: "Telangana", pincode: "503003" });
        const [other] = await handle.db.select().from(addresses).where(eq(addresses.id, "a-real"));
        expect(other).toMatchObject({ zoneId: null, city: "Pune" });

        const slotZones = await handle.db.selectDistinct({ zoneId: deliverySlots.zoneId }).from(deliverySlots);
        expect(slotZones.map((s) => s.zoneId).sort()).toEqual(["z-bodhan", "z-nzb"]);

        const [farmer] = await handle.db.select().from(users).where(eq(users.id, "u1"));
        expect(farmer.name).toBe("Ankapur Rythu Farms");
        const farmRows = await handle.db.select().from(farms).where(inArray(farms.id, ["f-u1", "f-u4"]));
        expect(farmRows.find((f) => f.id === "f-u1")).toMatchObject({ name: "Ankapur Rythu Farms", district: "Nizamabad", state: "Telangana" });
        expect(farmRows.find((f) => f.id === "f-u4")?.name).toBe("My Own Farm");

        const [apples] = await handle.db.select().from(listings).where(eq(listings.id, "l8"));
        expect(apples).toMatchObject({ title: "Seethaphal (Custard Apple), 5 kg box", basePricePaise: 60_000 });
        const [turmeric] = await handle.db.select().from(listings).where(eq(listings.id, "l12"));
        expect(turmeric).toMatchObject({ farmId: "f-u1", productId: "p12", basePricePaise: 15_000 });

        // A second run changes nothing.
        expect(await seed(handle.db)).toEqual({ seeded: false });
        expect(await handle.db.select().from(deliveryZones)).toHaveLength(2);
    });

    it("swaps photos that stopped loading, but not one a visitor chose", async () => {
        for (const [id, broken] of Object.entries(BROKEN_IMAGES)) await handle.db.update(products).set({ imageUrl: broken }).where(eq(products.id, id));
        await seed(handle.db);
        for (const [id, broken] of Object.entries(BROKEN_IMAGES)) {
            const [product] = await handle.db.select().from(products).where(eq(products.id, id));
            expect(product.imageUrl).toBe(MOCK_PRODUCTS.find((p) => p.id === id)?.imageUrl ?? null);
            expect(product.imageUrl).not.toBe(broken);
        }

        await handle.db.update(products).set({ imageUrl: "https://images.unsplash.com/photo-mine" }).where(eq(products.id, "p6"));
        await seed(handle.db);
        const [kept] = await handle.db.select().from(products).where(eq(products.id, "p6"));
        expect(kept.imageUrl).toBe("https://images.unsplash.com/photo-mine");
    });
});
