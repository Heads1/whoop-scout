// Whoop Scout demo — static game data (names, tables, prices).
window.WS_DATA = {
  WORLD_SEED: 'WORLD_SEED_V1',
  CHANNEL: window.WS_CHANNEL || 'dev',
  // Feature flags. ?feat_ach=0|1 overrides for tests.
  // achievements: on for every channel as of v1.0 (evolutions + achievements + character wipe).
  FEATURES: {
    achievements: (function () {
      var m = /[?&]feat_ach=([01])/.exec((window.location && window.location.search) || '');
      if (m) return m[1] === '1';
      return true;
    })()
  },
  // Forced character reset. Bump this to wipe everyone again on a future update.
  // ?resetepoch=N overrides for tests. Saves with a missing or lower resetEpoch are wiped once.
  RESET_EPOCH: 1,
  MAX_LEVEL: 90,
  REACH_M: 60,                 // tap range for spots & wild whoops
  WALK_MAX_MPS: 20 / 3.6,      // anti-farming cap for walking XP/Parts only
  SPIN_COOLDOWN_MS: 8 * 60 * 1000,
  PARK_COOLDOWN_MS: 10 * 60 * 1000,
  GYM_COOLDOWN_MS: 2 * 3600 * 1000,
  BEACON_DURATION_MS: 30 * 60 * 1000,
  BEACON_DROP_RATE: 0.01875,   // t477u: -25% (was 0.025 = 2.5% per Community Field win)
  STICK_TIME_DURATION_MS: 30 * 60 * 1000,  // Stick Time: 2x XP for 30 min; using another while active adds 30 min
  STICK_TIME_XP_MULT: 2,
  STICK_TIME_DROP_RATE: 0.01,
  SCIENCE_WALL: { parts: 10, parkDropRate: 0.01 },   // Xmas update L: Community Field win drop rate (same as Stick Time)
  // GoodBang GiftCard: rare item. Using it ALWAYS orders 1 drone from "China via GoodBang" that arrives 24 h later.
  // GIFTCARD_SOURCE decides where cards can drop:
  //   'regular' = Bando pool + Community Field wins (behaves like the other rare items)
  //   'snowman' = Xmas event: NO regular drops; cards come ONLY from snowmen (see XMAS_EVENT.snowmen.giftcardChance).
  //   Snowmen can give cards in both modes. Live 1.0.3 uses 'snowman' for the December event.
  //   EVENT-BOUND (event shut-off): the value for 'snowman' lives in EVENTS.xmas.rules.giftcardSource ({ event: 'snowman',
  //   normal: 'regular' }); while the Xmas event is off the game uses the normal value. WS_DATA.GIFTCARD_SOURCE (below the
  //   literal) is a read/write view of the event value, kept for older tests.
  GIFTCARD: {
    delayMs: 24 * 3600 * 1000,
    // Drone pool: uncommon..epic only (no common, no mythic; starters excluded). Natural spawn weights are 28/12/4
    // (63.6/27.3/9.1%); these lean uncommon but give a "slightly increased chance of a rarer drone".
    // Xmas update G: Rare/Epic nudged up (was 55/33/12).
    rarityWeights: { uncommon: 50, rare: 36, epic: 14 },
    maxOpenOrders: 10,          // Xmas update G: an 11th order is refused and the card is kept
    // Xmas update G: during the Xmas event, GiftCard drones roll shiny 2x as often, and the 3 Xmas-variant species
    // (#048 Peep, #083 Teepug-u, #034 Rahlie) show up a bit more and roll shiny 4x as often. Those three arrive as
    // Xmas variants (base + shiny art; same art for both sexes). Teepug-u is common, so it is added to the pool.
    // These numbers now live in EVENTS.xmas.rules (event value next to the normal value); GIFTCARD.xmas (below the
    // literal) is a read-only view of the event values, kept for older tests.
    fullHpChance: 0.5,          // share of deliveries that arrive at full HP; the rest arrive crashed (HP 0, repair before flying)
    shinyOdds: null,            // null = use the game's normal shiny odds (1 in 4096, 1 in 2048 on a 10+ win streak)
    parkDropRate: 0.01          // Community Field win, only when GIFTCARD_SOURCE === 'regular' (Stick Time is 1%, Beacon 1.875%)
  },  // Community Field win: 1% (Beacon is 1.875%)
  // Xmas / December event switch. Live 1.0.3: GIFTCARD_SOURCE is 'snowman', ignoreWindow is false.
  //  - snowmen: tappable map loot spots (img/npc/snowman_gift.webp). Tap in range: crumble animation, reward, gone until respawn.
  //  - weather: the game's existing snow weather plays as the event weather (unless a demo weather is picked in Settings).
  //  - window: local calendar, inclusive. Live release: set ignoreWindow to false so the event is December-only
  //    unless Firebase config/xmasEvent.enabled forces it on or off (Android.xmasEventFlag).
  //  - variants: #048 Peep, #083 Teepug-u, #034 Rahlie spawn as Xmas forms while the event is on. A caught
  //    Xmas drone keeps its art after the event. Same art for male and female (no -f/-fs files).
  // Hidden Xmas Day surprise (NOT in the patch notes). Active only on Dec 25 (pilot's local calendar day, judged with the
  // server-checked trustedNow(); hard-off when the phone has no server time). One gift box + one Spirit drone per account per year
  // (save.xmasDay[year]). The Spirit (golden light) is out for one 15-min window inside every clock hour until it is tapped or local
  // midnight; the window start is a seeded hash of uid + year + hour, so restarts don't reroll it.
  XMAS_DAY: {
    month: 12, day: 25,   // on/off = EVENTS.xmas.on (the master switch, see EVENTS below the literal)
    windowMs: 15 * 60 * 1000, hourMs: 60 * 60 * 1000,
    species: [48, 83, 34],      // Peep, Teepug-u, Rahlie (random one, shiny Xmas variant, full HP)
    ivMin: 12, ivMax: 15,
    items: { props: 1, lipo: 1, glue: 1, iron: 1, vtx: 1, beacon: 1, sciencewall: 1, stick: 1, giftcard: 1, karen: 1 }
  },
  // Hidden New Year's Day surprise (NOT in the patch notes). Active only on Jan 1 (pilot's local calendar day, judged with the
  // server-checked trustedNow(); hard-off when the phone has no server time). Each wild encounter has a 1-in-`odds` chance (seeded
  // hash, independent of shiny) to be GOLDEN: a cosmetic per-drone flag (like shiny), no stat change, no Whoopdex entry.
  GOLDEN_DAY: { month: 1, day: 1, odds: 200 },   // on/off = EVENTS.newyear.on (the master switch, see EVENTS below the literal)
  // Hump Day PowerHour (weekly): every Wednesday 6:00-7:00 PM on the pilot's own local calendar, judged with the server-checked
  // trustedNow() like Golden Day (hard off with no server time). One featured species per ISO week, picked from WORLD_SEED + the
  // week (same on every phone, no server): a common or uncommon that has an evolution, a rare every rareEvery-th week.
  // on/off = EVENTS.powerhour.on (the master switch, see EVENTS below the literal). The hour changes only what is listed here.
  POWER_HOUR: {
    name: 'Hump Day PowerHour',
    day: 3,                 // getDay(): 3 = Wednesday
    startHour: 18, endHour: 19,   // local clock, [18:00, 19:00)
    leadMin: 60,            // the countdown banner starts this many minutes before
    featuredShare: 0.2,     // share of wild spawns that are the featured species during the hour
    spawnMult: 1.3,         // total wild spawn rate during the hour (x1.3)
    partsMult: 2,           // Drone Parts for a wild win over the featured species: WILD_WIN_PARTS x this (2 instead of 1)
    rareEvery: 4            // every 4th ISO week (week % 4 === 0) the featured species is a rare instead
  },
  // GEN2-LOCK (pt756u): every Gen 2 drone (#104-#131), the Cosmic Invasion intro and anything tagged gen2: true (e.g. a
  // CLOTHES_CATALOG entry) stay hidden until ONE worldwide moment: midnight Eastern Time on Jan 2, 2027 (05:00 UTC; EST is
  // UTC-5). Heads' decision after the leak hunt: the phone's time zone no longer moves the unlock (UTC+14 saw it ~19 h early).
  GEN2_RELEASE: { utc: '2027-01-02T05:00:00Z' },
  XMAS_EVENT: {
    // on/off = EVENTS.xmas.on (the master switch, below the literal). weather / variants.wildRate / variants.weightBoost are
    // event rules: they live in EVENTS.xmas.rules next to their normal values (views are attached below the literal).
    ignoreWindow: false,        // live: December window + Firebase (unset remote => window). Test used true (year-round).
    windowStart: [12, 1],
    windowEnd: [12, 31],
    snowmen: {
      countWeights: [{ n: 1, w: 50 }, { n: 2, w: 50 }],  // per ~670 m map tile (halved: was 2-4 / ~24 nearby; now 1-2 / ~14)
      respawnMs: 6 * 3600 * 1000, // a new set of snowmen is built every 6 h (per-tile stagger); collected ones stay gone until then
      minSpotGapM: 35,            // keep clear of other map spots
      bux: [40, 140],             // always some $H
      itemRolls: [{ n: 1, w: 60 }, { n: 2, w: 40 }],
      itemPool: [
        { k: 'lipo', w: 30 }, { k: 'glue', w: 30 }, { k: 'iron', w: 12 }, { k: 'vtx', w: 10 }, { k: 'props', w: 10 },
        { k: 'beacon', w: 4 }, { k: 'stick', w: 4 }, { k: 'sciencewall', w: 1.5 }   // Science Wall: rare
      ],
      partsChance: 0.6, parts: [2, 5],   // Drone Parts of a random common-rare species
      giftcardChance: 0.10               // GoodBang GiftCard (always possible from snowmen, whatever GIFTCARD_SOURCE is); was 0.08, bumped slightly to 10%
    }
  },
  WILD_WIN_PARTS: 1,           // Xmas update: Drone Parts of the beaten species on every wild win (0 = off)
  BEACON_WAVE_MINUTES: 2,      // t477u: Beacon drones arrive in a small wave every 2 min (same 30-min total as before)
  // t335u: drones that always spawn with a specific pilot (species num -> pilot name). Invertix #100 is always with Metal craft Fpv.
  MON_PILOTS: { 100: 'Metal craft Fpv' },
  // pt298u: regular wild pilots with a personal touch (same encounter system as every roster pilot).
  //  - team: when he's the pilot at a Community Field duel, his duel drone is one of these species.
  //  - drop: first win against him gives this cosmetic (shown with the normal win screen + toast).
  PILOT_SIGNATURES: {
    Windchill: { team: [33, 13, 60], drop: 'Windchill Cap',  // Galeforce (gale falcon), Yawti (snow beast), Voltpup (storm wolf)
      lines: ["Brrr... that one stung worse than a January breeze!", "Shorts season never ends, bro. Neither does this rematch."] },
    // Xmas update encounter pilots (regular roster pilots, p078 / p079)
    'MetalCraft Jr.': { team: [38, 40, 87],   // Standtis (twin-blade mantis), Carbrex (armored), Wolveryn: sword-and-armor crafters
      offerLines: ["Ugh, respawn time. Want my drone? I can craft another.", "You broke my build! Fine... want it?"],
      lines: ["Aw man, my diamond sword couldn't save me! Respawning for a rematch!", "GG! You out-crafted me. Time to go mine some better props.", "That was more intense than the Ender Dragon, bro!"] },
    'Kiwi': { team: [73, 83, 31],             // Bellpup (corgi), Teepug-u (pug), Foxel: dog-park crew, like his dog Maverick
      offerLines: ["Sick flying, dude! Maverick says you can have it. Want it?", "Gnarly! Okay, want my drone? I gotta go skate anyway."],
      lines: ["Dude, nice line! Maverick even barked for you.", "Bailed it! Gonna grab my board and try that gap again.", "Okay okay, you win. Maverick says good game too!"] }
  },
  // Robot Lady: rare overworld NPC (0.5% per spawn generation, takes one wild-drone slot). XP = flat 5000
  // (set Dec 1, 2026), plus these Rare items.
  ROBOT_LADY: { chance: 0.005, xp: 5000, items: { props: 2, beacon: 1, iron: 1, vtx: 1 } },
  // Daily Challenges (from Robot Lady). One per pilot per local day, picked from this pool (seeded by pilot + date, never
  // yesterday's). Resets at local midnight: an unfinished one is replaced; a finished-but-unclaimed one stays claimable.
  // Every challenge pays a flat 1000 XP (doubled by Stick Time while it is active, like every other XP gain: pt719u) plus its items and/or a Robot Lady drone encounter.
  // kind = what is counted (see dailyNote() in game.js). need: 'friend' = needs 1+ friend and 2+ drones, 'evolve' = Lv.15+
  // with a drone close to evolving, 'gym' = has a Prop Set or is Lv.10+, minLvl = pilot level gate.
  DAILY_CHALLENGES: {
    xp: 1000,
    // Robot Lady encounter: boosted rarity odds (normal wild: Common 55 / Uncommon 28 / Rare 12 / Epic 4 / Mythic ~0).
    // Tiers above the pilot's level gate (Rare Lv.11, Epic Lv.15, Mythic Lv.20) are skipped and the rest re-weighted.
    encounterOdds: { uncommon: 45, rare: 37, epic: 16.5, mythic: 1.5 },
    maxPendingEncounters: 9,   // pt721u: 3 challenges a day, so up to 9 drones can wait (a full queue pays a Beacon instead)
    pool: [
      { id: 'perfect5',  icon: '🎯', kind: 'perfectRow', goal: 10,  title: 'Perfect Streak',       text: 'Land 10 PERFECT hits in a row',                 reward: { items: { vtx: 1, iron: 1 } } },
      { id: 'streak10',  icon: '🔥', kind: 'winRow',     goal: 20, title: 'Hot Props',            text: 'Win 20 wild battles in a row',                      reward: { items: { beacon: 1 }, encounter: true } },
      { id: 'gymwin',    icon: '🏆', kind: 'gymWin',     goal: 2,  title: 'Gym Rat',              text: 'Beat 2 Gym Bosses',                              reward: { items: { props: 2, stick: 1 } }, need: 'gym' },
      { id: 'gymbattle', icon: '🏋️', kind: 'gymBattle',  goal: 2,  title: 'Leg Day',              text: 'Battle at a Community Gym 2 times (win or lose)',      reward: { items: { props: 2, lipo: 1 } }, need: 'gym' },
      { id: 'field3',    icon: '🌳', kind: 'fieldWin',   goal: 8,  title: 'Field Day',            text: 'Win 8 Community Field battles',                reward: { encounter: true } },
      { id: 'walk2',     icon: '🥾', kind: 'walk',       goal: 4828, title: 'Stretch Your Legs',  text: 'Walk 3 miles',                                 reward: { items: { lipo: 2 }, encounter: true } },
      { id: 'evolve',    icon: '✨', kind: 'evolve',     goal: 1,  title: 'All Grown Up',         text: 'Evolve a drone',                               reward: { items: { stick: 1, glue: 2 } }, need: 'evolve' },
      { id: 'gift',      icon: '🎁', kind: 'gift',       goal: 1,  title: 'Sharing Is Caring',    text: 'Gift a drone to a friend',                     reward: { items: { beacon: 1 }, encounter: true }, need: 'friend' },
      { id: 'trade',     icon: '🔄', kind: 'trade',      goal: 1,  title: 'Swap Meet',            text: 'Trade a drone with a friend',                  reward: { items: { iron: 1 }, encounter: true }, need: 'friend' },
      { id: 'catchtype', icon: '🛒', kind: 'catchType',  goal: 8,  title: 'Type Collector',       text: 'Catch 8 {type} drones (buy them from wild pilots)', reward: { items: { beacon: 1, lipo: 1 } } },
      { id: 'wins15',    icon: '⚔️', kind: 'wildWin',    goal: 45, title: 'Wild Ride',            text: 'Win 45 wild battles',                          reward: { encounter: true } },
      { id: 'spin8',     icon: '🌀', kind: 'spin',       goal: 20,  title: 'Spin Doctor',          text: 'Spin 20 Prop-Stops',                            reward: { items: { props: 1, glue: 2 } } },
      { id: 'beattype',  icon: '💥', kind: 'beatType',   goal: 18,  title: 'Type Hunter',          text: 'Beat 18 {type} drones in the wild',             reward: { items: { glue: 1 }, encounter: true } },
      { id: 'beatrare',  icon: '💎', kind: 'beatRare',   goal: 8,  title: 'Big Game Hunter',      text: 'Beat 8 Rare-or-better wild drones',            reward: { items: { vtx: 1 }, encounter: true }, minLvl: 11 },
      { id: 'bando2',    icon: '🏚️', kind: 'bando',      goal: 6,  title: 'Bando Bandit',         text: 'Search 6 Bandos',                              reward: { items: { iron: 1, vtx: 1 } } },
      // pt721u: 5 more challenges in the random pool
      { id: 'catchwild3', icon: '🛍️', kind: 'catchWild',  goal: 12,  title: 'Drone Haul',           text: 'Catch 12 wild drones',                          reward: { items: { lipo: 1, glue: 1 } } },
      { id: 'perfect10', icon: '✨', kind: 'perfectHits', goal: 35, title: 'Clean Hits',          text: 'Land 35 PERFECT hits in wild battles',         reward: { items: { vtx: 1 } } },
      { id: 'teardown3', icon: '♻️', kind: 'teardown',   goal: 12,  title: 'Scrap Yard',           text: 'Tear down 12 drones for Parts',                 reward: { items: { glue: 2 } } },
      { id: 'repair2',   icon: '🔧', kind: 'repair',     goal: 8,  title: 'Tune Up',              text: 'Repair a drone 8 times',                       reward: { items: { lipo: 2 } } },
      { id: 'item3',     icon: '🔋', kind: 'item',       goal: 10,  title: 'Gear Check',           text: 'Use 10 items in battle',                        reward: { items: { glue: 1 }, encounter: true } }
    ],
    // Robot Lady's thank-you lines in the reward cutscene (one is picked per claim)
    thanks: [
      "Mission complete! Thank you, pilot. Taka taka take this!",
      "You did it! Robot Lady is very proud. Here is your reward!",
      "Beep boop, challenge crushed! Thank you, 90 Percenter!",
      "Excellent flying! It's dangerous to go alone, so take this!"
    ]
  },
  // Weekly Challenges (from Robot Lady). 3 per pilot per week (Monday 00:00 local reset), picked from this pool and seeded by
  // pilot + week. Progress reuses the daily tracking (dailyNote in game.js) with bigger goals. Every card pays 5,000 XP (Stick Time
  // doubles it, like all XP) + one rare item. Finishing all 3 unlocks the bonus card: Robot Lady's mystery drone (the same
  // boosted-rarity encounter as the dailies; a full queue pays a Beacon instead). need: 'powerhour' = only offered once the game has
  // an isPowerHour() helper (Hump Day Power Hour); other needs are the dailies' (gym, minLvl).
  WEEKLY_CHALLENGES: {
    xp: 5000,
    pool: [
      { id: 'w_walk10',   icon: '🥾', kind: 'walk',       goal: 24140, title: 'Long Haul',          text: 'Walk 15 miles',                                      reward: { items: { beacon: 1 } } },
      { id: 'w_wins75',   icon: '⚔️', kind: 'battleWin',  goal: 300,    title: 'Battle Hardened',    text: 'Win 300 battles',                                     reward: { items: { vtx: 1 } } },
      { id: 'w_boss3',    icon: '🏆', kind: 'gymWin',     goal: 10,     title: 'Boss Rush',          text: 'Beat 10 Gym Bosses',                                  reward: { items: { props: 1 } }, need: 'gym' },
      { id: 'w_bando10',  icon: '🏚️', kind: 'bando',      goal: 30,    title: 'Bando Baron',        text: 'Search 30 Bandos',                                   reward: { items: { iron: 1 } } },
      { id: 'w_perfect30', icon: '🎯', kind: 'perfectAny', goal: 150,    title: 'Dead Center',        text: 'Land 150 PERFECT hits in the battle ring',            reward: { items: { vtx: 1 } } },
      { id: 'w_powerhour', icon: '⚡', kind: 'catchPH',    goal: 12,     title: 'Power Hour Haul',    text: 'Catch 12 wild drones during Power Hour (Wed 6–7 PM)',              reward: { items: { stick: 1 } }, need: 'powerhour' },
      { id: 'w_catch15',  icon: '🛍️', kind: 'catchWild',  goal: 60,    title: 'Drone Hoarder',      text: 'Catch 60 wild drones',                               reward: { items: { beacon: 1 } } },
      { id: 'w_spin25',   icon: '🌀', kind: 'spin',       goal: 100,    title: 'Spin Cycle',         text: 'Spin 100 Prop-Stops',                                 reward: { items: { props: 1 } } },
      { id: 'w_field10',  icon: '🌳', kind: 'fieldWin',   goal: 40,    title: 'Field Marshal',      text: 'Win 40 Community Field battles',                     reward: { items: { iron: 1 } } },
      { id: 'w_teardown15', icon: '♻️', kind: 'teardown', goal: 60,    title: 'Salvage Crew',       text: 'Tear down 60 drones for Parts',                      reward: { items: { sciencewall: 1 } } },
      { id: 'w_beatrare5', icon: '💎', kind: 'beatRare',  goal: 25,     title: 'Trophy Hunter',      text: 'Beat 25 Rare-or-better wild drones',                  reward: { items: { vtx: 1 } }, minLvl: 11 },
      { id: 'w_items10',  icon: '🔋', kind: 'item',       goal: 35,    title: 'Pit Crew',           text: 'Use 35 items in battle',                             reward: { items: { beacon: 1 } } },
      { id: 'w_repair10', icon: '🔧', kind: 'repair',     goal: 35,    title: 'Wrench Time',        text: 'Repair drones 35 times',                             reward: { items: { iron: 1 } } }
    ],
    bonus: { id: 'w_bonus', icon: '🤖', kind: 'bonus', goal: 3, title: 'Weekly Bonus', text: 'Finish all 3 weekly challenges', reward: { encounter: true }, xp: 0 }
  },
  // t766u Pilot Board (Friends screen): cards fall off after cardDays; browsing shows a random batch from the newest fetchLimit cards.
  PILOT_BOARD: { cardDays: 7, batch: 6, fetchLimit: 60 },
  // Xmas update A: daily friend presents. 1 per friend every 24 h (server-checked), receiving is unlimited.
  // Small reward rolled on the receiver's phone from the present id: some $H + 1-2 common/uncommon items, small rare chance.
  FRIEND_PRESENT: { cooldownMs: 24 * 3600 * 1000, bux: [15, 45], itemRolls: [{ n: 1, w: 60 }, { n: 2, w: 40 }],
    itemPool: [{ k: 'lipo', w: 45 }, { k: 'glue', w: 45 }, { k: 'props', w: 4 }, { k: 'iron', w: 3 }, { k: 'vtx', w: 2 }, { k: 'stick', w: 1 }, { k: 'sciencewall', w: 0.5 }] },
  // Friend battles (async): you fight a saved copy of a friend's Battle Team. One REWARDED battle per friend every 24 h
  // (server-checked, battleSent/{me}/to/{friend}), then unlimited practice battles with no rewards. Rewards are XP and $H
  // only (no Parts, no items). Win: winXp[0] + winXp[1] * your level XP and winBux[0] + winBux[1] * level $H.
  // Loss (or forfeit) in a rewarded battle: lossXpShare of the win XP, no $H.
  FRIEND_BATTLE: { cooldownMs: 24 * 3600 * 1000, winXp: [30, 3], winBux: [50, 1], lossXpShare: 0.34 },
  // t342u: first-run Beginner Bundle. The Beginner Bag (20 slots, 70 since Dec 2026, 105 after the 50% raise) is tier 0 and is NOT on the paid BAG_LADDER
  // (18 shop tiers, prices and unlock levels stay the same). Item ids: lipo, glue (E6000), iron, beacon.
  BEGINNER_BAG: { tier: 0, level: 1, cap: 105, price: 0, name: "Beginner Bag", packColor: "#94A3B8", packAccent: "#E2E8F0", fx: "solid", tierLabel: "Beginner" },
  BEGINNER_BUNDLE: { items: { lipo: 1, glue: 2, iron: 1, beacon: 1 } },
  // Item Exchange: sell-only. Bag item -> $H. fieldShare = 1 in N small Community Fields (battle grounds) become an Exchange
  // (picked from the field's stable id only). Big Community Gyms are never converted. prices = THE price table (whole $H per item): change numbers here only.
  // Whoop Casino. fullBagPull: false = a pull is blocked while the Drone Bag is full (nothing charged), as it has always been.
  // true = a full-bag pull is allowed: if it hits a drone, the drone is held "pending" (not in the bag) behind a "Drone Bag is
  // full" pop-up (Clear Bag / Cancel); it is lost if the player spins again or leaves the casino without making room.
  // OFF until Heads confirms (his request assumed a full-bag win already happened; today the pull is refused up front).
  CASINO: { fullBagPull: false },
  EXCHANGE: {
    fieldShare: 4,
    // clusterM: Community Fields within this many metres of each other (linked through neighbours) are one cluster, and a
    // cluster keeps at most one Exchange. PROVISIONAL GUESS, waiting on Heads: 500 m = the gym-spacing distance
    // (MIN_GYM_DIST_M). The 240 m "near a Community Field" spawn radius was considered, but the generated test map has
    // about one field per ~670 m tile, so 240 m almost never groups fields. 0 turns the cluster rule off.
    clusterM: 500,
    // Balance (Heads, Dec 15): every sell price cut 30% (x0.7, rounded to tidy numbers: nearest 5 under 1000, nearest 50 from 1000 up).
    prices: { lipo: 70, glue: 105, iron: 1000, vtx: 1050, props: 1050, beacon: 1600, stick: 1750, sciencewall: 1750, giftcard: 2100, karen: 2800 }
  },
  // Store rotation (Heads, Dec 17): at the player's local midnight every clothing store spot re-rolls which store it is that
  // day (same pick for every pilot: store id + local date). The pin never moves, only the store type. weight = share of
  // stores: Infinity Loops Merch 1 : Clothing Store 3 is exactly the old "about 1 in 4 stores are Merch each day", so
  // today's stores keep their type. Permanent casinos (SPECIAL_SPOTS fixed: 'casino') and Whoop Casino stores are not part
  // of it. Holiday stores later: add { kind: '<kind>', weight: N, from: 'MM-DD', to: 'MM-DD' } (only in the rotation on
  // those dates; the new kind also needs its pin art and store screen).
  STORE_ROTATION: [
    { kind: 'merch', weight: 1 },
    { kind: 'shop', weight: 3 }
  ],
  // pt904u: fixed special map spots. Each one is a different landmark type every local calendar day (flips at the player's
  // local midnight, same for every pilot): day startDay is rotation[0], the next day rotation[1], and so on, looping.
  // Each day it is a normal landmark of that type (same pin, same screen). Shown to players within ~6 km of it.
  // The day is the player's device-local date (same as the daily Merch store shuffle), so it flips at local midnight.
  SPECIAL_SPOTS: [
    // 7332 E 63rd St, Tulsa, OK 74133 (OSM / US Census geocode). Dec 15, 2026 = Item Exchange.
    { id: 'tulsa63', lat: 36.07245, lon: -95.89451, startDay: '2026-12-15',
      rotation: ['exchange', 'propstop', 'battle', 'shop', 'gym', 'bando', 'merch', 'casino'] },
    // 5711 E 12th St, Tucson, AZ 85711 (US Census geocode). Same rotation, started 7 days earlier so Dec 15, 2026 = Whoop
    // Casino and it is always one step behind Tulsa (the two are never the same type on the same day).
    { id: 'tucson12', lat: 32.22063, lon: -110.87056, startDay: '2026-12-08',
      rotation: ['exchange', 'propstop', 'battle', 'shop', 'gym', 'bando', 'merch', 'casino'] },
    // Four permanent Whoop Casinos in a circle 150 m around the Tucson spot (N / E / S / W). fixed: 'casino' = always a
    // Whoop Casino, never part of the daily rotation.
    { id: 'tucson12n', lat: 32.221977, lon: -110.870560, fixed: 'casino' },
    { id: 'tucson12e', lat: 32.220630, lon: -110.868967, fixed: 'casino' },
    { id: 'tucson12s', lat: 32.219283, lon: -110.870560, fixed: 'casino' },
    { id: 'tucson12w', lat: 32.220630, lon: -110.872153, fixed: 'casino' },
    // Permanent Whoop Casino at 123 Daniels Crescent, Ajax, ON. icon: 'timhortons' only swaps the map pin art.
    { id: 'ajaxdaniels', lat: 43.868226, lon: -79.049787, fixed: 'casino', icon: 'timhortons' },
    // Permanent Whoop Casino at 201 Cheddington Rd, Linthicum, MD 21090 (OSM house 201 on Cheddington Road).
    { id: 'linthicumcheddington', lat: 39.216428, lon: -76.657872, fixed: 'casino' },
    // Permanent Whoop Casino at 801 Eden Court, Frederick, MD 21701 (OSM house 801 on Eden Court).
    { id: 'frederickeden', lat: 39.433700, lon: -77.392945, fixed: 'casino' },
    // Permanent Whoop Casino and permanent Item Exchange at 7332 E 63rd St, Tulsa, OK 74133 (flanking tulsa63, ~42 m E / W).
    { id: 'tulsa63casino', lat: 36.07245, lon: -95.89404, fixed: 'casino' },
    { id: 'tulsa63exchange', lat: 36.07245, lon: -95.89498, fixed: 'exchange' }
  ],
  // Permanent Raid Shops that replace an existing clothing store pin (never an extra pin, never rotates to Merch or Casino).
  // Matched by stable store id or within radiusM of (lat, lon) so it survives map refreshes and cached tiles.
  PERMANENT_RAID_SHOPS: [
    // Replaces the nearest existing clothing store to 801 Eden Court, Frederick, MD 21701 (594 m ENE, tile -9674:6572).
    { id: 'gen-xs--9674-6572', lat: 39.435310, lon: -77.386347, radiusM: 35 }
  ],
  // Balance (Heads, Dec 15): normal wild encounters only (startWildFight). Fight stats of the wild drone x these; gym bosses, NPC duels,
  // Bando ambushes and caught-drone stats are untouched. hp 1.35 and dmg 1.25 land the wild's hits-to-KO-you at ~10-11 (was ~18).
  WILD_TOUGH: { hp: 1.35, dmg: 1.25 },
  // CA-24 evolutions (player action on the drone detail screen; names/art in js/evolutions.js)
  EVOLUTION: {
    minLevel: 15,       // Pilot level needed (drones fly at pilot level)
    parts: 100,         // t319u: 100 Parts of that species spent (was 5) (walk 1 mi with it active = 1 Part; teardown = 1 Part)
    statMult: 1.3,      // evolved HP / DMG / DEF x1.30
    movePowMult: 1.25,  // Special 2 unlocks as "<move> MAX": power x1.25 (cap maxPow), +5% accuracy, + type bonus
    maxPow: 135,
    wildHpMult: 1.4,    // t387u: wild evolved drones get +40% fight HP (fight only; a caught copy keeps normal stats)
    wildMythicHpMult: 1.6, // t387u: wild Mythics get +60% fight HP (fight only)
    wildOdds: 2000      // t318u: 1 in 2000 wild spawns (species with an evo) appear already evolved
  },

  // Exact 76-pilot community roster from window.WS_PILOTS (exact spelling/case/symbols).
  PILOTS: (window.WS_PILOTS && window.WS_PILOTS.NAMES) ? window.WS_PILOTS.NAMES.slice() : [],

  WIN_LINES: ['Nice flying. Want it?', 'Good race. Want it?', 'You got me. Want it?', 'Clean lines. Want it?'],
  LOSER_LINES: ["Wow, I like it better broken, actually.","Ok, I guess you win...you gonna fix my drone....or","Totally meant to hit that gate with the battery strap.","My rates were off. Definitely the rates. Not me.","It was the wind. Inside this parking lot. Somehow.","Turtle mode was supposed to look cool, okay?","Joke's on you, I brought twelve spare props.","Pretty sure a pigeon stepped on my VTX signal.","That tree jumped right into my line, I swear.","3.2 volts per cell is basically full send, right?","Good thing my frame's zip-tied together with vibes.","Wait, that wasn't the practice pack?","I wasn't even running my good LiPos for that heat.","My goggles fogged up. Both screens. Mid-dive.","Props are overrated anyway—aerodynamics are a scam.","Hold on, let me blame my Blackbox logs real quick.","You only won because my motor bell decided to retire.","Yeah well, my crash had way better style points.","Honestly, that canopy needed a re-glue anyway.","Wait till I put fresh tri-blades on and lose faster.","Don't look at my antenna, it's supposed to bend like that.","Fine, take the W. I'm going back to the soldering iron."],
  LOSE_LINES: ['Ha! Crashed!', 'Ha! Tree got you!', 'Ha! Prop strike!', 'Ha! Failsafe!'],

  SPECIES: ['Neon Ripper 75', 'AirDuct 65', 'Carbon Viper', 'Mite', 'Grem',
    'Orangie', 'Bumblebutt', 'Turbo Tick 65', 'Cinepuff', 'Gablin', 'Spark', 'Yawti'],

  // Data-driven wild spawn table.
  SPAWN_TABLE: [
    { name: 'Neon Ripper 75', w: 1, spawnTimes: ['night', 'dusk'], timeBoost: 2.8 },
    { name: 'AirDuct 65',     w: 1, spawnWeather: ['wind', 'cloudy'], weatherBoost: 2.6 },
    { name: 'Carbon Viper', w: 1, spawnTimes: ['night'], timeBoost: 2.4 },
    { name: 'Mite', w: 1 },
    { name: 'Grem',w: 1, spawnTimes: ['dusk', 'night'], timeBoost: 2.2 },
    { name: 'Orangie', w: 1, spawnTimes: ['dawn', 'day'], timeBoost: 2.2 },
    { name: 'Bumblebutt',   w: 1, spawnTimes: ['day', 'dawn'], timeBoost: 2.5, spawnWeather: ['clear'], weatherBoost: 1.6 },
    { name: 'Turbo Tick 65',  w: 1, spawnWeather: ['wind'], weatherBoost: 2.6 },
    { name: 'Cinepuff',   w: 1, spawnWeather: ['fog', 'cloudy'], weatherBoost: 2.6 },
    { name: 'Gablin',  w: 1, spawnWeather: ['drizzle', 'rain', 'heavy_rain'], weatherBoost: 2.6 },
    { name: 'Spark',w: 1, spawnWeather: ['thunderstorm', 'rain', 'heavy_rain'], weatherBoost: 3.0 },
    { name: 'Yawti',    w: 1, spawnWeather: ['snow', 'fog'], weatherBoost: 3.5 }
  ],

  WHOOP_COLORS: [
    { duct: '#38BDF8', ductShade: '#0284C7', body: '#FF7A45', bodyHi: '#FFB38A', prop: '#4ADE80', eye: '#38BDF8' },
    { duct: '#4ADE80', ductShade: '#15803D', body: '#0EA5E9', bodyHi: '#7DD3FC', prop: '#FACC15', eye: '#4ADE80' },
    { duct: '#F472B6', ductShade: '#BE185D', body: '#8B5CF6', bodyHi: '#C4B5FD', prop: '#38BDF8', eye: '#F472B6' },
    { duct: '#FACC15', ductShade: '#CA8A04', body: '#EF4444', bodyHi: '#FCA5A5', prop: '#38BDF8', eye: '#FACC15' },
    { duct: '#FB923C', ductShade: '#C2410C', body: '#14B8A6', bodyHi: '#5EEAD4', prop: '#FACC15', eye: '#FB923C' },
    { duct: '#A78BFA', ductShade: '#6D28D9', body: '#EC4899', bodyHi: '#F9A8D4', prop: '#4ADE80', eye: '#A78BFA' }
  ],

  RARITY: [
    { id: 'common', label: 'Common', w: 55, m: 1.0, price: 40 },
    { id: 'uncommon', label: 'Uncommon', w: 28, m: 1.1, price: 80 },
    { id: 'rare', label: 'Rare', w: 12, m: 1.22, price: 150 },
    { id: 'epic', label: 'Epic', w: 4, m: 1.35, price: 260 },
    { id: 'mythic', label: '90%-Mythic', w: 1, m: 1.5, price: 450 }
  ],

  // Region-locked drones: Screagle #102 only in the USA (incl. Alaska + Hawaii), Flannelbeaver #103 only in Canada. Country comes from the
  // offline outlines in region.js. Both are rare, never evolve, and are as common as one other rare species. See game.js regionRareSwap.
  REGION_DRONES: { byCountry: { US: 102, CA: 103 } },

  // v0.9.5 spawn & progression balance across the dex (#001-#098, + Mythics #099 Iso and #100 Invertix).
  SPAWN_BALANCE: {
    bucketMinutes: 10,          // 10-min respawn window (CA-23; was 18 in CA-17; per-window cell density unchanged)
    cellZeroCutoff: 0.936,      // t324u: ~0.164 spawns/cell avg (~8.0 in 7x7 grid, clustered); was 0.946 (~0.138, ~6.8) = +19%
    cellSingleCutoff: 0.957,    // 2.1% lone single, 2.9% patch of 3, 1.4% patch of 4 (was 1.8 / 2.4 / 1.2; was 0.964)
    cellPatch3Cutoff: 0.986,    // (was 0.988). Per-spawn species/tier/mythic/evo odds unchanged; only how many cells roll a spawn
    patchMinRadiusM: 28,
    patchMaxRadiusM: 58,
    supercellKeepRatio: 0.58,   // regional rotation per 10-min window
    tiers: {
      common:   { weight: 10.0, minLvl: 1 },
      uncommon: { weight: 2.3,  minLvl: 4 },
      rare:     { weight: 0.78, minLvl: 11 },
      epic:     { weight: 0.68, minLvl: 15 },
      mythic:   { weight: 0.04, minLvl: 20 }   // t333u: was 0.80; mythics now ~1 in 3000 wild drones (shiny is 1 in 4096)
    },
    starterMinLvl: 10,
    starterFactor: 0.25,
    parkBoost: 1.8,
    poiBufferM: 28,
    droneBufferM: 24,
    poiMaxDistM: 76,
    poiSpawnRolls: {
      gym:      { max: 2, p1: 0.92, p2: 0.55 },
      battle:   { max: 2, p1: 0.88, p2: 0.45 },
      bando:    { max: 2, p1: 0.88, p2: 0.45 },
      propstop: { max: 2, p1: 0.82, p2: 0.35 },
      shop:     { max: 2, p1: 0.78, p2: 0.30 }
    },
    minLvlByNum: {
      // #001-#050
      17: 4, 24: 5, 32: 7, 36: 8, 41: 9, 46: 11, 47: 12,
      5: 4, 6: 4, 8: 5, 19: 8, 20: 9, 22: 7, 27: 6, 28: 7, 37: 10, 42: 11, 44: 12, 48: 14,
      11: 12, 13: 15, 14: 11, 16: 12, 21: 15, 23: 13, 33: 11, 35: 16, 38: 11, 43: 13, 49: 14,
      9: 15, 12: 16, 18: 17, 25: 15, 29: 16, 30: 18, 34: 16, 39: 18, 40: 19, 45: 19, 50: 20,
      15: 20,
      // #051-#098
      53: 1, 54: 2, 55: 3, 63: 3, 64: 4, 65: 5, 66: 6, 71: 2, 73: 4, 74: 7, 81: 5, 82: 8, 83: 9, 90: 6, 91: 10, 92: 11,
      51: 4, 56: 5, 57: 6, 61: 5, 67: 7, 68: 9, 72: 8, 75: 10, 76: 11, 84: 8, 85: 12, 86: 13, 93: 11, 94: 14,
      52: 11, 58: 12, 59: 13, 62: 12, 69: 14, 77: 13, 78: 15, 87: 14, 88: 16, 95: 14, 96: 15,
      60: 18, 70: 19, 79: 17, 80: 20, 89: 18, 97: 17, 98: 19,
      // #099 Iso + #100 Invertix (Mythics, b46/b47): same Lv.20 gate as Infinity. Iso: fog/overcast only; Invertix: night only
      99: 20, 100: 20,
      // #104-#128 (Gen 2): gates follow Gen 1's spread for the same rarity. #128 Galaxion (Mythic): Lv.20 like the other Mythics
      104: 1, 105: 1, 106: 2, 108: 4, 109: 5, 115: 7, 116: 8, 126: 11,
      107: 4, 111: 5, 112: 7, 113: 8, 118: 10, 127: 12,
      114: 11, 117: 12, 119: 13, 120: 14, 121: 15,
      110: 15, 122: 16, 123: 17, 124: 18, 125: 19, 128: 20,
      // #129-#131 (cosmic Legendaries, Mythic tier): Lv.20 like every Mythic
      129: 20, 130: 20, 131: 20
    },
    onlyTimesByNum: [19],
    parkBiomeByNum: [5, 13, 17, 27, 28, 31, 32, 34, 38, 39, 46, 47, 54, 57, 64, 67, 71, 73, 75, 76, 77, 82, 91, 94]
  },

  CLERK_LINES: [
    "Fresh fits just dropped. Try a varsity jacket or pilot shades.",
    "Boss gear stays exclusive — beat the Gym Leaders to unlock theirs.",
    "Looking sharp on the sticks starts with the right hoodie.",
    "First Drone Bag is one hundred forty-three slots. Hit level five, then talk to me.",
    "Racks rotate every three hours — swing by later for new styles.",
    "Buy what you like once and keep it forever in Customize Pilot."
  ],

  CLOTHES_DEFAULTS: [
    'top:pullover_hoodie', 'bottom:jeans', 'shoe:sneakers',
    'hat:none', 'hat:cap_fwd', 'pack:none', 'pack:default',
    'eyewear:none', 'acc:fpvGoggles'
  ],

  CLOTHES_CATALOG: [
    { key: 'top:tee',            slot: 'top',     id: 'tee',            cat: 'Top',       name: 'Crew Tee',       price: 65,  desc: 'Lightweight everyday crewneck tee.' },
    { key: 'top:flannel',        slot: 'top',     id: 'flannel',        cat: 'Top',       name: 'Plaid Flannel',  price: 95,  desc: 'Soft brushed button-up field flannel.' },
    { key: 'top:zip_hoodie',     slot: 'top',     id: 'zip_hoodie',     cat: 'Top',       name: 'Zip Hoodie',     price: 110, desc: 'Full-zip fleece hoodie for chilly sessions.' },
    { key: 'top:jersey',         slot: 'top',     id: 'jersey',         cat: 'Top',       name: 'Flight Jersey',  price: 125, desc: 'Breathable race-day team jersey.' },
    { key: 'top:windbreaker',    slot: 'top',     id: 'windbreaker',    cat: 'Top',       name: 'Windbreaker',    price: 145, desc: 'Weather-ready FPV flight shell.' },
    { key: 'top:varsity',        slot: 'top',     id: 'varsity',        cat: 'Top',       name: 'Varsity Jacket', price: 175, desc: 'Classic contrast-sleeve pilot jacket.' },

    { key: 'bottom:shorts',         slot: 'bottom', id: 'shorts',         cat: 'Bottom', name: 'Shorts',         price: 60,  desc: 'Breezy warm-weather park shorts.' },
    { key: 'bottom:joggers',        slot: 'bottom', id: 'joggers',        cat: 'Bottom', name: 'Joggers',        price: 85,  desc: 'Tapered fleece track joggers.' },
    { key: 'bottom:skirt_leggings', slot: 'bottom', id: 'skirt_leggings', cat: 'Bottom', name: 'Skirt Leggings', price: 95,  desc: 'Sporty layered skirt & leggings (Female).' },
    { key: 'bottom:cargo',          slot: 'bottom', id: 'cargo',          cat: 'Bottom', name: 'Cargo Pants',    price: 105, desc: 'Multi-pocket bando pants for spare props.' },

    { key: 'shoe:slipons',       slot: 'shoe',    id: 'slipons',        cat: 'Footwear',  name: 'Slip-Ons',       price: 60,  desc: 'Easy canvas slip-on kicks.' },
    { key: 'shoe:hightops',      slot: 'shoe',    id: 'hightops',       cat: 'Footwear',  name: 'High-Tops',      price: 95,  desc: 'Padded street high-top sneakers.' },
    { key: 'shoe:boots',         slot: 'shoe',    id: 'boots',          cat: 'Footwear',  name: 'Field Boots',    price: 130, desc: 'Rugged boots for wet grass & concrete.' },

    { key: 'hat:cap_back',       slot: 'hat',     id: 'cap_back',       cat: 'Hat',       name: 'Backwards Cap',  price: 70,  desc: 'Reversed snapback built for goggle straps.' },
    { key: 'hat:beanie',         slot: 'hat',     id: 'beanie',         cat: 'Hat',       name: 'Knit Beanie',    price: 80,  desc: 'Warm ribbed beanie for dawn rippers.' },
    { key: 'hat:bush',           slot: 'hat',     id: 'bush',           cat: 'Hat',       name: 'Field Hat',      price: 115, desc: 'Wide-brim sun hat for sunny flying fields.' },

    // t239u/t247u: Infinity Loops & 90%er merch: only sold at Infinity Loops Merch stores (merch: true)
    { key: 'top:merch_stickerbomb', slot: 'top', id: 'merch_stickerbomb', cat: 'Merch', merch: true, name: 'Stickerbomb Hoodie',      price: 260, desc: 'Charcoal hoodie covered in stickers: Infinity Loops, whoops, props, goggles and stars.' },
    { key: 'top:merch_il_tee',      slot: 'top', id: 'merch_il_tee',      cat: 'Merch', merch: true, name: 'Infinity Loops Tee',      price: 120, desc: 'Midnight tee with the Infinity Loops mark on the chest and a big back print.' },
    { key: 'top:merch_90_hoodie',   slot: 'top', id: 'merch_90_hoodie',   cat: 'Merch', merch: true, name: '90%er Hoodie',            price: 220, desc: 'Black hoodie with the red 90%er mark and 90 PERCENTERS across the back.' },
    { key: 'top:merch_90_tee',      slot: 'top', id: 'merch_90_tee',      cat: 'Merch', merch: true, name: '90%er Tee',               price: 110, desc: 'Red tee with the black 90%er mark front and back.' },
    { key: 'hat:merch_il_snapback', slot: 'hat', id: 'merch_il_snapback', cat: 'Merch', merch: true, name: 'Infinity Loops Snapback', price: 110, desc: 'Black snapback with the Infinity Loops mark on the front.' },

    // Xmas update I: winter styles, only in clothing-store stock while XMAS_EVENT is on (each store adds 1 per day).
    // Store icons: img/items/clothing/<slot>_<id>.webp (from art-src/xmas/clothing). Never the Santa Hat (boss-only).
    { key: 'top:hoodie_snowflake', slot: 'top', id: 'hoodie_snowflake', cat: 'Winter', xmas: true, name: 'Snowflake Hoodie', price: 150, desc: 'Navy knit-look hoodie with a big white snowflake.' },
    { key: 'top:tee_xmastree',     slot: 'top', id: 'tee_xmastree',     cat: 'Winter', xmas: true, name: 'Xmas Tree Tee',    price: 90,  desc: 'Red holiday tee with a decorated Xmas tree.' },
    { key: 'hat:beanie_snowflake', slot: 'hat', id: 'beanie_snowflake', cat: 'Winter', xmas: true, name: 'Snowflake Beanie', price: 85,  desc: 'Cozy maroon beanie with a white snowflake.' },

    { key: 'eyewear:round_glasses',  slot: 'eyewear', id: 'round_glasses',  cat: 'Eyewear', name: 'Round Glasses',  price: 75,  desc: 'Wire-frame round pilot glasses.' },
    { key: 'eyewear:square_glasses', slot: 'eyewear', id: 'square_glasses', cat: 'Eyewear', name: 'Square Glasses', price: 80,  desc: 'Sharp rectangular bench glasses.' },
    { key: 'eyewear:shades',         slot: 'eyewear', id: 'shades',         cat: 'Eyewear', name: 'Pilot Shades',   price: 120, desc: 'Tinted outdoor sun shades.' },

    { key: 'acc:noseRing',       slot: 'acc',     id: 'noseRing',       cat: 'Gear',      name: 'Nose Ring',      price: 65,  desc: 'Minimalist metallic nose ring.' },
    { key: 'acc:headphones',     slot: 'acc',     id: 'headphones',     cat: 'Gear',      name: 'Headphones',     price: 135, desc: 'Over-ear wireless studio headphones.' },
    { key: 'acc:neckGoggles',    slot: 'acc',     id: 'neckGoggles',    cat: 'Gear',      name: 'Neck Goggles',   price: 150, desc: 'Spare FPV goggles slung around your neck.' },

    // Field Gauntlet first-clear reward (pt898u): never sold (reward: true keeps it out of every store), front view only.
    { key: 'hat:whoop_champ_snapback', slot: 'hat', id: 'whoop_champ_snapback', cat: 'Hat', reward: true, name: 'Whoop Champ Snapback', price: 0, desc: 'Race-day snapback with a checkered band and a whoop patch. Earned by clearing the Field Gauntlet.' },
    // NWC-EVENT (KEEP: CLOTHES_CATALOG entries for the 10 event items (nwc:true), until the closing ]. Earned items must keep their names, icons and layers. Their price 0 or pop-up shop only; item.nwc keeps them out of regular stores)
    // Northeast Whoop Champs 2027 (front-only). Raid drops + Champs Tee in the pop-up shop.
    { key: 'top:nwc_jersey',      slot: 'top',     id: 'nwc_jersey',      cat: 'NWC', nwc: true, name: 'weBLEED Jersey',       price: 0,   desc: 'Official weBLEEDfpv race jersey. Raid drop during Northeast Whoop Champs.' },
    { key: 'top:nwc_champs_tee',  slot: 'top',     id: 'nwc_champs_tee',  cat: 'NWC', nwc: true, tintable: true, name: 'Champs Tee', price: 120, desc: 'Official Northeast Whoop Champs tee. Buying it unlocks a fabric color picker (default Sky Blue). Navy print stays; light print on dark fabrics.' },
    { key: 'hat:nwc_bucket',      slot: 'hat',     id: 'nwc_bucket',      cat: 'NWC', nwc: true, name: 'Champs Bucket Hat',    price: 0,   desc: 'Short weBLEED bucket hat. Raid drop during Northeast Whoop Champs.' },
    { key: 'shoe:crocs',          slot: 'shoe',    id: 'crocs',           cat: 'NWC', nwc: true, name: 'Red Crocs',            price: 0,   desc: "Heads' red Crocs. Raid drop during Northeast Whoop Champs." },
    { key: 'eyewear:nwc_shades',  slot: 'eyewear', id: 'nwc_shades',      cat: 'NWC', nwc: true, name: 'Mascot Shades',        price: 0,   desc: 'WeBleedMan mascot shades. Raid drop during Northeast Whoop Champs.' },
    { key: 'acc:foamFinger',      slot: 'acc',     id: 'foamFinger',      cat: 'NWC', nwc: true, name: 'Foam Finger',          price: 0,   desc: "We're #1 foam finger. Raid drop during Northeast Whoop Champs." },
    { key: 'top:nwc_hoodie',      slot: 'top',     id: 'nwc_hoodie',      cat: 'NWC', nwc: true, name: 'WeBleed Hoodie',       price: 220, desc: 'Navy pullover with the full weBLEEDfpv logo on the chest and a red hem. Pop-up shop only.' },
    { key: 'hat:nwc_cap',         slot: 'hat',     id: 'nwc_cap',         cat: 'NWC', nwc: true, name: 'WeBleed Cap',          price: 110, desc: 'Red snapback with a blood-drop mark on the front. Pop-up shop only.' },
    { key: 'acc:nwcSocks',        slot: 'acc',     id: 'nwcSocks',        cat: 'NWC', nwc: true, name: 'WeBleed Socks',        price: 70,  desc: 'Red crew socks with a navy cuff and a small blood-drop mark. Pop-up shop only.' },
    { key: 'acc:nwcSweatband',    slot: 'acc',     id: 'nwcSweatband',    cat: 'NWC', nwc: true, name: 'WeBleed Sweatband',    price: 55,  desc: 'Red forehead sweatband with a blood-drop mark. Pop-up shop only.' }
  ],

  ITEMS: {
    props: { name: 'Prop Set', icon: 'props', img: 'img/items/props.webp', p: '#22C55E', a: '#0EA5E9', rarity: 'rare', desc: 'Rare key: spend 3 sets to start a Gym Leader boss fight.', price: 180 },
    lipo:  { name: 'LiPo', icon: 'pack', img: 'img/items/lipo.webp', p: '#38BDF8', a: '#FF7A45', rarity: 'common', desc: '2× DMG & DEF for 3 turns. Expires when the fight ends.', price: 60 },
    glue:  { name: 'E6000 Glue', icon: 'glue', img: 'img/items/glue.webp', p: '#F59E0B', a: '#F59E0B', rarity: 'uncommon', desc: 'Restore half of max HP. One-time use.', price: 45 },
    iron:  { name: 'Soldering Iron', icon: 'iron', img: 'img/items/iron.webp', p: '#0EA5E9', a: '#F59E0B', rarity: 'rare', desc: 'Full heal to max HP, even from 0. One-time use.', price: 250 },
    vtx:   { name: 'VTX Interruptor', icon: 'vtxint', img: 'img/items/vtx.webp', p: '#A21CAF', a: '#F5D0FE', rarity: 'rare', desc: 'Stun the enemy for 3 turns. Max 1 per fight.', price: 400 },
    beacon:{ name: 'Beacon', icon: 'beacon', img: 'img/items/beacon.webp', p: '#4ADE80', a: '#22C55E', rarity: 'rare', desc: 'Attracts 3× more drones around you for 30 min. Follows as you move (local only).', price: 0 },
    // Xmas update L: one-use teardown booster. TODO art: img/items/science_wall.webp (until it exists the icon falls back
    // to img/items/TODO_science_wall_placeholder.webp).
    sciencewall: { name: 'Science Wall', icon: 'sciencewall', img: 'img/items/science_wall.webp', imgFallback: 'img/items/TODO_science_wall_placeholder.webp', p: '#0EA5E9', a: '#F97316', rarity: 'rare', desc: 'One use: pick a drone to tear down into 10 of its Parts instead of 1. Team, locked, active and starter drones are safe.', price: 0 },
    stick: { name: 'Stick Time', icon: 'stick', img: 'img/items/stick_time.webp', p: '#3B82F6', a: '#94A3B8', rarity: 'rare', desc: 'Doubles all XP you earn for 30 min. Using another while active adds 30 more min.', price: 0 },
    giftcard: { name: 'GoodBang GiftCard', icon: 'giftcard', img: 'img/items/giftcard.webp', p: '#F97316', a: '#3B82F6', rarity: 'rare', desc: 'Sends away for a drone from GoodBang. 1 uncommon-to-epic drone arrives 24 hours later (shiny possible).', price: 0 },
    karen: { name: 'Karen', icon: 'karen', img: 'img/items/karen.webp', p: '#FACC15', a: '#111827', rarity: 'ultra', desc: 'Calls the police on the enemy drone: removes half its current HP. Max 1 per fight.', price: 0 }
  },
  // Achievements (t258u). stat = what is counted (see achStat() in game.js), goal = target. Distances are km.
  // Rewards: XP + items, rarer items for harder ones. No drones, no Mythics.
  ACHIEVEMENTS: [
    { id: 'walk1',     name: 'Hop, Skip and a Jump',            stat: 'km',         goal: 1,   text: 'Walk 1 km (0.6 mi)',                     reward: { xp: 40,   items: { glue: 1, lipo: 1 } } },
    { id: 'walk5',     name: "He's Going The Distance",         stat: 'km',         goal: 5,   text: 'Walk 5 km (3.1 mi)',                     reward: { xp: 100,  items: { glue: 2, lipo: 1 } } },
    { id: 'walk25',    name: 'Walk, Forest! WALK!',             stat: 'km',         goal: 25,  text: 'Walk 25 km (15.5 mi)',                   reward: { xp: 250,  items: { iron: 1, glue: 2 } } },
    { id: 'walk100',   name: "These Boots Are Made For Walkin'", stat: 'km',        goal: 100, text: 'Walk 100 km (62 mi)',                    reward: { xp: 600,  items: { beacon: 1, iron: 1 } } },
    { id: 'walk250',   name: 'Sweaty Is My Middle Name',        stat: 'km',         goal: 250, text: 'Walk 250 km (155 mi)',                   reward: { xp: 1200, items: { karen: 1, beacon: 1 } } },
    { id: 'hemmingson', name: 'That Guy is EVERYWHERE!',        stat: 'hemmingson', goal: 1,   text: 'Meet HemmingsonFPV in a battle',         reward: { xp: 75,   items: { vtx: 1 } } },
    { id: 'blinker',   name: 'Blinker Time',                    stat: 'wildBeacons', goal: 1,  text: 'Find a Beacon in the wild (gifts don\'t count)', reward: { xp: 150, items: { iron: 1 } } },
    { id: 'evolve',    name: 'All Grown Up',                    stat: 'evolves',    goal: 1,   text: 'Evolve a drone',                          reward: { xp: 300,  items: { beacon: 1, glue: 1 } } },
    { id: 'catch1',    name: 'Shut Up and Take My $H',          stat: 'catches',    goal: 1,   text: 'Buy your first drone from a wild pilot',  reward: { xp: 40,   items: { glue: 2 } } },
    { id: 'dex15',     name: 'Dex-terity',                      stat: 'dexOwned',   goal: 15,  text: 'Register 15 owned WhoopDex entries (evolved forms count)',      reward: { xp: 250,  items: { iron: 1, lipo: 2 } } },
    { id: 'gym1',      name: 'Gym Rat',                         stat: 'bossWins',   goal: 1,   text: 'Beat a Gym Boss',                         reward: { xp: 150,  items: { props: 1, lipo: 1 } } },
    { id: 'gym10',     name: 'Do You Even Lift, Bro?',          stat: 'bossWins',   goal: 10,  text: 'Beat 10 Gym Bosses',                      reward: { xp: 500,  items: { karen: 1, props: 1 } } },
    { id: 'spin25',    name: 'Spin Doctor',                     stat: 'spins',      goal: 25,  text: 'Spin 25 Prop-Stops',                      reward: { xp: 120,  items: { lipo: 2, glue: 1 } } },
    { id: 'bando10',   name: 'Bando Bandit',                    stat: 'bandoSearches', goal: 10, text: 'Search 10 Bandos',                      reward: { xp: 150,  items: { vtx: 1, glue: 1 } } },
    { id: 'karen',     name: 'Let Me Speak To Your Manager',    stat: 'karenCalls', goal: 1,   text: 'Call Karen on a drone in battle',         reward: { xp: 100,  items: { iron: 1 } } },
    { id: 'merch',     name: 'Dressed To Loop',                 stat: 'merchBuys',  goal: 1,   text: 'Buy something at an Infinity Loops Merch store', reward: { xp: 80, items: { lipo: 2 } } },
    { id: 'field10',   name: 'Field Day',                       stat: 'parkWins',   goal: 10,  text: 'Win 10 Community Field battles',          reward: { xp: 200,  items: { iron: 1, lipo: 1 } } },
    { id: 'wins50',    name: 'Winner Winner Whoop Dinner',      stat: 'wins',       goal: 50,  text: 'Win 50 battles',                          reward: { xp: 300,  items: { iron: 1, vtx: 1 } } },
    { id: 'streak10',  name: 'Hot Props',                       stat: 'bestStreak', goal: 10,  text: 'Win 10 battles in a row',                 reward: { xp: 250,  items: { beacon: 1 } } },
    { id: 'shiny',     name: 'Shiny Happy People',              stat: 'shinies',    goal: 1,   text: 'Own a shiny drone',                       reward: { xp: 200,  items: { iron: 1, vtx: 1 } } },
    { id: 'lvl25',     name: 'Level Headed',                    stat: 'level',      goal: 25,  text: 'Reach Pilot Lv.25',                       reward: { xp: 400,  items: { karen: 1, props: 1 } } },
    // Xmas update B: first Robot Lady reward (counts journal.robotLady, so pilots who already met her get it on update)
    { id: 'majoraward', name: "It's a major award!",            stat: 'robotLady',  goal: 1,   text: 'Take a reward from the Robot Lady',       reward: { xp: 250,  items: { lipo: 1, glue: 1 } } },
    // Xmas update J: teardowns counted from this update on (journal.teardowns; no older counter existed)
    // MULTIPROPS: unlocks on the first win against him (stat 'multiprops' = 1 once his badge is earned)
    { id: 'multiprops', name: 'Who the hell was that?',          stat: 'multiprops', goal: 1,   text: 'Finding the long lost Infinity Loops member', reward: { xp: 150,  items: { props: 1, lipo: 1 } } },
    // SKITTLES: unlocks on the first win against him (stat 'skittles' = 1 once his badge is earned)
    { id: 'skittles', name: 'Taste the Rainbow',                  stat: 'skittles', goal: 1,   text: 'Beat Skittles', reward: { xp: 150,  items: { props: 1, lipo: 1 } } },
    { id: 'sciencewaller', name: 'Science Waller',              stat: 'teardowns',  goal: 5000, text: 'Tear down 5,000 drones',                 reward: { xp: 2500, items: { karen: 1, beacon: 1, iron: 2 } } },
    // pt831u: lifetime $H spent on Whoop Casino pulls (save.casino.spent, counted from this update on)
    { id: 'bigspender', name: 'Big Spender',                       stat: 'casinoSpent', goal: 1000000, text: 'Spend $H 1,000,000 at the Whoop Casino', reward: { xp: 1200, items: { karen: 1, beacon: 1 } } },
    // New achievements (Dex, Shinies, Evolutions, Bosses, Bandos and walking, Casino, Weather and time, Region, FPV jokes). goalDyn = the goal follows the game (see achGoal() in game.js).
    { id: 'dex30', name: 'Pocket Full of Props', stat: 'dexSpecies', goal: 30, text: 'Own 30 different drone species in the WhoopDex', reward: { xp: 400, items: { iron: 1, lipo: 2 } } },
    { id: 'dex65', name: 'Halfway to Whoopville', stat: 'dexSpecies', goal: 65, text: 'Own 65 different drone species in the WhoopDex', reward: { xp: 800, items: { beacon: 1, iron: 2 } } },
    { id: 'dex100', name: 'Dexterity', stat: 'dexSpecies', goal: 100, text: 'Own 100 different drone species in the WhoopDex', reward: { xp: 1500, items: { karen: 1, beacon: 1, iron: 2 } } },
    { id: 'dexall', name: "Gotta Fly 'Em All", stat: 'dexAll', goal: 102, goalDyn: 'dexAll', text: 'Own every drone species in the WhoopDex', reward: { xp: 3000, items: { sciencewall: 1, stick: 1, karen: 1 } } },
    // New achievements (Shinies)
    { id: 'shiny5', name: 'Glint in the Eye', stat: 'shinies', goal: 5, text: 'Own 5 different shiny drones', reward: { xp: 600, items: { karen: 1, props: 1 } } },
    { id: 'shiny25', name: 'Chrome Dome', stat: 'shinies', goal: 25, text: 'Own 25 different shiny drones', reward: { xp: 2000, items: { karen: 1, beacon: 2, iron: 2 } } },
    { id: 'shinyf', name: 'Shiny Female Bingo', stat: 'shinyFemale', goal: 1, text: 'Get a shiny female drone', reward: { xp: 300, items: { beacon: 1, lipo: 1 } } },
    // New achievements (Evolutions)
    { id: 'evolve10', name: 'Glow Up', stat: 'evolves', goal: 10, text: 'Evolve 10 drones', reward: { xp: 500, items: { beacon: 1, iron: 1 } } },
    { id: 'evotypes', name: 'Full Send Family', stat: 'evoTypes', goal: 10, goalDyn: 'evoTypes', text: 'Evolve a drone of every type', reward: { xp: 1200, items: { karen: 1, beacon: 1 } } },
    { id: 'evoshiny', name: 'Evolved Shiny', stat: 'evoShiny', goal: 1, text: 'Evolve a shiny drone', reward: { xp: 600, items: { iron: 1, beacon: 1 } } },
    // New achievements (Bosses)
    { id: 'allbosses', name: 'Badge Collector', stat: 'bossAll', goal: 13, goalDyn: 'bossAll', text: 'Beat every Gym Boss', reward: { xp: 2000, items: { karen: 1, beacon: 1, iron: 2 } } },
    { id: 'gym50', name: 'Gym Membership', stat: 'bossWins', goal: 50, text: 'Beat 50 Gym Bosses', reward: { xp: 1200, items: { karen: 1, props: 2 } } },
    { id: 'duodown', name: 'Duo Down', stat: 'duoWins', goal: 1, text: 'Beat Team Infinity Loops', reward: { xp: 300, items: { props: 1, lipo: 1 } } },
    // New achievements (Bandos and walking)
    { id: 'bando100', name: 'Urban Explorer', stat: 'bandoSearches', goal: 100, text: 'Search 100 Bandos', reward: { xp: 500, items: { vtx: 1, beacon: 1 } } },
    { id: 'ambush25', name: 'Ambush Survivor', stat: 'ambushWins', goal: 25, text: 'Win 25 Bando Ambushes', reward: { xp: 600, items: { iron: 1, vtx: 2 } } },
    { id: 'walk500', name: 'Battery Sag', stat: 'km', goal: 500, text: 'Walk 500 km (311 mi)', reward: { xp: 2000, items: { karen: 1, beacon: 2 } } },
    { id: 'walkparts100', name: 'Buddy Walker', stat: 'walkParts', goal: 100, text: 'Earn 100 Parts from walking', reward: { xp: 500, items: { iron: 1, glue: 2 } } },
    // New achievements (Casino)
    { id: 'cherry', name: 'Cherry Picker', stat: 'casinoCherries', goal: 1, text: 'Line up 3 cherries at the Whoop Casino', reward: { xp: 200, items: { lipo: 2, glue: 1 } } },
    { id: 'jackpot', name: 'Jackpot Jockey', stat: 'casinoJackpots', goal: 1, text: 'Hit the jackpot: 3 large coins at the Whoop Casino', reward: { xp: 500, items: { beacon: 1, vtx: 1 } } },
    { id: 'house100', name: 'House Always Wins', stat: 'casinoNoDrone', goal: 100, text: 'Pull the Whoop Casino 100 times without winning a drone', reward: { xp: 400, items: { iron: 1, lipo: 1 } } },
    // New achievements (Weather and time)
    { id: 'storm', name: 'Storm Chaser', stat: 'stormCatches', goal: 1, text: 'Buy a drone from a wild pilot in the rain or a storm', reward: { xp: 150, items: { iron: 1, glue: 1 } } },
    { id: 'fog', name: 'Fog of War', stat: 'fogCatches', goal: 1, text: 'Buy a drone from a wild pilot in the fog', reward: { xp: 200, items: { iron: 1, lipo: 1 } } },
    { id: 'nightowl', name: 'Night Owl', stat: 'nightCatches', goal: 1, text: 'Buy a drone from a wild pilot at 3 AM', reward: { xp: 200, items: { vtx: 1, glue: 1 } } },
    { id: 'snowday', name: 'Snow Day', stat: 'snowCatches', goal: 1, text: 'Buy a drone from a wild pilot in the snow', reward: { xp: 200, items: { iron: 1, lipo: 1 } } },
    // New achievements (Region)
    { id: 'patriot', name: 'Patriot', stat: 'screagle', goal: 1, text: 'Catch Screagle', reward: { xp: 250, items: { iron: 1, vtx: 1 } } },
    { id: 'hoser', name: 'Hoser', stat: 'flannelbeaver', goal: 1, text: 'Catch Flannelbeaver', reward: { xp: 250, items: { iron: 1, vtx: 1 } } },
    // New achievements (FPV jokes)
    { id: 'turtle50', name: 'Turtle Mode', stat: 'flees', goal: 50, text: 'Flee from 50 battles', reward: { xp: 200, items: { glue: 2, lipo: 1 } } },
    { id: 'yardsale', name: 'Yard Sale', stat: 'bestTeardownDay', goal: 100, text: 'Tear down 100 drones in one day', reward: { xp: 400, items: { props: 1, beacon: 1 } } },
    { id: 'zip500', name: 'Zip-Tie Engineer', stat: 'repairs', goal: 500, text: 'Repair your drones 500 times', reward: { xp: 500, items: { iron: 2, glue: 3 } } },
    { id: 'blackbox', name: 'Blackbox Says Otherwise', stat: 'fullHpLosses', goal: 1, text: 'Lose a battle after starting it with a full-HP team', reward: { xp: 150, items: { iron: 1 } } },
    { id: 'propstrike', name: 'Prop Strike', stat: 'bestRingMiss', goal: 3, text: 'Miss 3 times in a row on the battle ring', reward: { xp: 100, items: { glue: 1, lipo: 1 } } }
  ],
  // 1.0.0 notes, kept for reference. Players wiped on their first 1.0.x launch (coming from 0.9.x) see these
  // after the 1.0.1 notes, so they still get the full 1.0 rundown.

  // NWC-EVENT (REMOVE: event config. enabled, venue, startMs/endMs, joinM/ringM, fightMs, intervalMs, redWildOdds, species. Removed together with nwc.js; Date.parse of LIVE_END is also duplicated in player.js NWC_START_MS fallback and nwc.js LIVE_START/LIVE_END)
  NWC_EVENT: {
    enabled: true,
    // NWC-EVENT (KEEP until the event is cleared to go live): HARD OFF SWITCH. true = Northeast Whoop Champs stays dormant and hidden on every channel,
    // whatever the date, clock or test preview says. Flip to false (this one line) to let the date/test gates work again. Smokes may set it false in-test.
    hardOff: true,
    name: 'Northeast Whoop Champs 2027',
    venue: { lat: 43.02852, lon: -76.01872, name: 'The Craftsman Inn', city: 'Fayetteville, NY' },
    startMs: Date.parse('2027-03-05T00:00:00-05:00'),
    endMs: Date.parse('2027-03-08T00:00:00-05:00'),
    joinM: 300,
    ringM: 1000,
    fightMs: 25 * 60 * 1000,
    intervalMs: 2 * 60 * 60 * 1000,
    redWildOdds: 200,
    species: [16, 26, 29, 101]
  },
  PATCH_NOTES_1_0_0: {
    version: '1.0.0',
    sections: [
      { icon: '🚀', title: 'Whoop Scout 1.0 is here!', bullets: [
        'Thank you, 90 Percenters! This is the biggest update yet: evolutions, Mythics, Achievements, Friends, Trading, Infinity Loops Merch and a whole lot more.',
        'This update starts you on a fresh character. Your previous save will not carry over, so Friends and Trading begin on a clean bag.',
        'This should be the last time that happens. A reset like this won\'t be a common thing.',
        'Everything below is new since the last update. Go fly!'
      ] },
      { icon: '✨', title: 'Evolutions', bullets: [
        'Your whoops can evolve! Reach Pilot Lv.15 and collect 100 Parts of that drone. The Evolve button on its page fills up as you go and lights up at 100/100.',
        'Evolved whoops get new art, a new name, +30% HP, damage and defense, and their locked Special turns into a powered-up MAX move.',
        'Some evolved forms are ground crawlers and don\'t hover anymore. Gym aces show up evolved too.',
        'Every evolved form has its own WhoopDex entry right after its base drone. The Dex now has 197 entries to fill!',
        'Once in a very long while, a wild drone shows up already evolved. They hit hard and take a lot to knock down, but the best way to get a strong evolution is still to grow your own.',
        'Evolved drones look a little bigger out on the map, so you can spot them.'
      ] },
      { icon: '❓', title: 'Mythic Sightings', bullets: [
        'Three Mythics now roam the wild, and only Lv.20+ pilots will ever see them.',
        'One shows up at golden hour. One haunts the fog and never skips leg day. One only comes out after dark and never flies right side up.',
        'Mythics are very rare and tough to put down, and they look bigger on the map. Good luck out there.'
      ] },
      { icon: '🏆', title: 'Achievements', bullets: [
        '21 Achievements to earn, from your first walk to beating 10 Gym Bosses, evolving a drone and finding a shiny.',
        'Each one pays out XP and items. Open the Achievements screen to see your progress.'
      ] },
      { icon: '👥', title: 'Friends', bullets: [
        'Add friends by code or name, accept requests, and get a popup plus an orange dot when someone wants to fly with you.'
      ] },
      { icon: '⇄', title: 'Trading', bullets: [
        'Trade whoops with friends from anywhere — you do not have to be standing next to each other.',
        'Offer one of your drones. Your friend picks one of theirs to send back and taps Accept, and the swap happens right away.',
        'When a trade finishes, both of you get a Trade complete popup: your drone floats away, the new one arrives, and it shows what you gave and what you received.',
        'You can also gift a whoop to a friend — nothing needed in return. They just hit Accept and it is theirs.',
        'Shinies and Mythics can be traded or gifted. You cannot trade or gift your last remaining drone.',
        'IVs, shiny status, evolved form and catch origin travel with the drone. Parts stay with you. Stats use the new owner\'s Pilot Level.',
        'Trade and gift offers wait for 7 days. After that they disappear, and you can send a new one.'
      ] },
      { icon: '🤖', title: 'Robot Lady', bullets: [
        'Rumor has it a mysterious Robot Lady sometimes appears on the map. If you find her, say hi. It\'s dangerous to go alone!'
      ] },
      { icon: '🎁', title: 'New Pilots', bullets: [
        'New pilots now get a hello from Robot Lady and a Beginner Bundle: a 20-slot bag, a LiPo, 2 E6000, a Soldering Iron and a Beacon.',
        'Every Drone Bag tier holds 20 more drones: the first shop bag is now 45 slots and the Rainbow Master Bag 300. Bags you already own grow automatically.'
      ] },
      { icon: '🔊', title: 'Battle Sounds', bullets: [
        'Fights now have sound: a launch whoosh, a prop buzz that revs up when drones attack, hits, getting hurt, burns, Karen\'s siren, item pops and a motor wind-down when you lose.',
        'When a drone goes down, its props now spin down and fade out.',
        'Uses your existing Sound Effects switch and volume in Settings. The ▶ Test button plays a quick battle sample.'
      ] },
      { icon: '🗺️', title: 'Map', bullets: [
        'Wild drones now refresh every 10 minutes instead of 18, so there is always something new nearby.',
        'About 20% more wild drones out there than before, a bit smaller so they don\'t crowd the screen.',
        'Distant Prop-Stops now glow bright blue so they are easy to spot through the fog. The Prop-Stop in Gyms and the spin screen match.',
        'Bandos now restock at a random time, anywhere from 1 to 12 hours after you search them.',
        'Robot Lady shrinks with distance like everyone else, so she is not huge when she is far away.',
        'The Drone Bag, Item Bag and Screensaver buttons now share one calm look.'
      ] },
      { icon: '🎒', title: 'Items', bullets: [
        'Brand-new art for the Prop Set, E6000 Glue, Soldering Iron, LiPo and VTX Interruptor.'
      ] },
      { icon: '♾️', title: 'Infinity Loops Merch', bullets: [
        'Some Clothing Stores are now purple Infinity Loops Merch stores. Look for the purple shop with the loop logo on the map.',
        'A different set of Clothing Stores become Infinity Loops Merch stores each day, so the purple shop gets around.',
        'Spend $H on official-style merch: the Stickerbomb Hoodie, IL Tee, IL Snapback, 90%er Hoodie and 90%er Tee.'
      ] },
      { icon: '🧑‍✈️', title: 'Pilots', bullets: [
        'Fresh looks for Mrs. Metal Craft, King.Kieck, Hozon Commander FPV, Shodown and Exiledscoob.',
        'Sensynx has a brand-new look: a sleek teal cyber-lynx on an X-frame racer.',
        'Keep an eye out for Windchill in the wild: shorts and flip flops in any weather. Beat him and he might toss you his Windchill Cap.'
      ] },
      { icon: '🛠️', title: 'Fixes', bullets: [
        'Bando finds no longer stay listed after you leave and come back.',
        'The Gym Boss Gear Unlocked card and the green buttons on win screens are easier to read.',
        'Opening a drone from your Drone Bag no longer flickers.',
        'The hoodie sleeve no longer lets the arm poke through from the side, and the nose ring now sits right.',
        'Tapping Back to Drone Bag no longer opens another drone by accident.',
        'Tap your buddy drone on the Character screen to pick a new buddy.',
        'Gym bosses you haven\'t met yet show up as mystery silhouettes in the Gym Bosses list.',
        'Gym Prop-Stops now use the Prop-Stop logo.',
        'The Soldering Iron\'s "Full heal" text is no longer cut off in the Repair sheet.',
        'The old Loop-75 starter is gone. Any that slipped into a bag gets cleaned up on load.',
        'New loading screen and app icon.',
        'Settings has a Storage card so you can clean up leftover update files.',
        'The Buy button after a fight no longer shows a lock when you can already buy with the Beginner Bag.'
      ] }
    ]
  },
  // 1.0.1 notes, kept for reference (1.0.2a is live).
  PATCH_NOTES_1_0_1: {
    version: '1.0.1',
    sections: [
      { icon: '🛸', title: 'Drone Bag', bullets: [
        'Every drone in your bag now shows its name at the top of its box, with the drone art just below.',
        'New Lock button on each drone\'s page. A locked drone can\'t be traded, gifted or torn down, and shows a small lock next to its name.',
        'Drones on your Battle Team can\'t be torn down, traded or gifted. Take them off the team first.',
        'When you batch-select drones to tear down, the red Teardown button now stays pinned to the bottom-right corner while you scroll.'
      ] },
      { icon: '👥', title: 'Friends', bullets: [
        'Your friends list now shows each friend\'s headshot in their current look, next to their name.',
        'Tap a friend\'s name to see their Character screen: their outfit, latest level, buddy drone and badges.',
        'Friend rows are simpler: just Trade and Remove.',
        'Friend rows no longer show a level, which was often out of date.'
      ] },
      { icon: '🟢', title: 'Beacon', bullets: [
        'Beacon drones now show up a few at a time every couple of minutes for the whole 30 minutes, instead of arriving in 3 big crowds. You get the same number of drones overall.',
        'Beacons are a bit rarer: Community Field and Bando drop rates are down 25%.'
      ] },
      { icon: '🔋', title: 'LiPo', bullets: [
        'LiPos drop a lot less often from Prop-Stops, Gym Prop-Stops, Bandos and Community Field wins (the LiPo drop weight is cut in half). Guaranteed rewards from level-ups and goals are unchanged.'
      ] },
      { icon: '🏟️', title: 'Gyms', bullets: [
        'The Gym Prop-Stop Spin button turns grey and shows the Prop-Stop logo while it\'s cooling down.'
      ] }
    ]
  },
  // 1.0.3 kept for reference; the in-game screen reads PATCH_NOTES only.
  PATCH_NOTES_1_0_3: {
    version: '1.0.3',
    sections: [
      { icon: '🎄', title: 'Christmas Update', bullets: [
        'Peep, Teepug-u and Rahlie have Christmas looks — including shinies.',
        'Buff Santa is a new Big Gym Boss. Beat him for the Xmas Santa Hat.',
        'Send a daily present to your friends, and tap snowmen on the map for holiday loot.',
        'Winter clothes are in stores for the holidays: a Snowflake Hoodie, an Xmas Tree Tee, and a Snowflake Beanie.',
        'Shops, merch stores and gyms have Xmas lights, and there is a new snowy loading screen.'
      ] },
      { icon: '✨', title: 'Also new', bullets: [
        'Stick Time is a rare item that gives 2× XP for 30 minutes.',
        'GoodBang GiftCards let you order a drone, and you can check your open orders in a dropdown.',
        'The Mist is a new Big Gym Boss. Beat him for the Mist Carbon Jacket.',
        'Two new pilots to run into: MetalCraft Jr. and Kiwi (and his dog, Maverick). JakeFPV now has glasses.',
        'Night mode is in Settings, plus a Science Wall item, new achievements, an Evolved sort in the Drone Bag, and a Drone Part from every wild win.'
      ] }
    ]
  },

  // 1.0.3a kept for reference; the in-game screen reads PATCH_NOTES only.
  PATCH_NOTES_1_0_3A: {
    version: '1.0.3a',
    sections: [
      { icon: '🎄', title: "What's New", bullets: [
        'Winter clothes now show their festive designs when you wear them.',
        'Swipe the sort buttons in the Drone Bag to find the Evolved sort.'
      ] }
    ]
  },

  // 1.0.9: in-game patch notes (shown once after updating, and from Settings). Simplified and fun-only: no hidden/locked features.
  // 1.0.9b: in-game patch notes (shown once after updating, and from Settings).
  // Test build 1.1.1-test1: in-game patch notes (shown once after updating, and from Settings).
  // Test build 1.1.1-test2: in-game patch notes (shown once after updating, and from Settings).
  // Test build 1.1.1-test3: in-game patch notes (shown once after updating, and from Settings).
  // Test build 1.1.3-test6: in-game patch notes (shown once after updating, and from Settings).
  // Live 1.1.3 (b139): in-game patch notes (shown once after updating, and from Settings).
  PATCH_NOTES: {
    version: '1.1.4',
    sections: [
      { icon: '🧍', title: '3D Pilots', bullets: [
        'Your pilot is now a 3D pilot everywhere: on the map, in the closet, on your Pilot screen, the HUD portrait, friends, the Pilot Board and raid previews.',
        'Male and female 3D pilots wear the full wardrobe: tops, bottoms, shoes, hats, eyewear, backpacks and accessories, with their colors, prints and raid glows.',
        'Hood Up is available with hooded tops.'
      ] },
      { icon: '👕', title: '3D Closet & New Item Pictures', bullets: [
        'Customize Pilot shows your 3D pilot. Press and hold on your pilot and slide left or right to turn them all the way around and see the full outfit.',
        'The closet lists every hairstyle, and clothes you do not own yet show locked so you can browse them. Locked clothes still have to be earned or bought before you can wear them.',
        'Hair, face and facial hair pictures in the closet, and every clothing, hat, shoe, backpack and accessory picture in the shops, merch stores and closet, now show the new 3D clothing.'
      ] },
      { icon: '🎒', title: 'Bigger Drone Bags & Drone Bag Teardown', bullets: [
        'Every drone bag holds 50% more drones. The Beginner Bag goes from 70 to 105, and the biggest bag holds 525. Your bag tier and your drones stay the same.',
        'The Android Back button now leaves teardown multi-select first, then closes the Drone Bag.'
      ] },
      { icon: '🔔', title: 'Push Notifications', bullets: [
        'New Push Notifications section in Settings, with separate on/off switches for Raid Boss Ready, Friend Requests, Trade Requests, Gifts / Presents, Daily Reset, GoodBang Order Ready and Friend Battles.'
      ] },
      { icon: '🦖', title: 'New Raid Bosses & Raid Outfits', bullets: [
        'Two new giant mutant raid bosses join the crew raids: Apex Hammerhead and Signal Cobra, each with its own Boss Aura.',
        'Matching raid outfits and drone bag skins for both new bosses are sold in the Raid Shop.',
        'New Crew button on the map opens your Crew screen directly on Raid Boss.'
      ] },
      { icon: '📖', title: 'DroneDex', bullets: [
        'Drones in the DroneDex sit still instead of bobbing.',
        'When you evolve into a drone you have never had before, the Registered to DroneDex reveal plays right after the evolution.',
        'Night-mode colors on the Registered to DroneDex scene are fixed, and the drone name sits on a light pill so it is easier to read.'
      ] },
      { icon: '🎁', title: 'After Christmas', bullets: [
        'When the Christmas event ends, GoodBang GiftCards lose the red bow, and daily friend presents become care packages with a mail-box icon.'
      ] }
    ]
  },
  PATCH_NOTES_1_1_3: {
    version: '1.1.3',
    sections: [
      { icon: '🦖', title: 'Crew Raid Bosses & Raid Arena', bullets: [
        'Giant Mutant Raid Bosses: Team up with your crew each week against one of four giant mutant monster bosses — Volt Kraken, Bando Behemoth, Venom Moth, or Void Hydra. Boss HP scales with your crew size, and raid bosses are battle-only (never collectible).',
        'Raid Arena: Take your pilot and drone face-to-face with the towering boss in the new giant-scale Raid Arena.',
        'Daily Raid Runs: You get 2 raid runs per day (6 turns each) to chip away at the boss\'s HP, with raid hits dealing 4× battle damage.'
      ] },
      { icon: '🪙', title: 'Raid Boss Tokens & Raid Shop', bullets: [
        'Raid Boss Tokens: Earn Raid Boss Tokens on every raid run based on the damage you deal for your pilot level (about 5 tokens for a target-level run, up to 12). Landing the killing blow earns at least 5 tokens, and defeating the boss awards a weekly victory bonus of 20–40 extra tokens plus a high-IV Rare or Epic drone.',
        'Raid Shop: Look for the horned Raid Shop building on the map (about 1 in 8 clothing stores). Raid Shops can only be entered from the map.',
        'Beast Beacon (500 Tokens): A one-time item, used at the Raid Shop, that calls a menacing wild drone next to you with a sky beam. Only you can see it, and it stays on your map until you catch it — always an Epic or better (1 in 10 chance of a Mythic), with all three IVs 13–15 and a 25% shiny chance.',
        'Demon Core (300 Tokens): Permanently boosts any one of your owned drones to 15/15/15 IVs (asks "Are you sure?" first, then is used up).',
        'Boss Auras & Profile Ring (150 Tokens each): Unlock animated Boss Auras for Volt Kraken, Bando Behemoth, Venom Moth, or Void Hydra to equip on your drones, and set any unlocked aura as a ring around your profile picture that your friends can see.'
      ] },
      { icon: '🧥', title: 'Raid Outfits & Drone Bag Skins', bullets: [
        'Four Boss-Themed Outfit Sets: Hoodie, goggles, pants, and boots for each of the four raid bosses (200 tokens per piece, sold only in the Raid Shop).',
        'Raid Drone Bag Skins: Four matching drone bags (200 tokens each) with custom front straps and shoulder details. Raid bags act as a cosmetic skin over whatever real drone bag you own (your real bag keeps its full capacity). Equip owned bag skins under Clothes → Packs → Bag Skins.',
        'Full-Set Glow: Wear the hoodie, goggles, pants, and boots from the same raid set to glow in that set\'s highlight color (bag optional).'
      ] },
      { icon: '🏆', title: 'Weekly Crew Challenge, Mastery & Passport', bullets: [
        'Weekly Crew Challenge: Work together with your friends on a crew-scaled weekly goal. Hit the personal qualifier to unlock the Weekly Crew Crate ($H 500, rare items, and a boosted rare drone encounter).',
        'Drone Mastery & Signature Tunes: Every drone now tracks lifetime Wins, Buddy Miles, PERFECTs, and Boss KOs from Bronze through Ace, unlocking an Ace Ribbon & Title. At Gold Mastery, choose and permanently lock in one Signature Tune (Wider PERFECT Ring, +5% Crit Chance, or Opening Shield).',
        'Fly Spot Passport: Spinning or battling at unique real-world Prop-Stops, Bandos, and Gyms stamps your Pilot Logbook silently, with a page reward ($H 250, rare items, and an Explorer Patch) every 6 spots.'
      ] },
      { icon: '⚡', title: 'Challenges & DroneDex', bullets: [
        'Tougher Challenges & PowerHour Schedule: Daily and Weekly challenge targets have been raised, and the Challenges screen now shows the Hump Day PowerHour schedule (every Wednesday, 6:00–7:00 PM).',
        'DroneDex Discovery Reveal: The "Registered to DroneDex" reveal now plays whenever any brand-new drone or unowned evolved form joins your Drone Bag (including from Crew Crates, Raid rewards, Casino, trades, and evolution).'
      ] }
    ]
  },

  // 1.0.9a kept for reference; the in-game screen reads PATCH_NOTES only.
  PATCH_NOTES_1_0_9A: {
    version: '1.0.9a',
    sections: [
      { icon: '🛠️', title: "What's New", bullets: [
        'Minor bug fixes.'
      ] }
    ]
  },

  // 1.0.9 kept for reference; the in-game screen reads PATCH_NOTES only.
  PATCH_NOTES_1_0_9: {
    version: '1.0.9',
    sections: [
      { icon: '🔄', title: "What's New", bullets: [
        'Field Gauntlet! Enter at any Community Field, fight 5 rounds that get harder, and push your luck for a bigger prize.',
        'Friend battles! Pick your team of 3 and battle your friends from your Friends list.',
        'Hump Day PowerHour! Every Wednesday evening, more drones show up and Parts pay double.',
        'Weekly challenges with a bonus for finishing them all.',
        '31 new achievements to chase.'
      ] },
      { icon: '🛠️', title: 'Also New', bullets: [
        "Clear the Field Gauntlet for the first time to win the Whoop Champ Snapback.",
        'Wild fights are tougher, and the Exchange is cheaper.',
        'Move accuracy now matters on the targeting ring.',
        'Bug fixes.'
      ] }
    ]
  },

  // 1.0.7 kept for reference; the in-game screen reads PATCH_NOTES only.
  PATCH_NOTES_1_0_7: {
    version: '1.0.7',
    sections: [
      { icon: '🔄', title: "What's New", bullets: [
        'The Item Exchange is open! Some Community Fields have turned into Item Exchanges. Bring your bag items and sell them for $H, as many as you like in one go.',
        'The Whoop Casino now pays out triples! Line up three of a kind and coins and XP pour out of the machine, and your odds of hitting one just got better.'
      ] },
      { icon: '🎰', title: 'Also New', bullets: [
        'New achievement: Big Spender! The Encounter Journal now keeps track of how much $H you have spent at the casino.',
        'Gym Boss fights now cost 3 Spare Props.',
        'The Bribe Robot Lady button works again, so you can swap your daily challenge for a new one.'
      ] }
    ]
  },

  // 1.0.6 kept for reference; the in-game screen reads PATCH_NOTES only.
  PATCH_NOTES_1_0_6: {
    version: '1.0.6',
    sections: [
      { icon: '🎰', title: "What's New", bullets: [
        'The Whoop Casino has opened! Some Clothing Stores have turned into a casino. Spend $H to pull the slot machine for a shot at a nicer drone, a GoodBang GiftCard, or some $H and XP back.',
        'Bribe Robot Lady! Not feeling a daily challenge? Slip her $H 10,000 once a day to swap it for a new one.'
      ] },
      { icon: '🤖', title: 'Also New', bullets: [
        'Robot Lady can check your drone IVs! Tap her face on any drone details page and she will grade it out of 100.'
      ] }
    ]
  },

  // 1.0.5 kept for reference; the in-game screen reads PATCH_NOTES only.
  PATCH_NOTES_1_0_5: {
    version: '1.0.5',
    sections: [
      { icon: '🤖', title: "What's New", bullets: [
        'The Pilot Board is here! Open Friends and tap Pilot Board to see pilot cards pinned by fellow 90 Percenters. Pin your own card so new pilots can find you and send you a friend request.',
        'A mysterious new boss has moved into the gyms! Go get a taste of him... if you can find him.'
      ] },
      { icon: '🌎', title: 'Also New', bullets: [
        'Gen 1 drones got a cleanup: the props on their art are see-through now instead of having white backgrounds.',
        'Fresh threads are in the stores! Infinity Loops Merch has the Toxic Hex Hoodie, Zeon Zip Hoodie and Toxic Hex Snapback. Clothing Stores carry the Hi-Vis Windbreaker, Prop Wash Jersey, Loops Varsity Jacket, Redline Flannel, Urban Camo Cargo Pants, Acid Wash Jeans and Toxic High-Tops.'
      ] }
    ]
  },

  // 1.0.4 kept for reference; the in-game screen reads PATCH_NOTES only.
  PATCH_NOTES_1_0_4: {
    version: '1.0.4',
    sections: [
      { icon: '🤖', title: "What's New", bullets: [
        'Robot Lady has a quick interactive tour that shows you around the game. New pilots get it automatically, and you can skip it or replay it any time from Settings.',
        'Robot Lady now brings you 3 Challenges every day, from a bigger pool than ever. Tap her face on the map, finish them, and claim 1,000 XP and goodies for each one.',
        'Stick Time now doubles all the XP you earn while it is running.',
        'Streak Heat: a flame meter on the fight screen shows your win streak. 3 wins in a row earns a Prop Set, 5 earns a LiPo, and 10+ is Hot Props!',
        'Bando Ambush: watch out! Searching a Bando can wake a hostile drone. Beat it to keep the loot, maybe with a bonus find.'
      ] },
      { icon: '🌎', title: 'Also New', bullets: [
        'Two new drones live in their home countries: Screagle in the USA and Flannelbeaver in Canada.',
        'Something big has moved into the gyms. Check the Gym Bosses list for a mystery silhouette, and see if you can find him.',
        'A new achievement is waiting for anyone who tracks him down.',
        'The Gym Bosses button has a fresh dumbbell icon.'
      ] }
    ]
  },

  // 1.0.3d (live) kept for reference; the in-game screen reads PATCH_NOTES only.
  PATCH_NOTES_1_0_3D: {
    version: '1.0.3d',
    sections: [
      { icon: '', title: 'Hotfix', bullets: [] }
    ]
  },

  // 1.0.3c kept for reference; the in-game screen reads PATCH_NOTES only.
  PATCH_NOTES_1_0_3C: {
    version: '1.0.3c',
    sections: [
      { icon: '🎒', title: "What's New", bullets: [
        'Every drone bag got 50 more slots, including the bags you already own.',
        'The friends list loads smoother, with no more bare outfits or freezes.'
      ] }
    ]
  },

  // 1.0.3b kept for reference; the in-game screen reads PATCH_NOTES only.
  PATCH_NOTES_1_0_3B: {
    version: '1.0.3b',
    sections: [
      { icon: '🔍', title: "What's New", bullets: [
        'Double-tap, hold and slide to zoom the overworld in and out.',
        'Things in front of you stay visible when you zoom all the way in.'
      ] },
      { icon: '🔧', title: 'Hotfix', bullets: [
        'Spotted drone silhouettes now show up in Night mode.'
      ] }
    ]
  },

  // Kept for reference; the in-game screen reads PATCH_NOTES only.
  PATCH_NOTES_0_9_6: {
    version: '0.9.6',
    sections: [
      { icon: '🗺️', title: 'Map & Exploring', bullets: [
        'Wild drones now show up in groups of 3 or 4, and a fresh batch appears every 18 minutes.',
        'Your phone buzzes once when you walk up to a new group of drones.',
        'More drones hang around Prop-Stops, Gyms, Community Fields and Stores, and they no longer sit on top of map icons.',
        'All-new art for Clothing Stores, Gyms, Prop-Stops and Community Fields.',
        'New map colors and softer fog in the distance, with no more white flashes or jumps when the camera moves.'
      ] },
      { icon: '🏚️', title: 'Bandos & Karen', bullets: [
        'About a third of Community Fields are now Bandos. Tap Search to find 1 to 3 goodies, sometimes even a spare drone.',
        'Each Bando restocks every 12 hours, and it shows a countdown once you have searched it.',
        'New ultra-rare item: Karen! Use her in battle to call the police on the enemy drone and knock off half its current HP (once per fight). Only found in Bandos.'
      ] },
      { icon: '🏆', title: 'Gyms & Battles', bullets: [
        'Gym bosses now rotate every 2 hours, and a boss you just beat never comes straight back.',
        'After you beat a gym, a countdown shows when the next boss arrives, both at the gym and on the map.'
      ] },
      { icon: '🛍️', title: 'Stores & Style', bullets: [
        'More stores to find, each with its own specialty and its own stock.',
        'New icons for every piece of clothing, gear, hat and backpack, plus sharper glasses.',
        'Fixed jeans cuffs and backpack views (no more floating arms).',
        'The Drone Bag now has 18 upgrade tiers from level 5 to level 90, each with its own color.'
      ] },
      { icon: '🎁', title: 'Rewards', bullets: [
        'Every level-up now gives you items, with rarer goodies every 5th level.'
      ] },
      { icon: '👤', title: 'Your Pilot', bullets: [
        'The top bar now shows your pilot name, level and picture together in one panel.',
        'You can now change your pilot name in Customize Pilot.',
        'Every drone has a new name. Your catches and nicknames are kept.',
        'A new character screen layout with a bigger picture. Gym Leaders now live in the Journal.'
      ] }
    ]
  },
  // b43 (t231u): Bando search loot. 1–3 finds per search; refreshes every 12h per Bando.
  BANDO: {
    refreshMs: 12 * 3600 * 1000,
    countWeights: [{ n: 1, w: 45 }, { n: 2, w: 35 }, { n: 3, w: 20 }],
    pool: [
      { k: 'lipo',   w: 15 },  // common (t477u: was 30, halved)
      { k: 'glue',   w: 28 },  // uncommon
      { k: 'drone',  w: 14 },  // fix #8: 2-4 Drone Parts of a random species (never a whole drone)
      { k: 'iron',   w: 8 },   // rare
      { k: 'vtx',    w: 7 },   // rare
      { k: 'props',  w: 6 },   // rare
      { k: 'beacon', w: 2.49 }, // rare (t477u: was 4 of 98 = 4.08%; now 2.49 of 81.49 = 3.06%, i.e. -25% after the LiPo cut)
      { k: 'stick',  w: 1.5 },
      { k: 'sciencewall', w: 1.5 },  // Xmas update L: rare, like Stick Time
      { k: 'giftcard', w: 1.5 },  // rare (GoodBang GiftCard; skipped when GIFTCARD_SOURCE is 'snowman')
      { k: 'karen',  w: 1 }    // ultra-rare
    ],
    // Bando Ambush (pt706u): each search has `chance` to wake a hostile drone. Win = keep the loot, and `bonusChance` of one
    // extra find drawn from `bonusPool` (the rare end of the normal pool; Karen 1/26 and Stick Time 1.5/26 of bonus finds).
    // Lose or flee = the loot is gone; the normal 1-12 h cooldown applies either way.
    ambush: {
      chance: 0.18,
      bonusChance: 0.25,
      bonusPool: [
        { k: 'iron', w: 8 }, { k: 'vtx', w: 7 }, { k: 'props', w: 6 }, { k: 'beacon', w: 2.49 }, { k: 'stick', w: 1.5 }, { k: 'karen', w: 1 }
      ]
    }
  },

  DRONE_BAG_PRICE: 180,
  BAG_LADDER: [ // 18 tiers (Lv.5..90): level -> capacity (t324u: every tier +20 slots, 45..300; Dec 2026: every tier +50 more, 95..350; then every bag +50%, 143..525), escalating $H price, distinct color + finish
    { tier: 1,  level: 5,  cap: 143,  price: 180,  name: "White Starter Bag",    packColor: "#F8FAFC", packAccent: "#94A3B8", fx: "solid",    tierLabel: "White" },
    { tier: 2,  level: 10, cap: 158,  price: 300,  name: "Green Field Bag",      packColor: "#22C55E", packAccent: "#86EFAC", fx: "solid",    tierLabel: "Green" },
    { tier: 3,  level: 15, cap: 180,  price: 460,  name: "Blue Sky Bag",         packColor: "#0EA5E9", packAccent: "#7DD3FC", fx: "solid",    tierLabel: "Blue" },
    { tier: 4,  level: 20, cap: 203,  price: 650,  name: "Purple Pro Bag",       packColor: "#8B5CF6", packAccent: "#C4B5FD", fx: "solid",    tierLabel: "Purple" },
    { tier: 5,  level: 25, cap: 225,  price: 880,  name: "Orange Blaze Bag",     packColor: "#F97316", packAccent: "#FDBA74", fx: "solid",    tierLabel: "Orange" },
    { tier: 6,  level: 30, cap: 248,  price: 1150, name: "Red Crimson Bag",      packColor: "#EF4444", packAccent: "#FCA5A5", fx: "solid",    tierLabel: "Red" },
    { tier: 7,  level: 35, cap: 270, price: 1450, name: "Gold Ace Bag",         packColor: "#F59E0B", packAccent: "#FEF08A", fx: "solid",    tierLabel: "Gold" },
    { tier: 8,  level: 40, cap: 293, price: 1800, name: "Teal Carbon Bag",      packColor: "#14B8A6", packAccent: "#5EEAD4", fx: "solid",    tierLabel: "Teal" },
    { tier: 9,  level: 45, cap: 315, price: 2200, name: "Indigo Night Bag",     packColor: "#4F46E5", packAccent: "#A5B4FC", fx: "solid",    tierLabel: "Indigo" },
    { tier: 10, level: 50, cap: 338, price: 2650, name: "Magenta Pulse Bag",    packColor: "#EC4899", packAccent: "#F9A8D4", fx: "solid",    tierLabel: "Magenta" },
    { tier: 11, level: 55, cap: 360, price: 3150, name: "Silver Metallic Bag",  packColor: "#CBD5E1", packAccent: "#F8FAFC", fx: "metallic", tierLabel: "Silver Metallic" },
    { tier: 12, level: 60, cap: 383, price: 3700, name: "Titanium Gunmetal",    packColor: "#64748B", packAccent: "#E2E8F0", fx: "metallic", tierLabel: "Titanium Metallic" },
    { tier: 13, level: 65, cap: 405, price: 4300, name: "Rose Gold Metallic",   packColor: "#E11D48", packAccent: "#FDE68A", fx: "metallic", tierLabel: "Rose Gold Metallic" },
    { tier: 14, level: 70, cap: 428, price: 5000, name: "Neon Lime Bag",        packColor: "#84CC16", packAccent: "#D9F99D", fx: "neon",     tierLabel: "Neon Lime" },
    { tier: 15, level: 75, cap: 450, price: 5800, name: "Neon Cyan Bag",        packColor: "#06B6D4", packAccent: "#67E8F9", fx: "neon",     tierLabel: "Neon Cyan" },
    { tier: 16, level: 80, cap: 473, price: 6700, name: "Neon Violet Bag",      packColor: "#D946EF", packAccent: "#F5D0FE", fx: "neon",     tierLabel: "Neon Violet" },
    { tier: 17, level: 85, cap: 495, price: 7700, name: "Prism Holo Bag",       packColor: "#38BDF8", packAccent: "#F472B6", fx: "prism",    tierLabel: "Holo Prism" },
    { tier: 18, level: 90, cap: 525, price: 9000, name: "Rainbow Master Bag",   packColor: "#FACC15", packAccent: "#EC4899", fx: "rainbow",  tierLabel: "Rainbow Master" }
  ],

  levelRewardFor(lvl) {
    const L = Math.max(2, Math.min(90, Math.floor(Number(lvl) || 2)));
    const out = {};
    out.glue = L >= 25 ? 3 : 2;
    out.lipo = (L % 5 === 0) ? (L >= 10 ? 2 : 1) : (L >= 50 ? 2 : (L % 2 === 0 ? 1 : 2));
    if (L % 5 === 0) {
      const cycle = L % 20;
      if (cycle === 5) {
        out.beacon = 1;
        if (L >= 25) out.props = 1;
      } else if (cycle === 10) {
        out.iron = 1;
        out.props = 1;
        if (L === 50 || L === 90) out.beacon = 1;
      } else if (cycle === 15) {
        out.beacon = 1;
        out.vtx = 1;
      } else {
        out.iron = 1;
        out.vtx = 1;
        out.props = 1;
      }
    }
    return out;
  },

  // 13 Celebrity FPV Gym Bosses in the live roster (The Mist + Buff Santa). Big Gym Battles ONLY, 3-drone scaled squads + signature cosmetics.
  // Optional `team` = fixed species nums [rare, epic, ace]. (pt298u: Windchill is a regular wild pilot, see PILOT_SIGNATURES.)
  LEADERS: [
    { id: 'heads',      name: 'Heads',           title: 'Infinity Loops Duo Lead', badge: 'Infinity Loop Badge', duoWith: 'og', duoName: 'Team Infinity Loops · Heads & OG', duoTitle: 'Team Infinity Loops Duo', line: 'Prepare for double powerloops! Heads & OG — Team Infinity Loops, taking the airspace!', cosmetic: '90% Frog Hoodie', bust: 'img/bosses/heads-bust.webp', full: 'img/bosses/heads-full.webp',
      loserLines: [
        "Heads & OG blasting off again... clean powerloop, pilot!",
        "Looks like Team Infinity Loops got out-tuned today — fair play!"
      ]
    },
    { id: 'og',         name: 'OG',              title: 'Infinity Loops Wizard',   badge: 'Arcane Whoop Badge',  duoWith: 'heads', duoName: 'Team Infinity Loops · Heads & OG', duoTitle: 'Team Infinity Loops Duo', line: 'To unite the whoops in arcane loops — Heads & OG, Team Infinity Loops, make it double!', cosmetic: 'OG Wizard Hoodie', bust: 'img/bosses/og-bust.webp', full: 'img/bosses/og-full.webp',
      loserLines: [
        "Our arcane loop just fizzled — Team Infinity Loops blasting off again!",
        "Heads, check the PIDs! Well flown — take the Team Infinity Loops badge!"
      ]
    },
    { id: 'bardwell',   name: 'Joshua Bardwell', title: 'FPV Know-It-All',      badge: 'Know-It-All Badge',   line: "You're going to learn something today... mostly why my goat outflies you.", cosmetic: 'Professor Specs', bust: 'img/bosses/bardwell-bust.webp', full: 'img/bosses/bardwell-full.webp' },
    { id: 'steele',     name: 'Mr Steele',       title: 'Alien Freestyle Ace',  badge: 'KISS Flow Badge',     line: 'Keep those sticks smooth. No dead-catting through this bando!', cosmetic: 'Carbon Freestyle Jacket', bust: 'img/bosses/steele-bust.webp', full: 'img/bosses/steele-full.webp' },
    { id: 'ledrib',     name: 'Le Drib',         title: 'Rotor Riot Flow Boss', badge: 'Guyliner Flow Badge', line: 'Sharp eyeliner, crisp rates, clean gaps — ready to send it?', cosmetic: 'Vlogger Beanie', bust: 'img/bosses/ledrib-bust.webp', full: 'img/bosses/ledrib-full.webp' },
    { id: 'fpvvegan',   name: 'FPV Vegan',       title: 'Urban Gap Specialist', badge: 'Concrete Gap Badge',  line: 'City concrete, zero hesitation — thread that stairwell gap!', cosmetic: 'Guerrilla Backpack', bust: 'img/bosses/fpvvegan-bust.webp', full: 'img/bosses/fpvvegan-full.webp' },
    { id: 'slackers',   name: 'Slackers',        title: 'Bando Street Ace',     badge: 'Rail-Gap Badge',      line: 'Drop in smooth, tap the rail, and keep those props spinning!', cosmetic: 'Skate-Spot Shades', bust: 'img/bosses/slackers-bust.webp', full: 'img/bosses/slackers-full.webp' },
    { id: 'dronecamps', name: 'Drone Camps RC',  title: 'Field Review Boss',    badge: 'Bench-Test Badge',    line: 'Time for a full flight test! Hope you brought spare props and zero excuses.', cosmetic: 'Field Vest', bust: 'img/bosses/dronecamps-bust.webp', full: 'img/bosses/dronecamps-full.webp',
      loserLines: [
        "Okay, okay, you beat my squad... want to buy one of my NFTs instead?",
        "Forget the podium — I'm minting that crash as a 1-of-1 FPV NFT right now!",
        "Alright, you got me, bro... just promise you'll check out my super-rare whoop NFT drop!"
      ]
    },
    { id: 'nickburns',  name: 'Nick Burns',      title: 'Tiny Whoop King',      badge: '1S Micro Badge',      line: "1S or 2S, let's put your micro through a real backyard bench test!", cosmetic: 'Backyard Flannel', bust: 'img/bosses/nickburns-bust.webp', full: 'img/bosses/nickburns-full.webp' },
    { id: 'uavfutures', name: 'UAVFutures',      title: 'Aussie Budget Legend', badge: 'Mate-Rate Badge',     line: "G'day mate! Time to see if your rig rips like a proper budget banger — fair dinkum, let's send it!", cosmetic: 'Sunny Field Hat', bust: 'img/bosses/uavfutures-bust.webp', full: 'img/bosses/uavfutures-full.webp',
      loserLines: [
        "Strewth mate, you smoked me fair dinkum! Bloody beauty of a flight!",
        "Crikey, my whoop binned it straight into the scrub! Good on ya, legend!",
        "Too fast, mate — that line was unreal, no dramas, take the badge!"
      ]
    },
    { id: 'botgrinder', name: 'Botgrinder',      title: 'Bando King',           badge: 'Bot-Skull Badge',     line: 'Concrete pillars, bent standoffs, full throttle — welcome to the bando!', cosmetic: 'Gold Challenge Hoodie', bust: 'img/bosses/botgrinder-bust.webp', full: 'img/bosses/botgrinder-full.webp' },
    // Xmas update: The Mist, 12th Big Gym Boss. Fixed spooky Analog squad: Static (signal ghost, rare), Failshee (banshee, epic),
    // Octoisdy (squid specter, epic ace, fields evolved as Octoisdoom).
    { id: 'themist',    name: 'The Mist',        title: 'Phantom of the Static', badge: 'Phantom Fog Badge', line: "You can't dodge what you can't see. The fog rolls in... and so do I.", cosmetic: 'Mist Carbon Jacket', bust: 'img/bosses/themist-bust.webp', full: 'img/bosses/themist-full.webp',
      team: [11, 12, 98],
      loserLines: [
        "The mist... is lifting? Impossible. You flew right through it.",
        "Hmph. Even phantoms lose signal sometimes. Take the badge, pilot.",
        "I'll drift back in when you least expect it. Until then — well flown."
      ]
    },
    // MULTIPROPS: big buff anime boss (art: img/bosses/multiprops-*.webp). First win = Camo Backpack, a later win (badge already owned) = Mopar Hoodie (cosmetic2).
    // silhouette: until you have fought him (or beaten him) the Gym Bosses list shows this dark bust silhouette instead of his portrait.
    { id: 'multiprops', name: 'Multiprops', title: 'Juicy Flick Powerhouse', badge: 'Mega Props Badge',
      line: "Big arms, bigger props. Think you can juicy flick through THIS?",
      cosmetic: 'Camo Backpack', cosmetic2: 'Mopar Hoodie',
      bust: 'img/bosses/multiprops-bust.webp', full: 'img/bosses/multiprops-full.webp', silhouette: 'img/bosses/multiprops-sil.webp',
      loserLines: [
        "That flick was JUICY! Take the badge, pilot.",
        "Huge arms, but your sticks are smoother. Well flown!",
        "Okay okay, you earned it. Back to the gym for more stick reps!"
      ]
    },
    // Xmas update H: Buff Santa (Option 2 art: sleeveless tunic, radio, goggles around the neck).
    // bust/full: img/bosses/santa-bust.webp (288x288) + santa-full.webp (300x400). Reward: Xmas Santa Hat.
    // xmasOnly: in the gym rotation only during the Dec 1–31 window (same xmasOn() gate); returns each December. The Mist stays year-round.
    { id: 'santa', name: 'Buff Santa', title: 'North Pole Flight Boss', badge: 'Sleigh Badge', xmasOnly: true,
      line: "Ho ho ho! Been a good little pilot this year? Let's see if you can stay off the naughty list!",
      cosmetic: 'Xmas Santa Hat', theme: 'santa', teamBuff: 1.2, teamXmas: [48, 34],
      team: [13, 48, 34],   // Yawti (icy yeti), Xmas Peep, Xmas Rahlie ace (evolved)
      bust: 'img/bosses/santa-bust.webp', full: 'img/bosses/santa-full.webp',
      loserLines: [
        "Ho ho ho! You've been very good this year — take this hat, you've earned it!",
        "The sleigh can wait! Well flown, my boy — a rare gift from Santa himself!",
        "Merry Christmas! Even my reindeer are impressed. Ho ho ho!"
      ]
    },
    // SKITTLES: big gym boss (art option 2: navy hoodie, cargos, rainbow sneakers; img/bosses/skittles-*.webp).
    // silhouette: until you have fought him (or beaten him) the Gym Bosses list shows this dark bust silhouette instead of his portrait.
    // Fixed squad of existing Dex drones: Tooki (rainbow-beak toucan, rare), Groundstation (epic), Dymera ace (epic, evolved as Dymerax).
    { id: 'skittles', name: 'Skittles', title: 'Rainbow Rip Boss', badge: 'Rainbow Rip Badge',
      line: "Pilot name's Skittles. Taste the rainbow... then eat my prop wash.",
      cosmetic: 'Skittles Hoodie', teamBuff: 1.1, team: [77, 45, 80],
      bust: 'img/bosses/skittles-bust.webp', full: 'img/bosses/skittles-full.webp', silhouette: 'img/bosses/skittles-sil.webp',
      loserLines: [
        "Sweet crash. Even the candy's gone.",
        "You win this round — I'm out of Skittles."
      ]
    },
  ],

  // Field Gauntlet (pt898u): entered at a Community Field. pots = what each cleared round adds to the unbanked pot.
  // scaling = rounds 1-4 (level offset from your level, stat multiplier, foe rarity); round 5 = Field Champion squad
  // (buildBossSquad at your level + 5, boss AI, champion.teamBuff on the squad multipliers). growPotMult = the "Bigger Pot" pick.
  // checkpointRound clear banks checkpointShare of the pot. clearRareChance = chance of 1 item from clearRarePool on a full clear.
  // outfit: first-clear piece, OFF until its art is approved (enabled: false = nothing is shown or granted; the first clear is
  // remembered and the piece is handed over once it is switched on and its CLOTHES_CATALOG entry + art exist).
  GAUNTLET: {
    entryItem: 'props', entryCost: 1, runsPerDay: 3,
    pots: [{ xp: 100, bux: 80 }, { xp: 150, bux: 120 }, { xp: 200, bux: 160 }, { xp: 275, bux: 220 }, { xp: 400, bux: 320 }],
    scaling: [
      { lvlOff: 0, rm: 1.05, rarity: 'uncommon' },
      { lvlOff: 1, rm: 1.12, rarity: 'uncommon' },
      { lvlOff: 2, rm: 1.20, rarity: 'rare' },
      { lvlOff: 3, rm: 1.28, rarity: 'rare' }
    ],
    champion: { teamBuff: 0.9 },
    growPotMult: 1.25,
    checkpointRound: 3, checkpointShare: 0.5,
    clearItems: { props: 2 },
    clearRareChance: 0.10, clearRarePool: [{ k: 'sciencewall', w: 1 }, { k: 'stick', w: 1 }],
    outfit: { key: 'hat:whoop_champ_snapback', name: 'Whoop Champ Snapback', enabled: true }
  },

  COSMETICS: {
    '90% Frog Hoodie':         { leaderId: 'heads',      slot: 'top',     style: 'frog_hoodie',    color: '#22C55E', accent: '#16A34A', desc: "Heads's signature green 90% frog hoodie." },
    'OG Wizard Hoodie':        { leaderId: 'og',         slot: 'top',     style: 'wizard_hoodie',  color: '#991B1B', accent: '#D97706', desc: "OG's crimson-and-gold wizard hoodie." },
    'Professor Specs':         { leaderId: 'bardwell',   slot: 'eyewear', style: 'round_specs',    color: '#1E293B', accent: '#0284C7', desc: "Joshua Bardwell's studio-tested bench specs." },
    'Carbon Freestyle Jacket': { leaderId: 'steele',     slot: 'top',     style: 'carbon_jacket',  color: '#0F172A', accent: '#0EA5E9', desc: "Mr Steele's matte-black carbon freestyle jacket." },
    'Vlogger Beanie':          { leaderId: 'ledrib',     slot: 'hat',     style: 'beanie',         color: '#7C3AED', accent: '#2DD4BF', desc: "Le Drib's signature vlogger knit beanie." },
    'Guerrilla Backpack':      { leaderId: 'fpvvegan',   slot: 'pack',    style: 'guerrilla_pack', color: '#10B981', accent: '#8B5CF6', desc: "FPV Vegan's urban gap-hunting backpack." },
    'Skate-Spot Shades':       { leaderId: 'slackers',   slot: 'eyewear', style: 'shades',         color: '#0F172A', accent: '#EF4444', desc: "Slackers's street-bando sunglasses." },
    'Field Vest':              { leaderId: 'dronecamps', slot: 'top',     style: 'field_vest',     color: '#65A30D', accent: '#D97706', desc: "Drone Camps RC's utility review field vest." },
    'Backyard Flannel':        { leaderId: 'nickburns',  slot: 'top',     style: 'flannel',        color: '#0D9488', accent: '#0F172A', desc: "Nick Burns's backyard whoop-testing flannel." },
    'Sunny Field Hat':         { leaderId: 'uavfutures', slot: 'hat',     style: 'bushhat',        color: '#4D7C0F', accent: '#FEF3C7', desc: "UAVFutures's Aussie sunny field hat." },
    'Gold Challenge Hoodie':   { leaderId: 'botgrinder', slot: 'top',     style: 'gold_hoodie',    color: '#F59E0B', accent: '#581C87', desc: "Botgrinder's gold-trimmed bando champion hoodie." },
    'Mist Carbon Jacket':      { leaderId: 'themist',    slot: 'top',     style: 'carbon_jacket',  color: '#1C1726', accent: '#A855F7', desc: "The Mist's smoke-black carbon jacket with phantom-purple trim." },
    // MULTIPROPS
    'Camo Backpack':           { leaderId: 'multiprops', slot: 'pack',    style: 'camo_pack',      color: '#4E5D2E', accent: '#7A7445', desc: "Multiprops' green camo backpack." },
    'Mopar Hoodie':            { leaderId: 'multiprops', slot: 'top',     style: 'mopar_hoodie',   color: '#F36F10', accent: '#1E120A', desc: "Multiprops' orange hoodie with the Mopar logo on the chest." },
    'Windchill Cap':           { pilot: 'Windchill',     slot: 'hat',     style: 'cap',            color: '#93C5FD', accent: '#FFFFFF', desc: "Windchill's icy-blue cap with a white snowflake." },
    'Xmas Santa Hat':          { leaderId: 'santa',      slot: 'hat',     style: 'santa_hat',      color: '#B91C1C', accent: '#F8FAFC', desc: "Buff Santa's classic Xmas Santa Hat. Only awarded by beating him." },
    // SKITTLES
    'Skittles Hoodie':         { leaderId: 'skittles',   slot: 'top',     style: 'skittles_hoodie', color: '#767C88', accent: '#FF3B6B', desc: "Skittles' grey drone-pattern zip hoodie with rainbow zipper and cuff accents." },
  },

  // t344u friends (unique name + friend code; no friend cap)
  FRIENDS: { handleMinLen: 3, codePrefix: 'WS-', bannerMs: 3200 },

  // Trade rules. blockShiny / blockMythic are kept as config switches and default to
  // false: Heads wants shinies and Mythics tradable. The only rule that blocks a trade
  // today is last-drone (you must keep at least one whoop).
  TRADING: { blockShiny: false, blockGolden: false, blockMythic: false, blockLastDrone: true, serverless: true, expireDays: 7 }
};
// =====================================================================================================================
// EVENTS: ONE master switch per holiday + every rule the holiday changes, next to its normal value.
// To end an event: set its  on  to false (one line). That removes everything the event adds; it never touches what a
// player already owns (Xmas drones / clothing / Santa Hat / Sleigh Badge, golden drones stay in the save, Dex and bag and keep
// working). Timing is NOT changed here: the December window is XMAS_EVENT.windowStart/windowEnd (+ Firebase config/xmasEvent),
// Xmas Day is XMAS_DAY (Dec 25), Golden Day is GOLDEN_DAY (Jan 1), Hump Day PowerHour is POWER_HOUR (Wednesdays 6-7 PM). The Gen 2 lock (GEN2_RELEASE) is separate and unaffected.
// docs/EVENT_SHUTOFF.md lists what each switch controls.
// =====================================================================================================================
WS_DATA.EVENTS = {
  xmas: {
    on: true,                       // <<< MASTER SWITCH (Xmas): snow, snowmen, Buff Santa, Xmas drones, lights, loading screen, winter clothing in stores, Xmas Day
    species: [48, 83, 34],          // Peep, Teepug-u, Rahlie: the species that have Xmas art (structural: stays so owned Xmas drones keep their art)
    rules: {                        // every gameplay value the event changes: { event: while on, normal: when off }
      giftcardSource:         { event: 'snowman',  normal: 'regular' },  // GoodBang GiftCards: only from snowmen (event) vs Bando pool + Community Field wins (normal)
      giftcardShinyMult:      { event: 2,          normal: 1 },          // GiftCard drones roll shiny this many times as often
      giftcardVariantSpecies: { event: [48, 83, 34], normal: [] },       // GiftCard pool: these species join the pool as Xmas forms (Teepug-u joins the uncommon tier)
      giftcardVariantWeight:  { event: 3,          normal: 1 },          // ... with this pool weight
      giftcardVariantShinyMult: { event: 4,        normal: 1 },          // ... and roll shiny this many times as often
      wildVariantRate:        { event: 1,          normal: 0 },          // share of wild Peep / Teepug-u / Rahlie that spawn as Xmas forms
      wildVariantWeightBoost: { event: 2,          normal: 1 },          // spawn-weight multiplier of those three species
      weather:                { event: 'snow',     normal: null }        // map weather while on (null = the live weather)
    }
  },
  newyear: {
    on: true,                       // <<< MASTER SWITCH (New Year): Golden Day (1-in-200 wild encounters are Golden on Jan 1)
    rules: {}                       // Golden Day changes no gameplay number: golden is cosmetic only
  },
  powerhour: {
    on: true,                       // <<< MASTER SWITCH (Hump Day PowerHour): the weekly Wednesday 6-7 PM event (banners, featured spawns, +30% spawns, double Parts, map glow)
    rules: {}                       // every number it changes is in POWER_HOUR above (featuredShare, spawnMult, partsMult)
  }
};
(function (D) {
  var E = D.EVENTS.xmas, N = D.EVENTS.newyear, R = E.rules;
  // Old names stay as views of the master switches / rule table (older tests read and write them). One source of truth.
  [[D.XMAS_EVENT, E], [D.XMAS_DAY, E], [D.GOLDEN_DAY, N]].forEach(function (p) {
    Object.defineProperty(p[0], 'enabled', { enumerable: true, configurable: true, get: function () { return !!p[1].on; }, set: function (v) { p[1].on = !!v; } });
  });
  Object.defineProperty(D, 'GIFTCARD_SOURCE', { enumerable: true, configurable: true, get: function () { return R.giftcardSource.event; }, set: function (v) { R.giftcardSource.event = v; } });
  Object.defineProperty(D.GIFTCARD, 'xmas', { enumerable: true, configurable: true, get: function () {
    return { shinyMult: R.giftcardShinyMult.event, variantSpecies: R.giftcardVariantSpecies.event, variantWeight: R.giftcardVariantWeight.event, variantShinyMult: R.giftcardVariantShinyMult.event };
  } });
  Object.defineProperty(D.XMAS_EVENT, 'weather', { enumerable: true, configurable: true, get: function () { return R.weather.event; }, set: function (v) { R.weather.event = v; } });
  Object.defineProperty(D.XMAS_EVENT, 'variants', { enumerable: true, configurable: true, get: function () {
    return { species: E.species, wildRate: R.wildVariantRate.event, weightBoost: R.wildVariantWeightBoost.event };
  } });
})(WS_DATA);

