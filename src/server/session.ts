import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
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
    return { ...user, role };
}
