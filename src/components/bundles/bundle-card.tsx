"use client";

import { PackageCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCart } from "@/contexts/cart-context";
import { formatPaise } from "@/lib/pricing";
import type { Bundle } from "@/server/bundles";

/** One ready-made box: what's in it today, what it costs, and one tap to put it all in the cart. */
export function BundleCard({ bundle }: { bundle: Bundle }) {
    const { addToCart } = useCart();

    return (
        <div className="rounded-xl border bg-card p-5 shadow-sm flex flex-col gap-3">
            <div>
                <h3 className="font-semibold flex items-center gap-2">
                    <PackageCheck className="h-4 w-4 text-primary" />
                    {bundle.name}
                </h3>
                <p className="text-sm text-muted-foreground">{bundle.description}</p>
            </div>
            <ul className="text-sm space-y-1">
                {bundle.lines.map((line) => (
                    <li key={line.listingId} className="flex justify-between gap-3">
                        <span className="line-clamp-1">{line.title}</span>
                        <span className="text-muted-foreground tabular-nums shrink-0">
                            {line.quantity} {line.unit}
                        </span>
                    </li>
                ))}
            </ul>
            {bundle.unavailable.length > 0 && (
                <p className="text-xs text-muted-foreground">Not in stock today: {bundle.unavailable.join(", ")}.</p>
            )}
            <div className="mt-auto pt-3 border-t flex items-center justify-between gap-3">
                <span className="font-bold text-lg tabular-nums">{formatPaise(bundle.totalPaise)}</span>
                <Button
                    size="sm"
                    onClick={() => {
                        for (const { quantity, ...listing } of bundle.lines) addToCart(listing, quantity);
                        toast.success(`${bundle.name} added to your cart.`);
                    }}
                >
                    Add box
                </Button>
            </div>
        </div>
    );
}
