import { describe, expect, it } from "vitest";
import { ANDROID_PACKAGE_NAME, assetLinks } from "./android";

describe("Digital Asset Links", () => {
    it("is empty until a signing key fingerprint is known", () => {
        expect(assetLinks({})).toEqual([]);
    });

    it("links the Play Store package to the fingerprints, cleaned up and without repeats", () => {
        const [statement] = assetLinks({ ANDROID_SHA256_FINGERPRINTS: " ab:cd , AB:CD,ef:01 " });
        expect(statement.target).toEqual({ namespace: "android_app", package_name: ANDROID_PACKAGE_NAME, sha256_cert_fingerprints: ["AB:CD", "EF:01"] });
        expect(statement.relation).toEqual(["delegate_permission/common.handle_all_urls"]);
    });

    it("lets the environment override the package name", () => {
        const [statement] = assetLinks({ ANDROID_PACKAGE_NAME: "app.example.twa", ANDROID_SHA256_FINGERPRINTS: "AA" });
        expect(statement.target.package_name).toBe("app.example.twa");
    });
});
