"use client";

import { useState } from "react";
import { toast } from "sonner";
import { PinInput } from "@/components/pin-input";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { authClient, friendlyAuthError } from "@/lib/auth-client";
import { isPin } from "@/lib/pin";

export function ChangePinForm() {
    const [open, setOpen] = useState(false);
    const [pending, setPending] = useState(false);
    const [current, setCurrent] = useState("");
    const [next, setNext] = useState("");
    const [again, setAgain] = useState("");

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        if (![current, next, again].every(isPin)) return void toast.error("A PIN is 4 digits.");
        if (next !== again) return void toast.error("The two new PINs don't match.");
        setPending(true);
        const { error } = await authClient.changePassword({ currentPassword: current, newPassword: next, revokeOtherSessions: true });
        setPending(false);
        if (error) {
            setCurrent("");
            return void toast.error(friendlyAuthError(error));
        }
        toast.success("Your PIN is changed. Other devices were signed out.");
        setOpen(false);
    }

    return (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">The 4 digits you sign in with.</p>
            <Button
                variant="outline"
                onClick={() => {
                    setCurrent("");
                    setNext("");
                    setAgain("");
                    setOpen(true);
                }}
            >
                Change PIN
            </Button>
            <Sheet open={open} onClose={() => setOpen(false)} title="Change your PIN">
                <form onSubmit={submit} className="space-y-4">
                    <PinInput id="current-pin" label="PIN you use now" value={current} onChange={setCurrent} autoComplete="current-password" />
                    <div className="grid grid-cols-2 gap-3">
                        <PinInput id="next-pin" label="New PIN" value={next} onChange={setNext} autoComplete="new-password" />
                        <PinInput id="next-pin-again" label="Type it again" value={again} onChange={setAgain} autoComplete="new-password" />
                    </div>
                    <Button type="submit" disabled={pending} className="w-full">
                        {pending ? "Saving…" : "Save new PIN"}
                    </Button>
                </form>
            </Sheet>
        </div>
    );
}
