"use server";

import { redirect } from "next/navigation";
import { db } from "@/db";
import { deleteAccount } from "../account";
import { getCurrentUser } from "../session";
import { run } from "./run";

/** Deletes the signed-in user's own account. Nobody can delete someone else's. */
export async function deleteMyAccountAction() {
    const user = await getCurrentUser();
    if (!user) redirect("/login?next=/account");
    return run(async () => {
        await deleteAccount(db, user.id);
        return null;
    });
}
