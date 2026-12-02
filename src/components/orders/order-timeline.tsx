import { Check, ClipboardCheck, PackageCheck, Truck, X } from "lucide-react";
import { dayWord, formatTime, type Timeline, type TimelineStep } from "@/lib/order-timeline";
import { istDate } from "@/lib/delivery-date";

const ICONS: Record<TimelineStep["key"], typeof Check> = {
    pending: ClipboardCheck,
    confirmed: PackageCheck,
    out_for_delivery: Truck,
    delivered: Check,
    cancelled: X,
};

function when(at: Date, now: Date) {
    const day = dayWord(istDate(at), now);
    return day === "today" ? formatTime(at) : `${day[0].toUpperCase()}${day.slice(1)}, ${formatTime(at)}`;
}

/** The order's journey as a vertical list of steps, each with the time it happened. */
export function OrderTimeline({ timeline, now = new Date() }: { timeline: Timeline; now?: Date }) {
    return (
        <ol className="relative space-y-0" aria-label="Order progress">
            {timeline.steps.map((step, index) => {
                const Icon = ICONS[step.key];
                const last = index === timeline.steps.length - 1;
                const reached = step.state !== "upcoming";
                const circle =
                    step.state === "cancelled"
                        ? "bg-muted text-muted-foreground ring-4 ring-background"
                        : step.state === "current"
                          ? "bg-primary text-primary-foreground ring-4 ring-primary/20"
                          : step.state === "done"
                            ? "bg-primary text-primary-foreground ring-4 ring-background"
                            : "border-2 border-border bg-background text-muted-foreground ring-4 ring-background";
                return (
                    <li key={step.key} className="relative flex gap-4 pb-6 last:pb-0" aria-current={step.state === "current" ? "step" : undefined}>
                        {!last && (
                            <span
                                aria-hidden
                                className={`absolute left-5 top-10 -ml-px h-[calc(100%-2.5rem)] w-0.5 ${timeline.steps[index + 1].state === "upcoming" ? "bg-border" : "bg-primary"}`}
                            />
                        )}
                        <span className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${circle}`}>
                            {step.state === "current" && <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-primary/30 motion-reduce:hidden" />}
                            <Icon className="h-5 w-5" />
                        </span>
                        <div className="min-w-0 flex-1 pt-1.5">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                                <p className={`font-semibold ${reached ? "" : "text-muted-foreground"}`}>{step.label}</p>
                                {step.at && <time dateTime={step.at.toISOString()} className="text-sm tabular-nums text-muted-foreground">{when(step.at, now)}</time>}
                            </div>
                            <p className={`mt-0.5 text-sm ${reached ? "text-muted-foreground" : "text-muted-foreground/70"}`}>{step.detail}</p>
                        </div>
                    </li>
                );
            })}
        </ol>
    );
}

/** A slim bar and one line, for an order card in the list. */
export function OrderProgressBar({ timeline }: { timeline: Timeline }) {
    if (!timeline.live) return null;
    return (
        <div
            className="h-1.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label="Order progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(timeline.progress * 100)}
        >
            <div className={`h-full rounded-full transition-all ${timeline.late ? "bg-amber-500" : "bg-primary"}`} style={{ width: `${timeline.progress * 100}%` }} />
        </div>
    );
}
