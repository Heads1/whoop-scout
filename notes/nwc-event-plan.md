<!-- NWC-EVENT (KEEP: planning history, not shipped) -->
# Northeast WHOOP Championship (NWC) 2027: Whoop Scout Legendary event plan

PROPOSAL ONLY. Nothing here is built. All numbers are proposals for Heads to approve. Code facts are from `main` (live 1.0.3b, versionCode 86).
Mockups: `dex/nwc/nwc_mockup.png` (map, raid, pop-up shop, cleared screen), `dex/nwc/nwc_shirt_mock.png` (Champs Tee in swappable colors).

## 1. Official event facts (webleedfpv.com/pages/march-northeast-whoop-event-2027)
- Name: **weBLEEDfpv Northeast WHOOP Championship 2027** ("United we Fly, Together"). Sanctioned by MultiGP. 64 *race* pilots (the in-game crowd is much smaller: Heads expects **about 15 Whoop Scout pilots**, not 64). Hosts: Jase Herweg (BorgSlayer) and Jeff Grabowsky (ZOETEK).
- Venue: The Craftsman Inn & Suites, 7300 E Genesee St, Fayetteville NY 13066. Geocoded (OpenStreetMap): **43.02852, -76.01872**. The restaurant on the same lot is at 43.02876, -76.01815 (about 50 m away).
- IRL schedule on the page: Day 1 Fri **Mar 5** setup, Day 2 Sat **Mar 6** qualifying (Groups A-D), Day 3 Sun **Mar 7** double-elimination brackets and class finals (Hobbyist, Sports, Pro, Elite). Hours: **7 AM "Sunrise" to 11 PM "Showdown"**. Free buffet dinner for attendees.
- **In-game window (Heads, Dec 7):** **Fri Mar 5 00:00 through Sun Mar 7 23:59:59**, America/New_York (EST). That is Mar 5 00:00 to Mar 8 00:00. Ignore the "Mar 4-8" graphic on the event page.
- Brand: orange `#FF7307`, blue `#1E64EB` (logo blue; page buttons use `#3F72E5`/`#205be1`), red `#E9160D` (matches the mascot), black/navy grid, checkered flags. Logos in `dex/nwc/brand/`. **Full weBLEEDfpv permission is granted** (Dec 7, 2026) for the logo, WeBleedMan, and host names. Still do not wire art into the live game until Heads reviews it and says go.
- Time zone: Mar 5-7 is EST (UTC-5). Daylight saving starts Mar 14, so no clock change during the event.

## 2. WeBleedMan assets (all copied to `dex/nwc/`, sources untouched)
Source: Giveaway Bot store `giveaway-bot/webleed-man/` (also `/workspace/gh/repo/webleed-man`, `/workspace/gb/webleed-man`, GitHub handoff repo `Heads1/4thLoopsHandoff`).
- `sprites/`: base idle (483x1288), 26 pose cut-outs (idle, punch x2, frontKick x2, roundhouse x3, backFlip crouch/tuck/land, cartwheel, shout x2, flinch x2, koFall x3, koGround), cut-out rig parts (head, torso, arms, legs, pelvis), thrown objects (rock, tire, tv, box, baseball, legal pad). All face screen-right.
- `bg/webleed-hall.webp` (1920x1080 FPV event hall), `ref/webleed-base-01.jpg`, `shots/`, `ref/*.ttf` (Cinzel, Pirata One, both OFL).
- `audio/`: "WE BLEED!" catchphrase, "WE BL-OOF" KO line, oof, punch impact, KO impact, whoosh, gong intro, crowd cheer, orchestral winner sting. (A leftover music file in this folder will not be used.)
- **No raid music.** Players can use the game's existing 8-bit radio if they want music; the venue is too loud for a raid track anyway. Do not pick a replacement. SFX are SFXMint (CC0).
- Look: red skin, red bucket hat, black shades, blue raglan "we BLEED fpv" jersey with red sleeves, red shorts, red clogs.
- Gaps: no side/3-quarter walking art and no 3D model; the map view uses the idle sprite as a billboard **inside** the gym marker.
- **In-game sprites must be clean cut-outs with no glow, outline, or drop-shadow baked into the PNG.** The mockup originally put a yellow glow behind the KO pose; it read as a square fringe (the sprite fills its canvas, so a blur around it looked like a box). The KO panel now uses a defringed cut-out and no halo. The same rule applies to every pose we ship.

