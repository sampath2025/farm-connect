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
    totalPaise: number;
}

/** The delivery fee for an order subtotal: none for restaurants, the zone's fee for households below its threshold. */
export function deliveryFeeFor(subtotalPaise: number, buyerType: BuyerType, zone?: DeliveryFeeRule | null): number {
    if (buyerType !== "household" || !zone) return 0;
    const free = zone.freeDeliveryAbovePaise != null && subtotalPaise >= zone.freeDeliveryAbovePaise;
    return free ? 0 : zone.deliveryFeePaise;
}

/** Restaurants get bulk-route delivery included; households pay their zone's fee unless over its threshold. */
export function priceOrder(lines: PricedLine[], buyerType: BuyerType, zone?: DeliveryFeeRule | null): OrderTotals {
    let subtotalPaise = 0;
    let marginPaise = 0;
    for (const line of lines) {
        const unit = unitPricePaise(line.basePricePaise, buyerType);
        subtotalPaise += unit * line.quantity;
        marginPaise += (unit - line.basePricePaise) * line.quantity;
    }

    const deliveryFeePaise = deliveryFeeFor(subtotalPaise, buyerType, zone);
    return { subtotalPaise, marginPaise, deliveryFeePaise, totalPaise: subtotalPaise + deliveryFeePaise };
}

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

export function formatPaise(paise: number): string {
    return inr.format(paise / 100);
}
