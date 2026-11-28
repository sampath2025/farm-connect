import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Leaf } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuthForm } from "@/components/auth-form";
import { homeFor, safeNextPath } from "@/lib/roles";
import { getCurrentUser } from "@/server/session";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
    const { next } = await searchParams;
    const nextPath = safeNextPath(next);

    const user = await getCurrentUser();
    if (user) redirect(nextPath ?? homeFor(user.role ?? "customer"));

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-muted/30 p-4">
            <div className="mb-8 text-center">
                <Link href="/" className="inline-flex items-center gap-2 font-bold text-2xl text-primary mb-2">
                    <Leaf className="h-8 w-8" />
                    <span>FarmConnect</span>
                </Link>
                <p className="text-muted-foreground">Sign in or create an account</p>
            </div>

            <AuthForm next={nextPath} />

            <div className="mt-8">
                <Link href="/">
                    <Button variant="ghost" className="gap-2 text-muted-foreground">
                        <ArrowLeft className="h-4 w-4" /> Back to Home
                    </Button>
                </Link>
            </div>
        </div>
    );
}
