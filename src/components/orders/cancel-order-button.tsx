"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cancelOrderAction } from "@/server/actions/orders";

export function CancelOrderButton({ orderId }: { orderId: string }) {
    const [pending, startTransition] = useTransition();
    return (
        <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => {
                if (!confirm("Cancel this order?")) return;
                startTransition(async () => {
                    const result = await cancelOrderAction(orderId);
                    if (result.ok) toast.success("Order cancelled.");
                    else toast.error(result.error);
                });
            }}
        >
            {pending ? "Cancelling…" : "Cancel order"}
        </Button>
    );
}
