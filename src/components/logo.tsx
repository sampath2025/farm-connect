import Link from "next/link";
import { APP_NAME } from "@/lib/brand";
import { cn } from "@/lib/utils";

/** One grain of paddy, drawn pointing up from the sun. The five are this shape, turned. */
const GRAIN = "M0 0C26 -9.4 26 -92 0 -118C-26 -92 -26 -9.4 0 0z";

/**
 * The app's mark: an orange sun rising over the field, with five green grains of paddy for its rays.
 * It is the same drawing as public/icons/icon.svg, which every app icon is made from, and as the
 * offline page, so a change to one goes in all three.
 */
export function LogoMark({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 512 512" aria-hidden="true" className={cn("h-8 w-8 shrink-0", className)}>
            <rect width="512" height="512" rx="112" fill="#2E5232" />
            <path d="M184 346a72 72 0 0 1 144 0z" fill="#F2841F" />
            <rect x="134" y="362" width="244" height="16" rx="8" fill="#8CCB4E" />
            {[-64, -32, 0, 32, 64].map((angle) => (
                <path key={angle} d={GRAIN} transform={`translate(256 346) rotate(${angle}) translate(0 -98)`} fill="#8CCB4E" />
            ))}
        </svg>
    );
}

/**
 * The mark and the app's name, as they stand at the top of every screen. The name is a little smaller
 * on a phone so it fits on one line beside a button, and breaks into two tidy lines on the narrowest.
 */
export function Logo({ href = "/", className }: { href?: string; className?: string }) {
    return (
        <Link href={href} className={cn("inline-flex h-11 items-center gap-2 text-left text-base font-semibold leading-tight tracking-tight text-primary sm:text-lg", className)}>
            <LogoMark />
            {APP_NAME}
        </Link>
    );
}
