import Link from "next/link";
import { ArrowLeft, ArrowRight, Leaf } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuthForm } from "@/components/auth-form";
import { SignOutButton } from "@/components/sign-out-button";
import { homeFor, ROLE_LABELS, safeNextPath, type Role } from "@/lib/roles";
import { getCurrentUser } from "@/server/session";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; demo?: string }> }) {
    const { next, demo } = await searchParams;
    const nextPath = safeNextPath(next);

    // A signed-in visitor sees who they are and can continue, sign out, or switch to another account.
    // Redirecting them away instead left people stuck in one account with no way to the sign-in form.
    const user = await getCurrentUser();
    const role = (user?.role ?? "customer") as Role;

    return (
        <div className="relative min-h-dvh flex flex-col items-center justify-center overflow-hidden bg-background px-4 py-10">
            <div
                aria-hidden
                className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(50rem_30rem_at_50%_-10%,color-mix(in_oklab,var(--secondary)_50%,transparent),transparent_70%)]"
            />
            <div className="mb-8 text-center">
                <Link href="/" className="inline-flex items-center gap-2 text-xl font-semibold tracking-tight text-primary">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                        <Leaf className="h-5 w-5" />
                    </span>
                    <span>FarmConnect</span>
                </Link>
                <h1 className="mt-6 text-2xl font-semibold tracking-tight">Welcome back</h1>
                <p className="mt-1 text-muted-foreground">Sign in or create an account</p>
            </div>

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

            <AuthForm next={nextPath} demoRole={demo ?? null} />

            <div className="mt-8">
                <Link href="/">
                    <Button variant="ghost" className="gap-2 rounded-full text-muted-foreground">
                        <ArrowLeft className="h-4 w-4" /> Back to Home
                    </Button>
                </Link>
            </div>
        </div>
    );
}
