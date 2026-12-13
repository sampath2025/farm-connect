"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { advanceOrderAsBroker, advanceRunAsBroker, cancelOrderAsBuyer, placeOrder } from "../orders";
import { markCreditPaid } from "../credit";
import { getReorderLines } from "../reorder";
import { addAddress, ensureRestaurant, type AddressInput } from "../profile";
import { requireRole } from "../session";
import { DomainError } from "../errors";
import { savePhone } from "../recovery";
import { normalizeIndianMobile } from "@/lib/phone";
import { demoAccountFor } from "@/lib/demo";
import { run } from "./run";

interface CheckoutInput {
    items: { listingId: string; quantity: number }[];
    deliveryAddressId: string;
    deliverySlotId?: string;
    notes?: string;
    paymentMethod?: "cash_on_delivery" | "credit";
    /** The buyer's mobile number, for the delivery partner and to find the account if they forget their email. */
    phone?: string;
}

/** Places the signed-in buyer's order. Who is buying, and at which price, is decided here, never by the browser. */
export async function placeOrderAction(input: CheckoutInput) {
    const user = await requireRole(["restaurant", "customer"], "/");
    return run(async () => {
        if (!normalizeIndianMobile(input.phone)) throw new DomainError("invalid_input", "Enter a 10-digit mobile number, like 98480 12345.");
        const isRestaurant = user.role === "restaurant";
        const restaurant = isRestaurant ? await ensureRestaurant(db, user.id, user.name) : null;
        const order = await placeOrder(db, {
            buyerId: user.id,
            buyerType: isRestaurant ? "restaurant" : "household",
            restaurantId: restaurant?.id,
            deliveryAddressId: input.deliveryAddressId,
            deliverySlotId: isRestaurant ? undefined : input.deliverySlotId,
            notes: input.notes || undefined,
            // Only restaurants get pay later; everyone else pays on delivery whatever the browser sent.
            paymentMethod: isRestaurant && input.paymentMethod === "credit" ? "credit" : "cash_on_delivery",
            items: input.items,
        });
        // The shared demo accounts never keep a number, so one visitor's number isn't shown to the next.
        if (!demoAccountFor(user.email)) await savePhone(db, user.id, input.phone);
        revalidatePath(isRestaurant ? "/restaurant" : "/shop", "layout");
        revalidatePath("/broker");
        revalidatePath("/farmer");
        return { orderId: order.id };
    });
}

export async function addAddressAction(input: AddressInput) {
    const user = await requireRole(["restaurant", "customer"], "/");
    return run(async () => {
        const { address, zone } = await addAddress(db, user.id, input);
        revalidatePath(user.role === "restaurant" ? "/restaurant/checkout" : "/shop/checkout");
        return { addressId: address.id, deliverable: zone !== null };
    });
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
    const user = await requireRole(["broker"], "/broker");
    return run(async () => {
        await advanceOrderAsBroker(db, user.id, orderId, next, code);
        refreshAfterDeliveryStep();
    });
}

/** One tap for a whole delivery day: confirm every waiting order, or send every confirmed one out. */
export async function advanceRunAction(deliveryDate: string, next: "confirmed" | "out_for_delivery") {
    const user = await requireRole(["broker"], "/broker/run");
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

/** Records a restaurant's payment for a pay-later order. Delivery partners and admins collect it. */
export async function markCreditPaidAction(orderId: string) {
    await requireRole(["broker"], "/broker");
    return run(async () => {
        await markCreditPaid(db, [orderId]);
        revalidatePath("/broker");
        revalidatePath("/restaurant", "layout");
    });
}
