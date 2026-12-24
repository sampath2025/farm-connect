"use client";

/** The last resort, when even the page frame failed. It has no styles of its own app to lean on. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
    return (
        <html lang="en">
            <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24, fontFamily: "system-ui, sans-serif", textAlign: "center", background: "#fafafa", color: "#171c17" }}>
                <main style={{ maxWidth: 360 }}>
                    <h1 style={{ fontSize: 24 }}>Something went wrong</h1>
                    <p>It&apos;s on our side. Please try again.</p>
                    <button type="button" onClick={() => retry()} style={{ height: 48, padding: "0 28px", border: 0, borderRadius: 999, background: "#2e5232", color: "#fafafa", fontSize: 16, fontWeight: 600 }}>
                        Try again
                    </button>
                </main>
            </body>
        </html>
    );
}
