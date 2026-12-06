import Link from "next/link";
import { Leaf } from "lucide-react";

/** A plain public page for the privacy policy and account deletion, readable without signing in. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
    return (
        <div className="min-h-dvh bg-background">
            <header className="border-b border-border/60">
                <div className="mx-auto flex h-16 max-w-3xl items-center px-5">
                    <Link href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight text-primary">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                            <Leaf className="h-4 w-4" />
                        </span>
                        FarmConnect
                    </Link>
                </div>
            </header>
            <main className="mx-auto max-w-3xl px-5 py-10">
                <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
                <p className="mt-2 text-sm text-muted-foreground">Last updated {updated}</p>
                <div className="mt-8 space-y-4 text-[15px] leading-7 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_a]:text-primary [&_a]:underline-offset-4 hover:[&_a]:underline">
                    {children}
                </div>
            </main>
            <footer className="border-t border-border/60">
                <div className="mx-auto flex max-w-3xl flex-wrap gap-x-6 gap-y-2 px-5 py-6 text-sm text-muted-foreground">
                    <Link href="/privacy">Privacy policy</Link>
                    <Link href="/delete-account">Delete your account</Link>
                    <Link href="/">FarmConnect home</Link>
                </div>
            </footer>
        </div>
    );
}
