"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { createRecoveryCodeAction } from "@/server/actions/recovery";

/** The code itself, big enough to copy onto paper. It is shown this once. */
export function RecoveryCodeBox({ code }: { code: string }) {
    return (
        <div className="space-y-3">
            <p className="rounded-2xl border-2 border-dashed border-primary/40 bg-primary/5 px-3 py-5 text-center font-mono text-xl font-bold tracking-wider text-primary sm:text-2xl" aria-label={`Recovery code ${code.replace(/-/g, "").split("").join(" ")}`}>
                {code}
            </p>
            <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={async () => {
                    try {
                        await navigator.clipboard.writeText(code);
                        toast.success("Copied. Keep it somewhere safe.");
                    } catch {
                        toast.error("Couldn't copy it. Please write it down.");
                    }
                }}
            >
                <Copy className="h-4 w-4" /> Copy code
            </Button>
        </div>
    );
}

/** Right after signing up: makes the first code and shows it before the shop opens. */
export function FirstRecoveryCode({ continueHref }: { continueHref: string }) {
    const [code, setCode] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);
    const started = useRef(false);

    useEffect(() => {
        if (started.current) return;
        started.current = true;
        createRecoveryCodeAction().then(
            (result) => (result.ok ? setCode(result.data.code) : setFailed(true)),
            () => setFailed(true)
        );
    }, []);

    return (
        <div className="w-full max-w-md space-y-5 rounded-3xl border bg-card p-5 sm:p-8">
            <div>
                <h2 className="font-semibold">Save your recovery code</h2>
                <p className="mt-1 text-sm text-muted-foreground">If you forget your PIN, this code lets you choose a new one. Write it down or take a screenshot. We only show it once.</p>
            </div>
            {failed ? (
                <p role="alert" className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
                    We couldn&apos;t make your code just now. You can get one any time in Account.
                </p>
            ) : code ? (
                <RecoveryCodeBox code={code} />
            ) : (
                <div className="h-[8.5rem] animate-pulse rounded-2xl bg-muted" role="status" aria-label="Making your code" />
            )}
            <Button asChild className="h-12 w-full text-base">
                {/* A full page load, so the app starts fresh for the new account. */}
                <a href={continueHref}>{code ? "I've saved it" : "Continue"}</a>
            </Button>
        </div>
    );
}

/** In Account: make a code, or replace a lost one. */
export function RecoveryCodeManager({ madeOn }: { madeOn: string | null }) {
    const [code, setCode] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();
    const make = () =>
        startTransition(async () => {
            const result = await createRecoveryCodeAction();
            if (!result.ok) return void toast.error(result.error);
            setCode(result.data.code);
        });

    if (code) {
        return (
            <div className="space-y-3">
                <p className="text-sm">Save this now. We only show it once, and any earlier code has stopped working.</p>
                <RecoveryCodeBox code={code} />
            </div>
        );
    }
    return (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">{madeOn ? `You have a code from ${madeOn}. Lost it? Make a new one.` : "Get a code that lets you choose a new PIN if you forget yours."}</p>
            {madeOn ? (
                <ConfirmButton
                    variant="outline"
                    pending={pending}
                    question="Make a new recovery code?"
                    detail={`The code from ${madeOn} stops working.`}
                    confirmLabel="Make a new code"
                    keepLabel="Keep my code"
                    onConfirm={make}
                >
                    New code
                </ConfirmButton>
            ) : (
                <Button variant="outline" disabled={pending} onClick={make}>
                    {pending ? "Please wait…" : "Get a code"}
                </Button>
            )}
        </div>
    );
}
