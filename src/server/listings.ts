import { and, asc, eq, ilike, or, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db/client";
import { farms, listings, products } from "@/db/schema";
import { unitPricePaise, type BuyerType } from "@/lib/pricing";
import { DomainError } from "./errors";

export const marketplaceFilterSchema = z.object({
    buyerType: z.enum(["restaurant", "household"]).default("restaurant"),
    category: z.enum(["vegetable", "fruit", "herb", "grain", "other"]).optional(),
    search: z.string().trim().max(100).optional(),
    /** Only rice and other grain sold by the bag, straight from the farm. */
    riceBags: z.boolean().optional(),
});
export type MarketplaceFilter = z.input<typeof marketplaceFilterSchema>;

export interface MarketplaceListing {
    id: string;
    title: string;
    description: string | null;
    quantityAvailable: number;
    minOrder: number;
    availableFrom: string;
    basePricePaise: number;
    pricePaise: number;
    /** Kilograms in one bag, for products sold by the bag. */
    packSizeKg: number | null;
    product: { id: string; name: string; category: string; unit: string; imageUrl: string | null };
    farm: { id: string; name: string; district: string; state: string; certifiedOrganic: boolean };
}

/** Active listings as a restaurant or household sees them, with that buyer type's price and minimum order. */
export async function getMarketplaceListings(db: Database, filter: MarketplaceFilter = {}): Promise<MarketplaceListing[]> {
    const { buyerType, category, search, riceBags } = marketplaceFilterSchema.parse(filter);

    const conditions: SQL[] = [eq(listings.status, "active")];
    if (category) conditions.push(eq(products.category, category));
    if (riceBags) conditions.push(eq(products.category, "grain"), eq(products.unit, "bag"));
    if (search) {
        const pattern = `%${search.replace(/[%_\\]/g, "\\$&")}%`;
        conditions.push(or(ilike(listings.title, pattern), ilike(products.name, pattern), ilike(farms.name, pattern))!);
    }

    const rows = await db
        .select({ listing: listings, product: products, farm: farms })
        .from(listings)
        .innerJoin(products, eq(listings.productId, products.id))
        .innerJoin(farms, eq(listings.farmId, farms.id))
        .where(and(...conditions))
        .orderBy(asc(listings.availableFrom), asc(listings.title));

    return rows.map(({ listing, product, farm }) => toMarketplaceListing(listing, product, farm, buyerType));
}

function toMarketplaceListing(
    listing: typeof listings.$inferSelect,
    product: typeof products.$inferSelect,
    farm: typeof farms.$inferSelect,
    buyerType: BuyerType
): MarketplaceListing {
    return {
        id: listing.id,
        title: listing.title,
        description: listing.description,
        quantityAvailable: listing.quantityAvailable,
        minOrder: buyerType === "restaurant" ? listing.minOrderRestaurant : listing.minOrderHousehold,
        availableFrom: listing.availableFrom,
        basePricePaise: listing.basePricePaise,
        pricePaise: unitPricePaise(listing.basePricePaise, buyerType),
        packSizeKg: listing.packSizeKg,
        product: {
            id: product.id,
            name: product.name,
            category: product.category,
            unit: product.unit,
            imageUrl: product.imageUrl,
        },
        farm: {
            id: farm.id,
            name: farm.name,
            district: farm.district,
            state: farm.state,
            certifiedOrganic: farm.certifiedOrganic,
        },
    };
}

export const listingInputSchema = z.object({
    productId: z.string().min(1),
    title: z.string().trim().min(3).max(120),
    description: z.string().trim().max(2000).optional(),
    quantityAvailable: z.number().int().nonnegative(),
    minOrderRestaurant: z.number().int().positive().default(1),
    minOrderHousehold: z.number().int().positive().default(1),
    basePricePaise: z.number().int().positive(),
    packSizeKg: z.number().int().positive().max(100).optional(),
    availableFrom: z.iso.date(),
});
export type ListingInput = z.input<typeof listingInputSchema>;

/** Listings a farmer owns, across all their farms. */
export async function getListingsForFarmer(db: Database, farmerId: string) {
    return db
        .select({ listing: listings, product: products, farm: farms })
        .from(listings)
        .innerJoin(farms, eq(listings.farmId, farms.id))
        .innerJoin(products, eq(listings.productId, products.id))
        .where(eq(farms.ownerId, farmerId))
        .orderBy(asc(listings.availableFrom));
}

async function assertFarmOwner(db: Database, farmId: string, farmerId: string) {
    const [farm] = await db.select().from(farms).where(eq(farms.id, farmId));
    if (!farm) throw new DomainError("not_found", "Farm not found.");
    if (farm.ownerId !== farmerId) throw new DomainError("forbidden", "You can only manage your own farm's listings.");
    return farm;
}

export async function createListing(db: Database, farmerId: string, farmId: string, input: ListingInput) {
    await assertFarmOwner(db, farmId, farmerId);
    const data = listingInputSchema.parse(input);
    const [product] = await db.select().from(products).where(eq(products.id, data.productId));
    if (!product) throw new DomainError("not_found", "Product not found.");
    if (product.unit === "bag" && !data.packSizeKg) {
        throw new DomainError("invalid_input", "Say how many kilograms are in one bag.");
    }
    const packSizeKg = product.unit === "bag" ? data.packSizeKg : undefined;

    const [created] = await db.insert(listings).values({ ...data, packSizeKg, farmId, status: "active" }).returning();
    return created;
}

export async function updateListing(db: Database, farmerId: string, listingId: string, input: Partial<ListingInput>) {
    const [existing] = await db.select().from(listings).where(eq(listings.id, listingId));
    if (!existing) throw new DomainError("not_found", "Listing not found.");
    await assertFarmOwner(db, existing.farmId, farmerId);

    const data = listingInputSchema.partial().parse(input);
    const quantity = data.quantityAvailable ?? existing.quantityAvailable;
    const status =
        quantity === 0 && existing.status === "active"
            ? "sold_out"
            : quantity > 0 && existing.status === "sold_out"
              ? "active"
              : existing.status;

    const [updated] = await db
        .update(listings)
        .set({ ...data, status })
        .where(eq(listings.id, listingId))
        .returning();
    return updated;
}

/** Listings stay in past orders, so removing one hides it rather than deleting it. */
export async function archiveListing(db: Database, farmerId: string, listingId: string) {
    const [existing] = await db.select().from(listings).where(eq(listings.id, listingId));
    if (!existing) throw new DomainError("not_found", "Listing not found.");
    await assertFarmOwner(db, existing.farmId, farmerId);
    const [updated] = await db.update(listings).set({ status: "expired" }).where(eq(listings.id, listingId)).returning();
    return updated;
}

export async function getProducts(db: Database) {
    return db.select().from(products).orderBy(asc(products.name));
}

