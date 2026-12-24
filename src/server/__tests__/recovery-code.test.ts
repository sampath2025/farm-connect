import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { recoveryCodes, users } from "@/db/schema";
import { TERMS_VERSION } from "@/lib/terms";
import { createAuth } from "../auth";
import { createRecoveryCode, hasRecoveryCode, issueRecoveryCode, resetPinWithCode } from "../recovery-code";
import { freshDatabase } from "./helpers";

async function setup() {
    const handle = await freshDatabase();
    const auth = createAuth(handle.db, { nextCookies: false, secret: "test-secret-that-is-long-enough-for-better-auth" });
    const { user, token } = await auth.api.signUpEmail({ body: { name: "Meera", email: "meera@example.com", password: "4821", termsVersion: TERMS_VERSION } });
    const signIn = (password: string) => auth.api.signInEmail({ body: { email: "meera@example.com", password } });
    return { ...handle, auth, userId: user.id, token, signIn };
}

describe("recovery code", () => {
    it("sets a new PIN once, signs other devices out, and hands over the next code", async () => {
        const { db, auth, userId, token, signIn, close } = await setup();
        const code = await createRecoveryCode(db, userId);
        expect(code).toMatch(/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
        expect(await hasRecoveryCode(db, userId)).toBeInstanceOf(Date);

        // Typed the way people type: lower case, spaces for dashes.
        const next = await resetPinWithCode(db, { email: " Meera@Example.com ", code: code.toLowerCase().replaceAll("-", " "), pin: "5930" });
        await expect(signIn("4821")).rejects.toThrow();
        expect((await signIn("5930")).user.id).toBe(userId);
        expect(await auth.api.getSession({ headers: new Headers({ authorization: `Bearer ${token}` }) })).toBeNull();

        expect(next).not.toBe(code);
        await expect(resetPinWithCode(db, { email: "meera@example.com", code, pin: "1468" })).rejects.toThrow(/don't match/);
        await resetPinWithCode(db, { email: "meera@example.com", code: next, pin: "1468" });
        expect((await signIn("1468")).user.id).toBe(userId);
        await close();
    });

    it("keeps only a hash", async () => {
        const { db, userId, close } = await setup();
        const code = await createRecoveryCode(db, userId);
        const [row] = await db.select().from(recoveryCodes).where(eq(recoveryCodes.userId, userId));
        expect(row.codeHash).not.toContain(code.replaceAll("-", ""));
        await close();
    });

    it("answers the same for an unknown email and a wrong code, and stops after five tries", async () => {
        const { db, userId, signIn, close } = await setup();
        const code = await createRecoveryCode(db, userId);
        const wrong = "ABCD-EFGH-2345";
        const unknown = await resetPinWithCode(db, { email: "nobody@example.com", code: wrong, pin: "1111" }).catch((e) => e.message);
        for (let i = 0; i < 5; i++) {
            expect(await resetPinWithCode(db, { email: "meera@example.com", code: wrong, pin: "1111" }).catch((e) => e.message)).toBe(unknown);
        }
        await expect(resetPinWithCode(db, { email: "meera@example.com", code, pin: "1111" })).rejects.toMatchObject({ code: "too_many" });
        // Trying codes never locks the owner out of signing in.
        expect((await signIn("4821")).user.id).toBe(userId);
        await close();
    });

    it("is never made for a sample account, and staff can't reset another admin", async () => {
        const { db, userId, close } = await setup();
        await expect(createRecoveryCode(db, "c1")).rejects.toMatchObject({ code: "forbidden" });
        await expect(issueRecoveryCode(db, "priya@example.com")).rejects.toMatchObject({ code: "not_found" });

        const { code, email } = await issueRecoveryCode(db, "Meera@example.com");
        expect(email).toBe("meera@example.com");
        await resetPinWithCode(db, { email, code, pin: "5930" });

        await db.update(users).set({ role: "admin" }).where(eq(users.id, userId));
        await expect(issueRecoveryCode(db, "meera@example.com")).rejects.toMatchObject({ code: "forbidden" });
        await close();
    });
});
