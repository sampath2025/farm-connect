import { describe, expect, it } from "vitest";
import { addDays, cutoffFor, describeDeliveryDate, istDate, nextRouteDate } from "./delivery-date";

describe("delivery dates", () => {
    it("reads calendar dates in IST", () => {
        // 20:00 UTC is 01:30 the next morning in India.
        expect(istDate(new Date("2026-12-01T20:00:00Z"))).toBe("2026-12-02");
        expect(istDate(new Date("2026-12-01T10:00:00Z"))).toBe("2026-12-01");
    });

    it("adds days across a month end", () => {
        expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
        expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    });

    it("puts the cut-off at 10 pm IST the evening before", () => {
        expect(cutoffFor("2026-12-02").toISOString()).toBe("2026-12-01T16:30:00.000Z");
    });

    it("delivers tomorrow before the cut-off and the day after once it has passed", () => {
        expect(nextRouteDate(new Date("2026-12-01T16:29:00Z"))).toBe("2026-12-02"); // 9:59 pm IST
        expect(nextRouteDate(new Date("2026-12-01T16:30:00Z"))).toBe("2026-12-03"); // 10:00 pm IST
        expect(nextRouteDate(new Date("2026-12-01T19:00:00Z"))).toBe("2026-12-03"); // 12:30 am IST on the 2nd
    });

    it("describes the delivery day in words", () => {
        const now = new Date("2026-12-01T06:00:00Z");
        expect(describeDeliveryDate("2026-12-02", now)).toBe("tomorrow");
        expect(describeDeliveryDate("2026-12-01", now)).toBe("today");
        expect(describeDeliveryDate("2026-12-05", now)).toBe("Sat, 5 Dec");
    });
});
