<!-- NWC-EVENT (KEEP: raid design notes and screenshots, not shipped) -->
# WeBleedMan arena raid (pt691u)

Code: `game-web/js/nwc.js` (raid rounds, lobby, arena, scaling model), `game-web/css/game.css` (end of file).
Smoke: `tools/shotkit/test_nwc_arena.js` (screenshots in `shots/`). Balance sim: `node tools/shotkit/sim_nwc_raid.js [trials]` (results in `sim-results.txt`).

## Art
- Arena background: `game-web/img/nwc/arena.webp` (option C, championship hall with the scoreboard cube) — **approved by Heads** (Dec 11, 2026). Source: `option-C-ballroom-stadium.jpg`.
- The fight reuses the existing `webleedman-idle/punch/kick/flinch/shout/ko` poses (punch/kick mirrored with CSS to hit the left side).
- Finale art (pt699u, Dec 11): `webleedman-stagger.webp` (on one knee, dizzy stars, cracked shades), `webleedman-fall.webp` (knocked backwards, hat and shades flying), `trophy.webp` (gold cup with a whoop on top, red/blue ribbon), `victory-banner.webp` (blank red ribbon + blue crest + laurels; the DEFEATED! text is live CSS). Green-screen sources in `dex/nwc/finale-pt699u/`.

## Flow
1. Gym tap → WE BLEED intro → **pre-lobby** (90 s countdown). Your **3 strongest ready drones** are pre-picked (damage
   output, a little weight on current HP); "Change team" opens a picker (ready drones only, max 3). Every pilot row shows
   all 3 drones. Everyone enters when it hits 0. Under quorum (live: 3 day / 2 night, test: 1) → the lobby restarts.
2. **Arena fight**, 2:00 clock, same move buttons + target-and-circle timing. Team strip under the arena: 3 slots,
   active one highlighted. The mini drone at his feet is each pilot's **current** drone.
3. **Drone KO is permanent for the fight**: greyed with ✖ ("DOWN"), and the next living drone **auto-switches in** with
   a toast ("X is down for this fight — Y flies in!"); the move buttons rebuild for the new drone.
4. **All 3 down**
   - Team fight: "Your team is down" card → **Leave to repair** (closes the arena, opens the Repair Bench). Repair with
     Glue/Iron (or bring other drones), tap the red gym again → **Fly back in?** screen → pick a fresh 3 → back into the
     same fight mid-clock (lands 1.5 s later on every phone). Re-entry closes when < 8 s + 1.5 s fly-in are left.
     Your damage so far keeps counting. There's no limit on how many times you can come back.
   - Solo: **OUT!** — the raid ends at once as a loss. No re-entry.
   - Every pilot in a team fight down at the same time (and nobody flying back in) = **WIPED!**, immediate loss.
5. HP to 0 before the clock → KO (confetti, fireworks) → totals → Next → drops. Clock runs out → TIME! loss.
   No gym cooldown and no rewards on a loss.
6. Joining while a fight is running shows a wait screen; if that team loses you're put in the next lobby; if they win,
   "already cleared" (no rewards).

## Real drone HP
Every boss hit lands on the real drone in your bag, like a normal battle: the same HP points come off (hit % × that
drone's max HP when it entered), and a drone KO'd in the raid is **Crashed (0 HP)** in your bag until you repair it.
Damage is applied as it happens per entry/drone (so a drone you repair while out keeps the repair), and replayed once
from the shared state if you closed the app mid-fight (`save.nwcRaidLast`). Crashed drones and drones in a pending
trade can't be picked.

## Boss HP scaling
HP = (0.81 + 0.04 · (1 − 1/n)) · 120 s · Σ_i ref^0.1 · dps_i^0.9
- dps_i uses the pilot's **team average** atk and best-move pow (living picks at lobby close).
- dps = atk · (0.4 + pow/85) · 1.04 · 0.75 / 2.6 s (game powMult, 8% crit ×1.5, avg timing, avg time per attack). ref = Lv-20 average drone (atk 58, pow 80).
- Hit damage = game `dmgCalc` shape × timing (Perfect 1.5, Full 1, Half 0.5, Miss 0).

Boss attacks (cadence unchanged): every ~2.6–3.6 s (a bit faster with more pilots), punch or kick to the left or right
side (weighted to the side with more live drones). Each live drone on that side is hit with 65% odds (at least one),
for 7–14% of its max HP (kicks ×1.2). **Team pressure:** with more pilots each pilot is targeted less often, so in team
fights each hit is scaled up so every pilot faces the same damage per second as a solo pilot (`BOSS.teamPress = 1`, cap 3×).

## Win rates (2000 fights each, 3-drone teams at full HP, permanent deaths, out pilots re-enter after a 30–60 s repair)
See `sim-results.txt`. Average skill:

| Pilot level | 1 pilot | 2 pilots | 4 pilots | 8 pilots |
|---|---|---|---|---|
| Lv 5  | 58.5% | 47.5% | 35.6% | 29.7% |
| Lv 20 | 73.3% | 71.8% | 67.2% | 74.7% |
| Lv 40 | 84.8% | 86.4% | 85.3% | 93.1% |

Average pilot loses ~2.1–2.6 of 3 drones per fight (they get Crashed in the bag); wipes are 1–37% of fights (more
for solo/small/low-level parties); re-entries are rare (0.01–0.1 per fight) because teams usually run dry late.

## Edge cases
- **Disconnect mid-fight:** you stay in the roster; every phone's replay keeps hitting your active drone (you deal no
  damage), so your team can run out while you're gone. When you reopen the gym you rejoin the same fight (or see the
  result) and your bag gets the damage from the replay; if you never reopen before the window ends, it's settled on next app start.
