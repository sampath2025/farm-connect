import { Marketplace } from "@/components/marketplace/marketplace";

export const dynamic = "force-dynamic";

export default async function RestaurantRicePage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
    return <Marketplace riceBags buyerType="restaurant" title="Rice bags from the farm" subtitle="10 and 25 kg bags from the farmer who grew the rice." shopHref="/restaurant" searchParams={await searchParams} />;
}
