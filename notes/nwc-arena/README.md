# WeBleedMan arena raid (pt691u)

Code: `game-web/js/nwc.js` (raid rounds, lobby, arena, scaling model), `game-web/css/game.css` (end of file).
Smoke: `tools/shotkit/test_nwc_arena.js`. Balance sim: `node tools/shotkit/sim_nwc_raid.js [trials]` (results in `sim-results.txt`).

## Art
- Arena background: `game-web/img/nwc/arena.webp` (option C, championship hall with the scoreboard cube) — **approved by Heads** (Dec 11, 2026). Source: `option-C-ballroom-stadium.jpg`.
- No other new art. The fight reuses the existing `webleedman-idle/punch/kick/flinch/shout/ko` poses (punch/kick mirrored with CSS to hit the left side).

## Flow
1. Gym tap → WE BLEED intro → **pre-lobby** (90 s countdown, pilots + drones listed). Everyone enters when it hits 0.
   If fewer than the quorum (live: 3 day / 2 night, test: 1) are in, the lobby timer restarts.
2. **Arena fight** with a 2:00 clock. Same move buttons and the harder target-and-circle timing game.
   HP to 0 before the clock ends → existing KO (confetti, fireworks) → totals → Next → drops.
   Clock runs out → TIME! loss screen (HP left, team damage, Try again while the raid window is open, Back to map). No gym cooldown and no rewards on a loss.
3. Joining while a fight is running shows a wait screen; if that team loses, you're put in the next lobby. If they win, you get "already cleared" (no rewards for pilots who weren't in the fight).

## Boss HP scaling
HP = (0.79 + 0.09 · (1 − 1/n)) · 120 s · Σ_i ref^0.1 · dps_i^0.9
- dps_i = atk_i · (0.4 + pow_i/85) · 1.04 · 0.75 / 2.6 s — atk = `droneStats().dmg` (the game's stat scale by pilot level and evolution), pow = the drone's best usable damage move, 0.4 + pow/85 = the game's `powMult`, 1.04 = 8% crit at 1.5×, 0.75 = average timing multiplier, 2.6 s = average time per attack.
- ref = dps of a pilot-level-20 average drone (atk 58, pow 80).
- Exponent 0.9: stronger drones still clear faster and weaker ones are not hopeless.
- Hit damage = the game's `dmgCalc` shape: atk · powMult · (0.85–1.15) · (8% crit ×1.5), × timing (Perfect 1.5, Full 1, Half 0.5, Miss 0).

Boss attacks: every ~2.6–3.6 s (a bit faster with more pilots), punch or kick toward the left or right side (weighted toward the side with more drones). Each drone on that side is hit with 65% odds (at least one), for 7–15% of its raid max HP (kicks ×1.2).

**Drone at 0 HP:** knocked out for 6 s (greyed, can't attack, "KO — back in Ns"), then flies back in at 60% HP. The real drone in the bag is never hurt.

## Win rates (3000 fights each; "avg" = everyone average skill at that pilot level; "mixed" = 30% weak / 45% avg / 25% strong, levels ±40%)
See `sim-results.txt`. Average skill, pilot level 20: 1 pilot 62%, 2 pilots 71%, 4 pilots 81%, 8 pilots 69%, usually with 4–11 s left.

## Preview (test builds only)
Settings → Test events → Start test event here → Spawn raid now → tap the red gym. "Test pilots in the lobby" adds 3 average-skill bots so a team fight can be previewed on one phone. Console knobs (non-live only): `__nwcLobbyMs`, `__nwcRoundMs`. Live ignores all of these.

## Multiplayer
Shared state is `nwc/(test/)raids/<window>` with `round/{n, lobbyEnd, fightStart, fightEnd, roster/<uid>, dmg/<uid>, maxHp, result}`. Each phone writes only its own roster entry and damage total (`netPatch` → `WhoopNative.nwcRaidUpdate` once the RTDB bridge exists). Boss punches/kicks and drone KOs are derived from a seed + roster, so all phones see the same fight without extra writes. Today it runs solo/offline on localStorage.
