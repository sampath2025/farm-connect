"use client";

import { PIN_LENGTH } from "@/lib/pin";

/** One box for a 4-digit PIN: number pad on phones, dots as you type, and only digits kept. */
export function PinInput({
    label,
    value,
    onChange,
    autoComplete,
    id,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    autoComplete: "current-password" | "new-password";
    id: string;
}) {
    return (
        <label htmlFor={id} className="block space-y-1.5 text-sm font-medium">
            <span className="block">{label}</span>
            <input
                id={id}
                type="password"
                inputMode="numeric"
                pattern="[0-9]{4}"
                maxLength={PIN_LENGTH}
                required
                autoComplete={autoComplete}
                value={value}
                onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, PIN_LENGTH))}
                title="4 digits"
                placeholder="••••"
                className="flex h-12 w-full rounded-xl border border-input bg-card px-3 text-center indent-[0.6em] text-2xl tracking-[0.6em] placeholder:text-muted-foreground/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />
        </label>
    );
}
