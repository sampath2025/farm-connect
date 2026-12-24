import { and, asc, eq, inArray, ne } from "drizzle-orm";
import type { Database } from "@/db/client";
import { orders, restaurants } from "@/db/schema";
import { DomainError } from "./errors";
import { ordersIn, type World } from "./world";

/**
 * Pay later was retired in Dec 2026: no new order can use it. What's left here lets restaurants see, and
 * delivery partners collect, pay-later orders placed before then, which were due within this many days.
 */
export const CREDIT_TERM_DAYS = 7;

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

/** The IST calendar date `days` after an instant, as YYYY-MM-DD. */
export function creditDueOn(placedAt: Date, days = CREDIT_TERM_DAYS): string {
    const ist = new Date(placedAt.getTime() + IST_OFFSET_MS);
    ist.setUTCDate(ist.getUTCDate() + days);
    return ist.toISOString().slice(0, 10);
}

/** Pay-later orders a restaurant hasn't paid for yet, cancelled ones aside. */
function unpaidCredit(restaurantId: string) {
    return and(
        eq(orders.restaurantId, restaurantId),
        eq(orders.paymentMethod, "credit"),
        eq(orders.paymentStatus, "unpaid"),
        ne(orders.status, "cancelled")
    );
}

/** What a restaurant still owes for earlier pay-later orders, oldest due first. */
export async function getCreditSummary(db: Database, restaurantId: string, today: string) {
    const [restaurant] = await db
        .select({ limit: restaurants.creditLimitPaise })
        .from(restaurants)
        .where(eq(restaurants.id, restaurantId));
    if (!restaurant) throw new DomainError("not_found", "Restaurant not found.");

    const unpaid = await db
        .select({ id: orders.id, totalPaise: orders.totalPaise, paymentDueOn: orders.paymentDueOn, createdAt: orders.createdAt })
        .from(orders)
        .where(unpaidCredit(restaurantId))
        .orderBy(asc(orders.paymentDueOn), asc(orders.createdAt));

    const outstandingPaise = unpaid.reduce((sum, o) => sum + o.totalPaise, 0);
    const overdue = unpaid.filter((o) => o.paymentDueOn !== null && o.paymentDueOn < today);
    return {
        limitPaise: restaurant.limit,
        outstandingPaise,
        availablePaise: overdue.length > 0 ? 0 : Math.max(0, restaurant.limit - outstandingPaise),
        overduePaise: overdue.reduce((sum, o) => sum + o.totalPaise, 0),
        nextDueOn: unpaid[0]?.paymentDueOn ?? null,
        unpaid,
    };
}

/** Every earlier pay-later order in one world still unpaid, for whoever collects payments. */
export async function getCreditReceivables(db: Database, world: World) {
    return db
        .select({ order: orders, restaurantName: restaurants.name })
        .from(orders)
        .innerJoin(restaurants, eq(orders.restaurantId, restaurants.id))
        .where(and(eq(orders.paymentMethod, "credit"), eq(orders.paymentStatus, "unpaid"), ne(orders.status, "cancelled"), ordersIn(world)))
        .orderBy(asc(orders.paymentDueOn), asc(restaurants.name));
}

/** Records that a restaurant paid for one or more of its pay-later orders. */
export async function markCreditPaid(db: Database, orderIds: string[], world: World, now = new Date()) {
    if (orderIds.length === 0) return [];
    const updated = await db
        .update(orders)
        .set({ paymentStatus: "paid", paidAt: now })
        .where(and(inArray(orders.id, orderIds), eq(orders.paymentMethod, "credit"), eq(orders.paymentStatus, "unpaid"), ordersIn(world)))
        .returning({ id: orders.id });
    if (updated.length === 0) throw new DomainError("not_found", "Those orders aren't waiting for payment.");
    return updated;
}
