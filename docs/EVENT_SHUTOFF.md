# Event shut-off checklist (Xmas + New Year + Hump Day PowerHour)

Everything holiday-related sits behind **one switch per holiday** in `game-web/js/data.js`, in `WS_DATA.EVENTS` (search for `MASTER SWITCH`).
Each event has its own date window (unchanged, listed below); the switch is the manual kill on top of the dates.
**Owned things are never touched by a switch.** Xmas drones, winter clothes, the Santa Hat, the Sleigh Badge, the Xmas Dex entries
and Golden drones stay in the save, bag and Dex and keep working. Saves are never rewritten by an event going off.

Gen 2 is separate (`GEN2_RELEASE` / `isGen2Live()`, 2027-01-02T05:00:00Z) and is not affected by either switch.

Test: `cd tools/shotkit && NODE_PATH=/workspace/bag50/node_modules node smoke_event_switch.js` (on / off / owned for both events).

> The switches live in data.js, which ships inside the APK, so flipping one is a release. The only no-release lever is the
> Xmas Firebase flag `config/xmasEvent.enabled` = "0" (Console), which the Xmas event already honours (see below).
> Both events also end by themselves on their dates, so on the day nothing has to be done unless you want it off early.

---

## Xmas  -  switch: `WS_DATA.EVENTS.xmas.on`

**One-line change on the day:** in `game-web/js/data.js` change `on: true,   // <<< MASTER SWITCH (Xmas) ...` to `on: false,`.

