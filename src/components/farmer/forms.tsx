"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { archiveListingAction, createFarmAction, createListingAction, updateListingAction } from "@/server/actions/farmer";

const inputClass =
    "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const rupeesToPaise = (value: string) => Math.round(Number(value) * 100);
const today = () => new Date().toISOString().slice(0, 10);

export function FarmSetupForm() {
    const [pending, startTransition] = useTransition();
    const [form, setForm] = useState({ name: "", district: "", state: "", certifiedOrganic: false });

    return (
        <form
            className="rounded-xl border bg-card p-6 space-y-4 max-w-xl"
            onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                    const result = await createFarmAction(form);
                    if (!result.ok) toast.error(result.error);
                    else toast.success("Farm saved. Add your first listing.");
                });
            }}
        >
            <div>
                <h3 className="font-semibold text-lg">Set up your farm</h3>
                <p className="text-sm text-muted-foreground">Buyers see the farm name and district on every listing.</p>
            </div>
            <input className={inputClass} placeholder="Farm name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required aria-label="Farm name" />
            <div className="grid gap-3 sm:grid-cols-2">
                <input className={inputClass} placeholder="District" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} required aria-label="District" />
                <input className={inputClass} placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} required aria-label="State" />
            </div>
            <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.certifiedOrganic} onChange={(e) => setForm({ ...form, certifiedOrganic: e.target.checked })} />
                Certified organic
            </label>
            <Button type="submit" disabled={pending}>
                {pending ? "Saving…" : "Save farm"}
            </Button>
        </form>
    );
}

interface NewListingFormProps {
    farms: { id: string; name: string }[];
    products: { id: string; name: string; unit: string }[];
}

export function NewListingForm({ farms, products }: NewListingFormProps) {
    const [open, setOpen] = useState(false);
    const [pending, startTransition] = useTransition();
    const empty = {
        farmId: farms[0]?.id ?? "",
        productId: products[0]?.id ?? "",
        title: "",
        quantity: "",
        price: "",
        minRestaurant: "1",
        minHousehold: "1",
        packSizeKg: "25",
        availableFrom: today(),
    };
    const [form, setForm] = useState(empty);
    const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [key]: e.target.value });
    const unit = products.find((p) => p.id === form.productId)?.unit ?? "unit";

    if (!open) {
        return (
            <Button className="gap-2 w-full sm:w-auto" onClick={() => setOpen(true)}>
                <Plus className="h-4 w-4" /> Add listing
            </Button>
        );
    }

    return (
        <form
            className="rounded-xl border bg-card p-4 grid gap-3 sm:grid-cols-2 w-full"
            onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                    const result = await createListingAction(form.farmId, {
                        productId: form.productId,
                        title: form.title,
                        quantityAvailable: Number(form.quantity),
                        basePricePaise: rupeesToPaise(form.price),
                        minOrderRestaurant: Number(form.minRestaurant),
                        minOrderHousehold: Number(form.minHousehold),
                        packSizeKg: unit === "bag" ? Number(form.packSizeKg) : undefined,
                        availableFrom: form.availableFrom,
                    });
                    if (!result.ok) return void toast.error(result.error);
                    toast.success("Listing is live in the marketplace.");
                    setForm(empty);
                    setOpen(false);
                });
            }}
        >
            <h3 className="font-semibold sm:col-span-2">New listing</h3>
            {farms.length > 1 && (
                <select className={inputClass} value={form.farmId} onChange={set("farmId")} aria-label="Farm">
                    {farms.map((f) => (
                        <option key={f.id} value={f.id}>
                            {f.name}
                        </option>
                    ))}
                </select>
            )}
            <select className={inputClass} value={form.productId} onChange={set("productId")} aria-label="Product">
                {products.map((p) => (
                    <option key={p.id} value={p.id}>
                        {p.name} (per {p.unit})
                    </option>
                ))}
            </select>
            <input className={`${inputClass} sm:col-span-2`} placeholder="Title buyers see, e.g. Nashik red onions" value={form.title} onChange={set("title")} required minLength={3} aria-label="Title" />
            <label className="text-sm space-y-1">
                <span>Quantity ({unit})</span>
                <input className={inputClass} type="number" min={1} value={form.quantity} onChange={set("quantity")} required />
            </label>
            <label className="text-sm space-y-1">
                <span>Your price per {unit} (₹)</span>
                <input className={inputClass} type="number" min={0.01} step={0.01} value={form.price} onChange={set("price")} required />
            </label>
            {unit === "bag" && (
                <label className="text-sm space-y-1">
                    <span>Kilograms in one bag</span>
                    <input className={inputClass} type="number" min={1} max={100} value={form.packSizeKg} onChange={set("packSizeKg")} required />
                </label>
            )}
            <label className="text-sm space-y-1">
                <span>Minimum for restaurants</span>
                <input className={inputClass} type="number" min={1} value={form.minRestaurant} onChange={set("minRestaurant")} required />
            </label>
            <label className="text-sm space-y-1">
                <span>Minimum for home delivery</span>
                <input className={inputClass} type="number" min={1} value={form.minHousehold} onChange={set("minHousehold")} required />
            </label>
            <label className="text-sm space-y-1">
                <span>Available from</span>
                <input className={inputClass} type="date" value={form.availableFrom} onChange={set("availableFrom")} required />
            </label>
            <div className="flex gap-2 items-end">
                <Button type="submit" disabled={pending}>
                    {pending ? "Saving…" : "Publish"}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                    Cancel
                </Button>
            </div>
        </form>
    );
}

interface ListingActionsProps {
    listing: { id: string; title: string; quantityAvailable: number; basePricePaise: number; status: string };
}

export function ListingActions({ listing }: ListingActionsProps) {
    const [editing, setEditing] = useState(false);
    const [pending, startTransition] = useTransition();
    const [quantity, setQuantity] = useState(String(listing.quantityAvailable));
    const [price, setPrice] = useState((listing.basePricePaise / 100).toFixed(2));

    if (listing.status === "expired") return <span className="text-xs text-muted-foreground">Archived</span>;

    if (!editing) {
        return (
            <div className="flex justify-end gap-1">
                <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
                    Edit
                </Button>
                <Button
                    variant="ghost"
                    size="sm"
                    disabled={pending}
                    onClick={() => {
                        if (!confirm(`Archive ${listing.title}? Buyers will stop seeing it.`)) return;
                        startTransition(async () => {
                            const result = await archiveListingAction(listing.id);
                            if (!result.ok) toast.error(result.error);
                        });
                    }}
                >
                    Archive
                </Button>
            </div>
        );
    }

    return (
        <form
            className="flex flex-wrap justify-end items-center gap-2"
            onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                    const result = await updateListingAction(listing.id, {
                        quantityAvailable: Number(quantity),
                        basePricePaise: rupeesToPaise(price),
                    });
                    if (!result.ok) return void toast.error(result.error);
                    toast.success("Listing updated.");
                    setEditing(false);
                });
            }}
        >
            <input className={`${inputClass} w-20 h-8`} type="number" min={0} value={quantity} onChange={(e) => setQuantity(e.target.value)} aria-label="Quantity" />
            <input className={`${inputClass} w-24 h-8`} type="number" min={0.01} step={0.01} value={price} onChange={(e) => setPrice(e.target.value)} aria-label="Price in rupees" />
            <Button size="sm" type="submit" disabled={pending}>
                Save
            </Button>
            <Button size="sm" type="button" variant="ghost" onClick={() => setEditing(false)}>
                Cancel
            </Button>
        </form>
    );
}
