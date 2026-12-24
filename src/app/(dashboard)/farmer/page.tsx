import Link from "next/link";
import { FarmSetupForm, ListingActions, NewListingForm } from "@/components/farmer/forms";
import { HarvestList } from "@/components/farmer/harvest-list";
import { shortOrderId } from "@/components/orders/orders-list";
import { StatusBadge } from "@/components/orders/status-badge";
import { FarmerPayouts } from "@/components/payouts/farmer-payouts";
import { ProduceImage } from "@/components/produce-image";
import { db } from "@/db";
import { addDays, cutoffFor, describeDeliveryDate, istDate } from "@/lib/delivery-date";
import { formatPaise } from "@/lib/pricing";
import { getListingsForFarmer, getProducts } from "@/server/listings";
import { getHarvestList, getOrdersForFarmer } from "@/server/orders";
import { getPayoutsForFarmer } from "@/server/payouts";
import { getFarmsForOwner } from "@/server/profile";
import { requireRole } from "@/server/session";

export const dynamic = "force-dynamic";

const OPEN = new Set(["pending", "confirmed", "out_for_delivery"]);

export default async function FarmerPage() {
    const user = await requireRole(["farmer"], "/farmer");
    const farms = await getFarmsForOwner(db, user.id);

    if (farms.length === 0) {
        return (
            <div className="space-y-6">
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Welcome, {user.name}</h1>
                <FarmSetupForm />
            </div>
        );
    }

    const now = new Date();
    const today = istDate(now);
    const harvestDate = addDays(today, 1);
    const harvestCutoff = cutoffFor(harvestDate);
    const [allRows, products, orders, harvest, payoutSummary] = await Promise.all([
        getListingsForFarmer(db, user.id),
        getProducts(db),
        getOrdersForFarmer(db, user.id),
        getHarvestList(db, user.id, harvestDate),
        getPayoutsForFarmer(db, user.id),
    ]);
    const rows = allRows.filter(({ listing }) => listing.status !== "expired");

    // What the farmer earns is their own price; the margin and delivery fee aren't theirs.
    const earnings = (lines: (typeof orders)[number]["lines"]) => lines.reduce((sum, { item }) => sum + item.basePricePaise * item.quantity, 0);
    const month = today.slice(0, 7);
    const deliveredThisMonth = orders.filter(({ order }) => order.status === "delivered" && istDate(order.updatedAt).startsWith(month)).reduce((sum, { lines }) => sum + earnings(lines), 0);

    const stats = [
        { label: "On sale", value: rows.filter(({ listing }) => listing.status === "active" && !listing.hiddenAt).length },
        { label: "Open orders", value: orders.filter(({ order }) => OPEN.has(order.status)).length },
        { label: "Sold this month", value: formatPaise(deliveredThisMonth) },
    ];

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{farms[0].name}</h1>
                    <p className="mt-1 text-sm text-muted-foreground sm:text-base">List what you&apos;re harvesting, and see what to pick for tomorrow.</p>
                </div>
                <NewListingForm farms={farms.map((f) => ({ id: f.id, name: f.name }))} products={products.map((p) => ({ id: p.id, name: p.name, unit: p.unit }))} />
            </div>

            <dl className="grid grid-cols-3 divide-x rounded-2xl border bg-card py-4 text-center">
                {stats.map(({ label, value }) => (
                    <div key={label} className="flex flex-col-reverse px-2">
                        <dt className="text-xs text-muted-foreground sm:text-sm">{label}</dt>
                        <dd className="truncate text-xl font-bold tabular-nums sm:text-2xl">{value}</dd>
                    </div>
                ))}
            </dl>

            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
                {/* First on phones: what to pick for tomorrow is what a farmer opens the app for. */}
                <div className="space-y-6 lg:order-last">
                    <HarvestList rows={harvest} dayLabel={describeDeliveryDate(harvestDate, now)} cutoff={harvestCutoff} closed={now >= harvestCutoff} />
                    <FarmerPayouts summary={payoutSummary} />
                </div>

                <div className="min-w-0 space-y-6">
                    <section aria-labelledby="produce" className="rounded-2xl border bg-card">
                        <h2 id="produce" className="border-b px-4 py-3.5 font-semibold sm:px-5">
                            Your produce
                        </h2>
                        {rows.length === 0 ? (
                            <p className="px-5 py-10 text-center text-sm text-muted-foreground">Nothing listed yet. Tap List a harvest to start selling.</p>
                        ) : (
                            <ul className="divide-y">
                                {rows.map(({ listing, product }) => (
                                    <li key={listing.id} className="flex items-center gap-3 p-3 sm:px-5">
                                        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-muted">
                                            <ProduceImage decorative src={product.imageUrl} name={product.name} category={product.category} sizes="56px" emojiClass="text-2xl" />
                                        </div>
                                        <div className="min-w-0 flex-1 text-sm">
                                            <p className="truncate font-medium">{listing.title}</p>
                                            <p className="text-muted-foreground">
                                                {formatPaise(listing.basePricePaise)} per {product.unit}, {listing.quantityAvailable} left
                                            </p>
                                            {listing.hiddenAt ? (
                                                <p className="text-xs font-medium text-destructive">
                                                    Taken down after a report.{" "}
                                                    <Link href="/contact" className="underline underline-offset-2">
                                                        Ask why
                                                    </Link>
                                                </p>
                                            ) : listing.status === "sold_out" ? (
                                                <p className="text-xs font-medium text-amber-800">Sold out. Edit the stock to sell more.</p>
                                            ) : (
                                                listing.availableFrom > today && <p className="text-xs text-muted-foreground">Ready from {describeDeliveryDate(listing.availableFrom, now)}</p>
                                            )}
                                        </div>
                                        <ListingActions listing={listing} unit={product.unit} />
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    <section aria-labelledby="orders" className="rounded-2xl border bg-card">
                        <h2 id="orders" className="border-b px-4 py-3.5 font-semibold sm:px-5">
                            Orders with your produce
                        </h2>
                        {orders.length === 0 ? (
                            <p className="px-5 py-10 text-center text-sm text-muted-foreground">No orders yet. They show up here as soon as a buyer orders.</p>
                        ) : (
                            <ul className="divide-y">
                                {orders.slice(0, 20).map(({ order, lines }) => (
                                    <li key={order.id} className="space-y-1 p-4 text-sm sm:px-5">
                                        <div className="flex items-center justify-between gap-3">
                                            <p className="font-medium">
                                                {order.buyerType === "restaurant" ? "Restaurant" : "Home"} <span className="font-normal text-muted-foreground">#{shortOrderId(order.id)}</span>
                                            </p>
                                            <p className="font-semibold tabular-nums">{formatPaise(earnings(lines))}</p>
                                        </div>
                                        <p className="text-muted-foreground">{lines.map(({ item, listing }) => `${listing.title} × ${item.quantity}`).join(", ")}</p>
                                        <StatusBadge status={order.status} />
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </div>
            </div>
        </div>
    );
}
