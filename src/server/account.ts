import { and, eq, inArray, isNotNull, ne, notInArray, or } from "drizzle-orm";
import type { Database } from "@/db/client";
import {
    accounts,
    addresses,
    deliveries,
    farmBlocks,
    farms,
    listingReports,
    listings,
    orderEvents,
    orderItems,
    orders,
    payouts,
    recoveryCodes,
    restaurants,
    sessions,
    signInLockouts,
    supportMessages,
    users,
    verifications,
} from "@/db/schema";
import { isSampleUser } from "@/lib/demo";
import { TERMS_VERSION } from "@/lib/terms";
import { DomainError } from "./errors";

/** Records that someone agreed to today's terms, for accounts made before there were any. */
export async function acceptTerms(db: Database, userId: string, now = new Date()) {
    await db.update(users).set({ termsVersion: TERMS_VERSION, termsAcceptedAt: now }).where(eq(users.id, userId));
}

const OPEN_STATUSES = ["pending", "confirmed", "out_for_delivery"] as const;

/**
 * Deletes a user's account, as Google Play requires for apps where people can sign up.
 *
 * Someone with no orders is removed completely. Someone with order history is anonymised instead:
 * their name, email, phone, saved addresses and sign-in are removed, and the orders stay without
 * them, because farmers' payouts and delivery records depend on those orders.
 */
export async function deleteAccount(db: Database, userId: string) {
    if (isSampleUser(userId)) {
        throw new DomainError("forbidden", "The sample accounts are shared with every visitor, so they can't be deleted. Sign up for your own account to try it.");
    }
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    if (!user) throw new DomainError("not_found", "That account doesn't exist.");

    const farmIds = (await db.select({ id: farms.id }).from(farms).where(eq(farms.ownerId, userId))).map((f) => f.id);
    const listingIds = farmIds.length
        ? (await db.select({ id: listings.id }).from(listings).where(inArray(listings.farmId, farmIds))).map((l) => l.id)
        : [];

    // Orders still on their way would be left with nobody to deliver, receive or be paid for them.
    const [openAsBuyer] = await db
        .select({ id: orders.id })
        .from(orders)
        .where(and(eq(orders.buyerId, userId), inArray(orders.status, [...OPEN_STATUSES])))
        .limit(1);
    if (openAsBuyer) {
        throw new DomainError("account_in_use", "You have orders that haven't been delivered yet. Cancel them or wait until they arrive, then delete your account.");
    }
    if (listingIds.length) {
        const [openForFarm] = await db
            .select({ id: orders.id })
            .from(orders)
            .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
            .where(and(inArray(orderItems.listingId, listingIds), inArray(orders.status, [...OPEN_STATUSES])))
            .limit(1);
        if (openForFarm) {
            throw new DomainError("account_in_use", "Orders for your produce are still on their way. Delete your account once they're delivered.");
        }
    }
    const [openDelivery] = await db
        .select({ id: deliveries.id })
        .from(deliveries)
        .innerJoin(orders, eq(orders.id, deliveries.orderId))
        .where(and(eq(deliveries.brokerId, userId), inArray(orders.status, [...OPEN_STATUSES])))
        .limit(1);
    if (openDelivery) {
        throw new DomainError("account_in_use", "You have deliveries still to finish. Delete your account once they're done.");
    }
    const [unpaid] = await db
        .select({ id: orders.id })
        .from(orders)
        .where(and(eq(orders.buyerId, userId), eq(orders.paymentMethod, "credit"), eq(orders.paymentStatus, "unpaid"), ne(orders.status, "cancelled")))
        .limit(1);
    if (unpaid) {
        throw new DomainError("account_in_use", "You still have an earlier order to pay for. Settle it first, then delete your account.");
    }

    const hasHistory = await hasOrderHistory(db, userId, farmIds, listingIds);

    await db.transaction(async (tx) => {
        await tx.delete(verifications).where(eq(verifications.identifier, user.email));
        await tx.delete(signInLockouts).where(inArray(signInLockouts.email, [user.email, `recovery:${user.email}`]));
        await tx.delete(supportMessages).where(or(eq(supportMessages.userId, userId), eq(supportMessages.email, user.email)));
        if (!hasHistory) {
            // Sessions, sign-in, addresses, farms, listings and restaurants all go with the user row.
            await tx.delete(users).where(eq(users.id, userId));
            return;
        }

        await tx.delete(sessions).where(eq(sessions.userId, userId));
        await tx.delete(accounts).where(eq(accounts.userId, userId));
        await tx.delete(recoveryCodes).where(eq(recoveryCodes.userId, userId));
        await tx.delete(farmBlocks).where(eq(farmBlocks.userId, userId));
        await tx.delete(listingReports).where(eq(listingReports.reporterId, userId));
        await tx
            .update(users)
            .set({
                name: "Deleted account",
                email: `deleted-${userId}@deleted.invalid`,
                emailVerified: false,
                phone: null,
                image: null,
                partnerApprovedAt: null,
                updatedAt: new Date(),
            })
            .where(eq(users.id, userId));

        if (farmIds.length) {
            await tx.update(listings).set({ status: "expired", description: null }).where(inArray(listings.farmId, farmIds));
            await tx.update(farms).set({ name: "Closed farm", description: null, addressId: null }).where(inArray(farms.id, farmIds));
        }
        await tx.update(restaurants).set({ name: "Closed restaurant", cuisine: null, addressId: null }).where(eq(restaurants.ownerId, userId));
        await tx.update(orders).set({ notes: null, deliveryCode: null }).where(eq(orders.buyerId, userId));

        // Addresses on past orders keep only the area (city and PIN code). The rest are deleted.
        const usedAddressIds = (await tx.select({ id: orders.deliveryAddressId }).from(orders).where(eq(orders.buyerId, userId))).map((o) => o.id);
        await tx
            .delete(addresses)
            .where(usedAddressIds.length ? and(eq(addresses.userId, userId), notInArray(addresses.id, usedAddressIds)) : eq(addresses.userId, userId));
        if (usedAddressIds.length) {
            await tx
                .update(addresses)
                .set({ label: "Removed", line1: "Address removed", line2: null, latitude: null, longitude: null })
                .where(inArray(addresses.id, usedAddressIds));
        }
    });

    return { anonymised: hasHistory };
}

/** Whether any order, delivery, status change or payout points at this user or their farm. */
async function hasOrderHistory(db: Database, userId: string, farmIds: string[], listingIds: string[]) {
    const checks: PromiseLike<{ id: string }[]>[] = [
        db.select({ id: orders.id }).from(orders).where(eq(orders.buyerId, userId)).limit(1),
        db.select({ id: deliveries.id }).from(deliveries).where(eq(deliveries.brokerId, userId)).limit(1),
        db.select({ id: orderEvents.id }).from(orderEvents).where(and(isNotNull(orderEvents.actorId), eq(orderEvents.actorId, userId))).limit(1),
    ];
    if (listingIds.length) checks.push(db.select({ id: orderItems.id }).from(orderItems).where(inArray(orderItems.listingId, listingIds)).limit(1));
    if (farmIds.length) checks.push(db.select({ id: payouts.id }).from(payouts).where(inArray(payouts.farmId, farmIds)).limit(1));
    checks.push(
        db.select({ id: orders.id }).from(orders).innerJoin(restaurants, eq(restaurants.id, orders.restaurantId)).where(eq(restaurants.ownerId, userId)).limit(1)
    );
    const results = await Promise.all(checks);
    return results.some((rows) => rows.length > 0);
}
