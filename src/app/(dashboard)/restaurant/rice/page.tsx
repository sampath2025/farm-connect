import { Marketplace } from "@/components/marketplace/marketplace";

export const dynamic = "force-dynamic";

export default async function RestaurantRicePage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
    return (
        <Marketplace
            buyerType="restaurant"
            title="Rice bags from the farm"
            subtitle="Buy rice by the bag straight from the farmer, delivered with the next morning route."
            checkoutHref="/restaurant/checkout"
            riceHref="/restaurant/rice"
            riceBags
            searchParams={await searchParams}
        />
    );
}