- **Re-entering in the last seconds:** blocked once fewer than 9.5 s are left (8 s + 1.5 s fly-in); the screen says so.
- **Fewer than 3 ready drones:** you fly with 1 or 2. Zero ready drones: can't join ("repair at least one").
- **Late arrivals:** can only join in the lobby. Mid-fight arrivals wait; if that fight is lost they're in the next lobby.
- **Rewards:** every pilot in the fight who landed ≥ 1 hit gets the drop, even if their team was down at the KO (shown
  when they reopen the gym before the raid window ends). 0-hit pilots get "no drop".
- **Traded / evolved mid-fight:** the fight uses the team snapshot taken when you flew in; real HP damage skips a drone
  that's no longer in your bag, and is clamped to an evolved drone's new max HP. Re-entry takes a fresh snapshot.

## Preview (test builds only)
Settings → Test events → Start test event here → Spawn raid now → tap the red gym. "Test pilots in the lobby" adds 3 average-skill bots so a team fight can be previewed on one phone. Test bots fly 3-drone teams and re-enter 30–45 s after their team goes down. Console knobs (non-live only): `__nwcLobbyMs`, `__nwcRoundMs`, `__nwcBossDmgMult`. Live ignores all of these.

## Multiplayer
Shared state is `nwc/(test/)raids/<window>` with `round/{n, lobbyEnd, fightStart, fightEnd, roster/<uid>/{…, entries/eK: {at, team}}, dmg/<uid>, maxHp, result, lostWhy, wonAt}`. Each phone writes only its own roster entry and damage total (`netPatch` → `WhoopNative.nwcRaidUpdate` once the RTDB bridge exists). Boss punches/kicks, drone KOs, switches and outs are a deterministic replay of seed + roster entries, so all phones see the same fight without extra writes. Today it runs solo/offline on localStorage.

## Victory finale (pt699u)
Tap = next beat (ignored for the first 0.7 s so the winning tap doesn't skip), **Skip ▸▸** = straight to the totals.
`__nwcKoHoldMs` (test only) squeezes the whole finale to that length. Reduced motion: shorter beats, no fall/confetti.
0. **Final blow** (arena, 1.15 s): he freezes in the flinch pose, white flash, speed lines, shake, `FINAL BLOW!` stamp, impact + koImpact, phone buzz. Move buttons fade out.
1. **Stagger** (1.3 s): on one knee wobbling with dizzy stars (oof).
2. **Fall** (0.56 s): knocked backwards, hat and shades flying (whoosh).
3. **K.O. slam** (2.1 s): the lying KO pose slams down with squash, dust puffs, screen shake, white flash, giant `K.O.!`, spotlights sweep, confetti + fireworks (koImpact, impact, crowd).
4. **Title** (2.7 s): rotating gold rays, `WEBLEEDMAN` + DEFEATED! banner drops in, "raid cleared in m:ss" (celebrate).
5. **Trophy** (3.2 s): banner slides up, the trophy rises in a glow with a sparkle burst, `CHAMPIONS` and every pilot's name (yours in red) (levelup).
6. **Battle totals**: MVP card (top damage, % of his HP), the old totals grid, **Your squad** (3 drones, SURVIVED / DOWN with HP), top damage → Next → the existing drop reveal.
Pilots with no hits get the same finale, then the no-drop card.

## Lobby Item bag (pt699u)
`🎒 Item bag` next to Change team opens the normal Item Bag. A Glue/Iron repair refreshes your team chips and the roster HP
the fight uses (a repaired Crashed drone fills an empty slot). Disabled in the last 2.5 s. If the lobby hits 0 while the bag
(or a repair screen opened from it) is up, they close and the fight starts; a "fight starts in 10 s" toast warns first.
Test: `tools/shotkit/test_nwc_finale.js` (shots 14-24).
