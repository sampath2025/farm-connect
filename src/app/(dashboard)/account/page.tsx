import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { BlockedFarms } from "@/components/account/blocked-farms";
import { ChangePinForm } from "@/components/account/change-pin-form";
import { DeleteAccountForm } from "@/components/account/delete-account-form";
import { RecoveryCodeManager } from "@/components/account/recovery-code";
import { SignOutButton } from "@/components/sign-out-button";
import { Button } from "@/components/ui/button";
import { db } from "@/db";
import { isSampleUser } from "@/lib/demo";
import { formatIndianMobile } from "@/lib/phone";
import { ROLE_LABELS, type Role } from "@/lib/roles";
import { getBlockedFarms } from "@/server/moderation";
import { hasRecoveryCode } from "@/server/recovery-code";
import { getCurrentUser } from "@/server/session";

export const metadata: Metadata = { title: "Your account · FarmConnect" };
export const dynamic = "force-dynamic";

const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

const LINKS = [
    { href: "/help", label: "Help" },
    { href: "/contact", label: "Contact us" },
    { href: "/terms", label: "Terms" },
    { href: "/privacy", label: "Privacy policy" },
];

export default async function AccountPage() {
    const user = await getCurrentUser();
    if (!user) redirect("/login?next=/account");
    const role = (user.role ?? "customer") as Role;
    const sample = isSampleUser(user.id);
    const buyer = role === "customer" || role === "restaurant";
    const [blocked, codeMadeAt] = await Promise.all([buyer ? getBlockedFarms(db, user.id) : [], sample ? null : hasRecoveryCode(db, user.id)]);

    return (
        <div className="mx-auto max-w-2xl space-y-5">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Your account</h1>

            <Section title="Your details">
                <dl className="grid grid-cols-[6rem_1fr] gap-x-4 gap-y-3 text-sm">
                    <dt className="text-muted-foreground">Name</dt>
                    <dd className="font-medium">{user.name}</dd>
                    <dt className="text-muted-foreground">Email</dt>
                    <dd className="break-all">{user.email}</dd>
                    {buyer && (
                        <>
                            <dt className="text-muted-foreground">Mobile</dt>
                            <dd>{sample || !user.phone ? <span className="text-muted-foreground">Added when you check out</span> : formatIndianMobile(user.phone)}</dd>
                        </>
                    )}
                    <dt className="text-muted-foreground">Account</dt>
                    <dd>{ROLE_LABELS[role]}</dd>
                </dl>
            </Section>

            {!sample && (
                <>
                    <Section title="PIN">
                        <ChangePinForm />
                    </Section>
                    <Section title="Recovery code">
                        <RecoveryCodeManager madeOn={codeMadeAt ? dateFormat.format(codeMadeAt) : null} />
                    </Section>
                </>
            )}

            {buyer && (
                <Section title="Blocked farms">
                    <BlockedFarms farms={blocked} />
                </Section>
            )}

            <nav aria-label="Help and legal" className="overflow-hidden rounded-2xl border bg-card">
                <ul className="divide-y">
                    {LINKS.map((link) => (
                        <li key={link.href}>
                            <Link href={link.href} className="flex min-h-14 items-center justify-between px-5 text-sm font-medium hover:bg-muted">
                                {link.label}
                                <ChevronRight aria-hidden className="h-4 w-4 text-muted-foreground" />
                            </Link>
                        </li>
                    ))}
                </ul>
            </nav>

            <Section title="Delete your account">
                <p className="text-sm text-muted-foreground">
                    Removes your name, email, phone number, addresses and sign-in. Past orders stay on record without your details, so farmers&apos; payments still add up.{" "}
                    <Link href="/delete-account" className="font-medium text-primary underline underline-offset-4">
                        What is deleted
                    </Link>
                </p>
                {sample ? (
                    <>
                        <p className="text-sm">This is a sample account that everyone shares, so it can&apos;t be deleted. An account you create yourself can be, right here.</p>
                        <Button asChild variant="outline">
                            <Link href="/login?mode=create">Create your own account</Link>
                        </Button>
                    </>
                ) : (
                    <DeleteAccountForm />
                )}
            </Section>

            <SignOutButton variant="pill" />
        </div>
    );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <section className="space-y-3 rounded-2xl border bg-card p-5">
            <h2 className="font-semibold">{title}</h2>
            {children}
        </section>
    );
}
