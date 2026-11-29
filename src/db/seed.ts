import { hashPassword } from "better-auth/crypto";
import { and, inArray, notInArray } from "drizzle-orm";
import type { Database } from "./client";
import {
    accounts,
    addresses,
    deliverySlots,
    deliveryZones,
    farms,
    listings,
    products,
    restaurants,
    users,
} from "./schema";
import { MOCK_LISTINGS, MOCK_PRODUCTS, MOCK_USERS } from "@/lib/mock-data";

/** Every demo account signs in with this password. Local demo data only. */
export const DEMO_PASSWORD = "farmconnect-demo";

const DAY = 24 * 60 * 60 * 1000;

function isoDate(offsetDays: number, from = new Date()) {
    return new Date(from.getTime() + offsetDays * DAY).toISOString().slice(0, 10);
}

/**
 * Loads demo data: the prototype's farmers, restaurants, broker and listings,
 * plus two home-delivery customers, delivery zones and the next three days of slots.
 * Runs alongside real accounts: it checks for the demo users themselves, not for an empty
 * database, so turning demo mode on for a live database still creates the demo logins.
 * Does nothing if the demo users already exist.
 */
export async function seed(db: Database, now = new Date()) {
    const demoUsers = [
        ...MOCK_USERS.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, image: u.avatarUrl })),
        { id: "c1", name: "Priya Sharma", email: "priya@example.com", role: "customer" as const },
        { id: "c2", name: "Arjun Mehta", email: "arjun@example.com", role: "customer" as const },
    ];
    const demoUserIds = demoUsers.map((u) => u.id);

    const existing = await db.select({ id: users.id }).from(users).where(inArray(users.id, demoUserIds)).limit(1);
    if (existing.length > 0) {
        await addDemoRice(db, now);
        return { seeded: false as const };
    }

    // A real account using a demo email would break the demo sign-in, so stop rather than guess.
    const taken = await db
        .select({ email: users.email })
        .from(users)
        .where(and(inArray(users.email, demoUsers.map((u) => u.email)), notInArray(users.id, demoUserIds)));
    if (taken.length > 0) {
        throw new Error(`Demo seed stopped: ${taken.map((t) => t.email).join(", ")} already belongs to a real account.`);
    }

    await db.insert(users).values(demoUsers);

    // Email sign-in for every demo user. One hash is reused because it's the same demo password.
    const passwordHash = await hashPassword(DEMO_PASSWORD);
    await db.insert(accounts).values(
        demoUserIds.map((userId) => ({
            id: `acct-${userId}`,
            userId,
            accountId: userId,
            providerId: "credential",
            password: passwordHash,
        }))
    ).onConflictDoNothing();

    await db.insert(deliveryZones).values([
        {
            id: "z-mum-w",
            name: "Mumbai West",
            city: "Mumbai",
            pincodes: ["400050", "400052", "400053", "400058"],
            deliveryFeePaise: 4900,
            freeDeliveryAbovePaise: 99900,
        },
        {
            id: "z-pune",
            name: "Pune Central",
            city: "Pune",
            pincodes: ["411001", "411004", "411038"],
            deliveryFeePaise: 3900,
            freeDeliveryAbovePaise: 79900,
        },
    ]).onConflictDoNothing();

    await db.insert(addresses).values([
        { id: "a-u1", userId: "u1", label: "Farm", line1: "Gat No. 112, Pimpalgaon", city: "Nashik", state: "Maharashtra", pincode: "422209" },
        { id: "a-u4", userId: "u4", label: "Farm", line1: "Survey 48, Junnar Road", city: "Pune", state: "Maharashtra", pincode: "410502" },
        { id: "a-u2", userId: "u2", label: "Kitchen", line1: "14 Hill Road, Bandra West", city: "Mumbai", state: "Maharashtra", pincode: "400050", zoneId: "z-mum-w" },
        { id: "a-u5", userId: "u5", label: "Kitchen", line1: "42 Linking Road, Khar West", city: "Mumbai", state: "Maharashtra", pincode: "400052", zoneId: "z-mum-w" },
        { id: "a-u6", userId: "u6", label: "Kitchen", line1: "7 FC Road, Shivajinagar", city: "Pune", state: "Maharashtra", pincode: "411004", zoneId: "z-pune" },
        { id: "a-c1", userId: "c1", label: "Home", line1: "Flat 902, Sea Breeze, Juhu", city: "Mumbai", state: "Maharashtra", pincode: "400049" },
        { id: "a-c1b", userId: "c1", label: "Parents", line1: "B-3 Lokhandwala, Andheri West", city: "Mumbai", state: "Maharashtra", pincode: "400053", zoneId: "z-mum-w" },
        { id: "a-c2", userId: "c2", label: "Home", line1: "21 Koregaon Park Lane 5", city: "Pune", state: "Maharashtra", pincode: "411001", zoneId: "z-pune" },
    ]).onConflictDoNothing();

    await db.insert(farms).values([
        { id: "f-u1", ownerId: "u1", name: "Kisan Mandi Farms", district: "Nashik", state: "Maharashtra", addressId: "a-u1" },
        { id: "f-u4", ownerId: "u4", name: "Organic Harvest India", district: "Pune", state: "Maharashtra", certifiedOrganic: true, addressId: "a-u4" },
    ]).onConflictDoNothing();

    await db.insert(restaurants).values([
        { id: "r-u2", ownerId: "u2", name: "Spice Route Bistro", cuisine: "Coastal Indian", addressId: "a-u2" },
        { id: "r-u5", ownerId: "u5", name: "Curry House 42", cuisine: "North Indian", addressId: "a-u5" },
        { id: "r-u6", ownerId: "u6", name: "Tandoori Nights", cuisine: "Mughlai", addressId: "a-u6" },
    ]).onConflictDoNothing();

    await db.insert(products).values(
        MOCK_PRODUCTS.map((p) => ({
            id: p.id,
            name: p.name,
            category: p.category,
            unit: p.unit === "lb" ? ("kg" as const) : p.unit,
            seasonality: p.seasonality,
            imageUrl: p.imageUrl,
        }))
    ).onConflictDoNothing();

    const productUnit = new Map(MOCK_PRODUCTS.map((p) => [p.id, p.unit]));
    await db.insert(listings).values(
        MOCK_LISTINGS.map((l, index) => {
            const bulk = productUnit.get(l.productId) === "kg";
            return {
                id: l.id,
                farmId: `f-${l.farmerId}`,
                productId: l.productId,
                title: l.productName,
                quantityAvailable: l.quantity,
                minOrderRestaurant: bulk ? 5 : 2,
                minOrderHousehold: 1,
                basePricePaise: Math.round(l.basePrice * 100),
                availableFrom: isoDate(index % 4, now),
                status: "active" as const,
            };
        })
    ).onConflictDoNothing();

    // Two home-delivery slots a day (7-10 AM and 5-8 PM IST) for the next three days.
    const slots = [];
    for (const zoneId of ["z-mum-w", "z-pune"]) {
        for (let day = 1; day <= 3; day++) {
            const date = isoDate(day, now);
            slots.push(
                { zoneId, startsAt: new Date(`${date}T07:00:00+05:30`), endsAt: new Date(`${date}T10:00:00+05:30`), capacity: 20 },
                { zoneId, startsAt: new Date(`${date}T17:00:00+05:30`), endsAt: new Date(`${date}T20:00:00+05:30`), capacity: 20 }
            );
        }
    }
    await db.insert(deliverySlots).values(slots);
    await addDemoRice(db, now);

    return { seeded: true as const };
}

