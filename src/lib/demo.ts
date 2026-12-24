import type { Role } from "@/lib/roles";

/**
 * The seeded demo accounts (`npm run db:seed`). They show in development, and on a deployed demo
 * with NEXT_PUBLIC_DEMO_MODE=true, so a visitor can try every side of the marketplace.
 */
export const SHOW_DEMO_ACCOUNTS = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEMO_MODE === "true";

export const DEMO_PASSWORD = "farmconnect-demo";

export const DEMO_ACCOUNTS = [
    { role: "farmer", label: "Farmer", short: "Farmer", email: "kisan@example.com", blurb: "List produce, see what to harvest" },
    { role: "restaurant", label: "Restaurant", short: "Restaurant", email: "chef@example.com", blurb: "Bulk orders, order again" },
    { role: "customer", label: "Home delivery", short: "Home", email: "priya@example.com", blurb: "Shop for the week" },
    { role: "broker", label: "Delivery partner", short: "Delivery", email: "broker@example.com", blurb: "Today's run, pickups and drops" },
] as const satisfies readonly { role: Role; label: string; short: string; email: string; blurb: string }[];

export type DemoAccount = (typeof DEMO_ACCOUNTS)[number];

/** The demo account with this email, if it is one. Real accounts never get the role switcher. */
export function demoAccountFor(email: string | null | undefined): DemoAccount | undefined {
    if (!email) return undefined;
    const normalized = email.trim().toLowerCase();
    return DEMO_ACCOUNTS.find((account) => account.email === normalized);
}
