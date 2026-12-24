import { cn } from "@/lib/utils";

// 16px text on phones, or iOS zooms the page when a box is tapped.
export const inputClass =
    "h-12 w-full rounded-xl border border-input bg-card px-4 text-base placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive disabled:opacity-60";

/** A box with its label above it and an optional hint or error below. */
export function Field({ label, hint, error, className, children }: { label: string; hint?: React.ReactNode; error?: string | null; className?: string; children: React.ReactNode }) {
    return (
        <label className={cn("block space-y-1.5 text-sm", className)}>
            <span className="block font-medium">{label}</span>
            {children}
            {error ? (
                <span role="alert" className="block text-sm text-destructive">
                    {error}
                </span>
            ) : (
                hint && <span className="block text-xs leading-relaxed text-muted-foreground">{hint}</span>
            )}
        </label>
    );
}
