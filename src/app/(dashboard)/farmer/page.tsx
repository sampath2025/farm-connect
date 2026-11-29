import Image from "next/image";
import { Package, ClipboardList } from "lucide-react";
import { FarmSetupForm, ListingActions, NewListingForm } from "@/components/farmer/forms";
import { HarvestList } from "@/components/farmer/harvest-list";
import { StatusBadge } from "@/components/orders/status-badge";
import { FarmerPayouts } from "@/components/payouts/farmer-payouts";
import { shortOrderId } from "@/components/orders/orders-list";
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
const LISTING_STATUS: Record<string, string> = { active: "Active", sold_out: "Sold out", draft: "Draft", expired: "Archived" };
const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

export default async function FarmerPage() {
    const user = await requireRole(["farmer"], "/farmer");
    const farms = await getFarmsForOwner(db, user.id);

    if (farms.length === 0) {
        return (
            <div className="space-y-6">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">Welcome, {user.name}</h2>
                <FarmSetupForm />
            </div>
        );
    }

    const now = new Date();
    const harvestDate = addDays(istDate(now), 1);
    const harvestCutoff = cutoffFor(harvestDate);
    const [rows, products, orders, harvest, payoutSummary] = await Promise.all([
        getListingsForFarmer(db, user.id),
        getProducts(db),
        getOrdersForFarmer(db, user.id),
        getHarvestList(db, user.id, harvestDate),
        getPayoutsForFarmer(db, user.id),
    ]);

    // What the farmer earns is their base price; the margin and delivery fee go to the delivery partner.
    const earnings = (lines: (typeof orders)[number]["lines"]) =>
        lines.reduce((sum, { item }) => sum + item.basePricePaise * item.quantity, 0);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const revenueThisMonth = orders
        .filter(({ order }) => order.status === "delivered" && order.updatedAt >= monthStart)
        .reduce((sum, { lines }) => sum + earnings(lines), 0);
    const openOrders = orders.filter(({ order }) => OPEN.has(order.status));
    const activeListings = rows.filter(({ listing }) => listing.status === "active").length;

    return (
        <div className="grid lg:grid-cols-[1fr_320px] gap-6">
            <div className="space-y-6 min-w-0">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div>
                        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">{farms[0].name}</h2>
                        <p className="text-sm sm:text-base text-muted-foreground">Manage your inventory and see incoming orders.</p>
                    </div>
                    <NewListingForm farms={farms.map((f) => ({ id: f.id, name: f.name }))} products={products.map((p) => ({ id: p.id, name: p.name, unit: p.unit }))} />
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                    <div className="p-6 rounded-xl border bg-card shadow-sm">
                        <div className="text-sm font-medium text-muted-foreground">Active listings</div>
                        <div className="text-2xl font-bold mt-2">{activeListings}</div>
                    </div>
                    <div className="p-6 rounded-xl border bg-card shadow-sm">
                        <div className="text-sm font-medium text-muted-foreground">Open orders</div>
                        <div className="text-2xl font-bold mt-2">{openOrders.length}</div>
                    </div>
                    <div className="p-6 rounded-xl border bg-card shadow-sm">
                        <div className="text-sm font-medium text-muted-foreground">Delivered this month</div>
                        <div className="text-2xl font-bold mt-2">{formatPaise(revenueThisMonth)}</div>
                    </div>
                </div>

                <div className="border rounded-xl bg-card shadow-sm overflow-hidden">
                    <div className="p-6 border-b">
                        <h3 className="font-semibold flex items-center gap-2">
                            <Package className="h-5 w-5 text-primary" /> Inventory
                        </h3>
                    </div>
                    <div className="relative w-full overflow-auto">
                        <table className="w-full text-sm text-left">
                            <thead>
                                <tr className="border-b">
                                    <th className="h-12 px-4 font-medium text-muted-foreground">Product</th>
                                    <th className="h-12 px-4 font-medium text-muted-foreground">Quantity</th>
                                    <th className="h-12 px-4 font-medium text-muted-foreground">Your price</th>
                                    <th className="h-12 px-4 font-medium text-muted-foreground">Available</th>
                                    <th className="h-12 px-4 font-medium text-muted-foreground">Status</th>
                                    <th className="h-12 px-4 font-medium text-muted-foreground text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map(({ listing, product }) => (
                                    <tr key={listing.id} className="border-b last:border-0 hover:bg-muted/50">
                                        <td className="p-4 font-medium">
                                            <div className="flex items-center gap-3">
                                                <div className="relative w-10 h-10 rounded-md overflow-hidden bg-muted flex-shrink-0">
                                                    {product.imageUrl && <Image src={product.imageUrl} alt="" fill sizes="40px" className="object-cover" />}
                                                </div>
                                                <span>{listing.title}</span>
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            {listing.quantityAvailable} {product.unit}
                                        </td>
                                        <td className="p-4">{formatPaise(listing.basePricePaise)}</td>
                                        <td className="p-4">{dateFormat.format(new Date(listing.availableFrom))}</td>
                                        <td className="p-4">
                                            <span className="inline-flex rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground">
                                                {LISTING_STATUS[listing.status] ?? listing.status}
                                            </span>
                                        </td>
                                        <td className="p-4 text-right">
                                            <ListingActions listing={listing} />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="border rounded-xl bg-card shadow-sm">
                    <div className="p-6 border-b">
                        <h3 className="font-semibold flex items-center gap-2">
                            <ClipboardList className="h-5 w-5 text-primary" /> Orders with your produce
                        </h3>
                    </div>
                    {orders.length === 0 ? (
                        <p className="p-6 text-sm text-muted-foreground">No orders yet. They show up here as soon as a buyer orders.</p>
                    ) : (
                        <ul className="divide-y">
                            {orders.slice(0, 20).map(({ order, lines }) => (
                                <li key={order.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                                    <div>
                                        <div className="font-medium">
                                            #{shortOrderId(order.id)} · {order.buyerType === "restaurant" ? "Restaurant" : "Home delivery"}
                                        </div>
                                        <div className="text-muted-foreground">
                                            {lines.map(({ item, listing }) => `${listing.title} × ${item.quantity}`).join(", ")}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="font-semibold tabular-nums">{formatPaise(earnings(lines))}</span>
                                        <StatusBadge status={order.status} />
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>

            {/* Right Sidebar - Mission Cards */}
            <div className="space-y-4">
                <HarvestList rows={harvest} dayLabel={describeDeliveryDate(harvestDate, now)} cutoff={harvestCutoff} closed={now >= harvestCutoff} />
                <FarmerPayouts summary={payoutSummary} />

                {/* Mission & Goals */}
                <div className="p-6 rounded-xl border bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950 dark:to-emerald-950 shadow-sm">
                    <h3 className="font-bold text-lg mb-3 flex items-center gap-2">
                        🎯 Our Mission
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                        Empowering farmers with direct market access and fair pricing. We connect you directly with restaurants, eliminating middlemen and ensuring you get the value you deserve for your hard work.
                    </p>
                </div>

                {/* How Farmers Benefit */}
                <div className="p-6 rounded-xl border bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-950 dark:to-cyan-950 shadow-sm">
                    <h3 className="font-bold text-lg mb-3 flex items-center gap-2">
                        💰 Your Benefits
                    </h3>
                    <ul className="text-sm text-muted-foreground space-y-2">
                        <li className="flex items-start gap-2">
                            <span className="text-green-600 dark:text-green-400 mt-0.5">✓</span>
                            <span>Set your own prices - no corporate control</span>
                        </li>
                        <li className="flex items-start gap-2">
                            <span className="text-green-600 dark:text-green-400 mt-0.5">✓</span>
                            <span>Paid the day after delivery</span>
                        </li>
                        <li className="flex items-start gap-2">
                            <span className="text-green-600 dark:text-green-400 mt-0.5">✓</span>
                            <span>Direct communication with buyers</span>
                        </li>
                    </ul>
                </div>

                {/* How It Helps */}
                <div className="p-6 rounded-xl border bg-gradient-to-br from-orange-50 to-amber-50 dark:from-orange-950 dark:to-amber-950 shadow-sm">
                    <h3 className="font-bold text-lg mb-3 flex items-center gap-2">
                        🌾 The Problem We Solve
                    </h3>
                    <ul className="text-sm text-muted-foreground space-y-2">
                        <li className="flex items-start gap-2">
                            <span className="text-red-600 dark:text-red-400 mt-0.5">✗</span>
                            <span>No more waiting for crops to sell</span>
                        </li>
                        <li className="flex items-start gap-2">
                            <span className="text-red-600 dark:text-red-400 mt-0.5">✗</span>
                            <span>No unfair prices from middlemen</span>
                        </li>
                        <li className="flex items-start gap-2">
                            <span className="text-green-600 dark:text-green-400 mt-0.5">✓</span>
                            <span>Fresh produce reaches consumers faster</span>
                        </li>
                    </ul>
                </div>
            </div>
        </div>
    );
}
