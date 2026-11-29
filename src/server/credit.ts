import { and, asc, eq, inArray, lt, ne, sql } from "drizzle-orm";
import type { Database } from "@/db/client";
import { orders, restaurants } from "@/db/schema";
import { DomainError } from "./errors";

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

/** Restaurants pay pay-later orders within a week, like Udaan's and Local Line's trade terms. */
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

async function outstandingPaise(db: Tx | Database, restaurantId: string) {
    const [row] = await db
        .select({ total: sql<number>`coalesce(sum(${orders.totalPaise}), 0)::int` })
        .from(orders)
        .where(unpaidCredit(restaurantId));
    return row?.total ?? 0;
}

/**
 * Throws unless the restaurant has room for another pay-later order of this size
 * and nothing overdue. Call inside the order's transaction.
 */
export async function assertCreditAvailable(tx: Tx, restaurantId: string, amountPaise: number, today: string) {
    // Lock the restaurant row so two pay-later orders placed at once can't both use the same headroom.
    const [restaurant] = await tx
        .select({ limit: restaurants.creditLimitPaise })
        .from(restaurants)
        .where(eq(restaurants.id, restaurantId))
        .for("update");
    if (!restaurant || restaurant.limit === 0) {
        throw new DomainError("credit_unavailable", "Pay later isn't available for this restaurant.");
    }

    const [overdue] = await tx
        .select({ id: orders.id })
        .from(orders)
        .where(and(unpaidCredit(restaurantId), lt(orders.paymentDueOn, today)))
        .limit(1);
    if (overdue) {
        throw new DomainError("credit_unavailable", "Settle your overdue pay-later orders to use pay later again.");
    }

    const outstanding = await outstandingPaise(tx, restaurantId);
    if (outstanding + amountPaise > restaurant.limit) {
        const left = Math.max(0, restaurant.limit - outstanding);
        throw new DomainError("credit_unavailable", `This order is over your pay-later limit. You have ₹${Math.floor(left / 100)} left.`);
    }
}

/** A restaurant's limit, what it owes, what's left and its unpaid orders, oldest due first. */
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

/** Every unpaid pay-later order across restaurants, for whoever collects payments. */
export async function getCreditReceivables(db: Database) {
    return db
        .select({ order: orders, restaurantName: restaurants.name })
        .from(orders)
        .innerJoin(restaurants, eq(orders.restaurantId, restaurants.id))
        .where(and(eq(orders.paymentMethod, "credit"), eq(orders.paymentStatus, "unpaid"), ne(orders.status, "cancelled")))
        .orderBy(asc(orders.paymentDueOn), asc(restaurants.name));
}

/** Records that a restaurant paid for one or more of its pay-later orders. */
export async function markCreditPaid(db: Database, orderIds: string[], now = new Date()) {
    if (orderIds.length === 0) return [];
    const updated = await db
        .update(orders)
        .set({ paymentStatus: "paid", paidAt: now })
        .where(and(inArray(orders.id, orderIds), eq(orders.paymentMethod, "credit"), eq(orders.paymentStatus, "unpaid")))
        .returning({ id: orders.id });
    if (updated.length === 0) throw new DomainError("not_found", "Those orders aren't waiting for payment.");
    return updated;
}
