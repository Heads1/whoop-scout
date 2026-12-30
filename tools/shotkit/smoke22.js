const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const ROOT = path.resolve(__dirname, '../../game-web');
const DEX_DIR = path.resolve(__dirname, '../../dex');
fs.mkdirSync(DEX_DIR, { recursive: true });
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg'
};
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const fp = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
});

const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
function check(name, pass, detail = '') {
  results.push({ name, pass: !!pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
}

const CLUSTER_ELEMENTS = [
  // Clustered POIs near center (Prop-Stop, Gym, Community Field, Store within ~20-35m of each other)
  { type: 'node', id: 2001, lat: 40.78125, lon: -73.96655, tags: { amenity: 'bench', name: 'Cluster Bench Stop' } },
  { type: 'node', id: 2002, lat: 40.78142, lon: -73.96645, tags: { amenity: 'gym', name: 'Cluster Iron Gym' } },
  { type: 'node', id: 2003, lat: 40.78115, lon: -73.96630, tags: { leisure: 'park', name: 'Cluster Field' } },
  { type: 'node', id: 2004, lat: 40.78135, lon: -73.96675, tags: { shop: 'clothes', name: 'Cluster Gear Shop' } },
  // Additional nearby POIs around the map
  { type: 'node', id: 2005, lat: 40.78200, lon: -73.96590, tags: { amenity: 'cafe', name: 'North Cafe Stop' } },
  { type: 'node', id: 2006, lat: 40.78045, lon: -73.96715, tags: { leisure: 'playground', name: 'South Meadow Field' } }
];

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&nosfx=1&starter=1`;
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const ctx = await browser.createBrowserContext();
  const errors = [];
  const p = await ctx.newPage();
  await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
  p.on('pageerror', e => errors.push(e.stack || e.message));
  p.on('dialog', d => d.accept());

  await p.goto(BASE + '&fresh=1&autologin=1&any=1', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 20000 });
  await w(650);
  await p.evaluate(() => {
    const claim = document.getElementById('bgift-claim');
    if (claim) claim.click();
  });
  await w(400);

  // Inject tightly clustered POIs across Prop-Stop, Gym, Community Field, and Store
  await p.evaluate((els) => {
    const parsed = __ws.parseOverpass({ elements: els }, { lat: 40.7812, lon: -73.9665 });
    __ws.spots.splice(0, __ws.spots.length, ...parsed);
    __ws.renderSpots();
    __ws.refreshSpots();
    __ws.renderSpawns();
  }, CLUSTER_ELEMENTS);
  await w(450);

  // 1. POI Spawns + Anti-Overlap Buffers + Gating / No New Mythics / Gym-only Celebs + Beacon 3x
  const poiCheck = await p.evaluate(() => {
    const haversine = (a, b) => {
      const R = 6371000;
      const dLat = (b.lat - a.lat) * Math.PI / 180;
      const dLon = (b.lon - a.lon) * Math.PI / 180;
      const la1 = a.lat * Math.PI / 180, la2 = b.lat * Math.PI / 180;
      const x = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
      return 2 * R * Math.asin(Math.sqrt(x));
    };
    const poiSpots = __ws.spots.filter(s => ['propstop', 'gym', 'battle', 'shop'].includes(s.kind));
    const spawns = __ws.computeSpawns({ timeOfDay: 'day', weather: 'clear', windy: false, ignoreBeacon: true });
    const poiSpawns = spawns.filter(sp => sp.isPoiSpawn);
    const poiKindsPresent = [...new Set(poiSpawns.map(sp => sp.poiKind))].sort();
    let minPoiDist = Infinity, minDroneDist = Infinity;
    for (const sp of spawns) {
      for (const s of poiSpots) {
        const d = haversine(sp, s);
        if (d < minPoiDist) minPoiDist = d;
      }
    }
    for (let i = 0; i < spawns.length; i++) {
      for (let j = i + 1; j < spawns.length; j++) {
        const d = haversine(spawns[i], spawns[j]);
        if (d < minDroneDist) minDroneDist = d;
      }
    }
    const leaderNames = new Set(WS_DATA.LEADERS.map(l => l.name.toLowerCase()));
    const anyCeleb = spawns.some(sp => leaderNames.has(String(sp.species || '').toLowerCase()));
    const anyLv1Mythic = spawns.some(sp => sp.rarity === 'mythic');
    const anyInvalidMon = spawns.some(sp => sp.mon > 100 || sp.mon < 1);   // #099 Iso + #100 Invertix valid
    const allGatedValid = spawns.every(sp => __ws.monMinLvl(__ws.MON.find(m => m.num === sp.mon)) <= 1);
    // Beacon 3x compatibility
    __ws.save.items.beacon = 1;
    __ws.activateBeacon();
    const withBeacon = __ws.computeSpawns({ timeOfDay: 'day', weather: 'clear', windy: false });
    let minPoiDistBeacon = Infinity, minDroneDistBeacon = Infinity;
    for (const sp of withBeacon) {
      for (const s of poiSpots) {
        const d = haversine(sp, s);
        if (d < minPoiDistBeacon) minPoiDistBeacon = d;
      }
    }
    for (let i = 0; i < withBeacon.length; i++) {
      for (let j = i + 1; j < withBeacon.length; j++) {
        const d = haversine(withBeacon[i], withBeacon[j]);
        if (d < minDroneDistBeacon) minDroneDistBeacon = d;
      }
    }
    const beaconCount = withBeacon.filter(sp => sp.isBeacon).length;
    __ws.save.beaconUntil = 0;
    __ws.checkBeaconExpiry();
    __ws.updateBeaconHud();
    __ws.renderSpawns();
    return {
      poiSpotsCount: poiSpots.length,
      totalBase: spawns.length,
      poiSpawnCount: poiSpawns.length,
      poiKindsPresent,
      minPoiDist: Math.round(minPoiDist * 10) / 10,
      minDroneDist: Math.round(minDroneDist * 10) / 10,
      anyCeleb, anyLv1Mythic, anyInvalidMon, allGatedValid,
      beaconTotal: withBeacon.length,
      beaconAdded: beaconCount,
      minPoiDistBeacon: Math.round(minPoiDistBeacon * 10) / 10,
      minDroneDistBeacon: Math.round(minDroneDistBeacon * 10) / 10
    };
  });
  await p.evaluate(() => {
    document.querySelectorAll('#toasts .toast').forEach(e => e.remove());
    if (__ws.map) __ws.map.jumpTo({ center: [-73.9665, 40.78125], zoom: 17.5 });
  });
  await w(550);
  await p.screenshot({ path: path.join(DEX_DIR, 'b35_overworld_poi_spawns.png') });
  check('1. POI spawns boosted across Prop-Stops/Gyms/Fields/Stores, anti-overlap buffers (>=27m POI, >=23m drones), Beacon 3x compatible, gating & no celebs/new mythics',
    poiCheck.poiSpawnCount >= 4 && poiCheck.poiKindsPresent.length >= 3 &&
    poiCheck.minPoiDist >= 27.5 && poiCheck.minDroneDist >= 23.5 &&
    !poiCheck.anyCeleb && !poiCheck.anyLv1Mythic && !poiCheck.anyInvalidMon && poiCheck.allGatedValid &&
    poiCheck.beaconAdded >= 8 && poiCheck.beaconTotal > poiCheck.totalBase &&
    poiCheck.minPoiDistBeacon >= 27.5 && poiCheck.minDroneDistBeacon >= 15,
    JSON.stringify(poiCheck));

  // 2. 18-tier Drone Bag (Lv5..90), purchases, distinct colors + finishes, fair migration
  const bagCheck = await p.evaluate(() => {
    const ladder = WS_DATA.BAG_LADDER;
    const levelsOk = ladder.length === 18 && ladder.every((b, idx) => b.tier === idx + 1 && b.level === (idx + 1) * 5);
    const capsAsc = ladder.every((b, idx) => idx === 0 || b.cap > ladder[idx - 1].cap);
    const pricesAsc = ladder.every((b, idx) => idx === 0 || b.price > ladder[idx - 1].price);
    const colorsDistinct = new Set(ladder.map(b => b.packColor)).size === 18;
    const hasFinishes = ladder.some(b => b.fx === 'metallic') && ladder.some(b => b.fx === 'neon') && ladder.some(b => b.fx === 'rainbow');

    const mig20 = __ws.normalizeSave({ level: 10, droneBag: { owned: true, cap: 20 } }).droneBag.cap;
    const mig25 = __ws.normalizeSave({ level: 15, droneBag: { owned: true, cap: 25 } }).droneBag.cap;
    const mig50 = __ws.normalizeSave({ level: 25, droneBag: { owned: true, cap: 50 } }).droneBag.cap;
    const mig80 = __ws.normalizeSave({ level: 30, droneBag: { owned: true, cap: 80 } }).droneBag.cap;
    const mig90 = __ws.normalizeSave({ level: 40, droneBag: { owned: true, cap: 90 } }).droneBag.cap;
    const migNone = __ws.normalizeSave({ level: 90, droneBag: { owned: false, cap: 0 } }).droneBag;

    __ws.save.level = 4; __ws.save.lastRewardedLevel = 4;
    __ws.save.droneBag = { owned: false, cap: 0 };
    __ws.save.bux = 100000;
    const lockedAt4 = __ws.nextBag().locked === true;

    __ws.save.level = 5; __ws.save.lastRewardedLevel = 5;
    const unlockedAt5 = __ws.nextBag().locked === false && __ws.nextBag().tier === 1;
    const boughtT1 = __ws.purchaseNextBagTier();
    const btnColorT1 = document.getElementById('btn-dronebag').dataset.bagColor;
    const tagT1 = document.getElementById('dronebag-count').textContent;

    __ws.save.level = 90; __ws.save.lastRewardedLevel = 90;
    const tierTrace = [{ tier: 1, color: btnColorT1, cls: document.getElementById('btn-dronebag').className }];
    for (let t = 2; t <= 18; t++) {
      __ws.purchaseNextBagTier();
      if ([2, 5, 7, 11, 14, 18].includes(t)) {
        tierTrace.push({ tier: t, cap: __ws.save.droneBag.cap, color: document.getElementById('btn-dronebag').dataset.bagColor, cls: document.getElementById('btn-dronebag').className });
      }
    }
    const tier18Cap = __ws.save.droneBag.cap;
    const maxNext = __ws.nextBag();

    // Set pilot to Lv.45 with Tier 4 Purple Pro Bag owned (Tier 5 Blaze Orange unlocked to buy) for Bag Tiers screenshot
    __ws.save.level = 45;
    __ws.save.bux = 2450;
    __ws.save.droneBag = { owned: true, cap: 203 };
    __ws.syncBagGear(__ws.save);
    __ws.openBagUpgrades();
    return {
      levelsOk, capsAsc, pricesAsc, colorsDistinct, hasFinishes,
      mig: { mig20, mig25, mig50, mig80, mig90, migNone },
      lockedAt4, unlockedAt5, boughtT1, btnColorT1, tagT1,
      tier18Cap,
      maxNextIsNull: maxNext === null,
      t18Rainbow: tierTrace[tierTrace.length - 1].cls.includes('bag-fx-rainbow'),
      t11Metallic: tierTrace.find(x => x.tier === 11).cls.includes('bag-fx-metallic'),
      t14Neon: tierTrace.find(x => x.tier === 14).cls.includes('bag-fx-neon')
    };
  });
  await w(350);
  await p.evaluate(() => document.querySelectorAll('#toasts .toast').forEach(e => e.remove()));
  await w(100);
  await p.screenshot({ path: path.join(DEX_DIR, 'b35_bag_tiers.png') });
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await w(150);
  check('2. 18-tier Drone Bag (Lv5..90), escalating $H prices, distinct colors & finishes, fair non-lowering save migration, & Bag Tiers UI (t324u: +20 every tier, old saves +20 once)',
    bagCheck.levelsOk && bagCheck.capsAsc && bagCheck.pricesAsc && bagCheck.colorsDistinct && bagCheck.hasFinishes &&
    bagCheck.mig.mig20 === 135 && bagCheck.mig.mig25 === 143 && bagCheck.mig.mig50 === 180 && bagCheck.mig.mig80 === 225 && bagCheck.mig.mig90 === 248 && !bagCheck.mig.migNone.owned &&
    bagCheck.lockedAt4 && bagCheck.unlockedAt5 && bagCheck.boughtT1 && bagCheck.btnColorT1 === '#F8FAFC' &&
    bagCheck.tier18Cap === 525 && bagCheck.maxNextIsNull && bagCheck.t11Metallic && bagCheck.t14Neon && bagCheck.t18Rainbow,
    JSON.stringify(bagCheck));

  // 3. Level-Up Rewards: non-retroactive existing-save migration, Lv4 commons, Lv5 rare mix + popup, multi-level jump & reload idempotency
  const rewCheck = await p.evaluate(() => {
    const legacyMig = __ws.normalizeSave({ level: 22, xp: 0, items: { props: 0, lipo: 0, glue: 0, iron: 0, vtx: 0, beacon: 0 } });
    const noFlood = legacyMig.lastRewardedLevel === 22 && legacyMig.items.glue === 0 && legacyMig.items.beacon === 0;

    __ws.save.level = 3; __ws.save.xp = 0; __ws.save.lastRewardedLevel = 3;
    __ws.save.items = { props: 0, lipo: 0, glue: 0, iron: 0, vtx: 0, beacon: 0 };
    __ws.gainXp(__ws.xpNeed(3));
    const afterLv4 = Object.assign({}, __ws.save.items);
    const lv4NoRare = afterLv4.glue >= 2 && afterLv4.lipo >= 1 && afterLv4.beacon === 0 && afterLv4.iron === 0 && afterLv4.vtx === 0 && afterLv4.props === 0;

    const luEl = document.getElementById('levelup');
    if (luEl) { luEl.classList.add('hidden'); luEl.innerHTML = ''; }
    __ws.closeLevelRewardsPopup();

    __ws.save.items = { props: 0, lipo: 0, glue: 0, iron: 0, vtx: 0, beacon: 0 };
    __ws.gainXp(__ws.xpNeed(4));
    const afterLv5 = Object.assign({}, __ws.save.items);
    const lv5HasRare = afterLv5.glue >= 2 && afterLv5.lipo >= 1 && afterLv5.beacon >= 1 && __ws.save.lastRewardedLevel === 5;

    __ws.save.items = { props: 0, lipo: 0, glue: 0, iron: 0, vtx: 0, beacon: 0 };
    let need6to10 = 0;
    for (let L = 5; L < 10; L++) need6to10 += __ws.xpNeed(L);
    const expected = { props: 0, lipo: 0, glue: 0, iron: 0, vtx: 0, beacon: 0 };
    for (let L = 6; L <= 10; L++) {
      for (const [k, q] of Object.entries(WS_DATA.levelRewardFor(L))) expected[k] += q;
    }
    __ws.gainXp(need6to10);
    const afterJump = Object.assign({}, __ws.save.items);
    const jumpExact = Object.keys(expected).every(k => afterJump[k] === expected[k]) && __ws.save.lastRewardedLevel === 10;

    const beforeNoop = Object.assign({}, __ws.save.items);
    __ws.gainXp(10);
    const noopSame = Object.keys(beforeNoop).every(k => __ws.save.items[k] === beforeNoop[k]);

    if (luEl) { luEl.classList.add('hidden'); luEl.innerHTML = ''; }
    document.querySelectorAll('#toasts .toast, #orbs .item-orb').forEach(e => e.remove());
    __ws.openLevelRewardsPopup({ from: 4, to: 5, reward: WS_DATA.levelRewardFor(5) });
    const popTitle = document.querySelector('#levelup-rewards .lu-rewards-title')?.textContent || '';
    const popRows = [...document.querySelectorAll('#levelup-rewards [data-reward-item]')].map(r => r.dataset.rewardItem);
    return { noFlood, afterLv4, lv4NoRare, afterLv5, lv5HasRare, jumpExact, expected, afterJump, noopSame, popTitle, popRows };
  });
  await w(350);
  await p.screenshot({ path: path.join(DEX_DIR, 'b35_level5_rewards.png') });
  await p.evaluate(() => {
    const claim = document.getElementById('lu-rewards-claim');
    if (claim) claim.click();
  });

  await p.goto(BASE + '&autologin=1&any=1', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.save, { timeout: 20000 });
  await w(500);
  const reloadCheck = await p.evaluate(() => {
    const pre = Object.assign({}, __ws.save.items);
    const lrl = __ws.save.lastRewardedLevel;
    const lvl = __ws.save.level;
    __ws.gainXp(5);
    const sameAfter = Object.keys(pre).every(k => __ws.save.items[k] === pre[k]);
    return { lrl, lvl, sameAfter };
  });

  check('3. Level-up rewards: non-retroactive migration, Lv4 commons vs Lv5 rare mix + popup, multi-level jump exactness & reload idempotency',
    rewCheck.noFlood && rewCheck.lv4NoRare && rewCheck.lv5HasRare && rewCheck.jumpExact && rewCheck.noopSame &&
    rewCheck.popTitle.includes('Lv.5') && rewCheck.popRows.includes('beacon') && rewCheck.popRows.includes('glue') &&
    reloadCheck.lrl === 10 && reloadCheck.lvl === 10 && reloadCheck.sameAfter,
    JSON.stringify({ rewCheck, reloadCheck }));

  check('4. Zero page errors', errors.length === 0, JSON.stringify(errors));

  await browser.close();
  server.close();
  const passed = results.filter(r => r.pass).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})();