// Xmas update: event loading screen (css: html.ws-xmas .title-screen) + shared on/off helper.
// ?xmas=0 / ?xmas=1 wins in browser and test builds only (ignored when WS_CHANNEL is live).
// Firebase remote "1"/"0" (Android.xmasEventFlag) is next. Then the December window,
// or XMAS_EVENT.enabled when ignoreWindow is true.
window.wsXmasInWindow = function (now) {
  var ev = window.WS_DATA && WS_DATA.XMAS_EVENT;
  if (!ev) return false;
  var d = now instanceof Date ? now : new Date(now || Date.now());
  var sm = (ev.windowStart && ev.windowStart[0]) || 12, sd = (ev.windowStart && ev.windowStart[1]) || 1;
  var em = (ev.windowEnd && ev.windowEnd[0]) || 12, ed = (ev.windowEnd && ev.windowEnd[1]) || 31;
  var start = new Date(d.getFullYear(), sm - 1, sd).getTime();
  var end = new Date(d.getFullYear(), em - 1, ed, 23, 59, 59, 999).getTime();
  if (end < start) { // wraps New Year
    return d.getTime() >= start || d.getTime() <= end;
  }
  return d.getTime() >= start && d.getTime() <= end;
};
window.wsXmasEventOn = function (opts) {
  opts = opts || {};
  try {
    var q = /[?&]xmas=([01])/.exec(location.search);
    var live = typeof window.WS_CHANNEL === 'string' && window.WS_CHANNEL === 'live';
    if (q && !live) return q[1] === '1';
    if (window.WS_DATA && WS_DATA.EVENTS && WS_DATA.EVENTS.xmas.on === false) return false;   // master switch beats the Firebase flag
    var remote = opts.remote;
    if (remote === '1' || remote === true) return true;
    if (remote === '0' || remote === false) return false;
    var ev = window.WS_DATA && WS_DATA.XMAS_EVENT;
    if (!ev || ev.enabled === false) return false;   // master switch: EVENTS.xmas.on
    if (ev.ignoreWindow) return true;
    return window.wsXmasInWindow(opts.now || Date.now());
  } catch (e) { return false; }
};
(function () {
  try {
    if (window.wsXmasEventOn()) document.documentElement.classList.add('ws-xmas');
  } catch (e) { /* ignore */ }
})();

