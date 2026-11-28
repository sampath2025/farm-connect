"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { archiveListing, createListing, updateListing, type ListingInput } from "../listings";
import { createFarm, farmInputSchema } from "../profile";
import { requireRole } from "../session";
import { run } from "./run";
import type { z } from "zod";

function refresh() {
    revalidatePath("/farmer");
    revalidatePath("/restaurant");
    revalidatePath("/shop");
}

export async function createFarmAction(input: z.input<typeof farmInputSchema>) {
    const user = await requireRole(["farmer"], "/farmer");
    return run(async () => {
        const farm = await createFarm(db, user.id, input);
        refresh();
        return { farmId: farm.id };
    });
}

export async function createListingAction(farmId: string, input: ListingInput) {
    const user = await requireRole(["farmer"], "/farmer");
    return run(async () => {
        const listing = await createListing(db, user.id, farmId, input);
        refresh();
        return { listingId: listing.id };
    });
}

export async function updateListingAction(listingId: string, input: Partial<ListingInput>) {
    const user = await requireRole(["farmer"], "/farmer");
    return run(async () => {
        await updateListing(db, user.id, listingId, input);
        refresh();
    });
}

export async function archiveListingAction(listingId: string) {
    const user = await requireRole(["farmer"], "/farmer");
    return run(async () => {
        await archiveListing(db, user.id, listingId);
        refresh();
    });
}
