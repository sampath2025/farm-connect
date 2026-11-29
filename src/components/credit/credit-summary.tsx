import { formatPaise } from "@/lib/pricing";
import type { getCreditSummary } from "@/server/credit";

const dueFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

/** A restaurant's pay-later account: what it owes, what's left and when the next payment is due. */
export function CreditSummary({ summary }: { summary: Awaited<ReturnType<typeof getCreditSummary>> }) {
    if (summary.limitPaise === 0) return null;
    return (
        <div className="grid gap-4 sm:grid-cols-3">
            <div className="p-5 rounded-xl border bg-card shadow-sm">
                <div className="text-sm font-medium text-muted-foreground">Pay-later owed</div>
                <div className="text-2xl font-bold mt-1 tabular-nums">{formatPaise(summary.outstandingPaise)}</div>
                {summary.nextDueOn && (
                    <div className={`text-xs mt-1 ${summary.overduePaise > 0 ? "text-red-600" : "text-muted-foreground"}`}>
                        {summary.overduePaise > 0
                            ? `${formatPaise(summary.overduePaise)} overdue`
                            : `Next payment due ${dueFormat.format(new Date(summary.nextDueOn))}`}
                    </div>
                )}
            </div>
            <div className="p-5 rounded-xl border bg-card shadow-sm">
                <div className="text-sm font-medium text-muted-foreground">Credit left</div>
                <div className="text-2xl font-bold mt-1 tabular-nums">{formatPaise(summary.availablePaise)}</div>
                <div className="text-xs text-muted-foreground mt-1">of {formatPaise(summary.limitPaise)}</div>
            </div>
            <div className="p-5 rounded-xl border bg-card shadow-sm">
                <div className="text-sm font-medium text-muted-foreground">Terms</div>
                <div className="text-2xl font-bold mt-1">7 days</div>
                <div className="text-xs text-muted-foreground mt-1">Pay by UPI or bank transfer</div>
            </div>
        </div>
    );
}
