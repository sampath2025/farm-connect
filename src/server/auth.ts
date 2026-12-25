import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware, getSessionFromCtx, isAPIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import type { Database } from "@/db/client";
import { ensureSamplePin } from "@/db/sample-day";
import * as schema from "@/db/schema";
import { demoAccountFor, isSampleUser } from "@/lib/demo";
import { normalizeIndianMobile } from "@/lib/phone";
import { isPin, PIN_LENGTH } from "@/lib/pin";
import { SELF_SIGNUP_ROLES } from "@/lib/roles";
import { TERMS_VERSION } from "@/lib/terms";
import { assertNotLocked, clearWrongPins, recordWrongPin } from "./pin-lockout";
import { resetPasswordEmail, sendEmail as defaultSendEmail, verifyEmailEmail, type SendEmail } from "./email";
import { APP_NAME } from "@/lib/brand";

const DEV_SECRET = "farmconnect-local-development-secret-not-for-production";

function resolveSecret() {
    const secret = process.env.AUTH_SECRET ?? process.env.BETTER_AUTH_SECRET;
    if (secret) return secret;
    // A fixed secret keeps local sign-in working with no setup. `next build` also gets it, since it
    // serves no requests. A running production server must set AUTH_SECRET, or Better Auth refuses to start.
    if (process.env.NODE_ENV !== "production" || process.env.NEXT_PHASE === "phase-production-build") {
        return DEV_SECRET;
    }
    return undefined;
}

/** On Vercel the app's own URL is known, so BETTER_AUTH_URL only needs setting for a custom domain. */
function resolveBaseUrl() {
    if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL;
    if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
        return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
    }
    if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
    return undefined;
}

/** A Vercel deployment answers on its own URL, its branch URL and the production URL. */
function vercelOrigins() {
    return [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]
        .filter((host): host is string => Boolean(host))
        .map((host) => `https://${host}`);
}

/** Phone numbers are kept in one form, so recovery can find them; anything that isn't a mobile number is dropped. */
function storedPhone(phone: unknown) {
    return phone == null || phone === "" ? null : normalizeIndianMobile(phone);
}

/**
 * What someone in a shared sample account may call. Everything else is refused: with the public PIN,
 * a visitor could otherwise change that PIN and lock out the next person, or read other visitors' sessions.
 */
const SAMPLE_ALLOWED = ["/get-session", "/sign-out", "/sign-in/email", "/sign-up/email", "/request-password-reset", "/reset-password", "/verify-email", "/ok", "/error"];

