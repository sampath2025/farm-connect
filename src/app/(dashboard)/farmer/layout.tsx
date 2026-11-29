import { requireRole } from "@/server/session";

export default async function FarmerLayout({ children }: { children: React.ReactNode }) {
    await requireRole(["farmer"], "/farmer");
    return children;
}
