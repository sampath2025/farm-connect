import { Sprout } from "lucide-react";
import { formatQuantity } from "@/lib/delivery-run";
import { formatPaise } from "@/lib/pricing";
import type { getHarvestList } from "@/server/orders";

type HarvestRow = Awaited<ReturnType<typeof getHarvestList>>[number];

const timeFormat = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** Tomorrow's pick list: harvest to order, not to guess. */
export function HarvestList({ rows, dayLabel, cutoff, closed }: { rows: HarvestRow[]; dayLabel: string; cutoff: Date; closed: boolean }) {
    const total = rows.reduce((sum, row) => sum + row.earningsPaise, 0);
    return (
        <div className="rounded-2xl border bg-card p-5 space-y-3">
            <div>
                <h2 className="font-bold text-lg flex items-center gap-2">
                    <Sprout className="h-5 w-5 text-primary" /> Harvest for {dayLabel}
                </h2>
                <p className="text-xs text-muted-foreground">
                    {closed ? "Orders are closed. This list is final." : `Orders close at ${timeFormat.format(cutoff)} tonight, so this can still grow.`}
                </p>
            </div>
            {rows.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nothing ordered for {dayLabel} yet.</p>
            ) : (
                <>
                    <ul className="divide-y text-sm">
                        {rows.map((row) => (
                            <li key={row.listingId} className="flex justify-between gap-3 py-2">
                                <span>
                                    {row.title}
                                    <span className="block text-xs text-muted-foreground">
                                        {row.orders} {row.orders === 1 ? "order" : "orders"}
                                    </span>
                                </span>
                                <span className="font-semibold tabular-nums">{formatQuantity(row.quantity, row.unit)}</span>
                            </li>
                        ))}
                    </ul>
                    <div className="flex justify-between border-t pt-2 text-sm">
                        <span className="text-muted-foreground">You earn</span>
                        <span className="font-semibold tabular-nums">{formatPaise(total)}</span>
                    </div>
                </>
            )}
        </div>
    );
}
