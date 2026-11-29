import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Search, Wheat } from "lucide-react";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { BundleCard } from "@/components/bundles/bundle-card";
import { CartLink } from "@/components/cart-link";
import { Button } from "@/components/ui/button";
import { db } from "@/db";
import { formatPaise, pricePerKgPaise, type BuyerType } from "@/lib/pricing";
import { getBundles } from "@/server/bundles";
import { getMarketplaceListings, marketplaceFilterSchema } from "@/server/listings";

const CATEGORIES = [
    { value: "", label: "All produce" },
    { value: "vegetable", label: "Vegetables" },
    { value: "fruit", label: "Fruit" },
    { value: "herb", label: "Herbs" },
    { value: "grain", label: "Grains" },
] as const;

const CATEGORY_ICON: Record<string, string> = { vegetable: "🥬", fruit: "🍎", herb: "🌿", grain: "🌾" };

const inputClass =
    "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

interface MarketplaceProps {
    buyerType: BuyerType;
    title: string;
    subtitle: string;
    checkoutHref: string;
    searchParams: { q?: string; category?: string };
    /** Where the farm-direct rice bags live for this buyer type. */
    riceHref: string;
    /** Show only rice sold by the bag. */
    riceBags?: boolean;
}

/** The live marketplace, priced for restaurants (bulk) or households (home delivery). */
export async function Marketplace({ buyerType, title, subtitle, checkoutHref, searchParams, riceHref, riceBags = false }: MarketplaceProps) {
    const parsed = marketplaceFilterSchema.safeParse({
        buyerType,
        search: searchParams.q || undefined,
        category: riceBags ? undefined : searchParams.category || undefined,
        riceBags: riceBags || undefined,
    });
    const filter = parsed.success ? parsed.data : { buyerType, riceBags };
    const browsing = !riceBags && !searchParams.q && !searchParams.category;
    const [listings, bundles] = await Promise.all([getMarketplaceListings(db, filter), browsing ? getBundles(db, buyerType) : []]);

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">{title}</h2>
                    <p className="text-sm sm:text-base text-muted-foreground">{subtitle}</p>
                </div>
                <CartLink href={checkoutHref} />
            </div>

            {!riceBags && (
                <Link
                    href={riceHref}
                    className="flex items-center gap-3 rounded-xl border bg-amber-50 dark:bg-amber-950 px-4 py-3 text-sm hover:shadow-sm transition-shadow"
                >
                    <Wheat className="h-5 w-5 text-amber-700 dark:text-amber-300 shrink-0" />
                    <span className="flex-1">
                        <span className="font-semibold">Rice bags straight from the farm.</span>{" "}
                        <span className="text-muted-foreground">10 and 25 kg bags from the grower, with no city store in between.</span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                </Link>
            )}

            <form className="flex flex-col sm:flex-row gap-2 sm:gap-4" role="search">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input
                        name="q"
                        defaultValue={searchParams.q}
                        className={`${inputClass} pl-10`}
                        placeholder="Search produce or farms"
                        aria-label="Search produce or farms"
                    />
                </div>
                {!riceBags && (
                    <select name="category" defaultValue={searchParams.category ?? ""} className={`${inputClass} sm:w-44`} aria-label="Category">
                        {CATEGORIES.map((c) => (
                            <option key={c.value} value={c.value}>
                                {c.label}
                            </option>
                        ))}
                    </select>
                )}
                <Button type="submit" variant="outline">
                    Search
                </Button>
            </form>

            {bundles.length > 0 && (
                <section aria-labelledby="bundles-heading" className="space-y-3">
                    <div>
                        <h3 id="bundles-heading" className="font-semibold text-lg">
                            Ready-made boxes
                        </h3>
                        <p className="text-sm text-muted-foreground">Everything in one tap, packed from the farms that have it today.</p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {bundles.map((bundle) => (
                            <BundleCard key={bundle.id} bundle={bundle} />
                        ))}
                    </div>
                </section>
            )}

            {listings.length === 0 ? (
                <div className="rounded-xl border bg-card p-10 text-center text-muted-foreground">
                    {riceBags ? "No farmer has rice bags listed right now." : "Nothing matches that search right now."}
                </div>
            ) : (
                <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                    {listings.map((listing) => (
                        <div
                            key={listing.id}
                            className="group relative rounded-xl border bg-card shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden flex flex-col"
                        >
                            <div className="aspect-[4/3] bg-muted relative overflow-hidden">
                                {listing.product.imageUrl && (
                                    <Image
                                        src={listing.product.imageUrl}
                                        alt={listing.product.name}
                                        fill
                                        sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw"
                                        className="object-cover transition-transform duration-500 group-hover:scale-110"
                                    />
                                )}
                                <div className="absolute top-3 left-3 flex gap-2">
                                    <span className="bg-background/90 backdrop-blur px-2 py-1 rounded-full text-xs font-semibold shadow-sm border flex items-center gap-1">
                                        {CATEGORY_ICON[listing.product.category] ?? "🌱"}
                                        <span className="capitalize">{listing.product.category}</span>
                                    </span>
                                    {listing.farm.certifiedOrganic && (
                                        <span className="bg-green-600 text-white px-2 py-1 rounded-full text-xs font-semibold shadow-sm">Organic</span>
                                    )}
                                </div>
                                <div className="absolute top-3 right-3 bg-background/90 backdrop-blur px-2 py-1 rounded-md text-xs font-medium shadow-sm border">
                                    From {new Date(listing.availableFrom).toLocaleDateString("en-IN", { month: "short", day: "numeric" })}
                                </div>
                            </div>

                            <div className="p-5 flex-1 flex flex-col">
                                <h3 className="font-bold text-lg tracking-tight line-clamp-1">{listing.title}</h3>
                                <p className="mt-1 text-sm text-muted-foreground line-clamp-1">
                                    {listing.farm.name}, {listing.farm.district}
                                </p>

                                <div className="mt-auto pt-4 border-t flex items-center justify-between gap-4">
                                    <div>
                                        <div className="font-bold text-2xl text-primary">{formatPaise(listing.pricePaise)}</div>
                                        <div className="text-xs text-muted-foreground font-medium">
                                            per {listing.packSizeKg ? `${listing.packSizeKg} kg ${listing.product.unit}` : listing.product.unit}
                                            {listing.packSizeKg && ` (${formatPaise(pricePerKgPaise(listing.pricePaise, listing.packSizeKg))}/kg)`}
                                            {listing.minOrder > 1 && ` · min ${listing.minOrder}`} · {listing.quantityAvailable} left
                                        </div>
                                    </div>
                                    <div className="w-32">
                                        <AddToCartButton
                                            listing={{
                                                listingId: listing.id,
                                                title: listing.title,
                                                unit: listing.product.unit,
                                                imageUrl: listing.product.imageUrl,
                                                pricePaise: listing.pricePaise,
                                                minOrder: listing.minOrder,
                                                quantityAvailable: listing.quantityAvailable,
                                            }}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
