"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Leaf, Menu, X } from "lucide-react";

export const LANDING_NAV = [
    { href: "#how-it-works", label: "How it works" },
    { href: "#who-its-for", label: "Who it's for" },
    { href: "#rice-bags", label: "Rice bags" },
    { href: "#demo", label: "Demo" },
] as const;

export function SiteHeader() {
    const [open, setOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 8);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    useEffect(() => {
        document.body.style.overflow = open ? "hidden" : "";
        return () => {
            document.body.style.overflow = "";
        };
    }, [open]);

    return (
        <header
            className={`sticky top-0 z-50 transition-colors duration-300 ${
                scrolled || open ? "border-b border-border/70 bg-background/85 backdrop-blur-xl" : "border-b border-transparent bg-transparent"
            }`}
        >
            <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
                <Link href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight text-primary" onClick={() => setOpen(false)}>
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                        <Leaf className="h-4 w-4" />
                    </span>
                    FarmConnect
                </Link>

                <nav className="hidden items-center gap-8 text-sm text-muted-foreground md:flex" aria-label="Main">
                    {LANDING_NAV.map((item) => (
                        <a key={item.href} href={item.href} className="transition-colors hover:text-foreground">
                            {item.label}
                        </a>
                    ))}
                </nav>

                <div className="hidden items-center gap-3 md:flex">
                    <Link href="/login" className="rounded-full px-4 py-2 text-sm font-medium text-foreground/80 transition-colors hover:text-foreground">
                        Sign in
                    </Link>
                    <Link
                        href="/login"
                        className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition hover:bg-primary/90"
                    >
                        Try the demo <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                </div>

                <button
                    type="button"
                    className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-foreground md:hidden"
                    aria-label={open ? "Close menu" : "Open menu"}
                    aria-expanded={open}
                    aria-controls="mobile-menu"
                    onClick={() => setOpen((value) => !value)}
                >
                    {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </button>
            </div>

            {open && (
                <div id="mobile-menu" className="h-[calc(100dvh-4rem)] border-t border-border/70 bg-background px-5 pb-8 pt-4 md:hidden">
                    <nav className="flex flex-col" aria-label="Mobile">
                        {LANDING_NAV.map((item) => (
                            <a
                                key={item.href}
                                href={item.href}
                                className="border-b border-border/60 py-4 text-lg font-medium"
                                onClick={() => setOpen(false)}
                            >
                                {item.label}
                            </a>
                        ))}
                    </nav>
                    <div className="mt-8 grid gap-3">
                        <Link
                            href="/login"
                            className="flex h-12 items-center justify-center gap-2 rounded-full bg-primary text-base font-medium text-primary-foreground"
                            onClick={() => setOpen(false)}
                        >
                            Try the demo <ArrowRight className="h-4 w-4" />
                        </Link>
                        <Link
                            href="/login"
                            className="flex h-12 items-center justify-center rounded-full border border-border text-base font-medium"
                            onClick={() => setOpen(false)}
                        >
                            Sign in
                        </Link>
                    </div>
                </div>
            )}
        </header>
    );
}
