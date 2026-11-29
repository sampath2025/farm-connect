"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { markPayoutPaidAction } from "@/server/actions/payouts";

/** Records a payout as sent once the UPI or bank transfer has gone out. */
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
                    toast.success("Payout marked as paid.");
                });
            }}
        >
            <input
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="UPI or bank ref"
                aria-label="Transfer reference"
                className="h-8 w-36 rounded-md border border-input bg-background px-2 text-sm"
            />
            <Button size="sm" type="submit" disabled={pending || reference.trim().length < 3}>
                Mark paid
            </Button>
        </form>
    );
}
