import { formatPaise } from "@/lib/pricing";
import type { getCreditSummary } from "@/server/credit";

const dueFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

/** What a restaurant still owes for orders placed before every order became pay on delivery (Dec 2026). */
export function CreditSummary({ summary }: { summary: Awaited<ReturnType<typeof getCreditSummary>> }) {
    if (summary.unpaid.length === 0) return null;
    return (
        <div className="p-5 rounded-xl border bg-card shadow-sm">
            <div className="text-sm font-medium text-muted-foreground">Still to pay for earlier orders</div>
            <div className="text-2xl font-bold mt-1 tabular-nums">{formatPaise(summary.outstandingPaise)}</div>
            {summary.nextDueOn && (
                <div className={`text-xs mt-1 ${summary.overduePaise > 0 ? "text-red-600" : "text-muted-foreground"}`}>
                    {summary.overduePaise > 0
                        ? `${formatPaise(summary.overduePaise)} overdue`
                        : `Due ${dueFormat.format(new Date(summary.nextDueOn))}`}
                    . Pay the delivery partner by UPI or cash. New orders are paid on delivery.
                </div>
            )}
        </div>
    );
}
