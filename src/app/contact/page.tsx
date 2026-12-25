import type { Metadata } from "next";
import { ContactForm } from "@/components/contact-form";
import { LegalPage } from "@/components/legal-page";
import { isSampleUser } from "@/lib/demo";
import { SUPPORT_TOPICS } from "@/lib/support-topics";
import { getCurrentUser } from "@/server/session";
import { APP_NAME } from "@/lib/brand";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Contact us", description: `Write to ${APP_NAME} about an order, your account, your data or a listing.` };

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
    const [{ topic }, user] = await Promise.all([searchParams, getCurrentUser()]);
    const known = user && !isSampleUser(user.id) ? user : null;
    return (
        <LegalPage title="Contact us" intro="Write to us about an order, your account, your data or anything that isn't right. We answer by email.">
            <ContactForm name={known?.name ?? ""} email={known?.email ?? ""} topic={SUPPORT_TOPICS.find((t) => t.value === topic)?.value ?? ""} />
        </LegalPage>
    );
}
