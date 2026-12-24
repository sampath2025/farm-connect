"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { resolveReports } from "../moderation";
import { setPartnerApproval } from "../partners";
import { issueRecoveryCode } from "../recovery-code";
import { requireAdmin } from "../session";
import { markMessageHandled } from "../support";
import { run } from "./run";

export async function resolveReportsAction(listingId: string, decision: "hide" | "keep") {
    await requireAdmin();
    return run(async () => {
        await resolveReports(db, listingId, decision === "hide" ? "hide" : "keep");
        revalidatePath("/admin");
        revalidatePath("/shop", "layout");
        revalidatePath("/restaurant", "layout");
        revalidatePath("/farmer");
    });
}

export async function setPartnerApprovalAction(partnerId: string, approved: boolean) {
    await requireAdmin();
    return run(async () => {
        await setPartnerApproval(db, partnerId, approved === true);
        revalidatePath("/admin");
    });
}

export async function markMessageHandledAction(messageId: string) {
    await requireAdmin();
    return run(async () => {
        await markMessageHandled(db, messageId);
        revalidatePath("/admin");
    });
}

/** A new recovery code for someone who lost theirs, for staff to email to the address on the account. */
export async function issueRecoveryCodeAction(email: string) {
    await requireAdmin();
    return run(() => issueRecoveryCode(db, email));
}
