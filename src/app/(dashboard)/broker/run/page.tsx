import Link from "next/link";
import { CheckCircle2, Home, MapPin, Navigation, PackageCheck, Phone, Store, Tractor } from "lucide-react";
import { BrokerOrderActions } from "@/components/broker/order-actions";
import { RunBulkActions } from "@/components/broker/run-bulk-actions";
import { shortOrderId } from "@/components/orders/orders-list";
import { StatusBadge } from "@/components/orders/status-badge";
import { db } from "@/db";
import { addDays, describeDeliveryDate, istDate } from "@/lib/delivery-date";
import { buildRun, formatQuantity, pickRunDate } from "@/lib/delivery-run";
import { formatIndianMobile, normalizeIndianMobile } from "@/lib/phone";
import { formatPaise } from "@/lib/pricing";
import { getDeliveryRun, getRunDates, getSampleCodes } from "@/server/orders";
import { requireDeliveryPartner } from "@/server/session";
import { worldOf } from "@/server/world";

export const dynamic = "force-dynamic";

const dayFormat = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

function dayLabel(date: string, today: string) {
    if (date === today) return "Today";
    if (date === addDays(today, 1)) return "Tomorrow";
    return dayFormat.format(new Date(`${date}T00:00:00Z`));
}

/** A maps link a phone opens in its navigation app. Built from the address only. */
function directionsHref(address: { line1: string; city: string; pincode: string }) {
    const destination = encodeURIComponent(`${address.line1}, ${address.city} ${address.pincode}`);
    return `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
}

export default async function DeliveryRunPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
    const user = await requireDeliveryPartner("/broker/run");
    const world = worldOf(user.id);
    const today = istDate(new Date());
    const [{ date: requested }, runDates, codes] = await Promise.all([searchParams, getRunDates(db, world), getSampleCodes(db, world)]);
    const date = pickRunDate(today, requested, runDates);
    const run = buildRun(await getDeliveryRun(db, date, world));
    const { counts } = run;
    const done = counts.total > 0 && counts.delivered === counts.total;

    // Chips: today and tomorrow always, plus any other day that still has open orders.
    const openOn = new Map(runDates.flatMap((day) => (day.date ? [[day.date, day.open] as const] : [])));
    const chipDates = [...new Set([today, addDays(today, 1), ...openOn.keys(), date])].sort();
    const title = date === today ? "Today's run" : `Run for ${describeDeliveryDate(date)}`;

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
                    <p className="mt-1 text-sm text-muted-foreground sm:text-base">Collect from the farms first, then drop off by delivery window.</p>
                </div>
                <RunBulkActions deliveryDate={date} pending={counts.pending} confirmed={counts.confirmed} />
            </div>

            <nav aria-label="Delivery day" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
                {chipDates.map((day) => {
                    const open = openOn.get(day) ?? 0;
                    const late = day < today;
                    const active = day === date;
                    return (
                        <Link
                            key={day}
                            href={`/broker/run?date=${day}`}
                            aria-current={active ? "page" : undefined}
                            className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors ${
                                active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"
                            }`}
                        >
                            {late ? `Late · ${dayLabel(day, today)}` : dayLabel(day, today)}
                            {open > 0 && (
                                <span
                                    className={`rounded-full px-1.5 text-xs tabular-nums ${active ? "bg-primary-foreground/20" : late ? "bg-red-100 text-red-700" : "bg-muted"}`}
                                >
                                    {open}
                                </span>
                            )}
                        </Link>
                    );
                })}
            </nav>

            {counts.total === 0 ? (
                <div className="rounded-2xl border bg-card p-10 text-center">
                    <PackageCheck className="mx-auto h-10 w-10 text-muted-foreground" />
                    <p className="mt-3 font-medium">No deliveries on this day</p>
                    <p className="mt-1 text-sm text-muted-foreground">Orders from restaurants and homes show up here as soon as they&apos;re placed.</p>
                </div>
            ) : (
                <>
                    <section aria-label="Progress" className="rounded-2xl border bg-card p-4 sm:p-5">
                        <div className="flex items-baseline justify-between gap-3">
                            <p className="font-semibold">
                                {done ? "All delivered" : `${counts.delivered} of ${counts.total} delivered`}
                            </p>
                            <p className="text-sm text-muted-foreground">
                                {[
                                    counts.pending > 0 && `${counts.pending} to confirm`,
                                    counts.confirmed > 0 && `${counts.confirmed} to pick up`,
                                    counts.outForDelivery > 0 && `${counts.outForDelivery} on board`,
                                ]
                                    .filter(Boolean)
                                    .join(" · ")}
                            </p>
                        </div>
                        <div
                            className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
                            role="progressbar"
                            aria-label="Drops delivered"
                            aria-valuemin={0}
                            aria-valuemax={counts.total}
                            aria-valuenow={counts.delivered}
                        >
                            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(counts.delivered / counts.total) * 100}%` }} />
                        </div>
                    </section>

                    <section aria-labelledby="pickups" className="space-y-3">
                        <h2 id="pickups" className="flex items-center gap-2 text-lg font-semibold">
                            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">1</span>
                            Farm pickups
                            <span className="text-sm font-normal text-muted-foreground">· {run.pickups.length}</span>
                        </h2>
                        <ul className="grid gap-3 md:grid-cols-2">
                            {run.pickups.map((pickup) => (
                                <li key={pickup.farmId} className={`rounded-2xl border bg-card p-4 ${pickup.collected ? "opacity-70" : ""}`}>
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex min-w-0 items-start gap-3">
                                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
                                                <Tractor className="h-5 w-5" />
                                            </span>
                                            <div className="min-w-0">
                                                <p className="font-semibold">{pickup.farmName}</p>
                                                <p className="text-sm text-muted-foreground">
                                                    {pickup.address ?? pickup.district} · {pickup.orderCount} {pickup.orderCount === 1 ? "order" : "orders"}
                                                </p>
                                            </div>
                                        </div>
                                        {pickup.collected ? (
                                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-800">
                                                <CheckCircle2 className="h-3.5 w-3.5" /> Collected
                                            </span>
                                        ) : (
                                            <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">To collect</span>
                                        )}
                                    </div>
                                    <ul className="mt-3 divide-y rounded-xl bg-muted/50 text-sm">
                                        {pickup.items.map((item) => (
                                            <li key={item.listingId} className="flex justify-between gap-3 px-3 py-2">
                                                <span className="min-w-0 truncate">{item.title}</span>
                                                <span className="shrink-0 font-semibold tabular-nums">{formatQuantity(item.quantity, item.unit)}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </li>
                            ))}
                        </ul>
                    </section>

                    <section aria-labelledby="drops" className="space-y-5">
                        <h2 id="drops" className="flex items-center gap-2 text-lg font-semibold">
                            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">2</span>
                            Drops
                            <span className="text-sm font-normal text-muted-foreground">· {counts.total}</span>
                        </h2>
                        {run.drops.map((window) => (
                            <div key={window.key} className="space-y-3">
                                <div className="flex items-baseline justify-between gap-3 border-b pb-2">
                                    <p className="text-sm font-semibold">{window.label}</p>
                                    <p className="text-sm text-muted-foreground">{window.remaining === 0 ? "Done" : `${window.remaining} left`}</p>
                                </div>
                                <ul className="space-y-3">
                                    {window.drops.map((order) => {
                                        const Icon = order.buyerType === "restaurant" ? Store : Home;
                                        const who = order.restaurant?.name ?? order.buyer.name;
                                        const delivered = order.status === "delivered";
                                        const payment =
                                            order.paymentMethod === "credit"
                                                ? "Paid separately, nothing to collect"
                                                : order.paymentMethod === "online" || order.paymentStatus === "paid"
                                                  ? "Paid"
                                                  : `Collect ${formatPaise(order.totalPaise)} by cash or UPI`;
                                        return (
                                            <li
                                                key={order.id}
                                                className={`rounded-2xl border bg-card p-4 ${delivered ? "opacity-70" : order.status === "out_for_delivery" ? "border-primary/40 ring-1 ring-primary/20" : ""}`}
                                            >
                                                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                                                    <div className="flex min-w-0 items-start gap-3">
                                                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                                                            {delivered ? <CheckCircle2 className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                                                        </span>
                                                        <div className="min-w-0 space-y-1">
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <p className="font-semibold">{who}</p>
                                                                <StatusBadge status={order.status} />
                                                            </div>
                                                            <p className="flex items-start gap-1 text-sm text-muted-foreground">
                                                                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                                                {order.deliveryAddress.line1}, {order.deliveryAddress.city} {order.deliveryAddress.pincode}
                                                            </p>
                                                            <p className="text-sm">
                                                                {order.items.map((item) => `${item.listing.title} × ${formatQuantity(item.quantity, item.listing.product.unit)}`).join(", ")}
                                                            </p>
                                                            <p className="text-xs text-muted-foreground">
                                                                #{shortOrderId(order.id)} · {payment}
                                                                {order.notes ? ` · Note: ${order.notes}` : ""}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    {!delivered && (
                                                        <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:justify-end">
                                                            {normalizeIndianMobile(order.buyer.phone) && (
                                                                <a
                                                                    href={`tel:${normalizeIndianMobile(order.buyer.phone)}`}
                                                                    className="inline-flex h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium hover:bg-muted"
                                                                    aria-label={`Call ${who} on ${formatIndianMobile(order.buyer.phone)}`}
                                                                >
                                                                    <Phone className="h-4 w-4" />
                                                                    Call
                                                                </a>
                                                            )}
                                                            {order.status === "out_for_delivery" && (
                                                                <a
                                                                    href={directionsHref(order.deliveryAddress)}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="inline-flex h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium hover:bg-muted"
                                                                >
                                                                    <Navigation className="h-4 w-4" />
                                                                    Directions
                                                                </a>
                                                            )}
                                                            <BrokerOrderActions orderId={order.id} status={order.status} needsCode={order.hasDeliveryCode} sampleCode={codes[order.id]} />
                                                        </div>
                                                    )}
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        ))}
                    </section>
                </>
            )}
        </div>
    );
}
