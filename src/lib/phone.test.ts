import { describe, expect, it } from "vitest";
import { formatIndianMobile, looksLikeEmail, normalizeIndianMobile } from "./phone";

describe("normalizeIndianMobile", () => {
    it("stores every way of typing the same number the same way", () => {
        for (const typed of ["9848012345", "98480 12345", "+91 98480 12345", "+91-9848012345", "919848012345", "09848012345", "(984) 801-2345"]) {
            expect(normalizeIndianMobile(typed)).toBe("+919848012345");
        }
    });

    it("refuses numbers that can't be an Indian mobile", () => {
        for (const typed of ["", "12345", "5848012345", "98480123456", "abc9848012345", "+1 415 555 0100", null, 9848012345]) {
            expect(normalizeIndianMobile(typed)).toBeNull();
        }
    });

    it("shows a stored number the way people read it", () => {
        expect(formatIndianMobile("+919848012345")).toBe("98480 12345");
        expect(formatIndianMobile(null)).toBe("");
    });

    it("tells an email from a phone number", () => {
        expect(looksLikeEmail("meera@example.com")).toBe(true);
        expect(looksLikeEmail("98480 12345")).toBe(false);
    });
});
