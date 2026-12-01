"use client";

import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";
import type { Auth } from "@/server/auth";

export const authClient = createAuthClient({
    plugins: [inferAdditionalFields<Auth>()],
});

/** Better Auth allows a few sign-in tries in a short window; say so plainly instead of a bare status. */
export function friendlyAuthError(error: { status?: number; message?: string }) {
    if (error.status === 429) return "Too many tries in a row. Wait about 10 seconds, then try again.";
    return error.message ?? "Something went wrong. Please try again.";
}
