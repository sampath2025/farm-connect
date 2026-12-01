import { describe, expect, it } from "vitest";
import { buildRun, formatQuantity, pickRunDate, type RunOrder } from "./delivery-run";

const nashik = { id: "f1", name: "Kisan Mandi Farms", district: "Nashik", address: { line1: "Gat 112", city: "Nashik", pincode: "422209" } };
const pune = { id: "f2", name: "Organic Harvest India", district: "Pune", address: null };
const onions = { id: "l2", title: "Nashik Red Onions", product: { unit: "kg" }, farm: nashik };
const chillies = { id: "l1", title: "Spicy Green Chillies", product: { unit: "kg" }, farm: nashik };
const tomatoes = { id: "l6", title: "Tomatoes", product: { unit: "kg" }, farm: pune };

const morning = { id: "s1", startsAt: new Date("2026-12-02T01:30:00Z"), endsAt: new Date("2026-12-02T04:30:00Z") };
const evening = { id: "s2", startsAt: new Date("2026-12-02T11:30:00Z"), endsAt: new Date("2026-12-02T14:30:00Z") };

function order(id: string, status: RunOrder["status"], items: RunOrder["items"], slot: RunOrder["deliverySlot"] = null, pincode = "400050"): RunOrder {
    return {
        id,
        status,
        buyerType: slot ? "household" : "restaurant",
        deliveryAddress: { label: "Kitchen", line1: "14 Hill Road", city: "Mumbai", pincode },
        deliverySlot: slot,
        items,
    };
}
const line = (id: string, listing: RunOrder["items"][number]["listing"], quantity: number) => ({ id, quantity, listing });

describe("delivery run", () => {
    it("adds up what to collect at each farm across orders", () => {
        const run = buildRun([
            order("o1", "confirmed", [line("i1", onions, 10), line("i2", tomatoes, 4)]),
            order("o2", "pending", [line("i3", onions, 6), line("i4", chillies, 2)], evening),
        ]);
        expect(run.pickups.map((p) => p.farmName)).toEqual(["Kisan Mandi Farms", "Organic Harvest India"]);
        expect(run.pickups[0]).toMatchObject({
            orderCount: 2,
            collected: false,
            address: "Gat 112, Nashik 422209",
            items: [
                { title: "Nashik Red Onions", quantity: 16, unit: "kg" },
                { title: "Spicy Green Chillies", quantity: 2, unit: "kg" },
            ],
        });
        expect(run.pickups[1]).toMatchObject({ orderCount: 1, address: null });
    });

    it("marks a farm collected once all its orders are on the road, and lists it last", () => {
        const run = buildRun([
            order("o1", "out_for_delivery", [line("i1", onions, 10)]),
            order("o2", "confirmed", [line("i2", tomatoes, 4)]),
        ]);
        expect(run.pickups.map((p) => [p.farmName, p.collected])).toEqual([
            ["Organic Harvest India", false],
            ["Kisan Mandi Farms", true],
        ]);
    });

    it("groups drops by window: the restaurant route first, then home slots by time", () => {
        const run = buildRun([
            order("evening", "pending", [line("i1", onions, 1)], evening),
            order("morning", "pending", [line("i2", onions, 1)], morning),
            order("route", "confirmed", [line("i3", onions, 10)]),
        ]);
        expect(run.drops.map((w) => w.drops.map((d) => d.id))).toEqual([["route"], ["morning"], ["evening"]]);
        expect(run.drops[0].label).toBe("Morning route · restaurants");
        expect(run.drops[1].label).toMatch(/7:00.*am to 10:00.*am · homes/i);
    });

    it("puts what's on board first and delivered drops last, and counts what's left", () => {
        const run = buildRun([
            order("done", "delivered", [line("i1", onions, 1)], null, "400049"),
            order("next", "confirmed", [line("i2", onions, 1)], null, "400052"),
            order("onboard", "out_for_delivery", [line("i3", onions, 1)], null, "400053"),
            order("gone", "cancelled", [line("i4", onions, 1)]),
        ]);
        expect(run.drops[0].drops.map((d) => d.id)).toEqual(["onboard", "next", "done"]);
        expect(run.drops[0].remaining).toBe(2);
        expect(run.counts).toEqual({ total: 3, pending: 0, confirmed: 1, outForDelivery: 1, delivered: 1 });
    });
});

describe("run helpers", () => {
    it("words quantities the way a picker reads them", () => {
        expect(formatQuantity(16, "kg")).toBe("16 kg");
        expect(formatQuantity(3, "bunch")).toBe("3 bunches");
        expect(formatQuantity(1, "bag")).toBe("1 bag");
    });

    it("opens on today, else the next day with orders, else a late day", () => {
        const days = [
            { date: "2026-11-30", open: 1 },
            { date: "2026-12-02", open: 4 },
        ];
        expect(pickRunDate("2026-12-01", undefined, days)).toBe("2026-12-02");
        expect(pickRunDate("2026-12-02", undefined, days)).toBe("2026-12-02");
        expect(pickRunDate("2026-12-05", undefined, days)).toBe("2026-11-30");
        expect(pickRunDate("2026-12-01", undefined, [])).toBe("2026-12-01");
        expect(pickRunDate("2026-12-01", "2026-12-03", days)).toBe("2026-12-03");
        expect(pickRunDate("2026-12-01", "nonsense", days)).toBe("2026-12-02");
    });
});
