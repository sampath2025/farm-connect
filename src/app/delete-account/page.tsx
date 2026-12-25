import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
import { APP_NAME, PREVIOUS_APP_NAME } from "@/lib/brand";

export const metadata: Metadata = {
    title: "Delete your account",
    description: `How to delete your ${APP_NAME} account, what is deleted and what is kept.`,
};

export default function DeleteAccountInfoPage() {
    return (
        <LegalPage title={`Delete your ${APP_NAME} account`} updated="25 December 2026" intro={`For the ${APP_NAME} app and website by SamBhu Labs, called ${PREVIOUS_APP_NAME} until December 2026. You can do it yourself in a minute.`}>
            <h2>How to delete it</h2>
            <ol>
                <li>
                    <Link href="/login?next=/account">Sign in</Link>, in the app or on this website.
                </li>
                <li>
                    Tap <strong>Account</strong>.
                </li>
                <li>
                    Tap <strong>Delete my account</strong>, then <strong>Yes, delete it</strong>.
                </li>
            </ol>
            <p>It&apos;s deleted straight away. If an order is still on its way, or an earlier one is still to be paid, finish that first.</p>
            <p>
                <strong>Can&apos;t sign in?</strong> <Link href="/contact?topic=account">Ask us to delete it</Link> and give the email on your account. We&apos;ll check that it&apos;s yours and delete it within 30 days.
            </p>

            <h2>What is deleted</h2>
            <ul>
                <li>Your name, email address and mobile number</li>
                <li>Your PIN, recovery code and every signed-in session</li>
                <li>Your saved addresses</li>
                <li>Your farm or restaurant profile, and your listings</li>
                <li>Order notes and delivery codes</li>
                <li>Farms you blocked, reports you made and messages you sent us</li>
            </ul>

            <h2>What is kept</h2>
            <p>If you have ordered, sold or delivered through {APP_NAME}, those orders stay on record without your name, contact details or street address: the items, prices, dates and the town and PIN code they went to. Farmers&apos; payments and accounts depend on them, so they&apos;re kept for as long as {APP_NAME} runs. If you never took part in an order, nothing is kept.</p>
        </LegalPage>
    );
}
