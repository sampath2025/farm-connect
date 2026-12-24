"use client";

import { useRef, useState, useTransition } from "react";
import { Check, KeyRound, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { advanceOrderAction } from "@/server/actions/orders";

type Step = "confirmed" | "out_for_delivery" | "delivered" | "cancelled";

const NEXT: Record<string, { step: Exclude<Step, "cancelled">; label: string } | undefined> = {
    pending: { step: "confirmed", label: "Confirm" },
    confirmed: { step: "out_for_delivery", label: "Mark picked up" },
    out_for_delivery: { step: "delivered", label: "Mark delivered" },
};

/**
 * The one-tap next step for an order. Marking it delivered asks for the buyer's 4-digit code,
 * so an order is only closed once it has reached the buyer.
 */
export function BrokerOrderActions({
    orderId,
    status,
    needsCode = true,
    sampleCode,
}: {
    orderId: string;
    status: string;
    needsCode?: boolean;
    /** The buyer's code for a sample order, where there's no buyer at a door to read it out. Never set for a real one. */
    sampleCode?: string;
}) {
    const [pending, startTransition] = useTransition();
    const [askingCode, setAskingCode] = useState(false);
    const [code, setCode] = useState("");
    const inputRef = useRef<HTMLInputElement>(null);
    const next = NEXT[status];
    const canCancel = status === "pending" || status === "confirmed";

    const move = (step: Step, handoverCode?: string) =>
        startTransition(async () => {
            const result = await advanceOrderAction(orderId, step, handoverCode);
            if (!result.ok) {
                toast.error(result.error);
                if (step === "delivered") {
                    setCode("");
                    inputRef.current?.focus();
                }
                return;
            }
            setAskingCode(false);
            if (step === "delivered") toast.success("Delivered.");
        });

    if (askingCode) {
        return (
            <form
                className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end"
                onSubmit={(event) => {
                    event.preventDefault();
                    move("delivered", code);
                }}
            >
                {sampleCode && (
                    <p className="w-full rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 sm:text-right">
                        At a real door the buyer reads this out. For this sample order it&apos;s <strong className="tabular-nums tracking-wider">{sampleCode}</strong>.
                    </p>
                )}
                <label className="relative min-w-0 flex-1 sm:flex-none">
                    <span className="sr-only">Buyer&apos;s 4-digit delivery code</span>
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                        ref={inputRef}
                        autoFocus
                        value={code}
                        onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 4))}
                        inputMode="numeric"
                        autoComplete="off"
                        pattern="\d{4}"
                        maxLength={4}
                        required
                        placeholder="Buyer's code"
                        className="h-11 w-full rounded-full border border-input bg-background pl-9 pr-3 text-base tracking-[0.3em] tabular-nums placeholder:text-sm placeholder:tracking-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-40"
                    />
                </label>
                <Button type="submit" className="h-11 rounded-full px-5" disabled={pending || code.length !== 4}>
                    {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    Confirm
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    className="h-11 w-11 rounded-full p-0"
                    aria-label="Back"
                    disabled={pending}
                    onClick={() => {
                        setAskingCode(false);
                        setCode("");
                    }}
                >
                    <X className="h-4 w-4" />
                </Button>
            </form>
        );
    }

    return (
        <div className="flex gap-2">
            {canCancel && (
                <ConfirmButton
                    variant="ghost"
                    question="Cancel this order?"
                    detail="The buyer sees that it's cancelled, and the stock goes back to the farm. This can't be undone."
                    confirmLabel="Cancel order"
                    keepLabel="Keep order"
                    pending={pending}
                    onConfirm={() => move("cancelled")}
                >
                    Cancel
                </ConfirmButton>
            )}
            {next && (
                <Button disabled={pending} onClick={() => (next.step === "delivered" && needsCode ? setAskingCode(true) : move(next.step))}>
                    {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                    {next.label}
                </Button>
            )}
        </div>
    );
}
