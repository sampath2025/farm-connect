import { CreditSummary } from "@/components/credit/credit-summary";
import { OrdersList } from "@/components/orders/orders-list";
import { db } from "@/db";
import { creditDueOn, getCreditSummary } from "@/server/credit";
import { getOrdersForBuyer } from "@/server/orders";
import { getRestaurantForOwner } from "@/server/profile";
import { requireRole } from "@/server/session";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
    const user = await requireRole(["restaurant"], "/restaurant/orders");
    const [orders, restaurant] = await Promise.all([getOrdersForBuyer(db, user.id), getRestaurantForOwner(db, user.id)]);
    const credit = restaurant ? await getCreditSummary(db, restaurant.id, creditDueOn(new Date(), 0)) : null;

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Your orders</h1>
                <p className="text-sm sm:text-base text-muted-foreground">Follow a delivery, or cancel free of charge until it&apos;s confirmed.</p>
            </div>
            {credit && credit.unpaid.length > 0 && <CreditSummary summary={credit} />}
            <OrdersList orders={orders} shopHref="/restaurant" />
        </div>
    );
}
