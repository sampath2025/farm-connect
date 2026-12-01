import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Leaf } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuthForm } from "@/components/auth-form";
import { homeFor, safeNextPath } from "@/lib/roles";
import { getCurrentUser } from "@/server/session";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; demo?: string }> }) {
    const { next, demo } = await searchParams;
    const nextPath = safeNextPath(next);

    const user = await getCurrentUser();
    if (user) redirect(nextPath ?? homeFor(user.role ?? "customer"));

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
