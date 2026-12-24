import { ClipboardList, LayoutDashboard, Route, ShieldCheck, ShoppingBasket, Truck, UserRound, Wheat, type LucideIcon } from "lucide-react";
import type { Role } from "./roles";

export type NavLink = { href: string; label: string; icon: LucideIcon };

const ACCOUNT: NavLink = { href: "/account", label: "Account", icon: UserRound };

/** The links each role sees, in the sidebar on a computer and the tab bar on phones. Account is always last. */
export const NAV: Record<Role, NavLink[]> = {
    farmer: [{ href: "/farmer", label: "My farm", icon: LayoutDashboard }, ACCOUNT],
    restaurant: [
        { href: "/restaurant", label: "Shop", icon: ShoppingBasket },
        { href: "/restaurant/rice", label: "Rice bags", icon: Wheat },
        { href: "/restaurant/orders", label: "Orders", icon: ClipboardList },
        ACCOUNT,
    ],
    customer: [
        { href: "/shop", label: "Shop", icon: ShoppingBasket },
        { href: "/shop/rice", label: "Rice bags", icon: Wheat },
        { href: "/shop/orders", label: "Orders", icon: ClipboardList },
        ACCOUNT,
    ],
    broker: [
        { href: "/broker", label: "Deliveries", icon: Truck },
        { href: "/broker/run", label: "Run", icon: Route },
        ACCOUNT,
    ],
    admin: [
        { href: "/admin", label: "Manage", icon: ShieldCheck },
        { href: "/broker", label: "Deliveries", icon: Truck },
        { href: "/broker/run", label: "Run", icon: Route },
        ACCOUNT,
    ],
};

export function navFor(role: Role | null): NavLink[] {
    return role ? (NAV[role] ?? []) : [];
}

/**
 * The link to highlight for a path: the longest link that is the path or a parent of it,
 * so /shop/checkout highlights Shop and /shop/rice highlights Rice bags, not both.
 */
export function activeHref(links: Pick<NavLink, "href">[], pathname: string): string | null {
    let best: string | null = null;
    for (const { href } of links) {
        const matches = pathname === href || pathname.startsWith(`${href}/`);
        if (matches && (!best || href.length > best.length)) best = href;
    }
    return best;
}
