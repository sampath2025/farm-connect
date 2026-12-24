"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { RecoveryCodeBox } from "@/components/account/recovery-code";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, inputClass } from "@/components/ui/field";
import type { ActionResult } from "@/lib/action-result";
import { issueRecoveryCodeAction, markMessageHandledAction, resolveReportsAction, setPartnerApprovalAction } from "@/server/actions/admin";

function useAct() {
    const [pending, startTransition] = useTransition();
    const act = (work: () => Promise<ActionResult<unknown>>, done: string) =>
        startTransition(async () => {
            const result = await work();
            if (result.ok) toast.success(done);
            else toast.error(result.error);
        });
    return { pending, act };
}

export function ReportDecision({ listingId, hidden }: { listingId: string; hidden: boolean }) {
    const { pending, act } = useAct();
    return (
        <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="destructive" disabled={pending} onClick={() => act(() => resolveReportsAction(listingId, "hide"), "Taken down.")}>
                {hidden ? "Keep it down" : "Take it down"}
            </Button>
            <Button size="sm" variant="outline" disabled={pending} onClick={() => act(() => resolveReportsAction(listingId, "keep"), "The listing is up.")}>
                {hidden ? "Put it back" : "It's fine"}
            </Button>
        </div>
    );
}

export function PartnerApproval({ partnerId, name, approved }: { partnerId: string; name: string; approved: boolean }) {
    const { pending, act } = useAct();
    if (approved) {
        return (
            <ConfirmButton
                size="sm"
                variant="outline"
                pending={pending}
                question={`Stop ${name} from delivering?`}
                detail="They stop seeing orders straight away. You can approve them again."
                confirmLabel="Stop access"
                keepLabel="Keep access"
                onConfirm={() => act(() => setPartnerApprovalAction(partnerId, false), "Access stopped.")}
            >
                Stop access
            </ConfirmButton>
        );
    }
    return (
        <ConfirmButton
            size="sm"
            pending={pending}
            question={`Approve ${name}?`}
            detail="They'll see the names, addresses and phone numbers on every open order. Approve only someone you know and trust."
            confirmLabel="Approve"
            keepLabel="Not yet"
            onConfirm={() => act(() => setPartnerApprovalAction(partnerId, true), `${name} can deliver now.`)}
        >
            Approve
        </ConfirmButton>
    );
}

export function MessageHandled({ messageId }: { messageId: string }) {
    const { pending, act } = useAct();
    return (
        <Button size="sm" variant="outline" disabled={pending} onClick={() => act(() => markMessageHandledAction(messageId), "Marked as done.")}>
            Mark done
        </Button>
    );
}

/** For someone locked out with no recovery code: a new code, to send to the email on their account and nowhere else. */
export function IssueRecoveryCode() {
    const [email, setEmail] = useState("");
    const [issued, setIssued] = useState<{ code: string; email: string } | null>(null);
    const [pending, startTransition] = useTransition();
    return (
        <form
            className="space-y-4"
            onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                    const result = await issueRecoveryCodeAction(email);
                    if (!result.ok) return void toast.error(result.error);
                    setIssued(result.data);
                    setEmail("");
                });
            }}
        >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <Field label="Email on their account" className="flex-1">
                    <input className={inputClass} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoCapitalize="none" />
                </Field>
                <Button type="submit" variant="outline" disabled={pending} className="h-12">
                    {pending ? "Please wait…" : "Make a code"}
                </Button>
            </div>
            {issued && (
                <div className="space-y-3">
                    <p className="text-sm">
                        Email this to <strong className="break-all">{issued.email}</strong> yourself, and to no other address. It&apos;s shown once.
                    </p>
                    <RecoveryCodeBox code={issued.code} />
                </div>
            )}
        </form>
    );
}
