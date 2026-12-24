"use client";

import { Minus, Plus } from "lucide-react";
import { useCart, type CartListing } from "@/contexts/cart-context";

/**
 * "Add", which turns into a stepper once the listing is in the basket. The first tap adds the
 * smallest order the farm accepts, and going below that takes it out again.
 */
export function AddToCartButton({ listing, size = "sm" }: { listing: CartListing; size?: "sm" | "lg" }) {
    const { items, addToCart, updateQuantity, removeFromCart } = useCart();
    const inCart = items.find((item) => item.listingId === listing.listingId);
    const soldOut = listing.quantityAvailable < listing.minOrder;
    const height = size === "lg" ? "h-12 text-base" : "h-11 text-sm";

    if (soldOut) {
        return <span className={`flex ${height} w-full items-center justify-center rounded-full bg-muted font-medium text-muted-foreground`}>Sold out</span>;
    }
    if (!inCart) {
        return (
            <button
                type="button"
                onClick={() => addToCart(listing)}
                aria-label={`Add ${listing.title} to basket`}
                className={`flex ${height} w-full items-center justify-center gap-1.5 rounded-full border border-primary bg-card font-semibold text-primary transition-colors hover:bg-primary/5 active:bg-primary/10`}
            >
                <Plus className="h-4 w-4" /> Add{listing.minOrder > 1 && ` ${listing.minOrder}`}
            </button>
        );
    }
    return (
        <div className={`flex ${height} w-full items-center justify-between rounded-full bg-primary text-primary-foreground`} role="group" aria-label={`${listing.title} in basket`}>
            <button
                type="button"
                aria-label={inCart.quantity <= listing.minOrder ? `Remove ${listing.title}` : "One less"}
                onClick={() => (inCart.quantity <= listing.minOrder ? removeFromCart(listing.listingId) : updateQuantity(listing.listingId, inCart.quantity - 1))}
                className="flex h-full w-11 items-center justify-center rounded-full active:bg-primary-foreground/15"
            >
                <Minus className="h-4 w-4" />
            </button>
            <span className="font-semibold tabular-nums" aria-live="polite">
                {inCart.quantity}
            </span>
            <button
                type="button"
                aria-label="One more"
                disabled={inCart.quantity >= listing.quantityAvailable}
                onClick={() => updateQuantity(listing.listingId, inCart.quantity + 1)}
                className="flex h-full w-11 items-center justify-center rounded-full active:bg-primary-foreground/15 disabled:opacity-40"
            >
                <Plus className="h-4 w-4" />
            </button>
        </div>
    );
}
