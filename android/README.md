# FarmConnect for Android

The Android app is a Trusted Web Activity: a thin Android shell that opens the live site full screen in
Chrome. Every web deploy updates the app, so a new Play release is only needed when the shell changes
(name, icon, colours, version).

Only `twa-manifest.json` is kept here. Bubblewrap rebuilds the Android project from it, and the keystore
never goes into git. The full steps, including what has to happen in Google Play Console, are in
[docs/android-play-store.md](../docs/android-play-store.md).
