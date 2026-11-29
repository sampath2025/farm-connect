export const ROLES = ["farmer", "restaurant", "customer", "broker", "admin"] as const;
export type Role = (typeof ROLES)[number];

/** Roles anyone can pick when creating an account. Delivery partners and admins are added by an admin. */
export const SELF_SIGNUP_ROLES = ["farmer", "restaurant", "customer"] as const satisfies readonly Role[];

export const ROLE_LABELS: Record<Role, string> = {
    farmer: "Farmer",
    restaurant: "Restaurant",
    customer: "Home delivery customer",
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
        case "admin":
            return "/broker";
        default:
            return "/shop";
    }
}

/** Only allow same-site relative paths as a post-login redirect. */
export function safeNextPath(next: string | undefined | null): string | null {
    if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
    return next;
}
