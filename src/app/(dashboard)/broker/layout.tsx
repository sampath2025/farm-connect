import { requireDeliveryPartner } from "@/server/session";

export default async function BrokerLayout({ children }: { children: React.ReactNode }) {
    await requireDeliveryPartner("/broker");
    return children;
}
