# Whoop Scout weekend Xmas update list (target: weekend of Dec 5-6, 2026)
## Christmas event
- Xmas variants: #083 Teepug-u (Santa hat), #034 Rahlie (antlers + red nose), #048 Peep (snowy) - base, evo, shiny (waiting on Heads' art)
- December spawn window, Firebase toggle
- Swap in Heads' cleaned-up drone art (PNG -> webp) when ready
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
- Next versionCode 69+. Rules deploy same day as release.

## Ideas (added Dec 2)
- GoodBang GiftCard (rare item, in item bag): activating it "orders a drone from China" that arrives in 24 hours, with a slightly higher chance of a rarer drone.
  - GoodBang GiftCard BUILT (Dec 2) on `test/stick-time` (no APK yet): rare item, always orders 1 drone that arrives 24 h later (uncommon 55 / rare 33 / epic 12 weighting, normal shiny odds 1/4096). Pending orders show in the Item Bag; delivery reveal on next launch/resume; bag-full waits. Smoke56 added.
  - DROP RULE: config flag `GIFTCARD_SOURCE` in data.js. 'regular' (test branch) = Bando pool + Community Field wins. For the Xmas event set it to 'snowman': NO regular drops, cards come ONLY from snowmen (snowmen not built yet; they should award { giftcard: 1 } via awardItems).
- Stick Time (rare item, gamepad controller icon): 30-minute 2x XP boost, with a blue-highlighted countdown under the Beacon timer on the overworld screen.
  - BUILT (Dec 2) on git branch `test/stick-time` in /workspace/fpv-gps-game-stick-time (live tree untouched, no APK built). Smoke55 added. Drops: Bando pool w1.5, Community Field 1%. Stacks +30 min. Merge into the weekend release when approved.
  - TEST APK published Dec 2 as a GitHub pre-release (not latest): tag v1.0.3-test-stick-b69, versionCode 69, versionName 1.0.3-test-stick. Live latest remains v1.0.2a-b68. Next real/live release must use versionCode 70+.
