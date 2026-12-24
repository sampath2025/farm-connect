import { eq, inArray, notInArray, type SQL } from "drizzle-orm";
import { deliverySlots, farms, orders } from "@/db/schema";
import { isSampleUser, SAMPLE_USER_IDS } from "@/lib/demo";

/**
 * FarmConnect holds two separate worlds in one database.
 *
 * - "sample": the shared accounts anyone can open to look around. Nothing in it is real.
 * - "live": everyone who signed up. Real farms, real addresses, real phone numbers.
 *
 * They never meet. A visitor in the sample delivery account must not see a real buyer's address, and a
 * real buyer must not be able to order from a farm that doesn't exist. Every query that crosses
 * accounts takes a world, and the world always comes from who is signed in, never from the browser.
 */
export type World = "sample" | "live";

export function worldOf(userId: string): World {
    return isSampleUser(userId) ? "sample" : "live";
}

const ids = () => [...SAMPLE_USER_IDS];

/** Farms (and, through them, listings) that belong to this world. */
export function farmsIn(world: World): SQL {
    return world === "sample" ? inArray(farms.ownerId, ids()) : notInArray(farms.ownerId, ids());
}

/** Orders placed in this world. */
export function ordersIn(world: World): SQL {
    return world === "sample" ? inArray(orders.buyerId, ids()) : notInArray(orders.buyerId, ids());
}

export function slotsIn(world: World): SQL {
    return eq(deliverySlots.sample, world === "sample");
}
