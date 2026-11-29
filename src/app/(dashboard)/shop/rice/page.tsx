import { Marketplace } from "@/components/marketplace/marketplace";

export const dynamic = "force-dynamic";

export default async function ShopRicePage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
    return (
        <Marketplace
            buyerType="household"
            title="Rice bags from the farm"
            subtitle="Order a 10 or 25 kg bag straight from the farmer who grew it, delivered in your home slot."
            checkoutHref="/shop/checkout"
            riceHref="/shop/rice"
            riceBags
            searchParams={await searchParams}
        />
    );
}
