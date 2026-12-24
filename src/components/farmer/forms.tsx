"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, inputClass } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { addDays, istDate } from "@/lib/delivery-date";
import { LISTING_RULES } from "@/lib/listing-rules";
import { formatPaise, unitPricePaise } from "@/lib/pricing";
import { archiveListingAction, createFarmAction, createListingAction, updateListingAction } from "@/server/actions/farmer";
import { cn } from "@/lib/utils";

const rupeesToPaise = (value: string) => Math.round(Number(value) * 100);
/** Today in India, where the farms are, whatever the phone's clock is set to. */
const today = () => istDate(new Date());

const UNIT_WORDS: Record<string, string> = { kg: "kg", g: "gram", bunch: "bunch", case: "case", dozen: "dozen", box: "box", piece: "piece", bag: "bag" };

export function FarmSetupForm() {
    const [pending, startTransition] = useTransition();
    const [form, setForm] = useState({ name: "", district: "Nizamabad", state: "Telangana", certifiedOrganic: false });

    return (
        <form
            className="max-w-xl space-y-4 rounded-2xl border bg-card p-5 sm:p-6"
            onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                    const result = await createFarmAction(form);
                    if (!result.ok) toast.error(result.error);
                    else toast.success("Farm saved. Now list your first harvest.");
                });
            }}
        >
            <div>
                <h2 className="text-lg font-semibold">Set up your farm</h2>
                <p className="mt-1 text-sm text-muted-foreground">Buyers see the farm&apos;s name and district on everything you list. Your phone number and address stay private.</p>
            </div>
            <Field label="Farm name">
                <input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} maxLength={80} placeholder="Ankapur Rythu Farms" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="District">
                    <input className={inputClass} value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} required minLength={2} maxLength={80} />
                </Field>
                <Field label="State">
                    <input className={inputClass} value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} required minLength={2} maxLength={80} />
                </Field>
            </div>
            <label className="flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" className="h-5 w-5 accent-primary" checked={form.certifiedOrganic} onChange={(e) => setForm({ ...form, certifiedOrganic: e.target.checked })} />
                <span>
                    My farm holds an organic certificate
                    <span className="block text-xs text-muted-foreground">Leave this off if you grow without chemicals but have no certificate.</span>
                </span>
            </label>
            <Button type="submit" disabled={pending} className="w-full sm:w-auto">
                {pending ? "Saving…" : "Save farm"}
            </Button>
        </form>
    );
}

interface NewListingFormProps {
    farms: { id: string; name: string }[];
    products: { id: string; name: string; unit: string }[];
}

export function NewListingForm(props: NewListingFormProps) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <Button onClick={() => setOpen(true)} className="w-full sm:w-auto">
                <Plus className="h-4 w-4" /> List a harvest
            </Button>
            <Sheet open={open} onClose={() => setOpen(false)} title="List a harvest" description="Buyers can order it as soon as you publish.">
                <ListingFields {...props} onDone={() => setOpen(false)} />
            </Sheet>
        </>
    );
}

