import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import type { Database } from "@/db/client";
import { accounts, recoveryCodes, sessions, users } from "@/db/schema";
import { isSampleUser } from "@/lib/demo";
import { isPin } from "@/lib/pin";
import { DomainError } from "./errors";
import { assertNotLocked, clearWrongPins, recordWrongPin } from "./pin-lockout";

/**
 * A recovery code sets a new PIN without waiting for an email. Each account has one. It is shown once,
 * works once, and only its hash is kept. Twelve characters from this alphabet can't be guessed, and the
 * letters and digits people mix up (0 and O, 1, I and L) are left out.
 */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const LENGTH = 12;

const normalise = (code: unknown) => (typeof code === "string" ? code.toUpperCase().replace(/[^A-Z0-9]/g, "") : "");
const hashCode = (code: string) => createHash("sha256").update(`farmconnect-recovery:${normalise(code)}`).digest("hex");

function newCode() {
    const letters = Array.from({ length: LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
    return letters.replace(/(.{4})(?=.)/g, "$1-");
}

/** Makes this account's recovery code, replacing any earlier one, and returns it to be shown once. */
export async function createRecoveryCode(db: Database, userId: string, now = new Date()) {
    if (isSampleUser(userId)) throw new DomainError("forbidden", "The sample accounts are shared, so they have no recovery code.");
    const code = newCode();
    await db
        .insert(recoveryCodes)
        .values({ userId, codeHash: hashCode(code), createdAt: now })
        .onConflictDoUpdate({ target: recoveryCodes.userId, set: { codeHash: hashCode(code), createdAt: now } });
    return code;
}

export async function hasRecoveryCode(db: Database, userId: string) {
    const [row] = await db.select({ createdAt: recoveryCodes.createdAt }).from(recoveryCodes).where(eq(recoveryCodes.userId, userId));
    return row?.createdAt ?? null;
}

// Counted apart from wrong PINs, so trying codes never locks the owner out of signing in.
const lockKey = (email: string) => `recovery:${email}`;

/**
 * Sets a new PIN with the email and recovery code, signs out every device, and returns the next code.
 * An unknown email, an account with no code and a wrong code all get the same answer.
 */
export async function resetPinWithCode(db: Database, input: { email: unknown; code: unknown; pin: unknown }, now = new Date()) {
    const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
    if (!email.includes("@")) throw new DomainError("invalid_input", "Enter the email you signed up with.");
    if (normalise(input.code).length !== LENGTH) throw new DomainError("invalid_input", "The recovery code is 12 letters and numbers, like ABCD-EFGH-2345.");
    if (!isPin(input.pin)) throw new DomainError("invalid_input", "Your new PIN must be exactly 4 digits.");
    await assertNotLocked(db, lockKey(email), now).catch(() => {
        throw new DomainError("too_many", "Too many tries. Wait 15 minutes, then try again.");
    });

    const [row] = await db
        .select({ userId: users.id, codeHash: recoveryCodes.codeHash })
        .from(users)
        .innerJoin(recoveryCodes, eq(recoveryCodes.userId, users.id))
        .where(eq(users.email, email));
    const given = Buffer.from(hashCode(input.code as string), "hex");
    const matches = row !== undefined && timingSafeEqual(given, Buffer.from(row.codeHash, "hex"));
    if (!matches || isSampleUser(row.userId)) {
        await recordWrongPin(db, lockKey(email), now);
        throw new DomainError("invalid_input", "That email and recovery code don't match. Check both and try again.");
    }

    const password = await hashPassword(input.pin as string);
    await db.transaction(async (tx) => {
        await tx.update(accounts).set({ password }).where(and(eq(accounts.userId, row.userId), eq(accounts.providerId, "credential")));
        // A new PIN signs out every device, in case the old one was seen by someone else.
        await tx.delete(sessions).where(eq(sessions.userId, row.userId));
    });
    await clearWrongPins(db, email);
    await clearWrongPins(db, lockKey(email));
    return createRecoveryCode(db, row.userId, now);
}

/** Makes a code for the account with this email, for staff to send there. Never for another admin's account. */
export async function issueRecoveryCode(db: Database, rawEmail: unknown, now = new Date()) {
    const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
    const [user] = await db.select({ id: users.id, email: users.email, role: users.role }).from(users).where(eq(users.email, email));
    if (!user || isSampleUser(user.id)) throw new DomainError("not_found", "No account uses that email.");
    if (user.role === "admin") throw new DomainError("forbidden", "Staff accounts can't be reset from here.");
    return { code: await createRecoveryCode(db, user.id, now), email: user.email };
}
