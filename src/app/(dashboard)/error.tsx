"use client";

import { useEffect } from "react";
import { MessagePage } from "@/components/message-page";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
    useEffect(() => {
        console.error(error);
    }, [error]);

    return (
        <MessagePage emoji="🌧️" title="Something went wrong">
            <p>It&apos;s on our side. Your basket and orders are safe, so please try again.</p>
            <Button onClick={() => retry()}>Try again</Button>
        </MessagePage>
    );
}
