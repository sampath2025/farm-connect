import { Marketplace } from "@/components/marketplace/marketplace";

export const dynamic = "force-dynamic";

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
    return (
        <Marketplace
            buyerType="household"
            title="Fresh from the farm"
            subtitle="Order any amount and pick a home delivery slot that suits you."
            checkoutHref="/shop/checkout"
            riceHref="/shop/rice"
            searchParams={await searchParams}
        />
    );
}
