import Link from "next/link";
import { Leaf, UserRound } from "lucide-react";
import { MobileTabBar, SidebarNav } from "@/components/app-shell/app-nav";
import { RoleSwitcher } from "@/components/app-shell/role-switcher";
import { SignOutButton } from "@/components/sign-out-button";
import { demoAccountFor, SHOW_DEMO_ACCOUNTS } from "@/lib/demo";
import { ROLE_LABELS, type Role } from "@/lib/roles";
import { getCurrentUser } from "@/server/session";

/**
 * The signed-in app shell. It reads the session on the server, so the sidebar and tab bar
 * arrive with the page instead of appearing after a client-side session fetch.
 * Each role's own layout (farmer/, restaurant/, shop/, broker/) still enforces access.
 */
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
    const user = await getCurrentUser();
    const role = (user?.role ?? null) as Role | null;
    const roleLabel = role ? ROLE_LABELS[role] : null;
    const initial = user?.name?.trim().charAt(0).toUpperCase();
    // Demo mode: a signed-in demo account can jump to any other demo role from the header.
    const demo = SHOW_DEMO_ACCOUNTS ? demoAccountFor(user?.email) : undefined;

    return (
        <div className="flex min-h-dvh bg-muted/30">
            <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-border/70 bg-card md:flex">
                <div className="flex h-16 items-center border-b border-border/70 px-6">
                    <Logo />
                </div>
                <SidebarNav role={role} roleLabel={roleLabel} />
                {user && (
                    <div className="space-y-1 border-t border-border/70 p-4">
                        <Link
                            href="/account"
                            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                            <UserRound className="h-4 w-4" />
                            Your account
                        </Link>
                        <SignOutButton />
                    </div>
                )}
            </aside>

            <div className="flex min-w-0 flex-1 flex-col">
                <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border/70 bg-card/80 px-4 backdrop-blur-xl md:px-6">
                    <div className="md:hidden">
                        <Logo />
                    </div>
                    <p className="hidden text-sm text-muted-foreground md:block">{demo ? "Demo mode" : (roleLabel ?? "")}</p>
                    <div className="flex items-center gap-2">
                        {user ? (
                            <>
                                {demo && <RoleSwitcher current={demo.role} />}
                                <span className="hidden text-sm text-muted-foreground lg:block">{user.name}</span>
                                <Link
                                    href="/account"
                                    aria-label="Your account"
                                    className={`${demo ? "hidden sm:flex" : "flex"} h-8 w-8 items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-sm font-semibold text-primary transition-colors hover:bg-primary/20`}
                                >
                                    {initial}
                                </Link>
                                <div className="md:hidden">
                                    <SignOutButton variant="icon" />
                                </div>
                            </>
                        ) : (
                            <Link href="/login" className="text-sm font-medium hover:underline">
                                Sign in
                            </Link>
                        )}
                    </div>
                </header>
                <main className={`mx-auto w-full max-w-7xl flex-1 p-4 md:p-6 ${role ? "pb-24 md:pb-6" : ""}`}>{children}</main>
            </div>

            <MobileTabBar role={role} />
        </div>
    );
}

function Logo() {
    return (
        <Link href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight text-primary">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Leaf className="h-4 w-4" />
            </span>
            FarmConnect
        </Link>
    );
}
