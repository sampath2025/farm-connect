"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, CalendarDays, Flag, MapPin, Scale } from "lucide-react";
import { toast } from "sonner";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { ProduceImage } from "@/components/produce-image";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import type { CartListing } from "@/contexts/cart-context";
import { formatPaise, pricePerKgPaise } from "@/lib/pricing";
import { REPORT_REASONS } from "@/lib/report-reasons";
import { blockFarmAction, reportListingAction } from "@/server/actions/moderation";
import type { MarketplaceListing } from "@/server/listings";
import { cn } from "@/lib/utils";

interface ListingCardProps {
    listing: MarketplaceListing;
    /** "tomorrow" or a date when the harvest is still ahead; null when it's ready now. */
    readyFrom: string | null;
}

/** One listing in the shop: photo, price and Add. Tapping it opens the details, where a buyer can also report it or block the farm. */
export function ListingCard({ listing, readyFrom }: ListingCardProps) {
    const [open, setOpen] = useState(false);
    const cartListing: CartListing = {
        listingId: listing.id,
        title: listing.title,
        unit: listing.product.unit,
        imageUrl: listing.product.imageUrl,
        pricePaise: listing.pricePaise,
        minOrder: listing.minOrder,
        quantityAvailable: listing.quantityAvailable,
        availableFrom: listing.availableFrom,
    };
    const unit = listing.packSizeKg ? `${listing.packSizeKg} kg bag` : listing.product.unit;

    return (
        <article className="flex flex-col overflow-hidden rounded-2xl border bg-card">
            <button type="button" onClick={() => setOpen(true)} aria-label={`Details of ${listing.title}`} className="flex flex-1 flex-col text-left">
                <span className="relative block aspect-[4/3] w-full overflow-hidden bg-muted">
                    <ProduceImage decorative src={listing.product.imageUrl} name={listing.product.name} category={listing.product.category} sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw" />
                    {readyFrom && <span className="absolute bottom-2 left-2 rounded-full bg-card/95 px-2.5 py-1 text-xs font-medium shadow-sm">From {readyFrom}</span>}
                </span>
                <span className="block px-3 pt-3 sm:px-4">
                    <span className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-tight sm:text-base sm:leading-snug">{listing.title}</span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">{listing.farm.name}</span>
                    <span className="mt-2 block">
                        <span className="text-lg font-bold tabular-nums">{formatPaise(listing.pricePaise)}</span>
                        <span className="text-xs text-muted-foreground"> / {unit}</span>
                        {listing.packSizeKg && <span className="block text-xs text-muted-foreground">{formatPaise(pricePerKgPaise(listing.pricePaise, listing.packSizeKg))} per kg</span>}
                    </span>
                </span>
            </button>
            <div className="p-3 pt-2 sm:px-4 sm:pb-4">
                <AddToCartButton listing={cartListing} />
            </div>

            <Sheet open={open} onClose={() => setOpen(false)} title={listing.title}>
                <ListingDetails listing={listing} readyFrom={readyFrom} cartListing={cartListing} onDone={() => setOpen(false)} />
            </Sheet>
        </article>
    );
}

