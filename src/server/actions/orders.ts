"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { advanceOrderAsBroker, advanceRunAsBroker, cancelOrderAsBuyer, placeOrder } from "../orders";
import { markCreditPaid } from "../credit";
import { getReorderLines } from "../reorder";
import { addAddress, ensureRestaurant, type AddressInput } from "../profile";
import { requireDeliveryPartner, requireRole } from "../session";
import { worldOf } from "../world";
import { DomainError } from "../errors";
import { savePhone } from "../recovery";
import { getCartItems } from "../listings";
import { normalizeIndianMobile } from "@/lib/phone";
import { isSampleUser } from "@/lib/demo";
import { run } from "./run";

interface CheckoutInput {
    items: { listingId: string; quantity: number }[];
    deliveryAddressId: string;
    deliverySlotId?: string;
    notes?: string;
    /** The buyer's mobile number, for the delivery partner and to find the account if they forget their email. */
    phone?: string;
    /** The total on screen when they tapped, so nobody pays a price they didn't see. */
    expectedTotalPaise?: number;
}

/** Places the signed-in buyer's order. Who is buying, and at which price, is decided here, never by the browser. */
export async function placeOrderAction(input: CheckoutInput) {
    const user = await requireRole(["restaurant", "customer"], "/");
    return run(async () => {
        // The sample accounts are shared, so nothing a visitor types there is asked for or kept.
        const sample = isSampleUser(user.id);
        if (!sample && !normalizeIndianMobile(input.phone)) throw new DomainError("invalid_input", "Enter a 10-digit mobile number, like 98480 12345.");
        const isRestaurant = user.role === "restaurant";
        const restaurant = isRestaurant ? await ensureRestaurant(db, user.id, user.name) : null;
        const order = await placeOrder(db, {
            buyerId: user.id,
            buyerType: isRestaurant ? "restaurant" : "household",
            restaurantId: restaurant?.id,
            deliveryAddressId: input.deliveryAddressId,
            deliverySlotId: isRestaurant ? undefined : input.deliverySlotId,
            notes: sample ? undefined : input.notes || undefined,
            // Every order is paid on delivery, whatever the browser sent.
            paymentMethod: "cash_on_delivery",
            items: input.items,
            expectedTotalPaise: input.expectedTotalPaise,
        });
        if (!sample) await savePhone(db, user.id, input.phone);
        revalidatePath(isRestaurant ? "/restaurant" : "/shop", "layout");
        revalidatePath("/broker");
        revalidatePath("/farmer");
        return { orderId: order.id };
    });
}

export async function addAddressAction(input: AddressInput) {
    const user = await requireRole(["restaurant", "customer"], "/");
    return run(async () => {
        if (isSampleUser(user.id)) throw new DomainError("not_allowed", "The sample accounts are shared, so they only use the sample addresses.");
        const { address, zone } = await addAddress(db, user.id, input);
        revalidatePath(user.role === "restaurant" ? "/restaurant/checkout" : "/shop/checkout");
        return { addressId: address.id, deliverable: zone !== null };
    });
}

/** What the items in a basket cost and how many are left right now, so an old basket never surprises anyone at checkout. */
export async function refreshCartAction(listingIds: string[]) {
    const user = await requireRole(["restaurant", "customer"], "/");
    return run(() => getCartItems(db, user.id, user.role === "restaurant" ? "restaurant" : "household", listingIds.slice(0, 50)));
}

export async function cancelOrderAction(orderId: string) {
    const user = await requireRole(["restaurant", "customer"], "/");
    return run(async () => {
        await cancelOrderAsBuyer(db, user.id, orderId);
        revalidatePath(user.role === "restaurant" ? "/restaurant" : "/shop", "layout");
        revalidatePath("/broker");
    });
}

/** One step on one order. Marking it delivered needs the 4-digit code the buyer reads out. */
export async function advanceOrderAction(orderId: string, next: "confirmed" | "out_for_delivery" | "delivered" | "cancelled", code?: string) {
    const user = await requireDeliveryPartner("/broker");
    return run(async () => {
        await advanceOrderAsBroker(db, user.id, orderId, next, code);
        refreshAfterDeliveryStep();
    });
}

/** One tap for a whole delivery day: confirm every waiting order, or send every confirmed one out. */
export async function advanceRunAction(deliveryDate: string, next: "confirmed" | "out_for_delivery") {
    const user = await requireDeliveryPartner("/broker/run");
    return run(async () => {
        const moved = await advanceRunAsBroker(db, user.id, deliveryDate, next);
        refreshAfterDeliveryStep();
        return { moved };
    });
}

function refreshAfterDeliveryStep() {
    revalidatePath("/broker", "layout");
    revalidatePath("/farmer");
    // Buyers see the new status on their list and tracking pages, and the code disappears once delivered.
    revalidatePath("/shop/orders", "layout");
    revalidatePath("/restaurant/orders", "layout");
}

/** The signed-in buyer's past order, priced for today, ready to put back in the cart. */
export async function reorderAction(orderId: string) {
    const user = await requireRole(["restaurant", "customer"], "/");
    return run(() => getReorderLines(db, user.id, orderId));
}

/** Records a restaurant's payment for an order placed before December 2026 that was still to be paid. Delivery partners and admins collect it. */
export async function markCreditPaidAction(orderId: string) {
    const user = await requireDeliveryPartner("/broker");
    return run(async () => {
        await markCreditPaid(db, [orderId], worldOf(user.id));
        revalidatePath("/broker");
        revalidatePath("/restaurant", "layout");
    });
}
