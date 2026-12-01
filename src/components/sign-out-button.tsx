"use client";

import { useState } from "react";
import { Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";

type Variant = "sidebar" | "icon" | "pill";

/**
 * Signs out and loads the sign-in page fresh. A full page load matters here: a client-side
 * navigation could reuse pages rendered for the old session.
 */
export function SignOutButton({ variant = "sidebar" }: { variant?: Variant }) {
    const [pending, setPending] = useState(false);

    const signOut = async () => {
        setPending(true);
        const { error } = await authClient.signOut();
        if (error) {
            setPending(false);
            toast.error("Couldn't sign you out. Please try again.");
            return;
        }
        // A full load on purpose: nothing rendered for the old session should survive sign-out.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/login");
    };

    const Icon = pending ? Loader2 : LogOut;
    const iconClass = `h-4 w-4 ${pending ? "animate-spin" : ""}`;

    if (variant === "icon") {
        return (
            <button
                type="button"
                onClick={signOut}
                disabled={pending}
                aria-label="Sign out"
                className="flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
                <Icon className={iconClass} />
            </button>
        );
    }
    if (variant === "pill") {
        return (
            <button
                type="button"
                onClick={signOut}
                disabled={pending}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-background px-4 text-sm font-medium transition-colors hover:bg-muted"
            >
                <Icon className={iconClass} />
                Sign out
            </button>
        );
    }
    return (
        <button
            type="button"
            onClick={signOut}
            disabled={pending}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
        >
            <Icon className={iconClass} />
            Sign out
        </button>
    );
}