// NEW CLOTHING (pt731u / pt737u): the 10 new clothing items (see NEW_CLOTHING in player.js).
(function () {
  try {
    var P = window.WS_PLAYER;
    if (!P || !Array.isArray(P.NEW_CLOTHING)) return;
    var CAT = { top: 'Top', bottom: 'Bottom', shoe: 'Footwear', hat: 'Hat' };
    P.NEW_CLOTHING.forEach(function (it) {
      var merch = it.sold === 'merch';
      WS_DATA.CLOTHES_CATALOG.push({ key: it.slot + ':' + it.id, slot: it.slot, id: it.id, cat: merch ? 'Merch' : CAT[it.slot], merch: merch || undefined,
        name: it.label, price: it.price, desc: it.desc, gen2: it.gen2 ? true : undefined });
    });
  } catch (e) { /* ignore */ }
})();

// RAID CLOTHING: 20 raid pieces (see RAID_CLOTHING in player.js), sold only in the Raid Shop for Raid Boss Tokens.
// raid: true keeps them out of every clothing / merch store.
(function () {
  try {
    var P = window.WS_PLAYER;
    if (!P || !Array.isArray(P.RAID_CLOTHING)) return;
    var CAT = { top: 'Top', bottom: 'Bottom', shoe: 'Footwear', acc: 'Gear', pack: 'Pack' };
    P.RAID_CLOTHING.forEach(function (it) {
      WS_DATA.CLOTHES_CATALOG.push({ key: it.slot + ':' + it.id, slot: it.slot, id: it.id, cat: CAT[it.slot], raid: true,
        name: it.label, price: 200, desc: it.label + ', sold only in the Raid Shop.' });
    });
  } catch (e) { /* ignore */ }
})();

// GEN 2 COSMIC CLOTHING (pt756u / pt759u): the 22 cosmic items (see COSMIC_CLOTHING in player.js). Tagged gen2: true, so
// gen2ItemLocked() keeps them out of every store until Gen 2 is live (Jan 2, 2027); cosmic: true keeps them out of the regular
// carried stock (they have their own Cosmic stock slot in the clothing stores).
(function () {
  try {
    var P = window.WS_PLAYER;
    if (!P || !Array.isArray(P.COSMIC_CLOTHING)) return;
    var CAT = { top: 'Top', bottom: 'Bottom', shoe: 'Footwear', hat: 'Hat' };
    P.COSMIC_CLOTHING.forEach(function (it) {
      WS_DATA.CLOTHES_CATALOG.push({ key: it.slot + ':' + it.id, slot: it.slot, id: it.id, cat: 'Cosmic', cosmic: true, gen2: true,
        name: it.label, price: it.price, desc: it.desc });
    });
  } catch (e) { /* ignore */ }
})();
