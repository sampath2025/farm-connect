import { and, asc, eq, isNotNull, isNull, notInArray, or } from "drizzle-orm";
import type { Database } from "@/db/client";
import { users } from "@/db/schema";
import { SAMPLE_USER_IDS } from "@/lib/demo";
import { DomainError } from "./errors";
import type { World } from "./world";

/**
 * Delivery partners see buyers' names, phone numbers and addresses, so signing up isn't enough:
 * someone at FarmConnect approves each one first.
 */

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
const realPartner = and(eq(users.role, "broker"), notInArray(users.id, [...SAMPLE_USER_IDS]));

/** Whether anyone is there to deliver. Until then a real order would sit unconfirmed, so checkout says so instead. */
export async function deliveryIsOpen(db: Database | Tx, world: World) {
    if (world === "sample") return true;
    const [someone] = await db
        .select({ id: users.id })
        .from(users)
        .where(or(eq(users.role, "admin"), and(realPartner, isNotNull(users.partnerApprovedAt))))
        .limit(1);
    return Boolean(someone);
}

export async function getPartners(db: Database) {
    const rows = await db
        .select({ id: users.id, name: users.name, email: users.email, phone: users.phone, createdAt: users.createdAt, approvedAt: users.partnerApprovedAt })
        .from(users)
        .where(realPartner)
        .orderBy(asc(users.createdAt));
    return { waiting: rows.filter((r) => !r.approvedAt), approved: rows.filter((r) => r.approvedAt) };
}

export async function setPartnerApproval(db: Database, partnerId: string, approved: boolean, now = new Date()) {
    const [updated] = await db
        .update(users)
        .set({ partnerApprovedAt: approved ? now : null })
        .where(and(eq(users.id, partnerId), realPartner, approved ? isNull(users.partnerApprovedAt) : isNotNull(users.partnerApprovedAt)))
        .returning({ id: users.id });
    if (!updated) throw new DomainError("not_found", "That delivery partner isn't there, or was already changed.");
}

/**
 * Makes existing accounts staff, by the emails in ADMIN_EMAILS. Runs when a new version is put live,
 * and only for accounts that already exist, so nobody can claim the role by signing up with a listed email later.
 */
export async function promoteAdmins(db: Database, list = process.env.ADMIN_EMAILS) {
    const emails = (list ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
    let promoted = 0;
    for (const email of emails) {
        const rows = await db
            .update(users)
            .set({ role: "admin" })
            .where(and(eq(users.email, email), notInArray(users.id, [...SAMPLE_USER_IDS])))
            .returning({ id: users.id });
        promoted += rows.length;
    }
    return { listed: emails.length, promoted };
}
