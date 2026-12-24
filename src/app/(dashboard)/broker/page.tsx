import Link from "next/link";
import { Home, Route, Store } from "lucide-react";
import { BrokerOrderActions } from "@/components/broker/order-actions";
import { MarkCreditPaid } from "@/components/credit/mark-credit-paid";
import { shortOrderId } from "@/components/orders/orders-list";
import { StatusBadge } from "@/components/orders/status-badge";
import { PayFarmerForm } from "@/components/payouts/pay-farmer-form";
import { Button } from "@/components/ui/button";
import { db } from "@/db";
import { describeDeliveryDate } from "@/lib/delivery-date";
import { formatPaise } from "@/lib/pricing";
import { getCreditReceivables } from "@/server/credit";
import { getOpenOrders, getOrderCountsByStatus, getSampleCodes } from "@/server/orders";
import { getDuePayouts, payoutDueOn } from "@/server/payouts";
import { requireDeliveryPartner } from "@/server/session";
import { worldOf } from "@/server/world";

export const dynamic = "force-dynamic";

const dateFormat = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

const dueFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function BrokerPage() {
    const user = await requireDeliveryPartner("/broker");
    const world = worldOf(user.id);
    const now = new Date();
    const today = payoutDueOn(now, 0);
    const [orders, counts, duePayouts, receivables, codes] = await Promise.all([
        getOpenOrders(db, world),
        getOrderCountsByStatus(db, world),
        getDuePayouts(db, today, world),
        getCreditReceivables(db, world),
        getSampleCodes(db, world),
    ]);
    const dueTotal = duePayouts.reduce((sum, { payout }) => sum + payout.amountPaise, 0);

    const kpis = [
        { label: "To confirm", value: counts.pending ?? 0 },
        { label: "To pick up", value: counts.confirmed ?? 0 },
        { label: "On the way", value: counts.out_for_delivery ?? 0 },
        { label: "Delivered", value: counts.delivered ?? 0 },
    ];

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Deliveries</h1>
                    <p className="mt-1 text-sm text-muted-foreground sm:text-base">Confirm orders, collect them from the farms and hand them over.</p>
                </div>
                <Button asChild>
                    <Link href="/broker/run">
                        <Route className="h-4 w-4" /> Open the delivery run
                    </Link>
                </Button>
            </div>

            <dl className="grid grid-cols-4 divide-x rounded-2xl border bg-card py-4 text-center">
                {kpis.map(({ label, value }) => (
                    <div key={label} className="flex flex-col-reverse px-1">
                        <dt className="text-xs text-muted-foreground sm:text-sm">{label}</dt>
                        <dd className="text-2xl font-bold tabular-nums">{value}</dd>
                    </div>
                ))}
            </dl>

            <section aria-labelledby="open-orders" className="rounded-2xl border bg-card">
                <h2 id="open-orders" className="border-b px-4 py-3.5 font-semibold sm:px-5">
                    Open orders
                </h2>
                {orders.length === 0 ? (
                    <p className="px-5 py-8 text-center text-sm text-muted-foreground">Nothing to deliver right now. New orders show up here as soon as they&apos;re placed.</p>
                ) : (
                    <ul className="divide-y">
                        {orders.map((order) => {
                            const Icon = order.buyerType === "restaurant" ? Store : Home;
                            const who = order.restaurant?.name ?? order.deliveryAddress.label;
                            return (
                                <li key={order.id} className="flex flex-col gap-3 p-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
                                    <div className="min-w-0 space-y-1 text-sm">
                                        <p className="flex flex-wrap items-center gap-2 text-base font-semibold">
                                            <Icon aria-hidden className="h-4 w-4 text-muted-foreground" />
                                            {who}
                                            <StatusBadge status={order.status} />
                                        </p>
                                        <p className="font-medium">
                                            {order.deliverySlot
                                                ? dateFormat.format(order.deliverySlot.startsAt)
                                                : order.deliveryDate
                                                  ? `Morning route, ${describeDeliveryDate(order.deliveryDate, now)}`
                                                  : "Bulk route"}
                                        </p>
                                        <p className="text-muted-foreground">
                                            {order.deliveryAddress.line1}, {order.deliveryAddress.city} {order.deliveryAddress.pincode}
                                        </p>
                                        <p className="text-muted-foreground">{order.items.map((i) => `${i.listing.title} × ${i.quantity}`).join(", ")}</p>
                                        {order.notes && <p>Note: {order.notes}</p>}
                                        <p className="text-xs text-muted-foreground">
                                            #{shortOrderId(order.id)} · {order.paymentMethod === "credit" ? "Paid separately" : `Collect ${formatPaise(order.totalPaise)}`}
                                        </p>
                                    </div>
                                    <div className="lg:shrink-0">
                                        <BrokerOrderActions orderId={order.id} status={order.status} needsCode={order.hasDeliveryCode} sampleCode={codes[order.id]} />
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>

            <section aria-labelledby="farmer-payments" className="rounded-2xl border bg-card">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b px-4 py-3.5 sm:px-5">
                    <h2 id="farmer-payments" className="font-semibold">
                        Farmers to pay
                    </h2>
                    {dueTotal > 0 && <span className="text-sm text-muted-foreground">{formatPaise(dueTotal)} due</span>}
                </div>
                {duePayouts.length === 0 ? (
                    <p className="px-5 py-8 text-center text-sm text-muted-foreground">No farmer is waiting to be paid.</p>
                ) : (
                    <>
                        <p className="px-4 pt-3 text-sm text-muted-foreground sm:px-5">Pay each farm the way you agreed with them, outside FarmConnect, then note the reference here.</p>
                        <ul className="divide-y">
                            {duePayouts.map(({ payout, farmName }) => (
                                <li key={payout.id} className="flex flex-col gap-3 p-4 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-5">
                                    <div>
                                        <p className="font-medium">
                                            {farmName} · <span className="tabular-nums">{formatPaise(payout.amountPaise)}</span>
                                        </p>
                                        <p className="text-muted-foreground">
                                            Order #{shortOrderId(payout.orderId)}, due {dueFormat.format(new Date(`${payout.dueOn}T00:00:00Z`))}
                                        </p>
                                    </div>
                                    <PayFarmerForm payoutId={payout.id} />
                                </li>
                            ))}
                        </ul>
                    </>
                )}
            </section>

            {receivables.length > 0 && (
                <section aria-labelledby="earlier" className="rounded-2xl border bg-card">
                    <div className="border-b px-4 py-3.5 sm:px-5">
                        <h2 id="earlier" className="font-semibold">
                            Earlier orders still to collect
                        </h2>
                        <p className="text-sm text-muted-foreground">Placed before every order became pay on delivery. Record each payment when it arrives.</p>
                    </div>
                    <ul className="divide-y">
                        {receivables.map(({ order, restaurantName }) => (
                            <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm sm:px-5">
                                <div>
                                    <p className="font-medium">{restaurantName}</p>
                                    <p className="text-muted-foreground">
                                        Order #{shortOrderId(order.id)}
                                        {order.paymentDueOn && `, due ${dueFormat.format(new Date(order.paymentDueOn))}`}
                                    </p>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="font-semibold tabular-nums">{formatPaise(order.totalPaise)}</span>
                                    <MarkCreditPaid orderId={order.id} />
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    );
}
