import type { Metadata } from "next";
import { IssueRecoveryCode, MessageHandled, PartnerApproval, ReportDecision } from "@/components/admin/admin-actions";
import { db } from "@/db";
import { formatPaise } from "@/lib/pricing";
import { REPORT_REASONS } from "@/lib/report-reasons";
import { SUPPORT_TOPICS } from "@/lib/support-topics";
import { getHiddenListings, getReportedListings } from "@/server/moderation";
import { getPartners } from "@/server/partners";
import { requireAdmin } from "@/server/session";
import { getOpenMessages } from "@/server/support";
import { APP_NAME } from "@/lib/brand";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Manage" };

const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const reasonLabel = new Map<string, string>(REPORT_REASONS.map((r) => [r.value, r.label]));
const topicLabel = new Map<string, string>(SUPPORT_TOPICS.map((t) => [t.value, t.label]));

/** For our own staff: reported listings, delivery partners to approve and messages to answer. */
export default async function AdminPage() {
    await requireAdmin();
    const [reported, hidden, partners, messages] = await Promise.all([getReportedListings(db), getHiddenListings(db), getPartners(db), getOpenMessages(db)]);
    const reportedIds = new Set(reported.map((r) => r.listing.id));
    const alreadyDown = hidden.filter(({ listing }) => !reportedIds.has(listing.id));

    return (
        <div className="mx-auto max-w-3xl space-y-6">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Manage {APP_NAME}</h1>

            <Panel title="Reported listings" count={reported.length} empty="No listing has an open report.">
                {reported.map(({ listing, farm, productName, reports }) => (
                    <li key={listing.id} className="space-y-3 p-4 text-sm sm:px-5">
                        <div>
                            <p className="font-semibold">
                                {listing.title} {listing.hiddenAt && <span className="font-normal text-destructive">(taken down for now)</span>}
                            </p>
                            <p className="text-muted-foreground">
                                {productName}, {formatPaise(listing.basePricePaise)}, from {farm.name}, {farm.district}
                            </p>
                            {listing.description && <p className="mt-1">{listing.description}</p>}
                        </div>
                        <ul className="space-y-1 rounded-xl bg-muted/60 p-3">
                            {reports.map((report) => (
                                <li key={report.id}>
                                    <span className="font-medium">{reasonLabel.get(report.reason) ?? report.reason}</span>
                                    {report.details && `: ${report.details}`} <span className="text-muted-foreground">({dateFormat.format(report.createdAt)})</span>
                                </li>
                            ))}
                        </ul>
                        <ReportDecision listingId={listing.id} hidden={listing.hiddenAt !== null} />
                    </li>
                ))}
            </Panel>

            <Panel title="Delivery partners waiting" count={partners.waiting.length} empty="Nobody is waiting for approval.">
                {partners.waiting.map((partner) => (
                    <PartnerRow key={partner.id} partner={partner} />
                ))}
            </Panel>

            <Panel title="Messages" count={messages.length} empty="Every message has been dealt with.">
                {messages.map((message) => (
                    <li key={message.id} className="space-y-2 p-4 text-sm sm:px-5">
                        <p className="font-semibold">
                            {topicLabel.get(message.topic) ?? message.topic} <span className="font-normal text-muted-foreground">({dateFormat.format(message.createdAt)})</span>
                        </p>
                        <p className="whitespace-pre-wrap break-words">{message.message}</p>
                        <p className="break-all text-muted-foreground">
                            {message.name}, {message.email}
                        </p>
                        <MessageHandled messageId={message.id} />
                    </li>
                ))}
            </Panel>

            <section className="space-y-3 rounded-2xl border bg-card p-5">
                <h2 className="font-semibold">Someone can&apos;t sign in</h2>
                <p className="text-sm text-muted-foreground">Make a new recovery code for their account. Sending it only to the email on the account is what proves it&apos;s theirs.</p>
                <IssueRecoveryCode />
            </section>

            {partners.approved.length > 0 && (
                <Panel title="Delivery partners" count={partners.approved.length} empty="">
                    {partners.approved.map((partner) => (
                        <PartnerRow key={partner.id} partner={partner} />
                    ))}
                </Panel>
            )}
            {alreadyDown.length > 0 && (
                <Panel title="Listings taken down" count={alreadyDown.length} empty="">
                    {alreadyDown.map(({ listing, farmName }) => (
                        <li key={listing.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm sm:px-5">
                            <p>
                                <span className="font-medium">{listing.title}</span>
                                <span className="block text-muted-foreground">{farmName}</span>
                            </p>
                            <ReportDecision listingId={listing.id} hidden />
                        </li>
                    ))}
                </Panel>
            )}
        </div>
    );
}

function PartnerRow({ partner }: { partner: { id: string; name: string; email: string; createdAt: Date; approvedAt: Date | null } }) {
    return (
        <li className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm sm:px-5">
            <p className="min-w-0">
                <span className="font-medium">{partner.name}</span>
                <span className="block break-all text-muted-foreground">{partner.email}</span>
                <span className="block text-xs text-muted-foreground">Joined {dateFormat.format(partner.createdAt)}</span>
            </p>
            <PartnerApproval partnerId={partner.id} name={partner.name} approved={partner.approvedAt !== null} />
        </li>
    );
}

function Panel({ title, count, empty, children }: { title: string; count: number; empty: string; children: React.ReactNode }) {
    return (
        <section className="rounded-2xl border bg-card">
            <h2 className="border-b px-4 py-3.5 font-semibold sm:px-5">
                {title}
                {count > 0 && <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">{count}</span>}
            </h2>
            {count === 0 ? <p className="px-5 py-6 text-sm text-muted-foreground">{empty}</p> : <ul className="divide-y">{children}</ul>}
        </section>
    );
}
