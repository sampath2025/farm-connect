# Indur Fresh Farms for Android

The Android app is a Trusted Web Activity: a thin Android shell that opens the live site full screen in
Chrome. Every web deploy updates the app, so a new Play release is only needed when the shell changes
(name, icon, colours, version).

Only `twa-manifest.json` and the Play Store kit in [`store/`](store/README.md) are kept here. Bubblewrap rebuilds the Android project from `twa-manifest.json`, and the keystore
never goes into git. To get the Play app file without installing anything, run the **Android app** workflow in the
repository's Actions tab. The full steps, including what has to happen in Google Play Console, are in
[docs/android-play-store.md](../docs/android-play-store.md).
