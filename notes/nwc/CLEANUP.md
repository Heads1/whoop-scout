<!-- NWC-EVENT (KEEP: this is the removal manifest itself) -->
# Northeast Whoop Champs (NWC / "NEWC") 2027: removal manifest

Live window: **Fri Mar 5 00:00 to Mon Mar 8 00:00 America/New_York** (Mar 5, 6 and 7). After that the event code must go,
but anything a pilot **earned** has to keep working. Check coverage any time with `tools/nwc_cleanup_check.sh`.

**How the markers work.** Every NWC-only code block carries a `NWC-EVENT` marker in the file's own comment style
(`// NWC-EVENT`, `/* NWC-EVENT */`, `# NWC-EVENT`, `<!-- NWC-EVENT -->`), so `rg NWC-EVENT` lists them all.
Files that can't hold comments (JSON, images, audio) are covered only here.

| Status | Meaning |
|---|---|
| **REMOVE** | Delete the whole file, block, function or key. |
| **REMOVE-CLAUSE** | Shared code that has an NWC branch. Delete just the NWC clause or line, leave the rest. |
| **KEEP** | Leave it. The reason is in the Why column. |
| **KEEP-SLIM** | Keep a small piece. Typical case: `nwc.js` readers that draw earned WeBleed/Red drones; move them into `game.js` first. |

Runtime gating that already keeps live dormant: `NWC.on()` is false on live outside the window or without a trusted clock;
the test controls (`NWC.settingsHtml`, `allowed()`) are off when `WS_CHANNEL === 'live'`. See the Test events section.

## Suggested order after Mar 8
1. Ship nothing else with it: do this as its own build.
2. Move the KEEP-SLIM readers (`speciesName`, `monSrc`, `isWebleedNum`, `cornerBadges`, `pills`) from `nwc.js` into `game.js`, drop their `nwcOn()` gates, and keep `LIVE_END` as a plain constant for `player.js` Randomize.
3. Delete everything marked REMOVE; remove each REMOVE-CLAUSE; remove the `<script src="js/nwc.js">` tag.
4. Delete the `nwc` node in Firebase Realtime Database (and its rules), once one exists.
5. Run `tools/nwc_cleanup_check.sh` (it should list only KEEP items), then the smokes in "Tests".

## 1. JavaScript

