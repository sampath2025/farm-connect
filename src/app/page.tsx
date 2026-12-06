import Link from "next/link";
import {
    ArrowRight,
    BadgeIndianRupee,
    Boxes,
    CalendarClock,
    Check,
    Clock,
    HandCoins,
    Leaf,
    PackageCheck,
    RefreshCw,
    Store,
    Truck,
    Wheat,
} from "lucide-react";
import { SiteHeader } from "@/components/landing/site-header";
import { CUTOFF_HOUR_IST } from "@/lib/delivery-date";
import { formatPaise, MARGIN_RATE, pricePerKgPaise, unitPricePaise } from "@/lib/pricing";
import { CREDIT_TERM_DAYS } from "@/server/credit";

const MARGIN_PERCENT = Math.round(MARGIN_RATE.household * 100);
const CUTOFF_LABEL = `${CUTOFF_HOUR_IST > 12 ? CUTOFF_HOUR_IST - 12 : CUTOFF_HOUR_IST} PM`;

// Prices on this page come from the demo's own seed listings and pricing rules.
const sample = (title: string, farm: string, basePricePaise: number, unit: string, quantity: number) => {
    const price = unitPricePaise(basePricePaise, "household");
    return { title, farm, unit, quantity, price, line: price * quantity };
};
const ORDER = [
    sample("Ankapur Red Onions", "Ankapur Rythu Farms", 4_000, "kg", 2),
    sample("Fresh Bendakaya (Okra)", "Bodhan Organic Fields", 6_000, "kg", 1),
    sample("Telangana Sona Rice, 10 kg bag", "Bodhan Organic Fields", 62_000, "bag", 1),
];
const ORDER_TOTAL = ORDER.reduce((sum, item) => sum + item.line, 0);

const RICE = [
    { name: "Sona Masoori", farm: "Ankapur Rythu Farms, Armoor", kg: 25, base: 125_000 },
    { name: "Telangana Sona", farm: "Bodhan Organic Fields, Bodhan", kg: 10, base: 62_000 },
    { name: "HMT Sona", farm: "Bodhan Organic Fields, Bodhan", kg: 25, base: 150_000 },
].map((bag) => {
    const price = unitPricePaise(bag.base, "household");
    return { ...bag, price, perKg: pricePerKgPaise(price, bag.kg) };
});

const STEPS = [
    { icon: Leaf, title: "Farmers list the harvest", body: "Each farm sets its own base price and how much it has, for today or the days ahead." },
    { icon: Clock, title: `You order by ${CUTOFF_LABEL}`, body: "Restaurants order in bulk, households pick a box or a few kilos, and everyone picks a delivery slot." },
    { icon: Truck, title: "Delivered next morning", body: "A delivery partner collects from the farms and drops off at kitchens and front doors in one run." },
    { icon: HandCoins, title: "Farmers get paid", body: `The farmer keeps their price. FarmConnect adds one clear ${MARGIN_PERCENT}% margin, shown on every order.` },
];

const ROLES = [
    {
        id: "farmer",
        cta: "Try as a farmer",
        icon: Leaf,
        name: "Farmers",
        pitch: "Sell straight to kitchens and homes at your own price.",
        points: ["List a harvest from your phone", "Next-morning harvest list of what to pick", "Payouts for every delivered order"],
    },
    {
        id: "restaurant",
        cta: "Try as a restaurant",
        icon: Store,
        name: "Restaurants",
        pitch: "Source fresh produce in bulk without the market yard run.",
        points: [`Pay later, settled within ${CREDIT_TERM_DAYS} days`, "Kitchen staples box in one tap", "Order again from any past order"],
    },
    {
        id: "customer",
        cta: "Try home delivery",
        icon: PackageCheck,
        name: "Home delivery",
        pitch: "Farm-fresh vegetables and rice at your door.",
        points: ["Ready-made weekly vegetable box", "Rice by the 10 or 25 kg bag", "Morning or evening delivery slots"],
    },
    {
        id: "broker",
        cta: "Try as a delivery partner",
        icon: Truck,
        name: "Delivery partners",
        pitch: "Run pickups and drops from one clear board.",
        points: ["Confirm, dispatch and deliver orders", "Collect pay-later payments", "Pay farmers once orders land"],
    },
] as const;

