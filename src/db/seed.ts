import { hashPassword } from "better-auth/crypto";
import { and, eq, inArray, notInArray } from "drizzle-orm";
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
 * Loads demo data for Nizamabad district, Telangana: the farmers, restaurants, broker and listings,
 * plus two home-delivery customers, delivery zones and the next three days of slots.
 * Runs alongside real accounts: it checks for the demo users themselves, not for an empty
 * database, so turning demo mode on for a live database still creates the demo logins.
 * Does nothing if the demo users already exist.
 */
export async function seed(db: Database, now = new Date()) {
    const demoUsers = [
        ...MOCK_USERS.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, image: u.avatarUrl })),
        ...DEMO_CUSTOMERS,
    ];
    const demoUserIds = demoUsers.map((u) => u.id);

    const existing = await db.select({ id: users.id }).from(users).where(inArray(users.id, demoUserIds)).limit(1);
    if (existing.length > 0) {
        await moveDemoToNizamabad(db, now);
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

    await db.insert(deliveryZones).values(DEMO_ZONES).onConflictDoNothing();
    await db.insert(addresses).values(DEMO_ADDRESSES).onConflictDoNothing();
    await db.insert(farms).values(DEMO_FARMS).onConflictDoNothing();
    await db.insert(restaurants).values(DEMO_RESTAURANTS).onConflictDoNothing();

    await db.insert(products).values(demoProductRows()).onConflictDoNothing();

    await db.insert(listings).values(demoListingRows(now)).onConflictDoNothing();

    // Two home-delivery slots a day (7-10 AM and 5-8 PM IST) for the next three days.
    const slots = [];
    for (const zoneId of DEMO_ZONES.map((z) => z.id)) {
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

/** Rice sold by the bag, straight from the demo farms in Nizamabad district. */
const DEMO_RICE = [
    { productId: "p9", product: "Sona Masoori Rice", listingId: "l9", farmId: "f-u1", title: "Sona Masoori Rice, 25 kg bag", packSizeKg: 25, basePricePaise: 125_000, quantity: 60 },
    { productId: "p10", product: "Telangana Sona Rice", listingId: "l10", farmId: "f-u4", title: "Telangana Sona Rice, 10 kg bag", packSizeKg: 10, basePricePaise: 62_000, quantity: 80 },
    { productId: "p11", product: "HMT Sona Rice", listingId: "l11", farmId: "f-u4", title: "HMT Sona Rice, 25 kg bag", packSizeKg: 25, basePricePaise: 150_000, quantity: 40 },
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

// --- Demo region: Nizamabad district, Telangana ---

const DEMO_CUSTOMERS = [
    { id: "c1", name: "Sravani Reddy", email: "priya@example.com", role: "customer" as const },
    { id: "c2", name: "Karthik Rao", email: "arjun@example.com", role: "customer" as const },
];

/** Every account the demo seeds. Visitors share them, so none of them can be deleted. */
export const DEMO_USER_IDS: readonly string[] = [...MOCK_USERS.map((u) => u.id), ...DEMO_CUSTOMERS.map((c) => c.id)];

const DEMO_ZONES = [
    {
        id: "z-nzb",
        name: "Nizamabad Town",
        city: "Nizamabad",
        pincodes: ["503001", "503002", "503003"],
        deliveryFeePaise: 4900,
        freeDeliveryAbovePaise: 99900,
    },
    {
        id: "z-bodhan",
        name: "Bodhan",
        city: "Bodhan",
        pincodes: ["503180", "503185"],
        deliveryFeePaise: 3900,
        freeDeliveryAbovePaise: 79900,
    },
];

const TS = "Telangana";
const DEMO_ADDRESSES = [
    { id: "a-u1", userId: "u1", label: "Farm", line1: "Sy. No. 112, Ankapur village", city: "Armoor", state: TS, pincode: "503224", zoneId: null },
    { id: "a-u4", userId: "u4", label: "Farm", line1: "Sy. No. 48, Saloora Road", city: "Bodhan", state: TS, pincode: "503185", zoneId: null },
    { id: "a-u2", userId: "u2", label: "Kitchen", line1: "14 Hyderabad Road, Vinayak Nagar", city: "Nizamabad", state: TS, pincode: "503003", zoneId: "z-nzb" },
    { id: "a-u5", userId: "u5", label: "Kitchen", line1: "42 Station Road, Gandhi Chowk", city: "Nizamabad", state: TS, pincode: "503001", zoneId: "z-nzb" },
    { id: "a-u6", userId: "u6", label: "Kitchen", line1: "7 Shakkarnagar Main Road", city: "Bodhan", state: TS, pincode: "503180", zoneId: "z-bodhan" },
    { id: "a-c1", userId: "c1", label: "Home", line1: "Flat 902, Sai Residency, Dichpally", city: "Dichpally", state: TS, pincode: "503175", zoneId: null },
    { id: "a-c1b", userId: "c1", label: "Parents", line1: "B-3 Pragathi Nagar", city: "Nizamabad", state: TS, pincode: "503002", zoneId: "z-nzb" },
    { id: "a-c2", userId: "c2", label: "Home", line1: "21 Rakasipet, Lane 5", city: "Bodhan", state: TS, pincode: "503185", zoneId: "z-bodhan" },
];

const DEMO_FARMS = [
    { id: "f-u1", ownerId: "u1", name: "Ankapur Rythu Farms", district: "Nizamabad", state: TS, certifiedOrganic: false, addressId: "a-u1" },
    { id: "f-u4", ownerId: "u4", name: "Bodhan Organic Fields", district: "Nizamabad", state: TS, certifiedOrganic: true, addressId: "a-u4" },
];

const DEMO_RESTAURANTS = [
    { id: "r-u2", ownerId: "u2", name: "Indur Spice Kitchen", cuisine: "Telangana", addressId: "a-u2" },
    { id: "r-u5", ownerId: "u5", name: "Godavari Ruchulu", cuisine: "Telangana meals", addressId: "a-u5" },
    { id: "r-u6", ownerId: "u6", name: "Nizam Biryani House", cuisine: "Hyderabadi", addressId: "a-u6" },
];

function demoProductRows() {
    return MOCK_PRODUCTS.map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        unit: p.unit === "lb" ? ("kg" as const) : p.unit,
        seasonality: p.seasonality,
        imageUrl: p.imageUrl,
    }));
}

