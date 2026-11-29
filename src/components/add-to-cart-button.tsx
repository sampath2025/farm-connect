"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCart, type CartListing } from "@/contexts/cart-context";

export function AddToCartButton({ listing }: { listing: CartListing }) {
    const [added, setAdded] = useState(false);
    const { addToCart } = useCart();
    const soldOut = listing.quantityAvailable < listing.minOrder;

    return (
        <Button
            className="w-full transition-all"
            variant={added ? "secondary" : "default"}
            disabled={soldOut}
            onClick={() => {
                addToCart(listing);
                setAdded(true);
                toast.success(`Added ${listing.minOrder} ${listing.unit} of ${listing.title}`);
                setTimeout(() => setAdded(false), 2000);
            }}
        >
            {soldOut ? "Sold out" : added ? "Added!" : "Add to order"}
        </Button>
    );
}
