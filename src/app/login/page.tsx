import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuthForm } from "@/components/auth-form";
import { AuthPageShell } from "@/components/auth-page-shell";
import { SignOutButton } from "@/components/sign-out-button";
import { homeFor, ROLE_LABELS, safeNextPath, type Role } from "@/lib/roles";
import { getCurrentUser } from "@/server/session";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; demo?: string; mode?: string }> }) {
    const { next, demo, mode } = await searchParams;
    const nextPath = safeNextPath(next);

    // A signed-in visitor sees who they are and can continue, sign out, or switch to another account.
    // Redirecting them away instead left people stuck in one account with no way to the sign-in form.
    const user = await getCurrentUser();
    const role = (user?.role ?? "customer") as Role;

    return (
        <AuthPageShell title="Welcome back" subtitle="Sign in or create an account">
            {user && (
                <div className="mb-4 w-full max-w-md rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm">
                    <p>
                        You&apos;re signed in as <span className="font-semibold">{user.name}</span> ({ROLE_LABELS[role]}).
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Button asChild size="sm" className="h-10 rounded-full px-4">
                            <Link href={nextPath ?? homeFor(role)}>
                                Continue <ArrowRight className="h-4 w-4" />
                            </Link>
                        </Button>
                        <SignOutButton variant="pill" />
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">Or sign in below to switch accounts.</p>
                </div>
            )}

            <AuthForm next={nextPath} demoRole={demo ?? null} initialMode={mode === "create" ? "sign-up" : "sign-in"} />

            <div className="mt-8">
                <Link href="/">
                    <Button variant="ghost" className="gap-2 rounded-full text-muted-foreground">
                        <ArrowLeft className="h-4 w-4" /> Back to Home
                    </Button>
                </Link>
            </div>
        </AuthPageShell>
    );
}
