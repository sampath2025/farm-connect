import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
import { APP_NAME, PREVIOUS_APP_NAME } from "@/lib/brand";

export const metadata: Metadata = {
    title: "Privacy policy",
    description: `What ${APP_NAME} collects, why, who it is shared with, how long it is kept and how to delete it.`,
};

export default function PrivacyPage() {
    return (
        <LegalPage title="Privacy policy" updated="25 December 2026">
            <p>
                {APP_NAME} connects farmers around Nizamabad, Telangana, with homes, restaurants and delivery partners. It is made and run by <strong>SamBhu Labs</strong>, and was called {PREVIOUS_APP_NAME} until December 2026. This policy covers the {APP_NAME} Android app and this website, which are the same service.
            </p>
            <p>
                For any question or request about your data, <Link href="/contact?topic=privacy">write to us here</Link>. You don&apos;t need to sign in.
            </p>

            <h2>What we collect</h2>
            <ul>
                <li>
                    <strong>Your account:</strong> your name, email address, the kind of account you chose, and when you agreed to our terms. Your PIN and recovery code are stored only as secure hashes, which can&apos;t be turned back into the PIN or code.
                </li>
                <li>
                    <strong>Your mobile number:</strong> you give it at checkout, and need it to place an order.
                </li>
                <li>
                    <strong>Delivery addresses</strong> you save, with their PIN codes.
                </li>
                <li>
                    <strong>Orders:</strong> what you ordered, prices, delivery time, notes, how and whether it was paid, each step of the delivery, and the four-digit delivery code. We don&apos;t take card, bank or UPI details in the app.
                </li>
                <li>
                    <strong>What farmers and restaurants add:</strong> the farm or restaurant name, district and state, listings and prices.
                </li>
                <li>
                    <strong>Reports, blocks and messages:</strong> listings you report, farms you block, and what you write to us with the name and email you give.
                </li>
                <li>
                    <strong>Sign-in records:</strong> a cookie that keeps you signed in, the internet (IP) address and browser type you signed in from, and a count of wrong PIN tries.
                </li>
            </ul>
            <p>Your basket is kept on your own phone. We don&apos;t show ads, sell your data, track you across other apps and websites, or use your phone&apos;s location, contacts, camera or files.</p>

            <h2>Why we use it</h2>
            <ul>
                <li>To run your account and keep it safe.</li>
                <li>To take orders, plan deliveries and show farmers what to harvest.</li>
                <li>To keep track of what farmers are owed.</li>
                <li>To check reports, answer you and stop fraud and abuse.</li>
            </ul>

            <h2>Who sees it</h2>
            <ul>
                <li>
                    <strong>The delivery partner</strong> sees your name, address, mobile number, notes and order, to deliver it. We approve each delivery partner first. If they tap Directions, the address opens in Google Maps.
                </li>
                <li>
                    <strong>Farmers</strong> see what was ordered from them, not who ordered it or where it goes.
                </li>
                <li>
                    <strong>Buyers</strong> see a farm&apos;s name, district and listings, never the farmer&apos;s phone number, email or address.
                </li>
                <li>
                    <strong>Companies that run our systems:</strong> Vercel hosts the app, Neon hosts the database, and Resend sends emails if we email you. They handle the data for us and for nothing else. Their servers may be outside India.
                </li>
                <li>
                    <strong>Authorities,</strong> only where the law requires it.
                </li>
            </ul>

            <h2>How we protect it</h2>
            <p>Everything travels over an encrypted connection (HTTPS). Sign-in pauses after five wrong PINs. People see only what their part in an order needs, and staff access is limited to running the service.</p>

            <h2>How long we keep it</h2>
            <ul>
                <li>Your account and saved details: until you delete your account.</li>
                <li>Order records: after that too, but without your name, contact details or street address, because farmers&apos; payments and accounts depend on them.</li>
                <li>Sign-in records: until you sign out, they expire, or you delete your account.</li>
                <li>Messages you send us: until you delete your account or ask us to remove them.</li>
            </ul>

            <h2>Your choices</h2>
            <p>
                You can see your details in <strong>Account</strong>, and delete everything yourself by tapping <strong>Delete my account</strong> there. <Link href="/delete-account">See what is deleted and what is kept</Link>. To correct something or get a copy of your data, <Link href="/contact?topic=privacy">write to us</Link>.
            </p>

            <h2>Sample accounts</h2>
            <p>The sample accounts are shared by everyone who looks around. The app doesn&apos;t ask for personal details there, and clears what visitors leave behind each day.</p>

            <h2>Children</h2>
            <p>{APP_NAME} is for people aged 18 and over. We don&apos;t knowingly collect data from anyone younger.</p>

            <h2>Changes</h2>
            <p>If this policy changes, the new version is posted here with a new date at the top.</p>
        </LegalPage>
    );
}
