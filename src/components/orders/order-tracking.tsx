import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, HandCoins, KeyRound, MapPin, PartyPopper, Tractor } from "lucide-react";
import { formatQuantity } from "@/lib/delivery-run";
import { buildTimeline, dayWord, formatTime, slotWindow } from "@/lib/order-timeline";
import { istDate } from "@/lib/delivery-date";
import { formatPaise } from "@/lib/pricing";
import type { getOrderForBuyer } from "@/server/orders";
import { CancelOrderButton } from "./cancel-order-button";
import { LiveRefresh } from "./live-refresh";
import { OrderAgainButton } from "./order-again-button";
import { shortOrderId } from "./orders-list";
import { OrderTimeline } from "./order-timeline";
import { StatusBadge } from "./status-badge";

type TrackedOrder = NonNullable<Awaited<ReturnType<typeof getOrderForBuyer>>>;

function paymentLine(order: TrackedOrder) {
    if (order.paymentMethod === "credit") {
        return order.paymentStatus === "paid" ? "Paid" : `To pay${order.paymentDueOn ? `, due ${dayWord(order.paymentDueOn, new Date())}` : ""}`;
    }
    if (order.paymentStatus === "paid") return "Paid";
    if (order.status === "cancelled") return "Nothing to pay";
    return `Pay ${formatPaise(order.totalPaise)} on delivery, by cash or UPI`;
}

