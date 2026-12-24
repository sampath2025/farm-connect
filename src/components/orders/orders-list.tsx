import Link from "next/link";
import { ChevronRight, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { describeDeliveryDate } from "@/lib/delivery-date";
import { buildTimeline } from "@/lib/order-timeline";
import { formatPaise } from "@/lib/pricing";
import type { getOrdersForBuyer } from "@/server/orders";
import { CancelOrderButton } from "./cancel-order-button";
import { LiveRefresh } from "./live-refresh";
import { OrderAgainButton } from "./order-again-button";
import { OrderProgressBar } from "./order-timeline";
import { StatusBadge } from "./status-badge";

type BuyerOrder = Awaited<ReturnType<typeof getOrdersForBuyer>>[number];

const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

// The code only matters until the order is handed over.
const OPEN: string[] = ["pending", "confirmed", "out_for_delivery"];

export function shortOrderId(id: string) {
    return id.slice(0, 8).toUpperCase();
}

export function OrdersList({ orders, shopHref }: { orders: BuyerOrder[]; shopHref: string }) {
    if (orders.length === 0) {
        return (
            <div className="rounded-2xl border bg-card px-6 py-14 text-center">
                <p className="text-4xl" aria-hidden>
                    📦
                </p>
                <p className="mt-4 text-lg font-semibold">No orders yet</p>
                <p className="mt-1 text-sm text-muted-foreground">Your orders and their delivery codes will be here.</p>
                <Button asChild className="mt-5">
                    <Link href={shopHref}>See what&apos;s fresh</Link>
                </Button>
            </div>
        );
    }

    const now = new Date();
    const ordersHref = `${shopHref}/orders`;
    const timelines = new Map(orders.map((order) => [order.id, buildTimeline(order, now)]));
    const anyLive = [...timelines.values()].some((timeline) => timeline.live);

    return (
        <div className="space-y-4">
            {anyLive && <LiveRefresh seconds={30} />}
            {orders.map((order) => {
                const timeline = timelines.get(order.id)!;
                return (
                    <article key={order.id} className="rounded-2xl border bg-card">
                        <header className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
                            <div>
                                <div className="font-semibold">Order #{shortOrderId(order.id)}</div>
                                <div className="text-xs text-muted-foreground">Placed {dateFormat.format(order.createdAt)}</div>
                            </div>
                            <StatusBadge status={order.status} />
                        </header>
                        <Link
                            href={`${ordersHref}/${order.id}`}
                            className="group block space-y-2 border-b px-4 py-3 transition-colors hover:bg-muted/50"
                            aria-label={`Track order ${shortOrderId(order.id)}: ${timeline.headline}`}
                        >
                            <div className="flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <p className={`text-sm font-semibold ${timeline.late ? "text-amber-700" : ""}`}>{timeline.headline}</p>
                                    <p className="truncate text-xs text-muted-foreground">{timeline.live ? timeline.subline : "See every step"}</p>
                                </div>
                                <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary">
                                    {timeline.live ? "Track" : "Details"}
                                    <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                                </span>
                            </div>
                            <OrderProgressBar timeline={timeline} />
                        </Link>
                        {order.deliveryCode && OPEN.includes(order.status) && (
                            <div className="flex items-center justify-between gap-4 border-b bg-primary/5 px-4 py-3">
                                <div className="flex items-center gap-3">
                                    <KeyRound className="h-5 w-5 shrink-0 text-primary" />
                                    <p className="text-sm">
                                        <span className="font-medium">Delivery code</span>
                                        <span className="block text-xs text-muted-foreground">Read it out when your order arrives. Don&apos;t share it before then.</span>
                                    </p>
                                </div>
                                <span className="rounded-lg border border-primary/20 bg-card py-1.5 pl-3 pr-[calc(0.75rem-0.3em)] font-mono text-xl font-bold tracking-[0.3em] text-primary tabular-nums" aria-label={`Delivery code ${order.deliveryCode.split("").join(" ")}`}>
                                    {order.deliveryCode}
                                </span>
                            </div>
                        )}
                        <ul className="divide-y text-sm">
                            {order.items.map((item) => (
                                <li key={item.id} className="flex justify-between gap-4 px-4 py-2">
                                    <span>
                                        {item.listing.title} × {item.quantity}
                                    </span>
                                    <span className="tabular-nums">{formatPaise(item.unitPricePaise * item.quantity)}</span>
                                </li>
                            ))}
                        </ul>
                        <footer className="flex flex-wrap items-center justify-between gap-3 border-t p-4 text-sm">
                            <div className="text-muted-foreground">
                                {order.deliverySlot
                                    ? `Delivery ${dateFormat.format(order.deliverySlot.startsAt)}`
                                    : order.deliveryDate
                                      ? `Arrives ${describeDeliveryDate(order.deliveryDate)} morning`
                                      : "Next bulk delivery route"}
                                {order.deliveryFeePaise > 0 && ` · delivery ${formatPaise(order.deliveryFeePaise)}`}
                                {order.smallCartFeePaise > 0 && ` · small basket fee ${formatPaise(order.smallCartFeePaise)}`}
                            </div>
                            <div className="flex items-center gap-3">
                                <span className="font-bold tabular-nums">{formatPaise(order.totalPaise)}</span>
                                {order.status === "pending" && <CancelOrderButton orderId={order.id} />}
                                {order.status !== "pending" && <OrderAgainButton orderId={order.id} checkoutHref={`${shopHref}/checkout`} />}
                            </div>
                        </footer>
                    </article>
                );
            })}
        </div>
    );
}
