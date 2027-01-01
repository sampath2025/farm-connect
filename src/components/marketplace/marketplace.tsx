import Link from "next/link";
import { Search, X } from "lucide-react";
import { BundleCard } from "@/components/bundles/bundle-card";
import { ListingCard } from "@/components/marketplace/listing-card";
import { SampleLoginButton } from "@/components/sample-login-button";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { db } from "@/db";
import { describeDeliveryDate, istDate } from "@/lib/delivery-date";
import { isSampleUser, SHOW_DEMO_ACCOUNTS } from "@/lib/demo";
import type { BuyerType } from "@/lib/pricing";
import { getBundles } from "@/server/bundles";
import { getMarketplaceListings, marketplaceFilterSchema } from "@/server/listings";
import { deliveryIsOpen } from "@/server/partners";
import { requireRole } from "@/server/session";
import { worldOf } from "@/server/world";
import { cn } from "@/lib/utils";
import { APP_NAME } from "@/lib/brand";

const CATEGORIES = [
    { value: "", label: "All" },
    { value: "vegetable", label: "Vegetables" },
    { value: "fruit", label: "Fruit" },
    { value: "herb", label: "Herbs" },
    { value: "grain", label: "Grains" },
    { value: "other", label: "Spices" },
] as const;

interface MarketplaceProps {
    buyerType: BuyerType;
    title: string;
    subtitle: string;
    /** This buyer's shop, /shop or /restaurant. */
    shopHref: string;
    searchParams: { q?: string; category?: string };
    /** Show only rice sold by the bag. */
    riceBags?: boolean;
}

/** The shop, priced for restaurants (bulk) or households (home delivery). */
export async function Marketplace({ buyerType, title, subtitle, shopHref, searchParams, riceBags = false }: MarketplaceProps) {
    const user = await requireRole([buyerType === "restaurant" ? "restaurant" : "customer"], shopHref);
    const search = typeof searchParams.q === "string" ? searchParams.q.trim().slice(0, 100) : "";
    const parsed = marketplaceFilterSchema.safeParse({
        buyerType,
        search: search || undefined,
        category: riceBags ? undefined : searchParams.category || undefined,
        riceBags: riceBags || undefined,
    });
    const filter = parsed.success ? parsed.data : { buyerType, riceBags };
    const browsing = !riceBags && !search && !filter.category;
    const [listings, bundles, open] = await Promise.all([
        getMarketplaceListings(db, user.id, filter),
        browsing ? getBundles(db, user.id, buyerType) : [],
        deliveryIsOpen(db, worldOf(user.id)),
    ]);
    const now = new Date();
    const today = istDate(now);

    const chipHref = (category: string) => {
        const params = new URLSearchParams();
        if (search) params.set("q", search);
        if (category) params.set("category", category);
        const query = params.toString();
        return query ? `${shopHref}?${query}` : shopHref;
    };
    const chipClass = (active: boolean) =>
        `inline-flex h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors ${active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"}`;

    return (
        <div className="space-y-6">
            <header>
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
                <p className="mt-1 text-sm text-muted-foreground sm:text-base">{subtitle}</p>
            </header>

            {!open && (
                <p role="status" className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                    You can look around and fill a basket now. Orders open as soon as a delivery partner joins in your area.
                </p>
            )}

            <div className="space-y-3">
                <form role="search" action={riceBags ? `${shopHref}/rice` : shopHref} className="relative">
                    <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                    <input type="search" name="q" defaultValue={search} enterKeyHint="search" maxLength={100} className={cn(inputClass, "rounded-full pl-12 pr-12 [&::-webkit-search-cancel-button]:hidden")} placeholder="Search produce or farms" aria-label="Search produce or farms" />
                    {filter.category && <input type="hidden" name="category" value={filter.category} />}
                    {search && (
                        <Link href={riceBags ? `${shopHref}/rice` : chipHref("").split("?")[0]} aria-label="Clear search" className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted">
                            <X className="h-4 w-4" />
                        </Link>
                    )}
                </form>
                {!riceBags && (
                    <nav aria-label="Kinds of produce" className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
                        {CATEGORIES.map((category) => {
                            const active = (filter.category ?? "") === category.value;
                            return (
                                <Link key={category.value} href={chipHref(category.value)} aria-current={active ? "page" : undefined} className={chipClass(active)}>
                                    {category.label}
                                </Link>
                            );
                        })}
                        <Link href={`${shopHref}/rice`} className={chipClass(false)}>
                            Rice bags
                        </Link>
                    </nav>
                )}
            </div>

            {bundles.length > 0 && (
                <section aria-labelledby="boxes" className="space-y-3">
                    <h2 id="boxes" className="text-lg font-semibold">
                        Ready-made boxes
                    </h2>
                    <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:px-0 xl:grid-cols-3">
                        {bundles.map((bundle) => (
                            <BundleCard key={bundle.id} bundle={bundle} />
                        ))}
                    </div>
                </section>
            )}

            {listings.length > 0 ? (
                <section aria-labelledby="produce" className="space-y-3">
                    <h2 id="produce" className="text-lg font-semibold">
                        {search ? `Results for “${search}”` : riceBags ? "From the farms" : "All produce"}
                    </h2>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
                        {listings.map((listing) => (
                            <ListingCard key={listing.id} listing={listing} readyFrom={listing.availableFrom > today ? describeDeliveryDate(listing.availableFrom, now) : null} />
                        ))}
                    </div>
                </section>
            ) : (
                <EmptyShop filtered={Boolean(search || filter.category)} riceBags={riceBags} sample={isSampleUser(user.id)} shopHref={shopHref} buyerType={buyerType} />
            )}
        </div>
    );
}

/** Nothing to show, and why: no match for a search, or no farm has listed anything yet. */
function EmptyShop({ filtered, riceBags, sample, shopHref, buyerType }: { filtered: boolean; riceBags: boolean; sample: boolean; shopHref: string; buyerType: BuyerType }) {
    if (filtered || (riceBags && sample)) {
        return (
            <div className="rounded-2xl border bg-card px-6 py-12 text-center">
                <p className="font-medium">Nothing matches that right now</p>
                <p className="mt-1 text-sm text-muted-foreground">Try another word, or look through everything on sale.</p>
                <Button asChild variant="outline" className="mt-5">
                    <Link href={shopHref}>See all produce</Link>
                </Button>
            </div>
        );
    }
    return (
        <div className="rounded-2xl border bg-card px-6 py-12 text-center">
            <p className="text-4xl" aria-hidden>
                🌱
            </p>
            <p className="mt-4 text-lg font-semibold">No farm has listed {riceBags ? "rice bags" : "a harvest"} yet</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{APP_NAME} is just starting around Nizamabad. Produce shows up here the moment a farmer lists it.</p>
            {SHOW_DEMO_ACCOUNTS && (
                <div className="mt-6">
                    <SampleLoginButton role={buyerType === "restaurant" ? "restaurant" : "customer"} variant="outline">
                        Look around the sample shop
                    </SampleLoginButton>
                    <p className="mt-2 text-xs text-muted-foreground">Sample farms and orders, so you can see how it works.</p>
                </div>
            )}
        </div>
    );
}
