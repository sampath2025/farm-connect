"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { markPayoutPaid } from "../payouts";
import { requireRole } from "../session";
import { run } from "./run";

/** The delivery partner, who collects from buyers, records the transfer to the farmer. */
export async function markPayoutPaidAction(payoutId: string, reference: string) {
    await requireRole(["broker", "admin"], "/broker");
    return run(async () => {
        await markPayoutPaid(db, payoutId, { reference });
        revalidatePath("/broker");
        revalidatePath("/farmer");
    });
}
