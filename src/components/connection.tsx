"use client";

import { useEffect, useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";

function subscribe(listener: () => void) {
    window.addEventListener("online", listener);
    window.addEventListener("offline", listener);
    return () => {
        window.removeEventListener("online", listener);
        window.removeEventListener("offline", listener);
    };
}

/** Says when the phone has lost its connection, and installs the page shown when nothing can load at all. */
export function Connection() {
    const online = useSyncExternalStore(
        subscribe,
        () => navigator.onLine,
        () => true
    );

    useEffect(() => {
        if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
            navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
        }
    }, []);

    if (online) return null;
    return (
        <p role="status" className="fixed inset-x-0 top-0 z-[60] flex items-center justify-center gap-2 bg-foreground px-4 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] text-sm font-medium text-background">
            <WifiOff aria-hidden className="h-4 w-4" /> No connection. Changes won&apos;t be saved until you&apos;re back online.
        </p>
    );
}
