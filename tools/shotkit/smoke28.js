// Smoke test 28: CA-17 (b42) — spawn window (18 min, now 10 min per CA-23), HUD name/LV row, character screen, defeated-gym respawn, store variety
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const DEX_DIR = path.resolve(__dirname, '../../dex');
fs.mkdirSync(DEX_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.mp3': 'audio/mpeg', '.json': 'application/json'
};
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, info = '') => {
  results.push([name, !!ok]);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
};

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport({ width: 412, height: 915 });
  p.on('pageerror', e => errs.push(e.message));
  p.on('dialog', d => d.accept());
  await p.goto(BASE + '&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=12&bux=5000&time=day&weather=clear', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0 && __ws.map.isStyleLoaded && __ws.map.isStyleLoaded(), { timeout: 30000 });
  await w(900);

  // 1. Spawn reroll window is 10 min (CA-23; was 15–20), density per window unchanged
  const spawnRes = await p.evaluate(() => {
    const bm = WS_DATA.SPAWN ? WS_DATA.SPAWN.bucketMinutes : null;
    const cfg = Object.values(WS_DATA).find(v => v && typeof v === 'object' && 'bucketMinutes' in v);
    return { bm: bm != null ? bm : (cfg && cfg.bucketMinutes) };
  });
  check('1. Spawn reroll window is 10 min', spawnRes.bm === 10, JSON.stringify(spawnRes));

  // 2. HUD: pilot name big/bold on top, "LV. 12" under it (no /90), long names never spill
  const hudRes = await p.evaluate(async () => {
    __ws.save.pilotName = 'Ace Pilot 07!'; __ws.updateHud();
    await new Promise(r => setTimeout(r, 120));
    const nm = document.getElementById('hud-pilot-name'), lv = document.getElementById('hud-lvl-text');
    const cs = getComputedStyle(nm);
    const a = { name: nm.textContent, lv: lv.textContent, fs: parseFloat(cs.fontSize), fw: cs.fontWeight };
    __ws.save.pilotName = 'WWWWWWWWWWWWWWWW'; __ws.updateHud();
    await new Promise(r => setTimeout(r, 120));
    const row = nm.parentElement, pill = document.querySelector('#hud .hud-level-pill');
    const pr = pill.getBoundingClientRect(), nr = nm.getBoundingClientRect();
    const b = { name: nm.textContent, fs: parseFloat(getComputedStyle(nm).fontSize), fits: nr.right <= pr.right + 0.5 && nr.width <= row.clientWidth + 1, overflowPx: nm.scrollWidth - row.clientWidth, pillRight: pr.right, vw: innerWidth };
    return { a, b };
  });
  check('2. HUD shows pilot name (bold, ≥16px) over "LV. 12" with no /90',
    hudRes.a.name === 'Ace Pilot 07!' && hudRes.a.lv.trim() === 'LV. 12' && !/\/\s*90/.test(hudRes.a.lv) && hudRes.a.fs >= 16 && Number(hudRes.a.fw) >= 800, JSON.stringify(hudRes.a));
  check('3. Max-length pilot name auto-shrinks and stays inside the HUD pill', hudRes.b.fits && hudRes.b.fs >= 9 && hudRes.b.pillRight <= hudRes.b.vw, JSON.stringify(hudRes.b));
  await p.screenshot({ path: path.join(DEX_DIR, 't228_hud_long.png'), clip: { x: 0, y: 0, width: 412, height: 140 } });
  await p.evaluate(() => { __ws.save.pilotName = 'Ace Pilot 07!'; __ws.updateHud(); });
  await w(150);
  await p.screenshot({ path: path.join(DEX_DIR, 't228_hud.png'), clip: { x: 0, y: 0, width: 412, height: 140 } });

  // 4. Character screen: no Repair, Gym Leaders right under Journal, bigger hero picture
  const charRes = await p.evaluate(async () => {
    __ws.closeAll(); __ws.openPilot();
    await new Promise(r => setTimeout(r, 500));
    const ids = [...document.querySelectorAll('.pilot-grid .pilot-btn')].map(b => b.id);
    const hero = document.getElementById('pilot-herofull').getBoundingClientRect();
    return { ids, hasRepair: !!document.getElementById('pl-repair'), heroW: hero.width, heroH: hero.height, achOn: !!(WS_DATA.FEATURES && WS_DATA.FEATURES.achievements), bagOwned: !!__ws.save.droneBag.owned };
  });
  // flag-aware: achievements ON (test/dev) -> Achievements button; OFF (live) -> Drone Bag button (only if a bag is owned)
  const last4 = charRes.achOn ? ['pl-ach'] : (charRes.bagOwned ? ['pl-bag'] : []);
  check('4. Character menu: Repair removed, order Customize → Journal → Gym Leaders → Achievements (flag on) / Drone Bag (flag off), picture ≥ 280px wide',
    !charRes.hasRepair && charRes.ids.join(',') === ['pl-outfit', 'pl-journal', 'pl-leaders'].concat(last4).join(',') && charRes.heroW >= 280, JSON.stringify(charRes));
  await w(400);
  await p.screenshot({ path: path.join(DEX_DIR, 't228_character.png') });

  // 5. Defeated gym: silhouette scene + "New Boss Approaching In:" countdown matching the overworld pill; prop-stop open
  const gymRes = await p.evaluate(async () => {
    __ws.closeAll();
    const g = __ws.spots.find(s => s.kind === 'gym');
    if (!g) return { noGym: true };
    __ws.save.gymCooldowns = __ws.save.gymCooldowns || {};
    __ws.save.gymCooldowns[g.id] = Date.now() + (7 * 60 + 25) * 1000;
    if (__ws.save.spinCooldowns) delete __ws.save.spinCooldowns[g.id + ':spin'];
    __ws.openGym(g);
    await new Promise(r => setTimeout(r, 1300));
    const txt = document.body.innerText;
    const timer = document.getElementById('gym-respawn-timer');
    const expect = __ws.formatCooldownPill(__ws.gymCooldownLeftMs(g));
    const pills = [...document.querySelectorAll('.gym-cd-pill')].filter(x => !x.classList.contains('hidden')).map(x => x.textContent);
    const scene = document.getElementById('gym-scene-cvs');
    const spinBtn = document.getElementById('gym-spin-btn');
    return { noGym: false, hasLabel: txt.includes('New Boss Approaching In:'), timer: timer && timer.textContent, expect, pills,
      sceneLeader: scene && scene.dataset.leader, noBossInfo: !document.getElementById('bg-boss') && !txt.includes('3-Drone Squad'),
      propStopOpen: !!spinBtn && !spinBtn.disabled, silLoaded: [...document.images].length >= 0 };
  });
  const toSec = t => { if (!t) return -1; const m = t.match(/(?:(\d+)h\s*)?(?:(\d+)m\s*)?(?:(\d+)s)?/); return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0); };
  check('5. Defeated gym shows respawn silhouette scene and replaces boss info with "New Boss Approaching In:"',
    !gymRes.noGym && gymRes.hasLabel && gymRes.sceneLeader === '__respawn' && gymRes.noBossInfo, JSON.stringify(gymRes));
  check('6. Gym countdown matches the overworld timer (same clock/format, ±2s) and prop-stop stays open',
    Math.abs(toSec(gymRes.timer) - toSec(gymRes.expect)) <= 2 && (!gymRes.pills.length || gymRes.pills.some(pt => Math.abs(toSec(pt) - toSec(gymRes.timer)) <= 2)) && gymRes.propStopOpen,
    JSON.stringify({ timer: gymRes.timer, expect: gymRes.expect, pills: gymRes.pills, prop: gymRes.propStopOpen }));
  await w(500);
  await p.screenshot({ path: path.join(DEX_DIR, 't228_defeated_gym.png') });
  const silOk = await p.evaluate(() => new Promise(res => { const im = new Image(); im.onload = () => res(im.naturalWidth > 0); im.onerror = () => res(false); im.src = 'img/bosses/generic-flex-full.webp'; }));
  check('7. Generic flexing boss silhouette asset loads', silOk);

  // 8. Stores: deterministic per-store specialty + different item subsets; slightly more stores
  const storeRes = await p.evaluate(() => {
    __ws.closeAll();
    const ids = []; for (let i = 0; i < 24; i++) ids.push({ id: `gen-s-${100 + i}-${200 + (i * 7) % 13}` });
    const t0 = 1795668519057;
    const invs = ids.map(s => __ws.shopInventory(s, t0));
    const again = ids.map(s => __ws.shopInventory(s, t0));
    const deterministic = JSON.stringify(invs.map(i => i.items.map(x => x.key))) === JSON.stringify(again.map(i => i.items.map(x => x.key)));
    const sets = invs.map(i => i.items.map(x => x.key).sort().join('|'));
    const distinctSets = new Set(sets).size;
    const profiles = new Set(invs.map(i => i.profile)).size;
    // carried subsets differ: union of items ever offered over 40 windows per store
    const carry = ids.slice(0, 6).map(s => { const u = new Set(); for (let k = 0; k < 40; k++) __ws.shopInventory(s, t0 + k * 24 * 3600 * 1000).items.forEach(x => u.add(x.key)); return [...u].sort().join('|'); });
    const carryDistinct = new Set(carry).size;
    const catalogN = WS_DATA.CLOTHES_CATALOG.length;
    const carryMax = Math.max(...carry.map(c => c.split('|').length));
    // generated-tile store rate over 400 tiles
    let shops = 0; const N = 400;
    for (let i = 0; i < N; i++) if (__ws.generatedTileSpots(5000 + i, 9000 + (i * 3) % 41).some(s => s.kind === 'shop')) shops++;
    const realShops = __ws.spots.filter(s => s.kind === 'shop');
    return { deterministic, distinctSets, profiles, carryDistinct, carryMax, catalogN, shopRate: shops / N, realShops: realShops.length, sample: realShops.slice(0, 2).map(s => s.id) };
  });
  check('8. Each store carries a different deterministic subset (specialties, distinct item sets, never the full catalog)',
    storeRes.deterministic && storeRes.distinctSets >= 18 && storeRes.profiles >= 4 && storeRes.carryDistinct >= 5 && storeRes.carryMax < storeRes.catalogN, JSON.stringify(storeRes));
  check('9. Slightly more stores (generated-tile store rate ≈0.85, was 0.65)', storeRes.shopRate >= 0.78 && storeRes.shopRate <= 0.92, String(storeRes.shopRate));

  // store comparison screenshots: two stores with different profiles
  const pair = await p.evaluate(() => {
    const shops = __ws.spots.filter(s => s.kind === 'shop');
    let a = shops[0], b2 = shops.find(s => __ws.storeProfile(s).id !== __ws.storeProfile(a).id);
    if (!b2) { b2 = { id: 'gen-s-777-333', kind: 'shop', label: 'Clothing Store', lat: a.lat, lon: a.lon }; let k = 0; while (__ws.storeProfile(b2).id === __ws.storeProfile(a).id && k < 50) { b2 = Object.assign({}, b2, { id: 'gen-s-777-' + (334 + k++) }); } }
    window.__pairShops = [a, b2];
    return [a.id, b2.id, __ws.storeProfile(a).name, __ws.storeProfile(b2).name];
  });
  for (let i = 0; i < 2; i++) {
    await p.evaluate(i => { __ws.closeAll(); __ws.openShop(window.__pairShops[i]); }, i);
    await w(700);
    await p.screenshot({ path: path.join(DEX_DIR, `t228_store_${i ? 'b' : 'a'}.png`) });
  }
  console.log('store pair', JSON.stringify(pair));

  // t229u: 2-hour deterministic boss slots, never the same boss twice in a row, timers in sync
  const rotRes = await p.evaluate(() => {
    const SLOT = 2 * 3600 * 1000;
    const gyms = ['gen-b-1-2', 'gen-b-9-4', 'osm-way-123', 'gen-b--77-31', 'osm-node-555'];
    const celebIds = new Set(WS_DATA.LEADERS.map(l => l.id));
    let adjRepeats = 0, nonCeleb = 0; const distinct = new Set();
    const s0 = __ws.gymSlotOf(Date.UTC(2026, 10, 28));
    for (const id of gyms) {
      let prev = null;
      for (let k = s0; k < s0 + 400; k++) {
        const l = __ws.gymNaturalLeader(id, k); distinct.add(l.id);
        if (!celebIds.has(l.id)) nonCeleb++;
        const gk = __ws.bossGroupOf(l); if (gk === prev) adjRepeats++; prev = gk;
      }
    }
    // same slot -> same boss (deterministic); boss changes at slot boundary
    const g = { id: gyms[0] };
    const t = s0 * SLOT + 30 * 60000;
    const det = __ws.gymLeaderFor(g, new Date(t)).id === __ws.gymLeaderFor(g, new Date(t + 80 * 60000)).id;
    // simulated defeats at 300 different times: the boss after the respawn timer is never the one just beaten
    const saved = JSON.stringify(__ws.save.gymLastBeaten || {});
    let sameAfter = 0, badTimer = 0;
    for (let i = 0; i < 300; i++) {
      const id = gyms[i % gyms.length], gg = { id };
      const tDef = s0 * SLOT + i * 37 * 60000 + (i * 7919) % 3600000;
      const beaten = __ws.gymLeaderFor(gg, new Date(tDef));
      __ws.save.gymLastBeaten = { [id]: { group: __ws.bossGroupOf(beaten), slot: __ws.gymSlotOf(tDef) } };
      const until = __ws.gymRespawnAt(tDef);
      if (until % SLOT !== 0 || until - tDef < 45 * 60000 || until - tDef > 165 * 60000) badTimer++;
      const next = __ws.gymLeaderFor(gg, new Date(until));
      if (__ws.bossGroupOf(next) === __ws.bossGroupOf(beaten)) sameAfter++;
    }
    __ws.save.gymLastBeaten = JSON.parse(saved);
    return { adjRepeats, nonCeleb, distinct: distinct.size, leaders: WS_DATA.LEADERS.length, det, sameAfter, badTimer };
  });
  check('11. Gym bosses rotate in deterministic 2h slots per gym; adjacent slots never repeat; celebs only',
    rotRes.adjRepeats === 0 && rotRes.nonCeleb === 0 && rotRes.distinct >= Math.min(8, rotRes.leaders) && rotRes.det, JSON.stringify(rotRes));
  check('12. After a defeat the respawn timer ends on the 2h rotation boundary and the next boss is always different (300 sims)',
    rotRes.sameAfter === 0 && rotRes.badTimer === 0, JSON.stringify(rotRes));

  // live: defeated gym whose timer runs out reopens with a different boss
  const liveRes = await p.evaluate(async () => {
    __ws.closeAll();
    const g = __ws.spots.find(s => s.kind === 'gym');
    const now = Date.now(), slot = __ws.gymSlotOf(now);
    const natural = __ws.gymNaturalLeader(g.id, slot);
    // pretend the current natural boss was just beaten in the previous slot -> must be swapped out
    __ws.save.gymLastBeaten = { [g.id]: { group: __ws.bossGroupOf(natural), slot: slot - 1 } };
    __ws.save.gymCooldowns[g.id] = now + 2500;
    __ws.openGym(g);
    await new Promise(r => setTimeout(r, 400));
    const before = document.body.innerText.includes('New Boss Approaching In:');
    await new Promise(r => setTimeout(r, 3600));
    const txt = document.body.innerText;
    const shown = __ws.gymLeaderFor(g);
    const res = { before, reopened: !!document.getElementById('bg-boss') && !txt.includes('New Boss Approaching In:'),
      beaten: __ws.bossGroupOf(natural), shown: __ws.bossGroupOf(shown), shownName: shown.name, nameOnScreen: txt.includes(shown.name) };
    __ws.closeAll(); __ws.save.gymLastBeaten = {}; __ws.save.gymCooldowns[g.id] = 0;
    return res;
  });
  check('13. When the respawn countdown ends the gym reopens with a different boss than the one just beaten',
    liveRes.before && liveRes.reopened && liveRes.shown !== liveRes.beaten && liveRes.nameOnScreen, JSON.stringify(liveRes));

  check('10. Zero page errors', errs.length === 0, JSON.stringify(errs));
  await b.close(); srv.close();
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
