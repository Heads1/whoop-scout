# Whoop Scout weekend Xmas update list (target: weekend of Dec 5-6, 2026)
## Christmas event
- Xmas variants: #083 Teepug-u (Santa hat), #034 Rahlie (antlers + red nose), #048 Peep (snowy) - base, evo, shiny (waiting on Heads' art)
- December spawn window, Firebase toggle
- Swap in Heads' cleaned-up drone art (PNG -> webp) when ready
- JakeFPV: add glasses
- New random encounter pilots (art DONE Dec 2, staged in art-src: metalcraft-full/bust.webp = Opt 2, kiwi-full/bust.webp = Opt 1 with shorter hair; 264x352 full, 256x256 bust; copy to game-web/img/pilots and add to pilots.js):
  - MetalCraft Jr.: young teen boy, slightly tanned white skin, black hair, Minecraft sword in one hand and a drone in the other, fighting pose
  - Kiwi: preteen boy, dirty blonde hair, half-shaved head with long hair combed over (skater look), blue eyes, black shirt with a sliced kiwi on it, with his light brown black-mouthed cur dog
- New Big Gym Boss "The Mist": large head, skinny, bald, black suit, purple tie, purple mist coming off him. Same anime boss style as the other Big Gym Bosses (art DONE Dec 2: Option 2 power pose, staged at art-src/the_mist-full.webp 300x400 + the_mist-bust.webp 288x288; copy to game-web/img/bosses and wire up)
- Win reward: every wild encounter win gives 1 Drone Part matching the drone's type, shown at the top of the win screen with the XP and $H, whether or not you buy the drone
- Snowmen on the map (Dec event loot spot, replaces the "present drops" idea): snowmen holding a gift, placed around the map. Tap one and it falls apart and disappears, giving the player a reward (items, parts, sometimes a GoodBang GiftCard). Art: Heads sent final PNG Dec 2, saved at art-src/snowman_gift.png (transparent, top hat, red scarf, red gift with green bow).
- GoodBang GiftCard ships with the Xmas update; can drop from snowmen.
- Xmas weather: Heads thought there was already an Xmas weather effect. There isn't one; the game only has its normal "snow" weather (live weather or the Settings demo weather). On the test branch the event switch now plays that existing snow weather as the event weather (no new system).

### BUILT Dec 2 on `test/stick-time` (no APK)
All of these sit behind data.js config. Smokes 56 (extended), 57 and 58 added. Smokes 9, 27, 31, 36, 47 and 50-58 all pass. Smokes 3 and 15 already failed before these changes.
- GiftCard HP split: `GIFTCARD.fullHpChance: 0.5`. Each order rolls when it is placed. The reveal reads "📦✨ Arrived in perfect shape! Full HP" (the drone is at max HP) or "📦💥 Took a beating in shipping. Repair before flying" (crashed, hp 0). Shot: dex/giftcard_arrived_fullhp.png
- The Mist: 12th Big Gym Boss, id `themist`. Title "Phantom of the Static", badge "Phantom Fog Badge", intro line "You can't dodge what you can't see. The fog rolls in... and so do I." He has 3 loser lines.
  - Fixed squad: Static #011 (rare, signal ghost), Failshee #012 (epic, banshee), Octoisdy #098 (epic ace, fights evolved as Octoisdoom, squid specter). All three are Analog.
  - Reward cosmetic: "Mist Carbon Jacket". It's the Carbon Freestyle Jacket recolored smoke-black with purple trim, made with tools/art/make_mist_jacket.py.
  - He also gets a purple arena theme. He joins the normal 2 h gym rotation, so every gym's rotation shifts a bit because there are now 12 bosses.
  - Shot: dex/mist_gym.png
- Encounter pilots, regular roster pilots in PILOT_SIGNATURES:
  - MetalCraft Jr. (p078). Minecraft/sword lines. Community Field team: Standtis, Carbrex, Wolveryn.
  - Kiwi (p079). Skater lines with his dog, which we named "Maverick". Community Field team: Bellpup, Teepug-u, Foxel.
  - Each has his own lines when he loses a wild fight ("Want it?" offer) and when he loses a Community Field duel.
  - Shots: dex/pilot_metalcraft.png, dex/pilot_kiwi.png
