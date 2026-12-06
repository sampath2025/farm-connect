# Publishing FarmConnect on Google Play

FarmConnect ships to Android as a **Trusted Web Activity (TWA)**, built with Google's
[Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap). The Play Store app is a small Android
shell that opens https://farm-connect-alpha.vercel.app full screen in Chrome, with no browser bar.

## Why a TWA and not Capacitor

| | TWA (Bubblewrap) | Capacitor |
|---|---|---|
| Works with server-rendered Next.js, server actions and auth | Yes, it runs the live site | Only by loading the remote URL in a WebView, which Play reviews as a thin wrapper, or by a static export, which this app can't do |
| Web deploys reach the app | Instantly | Only with a new store release (bundled) |
| Engine | The phone's Chrome: same cookies, autofill, speed | Android System WebView |
| Native plugins (camera, push, background GPS) | Through web APIs only | Yes |

Everything FarmConnect does today runs in the browser, so a TWA gives a real Play Store app with no
second codebase. If a native-only feature is needed later (background location for delivery partners,
say), Capacitor can replace the shell without changing the web app.

## What's in the repo

- `src/app/manifest.ts`: the web app manifest at `/manifest.webmanifest` (name, colours, icons).
- `public/icons/`: the launcher icon, a maskable icon for Android's adaptive icons and the Apple touch icon.
- `src/app/.well-known/assetlinks.json/route.ts`: Digital Asset Links at `/.well-known/assetlinks.json`,
  built from the package name and fingerprints in `src/lib/android.ts`. It returns `[]` until a fingerprint is added.
- `src/app/privacy` and `src/app/delete-account`: the privacy policy and account deletion pages Play asks for.
  Signed-in users delete their account from **Your account** (`/account`).
- `android/store/`: the store listing text, icon, feature graphic, phone screenshots, and the answers for
  the content rating and Data safety forms. Start with [android/store/README.md](../android/store/README.md).
- `android/twa-manifest.json`: the Bubblewrap config. The package name is
  `io.github.sampath2025.farmconnect`. It can't be changed after the first upload to Play.

## Build the signed release (on your own computer)

You need Node.js. Bubblewrap downloads its own JDK and Android build tools the first time and
asks you to accept the Android SDK licence.

```bash
npm i -g @bubblewrap/cli
cd android
bubblewrap update --skipVersionUpgrade   # generates the Android project from twa-manifest.json
bubblewrap build                          # first run: creates the upload key, asks for its passwords
```

`bubblewrap build` produces:

- `app-release-bundle.aab`: upload this to Play Console.
- `app-release-signed.apk`: install it on a phone to try it (`adb install app-release-signed.apk`).

**The upload keystore (`android/farmconnect-upload.keystore`) and its passwords are yours to keep.**
They are ignored by git. Back them up somewhere safe: without them you can't publish updates, though
with Play App Signing Google can reset the upload key if it's lost.

For each new release, bump the version and rebuild:

```bash
cd android && bubblewrap update && bubblewrap build
```

## Link the app to the site (removes the browser bar)

1. In Play Console, open the app, go to **Test and release > App integrity > App signing**, and copy the
   **SHA-256 certificate fingerprint** of the *app signing key* (Google's key, not your upload key).
2. Add it to `ANDROID_SHA256_FINGERPRINTS` in `src/lib/android.ts` and deploy. (Or set the
   `ANDROID_SHA256_FINGERPRINTS` environment variable in Vercel, comma-separated, and redeploy.)
   Add your upload key's fingerprint too if you want the sideloaded APK to open without a browser bar;
   `bubblewrap fingerprint list` shows it.
3. Check https://farm-connect-alpha.vercel.app/.well-known/assetlinks.json shows it.

Until this is done the app still works, but shows a small URL bar at the top.

## What only you can do in Google Play Console

1. **Create a developer account** at play.google.com/console: a one-time US$25 fee and identity checks.
2. **Closed testing first.** New personal accounts must run a closed test with at least 12 testers who
   stay opted in for 14 days in a row before Play allows a production release.
3. **Store listing, privacy policy and app content forms:** everything to paste and upload is in
   [android/store/README.md](../android/store/README.md).
