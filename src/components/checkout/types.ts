export interface CheckoutAddress {
    id: string;
    label: string;
    summary: string;
    zone: { id: string; name: string; deliveryFeePaise: number; freeDeliveryAbovePaise: number | null } | null;
}

export interface CheckoutSlot {
    id: string;
    startsAt: string;
    endsAt: string;
    spotsLeft: number;
}

/** A town we deliver to and its PIN codes. */
export interface ServedArea {
    city: string;
    pincodes: string[];
}
