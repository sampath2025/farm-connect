"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { markPayoutPaidAction } from "@/server/actions/payouts";

/** Notes that a farmer was paid. The payment itself happens outside FarmConnect. */
export function PayFarmerForm({ payoutId }: { payoutId: string }) {
    const [reference, setReference] = useState("");
    const [pending, startTransition] = useTransition();

    return (
        <form
            className="flex gap-2"
            onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                    const result = await markPayoutPaidAction(payoutId, reference);
                    if (!result.ok) return void toast.error(result.error);
                    toast.success("Marked as paid. The farmer can see it now.");
                });
            }}
        >
            <input
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Payment reference"
                aria-label="Payment reference"
                maxLength={80}
                className="h-11 min-w-0 flex-1 rounded-xl border border-input bg-card px-3 text-base sm:w-44 sm:flex-none sm:text-sm"
            />
            <Button type="submit" disabled={pending || reference.trim().length < 3}>
                Mark paid
            </Button>
        </form>
    );
}
