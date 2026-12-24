"use client";

import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";
import type { Auth } from "@/server/auth";

export const authClient = createAuthClient({
    plugins: [inferAdditionalFields<Auth>()],
});

/** Better Auth allows a few sign-in tries in a short window; say so plainly instead of a bare status. */
export function friendlyAuthError(error: { status?: number; message?: string; code?: string }) {
    if (error.code === "PIN_LOCKED" && error.message) return error.message;
    if (error.code === "TERMS_NEEDED") return "Please tick the box to agree to the terms.";
    if (error.code === "INVALID_PASSWORD") return "That isn't your current PIN.";
    if (error.status === 429) return "Too many tries in a row. Wait about 10 seconds, then try again.";
    if (error.code === "INVALID_EMAIL_OR_PASSWORD") return "That email and PIN don't match. After 5 wrong tries, sign-in pauses for 15 minutes.";
    if (error.code === "USER_ALREADY_EXISTS" || error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") return "That email already has an account. Sign in, or reset your PIN.";
    return error.message ?? "Something went wrong. Please try again.";
}
