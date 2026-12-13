"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useCart } from "@/contexts/cart-context";
import { normalizeIndianMobile } from "@/lib/phone";
import { deliveryFeeFor, formatPaise, SMALL_CART, smallCartFeeFor, type BuyerType } from "@/lib/pricing";
import { placeOrderAction } from "@/server/actions/orders";
import { AddressForm } from "./address-form";
import type { CheckoutAddress, CheckoutSlot } from "./types";

interface CheckoutFormProps {
    buyerType: BuyerType;
    addresses: CheckoutAddress[];
    slotsByZone: Record<string, CheckoutSlot[]>;
    shopHref: string;
    ordersHref: string;
    /** Restaurants only: how much pay-later headroom is left and when it would be due. */
    credit?: { availablePaise: number; overdue: boolean; dueOn: string };
    /** The number saved from an earlier order, shown ready to use. */
    savedPhone?: string;
}

const slotFormat = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const dueFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const timeFormat = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

export function CheckoutForm({ buyerType, addresses, slotsByZone, shopHref, ordersHref, credit, savedPhone = "" }: CheckoutFormProps) {
    const router = useRouter();
    const { items, updateQuantity, removeFromCart, clearCart, subtotalPaise } = useCart();
    const household = buyerType === "household";
    const usable = (a: CheckoutAddress) => !household || a.zone !== null;

    const [addressId, setAddressId] = useState(() => addresses.find(usable)?.id ?? "");
    const [slotId, setSlotId] = useState("");
    const [notes, setNotes] = useState("");
    const [payLater, setPayLater] = useState(false);
    const [phone, setPhone] = useState(savedPhone);
    const phoneOk = normalizeIndianMobile(phone) !== null;
    const [addingAddress, setAddingAddress] = useState(addresses.length === 0);
    const [pending, startTransition] = useTransition();

    const address = addresses.find((a) => a.id === addressId);
    const slots = household && address?.zone ? (slotsByZone[address.zone.id] ?? []) : [];
    const deliveryFeePaise = deliveryFeeFor(subtotalPaise, buyerType, address?.zone);
    const freeAbove = household ? address?.zone?.freeDeliveryAbovePaise : null;
    const smallCartFeePaise = smallCartFeeFor(subtotalPaise, buyerType);
    const totalPaise = subtotalPaise + deliveryFeePaise + smallCartFeePaise;
    const creditFits = Boolean(credit && !credit.overdue && credit.availablePaise >= totalPaise);

    if (items.length === 0) {
        return (
            <div className="rounded-xl border bg-card p-10 text-center space-y-4">
                <p className="text-muted-foreground">Your cart is empty.</p>
                <Button asChild>
                    <Link href={shopHref}>Browse produce</Link>
                </Button>
            </div>
        );
    }

    const canPlace = Boolean(address && usable(address) && phoneOk && (!household || slotId) && (!payLater || creditFits));

    function placeOrder() {
        startTransition(async () => {
            const result = await placeOrderAction({
                items: items.map((item) => ({ listingId: item.listingId, quantity: item.quantity })),
                deliveryAddressId: addressId,
                deliverySlotId: household ? slotId : undefined,
                notes,
                paymentMethod: payLater ? "credit" : "cash_on_delivery",
                phone,
            });
            if (!result.ok) return void toast.error(result.error);
            clearCart();
            toast.success(payLater ? "Order placed on pay later." : "Order placed. You'll pay on delivery.");
            // Straight to the new order's tracking page, where the delivery code is.
            router.push(`${ordersHref}/${result.data.orderId}`);
        });
    }

    return (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
            <div className="min-w-0 space-y-6">
                <section className="rounded-xl border bg-card">
                    <h3 className="p-4 border-b font-semibold">Items</h3>
                    <ul className="divide-y">
                        {items.map((item) => (
                            <li key={item.listingId} className="p-4 flex flex-wrap items-center gap-x-4 gap-y-3 sm:flex-nowrap">
                                <div className="relative h-14 w-14 rounded-md overflow-hidden bg-muted flex-shrink-0">
                                    {item.imageUrl && <Image src={item.imageUrl} alt="" fill sizes="56px" className="object-cover" />}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="font-medium truncate">{item.title}</div>
                                    <div className="text-xs text-muted-foreground">
                                        {formatPaise(item.pricePaise)} per {item.unit}
                                        {item.minOrder > 1 && ` · min ${item.minOrder}`}
                                    </div>
                                </div>
                                {/* On phones the stepper, price and remove button sit on their own line under the name. */}
                                <div className="flex w-full items-center gap-4 pl-[4.5rem] sm:contents">
                                    <div className="flex items-center gap-1">
                                        <Button size="icon" variant="outline" className="h-8 w-8" aria-label="Less" disabled={item.quantity <= item.minOrder} onClick={() => updateQuantity(item.listingId, item.quantity - 1)}>
                                            <Minus className="h-3 w-3" />
                                        </Button>
                                        <span className="w-10 text-center text-sm tabular-nums">{item.quantity}</span>
                                        <Button size="icon" variant="outline" className="h-8 w-8" aria-label="More" disabled={item.quantity >= item.quantityAvailable} onClick={() => updateQuantity(item.listingId, item.quantity + 1)}>
                                            <Plus className="h-3 w-3" />
                                        </Button>
                                    </div>
                                    <div className="ml-auto w-24 text-right font-medium tabular-nums sm:ml-0">{formatPaise(item.pricePaise * item.quantity)}</div>
                                    <Button size="icon" variant="ghost" className="h-8 w-8" aria-label={`Remove ${item.title}`} onClick={() => removeFromCart(item.listingId)}>
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>

                <section className="rounded-xl border bg-card p-4 space-y-3">
                    <h3 className="font-semibold">{household ? "Deliver to" : "Deliver to your kitchen"}</h3>
                    {addresses.map((a) => (
                        <label key={a.id} className={`flex items-start gap-3 rounded-lg border p-3 ${usable(a) ? "cursor-pointer" : "opacity-60"}`}>
                            <input
                                type="radio"
                                name="address"
                                className="mt-1"
                                checked={addressId === a.id}
                                disabled={!usable(a)}
                                onChange={() => {
                                    setAddressId(a.id);
                                    setSlotId("");
                                }}
                            />
                            <span className="text-sm">
                                <span className="font-medium">{a.label}</span>
                                <span className="block text-muted-foreground">{a.summary}</span>
                                {household && !a.zone && <span className="block text-xs text-orange-600">We don&apos;t deliver here yet</span>}
                            </span>
                        </label>
                    ))}
                    {addingAddress ? (
                        <AddressForm
                            defaultLabel={household ? "Home" : "Kitchen"}
                            onSaved={(id) => {
                                setAddingAddress(false);
                                setAddressId(id);
                                setSlotId("");
                                router.refresh();
                            }}
                        />
                    ) : (
                        <Button variant="outline" size="sm" onClick={() => setAddingAddress(true)}>
                            Add an address
                        </Button>
                    )}
                    <label className="block space-y-1.5 border-t pt-3 text-sm">
                        <span className="font-medium">Mobile number</span>
                        <span className="flex items-center rounded-md border border-input bg-background focus-within:ring-2 focus-within:ring-ring">
                            <span className="pl-3 text-muted-foreground">+91</span>
                            <input
                                className="h-10 w-full bg-transparent px-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none"
                                type="tel"
                                inputMode="tel"
                                autoComplete="tel-national"
                                placeholder="98480 12345"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                aria-invalid={phone !== "" && !phoneOk}
                            />
                        </span>
                        <span className="block text-xs text-muted-foreground">
                            For the delivery partner. If you ever forget your email or PIN, this number finds your account.
                        </span>
                    </label>
                </section>

                {household && address?.zone && (
                    <section className="rounded-xl border bg-card p-4 space-y-3">
                        <h3 className="font-semibold">Delivery slot</h3>
                        {slots.length === 0 ? (
                            <p className="text-sm text-muted-foreground">No slots are open in {address.zone.name} right now.</p>
                        ) : (
                            <div className="grid gap-2 sm:grid-cols-2">
                                {slots.map((slot) => (
                                    <label key={slot.id} className={`flex items-center gap-3 rounded-lg border p-3 cursor-pointer ${slotId === slot.id ? "border-primary bg-primary/5" : ""}`}>
                                        <input type="radio" name="slot" checked={slotId === slot.id} onChange={() => setSlotId(slot.id)} />
                                        <span className="text-sm">
                                            {slotFormat.format(new Date(slot.startsAt))} to {timeFormat.format(new Date(slot.endsAt))}
                                            {slot.spotsLeft <= 3 && <span className="block text-xs text-orange-600">{slot.spotsLeft} left</span>}
                                        </span>
                                    </label>
                                ))}
                            </div>
                        )}
                    </section>
                )}

                {credit && (
                    <section className="rounded-xl border bg-card p-4 space-y-3">
                        <h3 className="font-semibold">Payment</h3>
                        <label className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer ${!payLater ? "border-primary bg-primary/5" : ""}`}>
                            <input type="radio" name="payment" className="mt-1" checked={!payLater} onChange={() => setPayLater(false)} />
                            <span className="text-sm">
                                <span className="font-medium">Pay on delivery</span>
                                <span className="block text-muted-foreground">Cash or UPI when the order arrives.</span>
                            </span>
                        </label>
                        <label className={`flex items-start gap-3 rounded-lg border p-3 ${creditFits ? "cursor-pointer" : "opacity-60"} ${payLater ? "border-primary bg-primary/5" : ""}`}>
                            <input type="radio" name="payment" className="mt-1" checked={payLater} disabled={!creditFits} onChange={() => setPayLater(true)} />
                            <span className="text-sm">
                                <span className="font-medium">Pay later, due {dueFormat.format(new Date(credit.dueOn))}</span>
                                <span className="block text-muted-foreground">
                                    {credit.overdue
                                        ? "Settle your overdue pay-later orders to use this again."
                                        : creditFits
                                          ? `${formatPaise(credit.availablePaise)} of credit left.`
                                          : `This order is over your ${formatPaise(credit.availablePaise)} of credit left.`}
                                </span>
                            </span>
                        </label>
                    </section>
                )}

                <section className="rounded-xl border bg-card p-4 space-y-2">
                    <label htmlFor="notes" className="font-semibold block">
                        Notes for the delivery partner
                    </label>
                    <textarea
                        id="notes"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        maxLength={500}
                        rows={2}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        placeholder={household ? "Gate code, landmark…" : "Back entrance, receiving hours…"}
                    />
                </section>
            </div>

            <aside className="rounded-xl border bg-card p-5 space-y-3 lg:sticky lg:top-20">
                <h3 className="font-semibold">Summary</h3>
                <dl className="space-y-1 text-sm">
                    <div className="flex justify-between">
                        <dt className="text-muted-foreground">Subtotal</dt>
                        <dd className="tabular-nums">{formatPaise(subtotalPaise)}</dd>
                    </div>
                    <div className="flex justify-between">
                        <dt className="text-muted-foreground">Delivery</dt>
                        <dd className="tabular-nums">{deliveryFeePaise === 0 ? "Free" : formatPaise(deliveryFeePaise)}</dd>
                    </div>
                    {smallCartFeePaise > 0 && (
                        <div className="flex justify-between">
                            <dt className="text-muted-foreground">Small cart fee</dt>
                            <dd className="tabular-nums">{formatPaise(smallCartFeePaise)}</dd>
                        </div>
                    )}
                    <div className="flex justify-between border-t pt-2 font-bold text-base">
                        <dt>Total</dt>
                        <dd className="tabular-nums">{formatPaise(totalPaise)}</dd>
                    </div>
                </dl>
                {smallCartFeePaise > 0 && (
                    <p className="text-xs text-muted-foreground">
                        Add {formatPaise(SMALL_CART.belowPaise - subtotalPaise)} more to skip the small cart fee.
                    </p>
                )}
                {freeAbove != null && deliveryFeePaise > 0 && (
                    <p className="text-xs text-muted-foreground">Free delivery on orders over {formatPaise(freeAbove)}.</p>
                )}
                <p className="text-xs text-muted-foreground">
                    {payLater && credit ? `Pay by ${dueFormat.format(new Date(credit.dueOn))}.` : "Pay on delivery."} The final total is confirmed when you place the order.
                </p>
                <Button className="w-full" disabled={!canPlace || pending} onClick={placeOrder}>
                    {pending ? "Placing order…" : "Place order"}
                </Button>
                {!phoneOk && <p className="text-xs text-muted-foreground">Add your 10-digit mobile number to continue.</p>}
                {household && address?.zone && !slotId && <p className="text-xs text-muted-foreground">Pick a delivery slot to continue.</p>}
            </aside>
        </div>
    );
}
