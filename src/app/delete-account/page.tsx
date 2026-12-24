import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = {
    title: "Delete your account · FarmConnect",
    description: "How to delete your FarmConnect account, and what is deleted and kept.",
};

export default function DeleteAccountInfoPage() {
    return (
        <LegalPage title="Delete your FarmConnect account" updated="6 December 2026">
            <h2>How to delete it</h2>
            <ol className="ml-5 list-decimal space-y-1">
                <li>
                    <Link href="/login?next=/account">Sign in</Link> to FarmConnect, in the app or on this website.
                </li>
                <li>
                    Open <strong>Your account</strong> (tap your initial at the top of the screen).
                </li>
                <li>
                    Tap <strong>Delete my account</strong>, then <strong>Yes, delete it</strong>.
                </li>
            </ol>
            <p>
                Your account is deleted straight away. If orders are still on their way, or an earlier order is still unpaid, you’ll be
                asked to finish those first.
            </p>
            <p>
                If you can’t sign in, write to the contact email shown on FarmConnect’s Google Play listing from the email address on
                your account, and we’ll delete it within 30 days.
            </p>

            <h2>What is deleted</h2>
            <ul>
                <li>Your name, email address and phone number</li>
                <li>Your PIN and every signed-in session</li>
                <li>Your saved addresses</li>
                <li>Your farm or restaurant profile, and your listings</li>
                <li>Order notes and delivery codes on your orders</li>
            </ul>

            <h2>What is kept</h2>
            <p>
                If you have ordered, sold or delivered through FarmConnect, those orders are kept without your name or contact
                details: the items, prices, dates and the area (city and PIN code) they went to. Farmers’ payouts and accounts
                depend on them. If you never placed or received an order, nothing is kept.
            </p>
        </LegalPage>
    );
}
