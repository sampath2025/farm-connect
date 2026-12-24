"use client";

import Image from "next/image";
import { useState } from "react";
import { produceEmoji } from "@/lib/produce";

/**
 * A photo of the produce that fills its box. Produce with no photo, or a photo that fails to load
 * (a patchy connection is common on a farm), gets a drawn tile, so nobody ever sees an empty square.
 */
export function ProduceImage({ src, name, category, sizes, emojiClass = "text-5xl", decorative = false }: { src: string | null; name: string; category?: string; sizes: string; emojiClass?: string; decorative?: boolean }) {
    const [failed, setFailed] = useState<string | null>(null);
    if (!src || failed === src) {
        return (
            <span
                role={decorative ? undefined : "img"}
                aria-label={decorative ? undefined : name}
                aria-hidden={decorative || undefined}
                className={`absolute inset-0 flex items-center justify-center bg-gradient-to-br from-secondary/60 to-secondary/20 ${emojiClass}`}
            >
                {produceEmoji(name, category)}
            </span>
        );
    }
    return <Image src={src} alt={decorative ? "" : name} fill sizes={sizes} className="object-cover" onError={() => setFailed(src)} />;
}
