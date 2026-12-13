import { CheckoutForm } from "@/components/checkout/checkout-form";
import { db } from "@/db";
import { CUTOFF_HOUR_IST, describeDeliveryDate, nextRouteDate } from "@/lib/delivery-date";
import { getCheckoutData } from "@/server/checkout";
import { creditDueOn, getCreditSummary } from "@/server/credit";
import { getRestaurantForOwner } from "@/server/profile";
import { demoAccountFor } from "@/lib/demo";
import { formatIndianMobile } from "@/lib/phone";
import { requireRole } from "@/server/session";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
    const user = await requireRole(["restaurant"], "/restaurant/checkout");
    const now = new Date();
    const [{ addresses, slotsByZone }, restaurant] = await Promise.all([getCheckoutData(db, user.id, false), getRestaurantForOwner(db, user.id)]);
    const summary = restaurant ? await getCreditSummary(db, restaurant.id, creditDueOn(now, 0)) : null;
    const credit =
        summary && summary.limitPaise > 0
            ? { availablePaise: summary.availablePaise, overdue: summary.overduePaise > 0, dueOn: creditDueOn(now) }
            : undefined;
    const routeDate = nextRouteDate(now);

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Checkout</h2>
                <p className="text-sm sm:text-base text-muted-foreground">
                    Arrives {describeDeliveryDate(routeDate)} morning on the delivery route, included in the price. Orders close at{" "}
                    {CUTOFF_HOUR_IST - 12} pm the night before.
                </p>
            </div>
            <CheckoutForm
                buyerType="restaurant"
                addresses={addresses}
                slotsByZone={slotsByZone}
                shopHref="/restaurant"
                ordersHref="/restaurant/orders"
                savedPhone={demoAccountFor(user.email) ? "" : formatIndianMobile(user.phone)}
                credit={credit}
            />
        </div>
    );
}
