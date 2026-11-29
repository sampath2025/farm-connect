import { requireRole } from "@/server/session";

export default async function BrokerLayout({ children }: { children: React.ReactNode }) {
    await requireRole(["broker"], "/broker");
    return children;
}
