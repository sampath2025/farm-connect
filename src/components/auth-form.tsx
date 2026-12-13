"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PinInput } from "@/components/pin-input";
import { authClient, friendlyAuthError as friendlyError } from "@/lib/auth-client";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, SHOW_DEMO_ACCOUNTS } from "@/lib/demo";
import { isPin } from "@/lib/pin";
import { homeFor, SELF_SIGNUP_ROLES } from "@/lib/roles";

const inputClass =
    "flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

/** Shorter names for the sign-up choice, so all three fit on one row of a phone. */
const SIGNUP_ROLE_LABELS: Record<(typeof SELF_SIGNUP_ROLES)[number], string> = {
    customer: "Home",
    restaurant: "Restaurant",
    farmer: "Farmer",
};
const SIGNUP_ROLE_ORDER = ["customer", "restaurant", "farmer"] as const;

export function AuthForm({
    next,
    demoRole,
    initialMode = "sign-in",
}: {
    next: string | null;
    demoRole?: string | null;
    /** /login?mode=create opens on Create account. */
    initialMode?: "sign-in" | "sign-up";
}) {
    // A link like /login?demo=farmer arrives with that demo role picked out, one tap from signing in.
    const preset = SHOW_DEMO_ACCOUNTS ? DEMO_ACCOUNTS.find((account) => account.role === demoRole) : undefined;
    const [mode, setMode] = useState<"sign-in" | "sign-up">(initialMode);
    const [pending, setPending] = useState(false);
    const [demoPending, setDemoPending] = useState<string | null>(null);
    const [highlighted, setHighlighted] = useState<string | null>(preset?.email ?? null);

    const [email, setEmail] = useState("");
    const [pin, setPin] = useState("");
    const [pinAgain, setPinAgain] = useState("");
    const [name, setName] = useState("");
    const [role, setRole] = useState<(typeof SELF_SIGNUP_ROLES)[number]>("customer");

    const busy = pending || demoPending !== null;

    /** Signing in replaces any session already open, so this also switches between accounts. */
    async function signIn(signInEmail: string, secret: string) {
        const result = await authClient.signIn.email({ email: signInEmail, password: secret });
        if (result.error) {
            toast.error(friendlyError(result.error));
            return false;
        }
        // A full page load, so every part of the app starts fresh for the account just signed in.
        window.location.assign(next ?? homeFor(result.data?.user.role ?? "customer"));
        return true;
    }

    function switchMode(value: typeof mode) {
        setMode(value);
        setPin("");
        setPinAgain("");
    }

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        if (!isPin(pin)) {
            toast.error("Your PIN is 4 digits.");
            return;
        }
        if (mode === "sign-up" && pin !== pinAgain) {
            toast.error("The two PINs don't match.");
            return;
        }
        setPending(true);
        if (mode === "sign-in") {
            if (!(await signIn(email, pin))) {
                setPending(false);
                setPin("");
            }
            return;
        }
        const result = await authClient.signUp.email({ email, password: pin, name, role });
        if (result.error) {
            setPending(false);
            toast.error(friendlyError(result.error));
            return;
        }
        window.location.assign(next ?? homeFor(result.data?.user.role ?? "customer"));
    }

    async function signInAsDemo(account: (typeof DEMO_ACCOUNTS)[number]) {
        setHighlighted(account.email);
        setDemoPending(account.email);
        if (!(await signIn(account.email, DEMO_PASSWORD))) setDemoPending(null);
    }

    return (
        <div className="w-full max-w-md space-y-4">
            {SHOW_DEMO_ACCOUNTS && (
                <>
                    <div className="rounded-2xl border border-border/70 bg-card p-4 text-sm">
                        <p className="font-medium">Try a demo account</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">Tap a role to go straight in. Tap another any time to switch.</p>
                        <div className="mt-3 grid grid-cols-2 gap-2">
                            {DEMO_ACCOUNTS.map((account) => {
                                const selected = highlighted === account.email;
                                const loading = demoPending === account.email;
                                return (
                                    <Button
                                        key={account.email}
                                        type="button"
                                        variant="outline"
                                        aria-pressed={selected}
                                        disabled={busy}
                                        className={`h-11 rounded-full ${selected ? "border-primary bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary" : ""}`}
                                        onClick={() => signInAsDemo(account)}
                                    >
                                        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                                        {account.label}
                                    </Button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="h-px flex-1 bg-border" />
                        <span>Or use your own account</span>
                        <span className="h-px flex-1 bg-border" />
                    </div>
                </>
            )}

            <form onSubmit={submit} className="bg-card p-6 sm:p-8 rounded-2xl shadow-xl shadow-primary/5 border border-border/70 space-y-4">
                <div role="tablist" aria-label="Sign in or create an account" className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 text-sm font-medium">
                    {(["sign-in", "sign-up"] as const).map((value) => (
                        <button
                            key={value}
                            type="button"
                            role="tab"
                            aria-selected={mode === value}
                            onClick={() => switchMode(value)}
                            className={`rounded-md py-2 transition-colors ${mode === value ? "bg-background shadow-sm" : "text-muted-foreground"}`}
                        >
                            {value === "sign-in" ? "Sign in" : "Create account"}
                        </button>
                    ))}
                </div>

                {mode === "sign-up" && (
                    <>
                        <fieldset className="space-y-1.5 text-sm font-medium">
                            <legend className="mb-1.5">I&apos;m joining as</legend>
                            <div className="grid grid-cols-3 gap-2">
                                {SIGNUP_ROLE_ORDER.map((value) => (
                                    <button
                                        key={value}
                                        type="button"
                                        aria-pressed={role === value}
                                        onClick={() => setRole(value)}
                                        className={`h-10 rounded-full border text-sm transition-colors ${
                                            role === value ? "border-primary bg-primary/10 text-primary" : "border-input text-muted-foreground hover:bg-muted"
                                        }`}
                                    >
                                        {SIGNUP_ROLE_LABELS[value]}
                                    </button>
                                ))}
                            </div>
                        </fieldset>
                        <label className="block space-y-1.5 text-sm font-medium">
                            <span>Your name</span>
                            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
                        </label>
                    </>
                )}

                <label className="block space-y-1.5 text-sm font-medium">
                    <span>Email</span>
                    <input className={inputClass} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
                </label>

                {mode === "sign-in" ? (
                    <>
                        <PinInput id="pin" label="4-digit PIN" value={pin} onChange={setPin} autoComplete="current-password" />
                        <div className="-mt-2 text-right text-sm">
                            <Link href="/forgot-password" className="text-primary underline-offset-4 hover:underline">
                                Forgot PIN or email?
                            </Link>
                        </div>
                    </>
                ) : (
                    <div className="grid grid-cols-2 gap-3">
                        <PinInput id="new-pin" label="Choose a PIN" value={pin} onChange={setPin} autoComplete="new-password" />
                        <PinInput id="new-pin-again" label="Type it again" value={pinAgain} onChange={setPinAgain} autoComplete="new-password" />
                        <p className="col-span-2 -mt-1 text-xs text-muted-foreground">4 digits you&apos;ll use to sign in. Avoid 1234 or your birth year.</p>
                    </div>
                )}

                <Button type="submit" className="w-full h-11 rounded-full" disabled={busy}>
                    {pending ? "Please wait…" : mode === "sign-in" ? "Sign in" : "Create account"}
                </Button>
            </form>
        </div>
    );
}
