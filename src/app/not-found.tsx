import type { Metadata } from "next";
import Link from "next/link";
import { MessagePage } from "@/components/message-page";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found · FarmConnect" };

export default function NotFound() {
    return (
        <MessagePage emoji="🧺" title="We couldn't find that page">
            <p>It may have moved, or the link was mistyped.</p>
            <Button asChild>
                <Link href="/">Go to FarmConnect</Link>
            </Button>
        </MessagePage>
    );
}
