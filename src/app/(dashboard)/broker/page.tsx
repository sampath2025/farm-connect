import Link from "next/link";
import { AlertCircle, ArrowRight, CheckCircle2, Home, Route, Store, Truck, TrendingUp } from "lucide-react";
import { BrokerOrderActions } from "@/components/broker/order-actions";
import { MarkCreditPaid } from "@/components/credit/mark-credit-paid";
import { shortOrderId } from "@/components/orders/orders-list";
import { StatusBadge } from "@/components/orders/status-badge";
import { PayFarmerForm } from "@/components/payouts/pay-farmer-form";
import { db } from "@/db";
import { describeDeliveryDate } from "@/lib/delivery-date";
import { formatPaise } from "@/lib/pricing";
import { getCreditReceivables } from "@/server/credit";
import { getOpenOrders, getOrderCountsByStatus } from "@/server/orders";
import { getDuePayouts, payoutDueOn } from "@/server/payouts";
import { requireRole } from "@/server/session";

export const dynamic = "force-dynamic";

const dateFormat = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

const dueFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

export default async function BrokerPage() {
    await requireRole(["broker"], "/broker");
    const today = payoutDueOn(new Date(), 0);
    const [orders, counts, duePayouts, receivables] = await Promise.all([getOpenOrders(db), getOrderCountsByStatus(db), getDuePayouts(db, today), getCreditReceivables(db)]);
    const dueTotal = duePayouts.reduce((sum, { payout }) => sum + payout.amountPaise, 0);

    const openValue = orders.reduce((sum, o) => sum + o.totalPaise, 0);
    const openMargin = orders.reduce((sum, o) => sum + o.marginPaise + o.deliveryFeePaise + o.smallCartFeePaise, 0);

    const kpis = [
        { label: "Open order value", value: formatPaise(openValue), note: `${formatPaise(openMargin)} margin and fees`, icon: TrendingUp },
        { label: "Waiting to confirm", value: counts.pending ?? 0, icon: AlertCircle, tone: "text-orange-600" },
        { label: "On the road", value: (counts.confirmed ?? 0) + (counts.out_for_delivery ?? 0), icon: Truck },
        { label: "Delivered", value: counts.delivered ?? 0, icon: CheckCircle2 },
    ];

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Deliveries</h2>
                    <p className="text-muted-foreground">Confirm orders, dispatch them and mark them delivered.</p>
                </div>
                <Link
                    href="/broker/run"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                >
                    <Route className="h-4 w-4" />
                    Open today&apos;s run
                    <ArrowRight className="h-4 w-4" />
                </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {kpis.map(({ label, value, note, icon: Icon, tone }) => (
                    <div key={label} className="p-6 rounded-xl border bg-card shadow-sm">
                        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                            <Icon className="h-4 w-4" /> {label}
                        </div>
                        <div className={`text-2xl font-bold mt-2 ${tone ?? ""}`}>{value}</div>
                        {note && <div className="text-xs text-muted-foreground mt-1">{note}</div>}
                    </div>
                ))}
            </div>

            <div className="border rounded-xl bg-card shadow-sm">
                <div className="p-6 border-b">
                    <h3 className="font-semibold">Open orders</h3>
                </div>
                {orders.length === 0 ? (
                    <p className="p-6 text-sm text-muted-foreground">Nothing to deliver right now.</p>
                ) : (
                    <ul className="divide-y">
                        {orders.map((order) => {
                            const Icon = order.buyerType === "restaurant" ? Store : Home;
                            const who = order.restaurant?.name ?? order.deliveryAddress.label;
                            return (
                                <li key={order.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2 font-medium">
                                            <Icon className="h-4 w-4 text-muted-foreground" />#{shortOrderId(order.id)} · {who}
                                            <StatusBadge status={order.status} />
                                        </div>
                                        <div className="text-sm text-muted-foreground">
                                            {order.deliveryAddress.line1}, {order.deliveryAddress.city} {order.deliveryAddress.pincode}
                                        </div>
                                        <div className="text-sm text-muted-foreground">
                                            {order.deliverySlot
                                                ? `Slot ${dateFormat.format(order.deliverySlot.startsAt)}`
                                                : order.deliveryDate
                                                  ? `Morning route, ${describeDeliveryDate(order.deliveryDate)}`
                                                  : "Bulk route"} ·{" "}
                                            {order.items.map((i) => `${i.listing.title} × ${i.quantity}`).join(", ")}
                                        </div>
                                        {order.notes && <div className="text-xs mt-1">Note: {order.notes}</div>}
                                    </div>
                                    <div className="flex items-center gap-4 lg:flex-shrink-0">
                                        <div className="text-right">
                                            <div className="font-bold tabular-nums">{formatPaise(order.totalPaise)}</div>
                                            <div className="text-xs text-muted-foreground">{order.paymentMethod === "credit" ? "Earlier order, paid separately" : "Cash on delivery"}</div>
                                        </div>
                                        <BrokerOrderActions orderId={order.id} status={order.status} needsCode={order.hasDeliveryCode} />
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>

            <div className="border rounded-xl bg-card shadow-sm">
                <div className="p-6 border-b flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-semibold">Farmer payouts due</h3>
                    <span className="text-sm text-muted-foreground">{formatPaise(dueTotal)} to send today</span>
                </div>
                {duePayouts.length === 0 ? (
                    <p className="p-6 text-sm text-muted-foreground">No farmer is waiting to be paid.</p>
                ) : (
                    <ul className="divide-y">
                        {duePayouts.map(({ payout, farmName }) => (
                            <li key={payout.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                                <div>
                                    <div className="font-medium">{farmName}</div>
                                    <div className="text-muted-foreground">
                                        Order #{shortOrderId(payout.orderId)} · due {payout.dueOn}
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="font-bold tabular-nums">{formatPaise(payout.amountPaise)}</span>
                                    <PayFarmerForm payoutId={payout.id} />
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            {receivables.length > 0 && (
                <div className="border rounded-xl bg-card shadow-sm">
                    <div className="p-6 border-b">
                        <h3 className="font-semibold">Earlier orders still to collect</h3>
                        <p className="text-sm text-muted-foreground">Orders placed before every order became pay on delivery. Record each payment when it arrives.</p>
                    </div>
                    <ul className="divide-y">
                        {receivables.map(({ order, restaurantName }) => {
                            const overdue = order.paymentDueOn !== null && order.paymentDueOn < today;
                            return (
                                <li key={order.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                                    <div>
                                        <div className="font-medium">
                                            #{shortOrderId(order.id)} · {restaurantName}
                                        </div>
                                        <div className={overdue ? "text-red-600" : "text-muted-foreground"}>
                                            {overdue ? "Overdue since " : "Due "}
                                            {order.paymentDueOn ? dueFormat.format(new Date(order.paymentDueOn)) : "on delivery"}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="font-semibold tabular-nums">{formatPaise(order.totalPaise)}</span>
                                        <MarkCreditPaid orderId={order.id} />
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}
        </div>
    );
}
