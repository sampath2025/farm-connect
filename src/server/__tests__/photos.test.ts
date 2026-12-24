import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray } from "drizzle-orm";
import nextConfig from "../../../next.config";
import { catalogueProducts, seedCatalogue } from "@/db/catalogue";
import { openDatabase, type DbHandle } from "@/db/client";
import { products } from "@/db/schema";
import { PRODUCE_PHOTOS, REPLACED_PHOTOS } from "@/lib/photos";

describe("produce photos", () => {
    let handle: DbHandle;
    beforeAll(async () => {
        handle = openDatabase({ url: "", dataDir: "memory" });
        await handle.migrate();
        await seedCatalogue(handle.db);
    });
    afterAll(() => handle.close());

    const photoOf = async (id: string) => (await handle.db.select().from(products).where(eq(products.id, id)))[0].imageUrl;

    it("gives every kind of produce its own photo", () => {
        const rows = catalogueProducts();
        expect(rows.filter((p) => !p.imageUrl).map((p) => p.name)).toEqual([]);
        expect(new Set(rows.map((p) => p.imageUrl)).size).toBe(rows.length);
    });

    it("only uses photo sites the app is allowed to load from", () => {
        const allowed = nextConfig.images!.remotePatterns!.map((pattern) => (pattern as { hostname: string }).hostname);
        for (const url of Object.values(PRODUCE_PHOTOS)) expect(allowed).toContain(new URL(url).hostname);
    });

    it("fills in a photo for produce that was added without one", async () => {
        await handle.db.update(products).set({ imageUrl: null }).where(inArray(products.id, ["p5", "p20"]));
        await seedCatalogue(handle.db);
        expect(await photoOf("p5")).toBe(PRODUCE_PHOTOS.p5);
        expect(await photoOf("p20")).toBe(PRODUCE_PHOTOS.p20);
    });

    it("swaps photos we've replaced, but not a photo someone chose", async () => {
        const mine = "https://images.unsplash.com/photo-mine";
        for (const [id, old] of Object.entries(REPLACED_PHOTOS)) await handle.db.update(products).set({ imageUrl: old }).where(eq(products.id, id));
        await handle.db.update(products).set({ imageUrl: mine }).where(inArray(products.id, ["p11", "p21"]));
        await seedCatalogue(handle.db);
        for (const id of ["p9", "p10", "p39"]) expect(await photoOf(id)).toBe(PRODUCE_PHOTOS[id]);
        expect(await photoOf("p11")).toBe(mine);
        expect(await photoOf("p21")).toBe(mine);
        // Loose rice keeps the photo that the bags used to borrow.
        expect(await photoOf("p3")).toBe(PRODUCE_PHOTOS.p3);
    });
});
