import { Wallet } from "lucide-react";
import { formatPaise } from "@/lib/pricing";
import type { getPayoutsForFarmer } from "@/server/payouts";

type Summary = Awaited<ReturnType<typeof getPayoutsForFarmer>>;

const dayFormat = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const day = (date: string) => dayFormat.format(new Date(`${date}T00:00:00Z`));

/** What the farmer is owed and when, so they never have to chase payment. */
export function FarmerPayouts({ summary }: { summary: Summary }) {
    return (
        <div className="p-6 rounded-xl border bg-card shadow-sm space-y-3">
            <h3 className="font-bold text-lg flex items-center gap-2">
                <Wallet className="h-5 w-5 text-primary" /> Payouts
            </h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                    <div className="text-muted-foreground">On the way</div>
                    <div className="text-xl font-bold tabular-nums">{formatPaise(summary.pendingPaise)}</div>
                    {summary.nextDueOn && <div className="text-xs text-muted-foreground">Next on {day(summary.nextDueOn)}</div>}
                </div>
                <div>
                    <div className="text-muted-foreground">Paid so far</div>
                    <div className="text-xl font-bold tabular-nums">{formatPaise(summary.paidPaise)}</div>
                </div>
            </div>
            {summary.rows.length === 0 ? (
                <p className="text-sm text-muted-foreground">You&apos;re paid the day after each delivery. Payouts show up here.</p>
            ) : (
                <ul className="divide-y text-sm">
                    {summary.rows.slice(0, 5).map(({ payout }) => (
                        <li key={payout.id} className="flex justify-between gap-3 py-2">
                            <span>
                                {payout.status === "paid" ? "Paid" : "Due"} {day(payout.dueOn)}
                                {payout.reference && <span className="block text-xs text-muted-foreground">Ref {payout.reference}</span>}
                            </span>
                            <span className={`tabular-nums font-medium ${payout.status === "paid" ? "text-green-700 dark:text-green-400" : ""}`}>
                                {formatPaise(payout.amountPaise)}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
