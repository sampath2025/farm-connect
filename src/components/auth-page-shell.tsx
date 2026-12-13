import Link from "next/link";
import { Leaf } from "lucide-react";

/** The logo and heading shared by the sign-in, forgot-password and reset-password pages. */
export function AuthPageShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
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
                <h1 className="mt-6 text-2xl font-semibold tracking-tight">{title}</h1>
                <p className="mt-1 text-muted-foreground">{subtitle}</p>
            </div>
            {children}
        </div>
    );
}
