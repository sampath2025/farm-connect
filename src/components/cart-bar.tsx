"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ShoppingBasket } from "lucide-react";
import { useCart } from "@/contexts/cart-context";
import { formatPaise } from "@/lib/pricing";

/**
 * The basket, always in reach while shopping: a bar above the tab bar on phones and a floating
 * button on larger screens, with the item count and subtotal.
 */
export function CartBar({ checkoutHref }: { checkoutHref: string }) {
    const { items, subtotalPaise } = useCart();
    const pathname = usePathname();
    const count = items.length;
    if (count === 0 || pathname.startsWith(checkoutHref)) return null;
    const label = `${count} ${count === 1 ? "item" : "items"}`;

    return (
        <>
            {/* Room under the last row so the bar never covers it. */}
            <div aria-hidden className="h-20 md:h-0" />
            <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom)+0.75rem)] z-40 px-4 md:inset-x-auto md:bottom-6 md:right-6 md:px-0">
                <Link
                    href={checkoutHref}
                    aria-label={`View basket: ${label}, ${formatPaise(subtotalPaise)}`}
                    className="pointer-events-auto mx-auto flex h-14 max-w-md items-center gap-3 rounded-full bg-primary pl-5 pr-5 text-primary-foreground shadow-xl shadow-primary/25 md:mx-0 md:w-auto"
                >
                    <ShoppingBasket className="h-5 w-5 shrink-0" />
                    <span className="min-w-0 flex-1 text-sm font-semibold tabular-nums">
                        {label} · {formatPaise(subtotalPaise)}
                    </span>
                    <span className="flex items-center gap-1 text-sm font-semibold">
                        View basket <ArrowRight className="h-4 w-4" />
                    </span>
                </Link>
            </div>
        </>
    );
}
