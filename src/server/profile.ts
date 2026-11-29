import { and, asc, eq, gt, lt, sql } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db/client";
import { addresses, deliverySlots, deliveryZones, farms, restaurants } from "@/db/schema";
import { DomainError } from "./errors";

export const addressInputSchema = z.object({
    label: z.string().trim().min(1).max(40).default("Home"),
    line1: z.string().trim().min(3).max(200),
    line2: z.string().trim().max(200).optional(),
    city: z.string().trim().min(2).max(80),
    state: z.string().trim().min(2).max(80),
    pincode: z.string().trim().regex(/^\d{6}$/, "Enter a 6-digit PIN code."),
});
export type AddressInput = z.input<typeof addressInputSchema>;

/** The delivery zone that covers a PIN code, if any. */
export async function findZoneForPincode(db: Database, pincode: string) {
    const [zone] = await db
        .select()
        .from(deliveryZones)
        .where(sql`${pincode} = any(${deliveryZones.pincodes})`)
        .limit(1);
    return zone ?? null;
}

/** Saves an address and links it to the delivery zone that covers its PIN code. */
export async function addAddress(db: Database, userId: string, input: AddressInput) {
    const data = addressInputSchema.parse(input);
    const zone = await findZoneForPincode(db, data.pincode);
    const [address] = await db
        .insert(addresses)
        .values({ ...data, userId, zoneId: zone?.id ?? null })
        .returning();
    return { address, zone };
}

/** A user's addresses with the zone (fee and free-delivery threshold) that covers each. */
export async function getAddresses(db: Database, userId: string) {
    return db.query.addresses.findMany({
        where: eq(addresses.userId, userId),
        orderBy: [asc(addresses.createdAt), asc(addresses.id)],
        with: { zone: true },
    });
}

/** Home-delivery slots in a zone that haven't started and still have room. */
export async function getAvailableSlots(db: Database, zoneId: string, now = new Date()) {
    return db
        .select()
        .from(deliverySlots)
        .where(
            and(
                eq(deliverySlots.zoneId, zoneId),
                gt(deliverySlots.startsAt, now),
                lt(deliverySlots.booked, deliverySlots.capacity)
            )
        )
        .orderBy(asc(deliverySlots.startsAt));
}

export async function getFarmsForOwner(db: Database, ownerId: string) {
    return db.select().from(farms).where(eq(farms.ownerId, ownerId)).orderBy(asc(farms.createdAt));
}

export const farmInputSchema = z.object({
    name: z.string().trim().min(2).max(120),
    district: z.string().trim().min(2).max(80),
    state: z.string().trim().min(2).max(80),
    certifiedOrganic: z.boolean().default(false),
});

export async function createFarm(db: Database, ownerId: string, input: z.input<typeof farmInputSchema>) {
    const data = farmInputSchema.parse(input);
    const [farm] = await db.insert(farms).values({ ...data, ownerId }).returning();
    return farm;
}

export async function getRestaurantForOwner(db: Database, ownerId: string) {
    const [restaurant] = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.ownerId, ownerId))
        .orderBy(asc(restaurants.createdAt))
        .limit(1);
    return restaurant ?? null;
}

/** A restaurant account's restaurant, created from the account name the first time it's needed. */
export async function ensureRestaurant(db: Database, ownerId: string, name: string) {
    const existing = await getRestaurantForOwner(db, ownerId);
    if (existing) return existing;
    const [created] = await db.insert(restaurants).values({ ownerId, name }).returning();
    return created;
}

export async function assertAddressOwner(db: Database, userId: string, addressId: string) {
    const [address] = await db.select().from(addresses).where(eq(addresses.id, addressId));
    if (!address || address.userId !== userId) throw new DomainError("not_found", "Address not found.");
    return address;
}
