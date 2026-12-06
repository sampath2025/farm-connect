"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteMyAccountAction } from "@/server/actions/account";

export function DeleteAccountForm({ disabledReason }: { disabledReason?: string }) {
    const [confirming, setConfirming] = useState(false);
    const [pending, startTransition] = useTransition();

    if (disabledReason) return <p className="text-sm text-muted-foreground">{disabledReason}</p>;

    if (!confirming) {
        return (
            <Button variant="outline" className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setConfirming(true)}>
                Delete my account
            </Button>
        );
    }

    return (
        <div className="space-y-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
            <p className="text-sm font-medium">Delete your account for good?</p>
            <p className="text-sm text-muted-foreground">You’ll be signed out and can’t undo this.</p>
            <div className="flex flex-wrap gap-2">
                <Button
                    variant="destructive"
                    disabled={pending}
                    onClick={() =>
                        startTransition(async () => {
                            const result = await deleteMyAccountAction();
                            if (!result.ok) {
                                toast.error(result.error);
                                return;
                            }
                            // A full load, so nothing rendered for the deleted account survives.
                            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                            window.location.assign("/");
                        })
                    }
                >
                    {pending ? "Deleting…" : "Yes, delete it"}
                </Button>
                <Button variant="outline" disabled={pending} onClick={() => setConfirming(false)}>
                    Keep my account
                </Button>
            </div>
        </div>
    );
}
