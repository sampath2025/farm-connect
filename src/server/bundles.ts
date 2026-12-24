import { and, asc, eq, inArray, lte } from "drizzle-orm";
import type { Database } from "@/db/client";
import { farms, listings, products } from "@/db/schema";
import { istDate } from "@/lib/delivery-date";
import { unitPricePaise, type BuyerType } from "@/lib/pricing";
import { listingsFor } from "./listings";
import type { ReorderLine } from "./reorder";

export interface BundleDefinition {
    id: string;
    name: string;
    description: string;
    buyerType: BuyerType;
    /** Products, not listings, so a box keeps working as farmers add and sell out listings. */
    items: { productId: string; quantity: number }[];
}

/**
 * Ready-made boxes, filled from whichever farm has each product today.
 * They make a full basket one tap away, which clears the delivery minimums and the small cart fee.
 */
export const BUNDLES: BundleDefinition[] = [
    {
        id: "weekly-veg-box",
        name: "Weekly vegetable box",
        description: "Onions, potatoes, okra, chillies and coriander for a family's week.",
        buyerType: "household",
        items: [
            { productId: "p2", quantity: 2 },
            { productId: "p8", quantity: 2 },
            { productId: "p5", quantity: 1 },
            { productId: "p6", quantity: 1 },
            { productId: "p4", quantity: 2 },
        ],
    },
    {
        id: "dal-chawal-box",
        name: "Rice and staples box",
        description: "Sona Masoori rice with onions and potatoes, the basics for a month of meals.",
        buyerType: "household",
        items: [
            { productId: "p3", quantity: 5 },
            { productId: "p2", quantity: 3 },
            { productId: "p8", quantity: 3 },
        ],
    },
    {
        id: "kitchen-staples",
        name: "Kitchen staples box",
        description: "A restaurant week of onions, potatoes, chillies and coriander.",
        buyerType: "restaurant",
        items: [
            { productId: "p2", quantity: 25 },
            { productId: "p8", quantity: 25 },
            { productId: "p6", quantity: 5 },
            { productId: "p4", quantity: 20 },
        ],
    },
];

export interface Bundle {
    id: string;
    name: string;
    description: string;
    lines: ReorderLine[];
    totalPaise: number;
    /** Product names no farm has in stock today; the box goes out without them. */
    unavailable: string[];
}

/**
 * The boxes for one buyer type, priced for today. Each product comes from its cheapest
 * active listing with enough stock, at the buyer's price, and never below that listing's
 * minimum order. A box with nothing in stock is left out.
 */
export async function getBundles(
    db: Database,
    viewerId: string,
    buyerType: BuyerType,
    definitions: BundleDefinition[] = BUNDLES,
    now = new Date()
): Promise<Bundle[]> {
    const mine = definitions.filter((b) => b.buyerType === buyerType);
    const productIds = [...new Set(mine.flatMap((b) => b.items.map((i) => i.productId)))];
    if (productIds.length === 0) return [];

    const rows = await db
        .select({ listing: listings, product: products })
        .from(listings)
        .innerJoin(products, eq(listings.productId, products.id))
        .innerJoin(farms, eq(listings.farmId, farms.id))
        // Only what is already harvested, so a box can always go out on the next delivery.
        .where(and(listingsFor(db, viewerId), inArray(listings.productId, productIds), lte(listings.availableFrom, istDate(now))))
        .orderBy(asc(listings.basePricePaise), asc(listings.id));
    const productNames = new Map(
        (await db.select({ id: products.id, name: products.name }).from(products).where(inArray(products.id, productIds))).map((p) => [p.id, p.name])
    );

    const bundles: Bundle[] = [];
    for (const definition of mine) {
        const lines: ReorderLine[] = [];
        const unavailable: string[] = [];
        for (const item of definition.items) {
            const row = rows.find(({ listing }) => {
                const minOrder = buyerType === "restaurant" ? listing.minOrderRestaurant : listing.minOrderHousehold;
                return listing.productId === item.productId && listing.quantityAvailable >= Math.max(item.quantity, minOrder);
            });
            if (!row) {
                unavailable.push(productNames.get(item.productId) ?? item.productId);
                continue;
            }
            const { listing, product } = row;
            const minOrder = buyerType === "restaurant" ? listing.minOrderRestaurant : listing.minOrderHousehold;
            lines.push({
                listingId: listing.id,
                title: listing.title,
                unit: product.unit,
                imageUrl: product.imageUrl,
                pricePaise: unitPricePaise(listing.basePricePaise, buyerType),
                minOrder,
                quantityAvailable: listing.quantityAvailable,
            availableFrom: listing.availableFrom,
                quantity: Math.max(item.quantity, minOrder),
            });
        }
        if (lines.length === 0) continue;
        bundles.push({
            id: definition.id,
            name: definition.name,
            description: definition.description,
            lines,
            totalPaise: lines.reduce((sum, line) => sum + line.pricePaise * line.quantity, 0),
            unavailable,
        });
    }
    return bundles;
}
