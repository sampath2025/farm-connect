"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { markPayoutPaid } from "../payouts";
import { requireDeliveryPartner } from "../session";
import { worldOf } from "../world";
import { run } from "./run";

/** The delivery partner, who collects from buyers, records the transfer to the farmer. */
export async function markPayoutPaidAction(payoutId: string, reference: string) {
    const user = await requireDeliveryPartner("/broker");
    return run(async () => {
        await markPayoutPaid(db, payoutId, { reference }, worldOf(user.id));
        revalidatePath("/broker");
        revalidatePath("/farmer");
    });
}