- JakeFPV glasses: thin dark frames on the full and bust art. The edit only replaced the eye area, so the rest of each image is identical. Originals are kept in art-src/jake-originals/. Shot: dex/jake_glasses.png (before/after)
- Wild-win Drone Part: `WILD_WIN_PARTS: 1`. Every wild win gives +1 Part of the beaten species (the existing per-species Parts). The chip shows at the top of the win screen next to XP and $H, whether you buy the drone or not. Shot: dex/win_drone_part.png
- Snowmen: `XMAS_EVENT.enabled` (ON on the test branch; `?xmas=0` turns it off for testing).
  - Spawning: 2-4 per ~670 m map tile, about 24 within roughly 1 km of you. Everyone sees the same snowmen at the same time.
  - Respawn: a new set every 6 h per tile. Collected ones are saved and stay gone until then.
  - Tap within 60 m: he shakes and crumbles into snow chunks, then disappears. Rewards ($H, items, Drone Parts, and a GiftCard if rolled) show as the normal left-side item bubbles, like Prop-Stop pickups — no popup. Out of range shows "Too far — walk closer".
  - Reward: $H 40-140 every time, plus 1-2 items (LiPo/E6000 common, Iron/VTX/Props, Beacon/Stick Time rare). About 60% of snowmen add 2-5 Drone Parts of a random species, and 6% add a GoodBang GiftCard.
  - Balance tweak (Dec 2, after first Xmas test APK): snowmen are half size (31×35, was 62×70) and now scale with map zoom like other map spots; spawn rate halved to 1-2 per tile (~14 nearby, was 2-4 / ~24). GiftCard rates nudged up: snowmen 6%→8%, Bando weight 1.2→1.5, Community Field 0.75%→1%.

  - `GIFTCARD_SOURCE` stays 'regular' on the test branch. For the real event set it to 'snowman' (snowmen still give cards).
  - Shots: dex/snowman_map.png, dex/snowman_crumble.png, dex/snowman_bubbles.png
- Xmas weather: `XMAS_EVENT.weather: 'snow'`. While the event is on, the existing snow weather plays: snow particles, snowy map tint, snow spawn boosts such as Yawti. A demo weather picked in Settings still overrides it. Shot: dex/xmas_weather.png
## Fixes (Heads' picks, Dec 1)
1. Old trades replay after 80 trades (keep full applied list + delete collected results; rules update)
2. Forced friendship + gift without OK + broken gift drone crashes bag
5. Trade completes even if your drone is gone
8. Bandos give only Drone Parts, never whole drones (replaces the duplicate-id fix)
9. Update alert can be silenced by release-note wording
10. Minimum-version / forced update
11. Trade landing mid-fight
12. Cloud merge overwriting progress from another phone
13. HP sort doesn't persist
14. Pending drone can still be evolved/healed/fought
16. Robot Lady extra rolls for movers, closing dialog claims reward, any-distance toggle visible
17. Phone-trusted timers/speed (beacon, Bando restock, walk speed)
18. Update-check gaps (rate limit, no download check, Later not remembered)
20. Small rules gaps (never-expiring trades, request spam, handle squatting)
## Skipped by Heads
3, 4, 6, 7, 15, 19
## Release notes
- Next versionCode 73+ (69 used by Stick Time test APK, 70–72 used by Xmas test APKs). Rules deploy same day as release.

## Ideas (added Dec 2)
- GoodBang GiftCard (rare item, in item bag): activating it "orders a drone from China" that arrives in 24 hours, with a slightly higher chance of a rarer drone.
  - GoodBang GiftCard BUILT (Dec 2) on `test/stick-time` (no APK yet): rare item, always orders 1 drone that arrives 24 h later (uncommon 55 / rare 33 / epic 12 weighting, normal shiny odds 1/4096). Pending orders show in the Item Bag; delivery reveal on next launch/resume; bag-full waits. Smoke56 added.
  - DROP RULE: config flag `GIFTCARD_SOURCE` in data.js. 'regular' (test branch) = Bando pool + Community Field wins. For the Xmas event set it to 'snowman': NO regular drops, cards come ONLY from snowmen (snowmen not built yet; they should award { giftcard: 1 } via awardItems).
