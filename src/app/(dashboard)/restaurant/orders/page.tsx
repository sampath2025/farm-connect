import { OrdersList } from "@/components/orders/orders-list";
import { db } from "@/db";
import { getOrdersForBuyer } from "@/server/orders";
import { requireRole } from "@/server/session";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
    const user = await requireRole(["restaurant"], "/restaurant/orders");
    const orders = await getOrdersForBuyer(db, user.id);

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Your orders</h2>
                <p className="text-sm sm:text-base text-muted-foreground">Track deliveries and cancel an order before it&apos;s confirmed.</p>
            </div>
            <OrdersList orders={orders} shopHref="/restaurant" />
        </div>
    );
}
