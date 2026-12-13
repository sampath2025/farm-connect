import { CheckoutForm } from "@/components/checkout/checkout-form";
import { db } from "@/db";
import { getCheckoutData } from "@/server/checkout";
import { demoAccountFor } from "@/lib/demo";
import { formatIndianMobile } from "@/lib/phone";
import { requireRole } from "@/server/session";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
    const user = await requireRole(["customer"], "/shop/checkout");
    const { addresses, slotsByZone } = await getCheckoutData(db, user.id, true);

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Checkout</h2>
                <p className="text-sm sm:text-base text-muted-foreground">Choose where and when to deliver.</p>
            </div>
            <CheckoutForm
                buyerType="household"
                addresses={addresses}
                slotsByZone={slotsByZone}
                shopHref="/shop"
                ordersHref="/shop/orders"
                savedPhone={demoAccountFor(user.email) ? "" : formatIndianMobile(user.phone)}
            />
        </div>
    );
}