export function createAuth(
    db: Database,
    options: { nextCookies?: boolean; secret?: string; sendEmail?: SendEmail } = {}
) {
    const sendEmail = options.sendEmail ?? defaultSendEmail;
    return betterAuth({
        appName: APP_NAME,
        secret: options.secret ?? resolveSecret(),
        baseURL: resolveBaseUrl(),
        trustedOrigins: vercelOrigins(),
        database: drizzleAdapter(db, { provider: "pg", schema, usePlural: true }),
        emailAndPassword: {
            enabled: true,
            // People sign in with a 4-digit PIN; the hooks below require exactly 4 digits.
            minPasswordLength: PIN_LENGTH,
            // Sign-in doesn't wait for the email check, so people can order while the email service is set up.
            requireEmailVerification: false,
            resetPasswordTokenExpiresIn: 60 * 60,
            // A new password signs out every other device, in case the old one leaked.
            revokeSessionsOnPasswordReset: true,
            sendResetPassword: async ({ user, url }) => {
                await sendEmail({ to: user.email, ...resetPasswordEmail(user.name, url, user.email) });
            },
            // A new PIN lifts any lock from wrong guesses.
            onPasswordReset: async ({ user }) => {
                await clearWrongPins(db, user.email);
            },
        },
        emailVerification: {
            sendOnSignUp: true,
            autoSignInAfterVerification: true,
            expiresIn: 24 * 60 * 60,
            sendVerificationEmail: async ({ user, url }) => {
                await sendEmail({ to: user.email, ...verifyEmailEmail(user.name, url) });
            },
        },
        hooks: {
            before: createAuthMiddleware(async (ctx) => {
                const body = (ctx.body ?? {}) as Record<string, unknown>;
                if (ctx.path === "/sign-up/email" && !isPin(body.password)) {
                    throw new APIError("BAD_REQUEST", { message: "Your PIN must be exactly 4 digits.", code: "PIN_FORMAT" });
                }
                if ((ctx.path === "/reset-password" || ctx.path === "/change-password") && !isPin(body.newPassword)) {
                    throw new APIError("BAD_REQUEST", { message: "Your PIN must be exactly 4 digits.", code: "PIN_FORMAT" });
                }
                if (ctx.path === "/sign-in/email") {
                    await assertNotLocked(db, body.email);
                    if (typeof body.email === "string" && demoAccountFor(body.email)) await ensureSamplePin(db);
                    return;
                }
                if (ctx.path && !SAMPLE_ALLOWED.includes(ctx.path) && !ctx.path.startsWith("/reset-password/")) {
                    const session = await getSessionFromCtx(ctx).catch(() => null);
                    if (isSampleUser(session?.user.id)) {
                        throw new APIError("FORBIDDEN", { message: "The sample accounts are shared, so their details can't be changed." });
                    }
                    // The PIN is only four digits here too, so guessing the current one is counted like a sign-in.
                    if (ctx.path === "/change-password" && session) await assertNotLocked(db, session.user.email);
                }
            }),
            after: createAuthMiddleware(async (ctx) => {
                const returned = ctx.context.returned;
                if (ctx.path === "/change-password") {
                    const session = ctx.context.session ?? (await getSessionFromCtx(ctx).catch(() => null));
                    if (!session) return;
                    if (isAPIError(returned)) {
                        if (returned.body?.code === "INVALID_PASSWORD") await recordWrongPin(db, session.user.email);
                    } else {
                        await clearWrongPins(db, session.user.email);
                    }
                    return;
                }
                if (ctx.path !== "/sign-in/email") return;
                const email = (ctx.body as Record<string, unknown> | undefined)?.email;
                if (isAPIError(returned)) {
                    if (returned.statusCode === 401) await recordWrongPin(db, email);
                } else {
                    await clearWrongPins(db, email);
                }
            }),
        },
        rateLimit: {
            // Better Auth's default allows 3 sign-ins, then blocks until 10 quiet seconds pass. Someone
            // trying the demo roles one after another hit that on the fourth tap. 20 a minute per
            // address still stops password guessing.
            customRules: { "/sign-in/email": { window: 60, max: 20 } },
        },
        user: {
            additionalFields: {
                role: { type: "string", required: false, defaultValue: "customer", input: true },
                phone: { type: "string", required: false, input: true },
                /** The version of the terms ticked at sign-up. The date is set here, not by the browser. */
                termsVersion: { type: "string", required: false, input: true },
                termsAcceptedAt: { type: "date", required: false, input: false },
                partnerApprovedAt: { type: "date", required: false, input: false },
            },
        },
        databaseHooks: {
            user: {
                create: {
                    before: async (user) => {
                        const role = (user as { role?: string }).role ?? "customer";
                        if (!(SELF_SIGNUP_ROLES as readonly string[]).includes(role)) {
                            throw new APIError("BAD_REQUEST", { message: "That role can't be chosen at sign-up." });
                        }
                        if ((user as { termsVersion?: string }).termsVersion !== TERMS_VERSION) {
                            throw new APIError("BAD_REQUEST", { message: "Please agree to the terms to create an account.", code: "TERMS_NEEDED" });
                        }
                        return { data: { ...user, role, phone: storedPhone((user as { phone?: unknown }).phone), termsAcceptedAt: new Date() } };
                    },
                },
                update: {
                    // Roles are chosen once at sign-up. Nobody can promote themselves through the profile API.
                    before: async (user, context) => {
                        if (context && "role" in user) {
                            throw new APIError("FORBIDDEN", { message: "Your role can't be changed here." });
                        }
                        if (context && ("termsVersion" in user || "partnerApprovedAt" in user)) {
                            throw new APIError("FORBIDDEN", { message: "That can't be changed here." });
                        }
                        if ("phone" in user) return { data: { ...user, phone: storedPhone(user.phone) } };
                    },
                },
            },
        },
        plugins: options.nextCookies === false ? [] : [nextCookies()],
    });
}

export type Auth = ReturnType<typeof createAuth>;