function demoListingRows(now: Date) {
    const productUnit = new Map(MOCK_PRODUCTS.map((p) => [p.id, p.unit]));
    return MOCK_LISTINGS.map((l, index) => {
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
    });
}

/**
 * What the demo used to say, when it was set in Maharashtra. A row is renamed only while it still
 * holds its old text, so anything a visitor changed on the live demo is left alone.
 */
const MAHARASHTRA_ZONES: Record<string, string> = { "z-mum-w": "z-nzb", "z-pune": "z-bodhan" };
const OLD_USER_NAMES: Record<string, string> = {
    u1: "Kisan Mandi (Farmers Market)",
    u4: "Organic Harvest India",
    u2: "Spice Route Bistro",
    u5: "Curry House 42",
    u6: "Tandoori Nights",
    u3: "FastTrack Logistics",
    c1: "Priya Sharma",
    c2: "Arjun Mehta",
};
const OLD_ADDRESS_LINES: Record<string, string> = {
    "a-u1": "Gat No. 112, Pimpalgaon",
    "a-u4": "Survey 48, Junnar Road",
    "a-u2": "14 Hill Road, Bandra West",
    "a-u5": "42 Linking Road, Khar West",
    "a-u6": "7 FC Road, Shivajinagar",
    "a-c1": "Flat 902, Sea Breeze, Juhu",
    "a-c1b": "B-3 Lokhandwala, Andheri West",
    "a-c2": "21 Koregaon Park Lane 5",
};
const OLD_FARM_NAMES: Record<string, string> = { "f-u1": "Kisan Mandi Farms", "f-u4": "Organic Harvest India" };
const OLD_RESTAURANT_NAMES: Record<string, string> = { "r-u2": "Spice Route Bistro", "r-u5": "Curry House 42", "r-u6": "Tandoori Nights" };
export const BROKEN_CHILLIES_IMAGE = "https://images.unsplash.com/photo-1588879460169-e8e0876f319c?w=800&q=80";

const OLD_PRODUCT_NAMES: Record<string, string> = {
    p1: "Alphonso Mangoes",
    p2: "Red Onions (Nashik)",
    p3: "Basmati Rice (Premium)",
    p4: "Fresh Coriander",
    p5: "Okra (Bhindi)",
    p6: "Green Chillies",
    p7: "Kashmir Apples",
    p8: "Desi Potatoes",
    p10: "Indrayani Rice",
    p11: "Basmati Rice",
};
const OLD_LISTING_TITLES: Record<string, string> = {
    l1: "Alphonso Mangoes (Ratnagiri)",
    l2: "Nashik Red Onions",
    l3: "Fresh Bhindi (Okra)",
    l4: "Royal Basmati Rice",
    l5: "Spicy Green Chillies",
    l7: "Fresh Coriander",
    l8: "Kashmiri Apples",
    l10: "Indrayani Rice, 10 kg bag",
    l11: "Aged Basmati Rice, 25 kg bag",
};

