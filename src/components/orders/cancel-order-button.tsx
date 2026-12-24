"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { cancelOrderAction } from "@/server/actions/orders";

export function CancelOrderButton({ orderId }: { orderId: string }) {
    const [pending, startTransition] = useTransition();
    return (
        <ConfirmButton
            variant="outline"
            size="sm"
            question="Cancel this order?"
            detail="It won't be delivered, and there's nothing to pay. You can order again any time."
            confirmLabel="Cancel order"
            keepLabel="Keep order"
            pending={pending}
            onConfirm={() =>
                startTransition(async () => {
                    const result = await cancelOrderAction(orderId);
                    if (result.ok) toast.success("Order cancelled.");
                    else toast.error(result.error);
                })
            }
        >
            {pending ? "Cancelling…" : "Cancel order"}
        </ConfirmButton>
    );
}
