import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { SampleLoginButton } from "@/components/sample-login-button";
import { Button } from "@/components/ui/button";
import { isSampleUser, SHOW_DEMO_ACCOUNTS } from "@/lib/demo";
import { requireRole } from "@/server/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Becoming a delivery partner · FarmConnect" };

/** Where a new delivery partner lands until FarmConnect approves them. */
export default async function DeliveryApplicationPage() {
    const user = await requireRole(["broker"], "/broker");
    if (user.role !== "broker" || user.partnerApprovedAt || isSampleUser(user.id)) redirect("/broker");

    return (
        <div className="mx-auto max-w-xl space-y-5">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Thanks for joining, {user.name}</h1>
            <section className="space-y-4 rounded-2xl border bg-card p-5 sm:p-6">
                <ShieldCheck aria-hidden className="h-8 w-8 text-primary" />
                <h2 className="text-lg font-semibold">We check each delivery partner first</h2>
                <p className="text-muted-foreground">Orders hold people&apos;s names, addresses and phone numbers, so you&apos;ll see them once we&apos;ve approved your account. Tell us where you can deliver and what vehicle you have, and we&apos;ll be in touch by email.</p>
                <Button asChild className="w-full sm:w-auto">
                    <Link href="/contact?topic=selling">Tell us about yourself</Link>
                </Button>
            </section>
            {SHOW_DEMO_ACCOUNTS && (
                <section className="space-y-3 rounded-2xl border bg-card p-5 sm:p-6">
                    <h2 className="font-semibold">See how a delivery run works</h2>
                    <p className="text-sm text-muted-foreground">The sample account has orders to collect and hand over. You can sign back in to your own account after.</p>
                    <SampleLoginButton role="broker" variant="outline">
                        Open the sample run
                    </SampleLoginButton>
                </section>
            )}
        </div>
    );
}