/**
 * Moves a live demo database that was seeded with the Maharashtra demo data over to Nizamabad.
 * Runs on every seed, and does nothing once the move is done or when there is no demo data.
 */
export async function moveDemoToNizamabad(db: Database, now = new Date()) {
    const demoFarms = await db.select({ id: farms.id }).from(farms).where(inArray(farms.id, ["f-u1", "f-u4"]));
    if (demoFarms.length < 2) return;

    await db.insert(deliveryZones).values(DEMO_ZONES).onConflictDoNothing();
    const demoAddressIds = DEMO_ADDRESSES.map((a) => a.id);
    for (const [oldZone, newZone] of Object.entries(MAHARASHTRA_ZONES)) {
        // Demo addresses move with their zone. Anyone else's Maharashtra address is now outside the delivery area.
        await db.update(addresses).set({ zoneId: newZone }).where(and(eq(addresses.zoneId, oldZone), inArray(addresses.id, demoAddressIds)));
        await db.update(addresses).set({ zoneId: null }).where(eq(addresses.zoneId, oldZone));
        // Slots stay, because past orders point at them.
        await db.update(deliverySlots).set({ zoneId: newZone }).where(eq(deliverySlots.zoneId, oldZone));
    }
    await db.delete(deliveryZones).where(inArray(deliveryZones.id, Object.keys(MAHARASHTRA_ZONES)));

    for (const u of [...MOCK_USERS, ...DEMO_CUSTOMERS]) {
        const old = OLD_USER_NAMES[u.id];
        if (old) await db.update(users).set({ name: u.name }).where(and(eq(users.id, u.id), eq(users.name, old)));
    }
    for (const a of DEMO_ADDRESSES) {
        const fields = { line1: a.line1, city: a.city, state: a.state, pincode: a.pincode };
        await db.update(addresses).set(fields).where(and(eq(addresses.id, a.id), eq(addresses.line1, OLD_ADDRESS_LINES[a.id])));
    }
    for (const f of DEMO_FARMS) {
        await db.update(farms).set({ name: f.name, district: f.district, state: f.state }).where(and(eq(farms.id, f.id), eq(farms.name, OLD_FARM_NAMES[f.id])));
    }
    for (const r of DEMO_RESTAURANTS) {
        await db.update(restaurants).set({ name: r.name, cuisine: r.cuisine }).where(and(eq(restaurants.id, r.id), eq(restaurants.name, OLD_RESTAURANT_NAMES[r.id])));
    }

    const productRows = [...demoProductRows(), ...DEMO_RICE.map((r) => ({ id: r.productId, name: r.product }))];
    for (const p of productRows) {
        const old = OLD_PRODUCT_NAMES[p.id];
        if (!old) continue;
        const fields = "imageUrl" in p ? { name: p.name, seasonality: p.seasonality, imageUrl: p.imageUrl } : { name: p.name };
        await db.update(products).set(fields).where(and(eq(products.id, p.id), eq(products.name, old)));
    }

    const listingRows = [
        ...demoListingRows(now).map((l) => ({ id: l.id, title: l.title, basePricePaise: l.basePricePaise })),
        ...DEMO_RICE.map((r) => ({ id: r.listingId, title: r.title, basePricePaise: r.basePricePaise })),
    ];
    for (const l of listingRows) {
        const old = OLD_LISTING_TITLES[l.id];
        if (old) await db.update(listings).set({ title: l.title, basePricePaise: l.basePricePaise }).where(and(eq(listings.id, l.id), eq(listings.title, old)));
    }

    // Nizamabad turmeric, the district's best-known crop, which the Maharashtra demo didn't have.
    await db.insert(products).values(demoProductRows().filter((p) => p.id === "p12")).onConflictDoNothing();
    await db.insert(listings).values(demoListingRows(now).filter((l) => l.id === "l12")).onConflictDoNothing();

    // The first green chillies photo stopped loading. Swap it only where it's still the broken one.
    const chillies = demoProductRows().find((p) => p.id === "p6");
    if (chillies) {
        await db.update(products).set({ imageUrl: chillies.imageUrl }).where(and(eq(products.id, "p6"), eq(products.imageUrl, BROKEN_CHILLIES_IMAGE)));
    }
}
