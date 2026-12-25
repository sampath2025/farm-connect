export const ROLES = ["farmer", "restaurant", "customer", "broker", "admin"] as const;
export type Role = (typeof ROLES)[number];

/**
 * Roles anyone can pick when creating an account. A delivery partner sees no orders until someone on our team
 * approves them (see src/server/partners.ts), and admins are never made by signing up.
 */
export const SELF_SIGNUP_ROLES = ["customer", "restaurant", "farmer", "broker"] as const satisfies readonly Role[];

export const ROLE_LABELS: Record<Role, string> = {
    farmer: "Farmer",
    restaurant: "Restaurant",
    customer: "Home delivery",
    broker: "Delivery partner",
    admin: "Admin",
};

/** Where each role lands after signing in. */
export function homeFor(role: string): string {
    switch (role) {
        case "farmer":
            return "/farmer";
        case "restaurant":
            return "/restaurant";
        case "broker":
            return "/broker";
        case "admin":
            return "/admin";
        default:
            return "/shop";
    }
}

/** Only allow same-site relative paths as a post-login redirect. */
export function safeNextPath(next: string | undefined | null): string | null {
    if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
    return next;
}
