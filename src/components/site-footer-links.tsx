import Link from "next/link";
import { cn } from "@/lib/utils";

const LINKS = [
    { href: "/help", label: "Help" },
    { href: "/contact", label: "Contact us" },
    { href: "/terms", label: "Terms" },
    { href: "/privacy", label: "Privacy policy" },
    { href: "/delete-account", label: "Delete your account" },
];

/** Help and the legal pages, the same on every public page. */
export function SiteFooterLinks({ className }: { className?: string }) {
    return (
        <nav aria-label="Help and legal" className={cn("flex flex-wrap gap-x-5 text-sm text-muted-foreground", className)}>
            {LINKS.map((link) => (
                <Link key={link.href} href={link.href} className="flex min-h-11 items-center hover:text-foreground">
                    {link.label}
                </Link>
            ))}
        </nav>
    );
}
