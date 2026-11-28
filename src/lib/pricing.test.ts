import { describe, expect, it } from "vitest";
import { formatPaise, priceOrder, unitPricePaise } from "./pricing";

describe("pricing", () => {
    it("adds the 15% broker margin and rounds to whole paise", () => {
        expect(unitPricePaise(4000, "restaurant")).toBe(4600);
        expect(unitPricePaise(3333, "household")).toBe(3833);
    });

    it("includes delivery for restaurants", () => {
        const totals = priceOrder([{ basePricePaise: 4000, quantity: 10 }], "restaurant", {
            deliveryFeePaise: 4900,
            freeDeliveryAbovePaise: null,
        });
        expect(totals).toEqual({ subtotalPaise: 46000, marginPaise: 6000, deliveryFeePaise: 0, totalPaise: 46000 });
    });

    it("charges households the zone fee below the free-delivery threshold", () => {
        const zone = { deliveryFeePaise: 4900, freeDeliveryAbovePaise: 99900 };
        expect(priceOrder([{ basePricePaise: 4000, quantity: 2 }], "household", zone).deliveryFeePaise).toBe(4900);
        expect(priceOrder([{ basePricePaise: 4000, quantity: 25 }], "household", zone).deliveryFeePaise).toBe(0);
    });

    it("formats paise as rupees", () => {
        expect(formatPaise(4600)).toBe("₹46.00");
    });
});
