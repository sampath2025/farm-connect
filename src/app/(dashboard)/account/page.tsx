import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DeleteAccountForm } from "@/components/account/delete-account-form";
import { DEMO_USER_IDS } from "@/db/seed";
import { formatIndianMobile } from "@/lib/phone";
import { ROLE_LABELS, type Role } from "@/lib/roles";
import { getCurrentUser } from "@/server/session";

export const metadata: Metadata = { title: "Your account · FarmConnect" };

export default async function AccountPage() {
    const user = await getCurrentUser();
    if (!user) redirect("/login?next=/account");
    const role = (user.role ?? "customer") as Role;
    const isDemo = DEMO_USER_IDS.includes(user.id);

    return (
        <div className="mx-auto max-w-2xl space-y-6">
            <h1 className="text-2xl font-semibold tracking-tight">Your account</h1>

            <section className="rounded-xl border border-border/70 bg-card p-5">
                <dl className="grid gap-3 text-sm sm:grid-cols-[8rem_1fr]">
                    <dt className="text-muted-foreground">Name</dt>
                    <dd>{user.name}</dd>
                    <dt className="text-muted-foreground">Email</dt>
                    <dd className="break-all">{user.email}</dd>
                    <dt className="text-muted-foreground">Mobile</dt>
                    <dd>{isDemo || !user.phone ? <span className="text-muted-foreground">Added when you check out</span> : formatIndianMobile(user.phone)}</dd>
                    <dt className="text-muted-foreground">Account type</dt>
                    <dd>{ROLE_LABELS[role]}</dd>
                </dl>
            </section>

            <section className="space-y-3 rounded-xl border border-border/70 bg-card p-5">
                <h2 className="font-semibold">Delete your account</h2>
                <p className="text-sm text-muted-foreground">
                    This removes your name, email, phone number, saved addresses and sign-in. If you’ve ordered, sold or delivered
                    through FarmConnect, those orders stay on record without your details, so farmers’ payments add up.{" "}
                    <Link href="/delete-account" className="text-primary underline-offset-4 hover:underline">
                        What gets deleted
                    </Link>
                </p>
                <DeleteAccountForm disabledReason={isDemo ? "This is a shared demo account, so it can’t be deleted. Your own account can be deleted from here." : undefined} />
            </section>

            <p className="text-sm text-muted-foreground">
                <Link href="/privacy" className="text-primary underline-offset-4 hover:underline">
                    Privacy policy
                </Link>
            </p>
        </div>
    );
}
