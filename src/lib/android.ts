/**
 * The FarmConnect Android app (a Trusted Web Activity). Its package name can't change after the first
 * upload to Google Play, so it matches android/twa-manifest.json.
 */
export const ANDROID_PACKAGE_NAME = "io.github.sampath2025.farmconnect";

/**
 * SHA-256 fingerprints of the keys that sign the Play Store app, as Play Console shows them under
 * Test and release > App integrity > App signing. They are public, like the asset links file itself.
 * Add Google's app signing key here once the app exists in Play Console, so the app opens without a
 * browser bar. ANDROID_SHA256_FINGERPRINTS can add more without a code change.
 */
export const ANDROID_SHA256_FINGERPRINTS: readonly string[] = [
    "43:2F:A2:59:CE:01:7A:1E:B1:4E:3A:7B:21:A4:14:4C:F5:E4:06:57:EC:D4:6F:6D:56:16:9E:18:CD:BD:20:AE",
];

/** The Digital Asset Links statements served at /.well-known/assetlinks.json. */
export function assetLinks(env: Record<string, string | undefined> = process.env) {
    const packageName = env.ANDROID_PACKAGE_NAME?.trim() || ANDROID_PACKAGE_NAME;
    const fromEnv = (env.ANDROID_SHA256_FINGERPRINTS ?? "").split(",");
    const fingerprints = [...new Set([...ANDROID_SHA256_FINGERPRINTS, ...fromEnv].map((f) => f.trim().toUpperCase()).filter(Boolean))];
    if (fingerprints.length === 0) return [];
    return [
        {
            relation: ["delegate_permission/common.handle_all_urls"],
            target: { namespace: "android_app", package_name: packageName, sha256_cert_fingerprints: fingerprints },
        },
    ];
}
