"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PinInput } from "@/components/pin-input";
import { authClient, friendlyAuthError } from "@/lib/auth-client";
import { isPin } from "@/lib/pin";

const inputClass =
    "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";
const cardClass = "w-full max-w-md bg-card p-6 sm:p-8 rounded-2xl shadow-xl shadow-primary/5 border border-border/70 space-y-4";

/** Asks for a reset link. The answer never says whether the email has an account, so it can't be used to find users. */
export function ForgotPasswordForm({ emailOn }: { emailOn: boolean }) {
    const [email, setEmail] = useState("");
    const [pending, setPending] = useState(false);
    const [sent, setSent] = useState(false);

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        setPending(true);
        const result = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
        setPending(false);
        if (result.error) {
            toast.error(friendlyAuthError(result.error));
            return;
        }
        setSent(true);
    }

    if (sent) {
        return (
            <div className={cardClass} role="status">
                <CheckCircle2 className="h-8 w-8 text-primary" />
                <p className="font-medium">Check your email</p>
                <p className="text-sm text-muted-foreground">
                    If {email} has a FarmConnect account, a link to choose a new PIN is on its way. It works for one hour.
                </p>
                <Button asChild variant="outline" className="w-full h-11 rounded-full">
                    <Link href="/login">Back to sign in</Link>
                </Button>
            </div>
        );
    }

    return (
        <form onSubmit={submit} className={cardClass}>
            <p className="text-sm text-muted-foreground">Enter the email you signed up with and we&apos;ll send you a link to choose a new 4-digit PIN.</p>
            {!emailOn && (
                <p className="rounded-lg bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                    Reset emails aren&apos;t switched on for this site yet, so no email will arrive. The demo accounts don&apos;t need one.
                </p>
            )}
            <label className="block space-y-1.5 text-sm font-medium">
                <span>Email</span>
                <input className={inputClass} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </label>
            <Button type="submit" className="w-full h-11 rounded-full" disabled={pending}>
                {pending ? "Please wait…" : "Send reset link"}
            </Button>
            <p className="text-center text-sm">
                <Link href="/login" className="text-primary underline-offset-4 hover:underline">
                    Back to sign in
                </Link>
            </p>
        </form>
    );
}

/** The page the emailed link opens. Better Auth checks the token first and adds `error=INVALID_TOKEN` when it has expired. */
export function ResetPasswordForm({ token, invalid }: { token: string | null; invalid: boolean }) {
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [pending, setPending] = useState(false);
    const [done, setDone] = useState(false);

    if (invalid || !token) {
        return (
            <div className={cardClass} role="alert">
                <p className="font-medium">This reset link has expired or was already used</p>
                <p className="text-sm text-muted-foreground">Links work once, for one hour. Ask for a new one and use the newest email.</p>
                <Button asChild className="w-full h-11 rounded-full">
                    <Link href="/forgot-password">Send a new link</Link>
                </Button>
            </div>
        );
    }

    if (done) {
        return (
            <div className={cardClass} role="status">
                <CheckCircle2 className="h-8 w-8 text-primary" />
                <p className="font-medium">Your PIN is changed</p>
                <p className="text-sm text-muted-foreground">Any other device that was signed in has been signed out. Sign in with your new PIN.</p>
                <Button asChild className="w-full h-11 rounded-full">
                    <Link href="/login">Sign in</Link>
                </Button>
            </div>
        );
    }

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        if (!isPin(password)) {
            toast.error("Your PIN is 4 digits.");
            return;
        }
        if (password !== confirm) {
            toast.error("The two PINs don't match.");
            return;
        }
        setPending(true);
        const result = await authClient.resetPassword({ newPassword: password, token: token ?? undefined });
        setPending(false);
        if (result.error) {
            toast.error(friendlyAuthError(result.error));
            return;
        }
        setDone(true);
    }

    return (
        <form onSubmit={submit} className={cardClass}>
            <div className="grid grid-cols-2 gap-3">
                <PinInput id="reset-pin" label="New PIN" value={password} onChange={setPassword} autoComplete="new-password" />
                <PinInput id="reset-pin-again" label="Type it again" value={confirm} onChange={setConfirm} autoComplete="new-password" />
            </div>
            <p className="text-xs text-muted-foreground">4 digits. Avoid 1234 or your birth year.</p>
            <Button type="submit" className="w-full h-11 rounded-full" disabled={pending}>
                {pending ? "Please wait…" : "Save new PIN"}
            </Button>
        </form>
    );
}
