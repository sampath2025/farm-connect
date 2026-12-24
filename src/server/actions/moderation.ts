"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { db } from "@/db";
import { blockFarm, reportInputSchema, reportListing, unblockFarm } from "../moderation";
import { requireRole } from "../session";
import { run } from "./run";

function refreshShops() {
    revalidatePath("/shop", "layout");
    revalidatePath("/restaurant", "layout");
}

export async function reportListingAction(listingId: string, input: z.input<typeof reportInputSchema>) {
    const user = await requireRole(["restaurant", "customer"], "/shop");
    return run(async () => {
        await reportListing(db, user.id, listingId, input);
        refreshShops();
    });
}

export async function blockFarmAction(farmId: string) {
    const user = await requireRole(["restaurant", "customer"], "/shop");
    return run(async () => {
        const farm = await blockFarm(db, user.id, farmId);
        refreshShops();
        revalidatePath("/account");
        return farm;
    });
}

export async function unblockFarmAction(farmId: string) {
    const user = await requireRole(["restaurant", "customer"], "/account");
    return run(async () => {
        await unblockFarm(db, user.id, farmId);
        refreshShops();
        revalidatePath("/account");
    });
}
