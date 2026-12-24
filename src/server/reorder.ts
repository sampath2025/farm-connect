import { and, eq, inArray } from "drizzle-orm";
import type { Database } from "@/db/client";
import { farms, listings, orderItems, orders, products } from "@/db/schema";
import { unitPricePaise } from "@/lib/pricing";
import { DomainError } from "./errors";
import { listingsFor } from "./listings";

export interface ReorderLine {
    listingId: string;
    title: string;
    unit: string;
    imageUrl: string | null;
    pricePaise: number;
    minOrder: number;
    quantityAvailable: number;
    availableFrom: string;
    quantity: number;
}

/**
 * The lines of a past order as they can be bought today, Choco-style "order again":
 * today's price, the same quantity kept within today's minimum and stock,
 * and the names of anything no longer for sale.
 */
export async function getReorderLines(db: Database, buyerId: string, orderId: string) {
    const [order] = await db.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.buyerId, buyerId)));
    if (!order) throw new DomainError("not_found", "Order not found.");

    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
    const wanted = items.map((i) => i.listingId);
    const rows = await db
        .select({ listing: listings, product: products })
        .from(listings)
        .innerJoin(products, eq(listings.productId, products.id))
        .where(inArray(listings.id, wanted));
    const byId = new Map(rows.map((row) => [row.listing.id, row]));
    const forSale = new Set(
        (
            await db
                .select({ id: listings.id })
                .from(listings)
                .innerJoin(farms, eq(listings.farmId, farms.id))
                .where(and(inArray(listings.id, wanted), listingsFor(db, buyerId)))
        ).map((row) => row.id)
    );

    const lines: ReorderLine[] = [];
    const unavailable: string[] = [];
    for (const item of items) {
        const row = byId.get(item.listingId);
        if (!row) continue;
        const { listing, product } = row;
        const minOrder = order.buyerType === "restaurant" ? listing.minOrderRestaurant : listing.minOrderHousehold;
        if (!forSale.has(listing.id) || listing.quantityAvailable < minOrder) {
            unavailable.push(listing.title);
            continue;
        }
        lines.push({
            listingId: listing.id,
            title: listing.title,
            unit: product.unit,
            imageUrl: product.imageUrl,
            pricePaise: unitPricePaise(listing.basePricePaise, order.buyerType),
            minOrder,
            quantityAvailable: listing.quantityAvailable,
            availableFrom: listing.availableFrom,
            quantity: Math.min(Math.max(item.quantity, minOrder), listing.quantityAvailable),
        });
    }
    return { lines, unavailable };
}