function ListingFields({ farms, products, onDone }: NewListingFormProps & { onDone: () => void }) {
    const [pending, startTransition] = useTransition();
    const [agreed, setAgreed] = useState(false);
    const [form, setForm] = useState({
        farmId: farms[0]?.id ?? "",
        productId: "",
        title: "",
        description: "",
        quantity: "",
        price: "",
        minRestaurant: "1",
        minHousehold: "1",
        packSizeKg: "25",
        availableFrom: today(),
    });
    const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: e.target.value });
    const product = products.find((p) => p.id === form.productId);
    const unit = UNIT_WORDS[product?.unit ?? "kg"] ?? "unit";
    const price = rupeesToPaise(form.price);

    return (
        <form
            className="grid grid-cols-2 gap-4"
            onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                    const result = await createListingAction(
                        form.farmId,
                        {
                            productId: form.productId,
                            title: form.title,
                            description: form.description.trim() || undefined,
                            quantityAvailable: Number(form.quantity),
                            basePricePaise: price,
                            minOrderRestaurant: Number(form.minRestaurant),
                            minOrderHousehold: Number(form.minHousehold),
                            packSizeKg: unit === "bag" ? Number(form.packSizeKg) : undefined,
                            availableFrom: form.availableFrom,
                        },
                        agreed
                    );
                    if (!result.ok) return void toast.error(result.error);
                    toast.success("Published. Buyers can order it now.");
                    onDone();
                });
            }}
        >
            {farms.length > 1 && (
                <Field label="Farm" className="col-span-2">
                    <select className={inputClass} value={form.farmId} onChange={set("farmId")}>
                        {farms.map((f) => (
                            <option key={f.id} value={f.id}>
                                {f.name}
                            </option>
                        ))}
                    </select>
                </Field>
            )}
            <Field label="What is it?" className="col-span-2">
                <select
                    className={inputClass}
                    value={form.productId}
                    required
                    onChange={(e) => {
                        const next = products.find((p) => p.id === e.target.value);
                        // Fill the title with the produce's own name until the farmer writes a better one.
                        const untouched = form.title === "" || products.some((p) => p.name === form.title);
                        setForm({ ...form, productId: e.target.value, title: untouched && next && !next.name.startsWith("Other") ? next.name : untouched ? "" : form.title });
                    }}
                >
                    <option value="" disabled>
                        Choose the produce
                    </option>
                    {products.map((p) => (
                        <option key={p.id} value={p.id}>
                            {p.name}, by the {UNIT_WORDS[p.unit] ?? p.unit}
                        </option>
                    ))}
                </select>
            </Field>
            <Field label="Title buyers see" className="col-span-2">
                <input className={inputClass} value={form.title} onChange={set("title")} required minLength={3} maxLength={80} placeholder="Armoor turmeric fingers" />
            </Field>
            <Field label={`How much? (${unit})`}>
                <input className={inputClass} type="number" inputMode="numeric" min={1} max={100000} value={form.quantity} onChange={set("quantity")} required />
            </Field>
            <Field label={`Your price per ${unit} (₹)`}>
                <input className={inputClass} type="number" inputMode="decimal" min={0.01} max={100000} step={0.01} value={form.price} onChange={set("price")} required />
            </Field>
            {price > 0 && (
                <p className="col-span-2 -mt-2 text-xs text-muted-foreground">
                    You get {formatPaise(price)} per {unit}. Buyers pay {formatPaise(unitPricePaise(price, "household"))}, which adds FarmConnect&apos;s 15%.
                </p>
            )}
            {unit === "bag" && (
                <Field label="Kilograms in one bag" className="col-span-2">
                    <input className={inputClass} type="number" inputMode="numeric" min={1} max={100} value={form.packSizeKg} onChange={set("packSizeKg")} required />
                </Field>
            )}
            <Field label="Ready from" className="col-span-2">
                <input className={inputClass} type="date" min={today()} max={addDays(today(), 60)} value={form.availableFrom} onChange={set("availableFrom")} required />
            </Field>
            <Field label="Smallest restaurant order">
                <input className={inputClass} type="number" inputMode="numeric" min={1} value={form.minRestaurant} onChange={set("minRestaurant")} required />
            </Field>
            <Field label="Smallest home order">
                <input className={inputClass} type="number" inputMode="numeric" min={1} value={form.minHousehold} onChange={set("minHousehold")} required />
            </Field>
            <Field label="A few words about it (optional)" className="col-span-2">
                <textarea className={cn(inputClass, "h-auto py-3")} rows={3} maxLength={1000} value={form.description} onChange={set("description")} placeholder="Variety, how it was grown, how long it keeps" />
            </Field>

            <div className="col-span-2 space-y-3 rounded-2xl bg-muted/60 p-4 text-sm">
                <details>
                    <summary className="font-medium">Rules for listings</summary>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
                        {LISTING_RULES.map((rule) => (
                            <li key={rule}>{rule}</li>
                        ))}
                    </ul>
                </details>
                <label className="flex items-start gap-3">
                    <input type="checkbox" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-primary" />
                    <span>
                        This listing follows the rules, and I agree to the{" "}
                        <Link href="/terms" target="_blank" className="font-medium text-primary underline underline-offset-4">
                            terms
                        </Link>
                        .
                    </span>
                </label>
            </div>
            <Button type="submit" disabled={pending} className="col-span-2 h-12 text-base">
                {pending ? "Publishing…" : "Publish"}
            </Button>
        </form>
    );
}

interface ListingActionsProps {
    listing: { id: string; title: string; quantityAvailable: number; basePricePaise: number; status: string };
    unit: string;
}

/** Change the stock or price of a listing, or take it off sale. */
export function ListingActions({ listing, unit }: ListingActionsProps) {
    const [editing, setEditing] = useState(false);
    const [pending, startTransition] = useTransition();
    const [quantity, setQuantity] = useState(String(listing.quantityAvailable));
    const [price, setPrice] = useState(String(listing.basePricePaise / 100));

    return (
        <div className="flex gap-1">
            <Button
                variant="ghost"
                size="icon"
                aria-label={`Edit ${listing.title}`}
                onClick={() => {
                    setQuantity(String(listing.quantityAvailable));
                    setPrice(String(listing.basePricePaise / 100));
                    setEditing(true);
                }}
            >
                <Pencil className="h-4 w-4" />
            </Button>
            <ConfirmButton
                variant="ghost"
                size="icon"
                aria-label={`Take ${listing.title} off sale`}
                question={`Take ${listing.title} off sale?`}
                detail="Buyers stop seeing it straight away. Orders already placed still go ahead."
                confirmLabel="Take off sale"
                keepLabel="Keep selling"
                pending={pending}
                onConfirm={() =>
                    startTransition(async () => {
                        const result = await archiveListingAction(listing.id);
                        if (result.ok) toast.success("Taken off sale.");
                        else toast.error(result.error);
                    })
                }
            >
                {!pending && <Trash2 className="h-4 w-4" />}
            </ConfirmButton>
            <Sheet open={editing} onClose={() => setEditing(false)} title={listing.title} description="Buyers see the change straight away.">
                <form
                    className="grid grid-cols-2 gap-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        startTransition(async () => {
                            const result = await updateListingAction(listing.id, { quantityAvailable: Number(quantity), basePricePaise: rupeesToPaise(price) });
                            if (!result.ok) return void toast.error(result.error);
                            toast.success("Saved.");
                            setEditing(false);
                        });
                    }}
                >
                    <Field label={`In stock (${unit})`}>
                        <input className={inputClass} type="number" inputMode="numeric" min={0} max={100000} value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
                    </Field>
                    <Field label={`Your price per ${unit} (₹)`}>
                        <input className={inputClass} type="number" inputMode="decimal" min={0.01} max={100000} step={0.01} value={price} onChange={(e) => setPrice(e.target.value)} required />
                    </Field>
                    <Button type="submit" disabled={pending} className="col-span-2">
                        {pending ? "Saving…" : "Save"}
                    </Button>
                </form>
            </Sheet>
        </div>
    );
}
