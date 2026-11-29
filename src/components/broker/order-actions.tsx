"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { advanceOrderAction } from "@/server/actions/orders";

const NEXT: Record<string, { step: "confirmed" | "out_for_delivery" | "delivered"; label: string } | undefined> = {
    pending: { step: "confirmed", label: "Confirm" },
    confirmed: { step: "out_for_delivery", label: "Out for delivery" },
    out_for_delivery: { step: "delivered", label: "Mark delivered" },
};

export function BrokerOrderActions({ orderId, status }: { orderId: string; status: string }) {
    const [pending, startTransition] = useTransition();
    const next = NEXT[status];
    const canCancel = status === "pending" || status === "confirmed";

    const move = (step: "confirmed" | "out_for_delivery" | "delivered" | "cancelled") =>
        startTransition(async () => {
            const result = await advanceOrderAction(orderId, step);
            if (!result.ok) toast.error(result.error);
        });

    return (
        <div className="flex gap-2">
            {canCancel && (
                <Button
                    size="sm"
                    variant="ghost"
                    disabled={pending}
                    onClick={() => {
                        if (confirm("Cancel this order? Stock goes back to the farm.")) move("cancelled");
                    }}
                >
                    Cancel
                </Button>
            )}
            {next && (
                <Button size="sm" disabled={pending} onClick={() => move(next.step)}>
                    {next.label}
                </Button>
            )}
        </div>
    );
}
