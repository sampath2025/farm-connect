import { Marketplace } from "@/components/marketplace/marketplace";

// Reads live stock from the database on every request.
export const dynamic = "force-dynamic";

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
    return <Marketplace buyerType="household" title="Fresh from the farm" subtitle="Order by 10 pm for the next morning, or pick a later slot." shopHref="/shop" searchParams={await searchParams} />;
}
