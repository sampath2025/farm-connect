import { describe, expect, it } from "vitest";
import { ANDROID_PACKAGE_NAME, ANDROID_SHA256_FINGERPRINTS, assetLinks } from "./android";

describe("Digital Asset Links", () => {
    it("links the Play Store package to the Play signing key fingerprint", () => {
        const [statement] = assetLinks({});
        expect(statement.target).toEqual({
            namespace: "android_app",
            package_name: ANDROID_PACKAGE_NAME,
            sha256_cert_fingerprints: [...ANDROID_SHA256_FINGERPRINTS],
        });
        expect(statement.relation).toEqual(["delegate_permission/common.handle_all_urls"]);
    });

    it("links the Play Store package to the fingerprints, cleaned up and without repeats", () => {
        const [statement] = assetLinks({ ANDROID_SHA256_FINGERPRINTS: ` ${ANDROID_SHA256_FINGERPRINTS[0].toLowerCase()}, ab:cd , AB:CD,ef:01 ` });
        expect(statement.target).toEqual({
            namespace: "android_app",
            package_name: ANDROID_PACKAGE_NAME,
            sha256_cert_fingerprints: [...ANDROID_SHA256_FINGERPRINTS, "AB:CD", "EF:01"],
        });
        expect(statement.relation).toEqual(["delegate_permission/common.handle_all_urls"]);
    });

    it("lets the environment override the package name", () => {
        const [statement] = assetLinks({ ANDROID_PACKAGE_NAME: "app.example.twa", ANDROID_SHA256_FINGERPRINTS: "AA" });
        expect(statement.target.package_name).toBe("app.example.twa");
    });
});
