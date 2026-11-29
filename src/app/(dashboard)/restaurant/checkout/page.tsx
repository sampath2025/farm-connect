import { CheckoutForm } from "@/components/checkout/checkout-form";
import { db } from "@/db";
import { getCheckoutData } from "@/server/checkout";
import { requireRole } from "@/server/session";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
    const user = await requireRole(["restaurant"], "/restaurant/checkout");
    const { addresses, slotsByZone } = await getCheckoutData(db, user.id, false);

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Checkout</h2>
                <p className="text-sm sm:text-base text-muted-foreground">Bulk delivery on the partner route is included.</p>
            </div>
            <CheckoutForm
                buyerType="restaurant"
                addresses={addresses}
                slotsByZone={slotsByZone}
                shopHref="/restaurant"
                ordersHref="/restaurant/orders"
            />
        </div>
    );
}
