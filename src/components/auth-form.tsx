"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Home, Loader2, Sprout, Truck, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { PinInput } from "@/components/pin-input";
import { openSampleAccount } from "@/components/sample-login-button";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/field";
import { authClient, friendlyAuthError as friendlyError } from "@/lib/auth-client";
import { DEMO_ACCOUNTS, SHOW_DEMO_ACCOUNTS, type DemoAccount } from "@/lib/demo";
import { isPin } from "@/lib/pin";
import { homeFor, SELF_SIGNUP_ROLES } from "@/lib/roles";
import { TERMS_VERSION } from "@/lib/terms";

type SignUpRole = (typeof SELF_SIGNUP_ROLES)[number];

const ICONS: Record<SignUpRole, LucideIcon> = { customer: Home, restaurant: UtensilsCrossed, farmer: Sprout, broker: Truck };
const SIGNUP_ROLES: Record<SignUpRole, { label: string; hint: string }> = {
    customer: { label: "Home", hint: "Order for your family" },
    restaurant: { label: "Restaurant", hint: "Order in bulk" },
    farmer: { label: "Farmer", hint: "Sell what you grow" },
    broker: { label: "Delivery", hint: "Collect and deliver" },
};

export function AuthForm({ next, sampleRole, initialMode = "sign-in" }: { next: string | null; sampleRole?: string | null; initialMode?: "sign-in" | "sign-up" }) {
    const [mode, setMode] = useState<"sign-in" | "sign-up">(initialMode);
    const [pending, setPending] = useState(false);

    const [email, setEmail] = useState("");
    const [pin, setPin] = useState("");
    const [pinAgain, setPinAgain] = useState("");
    const [name, setName] = useState("");
    const [role, setRole] = useState<SignUpRole>("customer");
    const [agreed, setAgreed] = useState(false);
    const signingUp = mode === "sign-up";

    function switchMode(value: typeof mode) {
        setMode(value);
        setPin("");
        setPinAgain("");
    }

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        if (!isPin(pin)) return void toast.error("Your PIN is 4 digits.");
        if (signingUp && pin !== pinAgain) return void toast.error("The two PINs don't match.");
        setPending(true);

        if (!signingUp) {
            // Signing in replaces any session already open, so this also switches between accounts.
            const result = await authClient.signIn.email({ email, password: pin });
            if (result.error) {
                setPending(false);
                setPin("");
                return void toast.error(friendlyError(result.error));
            }
            // A full page load, so every part of the app starts fresh for the account just signed in.
            window.location.assign(next ?? homeFor(result.data.user.role ?? "customer"));
            return;
        }

        const result = await authClient.signUp.email({ email, password: pin, name, role, termsVersion: TERMS_VERSION });
        if (result.error) {
            setPending(false);
            return void toast.error(friendlyError(result.error));
        }
        window.location.assign(next ? `/welcome?next=${encodeURIComponent(next)}` : "/welcome");
    }

    return (
        <div className="w-full max-w-md space-y-5">
            <form onSubmit={submit} className="space-y-5 rounded-3xl border bg-card p-5 sm:p-8">
                <div role="tablist" aria-label="Sign in or create an account" className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1 text-sm font-medium">
                    {(["sign-in", "sign-up"] as const).map((value) => (
                        <button
                            key={value}
                            type="button"
                            role="tab"
                            aria-selected={mode === value}
                            onClick={() => switchMode(value)}
                            className={`h-11 rounded-full transition-colors ${mode === value ? "bg-card shadow-sm" : "text-muted-foreground"}`}
                        >
                            {value === "sign-in" ? "Sign in" : "Create account"}
                        </button>
                    ))}
                </div>

                {signingUp && (
                    <>
                        <fieldset>
                            <legend className="mb-2 text-sm font-medium">What do you want to do?</legend>
                            <div className="grid grid-cols-2 gap-2">
                                {SELF_SIGNUP_ROLES.map((value) => {
                                    const Icon = ICONS[value];
                                    return (
                                        <label
                                            key={value}
                                            className={`flex cursor-pointer flex-col gap-1 rounded-2xl border p-3 focus-within:ring-2 focus-within:ring-ring ${role === value ? "border-primary bg-primary/5" : "hover:bg-muted"}`}
                                        >
                                            <input type="radio" name="role" className="sr-only" checked={role === value} onChange={() => setRole(value)} />
                                            <Icon aria-hidden className={`h-5 w-5 ${role === value ? "text-primary" : "text-muted-foreground"}`} />
                                            <span className="text-sm font-semibold">{SIGNUP_ROLES[value].label}</span>
                                            <span className="text-xs text-muted-foreground">{SIGNUP_ROLES[value].hint}</span>
                                        </label>
                                    );
                                })}
                            </div>
                            {role === "broker" && <p className="mt-2 text-xs text-muted-foreground">We check each delivery partner before they can see any orders.</p>}
                        </fieldset>
                        <Field label={role === "restaurant" ? "Restaurant name" : "Your name"}>
                            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={80} autoComplete={role === "restaurant" ? "organization" : "name"} />
                        </Field>
                    </>
                )}

                <Field label="Email">
                    <input className={inputClass} type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" autoCapitalize="none" />
                </Field>

                {signingUp ? (
                    <>
                        <div className="grid grid-cols-2 gap-3">
                            <PinInput id="new-pin" label="Choose a PIN" value={pin} onChange={setPin} autoComplete="new-password" />
                            <PinInput id="new-pin-again" label="Type it again" value={pinAgain} onChange={setPinAgain} autoComplete="new-password" />
                            <p className="col-span-2 text-xs text-muted-foreground">4 digits you&apos;ll sign in with. Avoid 1234 or your birth year.</p>
                        </div>
                        <label className="flex items-start gap-3 text-sm">
                            <input type="checkbox" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-primary" />
                            <span>
                                I&apos;m 18 or over and agree to the{" "}
                                <Link href="/terms" target="_blank" className="font-medium text-primary underline underline-offset-4">
                                    terms
                                </Link>
                                . The{" "}
                                <Link href="/privacy" target="_blank" className="font-medium text-primary underline underline-offset-4">
                                    privacy policy
                                </Link>{" "}
                                says what we do with your details.
                            </span>
                        </label>
                    </>
                ) : (
                    <PinInput id="pin" label="4-digit PIN" value={pin} onChange={setPin} autoComplete="current-password" />
                )}

                <Button type="submit" className="h-12 w-full text-base" disabled={pending}>
                    {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                    {signingUp ? "Create account" : "Sign in"}
                </Button>
                {!signingUp && (
                    <Link href="/forgot-password" className="flex min-h-11 items-center justify-center text-sm font-medium text-primary underline-offset-4 hover:underline">
                        Forgot your PIN?
                    </Link>
                )}
            </form>

            {SHOW_DEMO_ACCOUNTS && <SampleAccounts preset={sampleRole ?? null} disabled={pending} />}
        </div>
    );
}

