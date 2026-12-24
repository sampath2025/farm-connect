import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { ensureSampleDay } from "@/db/sample-day";
import { isSampleUser } from "@/lib/demo";
import { homeFor, type Role } from "@/lib/roles";
import { createAuth } from "./auth";

const globalForAuth = globalThis as unknown as { farmConnectAuth?: ReturnType<typeof createAuth> };
export const auth = (globalForAuth.farmConnectAuth ??= createAuth(db));

export async function getCurrentUser() {
    const session = await auth.api.getSession({ headers: await headers() });
    return session?.user ?? null;
}

/**
 * Guards a page or server action. Sends signed-out visitors to /login and
 * users with another role to their own dashboard. Admins can open every dashboard.
 */
export async function requireRole(roles: Role[], from: string) {
    const user = await getCurrentUser();
    if (!user) redirect(`/login?next=${encodeURIComponent(from)}`);
    const role = (user.role ?? "customer") as Role;
    if (role !== "admin" && !roles.includes(role)) redirect(homeFor(role));
    if (isSampleUser(user.id)) {
        // Tidying the sample accounts must never stand in the way of opening one.
        await ensureSampleDay(db).catch((error) => console.error("[sample] tidy failed", error));
    }
    return { ...user, role };
}

/** Guards everything that shows or changes other people's orders: only approved delivery partners and admins. */
export async function requireDeliveryPartner(from: string) {
    const user = await requireRole(["broker"], from);
    if (user.role === "broker" && !user.partnerApprovedAt && !isSampleUser(user.id)) redirect("/delivery-application");
    return user;
}

export async function requireAdmin(from = "/admin") {
    return requireRole(["admin"], from);
}