| # | Item | Where | Status | Why / notes |
|---|---|---|---|---|
| J1 | Whole event engine: gating, venue, windows, spawns, shop, test controls, sounds, KO scene, drop reveal, raid net layer, rounds, 90 s lobby, 2:00 fight, HP scaling, 3-drone teams, real drone HP apply, bots, arena UI, win/loss screens, totals, cleared screen, tee picker, `window.NWC` export, `window.__ws.nwc*` hooks | `game-web/js/nwc.js` (whole file, ~2,400 lines) | REMOVE | After J2 is moved out. Header marker at line 5. |
| J2 | `speciesName`, `monSrc`, `isWebleedNum`, `cornerBadges`, `pills` | `game-web/js/nwc.js` (marker "KEEP-SLIM: speciesName…") | KEEP-SLIM | Earned WeBleed/Red drones still need their art, name, and Red/Shiny corner logo and pill. |
| J3 | `NWC_ONLY_SPECIES`, `isNwcOnlySpecies`, `regularSpecies`, `swapNwcOnly` and the 6 `swapNwcOnly()` call sites (snowman, wild pool, gift card, Bando, NPC duel, gym squad) and the wild post-roll swap | `game-web/js/game.js` (markers at ~175, 3386, 3670, 3848, 4393, 6632, 6752, 6769) | KEEP | Keeps Bleedwing #101 out of regular spawns, gyms, duels and rewards. Rename to `EVENT_ONLY_SPECIES` if wanted. |
| J3b | `bandoAmbushFoe` (Bando Ambush hostile drone pool uses `isNwcOnlySpecies`) | `game-web/js/game.js` (marker `NWC-EVENT (KEEP: isNwcOnlySpecies filter ...`) | KEEP | Same guard as J3: keeps Bleedwing #101 out of the ambush drone. |
| J4 | `isNwcOnlySpecies` clauses in the region swap | `game.js` (~199, ~204) | KEEP | Same helper. |
| J5 | Dex filter `dexEntries` hides #101 until owned or seen | `game.js` (~239) | KEEP | With `NWC` gone it shows only for pilots who earned it. |
| J6 | Art hook `NWC.monSrc` in the sprite lookup | `game.js` (~219) | KEEP-SLIM | Replace with the moved `monSrc`. |
| J7 | `speciesLabel` WeBleed names | `game.js` (~232) | KEEP-SLIM | Uses `NWC.speciesName`. |
| J8 | `redPill`, `variantPills` | `game.js` (~427-428) | KEEP-SLIM | Red pill on earned Red drones. |
| J9 | `o.nwcVariant` / `o.red` copy in `makeMonDrone` | `game.js` (~446) | KEEP | Saved drone flags. |
| J10 | `NWC_ACC_ALIASES` accessory-id migration | `game.js` (~997) | KEEP | Save-compat reader for old saves. |
| J11 | `NWC.injectSpots` (3 calls) | `game.js` (~2910, 2935, 3013) | REMOVE-CLAUSE | Event gym and shop pins. |
| J12 | `nwcgym` / `nwcshop` in `PIN_SIZE`, `SPOT_PRIO`, `spotCooling`, cooldown sweep, marker template, `nwcGym` horizon-cull exemption | `game.js` (~3060, 3245, 3261, 3291, 4545, 4643) | REMOVE-CLAUSE | |
| J13 | `NWC.decorateSpawns` call; the `sp.nwcInject` skips in the post-roll swap | `game.js` (~4393-4426) | REMOVE-CLAUSE | The swap itself is KEEP (J3). |
| J14 | `NWC.isEventGym` / `isEventShop` tap handlers | `game.js` (~4745) | REMOVE-CLAUSE | |
| J15 | `NWC.shinyOdds` event-zone multiplier | `game.js` (~5199) | REMOVE-CLAUSE | Becomes `return base;`. |
| J16 | `nwcVariant` / `red` on wild enemies and on the caught drone | `game.js` (~5211, 5229, 6437) | REMOVE-CLAUSE | Event spawns only. Earned drones keep the saved flags (J9). |
| J17 | `item.nwc` skip in `storeCarried` | `game.js` (~7165) | KEEP | Keeps event clothes out of every regular store. |
| J18 | `NWC.shopInventory` and 2 `NWC.wireShop` calls | `game.js` (~7175, 7266, 7292) | REMOVE-CLAUSE | The pop-up shop. |
| J19 | `NWC.cornerBadges` in the drone detail and drone tile | `game.js` (~7865, 8307) | KEEP-SLIM | Uses the moved `cornerBadges`. |
| J20 | Pilot-screen NWC badge (`save.badges.nwc2027`) | `game.js` (~10376) | KEEP | Earned badge. |
| J21 | Customizer tiles for WeBleed Socks / Sweatband, hat vs sweatband exclusivity | `game.js` (~10636, 10644, 10684, 10693) | KEEP | Shown only when owned. |
| J22 | `NWC.settingsHtml()` in the Test events card, `NWC.wireSettings(el)` | `game.js` (~11013 template, ~11098) | REMOVE-CLAUSE | |
| J23 | `NWC.attach({...})` incl. the `openRepairHub` / `isDronePendingTrade` hooks added for the raid | `game.js` (~11546) | REMOVE-CLAUSE | Keep `openRepairHub` and `isDronePendingTrade` themselves; they are normal game functions. |
| J23b | `openItemBag` passed to `NWC.attach` for the raid-lobby Item bag button (pt699u) | `game.js` (`NWC.attach` call, marker on the line) | REMOVE-CLAUSE | Remove the one property; `openItemBag` itself is the normal Item Bag and stays. |
| J24 | Event clothing layers, lists and fit tables: `EYEWEAR nwc_shades`, `TOGGLE_ACCESSORIES foamFinger/nwcSocks/nwcSweatband`, `TOPS nwc_*`, `SHOES crocs`, `HATS nwc_*`, `SWEATBAND_FIT`, layer push code, avatar normalize, preload list | `game-web/js/player.js` (16 markers) | KEEP | Earned clothes must keep drawing. |
| J25 | Layer alias map (byte-identical copies deduped) | `player.js` top | KEEP | Needed while the clothes stay. |
| J26 | `nwcRandomizeAllowed` / `NWC_START_MS` | `player.js` (~1077) | KEEP | Already allows owned event clothes in Randomize after `LIVE_END`; the `Date.parse` fallback works without `nwc.js`. |
| J27 | Pin art branches for `nwcgym` / `nwcshop`, `PIN_KINDS`, shadow width | `game-web/js/sprites.js` (~1362, 1401, 1419) | REMOVE-CLAUSE | |
| J28 | `<script src="js/nwc.js">` | `game-web/index.html` (~230) | REMOVE | After J2 moved. |
| J29 | pt699u victory finale (`finalBlow`, `runFinale`, `finaleHtml`, `finaleBeat`, `preloadFinaleArt`, `FIN_ART`), MVP + squad recap in `showTotals`, lobby Item bag (`openLobbyBag`, `lobbyHealed`, `closeAboveRaid`, `BAG_CUTOFF_MS`, `layer._refresh` hook, `setLobbyTeam(ids, quiet)`) | `game-web/js/nwc.js` (markers "pt699u") | REMOVE | Part of J1; goes with the whole file. |

