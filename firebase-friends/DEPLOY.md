# Friends + Trading — what you need to do

Trading now runs on the free Firebase Spark plan. You do **not** need to upgrade to Blaze, and you do **not** need to deploy any Cloud Functions, for Friends or Trading to work.

These steps only update the database rules (who can read and write friends, trades, and gifts). Nothing is published to the Play Store, and no APK is built here.

## Deploy the rules

On a computer that has the Firebase CLI installed and signed in (`firebase login`), open a terminal, go to this folder, and run:

```
cd /path/to/fpv-gps-game/firebase-friends
```

(Use the real path to this `firebase-friends` folder.)

```
firebase use whoop-scout
```

If it says the project is not in the list, run `firebase use --add` and pick **whoop-scout**.

Then this one command:

```
firebase deploy --only firestore:rules,firestore:indexes
```

Wait until it says the deploy succeeded. That is all that is required right now.

If the command asks you to log in or to enable an API, say yes, follow the prompt, and run the same deploy command again.

## After that (later, not now)

A **new test APK** is still needed before Friends, Trading, and Gifting work on a phone. Older builds will open Friends but will show trading as unavailable, and will not crash. We can build that test APK when you are ready. Do not publish to the Play Store until you say so.

## Push notifications (needed for alerts while the app is completely closed)

Local timers (raid-run reset, daily reset, GoodBang 24-hour orders) use Android alarms and do **not** need a Cloud Function.

Friend requests, trades, gifts/presents, and friend-battle results can notify while the app is only in the background, using the on-phone Firestore watch. Delivery after the app process is gone needs Firebase Cloud Messaging plus the Cloud Functions in `firebase-friends/functions`. That requires:

1. Firebase Console → the **whoop-scout** project → upgrade to the **Blaze** plan (Cloud Functions are not available on Spark).
2. Confirm Cloud Messaging is enabled for the Android app `com.heads.whoopscout` (Project settings → Cloud Messaging). The existing `google-services.json` is enough; no new app registration is required if that file already matches this package.
3. Deploy rules and functions from this folder:

```
firebase deploy --only firestore:rules,functions
```

Until that deploy, category toggles, local timer notifications, and background social alerts still work. Closed-app social pushes start only after the functions are live and the phone has saved its FCM token in `pushTokens/{uid}`.

## Optional, later — not required

Cloud Functions and a Blaze (pay-as-you-go) upgrade are **not** needed for Friends or Trading. Trading is completed on the phone with one database write, under the rules you just deployed.

If we ever switch `D.TRADING.serverless` to `false` and use a `completeTrade` server function, that would need Blaze and a functions deploy. Leave that for later.

## What this deploy adds

- `board/{uid}` — Pilot Board cards (t766u): one card per pilot (name, level, friend code, look, server `pinnedAt`). Any signed-in pilot can read; you can only write your own card, `pinnedAt` must be server time, and the friend code must be your own. Cards older than 7 days are simply not listed by the app, so there is no cleanup job and no new index.

- Friends collections: `profiles`, `handles`, `friendCodes`, `requests`, `friends`, `blocks`
- `trades/{tradeId}` — open offers and gifts between accepted friends (expire after 7 days)
- `tradeResults/{uid}/items/{tradeId}` — each pilot’s own result (create-only; a gift records give for the sender and receive for the friend)
