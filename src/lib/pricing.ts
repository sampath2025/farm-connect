export type BuyerType = "restaurant" | "household";

/**
 * Broker margin added on top of the farmer's base price.
 * Both buyer types use the prototype's 15% today; they are separate so they can diverge.
 */
export const MARGIN_RATE: Record<BuyerType, number> = {
    restaurant: 0.15,
    household: 0.15,
};

export function unitPricePaise(basePricePaise: number, buyerType: BuyerType): number {
    return Math.round(basePricePaise * (1 + MARGIN_RATE[buyerType]));
}

/** Price per kilogram for a product sold in bags of `packSizeKg`, rounded to the paisa. */
export function pricePerKgPaise(pricePaise: number, packSizeKg: number): number {
    return Math.round(pricePaise / packSizeKg);
}

export interface PricedLine {
    basePricePaise: number;
    quantity: number;
}

export interface DeliveryFeeRule {
    deliveryFeePaise: number;
    freeDeliveryAbovePaise: number | null;
}

export interface OrderTotals {
    subtotalPaise: number;
    marginPaise: number;
    deliveryFeePaise: number;
    smallCartFeePaise: number;
    totalPaise: number;
}

/**
 * Home orders under ₹199 pay a ₹25 small-cart fee, like Zepto's handling fee and Blinkit's
 * small-cart fee. It keeps tiny orders from costing more to pick and deliver than they earn.
 */
export const SMALL_CART = { belowPaise: 19_900, feePaise: 2_500 } as const;

/** The small-cart fee for an order subtotal: households only, below the threshold. */
export function smallCartFeeFor(subtotalPaise: number, buyerType: BuyerType): number {
    return buyerType === "household" && subtotalPaise < SMALL_CART.belowPaise ? SMALL_CART.feePaise : 0;
}

/** The delivery fee for an order subtotal: none for restaurants, the zone's fee for households below its threshold. */
export function deliveryFeeFor(subtotalPaise: number, buyerType: BuyerType, zone?: DeliveryFeeRule | null): number {
    if (buyerType !== "household" || !zone) return 0;
    const free = zone.freeDeliveryAbovePaise != null && subtotalPaise >= zone.freeDeliveryAbovePaise;
    return free ? 0 : zone.deliveryFeePaise;
}

/**
 * Restaurants get bulk-route delivery included. Households pay their zone's fee unless over its
 * threshold, plus the small-cart fee on tiny orders.
 */
export function priceOrder(lines: PricedLine[], buyerType: BuyerType, zone?: DeliveryFeeRule | null): OrderTotals {
    let subtotalPaise = 0;
    let marginPaise = 0;
    for (const line of lines) {
        const unit = unitPricePaise(line.basePricePaise, buyerType);
        subtotalPaise += unit * line.quantity;
        marginPaise += (unit - line.basePricePaise) * line.quantity;
    }

    const deliveryFeePaise = deliveryFeeFor(subtotalPaise, buyerType, zone);
    const smallCartFeePaise = smallCartFeeFor(subtotalPaise, buyerType);
    return {
        subtotalPaise,
        marginPaise,
        deliveryFeePaise,
        smallCartFeePaise,
        totalPaise: subtotalPaise + deliveryFeePaise + smallCartFeePaise,
    };
}

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

export function formatPaise(paise: number): string {
    return inr.format(paise / 100);
}