## 3. What the game already gives us (and what is missing)
| Need | Existing | Gap |
|---|---|---|
| Boss that pays cosmetics | `D.LEADERS` + `D.COSMETICS` (Buff Santa hat, Mist jacket), `openGym`, `buildBossSquad`, `winFight` | Those are 1-v-1 turn fights with local HP. No shared HP. |
| 2-hour rotation | Gyms rotate in 2 h slots (`GYM_SLOT_MS`) but aligned to **UTC** epoch (`Math.floor(t/2h)`), which is odd Eastern hours in EST | Need an Eastern-aligned slot (`localDayCtx` pattern): 12 AM, 2 AM, … 10 PM local. |
| Seasonal gating | `xmasOn`, `localDayCtx`, `xmasDayCtx`, golden-day gate, all on `trustedNow()` (gstatic Date offset, hard-off if unknown), test overrides, Settings "Test events" (b84) | Add `nwcOn()` for Mar 5 00:00–Mar 8 00:00 local, plus a Firebase remote flag as a kill switch (same as `Android.xmasEventFlag`). |
| Clothing | `CLOTHES_CATALOG` (merch items flagged `merch: true`, merch store = shop profile `'merch'`), pre-rendered layers `img/player/<angle>/top_<m|f>_<id>.webp` (5 angles x 2 bodies). Tintable tops take `a.topColor`. | **Front-facing layers only** for this event (Heads: characters don't turn, so extra angles are not worth making). A printed tee over a tintable color needs a new untinted "print" layer (see section 8). |
| Map pins | Overpass spots + `ensureNearbyMerch`; `PIN_SIZE.gym = [52, 96]`; pin art is `img/locations/gym.webp` (gold crowned-skull king piece, 148x327), the same marker every Big Gym Boss uses (Buff Santa, The Mist, Heads, etc.). Drawn by `S.drawMapPin`. | The raid pin is that **same gym art, hue-shifted to red, scaled up**. The map shows **only** the giant red gym — WeBleedMan is not drawn on it. Exempt the giant pin from the horizon cut. |
| Location | GPS fixes, walking-XP anti-spoof (monotonic speed, teleport > 1500 m), `REACH_M = 60` tap range | **No mock-location check.** The "Tap anything at any distance" setting must be ignored for raids. |
| Cloud | Cloud save + Friends via a native Firestore bridge, rules in `firebase-friends/firestore.rules`, **Spark plan, no Cloud Functions** | No raid collection, no RTDB, no bridge calls. Live shared HP should use **Realtime Database** (see section 8), not Firestore listeners. |
| Shiny | `shinyOdds()` 1/4096 (1/2048 on a 10+ streak), deterministic hash per species and uid; Xmas variants have a shiny multiplier | Add a zone multiplier. |
| Drones | 100 dex entries; "variant" art pattern (Xmas `0NN-xm`/`xs`), golden is a cosmetic flag | WeBleed skins reuse this variant pattern. One new species needs a full art set. |

## 4. Event schedule (America/New_York, EST)
- **In-game window:** Fri Mar 5 00:00 to Mon Mar 8 00:00. Hard-off (and hidden) outside that, and also hard-off if `trustedNow()` has no server offset. Same pattern as Xmas Day.
- **Raids every 2 hours around the clock** on the even hour: **12 AM, 2 AM, 4 AM, 6 AM, 8 AM, 10 AM, 12 PM, 2 PM, 4 PM, 6 PM, 8 PM, 10 PM**. That is **12 raids per day, 36 total**.
- First raid: **Fri Mar 5, 12:00 AM**. Last raid: **Sun Mar 7, 10:00 PM**.
- Each raid: lobby opens at `hh:00` (in-app banner at `hh-1:55`), then a **25-minute fight** once it starts. He is gone after the fight (or when the slot expires overnight — see quorum).
- The schedule is a Firebase document (`nwc/schedule`), so times can change on the day without an app update. Heads and OG can also flip an "ad-hoc raid now" switch when everyone is together (for example at dinner).
- Race-friendly option: skip or shift a daytime raid that lands on finals, awards, or the buffet, by editing that doc.

## 5. Geofence and who can play
- **Attendees only.** You must be in the zone. An **optional on-site code** (printed on the badge or announced at the event) can be required to join a raid if spoofing shows up; it is off by default and can be flipped in `nwc/config` without an app update.
- Center: **43.02852, -76.01872** (inn). Proposed **raid zone radius 300 m** (inn, parking, restaurant, hall). A hotel interior has poor GPS, so use `distance - min(accuracy, 100 m) <= 300 m`. Show a red ring on the map.
- **Shiny/extras zone radius 1 km.** Pop-up shop pin is about 25 m from the raid pin so the 60 m tap range works.
- On the map: a **giant red Big Gym marker** (the same crowned-skull king piece every gym boss uses, tinted red and scaled up) stands at the inn. **WeBleedMan is not shown on the map** — the pin is mysterious (nameplate "???" / "GIANT RED GYM · Craftsman Inn", with the shared HP bar). He is the reveal when you enter. Regular gold gym pins elsewhere are unchanged. Outside the zone, a teaser ("A giant red gym has appeared at the Craftsman Inn") can show for signed-in pilots, but they cannot join or get limited rewards remotely.
- The zone is a config document (`nwc/config`), so we can move or widen it if the check-in building changes.

## 6. WeBleedMan raid design
### Reveal intro (when you enter the gym)
The map never shows him. Tapping the giant red gym (in range, during a live raid) plays a short reveal, about 3–4 seconds, then the raid fight:

1. The camera pushes in on the red king-piece. The skull's eyes flash, and the pedestal "doors" burst open (a split in the chess-piece body, dust and red light).
2. WeBleedMan leaps out in his shout pose. The giveaway-game **gong intro** hits, then the **"WE BLEED!"** voice line, with a brief screen shake.
3. His name slams onto the nameplate (??? becomes WeBLEEDMAN) and the fight UI fades in, already on the shared HP bar.

Skip-able after the first time that weekend (tap to skip), so repeats stay snappy. The audio is the existing catchphrase and intro gong in `dex/nwc/audio/`. Pilots who are already in the raid when you join skip the leap and just see him mid-fight.

### How it plays
- A raid is a normal fight screen, but every pilot's hits go into **one shared HP bar**. WeBleedMan's attacks hit **you** only (seeded per pilot and raid, no networking needed).
- Each pilot flies the usual 3-drone team and moves. The boss uses his karate moves (his sprites): punch, front kick, roundhouse, back flip, cartwheel, "WE BLEED!" shout, and throws the six objects from the giveaway game.
- Phases (by shared HP): **100-70%** karate combos and thrown objects. **70-35%** "WE BLEED!" shout (stuns your front drone one turn, can be dodged with timing) and back-flip dodge windows where hits do half. **35-0%** rage: faster attacks, crowd-cheer heal if nobody has hit him for 20 s, so the group must stay on him.
- Drone KO: swap to a teammate drone. If your whole team is down you sit out 60 s, or use a LiPo/Props item to jump back in. Items are the money sink.
- Damage shown big ("-1,240") but internally one hit equals one normal fight hit scaled up by a display factor.

### Difficulty and HP scaling (rescaled for ~15 pilots)
Unit: 1 "average hit" from a pilot at the boss level. A pilot hits about every 6 s, 70% uptime, so about **7 hits/min**.

Active pilots `n` = pilots who dealt damage in the last 90 s, recounted each 60 s. HP can only be raised by a new `n`, never reduced, so people leaving mid-fight do not shrink him.

**HP(n) = 180 × n^0.85 hits** (proposal, needs a playtest):

| Pilots n | Hits to clear | Time to clear (at 7 hits/min each) |
|---|---|---|
| 2 (night min) | 324 | ~23 min (tight in a 25-min window) |
| 3 (day min) | 434 | ~21 min |
| 6 | 826 | ~20 min |
| 8 | 1,055 | ~19 min |
| 10 | 1,274 | ~18 min |
| 15 (full house) | 1,800 | ~17 min |

A full group does not melt him instantly; two pilots can just barely win if they play well. Solo cannot (see quorum). Every raid uses the same 25-minute window and the same HP formula, including Sunday evening. There is no separate Sunday Showdown raid.

Boss level: the highest team level in the party + 5, with a Mythic-class fight HP multiplier (`wildMythicHpMult` 1.6 as a reference). Existing gym bosses already scale from the pilot (`buildBossSquad`).

### Quorum and overnight fallback
Heads expects at most ~15 pilots, and overnight even fewer will be awake.

- **Day (7 AM–11 PM, the IRL event hours):** quorum **3**. Lobby stays open up to 10 extra minutes at `hh:00` if fewer than 3 are in the zone. Once the fight starts, they get a full 25 minutes.
- **Night (11 PM–7 AM):** quorum **2**. The lobby **stays open for the whole 2-hour slot** until 2 pilots tap in. Once the fight starts they still get a full 25 minutes. If that runs a few minutes past the next even hour, the next slot waits (or is skipped) so two raids never overlap. If 2 never show, that slot expires quietly and nobody is punished.
- Below quorum he never appears as a fightable boss, so a solo pilot cannot clear him.
- Hidden "Training Bleed" (HP of a 2-pilot fight, no limited drones) if an organizer enables it for a quiet hour.

### Rewards (limited-time, event only, attendees only)
- **Every pilot who dealt at least 3% of the boss HP (or fought 2+ minutes)** on a clear: event badge, 1 rotating limited clothing piece, XP and $H, plus 1 item (LiPo/Props/Beacon rolled).
- Rotating clothing pieces by raid number (collect all across the weekend): **WeBleed Jersey** (blue/red mascot jersey), **Bucket Hat** (red), **Mascot Shades** (black), **Red Clogs**, **Giant Foam Finger** accessory. The Champs Tee is sold only in the shop (see section 7).
- **Limited drones (Heads: WeBleed skins of existing drones + ONE new drone):**
  - **WeBleed Milliant** — skin of #26 Milliant (common, already a crimson ant).
  - **WeBleed Propula** — skin of #16 Propula (rare vampire bat; the "bleed" theme fits).
  - **WeBleed Surge** — skin of #29 Surge (epic fiery phoenix; event orange/red).
  - **Bleedwing** (the one new drone, rare): a small red/blue whoop in a bucket hat and shades, blood-drop wing racer. Art is on the review sheet (not wired in).
  - Skins follow the Xmas variant pattern (no new dex number). Bleedwing is a real new dex entry.
  - The rare color for these four event drones is **Red** (a red metal tint, not gold), with a **blood-drop badge** instead of the gold star. Regular non-event drones keep gold.
- **Wild spawns (Heads, decided):** during the event, regular (normal-color) WeBleed Milliant, WeBleed Propula, WeBleed Surge, and Bleedwing spawn in the wild around the event area. **Proposed radius: the 1 km ring already used for the shiny boost.** Each wild encounter of one of these has a **1 in 200 chance to be Red** (Heads' number). Normal shiny odds (including the zone boost below) still apply on top, so a wild Red+Shiny is 1/200 times the shiny roll.
- **Raid drops (Heads, decided):** each qualifying raid win also drops **one** random WeBleed drone (equal chance among the four). Then roll the variant using the game's wild spawn tier weights (`D.SPAWN_BALANCE.tiers`: common 10, uncommon 2.3, rare 0.78), renormalized to these three outcomes:
  - **Red = Common — 76.45%**
  - **Shiny** (normal color) **= Uncommon — 17.58%**
  - **Red+Shiny = Rare — 5.97%**
  Regular-color WeBleed drones are the wild spawn; raids drop the rare versions only. This replaces the earlier 35% limited-drone roll, the Bleedwing-guaranteed-after-3-clears pity, and the extra 1-in-64 shiny-boosted reward roll. A pilot who clears 12 raids would expect about 9.2 Red, 2.1 Shiny, and 0.7 Red+Shiny, spread across the four species.
- **Bag badges (Heads, decided):** stay as they are now — gold star or blood-drop in the top-right corner, shiny icon stacked under it. Do not change the layout.
- **Top 3 damage** per raid get a gold/silver/bronze "Champs Raid" trophy on their profile.

### Shiny boost (proposal)
- Mar 5-7, within 1 km of the inn: shiny odds **1 in 512** (8x normal). During a live raid inside the 300 m zone: **1 in 256**. Use powers of two so every pilot's existing natural shinies remain shiny (hash % 4096 == 0 still means hash % 512 == 0).
- Stacks with the 10+ win streak bonus as already coded (halves odds), capped at 1 in 128.

## 7. Pop-up shop ("Official Event Shop · weBLEEDfpv")
- A fixed shop pin 25 m from the raid pin, theme colors orange/blue, official logo as the banner (mockup panel 3). Open only Mar 5-7 and only in the zone. Pieces stay with the pilot forever.
- Stock: **Champs Tee** (the same shirt attendees get IRL), plus extras: WeBleed Jersey, Bucket Hat, Red Clogs (these can also be raid drops: shop price is high, raid drop is free, so both routes exist).
- **Champs Tee price: $H 120.** That matches the Infinity Loops Tee ($H 120) and sits next to the 90%er Tee ($H 110) and the Flight Jersey ($H 125). A limited event shirt should not undercut official merch or jump to hoodie money ($H 220-260). Other shop pieces still TBD (proposal $H 200-300).
- **Champs Tee color is undecided (2026 was sky blue), so the in-game tee is recolorable.** The fabric is a tint layer, the navy "NorthEast / WHOOP CHAMPIONSHIPS" print is a separate fixed layer, placed high on the chest like the 2026 photo (`nwc_shirt_mock.png`). Swatches: Sky Blue 2026, Orange, Red, Royal Blue, Cream. Navy print is not readable on dark fabric, so for dark colors switch the print automatically to a light version.
- Idea: scan the QR/code on the real shirt tag to unlock the shirt free, as proof of attendance (still an open extra).

## 8. Technical plan — shared HP on Spark (no Blaze)
**Yes, it fits the Firebase Spark plan**, if live raid HP lives in **Realtime Database** and Firestore is used only for rare config and claims. A Firestore-listener design does **not** fit. No Cloud Functions, no Blaze upgrade.

### Why not Firestore for the live bar
Spark Firestore: **20,000 writes/day** and **50,000 reads/day** (reset around midnight Pacific). A snapshot listener is billed one read per document change, **per connected client**.

Worst-case day: 15 pilots × 12 raids × 25 min.

- Write every 4 s: 15 × (25×60/4) × 12 = **67,500 writes** — already over 20k.
- Write every 30 s: 15 × 50 × 12 = **9,000 writes** (fits writes), but 15 listeners × 9,000 changes = **135,000 reads** — nearly 3× the 50k cap.
- Poll one doc every 15 s, no listeners: 15 × 100 × 12 = **18,000 reads** + 9,000 writes. That would *just* fit if Friends and cloud saves were idle, which they will not be. No comfortable margin.

### Realtime Database design (recommended)
Spark RTDB: **100 simultaneous connections**, 1 GB stored, **10 GB/month downloaded**. There is **no daily read/write operation cap**. Going over the monthly download **shuts RTDB off for the rest of the month**, so we stay far below it. Connections: one per phone; 15 is well under 100 (even 50 would be fine).

Live path, for example `nwc/raids/{raidId}/hits/{uid} = {dmg, n, lastAtMs}` and a small `meta` node. Each client writes **only its own child**, every **4 seconds** (batched damage) plus on enter, leave, and KO. Everyone listens to that one raid path only **while the raid window is open**, then disconnects.

**Math for 15 pilots × 12 raids/day (25 min fights, 200-byte updates, every 4 s):**

| | Amount | Spark cap | Use |
|---|---|---|---|
| Connections during a raid | 15 | 100 | 15% |
| Writes (no daily cap; for scale) | 15 × 375 × 12 = 67,500/day (~0.8/s peak) | ~1,000 writes/s | tiny |
| Download / day | 67,500 × 200 B × 15 listeners ≈ **203 MB** | 10 GB / month | |
| Download, 3-day event | ≈ **0.61 GB** | 10 GB / month | **6%** |
| If all 15 stayed connected 72 h (do not do this) | ≈ 0.73–1.0 GB | 10 GB / month | still under, but we will disconnect between raids |

**Margin:** about **16×** on monthly bandwidth for the planned "connect only during the raid" behavior, and about **6×** even in the sloppy always-on case. Connections have about **6×** headroom.

Firestore stays for: `nwc/config` and `nwc/schedule` (rare reads), end-of-raid result docs (15 writes × 12 ≈ 180/day), and the existing Friends / cloud-save traffic. Raid HP does not touch the 20k/50k caps.

Rules (RTDB): signed-in only, write only your own `hits/{uid}`, damage per write capped by elapsed time, total per pilot capped per raid, writes only during the raid window. Optional on-site code to create your first hit. Geofence cannot be proven in rules (the client reports location), which is why the code is the backup.

New native bridge calls (Java) for RTDB raid write/subscribe, similar to `friends*`. That needs a new APK, so the update should be **required** (`minVersionCode`), ideally out by about **Feb 15**.

### Other build notes (about 5 builds, Dec-Feb)
1. `nwcOn()` (Mar 5 00:00–Mar 8 00:00 local, trusted time, remote kill switch), Eastern-aligned slots, test overrides `?nwc=1` and a Settings "Preview NWC raid" toggle (test builds only, like b84).
2. RTDB raid + Firestore config, as above.
3. Raid fight mode in `game.js`: reuse fight UI, shared-HP bar, party panel, boss move sequencer from the WeBleedMan pose set, timing-based dodge.
4. Map: giant **red** `gym.webp` pin only (no WeBleedMan on the map), exempt from the horizon cut; shop pin; Champs decorations. Entering the gym plays the reveal intro, then the fight.
5. Art: front-facing clothing only (WeBleed Jersey, short-crown Bucket Hat, Mascot Shades, Red Crocs, Foam Finger, Champs Tee print layer) + 3 WeBleed skins + Bleedwing (normal, shiny, and Red / Red+Shiny with a blood-drop badge; Red is a runtime red-metal filter, not gold). Bag badges stay as they are (rare badge top-right, shiny stacked under it). Badge/trophy icons, event splash and shop banner, "WE BLEED!" SFX. **No raid music** (players use the existing 8-bit radio). Clean cut-outs only; no baked glow. Review sheets: `dex/nwc/nwc_art_review.png`, `dex/nwc/art/nwc_art_review_v2.png`, Crocs foot-fit review: `dex/nwc/art/nwc_crocs_review.png`. Do not wire into `game-web` until Heads signs off.
6. Testing: scripted fake pilots against the RTDB path (multi-pilot damage, quorum, scaling on one box); a **remote practice raid** in February using a "pretend I'm at the inn" flag (**test builds only** — live builds stay attendees-only); on-site rehearsal on Mar 4 with Heads.
7. Release: pre-release test builds, then a live required update. The raid can stay out of the patch notes if Heads wants the surprise, but players must have the build before Mar 5.

## 9. Anti-cheat and spoofing
- Attendees only: geofence required; "Tap anything at any distance" ignored for raids; optional on-site code.
- Require trusted time; require GPS accuracy under 100 m; reject big jumps (teleport > 1,500 m already exists, add a "jumped into the zone" check); add Android mock-location detection (`Location.isMock()` / `isFromMockProvider`) for raid join; rate-limit damage per write in RTDB rules.
- Cannot fully stop a modified client from faking damage or GPS (no Cloud Functions). Rewards are cosmetic and limited, so risk is low. Organizer "revoke" flag + kill switch are enough; flip "code required" if cheating shows up.
- Reward claims saved in `save.nwc[2027]` (like `save.xmasDay`) so each raid pays once.

## 10. Extra Legendary ideas
- **Event badge/trophy** on profile: "NE Whoop Champs 2027", plus gold/silver/bronze raid damage trophies.
- **Weekend community bar** on the map: total team damage over all raids; hitting milestones can unlock a bonus drop.
- **Damage leaderboard** per raid and for the weekend (top 5 shown, mock panel 4).
- **Champs map decorations:** checkered-flag pennants and orange/blue ring on the inn, race gate props, a few "racer" drone icons around the zone.
- **Hosts duo gym boss** (BorgSlayer and ZOETEK) using the Heads & OG duo pattern, if they agree and give art.
- **Class-winner cosmetics** (Hobbyist/Sports/Pro/Elite champion crown), granted manually by code after finals.
- **Easter eggs:** tap WeBleedMan's red clogs 5 times for a "WE BLEED!" shout and a free prop; "WE BL-OOF" plays when he falls; a rare gold-clog variant of Bleedwing.
- **After the event:** WeBleedMan retires into a "Champs Hall" trophy room in the wardrobe so the items stay as bragging rights; he can return next year (`save.nwc[year]`).

## 11. Risks and notes
- The raid needs every pilot online; the hotel Wi-Fi and cell coverage inside the hall should be checked on Mar 4.
- All times use trusted network time; a pilot with unknown time simply sees no event.
- Full weBLEEDfpv permission is granted for the logo, WeBleedMan, and host names. The official 2027 shirt art is still outstanding (the in-game print is traced from the 2026 shirt as a placeholder). Event art is for review only until Heads says go.
- The working tree had other uncommitted Android `www` changes before this task; nothing in the game was touched here (only `dex/nwc/` and this note).

## 12. Open decisions for Heads (1)
1. **Champs Tee default color:** until the 2027 fabric color is chosen, ship the in-game tee with **Sky Blue (the 2026 shirt)** as the default swatch in the color picker?

## Heads' decisions (Dec 7, 2026, final round)
- NO Sunday Showdown raid. All 36 raids are identical (every 2h, Mar 5 00:00 to Mar 8 00:00 ET).
- On-site code: OFF unless location spoofing shows up (keep it as a remote kill-switch/config option).
- Champs Tee: no fixed fabric color. Buying it unlocks a color picker so players can choose any fabric color to wear from their inventory (navy print stays fixed; light print on dark fabrics). Price $H 120.
- Full weBLEEDfpv permission is granted (logo, WeBleedMan, host names).
- **No raid music at all.** Players can use the game's existing 8-bit radio if they want music (the venue is too loud anyway). Do not pick a track.
- Clothing art is front-facing only (characters don't turn).
- Event art is for review first; do not wire it into the game until Heads says go. Target the required update by mid-February 2027, with a practice raid before the event.
- Regular (normal-color) WeBleed drones spawn in the wild around the event area during the event; each has a **1 in 200 chance to be Red**.
- The rare variant for the four event drones is **Red** (red metal tint) with a **blood-drop badge**, not gold. Regular non-event drones keep gold.
- Bag badges stay as they are now (gold or blood-drop top-right, shiny stacked under it).
- WeBleedMan raid wins drop one random WeBleed drone per qualifying clear, rolled on the game's wild spawn tier weights: **Red = Common (76.45%), Shiny = Uncommon (17.58%), Red+Shiny = Rare (5.97%)**.
- Build nothing until Heads says go.
