"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { deleteMyAccountAction } from "@/server/actions/account";

export function DeleteAccountForm() {
    const [pending, startTransition] = useTransition();
    return (
        <ConfirmButton
            variant="outline"
            className="border-destructive/40 text-destructive hover:bg-destructive/5"
            question="Delete your account for good?"
            detail="You'll be signed out straight away, and this can't be undone."
            confirmLabel="Yes, delete it"
            keepLabel="Keep my account"
            pending={pending}
            onConfirm={() =>
                startTransition(async () => {
                    const result = await deleteMyAccountAction();
                    if (!result.ok) return void toast.error(result.error);
                    // A full load, so nothing rendered for the deleted account survives.
                    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                    window.location.assign("/?deleted=1");
                })
            }
        >
            {pending ? "Deleting…" : "Delete my account"}
        </ConfirmButton>
    );
}
