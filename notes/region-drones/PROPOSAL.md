# Region-locked drones: art concepts + proposal (NOT wired in, NOT committed to game assets)

Status: art only, for Heads to review. Nothing in game-web or android assets was touched.

## Art files (384x384, transparent)
Game naming convention: NNN-m (male), NNN-f (female), NNN-s (shiny male), NNN-fs (shiny female).
Because these drones do not evolve, the art belongs in img/mon/ (like #015, #099, #100, #101, which also have no evo art).
The game ships .webp, so matching .webp copies are next to each PNG.

| Drone | Male | Female | Shiny male | Shiny female |
|---|---|---|---|---|
| USA eagle (#102 proposed) | 102-m.png / .webp | 102-f.png / .webp | 102-s.png / .webp | 102-fs.png / .webp |
| Canada beaver (#103 proposed) | 103-m.png / .webp | 103-f.png / .webp | 103-s.png / .webp | 103-fs.png / .webp |

- comparison_sheet.png: existing evolved species (#033 Galefury, #050 Holiffin, #039 Grizziron) next to the two new drones, all 4 variants.
- options_sheet.png: the generated options. USA A and B had 5 prop guards, so they were rejected. USA C was picked. Canada A and B were nearly identical, so A was picked.
- gen/: raw 1024px generations. refs/: style reference sheets.

Conventions followed:
- Framing: content is scaled to 356 px on the long side and centered, which matches the median evolved-form art (356 px wide, centered at 192,192).
- Female = same art plus a pink bow on the head and eyelashes (the same markers as Galefury, Holiffin, Grizziron, Wolverage, etc.).
- Shiny = same drawing with an alternate palette. USA shiny: emerald body, gold wing tips, silver trim. Canada shiny: blue-grey fur, blue-and-black flannel, blue prop rings.
- Evolved-stage look: big, detailed, adult proportions, like the final evolutions.

## Proposal (not implemented)
| | USA | Canada |
|---|---|---|
| Dex # | 102 | 103 |
| Name ideas | **Star-Spangled Screagle** (alt: Libertybeak, Amedicare) | **Flannelbeaver** (alt: Mapleaver, Canucklehead Beaver) |
| Short name | Screagle | Flannelbeaver |
| Type | Brushless 🌀 (falcons/toucans/griffins are flyers; Galeforce #033 is Brushless) | Carbon 🛡️ (bulky tanky beasts like Grizzon #039 and Wolveryn #087 are Carbon) |
| Rarity | Rare, region-locked, no evolution | Rare, region-locked, no evolution |
| Base stats (final-evo rare level) | HP 120 / DMG 30 / DEF 18 / SPD 32 | HP 126 / DMG 32 / DEF 26 / SPD 23 |
| Spawn | USA only, rare weight like other rares (w 2.3) or lower | Canada only, same |

Stats note: evolved forms get +30% stats (EVOLUTION.statMult 1.3). A rare base averages about 94 HP / 23 DMG / 17 DEF / 22 SPD, so an evolved rare lands around 120 / 30 / 21 / 29. Mythics with no evolution sit at 110-122 HP. Since these two never evolve, the numbers above are the stats to store as their base.

## Region lock, technical note (not implemented)
- The game already has the GPS lat/lon from navigator.geolocation.watchPosition. There is no country lookup today.
- Recommended: bundle simplified offline country outlines for the USA (including Alaska and Hawaii) and Canada, and do a point-in-polygon check on the phone. This needs no network, no reverse-geocoding service and no API key, and it works offline.
- Alternative: reverse geocoding (for example Nominatim) gives a country code, but it needs network, has rate limits, and fails offline.
- Borders: treat a point within about 1-2 km of the border as "either", or use the last confidently known country, so GPS jitter at the border doesn't flip spawns.
- No location or unknown country (permission denied, no fix, ocean, another country): neither region drone spawns. Everything else spawns as normal.
- Enforcement: filter region species out of the wild spawn roll, gyms, NPC duels, GiftCard deliveries and other reward pools unless the player's country matches. This is the same idea as the NWC-only swap for #101. Caught copies stay in the bag and Dex wherever the player goes.

## Implemented (test/stick-time, not built or published)
- #102 Screagle (Brushless) and #103 Flannelbeaver (Carbon): rare, no evolution, stats 120/30/18/32 and 126/32/26/23, art in game-web/img/mon/NNN-{m,f,s,fs}.webp.
- Region lock: game-web/js/region.js (+ generated region-data.js, ~380 KB of simplified Natural Earth outlines, built by tools/region/build_region_data.py). 2 km border tolerance with a sticky last-clear country (30 min); no fix, a fix worse than 3 km, or a stale fix (30 min) = no country.
- Region drones are NOT in the MON roll pools (so no existing roll moves). They enter only through a post-roll swap (regionRareSwap): a regular rare pick becomes the country's region drone with odds 1 in 22 (22 = regular rare species), so each is exactly as common as one average rare. Wild spawns (also POI + Beacon), gym squad slot 1 (the rare slot), Community Field NPC duels, GoodBang GiftCards, snowman parts and Bando parts. Outside the USA/Canada nothing changes.
- Dex: shows them for everyone as the next entries, numbered #199 (Screagle) and #200 (Flannelbeaver) in the Dex sequence (species ids 102/103).
- Smoke: tools/shotkit/smoke_region_drones.js. Screens: notes/region-drones/screens/.
