"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function SignOutButton({ compact = false }: { compact?: boolean }) {
    const router = useRouter();
    const signOut = async () => {
        await authClient.signOut();
        router.push("/login");
        router.refresh();
    };

    if (compact) {
        return (
            <button
                type="button"
                onClick={signOut}
                aria-label="Sign out"
                className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
                <LogOut className="h-4 w-4" />
            </button>
        );
    }
    return (
        <button
            type="button"
            onClick={signOut}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
        >
            <LogOut className="h-4 w-4" />
            Sign out
        </button>
    );
}
