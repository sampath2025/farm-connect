import type { Role } from "@/lib/roles";

/**
 * The shared sample accounts. They show in development, and on a deployed site with
 * NEXT_PUBLIC_DEMO_MODE=true, so a visitor or a store reviewer can look around every side of
 * FarmConnect without signing up. Sample farms, orders and listings are kept apart from real ones
 * (see src/server/world.ts), and are tidied every day (see src/db/sample-day.ts).
 */
export const SHOW_DEMO_ACCOUNTS = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEMO_MODE === "true";

/** The PIN of every sample account. It is public on purpose, and fits the same 4-digit box everyone uses. */
export const DEMO_PIN = "2468";

export const DEMO_ACCOUNTS = [
    { role: "customer", label: "Home delivery", short: "Home", email: "priya@example.com", blurb: "Shop, check out and track an order" },
    { role: "restaurant", label: "Restaurant", short: "Restaurant", email: "chef@example.com", blurb: "Order in bulk for the morning route" },
    { role: "farmer", label: "Farmer", short: "Farmer", email: "kisan@example.com", blurb: "List produce and see what to harvest" },
    { role: "broker", label: "Delivery partner", short: "Delivery", email: "broker@example.com", blurb: "Collect from farms and hand over orders" },
] as const satisfies readonly { role: Role; label: string; short: string; email: string; blurb: string }[];

export type DemoAccount = (typeof DEMO_ACCOUNTS)[number];

/** The sample account with this email, if it is one visitors can open. Real accounts never get the role switcher. */
export function demoAccountFor(email: string | null | undefined): DemoAccount | undefined {
    if (!email) return undefined;
    const normalized = email.trim().toLowerCase();
    return DEMO_ACCOUNTS.find((account) => account.email === normalized);
}

/** Every user the sample data creates: the four visitors can open, and the neighbours that fill out the marketplace. */
export const SAMPLE_USER_IDS: readonly string[] = ["u1", "u4", "u2", "u5", "u6", "u3", "c1", "c2"];

export function isSampleUser(userId: string | null | undefined): boolean {
    return Boolean(userId) && SAMPLE_USER_IDS.includes(userId!);
}
