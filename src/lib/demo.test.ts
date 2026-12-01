import { describe, expect, it } from "vitest";
import { homeFor } from "./roles";
import { DEMO_ACCOUNTS, demoAccountFor } from "./demo";

describe("demo accounts", () => {
    it("has one account for each role a visitor can try", () => {
        expect(DEMO_ACCOUNTS.map((account) => account.role)).toEqual(["farmer", "restaurant", "customer", "broker"]);
        expect(new Set(DEMO_ACCOUNTS.map((account) => homeFor(account.role))).size).toBe(4);
    });

    it("recognises a demo email regardless of case and spacing", () => {
        expect(demoAccountFor(" Chef@Example.com ")?.role).toBe("restaurant");
    });

    it("does not treat real accounts as demo accounts", () => {
        expect(demoAccountFor("someone@farm.in")).toBeUndefined();
        expect(demoAccountFor(null)).toBeUndefined();
    });
});
