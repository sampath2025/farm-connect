"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
    const router = useRouter();
    return (
        <button
            type="button"
            onClick={async () => {
                await authClient.signOut();
                router.push("/login");
                router.refresh();
            }}
            className="flex w-full items-center gap-3 px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10 rounded-md transition-colors"
        >
            <LogOut className="h-4 w-4" />
            Sign Out
        </button>
    );
}
