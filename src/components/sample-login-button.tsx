"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { authClient, friendlyAuthError } from "@/lib/auth-client";
import { DEMO_ACCOUNTS, DEMO_PIN, type DemoAccount } from "@/lib/demo";
import { homeFor } from "@/lib/roles";

/** Opens a sample account in one tap. A full page load follows, so nothing from the last account stays on screen. */
export async function openSampleAccount(role: DemoAccount["role"]) {
    const account = DEMO_ACCOUNTS.find((a) => a.role === role)!;
    const { error } = await authClient.signIn.email({ email: account.email, password: DEMO_PIN });
    if (error) {
        toast.error(friendlyAuthError(error));
        return false;
    }
    window.location.assign(homeFor(role));
    return true;
}

export function SampleLoginButton({ role, children, ...button }: { role: DemoAccount["role"] } & Omit<ButtonProps, "onClick" | "role">) {
    const [pending, setPending] = useState(false);
    return (
        <Button
            {...button}
            type="button"
            disabled={pending}
            onClick={async () => {
                setPending(true);
                if (!(await openSampleAccount(role))) setPending(false);
            }}
        >
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            {children}
        </Button>
    );
}
