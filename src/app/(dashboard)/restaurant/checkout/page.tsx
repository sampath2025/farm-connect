import { CheckoutForm } from "@/components/checkout/checkout-form";
import { db } from "@/db";
import { CUTOFF_HOUR_IST, describeDeliveryDate, nextRouteDate } from "@/lib/delivery-date";
import { getCheckoutData } from "@/server/checkout";
import { demoAccountFor } from "@/lib/demo";
import { formatIndianMobile } from "@/lib/phone";
import { requireRole } from "@/server/session";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
    const user = await requireRole(["restaurant"], "/restaurant/checkout");
    const now = new Date();
    const { addresses, slotsByZone } = await getCheckoutData(db, user.id, false);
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
            />
        </div>
    );
}
