"use client";

import { useTransition } from "react";
import { CheckCheck, Loader2, Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { advanceRunAction } from "@/server/actions/orders";

/** Whole-day steps: confirm every waiting order, and send everything out once the farms are done. */
export function RunBulkActions({ deliveryDate, pending, confirmed }: { deliveryDate: string; pending: number; confirmed: number }) {
    const [busy, startTransition] = useTransition();
    if (pending === 0 && confirmed === 0) return null;

    const advance = (next: "confirmed" | "out_for_delivery") =>
        startTransition(async () => {
            const result = await advanceRunAction(deliveryDate, next);
            if (!result.ok) {
                toast.error(result.error);
                return;
            }
            const { moved } = result.data;
            const plural = moved === 1 ? "order" : "orders";
            toast.success(next === "confirmed" ? `Confirmed ${moved} ${plural}.` : `${moved} ${plural} on the road.`);
        });

    return (
        <div className="flex flex-col gap-2 sm:flex-row">
            {pending > 0 && (
                <Button variant="outline" className="h-11 rounded-full" disabled={busy} onClick={() => advance("confirmed")}>
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCheck className="h-4 w-4" />}
                    Confirm all {pending}
                </Button>
            )}
            {confirmed > 0 && (
                <Button className="h-11 rounded-full" disabled={busy} onClick={() => advance("out_for_delivery")}>
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Truck className="h-4 w-4" />}
                    All picked up, start {confirmed} {confirmed === 1 ? "drop" : "drops"}
                </Button>
            )}
        </div>
    );
}
