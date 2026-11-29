"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCart } from "@/contexts/cart-context";
import { reorderAction } from "@/server/actions/orders";

/** Puts a past order back in the cart at today's prices and takes the buyer to checkout. */
export function OrderAgainButton({ orderId, checkoutHref }: { orderId: string; checkoutHref: string }) {
    const router = useRouter();
    const { addToCart } = useCart();
    const [pending, startTransition] = useTransition();

    return (
        <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() =>
                startTransition(async () => {
                    const result = await reorderAction(orderId);
                    if (!result.ok) return void toast.error(result.error);
                    const { lines, unavailable } = result.data;
                    if (lines.length === 0) return void toast.error("None of these items are for sale right now.");
                    for (const { quantity, ...listing } of lines) addToCart(listing, quantity);
                    if (unavailable.length > 0) toast.message(`Not available today: ${unavailable.join(", ")}.`);
                    router.push(checkoutHref);
                })
            }
        >
            <RotateCcw className="h-3.5 w-3.5 mr-1" /> {pending ? "Adding…" : "Order again"}
        </Button>
    );
}