## 2. CSS

| # | Item | Where | Status | Why / notes |
|---|---|---|---|---|
| C1 | Main event block: gym marker, reveal, raid, timing, KO, confetti, totals, respawn, shop banner, tee picker, cooldown pill (`.nwc-*`, `#nwc-reveal`, `.spot-marker.kind-nwcgym`, `@keyframes nwc-*`) | `game-web/css/game.css` between `NWC-EVENT BEGIN` (~2435) and `NWC-EVENT END` (~2680) | REMOVE | Except C2 and C3 inside it. |
| C2 | `.red-corner-logo`, `.shiny-corner-logo.with-red`, `.red-pill`, `.nwc-pill` | same block, KEEP marker (~2439) | KEEP | Earned Red drones. Uses `img/nwc/badge-blood.webp`. |
| C3 | `.nwc-badge` | same block, KEEP marker (~2562) | KEEP | Pilot-screen badge. |
| C4 | Arena, lobby, 3-drone team, picker, out-screen, fight rules | `game.css` between the second `NWC-EVENT BEGIN` (~2762) and the final `NWC-EVENT END` (end of file) | REMOVE | Includes some orphaned older rules (`.nwc-me*`, `.nwc-mini.down`). |
| C5 | pt699u finale (final blow, beats, rays, spotlights, K.O. stamp, DEFEATED banner, trophy, MVP/squad recap), lobby `.nwc-team-btns` / `.nwc-bag-btn`, loss-screen taunt/stamp | `game.css` third `NWC-EVENT BEGIN (REMOVE: pt699u…)` to its `NWC-EVENT END` (end of file) | REMOVE | |

## 3. Assets (files and folders)

