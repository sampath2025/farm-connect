import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal-page";
import { APP_NAME } from "@/lib/brand";

export const metadata: Metadata = { title: "Help", description: `Answers about ordering, selling and delivering with ${APP_NAME}.` };

const SECTIONS: { title: string; items: { q: string; a: React.ReactNode }[] }[] = [
    {
        title: "Ordering",
        items: [
            { q: "Where do you deliver?", a: "Nizamabad town (503001, 503002, 503003) and Bodhan (503180, 503185). Checkout tells you as soon as you type a PIN code." },
            { q: "When does my order arrive?", a: "Homes choose a morning or evening delivery at checkout. Restaurants go on the next morning's route. Orders for each day close at 10 pm the evening before, so farmers know what to pick." },
            { q: "How do I pay?", a: "Pay the delivery partner by cash or UPI when your order arrives. Nothing is paid in the app." },
            { q: "What is the delivery code?", a: "Four digits on your order's page. Read them out once the order is in your hands, and the delivery partner uses them to close the delivery. Don't share them before that." },
            { q: "Can I cancel?", a: "Yes, free of charge, until the order is confirmed. Open the order and tap Cancel order. After that, please write to us." },
            { q: "What are the fees?", a: "The price you see is the farmer's price plus 15%. Home orders may have a delivery fee, and orders under ₹199 a small basket fee of ₹25. Checkout shows both before you order." },
        ],
    },
    {
        title: "Selling and delivering",
        items: [
            { q: `How do I sell on ${APP_NAME}?`, a: "Create an account as a farmer, name your farm and tap List a harvest. You set the price, and buyers can order straight away." },
            { q: "How do farmers get paid?", a: "The delivery partner collects from the buyer and pays the farmer directly after delivery. The app keeps track of what's owed and what's been paid." },
            { q: "How do I become a delivery partner?", a: "Create an account and choose Delivery. We check each delivery partner before they can see any orders, because orders hold people's addresses." },
        ],
    },
    {
        title: "Your account",
        items: [
            {
                q: "I forgot my PIN",
                a: (
                    <>
                        <Link href="/forgot-password">Choose a new one</Link> with the recovery code from when you signed up. No code? <Link href="/contact?topic=account">Write to us</Link>.
                    </>
                ),
            },
            { q: "How do I report a listing or block a farm?", a: "Open the listing and tap Report listing or Block farm. You can unblock a farm in Account." },
            {
                q: "How do I delete my account?",
                a: (
                    <>
                        In Account, tap Delete my account. <Link href="/delete-account">See what is deleted</Link>.
                    </>
                ),
            },
        ],
    },
];

export default function HelpPage() {
    return (
        <LegalPage title="Help">
            {SECTIONS.map((section) => (
                <section key={section.title}>
                    <h2>{section.title}</h2>
                    <div className="mt-3 divide-y rounded-2xl border bg-card">
                        {section.items.map((item) => (
                            <details key={item.q} className="group px-4 sm:px-5">
                                <summary className="flex min-h-14 list-none items-center justify-between gap-4 py-3 font-medium [&::-webkit-details-marker]:hidden">
                                    {item.q}
                                    <span aria-hidden className="text-xl text-muted-foreground transition-transform group-open:rotate-45">
                                        +
                                    </span>
                                </summary>
                                <p className="pb-4 text-muted-foreground">{item.a}</p>
                            </details>
                        ))}
                    </div>
                </section>
            ))}
            <p className="pt-4">
                Still stuck? <Link href="/contact">Contact us</Link>.
            </p>
        </LegalPage>
    );
}
