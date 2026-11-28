"use client";

import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/contexts/cart-context";

export function CartLink({ href }: { href: string }) {
    const { items } = useCart();
    return (
        <Button asChild variant="outline" className="gap-2 w-full sm:w-auto">
            <Link href={href}>
                <ShoppingCart className="h-4 w-4" /> Cart ({items.length})
            </Link>
        </Button>
    );
}