/** The four sample accounts, one tap each, for anyone who wants to look around first. */
function SampleAccounts({ preset, disabled }: { preset: string | null; disabled: boolean }) {
    const [pending, setPending] = useState<DemoAccount["role"] | null>(null);
    return (
        <section aria-labelledby="look-around" className="rounded-3xl border bg-card p-5">
            <h2 id="look-around" className="font-semibold">
                Just looking? Use a sample account
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">Everything works, with sample farms and orders. Nothing is charged or delivered.</p>
            <ul className="mt-3 divide-y">
                {DEMO_ACCOUNTS.map((account) => {
                    const Icon = ICONS[account.role];
                    return (
                        <li key={account.role}>
                            <button
                                type="button"
                                disabled={disabled || pending !== null}
                                onClick={async () => {
                                    setPending(account.role);
                                    if (!(await openSampleAccount(account.role))) setPending(null);
                                }}
                                className={`flex min-h-14 w-full items-center gap-3 rounded-xl px-2 text-left hover:bg-muted disabled:opacity-60 ${preset === account.role ? "bg-primary/5" : ""}`}
                            >
                                <Icon aria-hidden className="h-5 w-5 shrink-0 text-primary" />
                                <span className="min-w-0 flex-1 py-2">
                                    <span className="block text-sm font-medium">{account.label}</span>
                                    <span className="block text-xs text-muted-foreground">{account.blurb}</span>
                                </span>
                                {pending === account.role ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronRight aria-hidden className="h-4 w-4 text-muted-foreground" />}
                            </button>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
