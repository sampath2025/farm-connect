import { describe, expect, it } from "vitest";
import { homeFor } from "./roles";
import { DEMO_ACCOUNTS, DEMO_PIN, demoAccountFor, isSampleUser } from "./demo";
import { isPin } from "./pin";

describe("demo accounts", () => {
    it("has one account for each role a visitor can try", () => {
        expect(DEMO_ACCOUNTS.map((account) => account.role)).toEqual(["customer", "restaurant", "farmer", "broker"]);
        expect(new Set(DEMO_ACCOUNTS.map((account) => homeFor(account.role))).size).toBe(4);
    });

    it("recognises a demo email regardless of case and spacing", () => {
        expect(demoAccountFor(" Chef@Example.com ")?.role).toBe("restaurant");
    });

    it("uses a PIN that fits the sign-in box, so a reviewer can type it", () => {
        expect(isPin(DEMO_PIN)).toBe(true);
    });

    it("knows a sample user from a real one", () => {
        expect(isSampleUser("c1")).toBe(true);
        expect(isSampleUser("3f0c1c9e-real")).toBe(false);
        expect(isSampleUser(null)).toBe(false);
    });

    it("does not treat real accounts as demo accounts", () => {
        expect(demoAccountFor("someone@farm.in")).toBeUndefined();
        expect(demoAccountFor(null)).toBeUndefined();
    });
});
