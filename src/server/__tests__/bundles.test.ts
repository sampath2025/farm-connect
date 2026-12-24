import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DbHandle } from "@/db/client";
import { listings } from "@/db/schema";
import { getBundles, type BundleDefinition } from "../bundles";
import { freshDatabase } from "./helpers";

let handle: DbHandle;
beforeEach(async () => {
    handle = await freshDatabase();
});
afterEach(async () => {
    await handle.close();
});

describe("ready-made boxes", () => {
    it("shows each buyer type only its own boxes, priced for that buyer", async () => {
        const home = await getBundles(handle.db, "c1", "household");
        const restaurant = await getBundles(handle.db, "u2", "restaurant");
        expect(home.map((b) => b.id)).toEqual(["weekly-veg-box", "dal-chawal-box"]);
        expect(restaurant.map((b) => b.id)).toEqual(["kitchen-staples"]);

        const veg = home[0];
        const onions = veg.lines.find((l) => l.listingId === "l2")!;
        // Onions are ₹40 a kg from the farm, ₹46 with the 15% margin.
        expect(onions).toMatchObject({ pricePaise: 4_600, quantity: 2 });
        expect(veg.totalPaise).toBe(veg.lines.reduce((sum, l) => sum + l.pricePaise * l.quantity, 0));
        expect(veg.unavailable).toEqual([]);
    });

    it("never puts less than a listing's minimum order in a box", async () => {
        await handle.db.update(listings).set({ minOrderHousehold: 3 }).where(eq(listings.id, "l2"));
        const [veg] = await getBundles(handle.db, "c1", "household");
        expect(veg.lines.find((l) => l.listingId === "l2")?.quantity).toBe(3);
    });

    it("picks the cheapest farm with enough stock, and names what's out", async () => {
        const definitions: BundleDefinition[] = [
            {
                id: "test",
                name: "Test box",
                description: "",
                buyerType: "household",
                items: [
                    { productId: "p2", quantity: 2 },
                    { productId: "p7", quantity: 1 },
                ],
            },
        ];
        await handle.db.insert(listings).values({
            id: "l-cheap-onion",
            farmId: "f-u4",
            productId: "p2",
            title: "Cheaper onions",
            quantityAvailable: 50,
            basePricePaise: 3_000,
            availableFrom: "2026-12-01",
        });
        await handle.db.update(listings).set({ status: "sold_out", quantityAvailable: 0 }).where(eq(listings.id, "l8"));

        const [box] = await getBundles(handle.db, "c1", "household", definitions);
        expect(box.lines.map((l) => l.listingId)).toEqual(["l-cheap-onion"]);
        expect(box.unavailable).toEqual(["Custard Apple (Seethaphal)"]);
    });

    it("leaves out a box with nothing in stock", async () => {
        await handle.db.update(listings).set({ status: "sold_out", quantityAvailable: 0 });
        expect(await getBundles(handle.db, "c1", "household")).toEqual([]);
    });
});
