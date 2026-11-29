import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DbHandle } from "@/db/client";
import { listings } from "@/db/schema";
import { placeOrder } from "../orders";
import { getReorderLines } from "../reorder";
import { freshDatabase } from "./helpers";

let handle: DbHandle;
beforeEach(async () => {
    handle = await freshDatabase();
});
afterEach(async () => {
    await handle.close();
});

async function pastOrder() {
    return placeOrder(handle.db, {
        buyerId: "u2",
        buyerType: "restaurant",
        restaurantId: "r-u2",
        deliveryAddressId: "a-u2",
        items: [
            { listingId: "l2", quantity: 10 },
            { listingId: "l4", quantity: 10 },
        ],
    });
}

describe("order again", () => {
    it("rebuilds a past order at today's price", async () => {
        const order = await pastOrder();
        await handle.db.update(listings).set({ basePricePaise: 5000 }).where(eq(listings.id, "l2"));

        const { lines, unavailable } = await getReorderLines(handle.db, "u2", order.id);
        expect(unavailable).toEqual([]);
        const onions = lines.find((l) => l.listingId === "l2")!;
        expect(onions).toMatchObject({ quantity: 10, pricePaise: 5750, minOrder: 5 });
    });

    it("keeps quantities within today's stock and names what's gone", async () => {
        const order = await pastOrder();
        await handle.db.update(listings).set({ quantityAvailable: 6 }).where(eq(listings.id, "l2"));
        await handle.db.update(listings).set({ status: "expired" }).where(eq(listings.id, "l4"));

        const { lines, unavailable } = await getReorderLines(handle.db, "u2", order.id);
        expect(lines.map((l) => [l.listingId, l.quantity])).toEqual([["l2", 6]]);
        expect(unavailable).toHaveLength(1);
    });

    it("only shows a buyer their own orders", async () => {
        const order = await pastOrder();
        await expect(getReorderLines(handle.db, "u5", order.id)).rejects.toMatchObject({ code: "not_found" });
    });
});