/** Rice sold by the bag, straight from the demo farms. */
const DEMO_RICE = [
    { productId: "p9", product: "Sona Masoori Rice", listingId: "l9", farmId: "f-u1", title: "Sona Masoori Rice, 25 kg bag", packSizeKg: 25, basePricePaise: 125_000, quantity: 60 },
    { productId: "p10", product: "Indrayani Rice", listingId: "l10", farmId: "f-u4", title: "Indrayani Rice, 10 kg bag", packSizeKg: 10, basePricePaise: 62_000, quantity: 80 },
    { productId: "p11", product: "Basmati Rice", listingId: "l11", farmId: "f-u4", title: "Aged Basmati Rice, 25 kg bag", packSizeKg: 25, basePricePaise: 275_000, quantity: 40 },
] as const;

/**
 * Adds the demo rice bags. Runs on every seed so a live demo database that was seeded before
 * rice bags existed gets them too. Skips when the demo farms are missing, and never overwrites.
 */
export async function addDemoRice(db: Database, now = new Date()) {
    const demoFarms = await db.select({ id: farms.id }).from(farms).where(inArray(farms.id, ["f-u1", "f-u4"]));
    if (demoFarms.length < 2) return;

    await db.insert(products).values(
        DEMO_RICE.map((r) => ({
            id: r.productId,
            name: r.product,
            category: "grain" as const,
            unit: "bag" as const,
            seasonality: ["All Year"],
            imageUrl: "https://images.unsplash.com/photo-1586201375761-83865001e31c?w=800&q=80",
        }))
    ).onConflictDoNothing();

    await db.insert(listings).values(
        DEMO_RICE.map((r) => ({
            id: r.listingId,
            farmId: r.farmId,
            productId: r.productId,
            title: r.title,
            quantityAvailable: r.quantity,
            minOrderRestaurant: 1,
            minOrderHousehold: 1,
            basePricePaise: r.basePricePaise,
            packSizeKg: r.packSizeKg,
            availableFrom: isoDate(0, now),
            status: "active" as const,
        }))
    ).onConflictDoNothing();
}
