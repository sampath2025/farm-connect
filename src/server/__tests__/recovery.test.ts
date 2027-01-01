import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { recoveryRequests, users } from "@/db/schema";
import { createAuth } from "../auth";
import { TERMS_VERSION } from "@/lib/terms";
import type { Email } from "../email";
import { RECOVERY_PER_HOUR, requestPinResetByPhone, savePhone } from "../recovery";
import { freshDatabase } from "./helpers";

const SECRET = "test-secret-that-is-long-enough-for-better-auth";

async function setup() {
    const handle = await freshDatabase();
    const sent: Email[] = [];
    const auth = createAuth(handle.db, { nextCookies: false, secret: SECRET, sendEmail: async (email) => void sent.push(email) });
    const signUp = async (name: string, email: string, pin: string) => {
        const { user } = await auth.api.signUpEmail({ body: { name, email, password: pin, termsVersion: TERMS_VERSION } });
        return user.id;
    };
    return { ...handle, auth, sent, signUp };
}

function linkIn(email: Email) {
    const line = email.text.split("\n").find((text) => /^(https?:\/\/|\/)\S+$/.test(text.trim()));
    if (!line) throw new Error("no link");
    return new URL(line.trim(), "http://localhost");
}

describe("recovering an account from the mobile number given at checkout", () => {
    it("emails the reset link to the account's own address, and the email names that address", async () => {
        const { db, auth, sent, signUp, close } = await setup();
        const id = await signUp("Meera Patil", "meera@example.com", "4821");
        await savePhone(db, id, "98480 12345");
        sent.length = 0;

        // Typed a different way from how it was saved.
        expect(await requestPinResetByPhone(db, auth, "+91-9848012345")).toBe(1);
        expect(sent).toHaveLength(1);
        expect(sent[0].to).toBe("meera@example.com");
        expect(sent[0].subject).toBe("Reset your Indur Fresh Farms PIN");
        expect(sent[0].text).toContain("You sign in to Indur Fresh Farms with this email address: meera@example.com");

        const token = linkIn(sent[0]).pathname.split("/").pop()!;
        await auth.api.resetPassword({ body: { newPassword: "6402", token } });
        const ok = await auth.api.signInEmail({ body: { email: "meera@example.com", password: "6402" } });
        expect(ok.user.id).toBe(id);
        await close();
    });

    it("sends nothing for a number no account has, or for text that isn't a mobile number", async () => {
        const { db, auth, sent, signUp, close } = await setup();
        await signUp("Kabir Rao", "kabir@example.com", "7305");
        sent.length = 0;
        expect(await requestPinResetByPhone(db, auth, "9000000001")).toBe(0);
        expect(await requestPinResetByPhone(db, auth, "12345")).toBe(0);
        expect(await requestPinResetByPhone(db, auth, undefined)).toBe(0);
        expect(sent).toHaveLength(0);
        await close();
    });

    it("emails every account that shares a family number, each at its own address", async () => {
        const { db, auth, sent, signUp, close } = await setup();
        await savePhone(db, await signUp("Ravi", "ravi@example.com", "1111"), "9848012345");
        await savePhone(db, await signUp("Lakshmi", "lakshmi@example.com", "2222"), "09848012345");
        sent.length = 0;
        expect(await requestPinResetByPhone(db, auth, "9848012345")).toBe(2);
        expect(sent.map((e) => e.to).sort()).toEqual(["lakshmi@example.com", "ravi@example.com"]);
        await close();
    });

    it(`allows ${RECOVERY_PER_HOUR} emails an hour per number, then starts again after the hour`, async () => {
        const { db, auth, sent, signUp, close } = await setup();
        await savePhone(db, await signUp("Asha", "asha@example.com", "3333"), "9123456789");
        sent.length = 0;
        const start = new Date("2026-12-13T10:00:00Z");
        for (let i = 0; i < RECOVERY_PER_HOUR; i++) {
            expect(await requestPinResetByPhone(db, auth, "9123456789", new Date(start.getTime() + i * 60_000))).toBe(1);
        }
        expect(await requestPinResetByPhone(db, auth, "9123456789", new Date(start.getTime() + 10 * 60_000))).toBe(0);
        expect(sent).toHaveLength(RECOVERY_PER_HOUR);
        expect(await requestPinResetByPhone(db, auth, "9123456789", new Date(start.getTime() + 61 * 60_000))).toBe(1);
        await close();
    });

    it("counts unknown numbers too, and forgets numbers once their hour is over", async () => {
        const { db, auth, close } = await setup();
        const start = new Date("2026-12-13T10:00:00Z");
        await requestPinResetByPhone(db, auth, "9000000001", start);
        expect(await db.select().from(recoveryRequests)).toHaveLength(1);
        await requestPinResetByPhone(db, auth, "9000000002", new Date(start.getTime() + 61 * 60_000));
        const left = await db.select().from(recoveryRequests);
        expect(left.map((r) => r.phone)).toEqual(["+919000000002"]);
        await close();
    });

    it("keeps phone numbers in one form however they reach the account", async () => {
        const { db, auth, close } = await setup();
        const { user } = await auth.api.signUpEmail({
            body: { name: "Imran", email: "imran@example.com", password: "4444", phone: "98480 12345", termsVersion: TERMS_VERSION } as never,
        });
        const [row] = await db.select().from(users).where(eq(users.id, user.id));
        expect(row.phone).toBe("+919848012345");
        expect(await savePhone(db, user.id, "not a number")).toBeNull();
        await close();
    });
});
