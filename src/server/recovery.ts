import { and, eq, lte, ne, sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import { recoveryRequests, users } from "@/db/schema";
import { demoAccountFor } from "@/lib/demo";
import { normalizeIndianMobile } from "@/lib/phone";
import type { Auth } from "./auth";

/** Recovery emails one phone number can ask for in an hour. */
export const RECOVERY_PER_HOUR = 3;
const HOUR = 60 * 60 * 1000;

/** Counts one request for the number, and says whether it is still within the hourly limit. */
async function withinLimit(db: Database, phone: string, now: Date) {
    const windowStart = new Date(now.getTime() - HOUR);
    // Numbers are kept only for the hour they count for.
    await db.delete(recoveryRequests).where(and(lte(recoveryRequests.windowStartedAt, windowStart), ne(recoveryRequests.phone, phone)));
    const [row] = await db
        .insert(recoveryRequests)
        .values({ phone, count: 1, windowStartedAt: now })
        .onConflictDoUpdate({
            target: recoveryRequests.phone,
            set: {
                // A request after the hour is up starts a new hour.
                count: sql`case when ${recoveryRequests.windowStartedAt} <= ${windowStart} then 1 else ${recoveryRequests.count} + 1 end`,
                windowStartedAt: sql`case when ${recoveryRequests.windowStartedAt} <= ${windowStart} then ${now} else ${recoveryRequests.windowStartedAt} end`,
            },
        })
        .returning();
    return row.count <= RECOVERY_PER_HOUR;
}

/**
 * "Forgot PIN or email?" with a phone number. Every account that saved this number at checkout gets
 * the usual one-hour PIN reset email at the address it signs in with, and that email names the
 * address, so it also answers "which email did I use?".
 *
 * Nothing is ever said back about whether the number matched, and the email goes only to the address
 * already on the account, so typing someone else's number reveals nothing and reaches nobody new.
 * Returns how many emails were asked for, for tests and logs only.
 */
export async function requestPinResetByPhone(db: Database, auth: Auth, rawPhone: unknown, now = new Date()) {
    const phone = normalizeIndianMobile(rawPhone);
    if (!phone) return 0;
    if (!(await withinLimit(db, phone, now))) return 0;

    const accounts = await db.select({ email: users.email }).from(users).where(eq(users.phone, phone));
    let sent = 0;
    for (const { email } of accounts) {
        // The shared demo accounts have no inbox and need no PIN.
        if (demoAccountFor(email)) continue;
        await auth.api.requestPasswordReset({ body: { email, redirectTo: "/reset-password" } });
        sent += 1;
    }
    return sent;
}

/** Saves the number a buyer typed at checkout, in the one stored form. */
export async function savePhone(db: Database, userId: string, rawPhone: unknown) {
    const phone = normalizeIndianMobile(rawPhone);
    if (!phone) return null;
    await db.update(users).set({ phone, updatedAt: new Date() }).where(eq(users.id, userId));
    return phone;
}
