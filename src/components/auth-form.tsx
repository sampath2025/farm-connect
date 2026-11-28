"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { homeFor, ROLE_LABELS, SELF_SIGNUP_ROLES } from "@/lib/roles";

// Seeded by `npm run db:seed`. Shown in development, and on a deployed demo with NEXT_PUBLIC_DEMO_MODE=true.
const SHOW_DEMO_ACCOUNTS = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEMO_MODE === "true";
const DEMO_ACCOUNTS = [
    { label: "Farmer", email: "kisan@example.com" },
    { label: "Restaurant", email: "chef@example.com" },
    { label: "Delivery partner", email: "broker@example.com" },
    { label: "Home delivery", email: "priya@example.com" },
];
const DEMO_PASSWORD = "farmconnect-demo";

const inputClass =
    "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

export function AuthForm({ next }: { next: string | null }) {
    const router = useRouter();
    const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
    const [pending, setPending] = useState(false);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [name, setName] = useState("");
    const [role, setRole] = useState<(typeof SELF_SIGNUP_ROLES)[number]>("customer");

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        setPending(true);
        const result =
            mode === "sign-in"
                ? await authClient.signIn.email({ email, password })
                : await authClient.signUp.email({ email, password, name, role });
        setPending(false);

        if (result.error) {
            toast.error(result.error.message ?? "Something went wrong. Please try again.");
            return;
        }
        router.push(next ?? homeFor(result.data?.user.role ?? "customer"));
        router.refresh();
    }

    return (
        <div className="w-full max-w-md space-y-4">
            <form onSubmit={submit} className="bg-card p-6 sm:p-8 rounded-xl shadow-sm border space-y-4">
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

                <Button type="submit" className="w-full" disabled={pending}>
                    {pending ? "Please wait…" : mode === "sign-in" ? "Sign in" : "Create account"}
                </Button>
            </form>

            {SHOW_DEMO_ACCOUNTS && mode === "sign-in" && (
                <div className="rounded-xl border bg-card p-4 text-sm">
                    <p className="font-medium mb-2">Demo accounts</p>
                    <div className="grid grid-cols-2 gap-2">
                        {DEMO_ACCOUNTS.map((account) => (
                            <Button
                                key={account.email}
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    setEmail(account.email);
                                    setPassword(DEMO_PASSWORD);
                                }}
                            >
                                {account.label}
                            </Button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
