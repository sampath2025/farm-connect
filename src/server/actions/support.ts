"use server";

import { db } from "@/db";
import { isSampleUser } from "@/lib/demo";
import { getCurrentUser } from "../session";
import { sendSupportMessage } from "../support";
import { run } from "./run";

/** Sends a message from the contact page. Signing in isn't needed. */
export async function sendSupportMessageAction(input: { name: string; email: string; topic: string; message: string; website?: string }) {
    return run(async () => {
        // People never see the "website" box, so only a script fills it in. It gets the same answer and nothing is kept.
        if (input.website) return;
        const user = await getCurrentUser();
        await sendSupportMessage(db, input, user && !isSampleUser(user.id) ? user.id : null);
    });
}