- Stick Time (rare item, gamepad controller icon): 30-minute 2x XP boost, with a blue-highlighted countdown under the Beacon timer on the overworld screen.
  - BUILT (Dec 2) on git branch `test/stick-time` in /workspace/fpv-gps-game-stick-time (live tree untouched, no APK built). Smoke55 added. Drops: Bando pool w1.5, Community Field 1%. Stacks +30 min. Merge into the weekend release when approved.
  - TEST APK published Dec 2 as a GitHub pre-release (not latest): tag v1.0.3-test-stick-b69, versionCode 69, versionName 1.0.3-test-stick. Live latest remains v1.0.2a-b68. Next real/live release must use versionCode 70+.
  - Second TEST APK published Dec 2 as a GitHub pre-release (not latest): tag v1.0.3-test-xmas-b70, versionCode 70, versionName 1.0.3-test-xmas, commit 2e0ff18 (includes Maverick rename). Leaves the b69 pre-release up. Live latest remains v1.0.2a-b68. Next real/live release must use versionCode 71+.
  - Third TEST APK published Dec 2 as a GitHub pre-release (not latest): tag v1.0.3-test-xmas2-b71, versionCode 71, versionName 1.0.3-test-xmas2, commit 32df199 (smaller/fewer snowmen, more GiftCards, zoom scaling). Leaves the b69 and b70 pre-releases up. Live latest remains v1.0.2a-b68. Next real/live release must use versionCode 72+.
  - Fourth TEST APK published Dec 2 as a GitHub pre-release (not latest): tag v1.0.3-test-xmas3-b72, versionCode 72, versionName 1.0.3-test, commit 59380a8 (snowman rewards are left-side item bubbles, no popup). Leaves the b69, b70, and b71 pre-releases up. Live latest remains v1.0.2a-b68. Next real/live release must use versionCode 73+.

## Save-loss fix (added Dec 3, 2026, Heads approved)
- Player GR8 SCOTT!!! (tahoebrandon) lost about 1 day of progress: an older or blank phone save overwrote the newer cloud save.
- Never create a new pilot on a cloud timeout or auth fail; keep retrying or use the last good local save.
- Never upload a save with less progress (level/XP/drones/journal) over the cloud copy just because its timestamp is newer, in JS and in native AuthCloud.java.
- Don't mark sync ready until a real cloud load finishes.
- Keep 3 rotating last-good local backups; a corrupt save shows an error instead of a new save; surface storage-full errors.
- Folds into fix #12.

## XP save fix (added Dec 3)
- gainXp() never saves by itself. Robot Lady saves the items, then adds the 5,000 XP afterward, so if the phone dies before the next save the XP is lost (happened to GR8 SCOTT!!!).
- Fix: save after XP is granted, and check every gainXp caller for the same gap.

## Art picks (Dec 5)
- Xmas loading screen: Option 2 (snowy village at night), art-src/xmas/loading_xmas_opt2_720x1560.jpg. Show during XMAS_EVENT.
- Santa Hat art being redone (v1 too rough).
- Winter clothing: Heads cut the red/green zip hoodie and red/green plaid flannel (moved to art-src/xmas/rejected). Keep: snowflake hoodie, Xmas tree tee, snowflake beanie.
- Santa Hat: Option 1 picked (classic flop right). Final files hat_santa.webp / hat_santa_front34.webp (copied from opt1).

