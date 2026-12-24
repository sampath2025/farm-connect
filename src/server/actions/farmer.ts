"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { isSampleUser } from "@/lib/demo";
import { TERMS_VERSION } from "@/lib/terms";
import { archiveListing, createListing, updateListing, type ListingInput } from "../listings";
import { DomainError } from "../errors";
import { createFarm, farmInputSchema } from "../profile";
import { acceptTerms } from "../account";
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

/** Publishes a listing. Buyers see it at once, so the farmer has to agree to the listing rules each time. */
export async function createListingAction(farmId: string, input: ListingInput, agreedToRules: boolean) {
    const user = await requireRole(["farmer"], "/farmer");
    return run(async () => {
        if (agreedToRules !== true) throw new DomainError("terms_needed", "Please tick the box to agree to the listing rules.");
        if (user.termsVersion !== TERMS_VERSION && !isSampleUser(user.id)) await acceptTerms(db, user.id);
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
