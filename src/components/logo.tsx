import Link from "next/link";
import { Leaf } from "lucide-react";
import { APP_NAME } from "@/lib/brand";
import { cn } from "@/lib/utils";

/**
 * The leaf and the app's name, as they stand at the top of every screen. The name is a little smaller
 * on a phone so it fits on one line beside a button, and breaks into two tidy lines on the narrowest.
 */
export function Logo({ href = "/", className }: { href?: string; className?: string }) {
    return (
        <Link href={href} className={cn("inline-flex h-11 items-center gap-2 text-left text-base font-semibold leading-tight tracking-tight text-primary sm:text-lg", className)}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Leaf className="h-4 w-4" />
            </span>
            {APP_NAME}
        </Link>
    );
}
