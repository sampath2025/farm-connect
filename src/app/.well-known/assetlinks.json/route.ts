import { assetLinks } from "@/lib/android";

/**
 * Digital Asset Links: tells Android that the Play Store app may open this site full screen,
 * without a browser bar. The package name and fingerprints live in src/lib/android.ts, and the
 * environment can add to them (ANDROID_PACKAGE_NAME, ANDROID_SHA256_FINGERPRINTS).
 */
export const dynamic = "force-dynamic";

export function GET() {
    return Response.json(assetLinks(), { headers: { "Cache-Control": "public, max-age=3600" } });
}
