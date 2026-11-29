import { Marketplace } from "@/components/marketplace/marketplace";

// Reads live stock from the database on every request.
export const dynamic = "force-dynamic";

export default async function RestaurantPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
    return (
        <div className="grid lg:grid-cols-[1fr_320px] gap-6">
            <Marketplace
                buyerType="restaurant"
                title="Marketplace"
                subtitle="Source fresh ingredients in bulk, directly from local farms."
                checkoutHref="/restaurant/checkout"
                riceHref="/restaurant/rice"
                searchParams={await searchParams}
            />

            {/* Right Sidebar - Mission Cards */}
            <div className="space-y-4">
                {/* Mission & Goals */}
                <div className="p-6 rounded-xl border bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950 dark:to-emerald-950 shadow-sm">
                    <h3 className="font-bold text-lg mb-3 flex items-center gap-2">
                        🎯 Our Mission
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                        Bringing farm-fresh ingredients directly to your kitchen. We connect restaurants with local farmers for the freshest, highest-quality produce at fair prices.
                    </p>
                </div>

                {/* How Restaurants Benefit */}
                <div className="p-6 rounded-xl border bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-950 dark:to-cyan-950 shadow-sm">
                    <h3 className="font-bold text-lg mb-3 flex items-center gap-2">
                        🍽️ Your Benefits
                    </h3>
                    <ul className="text-sm text-muted-foreground space-y-2">
                        <li className="flex items-start gap-2">
                            <span className="text-green-600 dark:text-green-400 mt-0.5">✓</span>
                            <span>Fresh produce delivered within 24 hours</span>
                        </li>
                        <li className="flex items-start gap-2">
                            <span className="text-green-600 dark:text-green-400 mt-0.5">✓</span>
                            <span>Know exactly where your food comes from</span>
                        </li>
                        <li className="flex items-start gap-2">
                            <span className="text-green-600 dark:text-green-400 mt-0.5">✓</span>
                            <span>Better prices than wholesale markets</span>
                        </li>
                    </ul>
                </div>

                {/* How It Helps */}
                <div className="p-6 rounded-xl border bg-gradient-to-br from-orange-50 to-amber-50 dark:from-orange-950 dark:to-amber-950 shadow-sm">
                    <h3 className="font-bold text-lg mb-3 flex items-center gap-2">
                        🌱 Why Direct Sourcing?
                    </h3>
                    <ul className="text-sm text-muted-foreground space-y-2">
                        <li className="flex items-start gap-2">
                            <span className="text-green-600 dark:text-green-400 mt-0.5">✓</span>
                            <span>Support local farmers directly</span>
                        </li>
                        <li className="flex items-start gap-2">
                            <span className="text-green-600 dark:text-green-400 mt-0.5">✓</span>
                            <span>Serve the freshest meals to your customers</span>
                        </li>
                        <li className="flex items-start gap-2">
                            <span className="text-green-600 dark:text-green-400 mt-0.5">✓</span>
                            <span>Build sustainable food systems</span>
                        </li>
                    </ul>
                </div>
            </div>
        </div>
    );
}
