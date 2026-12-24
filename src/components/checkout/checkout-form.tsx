"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ProduceImage } from "@/components/produce-image";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/field";
import { useCart } from "@/contexts/cart-context";
import { describeDeliveryDate, istDate } from "@/lib/delivery-date";
import { normalizeIndianMobile } from "@/lib/phone";
import { deliveryFeeFor, formatPaise, SMALL_CART, smallCartFeeFor, type BuyerType } from "@/lib/pricing";
import { placeOrderAction, refreshCartAction } from "@/server/actions/orders";
import { AddressForm } from "./address-form";
import type { CheckoutAddress, CheckoutSlot, ServedArea } from "./types";
import { cn } from "@/lib/utils";

interface CheckoutFormProps {
    buyerType: BuyerType;
    addresses: CheckoutAddress[];
    slotsByZone: Record<string, CheckoutSlot[]>;
    areas: ServedArea[];
    shopHref: string;
    ordersHref: string;
    /** The number saved from an earlier order, shown ready to use. */
    savedPhone?: string;
    /** The day a restaurant's order arrives, YYYY-MM-DD. Households pick a slot instead. */
    routeDate?: string;
    /** A shared sample account: nothing personal is asked for, and nothing is delivered. */
    sample?: boolean;
    /** Whether a delivery partner is there to take orders in this buyer's area. */
    open?: boolean;
}

const timeFormat = new Intl.DateTimeFormat("en-IN", { hour: "numeric", timeZone: "Asia/Kolkata" });
const dayFormat = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

const cardClass = "rounded-2xl border bg-card p-4 sm:p-5";

