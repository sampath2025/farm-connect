"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { activeHref, navFor } from "@/lib/navigation";
import type { Role } from "@/lib/roles";

/** Sidebar links on a computer. */
export function SidebarNav({ role, roleLabel }: { role: Role | null; roleLabel: string | null }) {
    const pathname = usePathname();
    const links = navFor(role);
    const active = activeHref(links, pathname);

    return (
        <nav className="flex-1 space-y-1 p-4" aria-label="Main">
            {roleLabel && <p className="px-3 pb-2 pt-1 text-sm font-medium text-muted-foreground">{roleLabel}</p>}
            {links.map(({ href, label, icon: Icon }) => (
                <Link
                    key={href}
                    href={href}
                    aria-current={active === href ? "page" : undefined}
                    className={`flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                        active === href ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                >
                    <Icon className="h-5 w-5" />
                    {label}
                </Link>
            ))}
        </nav>
    );
}

/** Bottom tab bar on phones, so every page of a role is one thumb tap away. */
export function MobileTabBar({ role }: { role: Role | null }) {
    const pathname = usePathname();
    const tabs = navFor(role);
    if (tabs.length === 0) return null;
    const active = activeHref(tabs, pathname);

    return (
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
            <ul className="mx-auto grid max-w-md" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
                {tabs.map(({ href, label, icon: Icon }) => {
                    const isActive = active === href;
                    return (
                        <li key={href}>
                            <Link
                                href={href}
                                aria-current={isActive ? "page" : undefined}
                                className={`flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors ${isActive ? "text-primary" : "text-muted-foreground"}`}
                            >
                                <span className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${isActive ? "bg-primary/10" : ""}`}>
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
