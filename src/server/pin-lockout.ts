import { eq, sql } from "drizzle-orm";
import { APIError } from "better-auth/api";
import type { Database } from "@/db/client";
import { signInLockouts } from "@/db/schema";
import { demoAccountFor } from "@/lib/demo";
import { PIN_LOCK_MINUTES, PIN_MAX_TRIES } from "@/lib/pin";

function key(email: unknown) {
    return typeof email === "string" ? email.trim().toLowerCase() : "";
}

/**
 * The shared demo accounts are never locked: anyone could otherwise type wrong PINs at them and
 * shut out testers and Google's reviewers. Their password is long, so guessing it isn't a risk.
 */
function tracked(email: string) {
    return email !== "" && !demoAccountFor(email);
}

/** Refuses a sign-in while the email is locked, and says how long is left. */
export async function assertNotLocked(db: Database, rawEmail: unknown, now = new Date()) {
    const email = key(rawEmail);
    if (!tracked(email)) return;
    const [row] = await db.select().from(signInLockouts).where(eq(signInLockouts.email, email));
    if (!row?.lockedUntil || row.lockedUntil <= now) return;
    const minutes = Math.max(1, Math.ceil((row.lockedUntil.getTime() - now.getTime()) / 60_000));
    throw new APIError("TOO_MANY_REQUESTS", {
        message: `Too many wrong PINs. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}, or reset your PIN.`,
        code: "PIN_LOCKED",
    });
}

/** Counts a wrong PIN. The fifth in a row locks the email for 15 minutes and starts the count again. */
export async function recordWrongPin(db: Database, rawEmail: unknown, now = new Date()) {
    const email = key(rawEmail);
    if (!tracked(email)) return;
    const [row] = await db
        .insert(signInLockouts)
        .values({ email, failures: 1, updatedAt: now })
        .onConflictDoUpdate({
            target: signInLockouts.email,
            set: { failures: sql`${signInLockouts.failures} + 1`, updatedAt: now },
        })
        .returning();
    if (row.failures >= PIN_MAX_TRIES) {
        await db
            .update(signInLockouts)
            .set({ failures: 0, lockedUntil: new Date(now.getTime() + PIN_LOCK_MINUTES * 60_000), updatedAt: now })
            .where(eq(signInLockouts.email, email));
    }
}

/** A right PIN, or a new one set by reset, clears the count. */
export async function clearWrongPins(db: Database, rawEmail: unknown) {
    const email = key(rawEmail);
    if (!email) return;
    await db.delete(signInLockouts).where(eq(signInLockouts.email, email));
}
