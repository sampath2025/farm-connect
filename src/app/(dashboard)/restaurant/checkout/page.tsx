import { CheckoutForm } from "@/components/checkout/checkout-form";
import { db } from "@/db";
import { describeDeliveryDate, nextRouteDate } from "@/lib/delivery-date";
import { isSampleUser } from "@/lib/demo";
import { formatIndianMobile } from "@/lib/phone";
import { getCheckoutData } from "@/server/checkout";
import { deliveryIsOpen } from "@/server/partners";
import { getServedAreas } from "@/server/profile";
import { requireRole } from "@/server/session";
import { worldOf } from "@/server/world";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
    const user = await requireRole(["restaurant"], "/restaurant/checkout");
    const sample = isSampleUser(user.id);
    const [{ addresses, slotsByZone }, areas, open] = await Promise.all([getCheckoutData(db, user.id, false), getServedAreas(db), deliveryIsOpen(db, worldOf(user.id))]);
    const now = new Date();
    const routeDate = nextRouteDate(now);

    return (
        <div className="space-y-5">
            <div>
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Checkout</h1>
                <p className="mt-1 text-sm text-muted-foreground sm:text-base">Arrives {describeDeliveryDate(routeDate, now)} morning. Orders close at 10 pm the evening before.</p>
            </div>
            <CheckoutForm
                buyerType="restaurant"
                addresses={addresses}
                slotsByZone={slotsByZone}
                areas={areas}
                shopHref="/restaurant"
                ordersHref="/restaurant/orders"
                savedPhone={sample ? "" : formatIndianMobile(user.phone)}
                routeDate={routeDate}
                sample={sample}
                open={open}
            />
        </div>
    );
}
