import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMO_PASSWORD } from "@/db/seed";
import { createAuth } from "../auth";
import { emailEnabled, sendEmail, type Email } from "../email";
import { freshDatabase } from "./helpers";

const SECRET = "test-secret-that-is-long-enough-for-better-auth";

async function setup() {
    const handle = await freshDatabase();
    const sent: Email[] = [];
    const auth = createAuth(handle.db, {
        nextCookies: false,
        secret: SECRET,
        sendEmail: async (email) => {
            sent.push(email);
        },
    });
    return { ...handle, auth, sent };
}

/** Pulls the link out of an email's text, the way a person would tap it. */
function linkIn(email: Email) {
    // Tests run without a site address, so the link can be a bare path.
    const line = email.text.split("\n").find((text) => /^(https?:\/\/|\/)\S+$/.test(text.trim()));
    if (!line) throw new Error(`no link in "${email.subject}"`);
    return new URL(line.trim(), "http://localhost");
}

describe("password reset", () => {
    it("emails a one-hour link, sets the new password and refuses the old one", async () => {
        const { auth, sent, close } = await setup();
        await auth.api.signUpEmail({ body: { name: "Meera Patil", email: "meera@example.com", password: "harvest-2026" } });
        sent.length = 0;

        await auth.api.requestPasswordReset({ body: { email: "meera@example.com", redirectTo: "/reset-password" } });
        expect(sent).toHaveLength(1);
        expect(sent[0].to).toBe("meera@example.com");
        expect(sent[0].subject).toBe("Reset your FarmConnect password");

        // The link goes to Better Auth's check, which then redirects to /reset-password?token=…
        const link = linkIn(sent[0]);
        expect(link.searchParams.get("callbackURL")).toBe("/reset-password");
        const token = link.pathname.split("/").pop()!;

        await auth.api.resetPassword({ body: { newPassword: "new-harvest-2026", token } });

        const ok = await auth.api.signInEmail({ body: { email: "meera@example.com", password: "new-harvest-2026" } });
        expect(ok.user.email).toBe("meera@example.com");
        await expect(auth.api.signInEmail({ body: { email: "meera@example.com", password: "harvest-2026" } })).rejects.toThrow();
        await close();
    });

    it("lets a reset link work only once", async () => {
        const { auth, sent, close } = await setup();
        await auth.api.signUpEmail({ body: { name: "Kabir Rao", email: "kabir@example.com", password: "groceries-2026" } });
        sent.length = 0;
        await auth.api.requestPasswordReset({ body: { email: "kabir@example.com", redirectTo: "/reset-password" } });
        const token = linkIn(sent[0]).pathname.split("/").pop()!;

        await auth.api.resetPassword({ body: { newPassword: "first-change-2026", token } });
        await expect(auth.api.resetPassword({ body: { newPassword: "second-change-2026", token } })).rejects.toThrow();
        await close();
    });

    it("answers the same for an unknown email and sends nothing", async () => {
        const { auth, sent, close } = await setup();
        const result = await auth.api.requestPasswordReset({ body: { email: "nobody@example.com", redirectTo: "/reset-password" } });
        expect(result.status).toBe(true);
        expect(sent).toHaveLength(0);
        await close();
    });

    it("keeps the demo password working after a stray reset request", async () => {
        const { auth, close } = await setup();
        await auth.api.requestPasswordReset({ body: { email: "chef@example.com", redirectTo: "/reset-password" } });
        const ok = await auth.api.signInEmail({ body: { email: "chef@example.com", password: DEMO_PASSWORD } });
        expect(ok.user.id).toBe("u2");
        await close();
    });
});

describe("email check on sign-up", () => {
    it("sends a confirm-your-email link but still signs the person in", async () => {
        const { auth, sent, close } = await setup();
        const result = await auth.api.signUpEmail({
            body: { name: "Asha Reddy", email: "asha@example.com", password: "tiffin-2026", role: "restaurant" },
        });
        expect(result.token).toBeTruthy();
        expect(result.user.emailVerified).toBe(false);
        expect(sent).toHaveLength(1);
        expect(sent[0].subject).toBe("Confirm your email for FarmConnect");

        const token = linkIn(sent[0]).searchParams.get("token")!;
        await auth.api.verifyEmail({ query: { token } });
        const signedIn = await auth.api.signInEmail({ body: { email: "asha@example.com", password: "tiffin-2026" } });
        expect(signedIn.user.emailVerified).toBe(true);
        await close();
    });
});

describe("sendEmail", () => {
    const original = { ...process.env };
    afterEach(() => {
        process.env = { ...original };
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    it("is off until RESEND_API_KEY is set", () => {
        expect(emailEnabled({})).toBe(false);
        expect(emailEnabled({ RESEND_API_KEY: "  " })).toBe(false);
        expect(emailEnabled({ RESEND_API_KEY: "re_test" })).toBe(true);
    });

    it("never emails the shared demo accounts", async () => {
        process.env.RESEND_API_KEY = "re_test";
        const fetchMock = vi.fn();
        vi.stubGlobal("fetch", fetchMock);
        await sendEmail({ to: "chef@example.com", subject: "x", text: "y" });
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("posts to Resend with the configured sender", async () => {
        process.env.RESEND_API_KEY = "re_test";
        process.env.EMAIL_FROM = "FarmConnect <hello@farmconnect.example>";
        const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
        vi.stubGlobal("fetch", fetchMock);
        await sendEmail({ to: "meera@example.com", subject: "Hello", text: "Body" });
        expect(fetchMock).toHaveBeenCalledOnce();
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe("https://api.resend.com/emails");
        expect(init.headers.Authorization).toBe("Bearer re_test");
        expect(JSON.parse(init.body)).toMatchObject({ from: "FarmConnect <hello@farmconnect.example>", to: ["meera@example.com"] });
    });
});
