import { Marketplace } from "@/components/marketplace/marketplace";

// Reads live stock from the database on every request.
export const dynamic = "force-dynamic";

export default async function RestaurantPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
    return <Marketplace buyerType="restaurant" title="Order for your kitchen" subtitle="Order by 10 pm and it arrives on the next morning’s route." shopHref="/restaurant" searchParams={await searchParams} />;
}
