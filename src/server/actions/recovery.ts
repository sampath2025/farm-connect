"use server";

import { after } from "next/server";
import { db } from "@/db";
import { normalizeIndianMobile } from "@/lib/phone";
import { requestPinResetByPhone } from "../recovery";
import { auth } from "../session";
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
