import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FirstRecoveryCode } from "@/components/account/recovery-code";
import { AuthPageShell } from "@/components/auth-page-shell";
import { db } from "@/db";
import { isSampleUser } from "@/lib/demo";
import { homeFor, safeNextPath } from "@/lib/roles";
import { hasRecoveryCode } from "@/server/recovery-code";
import { getCurrentUser } from "@/server/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Welcome · FarmConnect" };

/** The one stop between signing up and using the app: keep the code that gets you back in. */
export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
    const user = await getCurrentUser();
    if (!user) redirect("/login");
    const { next } = await searchParams;
    const continueHref = safeNextPath(next) ?? homeFor(user.role ?? "customer");
    if (isSampleUser(user.id) || (await hasRecoveryCode(db, user.id))) redirect(continueHref);

    return (
        <AuthPageShell title={`Welcome, ${user.name}`} subtitle="One thing before you start">
            <FirstRecoveryCode continueHref={continueHref} />
        </AuthPageShell>
    );
}
