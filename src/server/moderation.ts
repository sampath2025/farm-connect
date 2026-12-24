import { and, asc, count, countDistinct, desc, eq, gt, inArray, isNotNull, isNull } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db/client";
import { farmBlocks, farms, listingReports, listings, products, supportMessages, users } from "@/db/schema";
import { isSampleUser } from "@/lib/demo";
import { REPORT_REASONS } from "@/lib/report-reasons";
import { DomainError } from "./errors";
import { SAMPLE_CHANGE_MINUTES } from "./listings";
import { farmsIn, worldOf } from "./world";

/** Different people who must report a listing before it comes down by itself, until someone has checked it. */
export const REPORTS_TO_HIDE = 3;

export const reportInputSchema = z.object({
    reason: z.enum(REPORT_REASONS.map((r) => r.value) as [string, ...string[]], "Pick a reason."),
    details: z.string().trim().max(500, "Keep it under 500 letters.").optional(),
});

/** The listing's farm, if it is one this person can see at all. */
async function visibleListing(db: Database, viewerId: string, listingId: string) {
    const [row] = await db
        .select({ id: listings.id, title: listings.title, farmId: farms.id, ownerId: farms.ownerId })
        .from(listings)
        .innerJoin(farms, eq(listings.farmId, farms.id))
        .where(and(eq(listings.id, listingId), farmsIn(worldOf(viewerId))));
    if (!row) throw new DomainError("not_found", "That listing isn't there any more.");
    return row;
}

/**
 * Records a report. The listing leaves the reporter's shop straight away (see listingsFor), and comes
 * down for everyone once enough different people have reported it. Reporting twice changes nothing.
 */
export async function reportListing(db: Database, reporterId: string, listingId: string, input: z.input<typeof reportInputSchema>, now = new Date()) {
    const { reason, details } = reportInputSchema.parse(input);
    const listing = await visibleListing(db, reporterId, listingId);
    if (listing.ownerId === reporterId) throw new DomainError("forbidden", "This is your own listing. You can remove it from your farm page.");
    await db
        .insert(listingReports)
        .values({ listingId, reporterId, reason, details: details || null, createdAt: now })
        // A second report by the same person reopens it, for example after the farmer changed the listing back.
        .onConflictDoUpdate({
            target: [listingReports.listingId, listingReports.reporterId],
            set: { reason, details: details || null, status: "open", createdAt: now, resolvedAt: null },
        });
    const [{ people }] = await db
        .select({ people: countDistinct(listingReports.reporterId) })
        .from(listingReports)
        .where(and(eq(listingReports.listingId, listingId), eq(listingReports.status, "open")));
    // A sample listing is hidden from this visitor only; the shared shop never empties because of it.
    if (people >= REPORTS_TO_HIDE && !isSampleUser(reporterId)) {
        await db.update(listings).set({ hiddenAt: now }).where(and(eq(listings.id, listingId), isNull(listings.hiddenAt)));
    }
    return { farmId: listing.farmId };
}

/** Hides everything from one farm for this buyer. */
export async function blockFarm(db: Database, userId: string, farmId: string, now = new Date()) {
    const [farm] = await db.select({ id: farms.id, name: farms.name, ownerId: farms.ownerId }).from(farms).where(and(eq(farms.id, farmId), farmsIn(worldOf(userId))));
    if (!farm) throw new DomainError("not_found", "That farm isn't there any more.");
    if (farm.ownerId === userId) throw new DomainError("forbidden", "This is your own farm.");
    await db
        .insert(farmBlocks)
        .values({ userId, farmId, createdAt: now })
        .onConflictDoUpdate({ target: [farmBlocks.userId, farmBlocks.farmId], set: { createdAt: now } });
    return { name: farm.name };
}

export async function unblockFarm(db: Database, userId: string, farmId: string) {
    await db.delete(farmBlocks).where(and(eq(farmBlocks.userId, userId), eq(farmBlocks.farmId, farmId)));
}

export async function getBlockedFarms(db: Database, userId: string) {
    return db
        .select({ id: farms.id, name: farms.name, district: farms.district })
        .from(farmBlocks)
        .innerJoin(farms, eq(farmBlocks.farmId, farms.id))
        .where(and(eq(farmBlocks.userId, userId), isSampleUser(userId) ? gt(farmBlocks.createdAt, new Date(Date.now() - SAMPLE_CHANGE_MINUTES * 60_000)) : undefined))
        .orderBy(asc(farms.name));
}

// --- For FarmConnect's own staff ---

/** Real listings with open reports, or that are down after one, the most reported first. */
export async function getReportedListings(db: Database) {
    const rows = await db
        .select({ report: listingReports, listing: listings, farm: { id: farms.id, name: farms.name, district: farms.district }, productName: products.name })
        .from(listingReports)
        .innerJoin(listings, eq(listingReports.listingId, listings.id))
        .innerJoin(farms, eq(listings.farmId, farms.id))
        .innerJoin(products, eq(listings.productId, products.id))
        .where(and(farmsIn("live"), eq(listingReports.status, "open")))
        .orderBy(desc(listingReports.createdAt));
    const byListing = new Map<string, { listing: (typeof rows)[number]["listing"]; farm: (typeof rows)[number]["farm"]; productName: string; reports: (typeof rows)[number]["report"][] }>();
    for (const { report, listing, farm, productName } of rows) {
        const entry = byListing.get(listing.id) ?? { listing, farm, productName, reports: [] };
        entry.reports.push(report);
        byListing.set(listing.id, entry);
    }
    return [...byListing.values()].sort((a, b) => b.reports.length - a.reports.length);
}

export async function getHiddenListings(db: Database) {
    return db
        .select({ listing: listings, farmName: farms.name })
        .from(listings)
        .innerJoin(farms, eq(listings.farmId, farms.id))
        .where(and(farmsIn("live"), isNotNull(listings.hiddenAt)))
        .orderBy(desc(listings.hiddenAt));
}

/** Takes a listing down, or keeps it up, and closes its open reports either way. */
export async function resolveReports(db: Database, listingId: string, decision: "hide" | "keep", now = new Date()) {
    const [updated] = await db
        .update(listings)
        .set({ hiddenAt: decision === "hide" ? now : null })
        .where(and(eq(listings.id, listingId), inArray(listings.farmId, db.select({ id: farms.id }).from(farms).where(farmsIn("live")))))
        .returning({ id: listings.id });
    if (!updated) throw new DomainError("not_found", "That listing isn't there any more.");
    await db
        .update(listingReports)
        .set({ status: decision === "hide" ? "hidden" : "dismissed", resolvedAt: now })
        .where(and(eq(listingReports.listingId, listingId), eq(listingReports.status, "open")));
}

/** How many things are waiting for FarmConnect's staff. */
export async function getStaffCounts(db: Database) {
    const [[reports], [messages], [partners]] = await Promise.all([
        db
            .select({ n: countDistinct(listingReports.listingId) })
            .from(listingReports)
            .innerJoin(listings, eq(listingReports.listingId, listings.id))
            .innerJoin(farms, eq(listings.farmId, farms.id))
            .where(and(farmsIn("live"), eq(listingReports.status, "open"))),
        db.select({ n: count() }).from(supportMessages).where(isNull(supportMessages.handledAt)),
        db.select({ n: count() }).from(users).where(and(eq(users.role, "broker"), isNull(users.partnerApprovedAt))),
    ]);
    return { reports: reports.n, messages: messages.n, partners: partners.n };
}
