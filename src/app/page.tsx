import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Check, Clock, HandCoins, Home as HomeIcon, Leaf, Sprout, Truck, UtensilsCrossed, Wheat } from "lucide-react";
import { SiteHeader } from "@/components/landing/site-header";
import { ProduceImage } from "@/components/produce-image";
import { SampleLoginButton } from "@/components/sample-login-button";
import { SiteFooterLinks } from "@/components/site-footer-links";
import { Button } from "@/components/ui/button";
import { CUTOFF_HOUR_IST } from "@/lib/delivery-date";
import { SHOW_DEMO_ACCOUNTS, type DemoAccount } from "@/lib/demo";
import { PRODUCE_PHOTOS } from "@/lib/photos";
import { formatPaise, MARGIN_RATE, pricePerKgPaise, unitPricePaise } from "@/lib/pricing";
import { homeFor } from "@/lib/roles";
import { getCurrentUser } from "@/server/session";
import { APP_NAME } from "@/lib/brand";

const MARGIN_PERCENT = Math.round(MARGIN_RATE.household * 100);
const CUTOFF_LABEL = `${CUTOFF_HOUR_IST - 12} pm`;

// An example basket, priced by the same rules as a real one.
const line = (photo: string, title: string, basePricePaise: number, unit: string, quantity: number) => {
    const price = unitPricePaise(basePricePaise, "household");
    return { photo, title, unit, quantity, price, total: price * quantity };
};
const EXAMPLE = [line(PRODUCE_PHOTOS.p2, "Red onions", 4_000, "kg", 2), line(PRODUCE_PHOTOS.p8, "Potatoes", 3_500, "kg", 2), line(PRODUCE_PHOTOS.p10, "Telangana Sona rice, 10 kg", 62_000, "bag", 1)];
const EXAMPLE_TOTAL = EXAMPLE.reduce((sum, item) => sum + item.total, 0);
const GROWN_NEARBY = [
    { name: "Vegetables", photo: PRODUCE_PHOTOS.p20 },
    { name: "Fruit", photo: PRODUCE_PHOTOS.p1 },
    { name: "Herbs and spices", photo: PRODUCE_PHOTOS.p4 },
    { name: "Rice", photo: PRODUCE_PHOTOS.p9 },
];
const RICE_PER_KG = pricePerKgPaise(unitPricePaise(125_000, "household"), 25);

const STEPS = [
    { icon: Leaf, title: "Farmers list what they're harvesting", body: "Each farm sets its own price and how much it has." },
    { icon: Clock, title: `You order by ${CUTOFF_LABEL}`, body: "Homes pick a morning or evening delivery. Restaurants go on the next morning's route." },
    { icon: Truck, title: "It's picked and delivered", body: "A delivery partner collects from the farms and brings it to your door." },
    { icon: HandCoins, title: "You pay when it arrives", body: `By cash or UPI, to the delivery partner. The farmer's price plus ${MARGIN_PERCENT}%, and nothing hidden.` },
];

const ROLES: { role: DemoAccount["role"]; icon: typeof HomeIcon; name: string; pitch: string; points: string[] }[] = [
    { role: "customer", icon: HomeIcon, name: "Homes", pitch: "Vegetables, fruit and rice from farms nearby.", points: ["Any amount, or a ready-made weekly box", "Morning and evening delivery times", "Follow your order to the door"] },
    { role: "restaurant", icon: UtensilsCrossed, name: "Restaurants", pitch: "Bulk orders on the next morning's route.", points: ["Bulk quantities from named farms", "A kitchen staples box in one tap", "Order again from any past order"] },
    { role: "farmer", icon: Sprout, name: "Farmers", pitch: "Sell what you grow at your own price.", points: ["List a harvest from your phone", "See exactly what to pick for tomorrow", "Keep track of what you're owed and paid"] },
    { role: "broker", icon: Truck, name: "Delivery partners", pitch: "Pickups and drops in one clear run.", points: ["Farm pickups first, then each drop", "Directions and a call button", "A code from the buyer closes each order"] },
];

