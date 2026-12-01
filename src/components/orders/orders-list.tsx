import Link from "next/link";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { describeDeliveryDate } from "@/lib/delivery-date";
import { formatPaise } from "@/lib/pricing";
import type { getOrdersForBuyer } from "@/server/orders";
import { CancelOrderButton } from "./cancel-order-button";
import { OrderAgainButton } from "./order-again-button";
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
            <div className="rounded-xl border bg-card p-10 text-center space-y-4">
                <p className="text-muted-foreground">No orders yet.</p>
                <Button asChild>
                    <Link href={shopHref}>Browse produce</Link>
                </Button>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {orders.map((order) => (
                <article key={order.id} className="rounded-xl border bg-card">
                    <header className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
                        <div>
                            <div className="font-semibold">Order #{shortOrderId(order.id)}</div>
                            <div className="text-xs text-muted-foreground">Placed {dateFormat.format(order.createdAt)}</div>
                        </div>
                        <StatusBadge status={order.status} />
                    </header>
                    {order.deliveryCode && OPEN.includes(order.status) && (
                        <div className="flex items-center justify-between gap-4 border-b bg-primary/5 px-4 py-3">
                            <div className="flex items-center gap-3">
                                <KeyRound className="h-5 w-5 shrink-0 text-primary" />
                                <p className="text-sm">
                                    <span className="font-medium">Delivery code</span>
                                    <span className="block text-xs text-muted-foreground">Read it out when your order arrives. Don&apos;t share it before then.</span>
                                </p>
                            </div>
                            <span className="rounded-lg border border-primary/20 bg-card px-3 py-1.5 font-mono text-xl font-bold tracking-[0.3em] text-primary tabular-nums" aria-label={`Delivery code ${order.deliveryCode.split("").join(" ")}`}>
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
                            {order.smallCartFeePaise > 0 && ` · small cart fee ${formatPaise(order.smallCartFeePaise)}`}
                        </div>
                        <div className="flex items-center gap-3">
                            <span className="font-bold tabular-nums">{formatPaise(order.totalPaise)}</span>
                            {order.status === "pending" && <CancelOrderButton orderId={order.id} />}
                            {order.status !== "pending" && <OrderAgainButton orderId={order.id} checkoutHref={`${shopHref}/checkout`} />}
                        </div>
                    </footer>
                </article>
            ))}
        </div>
    );
}