export function CheckoutForm({ buyerType, addresses, slotsByZone, areas, shopHref, ordersHref, savedPhone = "", routeDate, sample = false, open = true }: CheckoutFormProps) {
    const router = useRouter();
    const cart = useCart();
    const { updateQuantity, removeFromCart, clearCart, refreshCart } = cart;
    // Once an order is in, the basket empties. The page keeps showing what was ordered until the next one opens.
    const [placed, setPlaced] = useState<Pick<typeof cart, "items" | "subtotalPaise"> | null>(null);
    const { items, subtotalPaise } = placed ?? cart;
    const household = buyerType === "household";

    const [addressId, setAddressId] = useState(() => addresses.find((a) => a.zone)?.id ?? "");
    const [slotId, setSlotId] = useState("");
    const [notes, setNotes] = useState("");
    const [phone, setPhone] = useState(savedPhone);
    const [phoneTouched, setPhoneTouched] = useState(false);
    const [addingAddress, setAddingAddress] = useState(false);
    const [changes, setChanges] = useState<string[]>([]);
    const [pending, startTransition] = useTransition();

    // A basket can be days old. Bring its prices and stock up to date before showing a total.
    const checkBasket = async () => {
        if (items.length === 0) return;
        const result = await refreshCartAction(items.map((item) => item.listingId));
        if (result.ok) setChanges(refreshCart(result.data));
    };
    const checked = useRef(false);
    useEffect(() => {
        if (checked.current || items.length === 0) return;
        checked.current = true;
        void checkBasket();
    });

    const address = addresses.find((a) => a.id === addressId);
    const slots = household && address?.zone ? (slotsByZone[address.zone.id] ?? []) : [];
    const slot = slots.find((s) => s.id === slotId);
    const phoneOk = sample || normalizeIndianMobile(phone) !== null;
    const deliveryFeePaise = deliveryFeeFor(subtotalPaise, buyerType, address?.zone);
    const freeAbove = household ? address?.zone?.freeDeliveryAbovePaise : null;
    const smallCartFeePaise = smallCartFeeFor(subtotalPaise, buyerType);
    const totalPaise = subtotalPaise + deliveryFeePaise + smallCartFeePaise;

    // The day everything has to be harvested by.
    const deliveryDate = household ? (slot ? istDate(new Date(slot.startsAt)) : null) : (routeDate ?? null);
    const tooEarly = deliveryDate ? items.filter((item) => item.availableFrom && item.availableFrom > deliveryDate) : [];
    const showAddressForm = !sample && (addingAddress || addresses.length === 0);

    if (items.length === 0) {
        return (
            <div className="rounded-2xl border bg-card px-6 py-14 text-center">
                <p className="text-4xl" aria-hidden>
                    🧺
                </p>
                <p className="mt-4 text-lg font-semibold">Your basket is empty</p>
                {changes.length > 0 && <Changes changes={changes} />}
                <Button asChild className="mt-5">
                    <Link href={shopHref}>See what&apos;s fresh</Link>
                </Button>
            </div>
        );
    }

    const missing = !open
        ? "Orders aren't open in your area yet."
        : !address?.zone
          ? "Choose a delivery address to continue."
          : household && !slot
            ? "Pick a delivery time to continue."
            : !phoneOk
              ? "Add your mobile number to continue."
              : tooEarly.length > 0
                ? `${tooEarly[0].title} isn't harvested by then.`
                : null;

    function placeOrder() {
        startTransition(async () => {
            const result = await placeOrderAction({
                items: items.map((item) => ({ listingId: item.listingId, quantity: item.quantity })),
                deliveryAddressId: addressId,
                deliverySlotId: household ? slotId : undefined,
                notes: notes.trim() || undefined,
                phone,
                expectedTotalPaise: totalPaise,
            });
            if (!result.ok) {
                toast.error(result.error);
                // The reason is usually that something moved: a price, the stock or the slot. Show it as it is now.
                await checkBasket();
                router.refresh();
                return;
            }
            setPlaced({ items, subtotalPaise });
            clearCart();
            // Straight to the new order's tracking page, where the delivery code is.
            router.replace(`${ordersHref}/${result.data.orderId}?new=1`);
        });
    }

    const byDay = new Map<string, CheckoutSlot[]>();
    for (const s of slots) {
        const day = istDate(new Date(s.startsAt));
        byDay.set(day, [...(byDay.get(day) ?? []), s]);
    }

    return (
        <div className="grid grid-cols-1 items-start gap-5 pb-24 lg:grid-cols-[minmax(0,1fr)_340px] lg:pb-0">
            <div className="min-w-0 space-y-5">
                {changes.length > 0 && <Changes changes={changes} />}

                <section aria-labelledby="basket" className="rounded-2xl border bg-card">
                    <h2 id="basket" className="border-b px-4 py-3.5 font-semibold sm:px-5">
                        Basket
                    </h2>
                    <ul className="divide-y">
                        {items.map((item) => {
                            const early = tooEarly.includes(item);
                            return (
                                <li key={item.listingId} className="flex gap-3 p-4 sm:px-5">
                                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-muted">
                                        <ProduceImage decorative src={item.imageUrl} name={item.title} sizes="64px" emojiClass="text-3xl" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-start justify-between gap-3">
                                            <p className="font-medium leading-snug">{item.title}</p>
                                            <p className="shrink-0 font-semibold tabular-nums">{formatPaise(item.pricePaise * item.quantity)}</p>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            {formatPaise(item.pricePaise)} per {item.unit}
                                            {item.minOrder > 1 && `, smallest order ${item.minOrder}`}
                                        </p>
                                        {early && <p className="mt-1 text-xs font-medium text-amber-800">Harvested from {describeDeliveryDate(item.availableFrom!)}. Pick a later time or remove it.</p>}
                                        <div className="mt-2 flex items-center gap-1">
                                            <button type="button" aria-label={`Less ${item.title}`} disabled={item.quantity <= item.minOrder} onClick={() => updateQuantity(item.listingId, item.quantity - 1)} className={stepClass}>
                                                <Minus className="h-4 w-4" />
                                            </button>
                                            <span className="w-10 text-center font-semibold tabular-nums" aria-live="polite">
                                                {item.quantity}
                                            </span>
                                            <button type="button" aria-label={`More ${item.title}`} disabled={item.quantity >= item.quantityAvailable} onClick={() => updateQuantity(item.listingId, item.quantity + 1)} className={stepClass}>
                                                <Plus className="h-4 w-4" />
                                            </button>
                                            <button type="button" aria-label={`Remove ${item.title}`} onClick={() => removeFromCart(item.listingId)} className="ml-auto flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:bg-muted">
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </div>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                </section>

                <section aria-labelledby="where" className={`${cardClass} space-y-3`}>
                    <h2 id="where" className="font-semibold">
                        {household ? "Deliver to" : "Deliver to your kitchen"}
                    </h2>
                    {addresses.length > 0 && (
                        <fieldset className="space-y-2">
                            <legend className="sr-only">Delivery address</legend>
                            {addresses.map((a) => (
                                <label key={a.id} className={`flex min-h-14 items-start gap-3 rounded-xl border p-3.5 ${a.zone ? "cursor-pointer" : "bg-muted/50"} ${addressId === a.id ? "border-primary bg-primary/5" : ""}`}>
                                    <input
                                        type="radio"
                                        name="address"
                                        className="mt-0.5 h-5 w-5 accent-primary"
                                        checked={addressId === a.id}
                                        disabled={!a.zone}
                                        onChange={() => {
                                            setAddressId(a.id);
                                            setSlotId("");
                                        }}
                                    />
                                    <span className="text-sm">
                                        <span className="font-medium">{a.label}</span>
                                        <span className="block text-muted-foreground">{a.summary}</span>
                                        {!a.zone && <span className="block text-xs font-medium text-amber-800">We don&apos;t deliver here yet</span>}
                                    </span>
                                </label>
                            ))}
                        </fieldset>
                    )}
                    {showAddressForm ? (
                        <AddressForm
                            defaultLabel={household ? "Home" : "Kitchen"}
                            areas={areas}
                            onCancel={addresses.length > 0 ? () => setAddingAddress(false) : undefined}
                            onSaved={(id, deliverable) => {
                                setAddingAddress(false);
                                if (deliverable) {
                                    setAddressId(id);
                                    setSlotId("");
                                }
                                router.refresh();
                            }}
                        />
                    ) : (
                        !sample && (
                            <Button variant="outline" size="sm" onClick={() => setAddingAddress(true)}>
                                <Plus className="h-4 w-4" /> Add an address
                            </Button>
                        )
                    )}
                </section>

                {household && address?.zone && (
                    <section aria-labelledby="slot" className={`${cardClass} space-y-4`}>
                        <div>
                            <h2 id="slot" className="font-semibold">
                                Delivery time
                            </h2>
                            <p className="text-sm text-muted-foreground">Orders for each day close at 10 pm the evening before.</p>
                        </div>
                        {slots.length === 0 ? (
                            <p className="text-sm text-muted-foreground">Every delivery time in {address.zone.name} is taken. New ones open each day, so please look again tomorrow.</p>
                        ) : (
                            [...byDay].map(([day, daySlots]) => (
                                <fieldset key={day}>
                                    <legend className="mb-2 text-sm font-medium">{dayTitle(day, daySlots[0].startsAt)}</legend>
                                    <div className="grid grid-cols-2 gap-2">
                                        {daySlots.map((s) => (
                                            <label key={s.id} className={`flex min-h-12 cursor-pointer items-center justify-center rounded-xl border px-2 py-2 text-center text-sm font-medium focus-within:ring-2 focus-within:ring-ring ${slotId === s.id ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
                                                <input type="radio" name="slot" className="sr-only" checked={slotId === s.id} onChange={() => setSlotId(s.id)} />
                                                <span>
                                                    {timeFormat.format(new Date(s.startsAt))} to {timeFormat.format(new Date(s.endsAt))}
                                                    {s.spotsLeft <= 3 && <span className="block text-xs font-normal">{s.spotsLeft} left</span>}
                                                </span>
                                            </label>
                                        ))}
                                    </div>
                                </fieldset>
                            ))
                        )}
                    </section>
                )}

                {!sample && (
                    <section aria-label="Contact" className={`${cardClass} space-y-4`}>
                        <Field label="Mobile number" hint="Only the delivery partner sees it, to call you about this order." error={phoneTouched && phone !== "" && !phoneOk ? "Enter a 10-digit mobile number, like 98480 12345." : null}>
                            <span className="flex h-12 items-center rounded-xl border border-input bg-card focus-within:ring-2 focus-within:ring-ring">
                                <span className="pl-4 text-muted-foreground">+91</span>
                                <input
                                    className="h-full w-full rounded-xl bg-transparent px-2 text-base focus-visible:outline-none"
                                    type="tel"
                                    inputMode="tel"
                                    autoComplete="tel-national"
                                    placeholder="98480 12345"
                                    value={phone}
                                    onChange={(e) => setPhone(e.target.value)}
                                    onBlur={() => setPhoneTouched(true)}
                                    aria-invalid={phoneTouched && phone !== "" && !phoneOk}
                                    required
                                />
                            </span>
                        </Field>
                        <Field label="Note for the delivery partner (optional)">
                            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} rows={2} className={cn(inputClass, "h-auto py-3")} placeholder={household ? "Gate, floor or landmark" : "Back entrance or receiving hours"} />
                        </Field>
                    </section>
                )}
            </div>

            <aside aria-labelledby="summary" className={`${cardClass} space-y-3 lg:sticky lg:top-20`}>
                <h2 id="summary" className="font-semibold">
                    Total
                </h2>
                <dl className="space-y-2 text-sm">
                    <Row label="Produce" value={formatPaise(subtotalPaise)} />
                    <Row label="Delivery" value={!household ? "Included" : !address?.zone ? "Depends on address" : deliveryFeePaise === 0 ? "Free" : formatPaise(deliveryFeePaise)} />
                    {smallCartFeePaise > 0 && <Row label="Small basket fee" value={formatPaise(smallCartFeePaise)} />}
                    <div className="flex justify-between border-t pt-3 text-lg font-bold">
                        <dt>To pay on delivery</dt>
                        <dd className="tabular-nums">{formatPaise(totalPaise)}</dd>
                    </div>
                </dl>
                {smallCartFeePaise > 0 && <p className="text-xs text-muted-foreground">Add {formatPaise(SMALL_CART.belowPaise - subtotalPaise)} of produce and the small basket fee goes away.</p>}
                {freeAbove != null && deliveryFeePaise > 0 && <p className="text-xs text-muted-foreground">Delivery is free from {formatPaise(freeAbove)}.</p>}
                <p className="text-xs leading-relaxed text-muted-foreground">
                    {sample
                        ? "This is a sample account, so nothing is charged or delivered."
                        : "You pay the delivery partner by cash or UPI when it arrives. Nothing is paid in the app, and you can cancel free of charge until it's confirmed."}
                </p>

                {/* On phones the button stays in reach above the tab bar while the page scrolls. */}
                <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t bg-card/95 px-4 py-3 backdrop-blur-xl md:bottom-0 lg:static lg:border-0 lg:bg-transparent lg:p-0 lg:pt-1">
                    <Button className="h-12 w-full text-base" disabled={missing !== null || pending || placed !== null} onClick={placeOrder}>
                        {pending || placed ? "Placing your order…" : `Place order · ${formatPaise(totalPaise)}`}
                    </Button>
                    {missing && !placed && (
                        <p role="status" className="mt-1.5 text-center text-xs text-muted-foreground">
                            {missing}
                        </p>
                    )}
                </div>
            </aside>
        </div>
    );
}

const stepClass = "flex h-11 w-11 items-center justify-center rounded-full border bg-card hover:bg-muted disabled:opacity-40";

function dayTitle(day: string, startsAt: string) {
    const word = describeDeliveryDate(day);
    const date = dayFormat.format(new Date(startsAt));
    return word === "today" || word === "tomorrow" ? `${word[0].toUpperCase()}${word.slice(1)}, ${date}` : date;
}

function Row({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="tabular-nums">{value}</dd>
        </div>
    );
}

function Changes({ changes }: { changes: string[] }) {
    return (
        <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-left text-sm text-amber-900">
            <p className="font-medium">Your basket was updated</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {changes.map((change) => (
                    <li key={change}>{change}</li>
                ))}
            </ul>
        </div>
    );
}
