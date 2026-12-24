"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/field";
import { addAddressAction } from "@/server/actions/orders";
import type { ServedArea } from "./types";

/** A new delivery address. The PIN code comes first, so nobody types a whole address to learn we don't deliver there. */
export function AddressForm({ defaultLabel, areas, onSaved, onCancel }: { defaultLabel: string; areas: ServedArea[]; onSaved: (addressId: string, deliverable: boolean) => void; onCancel?: () => void }) {
    const [pending, startTransition] = useTransition();
    const [form, setForm] = useState({ label: defaultLabel, line1: "", line2: "", city: "", state: "Telangana", pincode: "" });
    const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value });

    const area = areas.find((a) => a.pincodes.includes(form.pincode));
    const complete = form.pincode.length === 6;
    const outside = complete && !area;

    return (
        <form
            className="grid gap-4 rounded-2xl border bg-muted/40 p-4 sm:grid-cols-2"
            onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                    const result = await addAddressAction({ ...form, line2: form.line2 || undefined });
                    if (!result.ok) return void toast.error(result.error);
                    onSaved(result.data.addressId, result.data.deliverable);
                });
            }}
        >
            <Field
                label="PIN code"
                error={outside ? "We don't deliver to this PIN code yet." : null}
                hint={area ? `We deliver to ${area.city}.` : `We deliver to ${areas.map((a) => `${a.city} (${a.pincodes.join(", ")})`).join(" and ")}.`}
            >
                <input
                    className={inputClass}
                    value={form.pincode}
                    onChange={(e) => {
                        const pincode = e.target.value.replace(/\D/g, "").slice(0, 6);
                        const match = areas.find((a) => a.pincodes.includes(pincode));
                        setForm({ ...form, pincode, city: match && !form.city ? match.city : form.city });
                    }}
                    required
                    inputMode="numeric"
                    autoComplete="postal-code"
                    pattern="\d{6}"
                    aria-invalid={outside}
                    placeholder={areas[0]?.pincodes[0]}
                />
            </Field>
            <Field label="Name this address">
                <input className={inputClass} value={form.label} onChange={set("label")} required maxLength={40} />
            </Field>
            <Field label="House and street" className="sm:col-span-2">
                <input className={inputClass} value={form.line1} onChange={set("line1")} required minLength={3} maxLength={200} autoComplete="address-line1" placeholder="12-3-45, Khaleelwadi" />
            </Field>
            <Field label="Landmark (optional)" className="sm:col-span-2">
                <input className={inputClass} value={form.line2} onChange={set("line2")} maxLength={200} autoComplete="address-line2" />
            </Field>
            <Field label="Town or city">
                <input className={inputClass} value={form.city} onChange={set("city")} required minLength={2} maxLength={80} autoComplete="address-level2" />
            </Field>
            <Field label="State">
                <input className={inputClass} value={form.state} onChange={set("state")} required minLength={2} maxLength={80} autoComplete="address-level1" />
            </Field>
            <div className="flex gap-2 sm:col-span-2">
                <Button type="submit" disabled={pending || outside} className="flex-1 sm:flex-none">
                    {pending ? "Saving…" : "Save address"}
                </Button>
                {onCancel && (
                    <Button type="button" variant="ghost" onClick={onCancel}>
                        Cancel
                    </Button>
                )}
            </div>
        </form>
    );
}
