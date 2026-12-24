import { describe, expect, it } from "vitest";
import { buildTimeline, dayWord, slotWindow, type TimelineInput } from "./order-timeline";

// 9:00 am IST on 2 Dec 2026.
const NOW = new Date("2026-12-02T03:30:00Z");
const ist = (time: string, day = "2026-12-02") => new Date(`${day}T${time}:00+05:30`);

const slot = { startsAt: ist("07:00"), endsAt: ist("10:00") };

function home(overrides: Partial<TimelineInput> = {}): TimelineInput {
    return {
        status: "pending",
        buyerType: "household",
        createdAt: ist("21:15", "2026-12-01"),
        deliveryDate: "2026-12-02",
        deliverySlot: slot,
        events: [{ status: "pending", at: ist("21:15", "2026-12-01") }],
        ...overrides,
    };
}

describe("buildTimeline", () => {
    it("shows a new home order as placed, with the slot it arrives in", () => {
        const timeline = buildTimeline(home(), NOW);
        expect(timeline.headline).toBe("Arriving today, 7:00 to 10:00 am");
        expect(timeline.steps.map((step) => [step.key, step.state])).toEqual([
            ["pending", "current"],
            ["confirmed", "upcoming"],
            ["out_for_delivery", "upcoming"],
            ["delivered", "upcoming"],
        ]);
        expect(timeline.steps[0].at).toEqual(ist("21:15", "2026-12-01"));
        expect(timeline.live).toBe(true);
        expect(timeline.late).toBe(false);
    });

    it("marks each reached step with its time and the latest one as current", () => {
        const timeline = buildTimeline(
            home({
                status: "out_for_delivery",
                events: [
                    { status: "pending", at: ist("21:15", "2026-12-01") },
                    { status: "confirmed", at: ist("05:30") },
                    { status: "out_for_delivery", at: ist("08:10") },
                ],
            }),
            NOW
        );
        expect(timeline.steps.map((step) => step.state)).toEqual(["done", "done", "current", "upcoming"]);
        expect(timeline.steps[2].at).toEqual(ist("08:10"));
        expect(timeline.subline).toMatch(/delivery code ready/);
        expect(timeline.progress).toBeGreaterThan(0.5);
    });

    it("says when it was delivered and stops refreshing", () => {
        const timeline = buildTimeline(
            home({
                status: "delivered",
                events: [
                    { status: "pending", at: ist("21:15", "2026-12-01") },
                    { status: "confirmed", at: ist("05:30") },
                    { status: "out_for_delivery", at: ist("08:10") },
                    { status: "delivered", at: ist("08:42") },
                ],
            }),
            NOW
        );
        expect(timeline.headline).toBe("Delivered today at 8:42 am");
        expect(timeline.steps.every((step) => step.state === "done")).toBe(true);
        expect(timeline.progress).toBe(1);
        expect(timeline.live).toBe(false);
    });

    it("ends a cancelled order where it stopped", () => {
        const timeline = buildTimeline(
            home({ status: "cancelled", events: [{ status: "pending", at: ist("21:15", "2026-12-01") }, { status: "cancelled", at: ist("21:40", "2026-12-01") }] }),
            NOW
        );
        expect(timeline.headline).toBe("Cancelled");
        expect(timeline.subline).toBe("Cancelled yesterday at 9:40 pm.");
        expect(timeline.steps.map((step) => [step.key, step.state])).toEqual([
            ["pending", "done"],
            ["cancelled", "cancelled"],
        ]);
        expect(timeline.live).toBe(false);
    });

    it("flags a home order that's past its slot", () => {
        const timeline = buildTimeline(home({ status: "out_for_delivery" }), ist("10:20"));
        expect(timeline.late).toBe(true);
        expect(timeline.subline).toMatch(/late/);
    });

    it("describes a restaurant order by its morning route", () => {
        const timeline = buildTimeline(home({ buyerType: "restaurant", deliverySlot: null, deliveryDate: "2026-12-03" }), NOW);
        expect(timeline.headline).toBe("Arriving tomorrow morning");
        expect(timeline.late).toBe(false);
        const today = buildTimeline(home({ buyerType: "restaurant", deliverySlot: null, deliveryDate: "2026-12-02" }), NOW);
        expect(today.headline).toBe("Arriving this morning");
    });

    it("fills in the placed time for orders from before the timeline existed", () => {
        const timeline = buildTimeline(home({ status: "confirmed", events: [] }), NOW);
        expect(timeline.steps[0].at).toEqual(ist("21:15", "2026-12-01"));
        expect(timeline.steps[1]).toMatchObject({ state: "current", at: undefined });
    });
});

describe("formatting", () => {
    it("names nearby days", () => {
        expect(dayWord("2026-12-02", NOW)).toBe("today");
        expect(dayWord("2026-12-03", NOW)).toBe("tomorrow");
        expect(dayWord("2026-12-01", NOW)).toBe("yesterday");
        expect(dayWord("2026-12-05", NOW)).toMatch(/5 Dec/);
    });

    it("writes a slot window once when both ends share am or pm", () => {
        expect(slotWindow(slot)).toBe("7:00 to 10:00 am");
        expect(slotWindow({ startsAt: ist("11:00"), endsAt: ist("13:00") })).toBe("11:00 am to 1:00 pm");
    });
});