## Weekend update build status (Dec 5, branch test/stick-time, no APK, rules NOT deployed)
### Fixes
- [x] #1 Old trades replay after 80: full applied-trade list kept and collected results deleted (rules updated).
- [x] #2 No forced friendships, gifts need the receiver's OK, broken gift drones are repaired or refused.
- [x] #5 A trade is cancelled if your drone is gone.
- [x] #8 Bandos give Drone Parts only, never whole drones.
- [x] #9 Release-note wording can't silence the update alert.
- [x] #10 Forced update: a `minVersionCode: N` line in the latest GitHub release notes blocks older builds (no Later).
- [x] #11 A trade that lands mid-fight waits until the fight ends.
- [x] #12 Nothing more needed: covered by the shipped save guard (more progress always wins) plus the D fix.
- [x] #13 The HP sort is remembered.
- [x] #14 A pending (traded/gifted) drone can't be evolved, healed or fought.
- [x] #16 Robot Lady: no extra rolls, closing the dialog doesn't claim, the any-distance toggle is hidden on player builds.
- [x] #17 Timers use server time and never run backwards; walking XP uses the steady clock.
- [x] #18 Update check: Later snoozes 24 h, failed checks retry in 30 min, downloaded APK checked before install.
- [x] #20 Rules: trades expire, request/handle spam limits.
- [x] XP save: gainXp now saves right away.
### Extras
- [x] A Daily friend presents: 🎁 button per friend, 24 h cooldown, small $H + item reward.
- [x] B Achievement "It's a major award!" for the first Robot Lady reward (counts past rewards).
- [x] C Night mode toggle in Settings (dark screens, popups and HUD; art and map untouched; saved on the phone; off by default). Shots: dex/nightmode_<screen>_{off,on}.png. Emoji get colour-shifted in night mode.
- [x] D Big Gym Boss save loss: a native copy of the save sits next to WebView storage and boss wins upload immediately.
- [x] E Clothing stores no longer flip to Infinity Loops Merch; stock changes only at local midnight (extra Merch on 1 in 12 Merch-less tiles a day; overall ~1 in 3 stores, was ~1 in 4).
- [x] F One friend request per pair; asking someone who already asked you makes you friends.
- [x] G GiftCard: max 10 open orders (card kept), collapsed orders dropdown with count, Rare/Epic 50/36/14 (was 55/33/12), Xmas shiny 2x, Xmas variants #048/#083/#034 weight 3 and 4x shiny (flagged for later art).
- [x] H Buff Santa (Option 2 art: sleeveless tunic, radio, neck goggles) is the 13th Big Gym Boss. Buffed icy/Xmas squad (Yawti, Xmas Peep, Xmas Rahlie ace), Sleigh Badge, Xmas Santa Hat reward (never sold), red/green/snow arena, Santa-voice lines. Santa Hat has all 5 player-layer angles.
- [x] I Winter clothing (Snowflake Hoodie, Xmas Tree Tee, Snowflake Beanie) in clothing-store stock during the event.
- [x] J Achievement "Science Waller" for 5,000 teardowns (counting starts with this update).
- [x] K "Evolved" sort.
- [x] L Science Wall item: tear a picked drone down into 10 Parts (rare drop).
- [x] M Shops, merch and Big Gyms use <kind>_xmas.webp pins during the event (normal pin if missing) plus a light twinkle.
- [x] Xmas loading screen (option 2) shows while XMAS_EVENT is on.
### Art still needed (TODO, game falls back safely)
- [x] img/items/science_wall.webp (final art copied)
- img/player/top_m_ and top_f_ hoodie_snowflake.webp / tee_xmastree.webp, img/player/hat_beanie_snowflake.webp (+ front34/side/back34/back) — worn as fixed-colour base hoodie/tee/beanie until then
- [x] img/player/hat_santa_hat.webp (front) + front34/side/back34/back (final art copied)
- [x] img/locations/shop_xmas.webp, merch_xmas.webp, gym_xmas.webp (final art copied)
- [x] Xmas-variant drone art wired: img/{mon,evo}/{048,083,034}-xm.webp and -xs.webp (same art for both sexes; no -f/-fs). Wild spawns during XMAS_EVENT, Dex 🎄 badge, stays Xmas after the event.
- [x] img/bosses/santa-bust.webp (288×288) and santa-full.webp (300×400) — Buff Santa Option 2, live in the gym roster.
### Smokes added: 59 (D/E/B/J/L/G/I/M/#17), 60 (C/A/F/K/H/#16/XP), 61 (Xmas variants + window/Firebase + Santa pending)
### December window + Firebase toggle
- XMAS_EVENT.windowStart/windowEnd: 1–31 Dec (local date). Test branch has ignoreWindow: true (event on year-round). Live: set ignoreWindow to false.
- Firebase: public doc `config/xmasEvent` with boolean `enabled`. Android.xmasEventFlag() returns "1"/"0"/"" (unset). Forces the event on or off; when unset, the window (or ignoreWindow) applies. Rules: public read, no client writes (console only). Not deployed.
- `?xmas=0` / `?xmas=1` still override everything (tests).
