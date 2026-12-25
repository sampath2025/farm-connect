import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
import { LISTING_RULES } from "@/lib/listing-rules";
import { APP_NAME } from "@/lib/brand";

export const metadata: Metadata = {
    title: "Terms",
    description: `The rules for buying, selling and delivering on ${APP_NAME}, and what happens when someone breaks them.`,
};

export default function TermsPage() {
    return (
        <LegalPage title="Terms of use" updated="25 December 2026" intro={`The agreement between you and SamBhu Labs, which runs ${APP_NAME}, when you use the app or this website.`}>
            <h2>Who can use {APP_NAME}</h2>
            <p>You must be 18 or over and give your own, true details. Keep your PIN to yourself. You&apos;re responsible for what happens in your account, so change your PIN if someone else learns it.</p>

            <h2>What {APP_NAME} does</h2>
            <p>{APP_NAME} lets farmers list produce, buyers order it, and delivery partners collect and deliver it. The farmer sells the produce. The delivery partner delivers it and collects your payment. {APP_NAME} adds a margin to the farmer&apos;s price, which is part of the price you see, and some home orders have a delivery or small basket fee, shown before you order.</p>

            <h2>Orders and payment</h2>
            <ul>
                <li>You pay the delivery partner when the order arrives, by cash or UPI. The app takes no payment.</li>
                <li>You can cancel free of charge until the order is confirmed.</li>
                <li>Check your order at the door. If something is wrong, tell the delivery partner before you pay, or <Link href="/contact">write to us</Link>.</li>
                <li>Give your delivery code only when the order is in your hands. It confirms the delivery.</li>
            </ul>

            <h2 id="listing-rules">Rules for listings</h2>
            <p>These apply to everything a farmer writes on {APP_NAME}: listings, descriptions and farm names.</p>
            <ul>
                {LISTING_RULES.map((rule) => (
                    <li key={rule}>{rule}</li>
                ))}
            </ul>

            <h2>Rules for everyone</h2>
            <ul>
                <li>Treat people with respect. No threats, harassment, hate or sexual content.</li>
                <li>No fake orders, false reports, or using someone else&apos;s details.</li>
                <li>Delivery partners use a buyer&apos;s name, address and number only to make that delivery.</li>
                <li>Don&apos;t try to break into {APP_NAME}, copy its data in bulk or get in other people&apos;s way.</li>
            </ul>

            <h2>Reporting and blocking</h2>
            <p>
                To report a listing, open it and tap <strong>Report listing</strong>. To stop seeing a farm, open anything it sells and tap <strong>Block farm</strong>. For anything else, <Link href="/contact?topic=report">write to us</Link>.
            </p>
            <p>We check reports and take down what breaks these rules. A listing that several people report comes down until we&apos;ve looked at it. We may close the account of someone who breaks the rules badly or again and again. If you think we got it wrong, tell us.</p>

            <h2>What you post</h2>
            <p>What you write stays yours. You let {APP_NAME} show it to people who use the app, for as long as it&apos;s listed.</p>

            <h2>Sample accounts</h2>
            <p>The sample accounts are for looking around. They&apos;re shared by everyone, their farms and orders aren&apos;t real, and nothing ordered there is charged or delivered. Don&apos;t type personal details into them.</p>

            <h2>If something goes wrong</h2>
            <p>We work to keep {APP_NAME} running and correct, but can&apos;t promise it will never be down or have a mistake. Nothing in these terms takes away rights you have under Indian consumer law.</p>

            <h2>Leaving, and changes to these terms</h2>
            <p>
                You can <Link href="/delete-account">delete your account</Link> at any time. If we change these terms in a way that matters, we&apos;ll ask you to agree again. Indian law applies to them.
            </p>
            <p>
                Our <Link href="/privacy">privacy policy</Link> is separate, and says what we do with your details. Questions? <Link href="/contact">Contact us</Link>.
            </p>
        </LegalPage>
    );
}
