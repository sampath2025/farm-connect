/** Shown the instant a tab is tapped, while the page's data is on its way. */
export function PageSkeleton() {
    return (
        <div role="status" aria-label="Loading" className="animate-pulse space-y-6">
            <div className="space-y-2">
                <div className="h-8 w-48 rounded-full bg-muted-foreground/15" />
                <div className="h-4 w-72 max-w-full rounded-full bg-muted-foreground/10" />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 6 }, (_, i) => (
                    <div key={i} className="h-56 rounded-2xl bg-muted-foreground/10" />
                ))}
            </div>
        </div>
    );
}
