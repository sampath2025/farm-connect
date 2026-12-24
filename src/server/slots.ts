import { and, asc, eq, gt, gte, inArray, lt } from "drizzle-orm";
import type { Database } from "@/db/client";
import { deliverySlots, deliveryZones } from "@/db/schema";
import { addDays, cutoffFor, istDate } from "@/lib/delivery-date";
import { slotsIn, type World } from "./world";

/** How many days ahead a home delivery can be booked. */
export const SLOT_DAYS = 5;
/** Orders one slot takes. */
export const SLOT_CAPACITY = 20;

const WINDOWS = [
    { key: "am", from: "07:00", to: "10:00" },
    { key: "pm", from: "17:00", to: "20:00" },
] as const;

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

/**
 * Makes sure the next few days have their morning and evening slots in every zone.
 *
 * Slots used to be created once, for three days, when the database was first seeded. After that
 * nobody could order home delivery at all. Now each checkout tops them up, so they can't run out,
 * with no timer to keep alive. The ids are worked out from the zone and time, so two checkouts at
 * the same moment add the same rows and one of them simply does nothing.
 */
export async function ensureSlots(db: Database | Tx, world: World, now = new Date()) {
    const zones = await db.select({ id: deliveryZones.id }).from(deliveryZones);
    if (zones.length === 0) return;
    const today = istDate(now);
    const wanted = zones.flatMap(({ id: zoneId }) =>
        Array.from({ length: SLOT_DAYS }, (_, i) => addDays(today, i + 1)).flatMap((date) =>
            WINDOWS.map((window) => ({
                id: `slot-${world}-${zoneId}-${date}-${window.key}`,
                zoneId,
                startsAt: new Date(`${date}T${window.from}:00+05:30`),
                endsAt: new Date(`${date}T${window.to}:00+05:30`),
                capacity: SLOT_CAPACITY,
                sample: world === "sample",
            }))
        )
    );
    const existing = await db
        .select({ zoneId: deliverySlots.zoneId, startsAt: deliverySlots.startsAt })
        .from(deliverySlots)
        .where(and(slotsIn(world), inArray(deliverySlots.zoneId, zones.map((z) => z.id)), gte(deliverySlots.startsAt, now)));
    const have = new Set(existing.map((slot) => `${slot.zoneId}@${slot.startsAt.getTime()}`));
    const missing = wanted.filter((slot) => !have.has(`${slot.zoneId}@${slot.startsAt.getTime()}`));
    if (missing.length > 0) await db.insert(deliverySlots).values(missing).onConflictDoNothing();
}

/** Orders for a delivery day close at 10 pm the evening before, for homes as for restaurants, so farmers get one final list. */
export function slotIsOpen(slot: { startsAt: Date }, now: Date) {
    return now < cutoffFor(istDate(slot.startsAt));
}

/** Home-delivery slots in a zone that still take orders and have room. */
export async function getAvailableSlots(db: Database, zoneId: string, world: World, now = new Date()) {
    const slots = await db
        .select()
        .from(deliverySlots)
        .where(and(eq(deliverySlots.zoneId, zoneId), slotsIn(world), gt(deliverySlots.startsAt, now), lt(deliverySlots.booked, deliverySlots.capacity)))
        .orderBy(asc(deliverySlots.startsAt));
    return slots.filter((slot) => slotIsOpen(slot, now));
}
