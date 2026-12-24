import { and, asc, desc, eq, inArray, lte, sql } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db/client";
import { farms, listings, orderItems, payouts } from "@/db/schema";
import { DomainError } from "./errors";
import { farmsIn, type World } from "./world";

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

/** Farmers are paid the day after delivery, like Ninjacart's next-day settlement. */
export const PAYOUT_DELAY_DAYS = 1;

/** The IST calendar date `days` after an instant, as YYYY-MM-DD. */
export function payoutDueOn(deliveredAt: Date, days = PAYOUT_DELAY_DAYS): string {
    const ist = new Date(deliveredAt.getTime() + (5 * 60 + 30) * 60 * 1000);
    ist.setUTCDate(ist.getUTCDate() + days);
    return ist.toISOString().slice(0, 10);
}

/**
 * Creates one pending payout per farm for a delivered order: the farmer's base price times quantity.
 * The margin and delivery fee stay with the platform. Safe to call twice; it won't duplicate.
 */
export async function createPayoutsForOrder(tx: Tx | Database, orderId: string, deliveredAt: Date) {
    const lines = await tx
        .select({
            farmId: listings.farmId,
            amountPaise: sql<number>`sum(${orderItems.basePricePaise} * ${orderItems.quantity})::int`,
        })
        .from(orderItems)
        .innerJoin(listings, eq(orderItems.listingId, listings.id))
        .where(eq(orderItems.orderId, orderId))
        .groupBy(listings.farmId);

    if (lines.length === 0) return [];
    const dueOn = payoutDueOn(deliveredAt);
    return tx
        .insert(payouts)
        .values(lines.map((line) => ({ farmId: line.farmId, orderId, amountPaise: line.amountPaise, dueOn })))
        .onConflictDoNothing()
        .returning();
}

/** A farmer's payouts across their farms, newest first, with what's waiting and what's been paid. */
export async function getPayoutsForFarmer(db: Database, farmerId: string) {
    const rows = await db
        .select({ payout: payouts, farmName: farms.name })
        .from(payouts)
        .innerJoin(farms, eq(payouts.farmId, farms.id))
        .where(eq(farms.ownerId, farmerId))
        .orderBy(desc(payouts.dueOn), desc(payouts.createdAt));

    const pending = rows.filter((r) => r.payout.status === "pending");
    const paid = rows.filter((r) => r.payout.status === "paid");
    return {
        rows,
        pendingPaise: pending.reduce((sum, r) => sum + r.payout.amountPaise, 0),
        paidPaise: paid.reduce((sum, r) => sum + r.payout.amountPaise, 0),
        nextDueOn: pending.map((r) => r.payout.dueOn).sort()[0] ?? null,
    };
}

/** Pending payouts in one world due on or before a date, oldest first, for whoever settles with farmers. */
export async function getDuePayouts(db: Database, onOrBefore: string, world: World) {
    return db
        .select({ payout: payouts, farmName: farms.name })
        .from(payouts)
        .innerJoin(farms, eq(payouts.farmId, farms.id))
        .where(and(eq(payouts.status, "pending"), lte(payouts.dueOn, onOrBefore), farmsIn(world)))
        .orderBy(asc(payouts.dueOn), asc(farms.name));
}

export const markPaidSchema = z.object({ reference: z.string().trim().min(3, "Add the UPI or bank reference.").max(80) });

/** Records that a payout was sent, with its UPI or bank reference. */
export async function markPayoutPaid(db: Database, payoutId: string, input: z.input<typeof markPaidSchema>, world: World, now = new Date()) {
    const { reference } = markPaidSchema.parse(input);
    const [updated] = await db
        .update(payouts)
        .set({ status: "paid", paidAt: now, reference })
        .where(
            and(
                eq(payouts.id, payoutId),
                eq(payouts.status, "pending"),
                inArray(payouts.farmId, db.select({ id: farms.id }).from(farms).where(farmsIn(world)))
            )
        )
        .returning();
    if (!updated) throw new DomainError("not_found", "That payout isn't waiting to be paid.");
    return updated;
}
