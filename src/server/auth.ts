import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import type { Database } from "@/db/client";
import * as schema from "@/db/schema";
import { SELF_SIGNUP_ROLES } from "@/lib/roles";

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

export function createAuth(db: Database, options: { nextCookies?: boolean; secret?: string } = {}) {
    return betterAuth({
        appName: "FarmConnect",
        secret: options.secret ?? resolveSecret(),
        baseURL: process.env.BETTER_AUTH_URL,
        database: drizzleAdapter(db, { provider: "pg", schema, usePlural: true }),
        emailAndPassword: { enabled: true, minPasswordLength: 8 },
        user: {
            additionalFields: {
                role: { type: "string", required: false, defaultValue: "customer", input: true },
                phone: { type: "string", required: false, input: true },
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
                        return { data: { ...user, role } };
                    },
                },
                update: {
                    // Roles are chosen once at sign-up. Nobody can promote themselves through the profile API.
                    before: async (user, context) => {
                        if (context && "role" in user) {
                            throw new APIError("FORBIDDEN", { message: "Your role can't be changed here." });
                        }
                    },
                },
            },
        },
        plugins: options.nextCookies === false ? [] : [nextCookies()],
    });
}

export type Auth = ReturnType<typeof createAuth>;
