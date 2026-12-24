import type { Database } from "@/db/client";
import type { CheckoutAddress, CheckoutSlot } from "@/components/checkout/types";
import { getAddresses } from "./profile";
import { ensureSlots, getAvailableSlots } from "./slots";
import { worldOf } from "./world";

/** Addresses, and for households the open delivery slots in each address's zone, shaped for the checkout form. */
export async function getCheckoutData(db: Database, userId: string, household: boolean, now = new Date()) {
    const rows = await getAddresses(db, userId);
    const addresses: CheckoutAddress[] = rows.map((a) => ({
        id: a.id,
        label: a.label,
        summary: [a.line1, a.line2, `${a.city} ${a.pincode}`].filter(Boolean).join(", "),
        zone: a.zone
            ? {
                  id: a.zone.id,
                  name: a.zone.name,
                  deliveryFeePaise: a.zone.deliveryFeePaise,
                  freeDeliveryAbovePaise: a.zone.freeDeliveryAbovePaise,
              }
            : null,
    }));

    const slotsByZone: Record<string, CheckoutSlot[]> = {};
    if (household) {
        const world = worldOf(userId);
        await ensureSlots(db, world, now);
        const zoneIds = [...new Set(addresses.flatMap((a) => (a.zone ? [a.zone.id] : [])))];
        for (const zoneId of zoneIds) {
            const slots = await getAvailableSlots(db, zoneId, world, now);
            slotsByZone[zoneId] = slots.map((s) => ({
                id: s.id,
                startsAt: s.startsAt.toISOString(),
                endsAt: s.endsAt.toISOString(),
                spotsLeft: s.capacity - s.booked,
            }));
        }
    }
    return { addresses, slotsByZone };
}
