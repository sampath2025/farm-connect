import { requireRole } from "@/server/session";

export default async function RestaurantLayout({ children }: { children: React.ReactNode }) {
    await requireRole(["restaurant"], "/restaurant");
    return children;
}
