"use client";

import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/contexts/cart-context";

/** The cart button in a page header. It turns solid once the cart has something in it. */
export function CartLink({ href }: { href: string }) {
    const { items } = useCart();
    const count = items.length;
    return (
        <Button asChild variant={count ? "default" : "outline"} className="relative h-11 gap-2 rounded-full px-5 w-full sm:w-auto">
            <Link href={href} aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`}>
                <ShoppingCart className="h-4 w-4" />
                Cart
                <span
                    className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-bold ${
                        count ? "bg-primary-foreground text-primary" : "bg-muted text-muted-foreground"
                    }`}
                >
                    {count}
                </span>
            </Link>
        </Button>
    );
}
