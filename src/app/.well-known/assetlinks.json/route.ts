/**
 * Digital Asset Links: tells Android that the Play Store app may open this site full screen,
 * without a browser bar. The package name and signing-key fingerprints come from the environment
 * so they can be set once the app exists in Google Play Console, with no code change.
 *
 *   ANDROID_PACKAGE_NAME          e.g. app.vercel.farm_connect_alpha.twa
 *   ANDROID_SHA256_FINGERPRINTS   comma-separated, as shown in Play Console > App integrity
 */
export const dynamic = "force-dynamic";

export function GET() {
    const packageName = process.env.ANDROID_PACKAGE_NAME?.trim();
    const fingerprints = (process.env.ANDROID_SHA256_FINGERPRINTS ?? "")
        .split(",")
        .map((fingerprint) => fingerprint.trim().toUpperCase())
        .filter(Boolean);

    const statements =
        packageName && fingerprints.length > 0
            ? [
                  {
                      relation: ["delegate_permission/common.handle_all_urls"],
                      target: { namespace: "android_app", package_name: packageName, sha256_cert_fingerprints: fingerprints },
                  },
              ]
            : [];

    return Response.json(statements, { headers: { "Cache-Control": "public, max-age=3600" } });
}