function ListingDetails({ listing, readyFrom, cartListing, onDone }: ListingCardProps & { cartListing: CartListing; onDone: () => void }) {
    const router = useRouter();
    const [step, setStep] = useState<"details" | "report" | "block">("details");
    const [reason, setReason] = useState("");
    const [details, setDetails] = useState("");
    const [pending, startTransition] = useTransition();

    const block = () =>
        startTransition(async () => {
            const result = await blockFarmAction(listing.farm.id);
            if (!result.ok) return void toast.error(result.error);
            toast.success(`You won't see ${result.data.name} any more. You can undo this in Your account.`);
            onDone();
            router.refresh();
        });

    const report = () =>
        startTransition(async () => {
            const result = await reportListingAction(listing.id, { reason, details: details || undefined });
            if (!result.ok) return void toast.error(result.error);
            toast.success("Thanks for telling us. We've hidden it from your shop and will check it.");
            onDone();
            router.refresh();
        });

    if (step === "report") {
        return (
            <form
                className="space-y-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    report();
                }}
            >
                <fieldset className="space-y-2">
                    <legend className="mb-2 text-sm font-medium">What&apos;s wrong with this listing?</legend>
                    {REPORT_REASONS.map((option) => (
                        <label key={option.value} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5 ${reason === option.value ? "border-primary bg-primary/5" : ""}`}>
                            <input type="radio" name="reason" value={option.value} checked={reason === option.value} onChange={() => setReason(option.value)} className="h-4 w-4 accent-primary" required />
                            <span className="text-sm">
                                <span className="font-medium">{option.label}</span>
                                <span className="block text-xs text-muted-foreground">{option.hint}</span>
                            </span>
                        </label>
                    ))}
                </fieldset>
                <label className="block space-y-1.5 text-sm">
                    <span className="font-medium">Anything else we should know? (optional)</span>
                    <textarea value={details} onChange={(event) => setDetails(event.target.value)} maxLength={500} rows={3} className={cn(inputClass, "h-auto py-3")} />
                </label>
                <p className="text-xs text-muted-foreground">The farm isn&apos;t told who reported it.</p>
                <div className="grid grid-cols-2 gap-2">
                    <Button type="button" variant="outline" onClick={() => setStep("details")}>
                        Back
                    </Button>
                    <Button type="submit" disabled={pending || !reason}>
                        {pending ? "Sending…" : "Send report"}
                    </Button>
                </div>
            </form>
        );
    }

    if (step === "block") {
        return (
            <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                    Nothing from {listing.farm.name} will show in your shop. They aren&apos;t told, and you can undo it any time in Your account.
                </p>
                <div className="grid grid-cols-2 gap-2">
                    <Button type="button" variant="outline" onClick={() => setStep("details")}>
                        Back
                    </Button>
                    <Button type="button" variant="destructive" disabled={pending} onClick={block}>
                        {pending ? "Blocking…" : "Block farm"}
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-5">
            <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-muted">
                <ProduceImage src={listing.product.imageUrl} name={listing.product.name} category={listing.product.category} sizes="(min-width: 640px) 32rem, 100vw" emojiClass="text-7xl" />
            </div>
            {listing.product.imageUrl && <p className="!mt-2 text-xs text-muted-foreground">The photo shows this kind of produce, not this exact harvest.</p>}
            <div className="flex items-end justify-between gap-4">
                <p>
                    <span className="text-2xl font-bold tabular-nums">{formatPaise(listing.pricePaise)}</span>
                    <span className="text-sm text-muted-foreground"> / {listing.packSizeKg ? `${listing.packSizeKg} kg bag` : listing.product.unit}</span>
                    {listing.packSizeKg && <span className="block text-sm text-muted-foreground">{formatPaise(pricePerKgPaise(listing.pricePaise, listing.packSizeKg))} per kg</span>}
                </p>
                <div className="w-36">
                    <AddToCartButton listing={cartListing} />
                </div>
            </div>
            {listing.description && <p className="text-[15px] leading-relaxed">{listing.description}</p>}
            <ul className="space-y-3 border-t pt-4 text-sm">
                <li className="flex gap-3">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <span>
                        {listing.farm.name}, {listing.farm.district}
                        {listing.farm.certifiedOrganic && <span className="block text-muted-foreground">The farm says it is certified organic.</span>}
                    </span>
                </li>
                <li className="flex gap-3">
                    <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    {readyFrom ? `Harvested from ${readyFrom}` : "Ready for the next delivery"}
                </li>
                <li className="flex gap-3">
                    <Scale className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    {listing.quantityAvailable} {listing.product.unit} left{listing.minOrder > 1 && `, smallest order ${listing.minOrder} ${listing.product.unit}`}
                </li>
            </ul>
            <div className="flex flex-wrap gap-2 border-t pt-3">
                <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setStep("report")}>
                    <Flag className="h-4 w-4" /> Report listing
                </Button>
                <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setStep("block")}>
                    <Ban className="h-4 w-4" /> Block farm
                </Button>
            </div>
        </div>
    );
}
