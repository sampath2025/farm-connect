import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = {
    title: "Privacy policy · FarmConnect",
    description: "What FarmConnect collects, why, who it is shared with and how to delete your account.",
};

export default function PrivacyPage() {
    return (
        <LegalPage title="Privacy policy" updated="6 December 2026">
            <p>
                FarmConnect is a marketplace that connects farmers in Nizamabad district, Telangana, with restaurants, households
                and delivery partners. This policy covers the FarmConnect website and the FarmConnect Android app, which opens the
                same website.
            </p>

            <h2>What we collect</h2>
            <ul>
                <li>
                    <strong>Account details:</strong> your name, email address, the type of account you chose (farmer, restaurant,
                    home delivery or delivery partner) and the mobile number you give at checkout. Your PIN is stored only as a
                    secure hash.
                </li>
                <li>
                    <strong>Your mobile number:</strong> the delivery partner uses it to reach you about a delivery. If you forget
                    your email or PIN, typing it on the sign-in page emails a reset link to the email already on your account. We
                    don&apos;t send texts, and we never show your number to other buyers.
                </li>
                <li>
                    <strong>Addresses:</strong> the delivery addresses you save, with their PIN codes, so we can tell which delivery
                    zone covers you.
                </li>
                <li>
                    <strong>Farm and restaurant details:</strong> the farm or restaurant name, district and what you list or order.
                </li>
                <li>
                    <strong>Orders:</strong> what was ordered, prices, delivery slot, payment method (cash on delivery or pay later),
                    each status change, and the four-digit code used to confirm delivery. We don’t take card or bank details in the
                    app.
                </li>
                <li>
                    <strong>Sign-in sessions:</strong> a cookie that keeps you signed in, with the IP address and browser or device
                    type it was created from, to keep accounts secure.
                </li>
            </ul>
            <p>We don’t use advertising, sell your data or track you across other apps and websites.</p>

            <h2>How we use it</h2>
            <ul>
                <li>To run your account and sign you in.</li>
                <li>To place orders, plan delivery routes and show farmers what to harvest.</li>
                <li>To work out farmers’ payouts and restaurants’ pay-later balances.</li>
                <li>To prevent fraud and keep the service secure.</li>
            </ul>

            <h2>Who sees it</h2>
            <ul>
                <li>
                    <strong>People in your order:</strong> the delivery partner sees the delivery address and order for their run.
                    Farmers see what was ordered from them, not the buyer’s address.
                </li>
                <li>
                    <strong>Service providers:</strong> the website is hosted by Vercel and the database by Neon. They store the data
                    for us and may not use it for anything else.
                </li>
                <li>
                    <strong>When the law requires it:</strong> we share data with authorities only where Indian law requires it.
                </li>
            </ul>
            <p>Data is sent over encrypted connections (HTTPS).</p>

            <h2>How long we keep it</h2>
            <p>
                We keep your account until you delete it. Order records are kept after that, without your name or contact details,
                because farmers’ payments and accounts depend on them.
            </p>

            <h2>Deleting your account</h2>
            <p>
                You can delete your account at any time from <strong>Your account</strong> in the app. See{" "}
                <Link href="/delete-account">how to delete your account</Link> for what is removed and what is kept.
            </p>

            <h2>Children</h2>
            <p>FarmConnect is for adults who buy or sell produce. It isn’t meant for children under 18.</p>

            <h2>Contact</h2>
            <p>
                For any question about your data, write to us at the contact email shown on FarmConnect’s Google Play listing. We
                may update this policy; the date at the top shows the latest version.
            </p>
        </LegalPage>
    );
}
