"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Re-renders the page from the server every so often while it's on screen, so an order's
 * timeline moves on its own as the delivery partner updates it. Pauses while the tab is hidden.
 */
export function LiveRefresh({ seconds = 20 }: { seconds?: number }) {
    const router = useRouter();
    useEffect(() => {
        const tick = () => {
            if (document.visibilityState === "visible") router.refresh();
        };
        const timer = window.setInterval(tick, seconds * 1000);
        // Catch up straight away when the buyer comes back to the tab.
        document.addEventListener("visibilitychange", tick);
        return () => {
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange", tick);
        };
    }, [router, seconds]);
    return null;
}