| # | Item | Where | Status | Why / notes |
|---|---|---|---|---|
| A1 | Arena background (approved option C) | `game-web/img/nwc/arena.webp` | REMOVE | |
| A2 | Reveal hall, WeBleed logo | `game-web/img/nwc/hall.webp`, `logo-webleed.webp` | REMOVE | |
| A3 | WeBleedMan poses: idle, punch, kick, flinch, shout, ko | `game-web/img/nwc/webleedman-{idle,punch,kick,flinch,shout,ko}.webp` | REMOVE | |
| A4 | WeBleedMan `bust` and `full` | `game-web/img/nwc/webleedman-bust.webp`, `webleedman-full.webp` | REMOVE | Unused by code; kept on purpose by Heads' request. Do not delete before the event. |
| A4b | Finale art (pt699u): WeBleedMan stagger and fall poses, championship trophy, DEFEATED banner | `game-web/img/nwc/webleedman-{stagger,fall}.webp`, `game-web/img/nwc/{trophy,victory-banner}.webp` | REMOVE | Sources (green-screen JPGs) in `dex/nwc/finale-pt699u/` (untracked, A12). |
| A5 | Event badge, blood drop badge | `game-web/img/nwc/badge-event.webp`, `badge-blood.webp` | KEEP | Pilot-screen badge and Red corner logo on earned items. This is all that stays in `img/nwc/`. |
| A6 | Raid sounds (9 FLAC) | `game-web/audio/nwc/*.flac` (`catchphrase, celebrate, crowd, impact, intro, koImpact, koLine, oof, whoosh`) | REMOVE | Delete the `audio/` folder if it ends up empty. `build_test_apk.sh` copies `audio/` only if it exists. |
| A7 | Giant red gym pin and pop-up shop pin | `game-web/img/locations/gym_nwc.webp`, `nwcshop.webp` | REMOVE | |
| A8 | Event clothing icons (items) | `game-web/img/items/clothing/{acc_foamFinger,acc_nwcSocks,acc_nwcSweatband,eyewear_nwc_shades,hat_nwc_bucket,hat_nwc_cap,shoe_crocs,top_nwc_champs_tee,top_nwc_hoodie,top_nwc_jersey}.webp` | KEEP | Earned items show in the closet. |
| A9 | Event clothing layers (deduped, one copy each) | `game-web/img/player/{acc_f_nwc_sweatband,acc_foam_finger,acc_nwc_shades,acc_nwc_socks,acc_nwc_sweatband,hat_nwc_bucket,hat_nwc_cap,shoe_m_crocs,top_m_nwc_champs_tee,top_m_nwc_champs_tee_print,top_m_nwc_champs_tee_print_light,top_m_nwc_hoodie,top_m_nwc_jersey}.webp` and `{back,back34,front34,side}/acc_nwc_sweatband.webp` | KEEP | Layers for earned clothes. |
| A10 | WeBleed variant drone art (Propula 016, Milliant 026, Surge 029, Bleedwing 101; plain, shiny, red, red+shiny) | `game-web/img/mon/{016,026,029,101}-{wb,wbs,wbr,wbrs}.webp` (16 files) | KEEP | Earned drones. |
| A11 | Bleedwing base art | `game-web/img/mon/101-{f,fs,m,s}.webp` | KEEP | Dex #101 for pilots who own it. |
| A12 | Source art for all event assets | `dex/nwc/` (untracked, not shipped) | KEEP | Offline archive for the next event. Never copied into the APK. |
| A13 | Android copy of the web files | `android/app/src/main/assets/www/**` | REMOVE (regenerate) | Generated by `tools/build_*_apk.sh`; rebuilding after the cleanup drops the deleted files. Do not hand-edit. |

## 4. Dex and drones

| # | Item | Where | Status | Why / notes |
|---|---|---|---|---|
| D1 | Bleedwing #101 entry (`w:0`, "event only") | `game-web/js/monsters.js` (marker above `"num": 101`; generated file, keep its generator in sync) | KEEP | Pilots own it; `w:0` and `swapNwcOnly` keep it out of the wild. |
| D2 | WeBleed skin map `SKIN_OF` (Propula, Milliant, Surge, Bleedwing), `SPECIES = [16, 26, 29, 101]`, `D.NWC_EVENT.species` | `nwc.js`, `data.js` | REMOVE (names move with J2) | `speciesName` keeps its own small map. |
| D3 | Saved drone flags `nwcVariant`, `red`, `shiny`, `preview`, `origin`, `caughtPlace` | player saves | KEEP | Do not strip from saves. Test builds mark `preview: true` on drops (test builds only). |
| D4 | Red / WeBleed wild drones and ring spawns | `nwc.js` `decorateSpawns` | REMOVE | Event only. |

## 5. Store, Randomize and clothing exclusions

