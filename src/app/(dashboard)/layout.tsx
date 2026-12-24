import Link from "next/link";
import { Leaf } from "lucide-react";
import { MobileTabBar, SidebarNav } from "@/components/app-shell/app-nav";
import { RoleSwitcher } from "@/components/app-shell/role-switcher";
import { SignOutButton } from "@/components/sign-out-button";
import { demoAccountFor, isSampleUser, SHOW_DEMO_ACCOUNTS } from "@/lib/demo";
import { homeFor, ROLE_LABELS, type Role } from "@/lib/roles";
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
    const home = role ? homeFor(role) : "/";
    const sample = isSampleUser(user?.id);
    // A sample account can jump to any other sample account from the header.
    const switchable = sample && SHOW_DEMO_ACCOUNTS ? demoAccountFor(user?.email) : undefined;

    return (
        <div className="flex min-h-dvh bg-muted/40">
            <a href="#main" className="sr-only z-50 rounded-full bg-primary px-5 py-3 text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
                Skip to the page
            </a>
            <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-card md:flex">
                <div className="flex h-16 items-center px-6">
                    <Logo href={home} />
                </div>
                <SidebarNav role={role} roleLabel={roleLabel} />
                {user && (
                    <div className="border-t p-4">
                        <p className="truncate px-3 pb-2 text-sm text-muted-foreground">{user.name}</p>
                        <SignOutButton />
                    </div>
                )}
            </aside>

            <div className="flex min-w-0 flex-1 flex-col">
                <header className="sticky top-0 z-30 border-b bg-card/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
                    <div className={`flex h-16 items-center justify-between gap-3 px-4 md:px-6 ${switchable ? "" : "md:hidden"}`}>
                        <div className="md:invisible">
                            <Logo href={home} />
                        </div>
                        {switchable ? (
                            <RoleSwitcher current={switchable.role} />
                        ) : (
                            !user && (
                                <Link href="/login" className="flex h-11 items-center text-sm font-medium text-primary">
                                    Sign in
                                </Link>
                            )
                        )}
                    </div>
                    {sample && (
                        <p className="flex flex-wrap items-center justify-center gap-x-2 border-t border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs text-amber-900">
                            Sample account. Nothing here is charged or delivered.
                            <Link href="/login?mode=create" className="inline-flex min-h-6 items-center font-semibold underline underline-offset-2">
                                Create your own
                            </Link>
                        </p>
                    )}
                </header>
                <main id="main" className={`mx-auto w-full max-w-6xl flex-1 p-4 md:p-6 ${role ? "pb-28 md:pb-8" : ""}`}>
                    {children}
                </main>
            </div>

            <MobileTabBar role={role} />
        </div>
    );
}

function Logo({ href }: { href: string }) {
    return (
        <Link href={href} className="flex h-11 items-center gap-2 text-lg font-semibold tracking-tight text-primary">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Leaf className="h-4 w-4" />
            </span>
            FarmConnect
        </Link>
    );
}
