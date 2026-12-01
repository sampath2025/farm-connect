"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sprout } from "lucide-react";
import { activeHref, navFor, type NavLink } from "@/lib/navigation";
import type { Role } from "@/lib/roles";

const RESOURCES: NavLink[] = [{ href: "/vertical-farming", label: "Learn", icon: Sprout }];

/** Sidebar links on desktop. */
export function SidebarNav({ role, roleLabel }: { role: Role | null; roleLabel: string | null }) {
    const pathname = usePathname();
    const links = navFor(role);
    const active = activeHref([...links, ...RESOURCES], pathname);

    const itemClass = (href: string) =>
        `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            active === href ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
        }`;

    return (
        <nav className="flex-1 space-y-1 p-4" aria-label="Dashboard">
            {roleLabel && <p className="px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{roleLabel}</p>}
            {links.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} className={itemClass(href)} aria-current={active === href ? "page" : undefined}>
                    <Icon className="h-4 w-4" />
                    {label}
                </Link>
            ))}
            <p className="px-3 pb-2 pt-8 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Resources</p>
            <Link href="/vertical-farming" className={itemClass("/vertical-farming")} aria-current={active === "/vertical-farming" ? "page" : undefined}>
                <Sprout className="h-4 w-4" />
                Vertical farming
            </Link>
        </nav>
    );
}

/** Bottom tab bar on phones, so every page of a role is one thumb tap away. */
export function MobileTabBar({ role }: { role: Role | null }) {
    const pathname = usePathname();
    const links = navFor(role);
    if (links.length === 0) return null;
    const tabs = [...links, ...RESOURCES];
    const active = activeHref(tabs, pathname);

    return (
        <nav
            aria-label="Dashboard"
            className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
        >
            <ul className="mx-auto grid max-w-md" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
                {tabs.map(({ href, label, icon: Icon }) => {
                    const isActive = active === href;
                    return (
                        <li key={href}>
                            <Link
                                href={href}
                                aria-current={isActive ? "page" : undefined}
                                className={`flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                                    isActive ? "text-primary" : "text-muted-foreground"
                                }`}
                            >
                                <span className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${isActive ? "bg-primary/10" : ""}`}>
                                    <Icon className="h-5 w-5" />
                                </span>
                                <span className="max-w-full truncate px-1">{label}</span>
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
