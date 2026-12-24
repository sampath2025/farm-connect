import { describe, expect, it } from "vitest";
import { activeHref, NAV, navFor } from "./navigation";
import { homeFor, ROLES } from "./roles";

describe("navigation", () => {
    it("gives every role a link to the page it lands on after sign-in", () => {
        for (const role of ROLES) {
            expect(NAV[role].map((link) => link.href)).toContain(homeFor(role));
        }
    });

    it("keeps each role's links unique, absolute and short enough for the phone tab bar", () => {
        for (const role of ROLES) {
            const hrefs = NAV[role].map((link) => link.href);
            expect(new Set(hrefs).size).toBe(hrefs.length);
            expect(hrefs.every((href) => href.startsWith("/"))).toBe(true);
            expect(NAV[role].length).toBeLessThanOrEqual(4);
        }
    });

    it("keeps Your account, where an account can be deleted, one tap away for every role", () => {
        for (const role of ROLES) expect(NAV[role].at(-1)?.href).toBe("/account");
    });

    it("shows no links when nobody is signed in", () => {
        expect(navFor(null)).toEqual([]);
    });

    it("highlights the most specific matching link", () => {
        const links = NAV.customer;
        expect(activeHref(links, "/shop")).toBe("/shop");
        expect(activeHref(links, "/shop/checkout")).toBe("/shop");
        expect(activeHref(links, "/shop/rice")).toBe("/shop/rice");
        expect(activeHref(links, "/shop/orders")).toBe("/shop/orders");
        expect(activeHref(links, "/shopping")).toBeNull();
        expect(activeHref(links, "/help")).toBeNull();
    });
});