**Current timing (unchanged):** the December window, local calendar of the phone (server-checked clock), Dec 1 00:00 through
Dec 31 23:59:59.999, i.e. it ends at local midnight starting Jan 1. (`XMAS_EVENT.windowStart/windowEnd`, `ignoreWindow: false`.)
Firebase `config/xmasEvent.enabled` "1"/"0" can force it on/off without a release ("0" = off for everyone; the master switch beats a "1").
Xmas Day surprise: Dec 25 only (pilot's local day, needs server time).

**Turned off by the switch (all read `xmasOn()` or the master switch):**
- Snow weather on the map (`rules.weather`), snowmen and their loot (`computeSnowmen`, `renderSnowmen`).
- Buff Santa in the gym rotation (`leaderInSeason` / `xmasOnly`); gyms that would have been Santa get a normal boss.
- Xmas edition drones: wild Peep / Teepug-u / Rahlie as Xmas forms, GiftCard Xmas forms, Buff Santa's Xmas squad (he is gone with him).
  The hidden Xmas Day Spirit drone is also off (Xmas Day).
- Twinkling Xmas lights on shops, merch stores and gyms (`.xmas-twinkle`, `_xmas.webp` pins), the snowy loading screen (`html.ws-xmas`).
- Winter clothing in clothing stores (Snowflake Hoodie, Xmas Tree Tee, Snowflake Beanie): `shopInventory` adds them only while on.
- The Xmas Day surprise (Dec 25 gift box + Christmas Spirit light), and the Firebase "on" flag can no longer turn anything back on.
- Event rules (below) go back to their normal values.

**Rules the event changes** (`WS_DATA.EVENTS.xmas.rules`, read through `xmasRule(name)`; event value while on, normal value when off):

| Rule | Event value | Normal value |
|---|---|---|
| `giftcardSource`: where GoodBang GiftCards drop | `snowman`: only from snowmen (no Bando / Community Field drops) | `regular`: Bando pool + Community Field wins (1%) |
| `giftcardShinyMult`: shiny odds multiplier on GiftCard drones | 2 | 1 |
| `giftcardVariantSpecies`: Xmas forms added to the GiftCard pool | Peep 48, Teepug-u 83, Rahlie 34 | none |
| `giftcardVariantWeight`: pool weight of those | 3 | 1 |
| `giftcardVariantShinyMult`: shiny odds multiplier for them | 4 | 1 |
| `wildVariantRate`: share of wild Peep / Teepug-u / Rahlie that are Xmas forms | 1 (all) | 0 |
| `wildVariantWeightBoost`: spawn weight of those 3 species | 2 | 1 |
| `weather`: map weather | snow | live weather |

Not a switch value, but changes with it: snowmen drop table and respawn (`XMAS_EVENT.snowmen`: 1-2 per ~670 m tile, 6 h respawn,
$H 40-140, 1-2 items, 60% chance of 2-5 Parts, 10% GiftCard); Xmas Day gift = +1 of every item. These only exist while on.

**Stays (never removed):** owned Xmas drones (with Xmas art, shiny flag and Dex entries), owned winter clothes (still wearable), Xmas Santa Hat
and Sleigh Badge (Buff Santa keeps a card in the Gym Bosses list for pilots who beat him), GiftCards and every item already in the bag,
`save.xmasDay` claim flags, `save.snowmen` history.

**Not controlled by the JS switch (read before shipping):**
- Android launch theme (`MainActivity.inXmasWindow()`, the dark Xmas window background while the app starts) follows the phone date Dec 1-31 in Java. It ends by itself on Jan 1; early removal needs an APK change.
- `index.html` picks the Xmas splash before first paint from the date / Firebase flag / same-day cache, before data.js loads. If the master switch is off while still inside December the splash is corrected a moment after load (and cached for the day).

---

## New Year  -  switch: `WS_DATA.EVENTS.newyear.on`

**One-line change on the day:** in `game-web/js/data.js` change `on: true,   // <<< MASTER SWITCH (New Year) ...` to `on: false,`.

**Current timing (unchanged):** Golden Day = Jan 1 of the pilot's local calendar (`GOLDEN_DAY` month 1, day 1), judged with the server-checked clock, hard off
when the phone has no server time. It ends at local midnight starting Jan 2. There is no Firebase flag for it.

**Turned off by the switch:** Golden Day: no wild encounter can roll Golden (1 in 200 on Jan 1; `goldenDayCtx` returns null, so `goldenRoll` is always false).

**Rules changed:** none. Golden is cosmetic only (no stat change, no Dex entry).

**Stays:** owned Golden drones keep `golden`, their gold art, pills and corner badge, and trade/evolve as before.

New Year has nothing else: no New Year clothing, boss, snow or store stock exists in the code. (The Gen 2 unlock on Jan 2 is a separate lock.)

---

## Hump Day PowerHour (weekly)  -  switch: `WS_DATA.EVENTS.powerhour.on`

**One-line change:** in `game-web/js/data.js` change `on: true,   // <<< MASTER SWITCH (Hump Day PowerHour) ...` to `on: false,`. Everything below goes away together; nothing a pilot owns is touched (it only changes wild spawns and the Parts a wild win gives).

**Timing:** every Wednesday 6:00-7:00 PM on the pilot's own local calendar (`WS_DATA.POWER_HOUR`: day 3, startHour 18, endHour 19), judged with the server-checked `trustedNow()` exactly like Golden Day, so moving the phone clock does nothing; with no server time on the phone it is hard off. The countdown banner runs from 5:00 PM (`leadMin` 60).

**Featured species:** one per ISO week, from `WORLD_SEED` + ISO year + week (same on every phone, no server). A common or uncommon that has an evolution; every 4th ISO week (week % 4 = 0) a rare with an evolution. Never: starters, Mythics, region drones (#102, #103), NWC/WeBleed (#101), the three Xmas-variant species (Peep, Teepug-u, Rahlie), Gen 2 before its launch. Code: `powerHourPick` / `powerHourCtx` in game.js (next to `localDayCtx`).

**While live:** about 20% of wild spawns are the featured species (`featuredShare`), wild spawns x1.3 (`spawnMult`, world cells and Bando/Gym/Field/shop spawns), a wild win over the featured species gives 2 Parts instead of 1 (`partsMult`; walking and teardown Parts are untouched), banner "Hump Day PowerHour: <Species>" (an undiscovered species shows ??? like the Dex), amber glow on the featured species' map markers.

**Firebase (no release):** the same public doc as the Xmas flag, `config/xmasEvent`, can carry `powerHourSkip: true` (skip the event) and `powerHourSpecies: <Dex number>` (override the seeded pick; starters, Mythics, region, NWC, Xmas-variant and early Gen 2 are refused). Both are read through `Android.powerHourFlag()`, so the app needs this version of the APK.

Test: `cd tools/shotkit && NODE_PATH=/workspace/bag50/node_modules node smoke_powerhour.js`

---

## Found but left alone on purpose (not event content, or Heads should decide)

These were built in the same "Xmas update" release (1.0.3) but are permanent features, not holiday content, so they are NOT behind a switch:
Stick Time, GoodBang GiftCards themselves, The Mist boss (year-round) and his Carbon Jacket, MetalCraft Jr. / Kiwi / Windchill pilots, Night mode,
Science Wall, the Drone Part on every wild win (`WILD_WIN_PARTS: 1`), Bandos giving only Parts, the Drone Bag Evolved sort, daily friend presents
(one per friend per 24 h; its patch-note line sits under "Christmas Update"), GiftCard open-order cap (10) and the Rare/Epic nudge in
`GIFTCARD.rarityWeights`. Tell me if any of these should also end with Xmas.
Historical patch-note text (`PATCH_NOTES_1_0_3`, `_1_0_3A`) mentions Xmas but is reference-only; the in-game screen reads `PATCH_NOTES` (1.0.4), which has none.
