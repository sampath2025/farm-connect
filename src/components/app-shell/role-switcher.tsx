"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Home, Loader2, Sprout, Truck, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { authClient, friendlyAuthError } from "@/lib/auth-client";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, type DemoAccount } from "@/lib/demo";
import { homeFor } from "@/lib/roles";

const ICONS: Record<DemoAccount["role"], LucideIcon> = {
    farmer: Sprout,
    restaurant: UtensilsCrossed,
    customer: Home,
    broker: Truck,
};

/**
 * Demo mode only: "Viewing as" menu in the header that jumps between the four demo accounts
 * without going through the sign-in page. Signing in replaces the session, then a full page load
 * opens the new role's home so nothing rendered for the old account survives.
 */
export function RoleSwitcher({ current }: { current: DemoAccount["role"] }) {
    const [open, setOpen] = useState(false);
    const [pending, setPending] = useState<DemoAccount["role"] | null>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const menuId = useId();
    const active = DEMO_ACCOUNTS.find((account) => account.role === current)!;
    const ActiveIcon = ICONS[active.role];

    useEffect(() => {
        if (!open) return;
        const onPointer = (event: PointerEvent) => {
            if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
        };
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setOpen(false);
                buttonRef.current?.focus();
            }
        };
        document.addEventListener("pointerdown", onPointer);
        document.addEventListener("keydown", onKey);
        // Put focus on the first role so the menu works from the keyboard.
        rootRef.current?.querySelector<HTMLButtonElement>('[role="menuitemradio"]')?.focus();
        return () => {
            document.removeEventListener("pointerdown", onPointer);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);

    async function switchTo(account: DemoAccount) {
        if (account.role === current) {
            setOpen(false);
            return;
        }
        setPending(account.role);
        const { error } = await authClient.signIn.email({ email: account.email, password: DEMO_PASSWORD });
        if (error) {
            setPending(null);
            toast.error(friendlyAuthError(error));
            return;
        }
        window.location.assign(homeFor(account.role));
    }

    function moveFocus(event: React.KeyboardEvent<HTMLDivElement>) {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        const items = [...(rootRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? [])];
        const index = items.indexOf(document.activeElement as HTMLButtonElement);
        const next = (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        items[next]?.focus();
    }

    return (
        <div ref={rootRef} className="relative">
            <button
                ref={buttonRef}
                type="button"
                aria-haspopup="menu"
                aria-expanded={open}
                aria-controls={menuId}
                aria-label={`Viewing as ${active.label}. Switch demo role`}
                onClick={() => setOpen((value) => !value)}
                disabled={pending !== null}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 pl-2.5 pr-2 text-sm font-medium text-primary transition-colors hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ActiveIcon className="h-4 w-4" />}
                <span className="hidden text-xs font-normal text-primary/70 lg:inline">Viewing as</span>
                <span className="sm:hidden">{active.short}</span>
                <span className="hidden sm:inline">{active.label}</span>
                <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
            </button>

            {open && (
                <div
                    id={menuId}
                    role="menu"
                    aria-label="Switch demo role"
                    onKeyDown={moveFocus}
                    className="fixed inset-x-4 top-[4.25rem] z-50 overflow-hidden rounded-2xl border border-border/70 bg-card p-1.5 shadow-xl shadow-primary/10 sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-80"
                >
                    <p className="px-3 pb-1.5 pt-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Demo: view the app as</p>
                    {DEMO_ACCOUNTS.map((account) => {
                        const Icon = ICONS[account.role];
                        const selected = account.role === current;
                        const loading = pending === account.role;
                        return (
                            <button
                                key={account.role}
                                type="button"
                                role="menuitemradio"
                                aria-checked={selected}
                                disabled={pending !== null}
                                onClick={() => switchTo(account)}
                                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:bg-muted ${
                                    selected ? "bg-primary/10" : "hover:bg-muted"
                                }`}
                            >
                                <span
                                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                                        selected ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
                                    }`}
                                >
                                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block text-sm font-medium">{account.label}</span>
                                    <span className="block truncate text-xs text-muted-foreground">{account.blurb}</span>
                                </span>
                                {selected && <Check className="h-4 w-4 shrink-0 text-primary" />}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
