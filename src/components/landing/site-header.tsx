import Link from "next/link";
import { Logo } from "@/components/logo";

export function SiteHeader() {
    return (
        <header className="sticky top-0 z-50 border-b bg-background/90 backdrop-blur-xl">
            <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
                <Logo />
                <nav aria-label="Main" className="flex items-center gap-1 text-sm font-medium">
                    <Link href="/help" className="hidden h-11 items-center rounded-full px-4 text-muted-foreground hover:text-foreground sm:flex">
                        Help
                    </Link>
                    <Link href="/login" className="flex h-11 items-center rounded-full px-4 text-primary hover:bg-primary/5">
                        Sign in
                    </Link>
                </nav>
            </div>
        </header>
    );
}
