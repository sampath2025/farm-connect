import { asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db/client";
import { addresses, deliveryZones, farms, restaurants } from "@/db/schema";
import { checkListingText } from "@/lib/listing-rules";
import { DomainError } from "./errors";

export const addressInputSchema = z.object({
    label: z.string().trim().min(1).max(40).default("Home"),
    line1: z.string().trim().min(3, "Enter the house or street.").max(200),
    line2: z.string().trim().max(200).optional(),
    city: z.string().trim().min(2, "Enter the town or city.").max(80),
    state: z.string().trim().min(2, "Enter the state.").max(80),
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

/** PIN codes we deliver to, by town, so people can check before they type a whole address. */
export async function getServedAreas(db: Database) {
    const zones = await db.select({ city: deliveryZones.city, pincodes: deliveryZones.pincodes }).from(deliveryZones).orderBy(asc(deliveryZones.name));
    return zones.map((zone) => ({ city: zone.city, pincodes: [...zone.pincodes].sort() }));
}

/** A user's addresses with the zone (fee and free-delivery threshold) that covers each. */
export async function getAddresses(db: Database, userId: string) {
    return db.query.addresses.findMany({
        where: eq(addresses.userId, userId),
        orderBy: [asc(addresses.createdAt), asc(addresses.id)],
        with: { zone: true },
    });
}

export async function getFarmsForOwner(db: Database, ownerId: string) {
    return db.select().from(farms).where(eq(farms.ownerId, ownerId)).orderBy(asc(farms.createdAt));
}

export const farmInputSchema = z.object({
    name: z.string().trim().min(2, "Give your farm a name.").max(80, "Keep the farm name under 80 letters."),
    district: z.string().trim().min(2, "Enter the district.").max(80),
    state: z.string().trim().min(2, "Enter the state.").max(80),
    certifiedOrganic: z.boolean().default(false),
});

export async function createFarm(db: Database, ownerId: string, input: z.input<typeof farmInputSchema>) {
    const data = farmInputSchema.parse(input);
    const problem = checkListingText(data.name);
    if (problem) throw new DomainError("invalid_input", problem);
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
