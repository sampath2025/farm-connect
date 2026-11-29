const STYLES: Record<string, string> = {
    pending: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
    confirmed: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
    out_for_delivery: "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300",
    delivered: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",
    cancelled: "bg-muted text-muted-foreground",
};

export const STATUS_LABELS: Record<string, string> = {
    pending: "Waiting for confirmation",
    confirmed: "Confirmed",
    out_for_delivery: "Out for delivery",
    delivered: "Delivered",
    cancelled: "Cancelled",
};

export function StatusBadge({ status }: { status: string }) {
    return (
        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${STYLES[status] ?? STYLES.cancelled}`}>
            {STATUS_LABELS[status] ?? status}
        </span>
    );
}
