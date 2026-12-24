import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DbHandle } from "@/db/client";
import { deliverySlots } from "@/db/schema";
import { getCheckoutData } from "../checkout";
import { ensureSlots, getAvailableSlots, SLOT_DAYS } from "../slots";
import { freshDatabase } from "./helpers";

let handle: DbHandle;
beforeEach(async () => {
    handle = await freshDatabase();
});
afterEach(async () => {
    await handle.close();
});

describe("delivery slots", () => {
    it("never run out: a checkout weeks later still finds the next days open", async () => {
        const weeksLater = new Date("2027-02-14T06:00:00Z");
        expect(await getAvailableSlots(handle.db, "z-nzb", "sample", weeksLater)).toEqual([]);
        const { slotsByZone } = await getCheckoutData(handle.db, "c1", true, weeksLater);
        expect(slotsByZone["z-nzb"]).toHaveLength(SLOT_DAYS * 2);
        expect(slotsByZone["z-nzb"][0].startsAt).toBe("2027-02-15T01:30:00.000Z");
    });

    it("are made once, however many people check out at the same time", async () => {
        const now = new Date("2026-12-10T06:00:00Z");
        await Promise.all([ensureSlots(handle.db, "live", now), ensureSlots(handle.db, "live", now), ensureSlots(handle.db, "live", now)]);
        const rows = (await handle.db.select().from(deliverySlots)).filter((s) => !s.sample);
        // Two zones, morning and evening, for each day ahead.
        expect(rows).toHaveLength(2 * 2 * SLOT_DAYS);
    });

    it("close at 10 pm the evening before, so farmers get one final list", async () => {
        const day = (at: string) => getAvailableSlots(handle.db, "z-nzb", "sample", new Date(at)).then((slots) => slots[0].startsAt.toISOString().slice(0, 10));
        expect(await day("2026-12-01T21:59:00+05:30")).toBe("2026-12-02");
        expect(await day("2026-12-01T22:00:00+05:30")).toBe("2026-12-03");
    });
});
