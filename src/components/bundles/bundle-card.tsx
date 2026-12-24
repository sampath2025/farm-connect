"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCart } from "@/contexts/cart-context";
import { formatQuantity } from "@/lib/delivery-run";
import { formatPaise } from "@/lib/pricing";
import type { Bundle } from "@/server/bundles";

/** One ready-made box: what's in it today, what it costs, and one tap to put it all in the basket. */
export function BundleCard({ bundle }: { bundle: Bundle }) {
    const { addToCart } = useCart();

    return (
        <article className="flex w-[80vw] max-w-xs shrink-0 snap-start flex-col rounded-2xl border bg-card p-4 sm:w-auto sm:max-w-none">
            <h3 className="font-semibold">{bundle.name}</h3>
            <p className="mt-1 flex-1 text-sm leading-relaxed text-muted-foreground">{bundle.lines.map((line) => `${line.title} ${formatQuantity(line.quantity, line.unit)}`).join(", ")}</p>
            {bundle.unavailable.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Without {bundle.unavailable.join(", ")}, which no farm has today.</p>}
            <div className="mt-4 flex items-center justify-between gap-3">
                <span className="text-lg font-bold tabular-nums">{formatPaise(bundle.totalPaise)}</span>
                <Button
                    size="sm"
                    aria-label={`Add ${bundle.name} to basket`}
                    onClick={() => {
                        for (const { quantity, ...listing } of bundle.lines) addToCart(listing, quantity);
                        toast.success(`${bundle.name} is in your basket.`);
                    }}
                >
                    Add box
                </Button>
            </div>
        </article>
    );
}
