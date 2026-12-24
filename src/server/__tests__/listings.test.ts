import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DbHandle } from "@/db/client";
import { archiveListing, createListing, getListingsForFarmer, getMarketplaceListings, updateListing } from "../listings";
import { freshDatabase } from "./helpers";

let handle: DbHandle;
beforeEach(async () => {
    handle = await freshDatabase();
});
afterEach(async () => {
    await handle.close();
});

describe("farmer listings", () => {
    it("creates, updates and archives a listing on the farmer's own farm", async () => {
        const created = await createListing(handle.db, "u1", "f-u1", {
            productId: "p2",
            title: "Ankapur Red Onions, second harvest",
            quantityAvailable: 300,
            minOrderRestaurant: 10,
            basePricePaise: 3800,
            availableFrom: "2026-12-05",
        });
        expect(created.status).toBe("active");

        const updated = await updateListing(handle.db, "u1", created.id, { basePricePaise: 3600 });
        expect(updated.basePricePaise).toBe(3600);

        await archiveListing(handle.db, "u1", created.id);
        const market = await getMarketplaceListings(handle.db, "u2");
        expect(market.find((l) => l.id === created.id)).toBeUndefined();
        expect((await getListingsForFarmer(handle.db, "u1")).some((r) => r.listing.id === created.id)).toBe(true);
    });

    it("blocks a farmer from editing another farm's listing", async () => {
        await expect(updateListing(handle.db, "u1", "l3", { basePricePaise: 1 })).rejects.toMatchObject({ code: "forbidden" });
        await expect(
            createListing(handle.db, "u1", "f-u4", {
                productId: "p2",
                title: "Not my farm",
                quantityAvailable: 1,
                basePricePaise: 100,
                availableFrom: "2026-12-05",
            })
        ).rejects.toMatchObject({ code: "forbidden" });
    });

    it("validates input", async () => {
        await expect(
            createListing(handle.db, "u1", "f-u1", {
                productId: "p2",
                title: "x",
                quantityAvailable: 0,
                basePricePaise: 100,
                availableFrom: "not a date",
            })
        ).rejects.toThrow();
    });
});