| # | Item | Where | Status | Why / notes |
|---|---|---|---|---|
| S1 | 10 event items in the catalog (`nwc: true`, cat `'NWC'`) | `game-web/js/data.js` `CLOTHES_CATALOG` (marker above the block) | KEEP | Items: weBLEED Jersey, Champs Tee, Champs Bucket Hat, Red Crocs, Mascot Shades, Foam Finger, WeBleed Hoodie, WeBleed Cap, Socks, Sweatband. |
| S2 | `item.nwc` skip so regular stores never sell them | `game.js` `storeCarried` | KEEP | Without it the stores would start selling them. |
| S3 | Pop-up shop: `NWC.shopInventory`, `SHOP_KEYS`, `wireShop`, tee picker | `nwc.js`, `game.js` | REMOVE | |
| S4 | Randomize exclusion (`nwc` flag, `nwcRandomizeAllowed`) | `player.js` | KEEP | Correct after the event as is (owned items are allowed once `LIVE_END` passes). |
| S5 | Champs Tee tint (`save.avatar.topColor`) | player saves | KEEP | The color is the pilot's choice. |

## 6. Save and cloud-save keys, Firestore / RTDB

| # | Item | Where | Status | Why / notes |
|---|---|---|---|---|
| K1 | `save.ownedClothes` entries `top:nwc_*`, `hat:nwc_*`, `shoe:crocs`, `eyewear:nwc_shades`, `acc:foamFinger`, `acc:nwcSocks`, `acc:nwcSweatband` | save and cloud save | KEEP | Earned. |
| K2 | `save.avatar` flags `foamFinger`, `nwcSocks`, `nwcSweatband`, `top: 'nwc_*'`, `hat: 'nwc_*'` | save and cloud save | KEEP | Old saves load through `player.js` normalize. |
| K3 | `save.badges.nwc2027` | save and cloud save | KEEP | Earned badge. |
| K4 | `save.nwcClaims` (one drop per raid per pilot) | save and cloud save | KEEP | Tiny; no reason to touch cloud data. Optional: a one-line migration to delete it later. |
| K5 | `save.nwcRaidLast` (replay bookkeeping for real drone HP) | save and cloud save | REMOVE (optional migration) | Only exists in test builds so far. Harmless if left. |
| K6 | `save.gymCooldowns['nwc-gym']` | save | REMOVE (optional migration) | Expires on its own. |
| K7 | localStorage `whoopscout.nwcTest` (test event state) | device only | REMOVE | Test builds only. |
| K8 | localStorage `whoopscout.nwcRaid.nwc/raids/*` and `.../nwc/test/raids/*` (solo raid state) | device only | REMOVE | Not in the cloud save. |
| K9 | Realtime Database nodes `nwc/raids/<id>` and `nwc/test/raids/<id>` | Firebase RTDB (**not created yet**; setup in `notes/nwc-firebase-setup.md`) | REMOVE | Delete the node in the console after the event. |
| K10 | RTDB rules `nwc.raids` and `nwc.test.raids` | `firebase-friends/database.rules.json` (JSON, no comment possible) | REMOVE | Delete the `nwc` key and re-publish. The file only has this node, so the file can go if RTDB is not used for anything else. |
| K11 | Firestore | none | n/a | NWC does not use Firestore. Nothing to remove. |

## 7. Android / Java

| # | Item | Where | Status | Why / notes |
|---|---|---|---|---|
| N1 | Java code | `android/app/src/main/java/**` | n/a | Contains **no** NWC code today. |
| N2 | `WhoopNative.nwcRaidGet/Set/Update` bridge | called from `nwc.js` only; no Java implementation exists yet | REMOVE | If the RTDB bridge gets built before the event, add it to this manifest and remove it with the rest. |
| N3 | `firebase-database` Gradle dependency, `firebase_url` in `google-services.json` | not present yet | REMOVE if added for the raid | |
| N4 | Test channel flag `-PwhoopChannel=test` / `WS_CHANNEL` | `tools/build_test_apk.sh`, `game-web/js/channel.js` | KEEP | Generic test-build mechanism. |

## 8. Test events and settings toggles (test builds only)

