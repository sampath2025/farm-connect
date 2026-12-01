"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { homeFor, ROLE_LABELS, SELF_SIGNUP_ROLES } from "@/lib/roles";

// Seeded by `npm run db:seed`. Shown in development, and on a deployed demo with NEXT_PUBLIC_DEMO_MODE=true.
const SHOW_DEMO_ACCOUNTS = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEMO_MODE === "true";
export const DEMO_ACCOUNTS = [
    { role: "farmer", label: "Farmer", email: "kisan@example.com" },
    { role: "restaurant", label: "Restaurant", email: "chef@example.com" },
    { role: "customer", label: "Home delivery", email: "priya@example.com" },
    { role: "broker", label: "Delivery partner", email: "broker@example.com" },
] as const;
const DEMO_PASSWORD = "farmconnect-demo";

const inputClass =
    "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

export function AuthForm({ next, demoRole }: { next: string | null; demoRole?: string | null }) {
    // A link like /login?demo=farmer arrives with that demo account filled in, ready to sign in.
    const preset = SHOW_DEMO_ACCOUNTS ? DEMO_ACCOUNTS.find((account) => account.role === demoRole) : undefined;
    const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
    const [pending, setPending] = useState(false);
    const [email, setEmail] = useState<string>(preset?.email ?? "");
    const [password, setPassword] = useState(preset ? DEMO_PASSWORD : "");
    const [name, setName] = useState("");
    const [role, setRole] = useState<(typeof SELF_SIGNUP_ROLES)[number]>("customer");

    const [demoPending, setDemoPending] = useState<string | null>(null);

    /** Signing in replaces any session already open, so this also switches between demo roles. */
    async function signIn(signInEmail: string, signInPassword: string) {
        const result = await authClient.signIn.email({ email: signInEmail, password: signInPassword });
        if (result.error) {
            toast.error(friendlyError(result.error));
            return false;
        }
        // A full page load, so every part of the app starts fresh for the account just signed in.
        window.location.assign(next ?? homeFor(result.data?.user.role ?? "customer"));
        return true;
    }

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        setPending(true);
        if (mode === "sign-in") {
            if (!(await signIn(email, password))) setPending(false);
            return;
        }
        const result = await authClient.signUp.email({ email, password, name, role });
        if (result.error) {
            setPending(false);
            toast.error(friendlyError(result.error));
            return;
        }
        window.location.assign(next ?? homeFor(result.data?.user.role ?? "customer"));
    }

    async function signInAsDemo(account: (typeof DEMO_ACCOUNTS)[number]) {
        setEmail(account.email);
        setPassword(DEMO_PASSWORD);
        setDemoPending(account.email);
        if (!(await signIn(account.email, DEMO_PASSWORD))) setDemoPending(null);
    }

    return (
        <div className="w-full max-w-md space-y-4">
            <form onSubmit={submit} className="bg-card p-6 sm:p-8 rounded-2xl shadow-xl shadow-primary/5 border border-border/70 space-y-4">
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 text-sm font-medium">
                    {(["sign-in", "sign-up"] as const).map((value) => (
                        <button
                            key={value}
                            type="button"
                            onClick={() => setMode(value)}
                            className={`rounded-md py-1.5 transition-colors ${mode === value ? "bg-background shadow-sm" : "text-muted-foreground"}`}
                        >
                            {value === "sign-in" ? "Sign in" : "Create account"}
                        </button>
                    ))}
                </div>

                {mode === "sign-up" && (
                    <>
                        <label className="block space-y-1.5 text-sm font-medium">
                            <span>Name</span>
                            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
                        </label>
                        <label className="block space-y-1.5 text-sm font-medium">
                            <span>I am a</span>
                            <select className={inputClass} value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
                                {SELF_SIGNUP_ROLES.map((value) => (
                                    <option key={value} value={value}>
                                        {ROLE_LABELS[value]}
                                    </option>
                                ))}
                            </select>
                        </label>
                    </>
                )}

                <label className="block space-y-1.5 text-sm font-medium">
                    <span>Email</span>
                    <input className={inputClass} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
                </label>
                <label className="block space-y-1.5 text-sm font-medium">
                    <span>Password</span>
                    <input
                        className={inputClass}
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        minLength={8}
                        autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                    />
                </label>

                <Button type="submit" className="w-full h-11 rounded-full" disabled={pending || demoPending !== null}>
                    {pending ? "Please wait…" : mode === "sign-in" ? "Sign in" : "Create account"}
                </Button>
            </form>

            {SHOW_DEMO_ACCOUNTS && mode === "sign-in" && (
                <div className="rounded-2xl border border-border/70 bg-card p-4 text-sm">
                    <p className="font-medium">Try a demo account</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">Tap a role to go straight in. Tap another any time to switch.</p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                        {DEMO_ACCOUNTS.map((account) => {
                            const selected = email === account.email;
                            const loading = demoPending === account.email;
                            return (
                                <Button
                                    key={account.email}
                                    type="button"
                                    variant="outline"
                                    aria-pressed={selected}
                                    disabled={pending || demoPending !== null}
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
            )}
        </div>
    );
}

/** Better Auth allows a few sign-in tries in a short window; say so plainly instead of a bare status. */
function friendlyError(error: { status?: number; message?: string }) {
    if (error.status === 429) return "Too many tries in a row. Wait about 10 seconds, then try again.";
    return error.message ?? "Something went wrong. Please try again.";
}
