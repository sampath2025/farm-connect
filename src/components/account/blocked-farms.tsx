"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { unblockFarmAction } from "@/server/actions/moderation";

/** Farms this buyer blocked, each with a way back. */
export function BlockedFarms({ farms }: { farms: { id: string; name: string; district: string }[] }) {
    const [pending, startTransition] = useTransition();
    if (farms.length === 0) return <p className="text-sm text-muted-foreground">You haven&apos;t blocked any farm. To block one, open something it sells and tap Block farm.</p>;
    return (
        <ul className="divide-y">
            {farms.map((farm) => (
                <li key={farm.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span>
                        <span className="font-medium">{farm.name}</span>
                        <span className="block text-muted-foreground">{farm.district}</span>
                    </span>
                    <Button
                        size="sm"
                        variant="outline"
                        disabled={pending}
                        aria-label={`Unblock ${farm.name}`}
                        onClick={() =>
                            startTransition(async () => {
                                const result = await unblockFarmAction(farm.id);
                                if (result.ok) toast.success(`${farm.name} is back in your shop.`);
                                else toast.error(result.error);
                            })
                        }
                    >
                        Unblock
                    </Button>
                </li>
            ))}
        </ul>
    );
}
