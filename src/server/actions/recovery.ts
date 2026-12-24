"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { normalizeIndianMobile } from "@/lib/phone";
import { requestPinResetByPhone } from "../recovery";
import { createRecoveryCode, resetPinWithCode } from "../recovery-code";
import { auth, getCurrentUser } from "../session";
import { run } from "./run";

/**
 * "Forgot PIN or email?" with a phone number. The answer is the same whether or not the number has
 * an account, and the lookup and email happen after the answer is sent, so its timing gives nothing
 * away either.
 */
export async function requestPinResetByPhoneAction(phone: string) {
    return run(async () => {
        if (!normalizeIndianMobile(phone)) {
            return { ok: false as const, message: "Enter a 10-digit mobile number, like 98480 12345." };
        }
        after(async () => {
            try {
                await requestPinResetByPhone(db, auth, phone);
            } catch (error) {
                console.error("[recovery] phone reset failed", error);
            }
        });
        return { ok: true as const };
    });
}

/** Makes the signed-in person's recovery code. The one before it stops working. */
export async function createRecoveryCodeAction() {
    const user = await getCurrentUser();
    if (!user) redirect("/login?next=/account");
    return run(async () => {
        const code = await createRecoveryCode(db, user.id);
        revalidatePath("/account");
        return { code };
    });
}

/** Sets a new PIN from the email and recovery code, and hands back the next code to keep. */
export async function resetPinWithCodeAction(input: { email: string; code: string; pin: string }) {
    return run(async () => ({ code: await resetPinWithCode(db, input) }));
}
