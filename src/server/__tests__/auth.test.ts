import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { accounts, users } from "@/db/schema";
import { DEMO_PASSWORD } from "@/db/seed";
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
            body: { name: "Meera Patil", email: "meera@example.com", password: "harvest-2026", role: "farmer" },
        });
        expect(result.user.role).toBe("farmer");

        const [account] = await db.select().from(accounts).where(eq(accounts.userId, result.user.id));
        expect(account.providerId).toBe("credential");
        expect(account.password).toBeTruthy();
        expect(account.password).not.toContain("harvest-2026");
        await close();
    });

    it("defaults to a home delivery customer when no role is given", async () => {
        const { db, auth, close } = await setup();
        const result = await auth.api.signUpEmail({
            body: { name: "Kabir Rao", email: "kabir@example.com", password: "groceries-2026" },
        });
        const [user] = await db.select().from(users).where(eq(users.id, result.user.id));
        expect(user.role).toBe("customer");
        await close();
    });

    it.each(["admin", "broker"])("refuses to let anyone sign up as %s", async (role) => {
        const { auth, close } = await setup();
        await expect(
            auth.api.signUpEmail({
                body: { name: "Mallory", email: `mallory-${role}@example.com`, password: "letmein-2026", role },
            })
        ).rejects.toThrow(/role/);
        await close();
    });

    it("signs in a seeded demo user and rejects a wrong password", async () => {
        const { auth, close } = await setup();
        const ok = await auth.api.signInEmail({ body: { email: "chef@example.com", password: DEMO_PASSWORD } });
        expect(ok.user.id).toBe("u2");
        expect(ok.token).toBeTruthy();

        await expect(
            auth.api.signInEmail({ body: { email: "chef@example.com", password: "wrong-password" } })
        ).rejects.toThrow();
        await close();
    });

    it("doesn't let a signed-in user change their own role", async () => {
        const { db, auth, close } = await setup();
        const { headers } = await auth.api.signInEmail({
            body: { email: "kisan@example.com", password: DEMO_PASSWORD },
            returnHeaders: true,
        });
        const cookie = headers.get("set-cookie")!.split(";")[0];

        await expect(
            auth.api.updateUser({ headers: new Headers({ cookie }), body: { role: "admin" } })
        ).rejects.toThrow(/role/);
        await auth.api.updateUser({ headers: new Headers({ cookie }), body: { name: "Ankapur Rythu" } });

        const [user] = await db.select().from(users).where(eq(users.id, "u1"));
        expect(user.role).toBe("farmer");
        expect(user.name).toBe("Ankapur Rythu");
        await close();
    });
});
