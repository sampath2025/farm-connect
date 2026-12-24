"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { RecoveryCodeBox } from "@/components/account/recovery-code";
import { PinInput } from "@/components/pin-input";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/field";
import { authClient, friendlyAuthError } from "@/lib/auth-client";
import { looksLikeEmail, normalizeIndianMobile } from "@/lib/phone";
import { isPin } from "@/lib/pin";
import { requestPinResetByPhoneAction, resetPinWithCodeAction } from "@/server/actions/recovery";
import { cn } from "@/lib/utils";

const cardClass = "w-full max-w-md space-y-5 rounded-3xl border bg-card p-5 sm:p-8";
const linkClass = "font-medium text-primary underline underline-offset-4";

/** Choose a new PIN with the recovery code from sign-up. Works with no email at all. */
export function RecoveryCodeForm() {
    const [email, setEmail] = useState("");
    const [code, setCode] = useState("");
    const [pin, setPin] = useState("");
    const [again, setAgain] = useState("");
    const [newCode, setNewCode] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    if (newCode) {
        return (
            <div className={cardClass} role="status">
                <div>
                    <CheckCircle2 aria-hidden className="h-8 w-8 text-primary" />
                    <h2 className="mt-3 text-lg font-semibold">Your PIN is changed</h2>
                    <p className="mt-1 text-sm text-muted-foreground">The code you used is spent. Here&apos;s your next one, so save it now. We only show it once.</p>
                </div>
                <RecoveryCodeBox code={newCode} />
                <Button asChild className="h-12 w-full text-base">
                    <Link href="/login">Sign in</Link>
                </Button>
            </div>
        );
    }

    return (
        <form
            className={cardClass}
            onSubmit={(event) => {
                event.preventDefault();
                if (!isPin(pin)) return void toast.error("Your new PIN is 4 digits.");
                if (pin !== again) return void toast.error("The two PINs don't match.");
                startTransition(async () => {
                    const result = await resetPinWithCodeAction({ email, code, pin });
                    if (!result.ok) return void toast.error(result.error);
                    setNewCode(result.data.code);
                });
            }}
        >
            <Field label="Email you signed up with">
                <input className={inputClass} type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" autoCapitalize="none" />
            </Field>
            <Field label="Recovery code" hint="12 letters and numbers. You saw it when you signed up, and can make a new one in Account.">
                <input
                    className={cn(inputClass, "font-mono uppercase tracking-wider")}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    required
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    maxLength={20}
                    placeholder="ABCD-EFGH-2345"
                />
            </Field>
            <div className="grid grid-cols-2 gap-3">
                <PinInput id="recover-pin" label="New PIN" value={pin} onChange={setPin} autoComplete="new-password" />
                <PinInput id="recover-pin-again" label="Type it again" value={again} onChange={setAgain} autoComplete="new-password" />
            </div>
            <Button type="submit" className="h-12 w-full text-base" disabled={pending}>
                {pending ? "Please wait…" : "Save new PIN"}
            </Button>
        </form>
    );
}

/** Shown only when the site can send email: a link by email, found by address or by the number given at checkout. */
export function EmailResetForm() {
    const [value, setValue] = useState("");
    const [pending, setPending] = useState(false);
    const [sent, setSent] = useState(false);

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        const typed = value.trim();
        setPending(true);
        if (looksLikeEmail(typed)) {
            const result = await authClient.requestPasswordReset({ email: typed, redirectTo: "/reset-password" });
            setPending(false);
            if (result.error) return void toast.error(friendlyAuthError(result.error));
            return void setSent(true);
        }
        if (!normalizeIndianMobile(typed)) {
            setPending(false);
            return void toast.error("Enter your email, or a 10-digit mobile number like 98480 12345.");
        }
        const result = await requestPinResetByPhoneAction(typed);
        setPending(false);
        if (!result.ok) return void toast.error(result.error);
        if (!result.data.ok) return void toast.error(result.data.message);
        setSent(true);
    }

    if (sent) {
        return (
            <div className={cardClass} role="status">
                <h2 className="font-semibold">Check your email</h2>
                <p className="text-sm text-muted-foreground">If that matches a FarmConnect account, a link to choose a new PIN is on its way to the address you sign in with. It works for one hour.</p>
            </div>
        );
    }
    return (
        <form onSubmit={submit} className={cardClass}>
            <div>
                <h2 className="font-semibold">No recovery code?</h2>
                <p className="mt-1 text-sm text-muted-foreground">We can email you a link instead.</p>
            </div>
            <Field label="Email or mobile number">
                <input className={inputClass} value={value} onChange={(e) => setValue(e.target.value)} required autoComplete="username" autoCapitalize="none" />
            </Field>
            <Button type="submit" variant="outline" className="w-full" disabled={pending}>
                {pending ? "Please wait…" : "Email me a link"}
            </Button>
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
                <h2 className="font-semibold">This link has expired or was already used</h2>
                <p className="text-sm text-muted-foreground">Links work once, for one hour. Ask for a new one and use the newest email.</p>
                <Button asChild className="w-full">
                    <Link href="/forgot-password">Get a new link</Link>
                </Button>
            </div>
        );
    }
    if (done) {
        return (
            <div className={cardClass} role="status">
                <CheckCircle2 aria-hidden className="h-8 w-8 text-primary" />
                <h2 className="font-semibold">Your PIN is changed</h2>
                <p className="text-sm text-muted-foreground">Any other device that was signed in has been signed out.</p>
                <Button asChild className="w-full">
                    <Link href="/login">Sign in</Link>
                </Button>
            </div>
        );
    }

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        if (!isPin(password)) return void toast.error("Your PIN is 4 digits.");
        if (password !== confirm) return void toast.error("The two PINs don't match.");
        setPending(true);
        const result = await authClient.resetPassword({ newPassword: password, token: token ?? undefined });
        setPending(false);
        if (result.error) return void toast.error(friendlyAuthError(result.error));
        setDone(true);
    }

    return (
        <form onSubmit={submit} className={cardClass}>
            <div className="grid grid-cols-2 gap-3">
                <PinInput id="reset-pin" label="New PIN" value={password} onChange={setPassword} autoComplete="new-password" />
                <PinInput id="reset-pin-again" label="Type it again" value={confirm} onChange={setConfirm} autoComplete="new-password" />
            </div>
            <Button type="submit" className="h-12 w-full text-base" disabled={pending}>
                {pending ? "Please wait…" : "Save new PIN"}
            </Button>
        </form>
    );
}

export function NoCodeHelp() {
    return (
        <p className="max-w-md text-center text-sm text-muted-foreground">
            Can&apos;t find your code?{" "}
            <Link href="/contact?topic=account" className={linkClass}>
                Write to us
            </Link>{" "}
            with the email on your account, and we&apos;ll send a new one to that address.
        </p>
    );
}
