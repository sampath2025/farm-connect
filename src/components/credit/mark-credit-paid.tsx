"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { markCreditPaidAction } from "@/server/actions/orders";

export function MarkCreditPaid({ orderId }: { orderId: string }) {
    const [pending, startTransition] = useTransition();
    return (
        <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() =>
                startTransition(async () => {
                    const result = await markCreditPaidAction(orderId);
                    if (result.ok) toast.success("Payment recorded.");
                    else toast.error(result.error);
                })
            }
        >
            {pending ? "Saving…" : "Mark paid"}
        </Button>
    );
}
