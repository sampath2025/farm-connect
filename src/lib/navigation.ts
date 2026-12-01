import { ClipboardList, LayoutDashboard, Route, ShoppingBasket, Truck, Wheat, type LucideIcon } from "lucide-react";
import type { Role } from "./roles";

export type NavLink = { href: string; label: string; icon: LucideIcon };

/** The dashboard links each role sees, in the sidebar on desktop and the tab bar on phones. */
export const NAV: Record<Role, NavLink[]> = {
    farmer: [{ href: "/farmer", label: "My farm", icon: LayoutDashboard }],
    restaurant: [
        { href: "/restaurant", label: "Marketplace", icon: ShoppingBasket },
        { href: "/restaurant/rice", label: "Rice bags", icon: Wheat },
        { href: "/restaurant/orders", label: "Orders", icon: ClipboardList },
    ],
    customer: [
        { href: "/shop", label: "Shop", icon: ShoppingBasket },
        { href: "/shop/rice", label: "Rice bags", icon: Wheat },
        { href: "/shop/orders", label: "My orders", icon: ClipboardList },
    ],
    broker: [
        { href: "/broker", label: "Deliveries", icon: Truck },
        { href: "/broker/run", label: "Today's run", icon: Route },
    ],
    admin: [
        { href: "/farmer", label: "Farmer view", icon: LayoutDashboard },
        { href: "/restaurant", label: "Restaurant view", icon: ShoppingBasket },
        { href: "/broker", label: "Deliveries", icon: Truck },
        { href: "/broker/run", label: "Today's run", icon: Route },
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