export default async function Home({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
    // Someone already signed in opened the app to use it, not to read about it.
    const user = await getCurrentUser();
    if (user) redirect(homeFor(user.role ?? "customer"));
    const { deleted } = await searchParams;

    return (
        <div className="flex min-h-dvh flex-col bg-background">
            <SiteHeader />
            <main className="flex-1">
                {deleted === "1" && (
                    <p role="status" className="bg-primary px-5 py-3 text-center text-sm font-medium text-primary-foreground">
                        Your account is deleted.
                    </p>
                )}

                <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-10 sm:px-8 sm:pt-16 lg:grid-cols-[1.1fr_1fr] lg:pb-24">
                    <div className="max-w-xl">
                        <p className="text-sm font-medium text-primary">Nizamabad and Bodhan, Telangana</p>
                        <h1 className="mt-3 text-balance text-4xl font-bold leading-[1.08] tracking-tight sm:text-6xl">Fresh from the farm, at your door.</h1>
                        <p className="mt-5 text-lg leading-relaxed text-muted-foreground">Buy vegetables, fruit and rice straight from farmers nearby. Order by {CUTOFF_LABEL}, get it the next morning, and pay when it arrives.</p>
                        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                            <Button asChild size="lg">
                                <Link href="/login?mode=create">
                                    Create an account <ArrowRight className="h-4 w-4" />
                                </Link>
                            </Button>
                            {SHOW_DEMO_ACCOUNTS ? (
                                <SampleLoginButton role="customer" size="lg" variant="outline">
                                    Look around first
                                </SampleLoginButton>
                            ) : (
                                <Button asChild size="lg" variant="outline">
                                    <Link href="/login">Sign in</Link>
                                </Button>
                            )}
                        </div>
                    </div>
                    <ExampleBasket />
                </section>

                <section aria-labelledby="grown" className="mx-auto max-w-6xl px-5 pb-16 sm:px-8 sm:pb-20">
                    <h2 id="grown" className="text-2xl font-bold tracking-tight sm:text-3xl">
                        Grown around Nizamabad
                    </h2>
                    <ul className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                        {GROWN_NEARBY.map(({ name, photo }) => (
                            <li key={name}>
                                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-muted">
                                    <ProduceImage decorative src={photo} name={name} sizes="(min-width: 1024px) 17rem, 50vw" />
                                </div>
                                <p className="mt-2 font-medium">{name}</p>
                            </li>
                        ))}
                    </ul>
                </section>

                <section aria-labelledby="how" className="border-y bg-card py-16 sm:py-20">
                    <div className="mx-auto max-w-6xl px-5 sm:px-8">
                        <h2 id="how" className="text-2xl font-bold tracking-tight sm:text-3xl">
                            How it works
                        </h2>
                        <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
                            {STEPS.map((step, index) => (
                                <li key={step.title} className="flex gap-4 lg:flex-col">
                                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                                        <step.icon aria-hidden className="h-6 w-6" />
                                    </span>
                                    <div>
                                        <h3 className="font-semibold">
                                            {index + 1}. {step.title}
                                        </h3>
                                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    </div>
                </section>

                <section aria-labelledby="who" className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
                    <h2 id="who" className="text-2xl font-bold tracking-tight sm:text-3xl">
                        One app for everyone in the chain
                    </h2>
                    {SHOW_DEMO_ACCOUNTS && <p className="mt-2 max-w-2xl text-muted-foreground">See each side for yourself with a sample account. It has sample farms and orders, and nothing in it is charged or delivered.</p>}
                    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {ROLES.map(({ role, icon: Icon, name, pitch, points }) => (
                            <article key={role} className="flex flex-col rounded-3xl border bg-card p-5">
                                <Icon aria-hidden className="h-7 w-7 text-primary" />
                                <h3 className="mt-4 text-lg font-semibold">{name}</h3>
                                <p className="mt-1 text-sm text-muted-foreground">{pitch}</p>
                                <ul className="mt-4 flex-1 space-y-2 text-sm">
                                    {points.map((point) => (
                                        <li key={point} className="flex gap-2">
                                            <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                                            {point}
                                        </li>
                                    ))}
                                </ul>
                                {SHOW_DEMO_ACCOUNTS && (
                                    <SampleLoginButton role={role} variant="outline" className="mt-5">
                                        Open the sample
                                    </SampleLoginButton>
                                )}
                            </article>
                        ))}
                    </div>
                </section>

                <section aria-labelledby="rice" className="px-4 pb-16 sm:px-8 sm:pb-20">
                    <div className="mx-auto flex max-w-6xl flex-col gap-6 rounded-3xl bg-primary px-6 py-10 text-primary-foreground sm:px-12 sm:py-14 md:flex-row md:items-center md:justify-between">
                        <div className="max-w-xl">
                            <Wheat aria-hidden className="h-8 w-8" />
                            <h2 id="rice" className="mt-4 text-balance text-2xl font-bold tracking-tight sm:text-3xl">
                                Rice by the bag, from the farmer who grew it
                            </h2>
                            <p className="mt-3 leading-relaxed text-primary-foreground/85">Farmers sell 10 and 25 kg bags with the price per kilo shown up front. A sample 25 kg bag of Sona Masoori works out at {formatPaise(RICE_PER_KG)} a kilo.</p>
                        </div>
                        <Button asChild size="lg" variant="secondary" className="shrink-0 bg-primary-foreground text-primary hover:bg-primary-foreground/90">
                            <Link href="/login?next=/shop/rice">See rice bags</Link>
                        </Button>
                    </div>
                </section>
            </main>

            <footer className="border-t bg-card">
                <div className="mx-auto max-w-6xl px-5 py-6 sm:px-8">
                    <SiteFooterLinks />
                    <p className="mt-2 text-sm text-muted-foreground">© {new Date().getFullYear()} {APP_NAME}, by SamBhu Labs</p>
                </div>
            </footer>
        </div>
    );
}

/** A still picture of a home order, priced by the app's own rules and labelled as an example. */
function ExampleBasket() {
    return (
        <figure className="w-full max-w-md justify-self-center rounded-3xl border bg-card p-5 shadow-xl shadow-primary/5 sm:p-6 lg:justify-self-end">
            <figcaption className="flex items-center justify-between text-sm">
                <span className="font-semibold">An example order</span>
                <span className="rounded-full bg-secondary/40 px-3 py-1 text-xs font-medium text-primary">Tomorrow, 7 to 10 am</span>
            </figcaption>
            <ul className="mt-4 divide-y">
                {EXAMPLE.map((item) => (
                    <li key={item.title} className="flex items-center gap-3 py-3 text-sm">
                        <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-muted">
                            <ProduceImage decorative src={item.photo} name={item.title} sizes="48px" emojiClass="text-2xl" />
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="block font-medium">{item.title}</span>
                            <span className="text-xs text-muted-foreground tabular-nums">
                                {item.quantity} {item.unit} at {formatPaise(item.price)}
                            </span>
                        </span>
                        <span className="font-medium tabular-nums">{formatPaise(item.total)}</span>
                    </li>
                ))}
            </ul>
            <div className="mt-2 flex justify-between rounded-2xl bg-muted px-4 py-3 text-sm">
                <span className="text-muted-foreground">Pay when it arrives</span>
                <span className="font-semibold tabular-nums">{formatPaise(EXAMPLE_TOTAL)}</span>
            </div>
        </figure>
    );
}
