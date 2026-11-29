"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { addAddressAction } from "@/server/actions/orders";

const inputClass =
    "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function AddressForm({ defaultLabel, onSaved }: { defaultLabel: string; onSaved: (addressId: string) => void }) {
    const [pending, startTransition] = useTransition();
    const [form, setForm] = useState({ label: defaultLabel, line1: "", line2: "", city: "", state: "", pincode: "" });
    const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value });

    return (
        <form
            className="grid gap-3 sm:grid-cols-2 rounded-lg border p-4"
            onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                    const result = await addAddressAction({ ...form, line2: form.line2 || undefined });
                    if (!result.ok) return void toast.error(result.error);
                    if (!result.data.deliverable) toast.warning("Saved. We don't deliver to that PIN code yet.");
                    onSaved(result.data.addressId);
                });
            }}
        >
            <input className={inputClass} placeholder="Label (Home, Kitchen)" value={form.label} onChange={set("label")} required aria-label="Label" />
            <input className={inputClass} placeholder="PIN code" value={form.pincode} onChange={set("pincode")} required inputMode="numeric" pattern="\d{6}" aria-label="PIN code" />
            <input className={`${inputClass} sm:col-span-2`} placeholder="Address line 1" value={form.line1} onChange={set("line1")} required aria-label="Address line 1" />
            <input className={`${inputClass} sm:col-span-2`} placeholder="Address line 2 (optional)" value={form.line2} onChange={set("line2")} aria-label="Address line 2" />
            <input className={inputClass} placeholder="City" value={form.city} onChange={set("city")} required aria-label="City" />
            <input className={inputClass} placeholder="State" value={form.state} onChange={set("state")} required aria-label="State" />
            <Button type="submit" disabled={pending} className="sm:col-span-2">
                {pending ? "Saving…" : "Save address"}
            </Button>
        </form>
    );
}
