import { and, eq, isNull } from "drizzle-orm";
import type { Database } from "./client";
import { deliveryZones, products } from "./schema";
import { MOCK_PRODUCTS } from "@/lib/mock-data";
import { OLD_RICE_BAG_PHOTO, PRODUCE_PHOTOS } from "@/lib/photos";

type NewProduct = typeof products.$inferInsert;

/**
 * What a farmer can list. The list is long because farmers used to put bananas under potatoes when
 * nothing nearer was on it. Every kind has its own photo (see lib/photos.ts).
 */
const MORE_PRODUCE: NewProduct[] = [
    { id: "p20", name: "Tomatoes (Tamata)", category: "vegetable", unit: "kg", seasonality: ["All Year"] },
    { id: "p21", name: "Brinjal (Vankaya)", category: "vegetable", unit: "kg", seasonality: ["All Year"] },
    { id: "p22", name: "Bottle Gourd (Sorakaya)", category: "vegetable", unit: "piece", seasonality: ["Summer", "Monsoon"] },
    { id: "p23", name: "Ridge Gourd (Beerakaya)", category: "vegetable", unit: "kg", seasonality: ["Summer", "Monsoon"] },
    { id: "p24", name: "Bitter Gourd (Kakarakaya)", category: "vegetable", unit: "kg", seasonality: ["Summer", "Monsoon"] },
    { id: "p25", name: "Cabbage", category: "vegetable", unit: "piece", seasonality: ["Winter"] },
    { id: "p26", name: "Cauliflower", category: "vegetable", unit: "piece", seasonality: ["Winter"] },
    { id: "p27", name: "Carrots", category: "vegetable", unit: "kg", seasonality: ["Winter"] },
    { id: "p28", name: "Cluster Beans (Goru Chikkudu)", category: "vegetable", unit: "kg", seasonality: ["Monsoon"] },
    { id: "p29", name: "Sweet Corn (Mokka Jonna)", category: "vegetable", unit: "piece", seasonality: ["Monsoon", "Winter"] },
    { id: "p30", name: "Spinach (Palakura)", category: "herb", unit: "bunch", seasonality: ["All Year"] },
    { id: "p31", name: "Curry Leaves (Karivepaku)", category: "herb", unit: "bunch", seasonality: ["All Year"] },
    { id: "p32", name: "Mint (Pudina)", category: "herb", unit: "bunch", seasonality: ["All Year"] },
    { id: "p33", name: "Fenugreek Leaves (Menthikura)", category: "herb", unit: "bunch", seasonality: ["Winter"] },
    { id: "p34", name: "Bananas (Aratipandu)", category: "fruit", unit: "dozen", seasonality: ["All Year"] },
    { id: "p35", name: "Papaya (Boppayi)", category: "fruit", unit: "kg", seasonality: ["All Year"] },
    { id: "p36", name: "Guava (Jamakaya)", category: "fruit", unit: "kg", seasonality: ["Winter"] },
    { id: "p37", name: "Watermelon (Puchakaya)", category: "fruit", unit: "kg", seasonality: ["Summer"] },
    { id: "p38", name: "Lemons (Nimmakaya)", category: "fruit", unit: "kg", seasonality: ["All Year"] },
    { id: "p39", name: "Red Gram (Kandulu)", category: "grain", unit: "kg", seasonality: ["Winter"] },
    { id: "p40", name: "Green Gram (Pesalu)", category: "grain", unit: "kg", seasonality: ["Summer"] },
    { id: "p41", name: "Maize (Mokkajonna)", category: "grain", unit: "kg", seasonality: ["Winter"] },
    { id: "p42", name: "Jowar (Jonnalu)", category: "grain", unit: "kg", seasonality: ["Winter"] },
    { id: "p43", name: "Other Vegetable", category: "vegetable", unit: "kg", seasonality: ["All Year"] },
    { id: "p44", name: "Other Fruit", category: "fruit", unit: "kg", seasonality: ["All Year"] },
];

const RICE_BAGS: NewProduct[] = [
    { id: "p9", name: "Sona Masoori Rice" },
    { id: "p10", name: "Telangana Sona Rice" },
    { id: "p11", name: "HMT Sona Rice" },
].map((p) => ({ ...p, category: "grain" as const, unit: "bag" as const, seasonality: ["All Year"] }));

export function catalogueProducts(): NewProduct[] {
    return [
        ...MOCK_PRODUCTS.map((p) => ({
            id: p.id,
            name: p.name,
            category: p.category,
            unit: p.unit === "lb" ? ("kg" as const) : p.unit,
            seasonality: p.seasonality,
        })),
        ...RICE_BAGS,
        ...MORE_PRODUCE,
    ].map((p) => ({ ...p, imageUrl: PRODUCE_PHOTOS[p.id!] }));
}

/** Where FarmConnect delivers to homes and kitchens, and what a home delivery costs there. */
export const DELIVERY_ZONES = [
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

/**
 * The catalogue and delivery zones the app can't run without, sample data or not. Runs on every
 * deploy and only adds what's missing: a new kind of produce, or a photo for one that has none.
 */
export async function seedCatalogue(db: Database) {
    await db.insert(deliveryZones).values(DELIVERY_ZONES).onConflictDoNothing();
    const rows = catalogueProducts();
    await db.insert(products).values(rows).onConflictDoNothing();

    for (const { id, imageUrl } of rows) {
        await db.update(products).set({ imageUrl }).where(and(eq(products.id, id!), isNull(products.imageUrl)));
    }
    // Each kind of rice bag gets its own photo, unless someone has already chosen another.
    for (const { id, imageUrl } of rows.filter((p) => p.unit === "bag")) {
        await db.update(products).set({ imageUrl }).where(and(eq(products.id, id!), eq(products.imageUrl, OLD_RICE_BAG_PHOTO)));
    }
}
