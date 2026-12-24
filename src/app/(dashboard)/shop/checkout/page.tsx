import { CheckoutForm } from "@/components/checkout/checkout-form";
import { db } from "@/db";
import { isSampleUser } from "@/lib/demo";
import { formatIndianMobile } from "@/lib/phone";
import { getCheckoutData } from "@/server/checkout";
import { deliveryIsOpen } from "@/server/partners";
import { getServedAreas } from "@/server/profile";
import { requireRole } from "@/server/session";
import { worldOf } from "@/server/world";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
    const user = await requireRole(["customer"], "/shop/checkout");
    const sample = isSampleUser(user.id);
    const [{ addresses, slotsByZone }, areas, open] = await Promise.all([getCheckoutData(db, user.id, true), getServedAreas(db), deliveryIsOpen(db, worldOf(user.id))]);

    return (
        <div className="space-y-5">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Checkout</h1>
            <CheckoutForm
                buyerType="household"
                addresses={addresses}
                slotsByZone={slotsByZone}
                areas={areas}
                shopHref="/shop"
                ordersHref="/shop/orders"
                savedPhone={sample ? "" : formatIndianMobile(user.phone)}
                sample={sample}
                open={open}
            />
        </div>
    );
}
