"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ShoppingCart } from "lucide-react";
import { useCart } from "@/contexts/cart-context";
import { formatPaise } from "@/lib/pricing";

/**
 * A cart that is always in reach while shopping: a bar above the tab bar on phones and a
 * floating button on larger screens. It shows the item count and subtotal, and pulses when
 * something is added so the buyer sees where it went.
 */
export function CartBar({ checkoutHref }: { checkoutHref: string }) {
    const { items, subtotalPaise } = useCart();
    const pathname = usePathname();
    const count = items.length;
    const [bump, setBump] = useState(false);
    const lastCount = useRef(count);

    useEffect(() => {
        if (count > lastCount.current) {
            setBump(true);
            const timer = setTimeout(() => setBump(false), 450);
            lastCount.current = count;
            return () => clearTimeout(timer);
        }
        lastCount.current = count;
    }, [count]);

    if (count === 0 || pathname.startsWith(checkoutHref)) return null;
    const label = `${count} ${count === 1 ? "item" : "items"}`;

    return (
        <>
            {/* Room under the last row so the bar never covers it. */}
            <div aria-hidden className="h-20 md:h-0" />
            <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom)+0.75rem)] z-40 px-4 md:inset-x-auto md:bottom-6 md:right-6 md:px-0">
                <Link
                    href={checkoutHref}
                    aria-label={`View cart: ${label}, ${formatPaise(subtotalPaise)}`}
                    className={`pointer-events-auto mx-auto flex h-14 max-w-md items-center gap-3 rounded-full bg-primary pl-3 pr-5 text-primary-foreground shadow-xl shadow-primary/25 ring-1 ring-black/5 transition-transform duration-300 hover:brightness-110 md:mx-0 md:w-auto ${
                        bump ? "scale-105" : "scale-100"
                    }`}
                >
                    <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-foreground/15">
                        <ShoppingCart className="h-5 w-5" />
                        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold text-accent-foreground ring-2 ring-primary">
                            {count}
                        </span>
                    </span>
                    <span className="min-w-0 flex-1 leading-tight">
                        <span className="block text-sm font-semibold">{label}</span>
                        <span className="block text-xs opacity-80">{formatPaise(subtotalPaise)}</span>
                    </span>
                    <span className="flex items-center gap-1 text-sm font-semibold">
                        View cart <ArrowRight className="h-4 w-4" />
                    </span>
                </Link>
            </div>
        </>
    );
}
