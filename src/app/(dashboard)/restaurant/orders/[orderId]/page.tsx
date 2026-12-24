import { OrderTracking } from "@/components/orders/order-tracking";
import { db } from "@/db";
import { getOrderForBuyer } from "@/server/orders";
import { requireRole } from "@/server/session";

export const dynamic = "force-dynamic";

export default async function TrackOrderPage({ params, searchParams }: { params: Promise<{ orderId: string }>; searchParams: Promise<{ new?: string }> }) {
    const [{ orderId }, { new: isNew }] = await Promise.all([params, searchParams]);
    const user = await requireRole(["restaurant"], `/restaurant/orders/${encodeURIComponent(orderId)}`);
    const order = await getOrderForBuyer(db, user.id, orderId);
    return <OrderTracking order={order} ordersHref="/restaurant/orders" shopHref="/restaurant" justPlaced={isNew === "1"} />;
}