const FEATURES = [
    { icon: Boxes, title: "Ready-made boxes", body: "A weekly vegetable box, a rice and staples box, and a kitchen box for restaurants." },
    { icon: Wheat, title: "Rice direct from the grower", body: "10 and 25 kg bags with the price per kilo shown, no city store in between." },
    { icon: CalendarClock, title: "Delivery slots", body: `Order by ${CUTOFF_LABEL} for next morning, or pick an evening slot.` },
    { icon: BadgeIndianRupee, title: "Honest pricing", body: `The farmer's price plus ${MARGIN_PERCENT}%, with delivery and any small-cart fee itemised.` },
    { icon: RefreshCw, title: "Order again", body: "Refill the cart from any delivered order in one tap." },
    { icon: HandCoins, title: "Pay later for kitchens", body: `Restaurants get a credit line and ${CREDIT_TERM_DAYS} days to settle.` },
];

export default function Home() {
    return (
        <div className="flex min-h-screen flex-col overflow-x-clip bg-background">
            <SiteHeader />

            <main className="flex-1">
                {/* Hero */}
                <section className="relative -mt-16 pt-16">
                    <div
                        aria-hidden
                        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60rem_40rem_at_85%_-10%,color-mix(in_oklab,var(--secondary)_55%,transparent),transparent_70%),radial-gradient(40rem_30rem_at_0%_30%,color-mix(in_oklab,var(--primary)_10%,transparent),transparent_70%)]"
                    />
                    <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-14 px-5 pb-20 pt-12 sm:px-8 sm:pt-20 lg:grid-cols-[1.15fr_1fr] lg:gap-12 lg:pb-28">
                        <div className="max-w-xl">
                            <span className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-card/70 px-3 py-1 text-xs font-medium text-primary shadow-sm backdrop-blur">
                                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                                Farm to kitchen, by next morning
                            </span>
                            <h1 className="mt-6 text-balance text-[2.5rem] font-semibold leading-[1.05] tracking-tight text-foreground sm:text-6xl lg:text-[3.6rem]">
                                Fresh from the farm.
                                <span className="block text-primary">At your door by morning.</span>
                            </h1>
                            <p className="mt-6 text-lg leading-relaxed text-muted-foreground">
                                FarmConnect links Nizamabad&apos;s farmers directly with restaurants and households across the district. Order by {CUTOFF_LABEL}, get it
                                the next morning, at the farmer&apos;s price plus one clear {MARGIN_PERCENT}% margin.
                            </p>
                            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                                <Link
                                    href="#demo"
                                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-7 text-base font-medium text-primary-foreground shadow-lg shadow-primary/20 transition hover:bg-primary/90"
                                >
                                    Try the demo <ArrowRight className="h-4 w-4" />
                                </Link>
                                <Link
                                    href="#how-it-works"
                                    className="inline-flex h-12 items-center justify-center rounded-full border border-border bg-card/60 px-7 text-base font-medium backdrop-blur transition hover:bg-card"
                                >
                                    See how it works
                                </Link>
                            </div>
                            <ul className="mt-10 grid gap-3 text-sm text-muted-foreground sm:grid-cols-3 sm:gap-4">
                                {[`Order by ${CUTOFF_LABEL}`, `${MARGIN_PERCENT}% margin, shown`, `${CREDIT_TERM_DAYS}-day pay later`].map((item) => (
                                    <li key={item} className="flex items-center gap-2">
                                        <Check className="h-4 w-4 shrink-0 text-primary" />
                                        {item}
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <OrderPreview />
                    </div>
                </section>

                {/* How it works */}
                <section id="how-it-works" className="scroll-mt-20 border-y border-border/60 bg-card py-20 sm:py-28">
                    <div className="mx-auto max-w-6xl px-5 sm:px-8">
                        <SectionHeading eyebrow="How it works" title="One morning run from field to kitchen" />
                        <ol className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-border/70 bg-border/70 sm:grid-cols-2 lg:grid-cols-4">
                            {STEPS.map((step, index) => (
                                <li key={step.title} className="bg-card p-7">
                                    <div className="flex items-center justify-between">
                                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                            <step.icon className="h-5 w-5" />
                                        </span>
                                        <span className="font-mono text-xs text-muted-foreground">0{index + 1}</span>
                                    </div>
                                    <h3 className="mt-6 text-base font-semibold">{step.title}</h3>
                                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
                                </li>
                            ))}
                        </ol>
                    </div>
                </section>

                {/* Who it's for */}
                <section id="who-its-for" className="scroll-mt-20 py-20 sm:py-28">
                    <div className="mx-auto max-w-6xl px-5 sm:px-8">
                        <SectionHeading eyebrow="Who it's for" title="Every side of the marketplace, in one app" />
                        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                            {ROLES.map((role) => (
                                <article
                                    key={role.id}
                                    className="group flex flex-col rounded-2xl border border-border/70 bg-card p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                                >
                                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary/50 text-primary">
                                        <role.icon className="h-5 w-5" />
                                    </span>
                                    <h3 className="mt-5 text-lg font-semibold">{role.name}</h3>
                                    <p className="mt-1.5 text-sm text-muted-foreground">{role.pitch}</p>
                                    <ul className="mt-5 flex-1 space-y-2.5 text-sm">
                                        {role.points.map((point) => (
                                            <li key={point} className="flex gap-2">
                                                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                                                {point}
                                            </li>
                                        ))}
                                    </ul>
                                    <Link
                                        href={`/login?demo=${role.id}`}
                                        className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-primary"
                                    >
                                        {role.cta}
                                        <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                                    </Link>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Rice bags */}
                <section id="rice-bags" className="scroll-mt-20 px-3 sm:px-6">
                    <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-primary px-6 py-14 text-primary-foreground sm:px-12 sm:py-20">
                        <div
                            aria-hidden
                            className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[color-mix(in_oklab,var(--secondary)_35%,transparent)] blur-3xl"
                        />
                        <div className="relative grid grid-cols-1 gap-12 lg:grid-cols-2 lg:items-center">
                            <div>
                                <p className="text-sm font-medium uppercase tracking-[0.18em] text-primary-foreground/70">Rice bags</p>
                                <h2 className="mt-4 text-balance text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                                    Buy rice straight from the farmer who grew it.
                                </h2>
                                <p className="mt-5 max-w-md text-base leading-relaxed text-primary-foreground/75">
                                    Skip the city store. Order 10 or 25 kg bags from the grower, see the price per kilo up front, and get them
                                    delivered with the rest of your order.
                                </p>
                                <Link
                                    href="/login?demo=customer"
                                    className="mt-8 inline-flex h-11 items-center gap-2 rounded-full bg-primary-foreground px-6 text-sm font-medium text-primary transition hover:bg-primary-foreground/90"
                                >
                                    Shop rice bags <ArrowRight className="h-4 w-4" />
                                </Link>
                            </div>
                            <ul className="grid min-w-0 grid-cols-1 gap-3">
                                {RICE.map((bag) => (
                                    <li
                                        key={bag.name}
                                        className="flex items-center justify-between gap-4 rounded-2xl border border-primary-foreground/15 bg-primary-foreground/[0.07] p-4 backdrop-blur sm:p-5"
                                    >
                                        <div className="flex min-w-0 items-center gap-4">
                                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-foreground/10">
                                                <Wheat className="h-5 w-5" />
                                            </span>
                                            <div className="min-w-0">
                                                <p className="font-medium">
                                                    {bag.name}, {bag.kg} kg
                                                </p>
                                                <p className="truncate text-sm text-primary-foreground/65">{bag.farm}</p>
                                            </div>
                                        </div>
                                        <div className="shrink-0 text-right">
                                            <p className="font-semibold tabular-nums">{formatPaise(bag.price)}</p>
                                            <p className="text-xs tabular-nums text-primary-foreground/65">{formatPaise(bag.perKg)}/kg</p>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </section>

                {/* Features */}
                <section className="py-20 sm:py-28">
                    <div className="mx-auto max-w-6xl px-5 sm:px-8">
                        <SectionHeading eyebrow="Built for how India buys food" title="The small things that make ordering easy" />
                        <div className="mt-14 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                            {FEATURES.map((feature) => (
                                <div key={feature.title} className="flex gap-4">
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-card text-primary shadow-sm">
                                        <feature.icon className="h-5 w-5" />
                                    </span>
                                    <div>
                                        <h3 className="font-semibold">{feature.title}</h3>
                                        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{feature.body}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Demo */}
                <section id="demo" className="scroll-mt-20 border-t border-border/60 bg-card py-20 sm:py-28">
                    <div className="mx-auto max-w-3xl px-5 text-center sm:px-8">
                        <SectionHeading eyebrow="Live demo" title="Step into any role in one tap" center />
                        <p className="mx-auto mt-5 max-w-xl text-muted-foreground">
                            Every account is filled with demo farms, orders and payouts. Nothing is charged and nothing is delivered.
                        </p>
                        <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
                            {ROLES.map((role) => (
                                <Link
                                    key={role.id}
                                    href={`/login?demo=${role.id}`}
                                    className="flex flex-col items-center gap-3 rounded-2xl border border-border/70 bg-background p-5 text-sm font-medium transition hover:border-primary/40 hover:bg-secondary/20"
                                >
                                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
                                        <role.icon className="h-5 w-5" />
                                    </span>
                                    {role.name}
                                </Link>
                            ))}
                        </div>
                    </div>
                </section>
            </main>

            <footer className="border-t border-border/60">
                <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:px-8">
                    <div className="flex items-center gap-2 font-medium text-foreground">
                        <Leaf className="h-4 w-4 text-primary" />
                        FarmConnect
                    </div>
                    <p>A demo marketplace for the farmers of Nizamabad, Telangana. &copy; {new Date().getFullYear()}</p>
                    <nav className="flex gap-4">
                        <Link href="/privacy" className="hover:text-foreground">
                            Privacy
                        </Link>
                        <Link href="/delete-account" className="hover:text-foreground">
                            Delete account
                        </Link>
                    </nav>
                </div>
            </footer>
        </div>
    );
}

function SectionHeading({ eyebrow, title, center = false }: { eyebrow: string; title: string; center?: boolean }) {
    return (
        <div className={center ? "text-center" : "max-w-2xl"}>
            <p className="text-sm font-medium uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
            <h2 className="mt-3 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h2>
        </div>
    );
}

/** A still picture of a household order, drawn from the demo's real listings and prices. */
function OrderPreview() {
    return (
        <div className="relative mx-auto mb-8 w-full max-w-md lg:mr-0" aria-label="Example order">
            <div aria-hidden className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-br from-secondary/50 to-transparent blur-2xl" />
            <div className="rounded-3xl border border-border/70 bg-card p-5 shadow-2xl shadow-primary/10 sm:p-6">
                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Your order</p>
                        <p className="mt-1 font-semibold">Arriving tomorrow</p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/50 px-3 py-1 text-xs font-medium text-primary">
                        <CalendarClock className="h-3.5 w-3.5" />7 to 10 AM
                    </span>
                </div>

                <ul className="mt-5 divide-y divide-border/70">
                    {ORDER.map((item) => (
                        <li key={item.title} className="flex items-center justify-between gap-4 py-3.5">
                            <div className="min-w-0">
                                <p className="truncate text-sm font-medium">{item.title}</p>
                                <p className="truncate text-xs text-muted-foreground">{item.farm}</p>
                            </div>
                            <div className="shrink-0 text-right text-sm">
                                <p className="font-medium tabular-nums">{formatPaise(item.line)}</p>
                                <p className="text-xs text-muted-foreground tabular-nums">
                                    {item.quantity} {item.unit} × {formatPaise(item.price)}
                                </p>
                            </div>
                        </li>
                    ))}
                </ul>

                <div className="mt-2 flex items-center justify-between rounded-2xl bg-muted px-4 py-3">
                    <span className="text-sm text-muted-foreground">Subtotal</span>
                    <span className="font-semibold tabular-nums">{formatPaise(ORDER_TOTAL)}</span>
                </div>

                <div className="mt-5 flex items-center gap-3">
                    {["Placed", "Confirmed", "On the way"].map((stage, index) => (
                        <div key={stage} className="flex flex-1 flex-col gap-2">
                            <span className={`h-1.5 rounded-full ${index < 2 ? "bg-primary" : "bg-border"}`} />
                            <span className={`text-xs ${index < 2 ? "font-medium text-foreground" : "text-muted-foreground"}`}>{stage}</span>
                        </div>
                    ))}
                </div>
            </div>

            <div className="absolute -bottom-12 -left-3 hidden items-center gap-3 rounded-2xl border border-border/70 bg-card px-4 py-3 shadow-xl sm:flex lg:-left-10">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <HandCoins className="h-4 w-4" />
                </span>
                <div>
                    <p className="text-xs text-muted-foreground">Farmer keeps</p>
                    <p className="text-sm font-semibold">Their own price</p>
                </div>
            </div>
        </div>
    );
}
