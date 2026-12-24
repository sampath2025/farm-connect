/** One message in the middle of the page: not found, something broke. */
export function MessagePage({ emoji, title, children }: { emoji: string; title: string; children: React.ReactNode }) {
    return (
        <main className="flex min-h-[70dvh] flex-col items-center justify-center px-6 py-16 text-center">
            <p aria-hidden className="text-5xl">
                {emoji}
            </p>
            <h1 className="mt-5 text-balance text-2xl font-bold tracking-tight">{title}</h1>
            <div className="mt-2 flex max-w-sm flex-col items-center gap-5 text-muted-foreground">{children}</div>
        </main>
    );
}
