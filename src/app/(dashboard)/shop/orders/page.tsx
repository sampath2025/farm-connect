import { OrdersList } from "@/components/orders/orders-list";
import { db } from "@/db";
import { getOrdersForBuyer } from "@/server/orders";
import { requireRole } from "@/server/session";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
    const user = await requireRole(["customer"], "/shop/orders");
    const orders = await getOrdersForBuyer(db, user.id);

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Your orders</h1>
                <p className="text-sm sm:text-base text-muted-foreground">Follow a delivery, or cancel free of charge until it&apos;s confirmed.</p>
            </div>
            <OrdersList orders={orders} shopHref="/shop" />
        </div>
    );
}