| # | Item | Where | Status | Why / notes |
|---|---|---|---|---|
| T1 | Settings, **Test events** card, "Northeast Whoop Champs (test)" block: Start test event here, Spawn raid now, Every 10 min, Scaled test HP toggle (`#st-nwc-hp`), Test pilots in the lobby toggle (`#st-nwc-bots`), End test event | `nwc.js` `settingsHtml` / `wireSettings` | REMOVE | Never rendered on live (`allowed()` is false). |
| T2 | The **Test events** card itself and the Xmas Day / New Year's Day previews inside it | `game.js` (~11040) | KEEP | Not NWC. |
| T3 | Test knobs `__nwcLobbyMs`, `__nwcRoundMs`, `__nwcBossDmgMult`, `__nwcKoHoldMs` | `nwc.js` | REMOVE | Inert on live. |
| T4 | `D.NWC_EVENT.enabled` kill switch | `data.js` | REMOVE | |
| T5 | Test-build patch notes (`PATCH_NOTES` version `1.0.3d-test-all3`) that mention the raid preview | `game-web/js/data.js` (marker above the block) | REMOVE | The live 1.0.3d notes are kept as `PATCH_NOTES_1_0_3D`. Test builds only; swap back before any live release. |

## 9. Tools, scripts and tests

| # | Item | Where | Status | Why / notes |
|---|---|---|---|---|
| X1 | Asset packer | `tools/nwc_pack_assets.py` | REMOVE | Art is already in `game-web`. |
| X2 | Raid balance simulator | `tools/shotkit/sim_nwc_raid.js` | REMOVE | Reads `NWC.model`. |
| X3 | Raid, shop, KO, drop test | `tools/shotkit/test_nwc.js` | REMOVE | |
| X4 | Arena, lobby, 3-drone team test | `tools/shotkit/test_nwc_arena.js` | REMOVE | |
| X4b | Finale + lobby Item bag test (writes `notes/nwc-arena/shots/14-24`) | `tools/shotkit/test_nwc_finale.js` | REMOVE | |
| X5 | Dormant-drones smoke | `tools/shotkit/smoke_nwc_dormant_drones.js` | KEEP-TRIM | Keep the "#101 stays hidden and out of regular pools" checks; delete the event-window checks. |
| X6 | Test-events smoke | `tools/shotkit/test_test_events.js` | REMOVE-CLAUSE | Drop the `st-nwc-*` assertions; keep Xmas/New Year ones. |
| X7 | Event screenshot scripts | `tools/shotkit/shot_nwc.js`, `shot_nwc_followup.js`, `shot_nwc_ko_reveal.js`, `shot_sweatband.js` | REMOVE | |
| X8 | Live-copy guard regex (`nwc|webleed`) | `tools/shotkit/smoke53.js` | KEEP | Checks that no event wording is in live release notes. |
| X9 | Layer-alias check | `tools/shotkit/smoke16.js` | KEEP | Needed while the event clothes stay. |
| X10 | Cleanup checker | `tools/nwc_cleanup_check.sh` | REMOVE | Last thing to delete, along with this manifest. |
| X12 | Daily-challenge check that Bleedwing #101 never rolls | `tools/shotkit/smoke_daily_challenges.js` | KEEP | Guards J3 after the event too. |
| X11 | Test APK build script | `tools/build_test_apk.sh` | KEEP | Generic. It only copies `audio/` if the folder exists. |

## 10. Docs and screenshots (not shipped)

| # | Item | Where | Status | Why / notes |
|---|---|---|---|---|
| P1 | Event plan, Firebase setup, arena notes, sim results and screenshots | `notes/nwc-event-plan.md`, `notes/nwc-firebase-setup.md`, `notes/nwc-arena/**`, `notes/nwc-test-shots/**`, `notes/webleed-gym-fix/**` | KEEP | History. `nwc-firebase-setup.md` can go once K9/K10 are done. |
| P2 | This manifest | `notes/nwc/CLEANUP.md` | REMOVE last | |
| P3 | b93 test-build check screenshots and packaged-smoke log | `notes/nwc/test-build-b93/**`, `notes/nwc/test-build-b94/**`, `notes/nwc/test-build-b95/**` | KEEP | History, not shipped. |

## Decisions for Heads before cleanup
- **Bleedwing #101 after the event:** this manifest keeps it owned-only and never spawning. If it should become catchable, remove J3/J4/J5 and set a spawn weight in `monsters.js`.
- **Event clothes in stores later:** this manifest keeps them unobtainable (S2). A "merch encore" would be a new feature.
- **Old saves:** nothing here rewrites cloud data. K5/K6 are optional one-line migrations.
