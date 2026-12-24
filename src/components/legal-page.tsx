import Link from "next/link";
import { Leaf } from "lucide-react";
import { SiteFooterLinks } from "@/components/site-footer-links";

/** A plain public page for help, terms, privacy and account deletion, readable without signing in. */
export function LegalPage({ title, intro, updated, children }: { title: string; intro?: string; updated?: string; children: React.ReactNode }) {
    return (
        <div className="flex min-h-dvh flex-col bg-background">
            <header className="border-b bg-card">
                <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-5">
                    <Link href="/" className="flex h-11 items-center gap-2 text-lg font-semibold tracking-tight text-primary">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                            <Leaf className="h-4 w-4" />
                        </span>
                        FarmConnect
                    </Link>
                    <Link href="/" className="flex h-11 items-center text-sm font-medium text-primary">
                        Open the app
                    </Link>
                </div>
            </header>
            <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8 sm:py-12">
                <h1 className="text-balance text-3xl font-bold tracking-tight">{title}</h1>
                {intro && <p className="mt-2 text-muted-foreground">{intro}</p>}
                {updated && <p className="mt-2 text-sm text-muted-foreground">Last updated {updated}</p>}
                <div className="mt-8 space-y-4 text-[15px] leading-7 [&_a]:font-medium [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
                    {children}
                </div>
            </main>
            <footer className="border-t bg-card">
                <div className="mx-auto max-w-3xl px-5 py-4">
                    <SiteFooterLinks />
                </div>
            </footer>
        </div>
    );
}
