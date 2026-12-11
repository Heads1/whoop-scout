<!-- NWC-EVENT (KEEP until the RTDB nwc node is deleted in the Firebase console, then REMOVE) -->
# Firebase Realtime Database — needed for shared raid HP (two or more phones)

The test APK already runs a full solo raid using a local HP bar. Shared HP across phones needs Realtime Database on the existing Spark project `whoop-scout`. This is not enabled today (`google-services.json` has no `firebase_url`, and the app does not depend on `firebase-database` yet).

Do this in the Firebase console (Heads only):

1. Open https://console.firebase.google.com/project/whoop-scout
2. Build → Realtime Database → Create Database. Start in **locked mode**, then publish the rules from `firebase-friends/database.rules.json` in this repo (live path `nwc/raids/...`, test path `nwc/test/raids/...` so the two never mix).
3. Copy the database URL (usually `https://whoop-scout-default-rtdb.firebaseio.com` or a regional `...firebasedatabase.app` URL). Do not guess it.
4. Download a fresh `google-services.json` after the database exists, and replace `android/firebase/google-services.json`.
5. Tell Grok Bot the URL is ready. Then we can add the `firebase-database` Gradle dependency and the Java write/subscribe bridge.

Until that is done, a one-phone test works; two phones will not share the same HP bar.
