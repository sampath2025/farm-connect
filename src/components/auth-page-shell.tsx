import Link from "next/link";
import { Leaf } from "lucide-react";
import { SiteFooterLinks } from "@/components/site-footer-links";

/** The logo, heading and footer shared by the sign-in, sign-up and forgot-PIN pages. */
export function AuthPageShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
    return (
        <div className="flex min-h-dvh flex-col bg-muted/40">
            <main className="flex flex-1 flex-col items-center px-4 pb-10 pt-6 sm:justify-center">
                <div className="mb-6 text-center">
                    <Link href="/" className="inline-flex h-11 items-center gap-2 text-lg font-semibold tracking-tight text-primary">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                            <Leaf className="h-4 w-4" />
                        </span>
                        FarmConnect
                    </Link>
                    <h1 className="mt-4 text-balance text-2xl font-bold tracking-tight">{title}</h1>
                    <p className="mt-1 text-balance text-sm text-muted-foreground">{subtitle}</p>
                </div>
                {children}
            </main>
            <footer className="border-t bg-card px-4 py-4">
                <SiteFooterLinks className="justify-center" />
            </footer>
        </div>
    );
}
