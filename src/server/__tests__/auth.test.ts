import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { accounts, users } from "@/db/schema";
import { DEMO_PIN } from "@/lib/demo";
import { TERMS_VERSION } from "@/lib/terms";
import { createAuth } from "../auth";
import { freshDatabase } from "./helpers";

const SECRET = "test-secret-that-is-long-enough-for-better-auth";

async function setup() {
    const handle = await freshDatabase();
    const auth = createAuth(handle.db, { nextCookies: false, secret: SECRET });
    return { ...handle, auth };
}

describe("sign-up and sign-in", () => {
    it("creates an account with the chosen role and hashes the password", async () => {
        const { db, auth, close } = await setup();
        const result = await auth.api.signUpEmail({
            body: { name: "Meera Patil", email: "meera@example.com", password: "4821", role: "farmer", termsVersion: TERMS_VERSION },
        });
        expect(result.user.role).toBe("farmer");

        const [account] = await db.select().from(accounts).where(eq(accounts.userId, result.user.id));
        expect(account.providerId).toBe("credential");
        expect(account.password).toBeTruthy();
        expect(account.password).not.toContain("4821");
        await close();
    });

    it("defaults to a home delivery customer when no role is given", async () => {
        const { db, auth, close } = await setup();
        const result = await auth.api.signUpEmail({
            body: { name: "Kabir Rao", email: "kabir@example.com", password: "7305", termsVersion: TERMS_VERSION },
        });
        const [user] = await db.select().from(users).where(eq(users.id, result.user.id));
        expect(user.role).toBe("customer");
        await close();
    });

    it("refuses to let anyone sign up as an admin", async () => {
        const { auth, close } = await setup();
        await expect(
            auth.api.signUpEmail({ body: { name: "Mallory", email: "mallory@example.com", password: "9142", role: "admin", termsVersion: TERMS_VERSION } })
        ).rejects.toThrow(/role/);
        await close();
    });

    it("lets a delivery partner sign up, but not approve themselves", async () => {
        const { db, auth, close } = await setup();
        const body = { name: "Ravi", email: "ravi@example.com", password: "9142", role: "broker", termsVersion: TERMS_VERSION };
        await expect(auth.api.signUpEmail({ body: { ...body, partnerApprovedAt: new Date() } as never })).rejects.toThrow(/partnerApprovedAt/);
        const { user } = await auth.api.signUpEmail({ body });
        const [row] = await db.select().from(users).where(eq(users.id, user.id));
        expect(row).toMatchObject({ role: "broker", partnerApprovedAt: null });
        await close();
    });

    it("needs the terms agreed to, and records which version and when", async () => {
        const { db, auth, close } = await setup();
        const body = { name: "Asha", email: "asha@example.com", password: "6042" };
        await expect(auth.api.signUpEmail({ body })).rejects.toThrow(/agree to the terms/);
        await expect(auth.api.signUpEmail({ body: { ...body, termsVersion: "1999-01-01" } })).rejects.toThrow(/agree to the terms/);
        const { user } = await auth.api.signUpEmail({ body: { ...body, termsVersion: TERMS_VERSION } });
        const [row] = await db.select().from(users).where(eq(users.id, user.id));
        expect(row.termsVersion).toBe(TERMS_VERSION);
        expect(row.termsAcceptedAt).toBeInstanceOf(Date);
        await close();
    });

    it("signs in a seeded demo user and rejects a wrong password", async () => {
        const { auth, close } = await setup();
        const ok = await auth.api.signInEmail({ body: { email: "chef@example.com", password: DEMO_PIN } });
        expect(ok.user.id).toBe("u2");
        expect(ok.token).toBeTruthy();

        await expect(
            auth.api.signInEmail({ body: { email: "chef@example.com", password: "wrong-password" } })
        ).rejects.toThrow();
        await close();
    });

    it("doesn't let a signed-in user change their own role, terms or approval", async () => {
        const { db, auth, close } = await setup();
        const { headers, response } = await auth.api.signUpEmail({
            body: { name: "Meera", email: "meera@example.com", password: "4821", role: "farmer", termsVersion: TERMS_VERSION },
            returnHeaders: true,
        });
        const cookie = headers.get("set-cookie")!.split(";")[0];
        const update = (body: object) => auth.api.updateUser({ headers: new Headers({ cookie }), body: body as never });

        await expect(update({ role: "admin" })).rejects.toThrow(/role/);
        await expect(update({ partnerApprovedAt: new Date() })).rejects.toThrow();
        await expect(update({ termsVersion: "x" })).rejects.toThrow();
        await update({ name: "Meera Patil" });

        const [user] = await db.select().from(users).where(eq(users.id, response.user.id));
        expect(user).toMatchObject({ role: "farmer", name: "Meera Patil", partnerApprovedAt: null });
        await close();
    });
});

describe("the shared sample accounts", () => {
    async function sampleSession() {
        const env = await setup();
        const { headers } = await env.auth.api.signInEmail({ body: { email: "priya@example.com", password: DEMO_PIN }, returnHeaders: true });
        return { ...env, headers: new Headers({ cookie: headers.get("set-cookie")!.split(";")[0] }) };
    }

    it("can't have their PIN, name or email changed by a visitor", async () => {
        const { db, auth, headers, close } = await sampleSession();
        await expect(auth.api.changePassword({ headers, body: { currentPassword: DEMO_PIN, newPassword: "1111", revokeOtherSessions: true } })).rejects.toThrow(/shared/);
        await expect(auth.api.updateUser({ headers, body: { name: "Vandal" } })).rejects.toThrow(/shared/);
        const [user] = await db.select().from(users).where(eq(users.id, "c1"));
        expect(user.name).toBe("Sravani Reddy");
        const again = await auth.api.signInEmail({ body: { email: "priya@example.com", password: DEMO_PIN } });
        expect(again.user.id).toBe("c1");
        await close();
    });

    it("don't show one visitor another's sessions, or let them end those", async () => {
        const { auth, headers, close } = await sampleSession();
        await expect(auth.api.listSessions({ headers })).rejects.toThrow(/shared/);
        await expect(auth.api.revokeOtherSessions({ headers })).rejects.toThrow(/shared/);
        expect((await auth.api.getSession({ headers }))?.user.id).toBe("c1");
        await close();
    });

    it("open with the public PIN on a database that still holds the old long password", async () => {
        const { db, auth, close } = await setup();
        await db.update(accounts).set({ password: await hashPassword("harvest-2026") });
        const ok = await auth.api.signInEmail({ body: { email: "broker@example.com", password: DEMO_PIN } });
        expect(ok.user.id).toBe("u3");
        await close();
    });
});

describe("changing a PIN", () => {
    it("needs the current PIN, and locks after five wrong ones", async () => {
        const { auth, close } = await setup();
        const { headers } = await auth.api.signUpEmail({ body: { name: "Kabir", email: "kabir@example.com", password: "7305", termsVersion: TERMS_VERSION }, returnHeaders: true });
        const mine = new Headers({ cookie: headers.get("set-cookie")!.split(";")[0] });
        const change = (currentPassword: string, newPassword: string) => auth.api.changePassword({ headers: mine, body: { currentPassword, newPassword } });

        await expect(change("7305", "12")).rejects.toThrow(/4 digits/);
        await change("7305", "5930");
        expect((await auth.api.signInEmail({ body: { email: "kabir@example.com", password: "5930" } })).user.name).toBe("Kabir");

        for (let i = 0; i < 5; i++) await expect(change("0000", "1468")).rejects.toThrow();
        await expect(change("5930", "1468")).rejects.toThrow(/Too many wrong PINs/);
        await close();
    });
});
