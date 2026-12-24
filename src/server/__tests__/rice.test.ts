import { eq, inArray } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DbHandle } from "@/db/client";
import { listings } from "@/db/schema";
import { addDemoRice, seed } from "@/db/seed";
import { pricePerKgPaise } from "@/lib/pricing";
import { createListing, getMarketplaceListings } from "../listings";
import { freshDatabase } from "./helpers";

let handle: DbHandle;
beforeEach(async () => {
    handle = await freshDatabase();
});
afterEach(async () => {
    await handle.close();
});

describe("rice bags from the farm", () => {
    it("lists only rice sold by the bag, with its bag size and price per kg", async () => {
        const rice = await getMarketplaceListings(handle.db, "c1", { buyerType: "household", riceBags: true });
        expect(rice.map((l) => l.id).sort()).toEqual(["l10", "l11", "l9"]);
        expect(rice.every((l) => l.product.unit === "bag" && l.packSizeKg !== null)).toBe(true);

        const sona = rice.find((l) => l.id === "l9")!;
        expect(sona.packSizeKg).toBe(25);
        // ₹1,250 farm price plus the 15% margin is ₹1,437.50 a bag, so ₹57.50 a kg.
        expect(sona.pricePaise).toBe(143_750);
        expect(pricePerKgPaise(sona.pricePaise, 25)).toBe(5_750);
    });

    it("keeps rice bags in the main marketplace too", async () => {
        const all = await getMarketplaceListings(handle.db, "u2", { buyerType: "restaurant" });
        expect(all.some((l) => l.id === "l9")).toBe(true);
        expect(all.find((l) => l.id === "l2")?.packSizeKg).toBeNull();
    });

    it("needs a bag size when a farmer lists rice by the bag", async () => {
        const base = { productId: "p9", title: "Sona Masoori, new crop", quantityAvailable: 20, basePricePaise: 120_000, availableFrom: "2026-12-05" };
        await expect(createListing(handle.db, "u1", "f-u1", base)).rejects.toMatchObject({ code: "invalid_input" });

        const created = await createListing(handle.db, "u1", "f-u1", { ...base, packSizeKg: 26 });
        expect(created.packSizeKg).toBe(26);
    });

    it("ignores a bag size on products sold by weight", async () => {
        const created = await createListing(handle.db, "u1", "f-u1", {
            productId: "p2",
            title: "Onions by the kilo",
            quantityAvailable: 10,
            basePricePaise: 4_000,
            packSizeKg: 5,
            availableFrom: "2026-12-05",
        });
        expect(created.packSizeKg).toBeNull();
    });

    it("adds rice to a demo database seeded before rice bags existed, once", async () => {
        await handle.db.delete(listings).where(inArray(listings.id, ["l9", "l10", "l11"]));
        expect(await seed(handle.db)).toEqual({ seeded: false });
        expect(await handle.db.select().from(listings).where(inArray(listings.id, ["l9", "l10", "l11"]))).toHaveLength(3);

        await handle.db.update(listings).set({ quantityAvailable: 3 }).where(eq(listings.id, "l9"));
        await addDemoRice(handle.db);
        const [l9] = await handle.db.select().from(listings).where(eq(listings.id, "l9"));
        expect(l9.quantityAvailable).toBe(3);
    });
});
