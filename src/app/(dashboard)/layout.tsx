"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, LayoutDashboard, Leaf, ShoppingBasket, Sprout, Truck, Wheat } from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";
import { authClient } from "@/lib/auth-client";
import { ROLE_LABELS, type Role } from "@/lib/roles";

const NAV: Record<Role, { href: string; label: string; icon: typeof Leaf }[]> = {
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
    broker: [{ href: "/broker", label: "Deliveries", icon: Truck }],
    admin: [
        { href: "/farmer", label: "Farmer view", icon: LayoutDashboard },
        { href: "/restaurant", label: "Restaurant view", icon: ShoppingBasket },
        { href: "/broker", label: "Deliveries", icon: Truck },
    ],
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const { data: session } = authClient.useSession();
    const role = (session?.user.role ?? null) as Role | null;
    const links = role ? (NAV[role] ?? []) : [];
    const initial = session?.user.name?.trim().charAt(0).toUpperCase();

    const linkClass = (href: string) =>
        `flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md transition-colors hover:bg-accent hover:text-accent-foreground ${
            pathname === href ? "bg-accent/60 text-accent-foreground" : ""
        }`;

    return (
        <div className="flex min-h-screen bg-muted/20">
            <aside className="w-64 bg-card border-r hidden md:flex flex-col">
                <div className="h-16 flex items-center px-6 border-b">
                    <Link href="/" className="flex items-center gap-2 font-bold text-xl text-primary">
                        <Leaf className="h-6 w-6" />
                        <span>FarmConnect</span>
                    </Link>
                </div>

                <nav className="flex-1 p-4 space-y-1">
                    {role && (
                        <div className="px-2 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">{ROLE_LABELS[role]}</div>
                    )}
                    {links.map(({ href, label, icon: Icon }) => (
                        <Link key={href} href={href} className={linkClass(href)}>
                            <Icon className="h-4 w-4" />
                            {label}
                        </Link>
                    ))}

                    <div className="mt-8 px-2 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Resources</div>
                    <Link href="/vertical-farming" className={linkClass("/vertical-farming")}>
                        <Sprout className="h-4 w-4" />
                        Vertical Farming
                    </Link>
                </nav>

                {session && (
                    <div className="p-4 border-t">
                        <SignOutButton />
                    </div>
                )}
            </aside>

            <main className="flex-1 flex flex-col min-w-0">
                <header className="h-16 border-b bg-card/50 backdrop-blur flex items-center justify-between px-4 md:px-6 sticky top-0 z-10">
                    <div className="flex items-center gap-3">
                        <Link href="/" className="flex items-center gap-2 font-bold text-lg text-primary md:hidden">
                            <Leaf className="h-5 w-5" />
                            <span>FarmConnect</span>
                        </Link>
                        <nav className="flex gap-3 md:hidden text-sm">
                            {links.map(({ href, label }) => (
                                <Link key={href} href={href} className={pathname === href ? "font-semibold" : "text-muted-foreground"}>
                                    {label}
                                </Link>
                            ))}
                        </nav>
                    </div>
                    <div className="flex items-center gap-3">
                        {session ? (
                            <>
                                <span className="hidden sm:block text-sm text-muted-foreground">{session.user.name}</span>
                                <div
                                    className="h-8 w-8 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center text-sm font-semibold text-primary"
                                    aria-hidden
                                >
                                    {initial}
                                </div>
                            </>
                        ) : (
                            <Link href="/login" className="text-sm font-medium hover:underline">
                                Sign in
                            </Link>
                        )}
                    </div>
                </header>
                <div className="p-4 md:p-6 max-w-7xl mx-auto w-full">{children}</div>
            </main>
        </div>
    );
}