/** The buyer's tracking page for one order: where it is, when it arrives, and the code to hand it over. */
export function OrderTracking({ order, ordersHref, shopHref, justPlaced = false }: { order: TrackedOrder | null; ordersHref: string; shopHref: string; justPlaced?: boolean }) {
    if (!order) notFound();
    const now = new Date();
    const timeline = buildTimeline(order, now);
    const open = timeline.live;
    const window = order.deliverySlot ? slotWindow(order.deliverySlot) : "Morning route";
    const day = order.deliveryDate ? dayWord(order.deliveryDate, now) : null;
    const farms = [...new Set(order.items.map((item) => item.listing.farm.name))];

    return (
        <div className="space-y-6">
            {open && <LiveRefresh />}
            <Link href={ordersHref} className="inline-flex h-10 items-center gap-2 rounded-full pr-3 text-sm font-medium text-muted-foreground hover:text-foreground">
                <ArrowLeft className="h-4 w-4" />
                All orders
            </Link>

            {justPlaced && order.status === "pending" && (
                <p role="status" className="flex items-center gap-3 rounded-2xl bg-primary px-4 py-3.5 text-sm font-medium text-primary-foreground">
                    <PartyPopper aria-hidden className="h-5 w-5 shrink-0" />
                    Your order is placed. We&apos;ll show each step here.
                </p>
            )}

            <section className="overflow-hidden rounded-2xl border bg-card">
                <div className={`px-5 py-6 sm:px-6 ${timeline.late ? "bg-amber-50 " : open ? "bg-primary/5" : ""}`}>
                    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                        <span className="font-medium text-foreground">Order #{shortOrderId(order.id)}</span>
                        <span aria-hidden>·</span>
                        <span>
                            Placed {dayWord(istDate(order.createdAt), now)} at {formatTime(order.createdAt)}
                        </span>
                        <StatusBadge status={order.status} />
                    </div>
                    <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">{timeline.headline}</h1>
                    <p className={`mt-1 ${timeline.late ? "text-amber-800" : "text-muted-foreground"}`}>{timeline.subline}</p>
                </div>
                {open && order.deliveryCode && (
                    <div className="flex flex-col gap-3 border-t bg-card px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                        <div className="flex items-start gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                                <KeyRound className="h-5 w-5" />
                            </span>
                            <div>
                                <p className="font-semibold">Your delivery code</p>
                                <p className="text-sm text-muted-foreground">Read it out when your order arrives. Don&apos;t share it before then.</p>
                            </div>
                        </div>
                        <span
                            className="self-start rounded-xl border border-primary/20 bg-primary/5 py-2 pl-4 pr-[calc(1rem-0.35em)] font-mono text-3xl font-bold tracking-[0.35em] text-primary tabular-nums sm:self-auto"
                            aria-label={`Delivery code ${order.deliveryCode.split("").join(" ")}`}
                        >
                            {order.deliveryCode}
                        </span>
                    </div>
                )}
            </section>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
                <section aria-labelledby="journey" className="min-w-0 rounded-2xl border bg-card p-5 sm:p-6">
                    <div className="mb-5 flex items-baseline justify-between gap-3">
                        <h2 id="journey" className="text-lg font-semibold">
                            Progress
                        </h2>
                        {open && <span className="text-xs text-muted-foreground">Updates on its own</span>}
                    </div>
                    <OrderTimeline timeline={timeline} now={now} />
                </section>

                <div className="min-w-0 space-y-6">
                    <section aria-label="Delivery" className="space-y-4 rounded-2xl border bg-card p-5 sm:p-6">
                        <div className="flex items-start gap-3">
                            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                            <div className="text-sm">
                                <p className="font-medium">{day ? `${day[0].toUpperCase()}${day.slice(1)}` : "Next route"}</p>
                                <p className="text-muted-foreground">{window}</p>
                            </div>
                        </div>
                        <div className="flex items-start gap-3">
                            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                            <div className="text-sm">
                                <p className="font-medium">{order.deliveryAddress.label}</p>
                                <p className="text-muted-foreground">
                                    {order.deliveryAddress.line1}, {order.deliveryAddress.city} {order.deliveryAddress.pincode}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-start gap-3">
                            <Tractor className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                            <p className="text-sm">
                                <span className="font-medium">From {farms.length === 1 ? farms[0] : `${farms.length} farms`}</span>
                                {farms.length > 1 && <span className="block text-muted-foreground">{farms.join(", ")}</span>}
                            </p>
                        </div>
                        <div className="flex items-start gap-3">
                            <HandCoins className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                            <p className="text-sm font-medium">{paymentLine(order)}</p>
                        </div>
                    </section>

                    <section aria-labelledby="items" className="rounded-2xl border bg-card">
                        <h2 id="items" className="border-b px-5 py-4 font-semibold sm:px-6">
                            {order.items.length} {order.items.length === 1 ? "item" : "items"}
                        </h2>
                        <ul className="divide-y text-sm">
                            {order.items.map((item) => (
                                <li key={item.id} className="flex justify-between gap-4 px-5 py-3 sm:px-6">
                                    <span className="min-w-0">
                                        <span className="block truncate font-medium">{item.listing.title}</span>
                                        <span className="text-muted-foreground">{formatQuantity(item.quantity, item.listing.product.unit)}</span>
                                    </span>
                                    <span className="shrink-0 tabular-nums">{formatPaise(item.unitPricePaise * item.quantity)}</span>
                                </li>
                            ))}
                        </ul>
                        <dl className="space-y-1 border-t px-5 py-4 text-sm sm:px-6">
                            {order.deliveryFeePaise > 0 && (
                                <div className="flex justify-between text-muted-foreground">
                                    <dt>Delivery</dt>
                                    <dd className="tabular-nums">{formatPaise(order.deliveryFeePaise)}</dd>
                                </div>
                            )}
                            {order.smallCartFeePaise > 0 && (
                                <div className="flex justify-between text-muted-foreground">
                                    <dt>Small basket fee</dt>
                                    <dd className="tabular-nums">{formatPaise(order.smallCartFeePaise)}</dd>
                                </div>
                            )}
                            <div className="flex justify-between text-base font-bold">
                                <dt>Total</dt>
                                <dd className="tabular-nums">{formatPaise(order.totalPaise)}</dd>
                            </div>
                        </dl>
                        <div className="flex flex-wrap justify-end gap-2 border-t px-5 py-4 sm:px-6">
                            {order.status === "pending" ? (
                                <CancelOrderButton orderId={order.id} />
                            ) : (
                                <OrderAgainButton orderId={order.id} checkoutHref={`${shopHref}/checkout`} />
                            )}
                        </div>
                    </section>
                </div>
            </div>
        </div>
    );
}
