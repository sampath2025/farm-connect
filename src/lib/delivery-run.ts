/**
 * Turns one day's orders into a delivery partner's run: farm pickups first, then the drops grouped
 * by delivery window (the restaurants' morning route, then each home-delivery slot).
 */

export type RunStatus = "pending" | "confirmed" | "out_for_delivery" | "delivered";

export type RunOrder = {
    id: string;
    status: RunStatus | "cancelled";
    buyerType: "restaurant" | "household";
    deliveryAddress: { label: string; line1: string; city: string; pincode: string };
    deliverySlot: { id: string; startsAt: Date; endsAt: Date } | null;
    items: {
        id: string;
        quantity: number;
        listing: {
            id: string;
            title: string;
            product: { unit: string };
            farm: { id: string; name: string; district: string; address: { line1: string; city: string; pincode: string } | null };
        };
    }[];
};

export type Pickup = {
    farmId: string;
    farmName: string;
    district: string;
    address: string | null;
    items: { listingId: string; title: string; unit: string; quantity: number }[];
    orderCount: number;
    /** True once every order with this farm's produce is on the road or delivered. */
    collected: boolean;
};

export type DropWindow<T extends RunOrder> = {
    key: string;
    label: string;
    drops: T[];
    remaining: number;
};

const ON_BOARD: RunOrder["status"][] = ["out_for_delivery", "delivered"];

// The order drops are worked in a window: what's on board first, then what still needs a step, delivered last.
const DROP_ORDER: Record<RunOrder["status"], number> = { out_for_delivery: 0, confirmed: 1, pending: 2, delivered: 3, cancelled: 4 };

const timeFormat = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

export function windowLabel(slot: { startsAt: Date; endsAt: Date } | null): string {
    if (!slot) return "Morning route · restaurants";
    return `${timeFormat.format(slot.startsAt)} to ${timeFormat.format(slot.endsAt)} · homes`;
}

export function buildRun<T extends RunOrder>(orders: T[]) {
    const live = orders.filter((order) => order.status !== "cancelled");

    const farms = new Map<string, Pickup & { orderIds: Set<string>; onBoard: boolean[] }>();
    for (const order of live) {
        for (const item of order.items) {
            const { farm } = item.listing;
            const entry =
                farms.get(farm.id) ??
                ({
                    farmId: farm.id,
                    farmName: farm.name,
                    district: farm.district,
                    address: farm.address ? `${farm.address.line1}, ${farm.address.city} ${farm.address.pincode}` : null,
                    items: [],
                    orderCount: 0,
                    collected: false,
                    orderIds: new Set<string>(),
                    onBoard: [],
                } satisfies Pickup & { orderIds: Set<string>; onBoard: boolean[] });
            const line = entry.items.find((existing) => existing.listingId === item.listing.id);
            if (line) line.quantity += item.quantity;
            else entry.items.push({ listingId: item.listing.id, title: item.listing.title, unit: item.listing.product.unit, quantity: item.quantity });
            if (!entry.orderIds.has(order.id)) {
                entry.orderIds.add(order.id);
                entry.onBoard.push(ON_BOARD.includes(order.status));
            }
            farms.set(farm.id, entry);
        }
    }
    const pickups: Pickup[] = [...farms.values()]
        .map(({ orderIds, onBoard, ...pickup }) => ({
            ...pickup,
            items: pickup.items.sort((a, b) => a.title.localeCompare(b.title)),
            orderCount: orderIds.size,
            collected: onBoard.every(Boolean),
        }))
        // Farms still to visit first.
        .sort((a, b) => Number(a.collected) - Number(b.collected) || a.farmName.localeCompare(b.farmName));

    const windows = new Map<string, DropWindow<T> & { sortAt: number }>();
    for (const order of live) {
        const key = order.deliverySlot ? `slot:${order.deliverySlot.id}` : "route";
        const entry = windows.get(key) ?? {
            key,
            label: windowLabel(order.deliverySlot),
            drops: [],
            remaining: 0,
            // The morning route leaves before the first home slot.
            sortAt: order.deliverySlot ? order.deliverySlot.startsAt.getTime() : Number.NEGATIVE_INFINITY,
        };
        entry.drops.push(order);
        if (order.status !== "delivered") entry.remaining += 1;
        windows.set(key, entry);
    }
    const drops = [...windows.values()]
        .sort((a, b) => a.sortAt - b.sortAt)
        .map(({ key, label, remaining, drops: windowDrops }) => ({
            key,
            label,
            remaining,
            drops: windowDrops.sort(
                (a, b) => DROP_ORDER[a.status] - DROP_ORDER[b.status] || a.deliveryAddress.pincode.localeCompare(b.deliveryAddress.pincode)
            ),
        }));

    const count = (status: RunStatus) => live.filter((order) => order.status === status).length;
    return {
        pickups,
        drops,
        counts: {
            total: live.length,
            pending: count("pending"),
            confirmed: count("confirmed"),
            outForDelivery: count("out_for_delivery"),
            delivered: count("delivered"),
        },
    };
}

const PLURAL: Record<string, string> = { bunch: "bunches", bag: "bags", piece: "pieces", case: "cases", box: "boxes" };

/** "16 kg", "2 dozen", "3 bunches". */
export function formatQuantity(quantity: number, unit: string): string {
    return `${quantity} ${quantity === 1 ? unit : (PLURAL[unit] ?? unit)}`;
}

/**
 * The day the run screen opens on: the one asked for, else today if it has orders, else the next
 * day with open orders, else today. Days before today only show while they still have open orders.
 */
export function pickRunDate(today: string, requested: string | undefined, days: { date: string | null; open: number }[]): string {
    const valid = /^\d{4}-\d{2}-\d{2}$/;
    if (requested && valid.test(requested)) return requested;
    const withOrders = days.filter((day): day is { date: string; open: number } => day.date !== null && day.open > 0).map((day) => day.date);
    if (withOrders.includes(today)) return today;
    return withOrders.find((date) => date > today) ?? withOrders[0] ?? today;
}
