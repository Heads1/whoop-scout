// Smoke test 29: b43 / t231u — Bando (1/3 of battlegrounds, search 1–3 finds, 12h deterministic refresh, saved state), Karen item, joined HUD pill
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
  const boot = async (extra) => {
    await p.goto(BASE + extra, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0 && __ws.map.isStyleLoaded && __ws.map.isStyleLoaded(), { timeout: 30000 });
    await p.evaluate(() => { if (__ws.setBandoAmbush) __ws.setBandoAmbush('off'); });   // this smoke tests the plain search; Bando Ambush has its own smoke
    await w(900);
  };
  await boot('&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=12&bux=5000&time=day&weather=clear');

  // 1. ~1/3 of community battlegrounds become Bandos, deterministically per location
  const share = await p.evaluate(() => {
    let battles = 0, bandos = 0, stable = true;
    for (let i = 0; i < 1500; i++) {
      const raw = { id: `gen-b-${3000 + i}-${7000 + (i * 13) % 97}`, kind: 'battle', lat: 40.78, lon: -73.96, label: 'Community Field', tier: 1 };
      const a = __ws.decorateSpot(raw), c = __ws.decorateSpot(raw);
      if (a.kind !== c.kind) stable = false;
      if (a.kind === 'bando') bandos++; else battles++;
    }
    const live = __ws.spots.filter(s => s.kind === 'bando');
    const liveLabels = live.map(s => s.label);
    return { frac: bandos / (bandos + battles), stable, live: live.length, liveLabels: [...new Set(liveLabels)], gyms: __ws.spots.filter(s => s.kind === 'gym').length };
  });
  check('1. About 1/3 of community battlegrounds are Bandos, chosen deterministically per location (label just "Bando")',
    share.frac > 0.28 && share.frac < 0.39 && share.stable && share.live >= 1 && share.liveLabels.join() === 'Bando', JSON.stringify(share));

  // 2. Map icon: Bando pin uses the cleaned bando art
  const mapRes = await p.evaluate(async () => {
    const s = __ws.spots.find(x => x.kind === 'bando');
    window.__bando = s;
    // walk the pilot next to the Bando so the pin is in frame for the screenshot
    __ws.onLocation(s.lat - 0.0004, s.lon - 0.0002, 8);
    await new Promise(r => setTimeout(r, 2500));
    const mk = document.querySelector('.spot-marker.kind-bando');
    const im = new Image(); im.src = 'img/locations/bando.webp'; await im.decode().catch(() => {});
    const r = mk && mk.getBoundingClientRect();
    return { marker: !!mk, artOk: im.naturalWidth === 160, rect: r && [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], center: __ws.map.getCenter() };
  });
  check('2. Bando map pin renders with the cleaned bando icon', mapRes.marker && mapRes.artOk, JSON.stringify(mapRes));
  await p.screenshot({ path: path.join(DEX_DIR, 't231_map_bando.png') });
  await p.evaluate(async () => { __ws.onLocation(40.7812, -73.9665, 8); await new Promise(r => setTimeout(r, 1500)); });

  // 3. Bando screen before search: background art + Search button, no description text
  const before = await p.evaluate(async () => {
    __ws.closeAll(); __ws.openBando(window.__bando);
    await new Promise(r => setTimeout(r, 600));
    const bg = getComputedStyle(document.querySelector('.bando-bg')).backgroundImage;
    const txt = document.querySelector('#bando-screen').innerText;
    return { bg, hasSearch: !!document.getElementById('bando-search'), txt, noDesc: !/abandon/i.test(document.body.innerText) };
  });
  check('3. Bando screen shows the bando background and a Search button (no description)', /bando_bg\.webp/.test(before.bg) && before.hasSearch && before.noDesc, JSON.stringify(before));
  await p.screenshot({ path: path.join(DEX_DIR, 't231_bando_before.png') });

  // 4. Search -> 1..3 finds land in the save, state saved, "Searched · refreshes in" countdown
  const itemsBefore = await p.evaluate(() => JSON.stringify({ items: __ws.save.items, drones: __ws.save.drones.length }));
  await p.click('#bando-search');
  await w(1800);
  const after = await p.evaluate((ib) => {
    ib = JSON.parse(ib);
    const s = window.__bando, sv = __ws.save;
    const last = sv.bandoLastFind[s.id];
    let gained = 0; for (const k of Object.keys(sv.items)) gained += Math.max(0, (sv.items[k] || 0) - (ib.items[k] || 0));
    const droneGain = sv.drones.length - ib.drones;
    const cd = document.getElementById('bando-cd');
    const expect = __ws.formatCooldownPill(__ws.bandoWindow(s).nextAt - Date.now());
    const mk = document.querySelector('.spot-marker.kind-bando.cooldown');
    return { finds: last.finds, n: last.finds.length, gained, droneGain, searched: __ws.bandoSearchedNow(s), win: sv.bandoSearched[s.id], cd: cd && cd.textContent, expect,
      label: (document.getElementById('bando-searched') || {}).innerText, shown: document.querySelectorAll('.bando-find').length, pinCooling: !!mk };
  }, itemsBefore);
  const toSec = t => { if (!t) return -1; const m = t.match(/(?:(\d+)h\s*)?(?:(\d+)m\s*)?(?:(\d+)s)?/); return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0); };
  check('4. Search gives 1–3 finds that land in the save; screen shows them and "Searched · refreshes in X"',
    after.n >= 1 && after.n <= 3 && after.gained + after.droneGain + after.finds.filter(f => f.type === 'parts').length === after.n && after.searched && after.shown === after.n &&
    /^Searched · refreshes in/.test(after.label) && Math.abs(toSec(after.cd) - toSec(after.expect)) <= 61 && toSec(after.cd) <= 12 * 3600, JSON.stringify(after));
  check('5. Searched Bando pin greys out on the map', after.pinCooling, '');
  await p.screenshot({ path: path.join(DEX_DIR, 't231_bando_after.png') });

  // 5b. t243u: leave and come back -> empty room, countdown only, no leftover finds, no re-collect
  const revisit = await p.evaluate(async () => {
    const s = window.__bando, sv = __ws.save;
    const snap = () => JSON.stringify({ items: sv.items, drones: sv.drones.length, parts: sv.parts });
    const before = snap();
    __ws.closeAll(); await new Promise(r => setTimeout(r, 300));
    __ws.openBando(s); await new Promise(r => setTimeout(r, 500));
    const out = { finds: document.querySelectorAll('.bando-find').length, searchBtn: !!document.getElementById('bando-search'),
      label: (document.getElementById('bando-searched') || {}).innerText || '', sameBag: false };
    // tapping around the screen / re-searching can't re-collect
    const again = __ws.searchBando(s);
    out.reSearchRefused = again === null;
    out.sameBag = snap() === before;
    return out;
  });
  await p.screenshot({ path: path.join(DEX_DIR, 't243_bando_revisit.png') });
  check('5b. Leaving and coming back shows an empty searched room (countdown only, no leftover finds) and nothing can be re-collected',
    revisit.finds === 0 && !revisit.searchBtn && /^Searched · refreshes in/.test(revisit.label) && revisit.reSearchRefused && revisit.sameBag, JSON.stringify(revisit));

  // 6. 12h deterministic refresh per Bando; no double search inside a window
  const refresh = await p.evaluate(() => {
    const s = window.__bando, W = 12 * 3600 * 1000;
    const bw = __ws.bandoWindow(s);
    const again = __ws.searchBando(s);                      // same window -> refused
    const t2 = bw.nextAt + 1000;
    const notSearchedLater = !__ws.bandoSearchedNow(s, t2);
    const detA = JSON.stringify(__ws.bandoLoot(s, t2).keys), detB = JSON.stringify(__ws.bandoLoot(s, t2).keys);
    const ids = ['gen-b-1-1', 'gen-b-2-9', 'osm-way-77', 'gen-b-5-3', 'gen-b-8-8', 'osm-node-9'];
    const phases = new Set(ids.map(id => __ws.bandoWindow({ id }).nextAt % W));
    const len = bw.nextAt - Date.now();   // t369u: random 1h-12h wait from the search
    // later window allows a new search
    const res2 = __ws.searchBando(s, t2);
    // put the real (current-window) searched state back; the next searchBando call in step 7 persists it
    __ws.save.bandoSearched[s.id] = bw.win; sessionStorage.setItem('smk29BandoId', s.id);
    return { refused: again === null, notSearchedLater, sameWindowSameLoot: detA === detB, staggered: phases.size >= 5, len, secondOk: !!res2 && res2.finds.length >= 1 };
  });
  check('6. Each Bando refreshes after a random 1h-12h wait (old saves keep staggered 12h); same loot within a window; no re-search before refresh',
    refresh.refused && refresh.notSearchedLater && refresh.sameWindowSameLoot && refresh.staggered && refresh.len > 3600 * 1000 - 120000 && refresh.len <= 12 * 3600 * 1000 + 1000 && refresh.secondOk, JSON.stringify(refresh));

  // 7. Loot pool: weighted common/uncommon/drone/rare; Karen ultra-rare; no new species/mythics
  const pool = await p.evaluate(() => {
    const cnt = {}; let searches = 0, badN = 0;
    for (let i = 0; i < 4000; i++) {
      const L = __ws.bandoLoot({ id: 'gen-b-pool-' + i }, 1795668519057 + (i % 7) * 43200000);
      searches++; if (L.keys.length < 1 || L.keys.length > 3) badN++;
      L.keys.forEach(k => cnt[k] = (cnt[k] || 0) + 1);
    }
    const total = Object.values(cnt).reduce((a, b) => a + b, 0);
    const valid = Object.keys(cnt).every(k => k === 'drone' || WS_DATA.ITEMS[k]);
    // drone parts grant a random salvaged drone (crashed), or species parts when the bag is full
    const sv = __ws.save; const before = sv.drones.length;
    const g1 = __ws.searchBando({ id: 'gen-b-dronetest-1' });
    let droneTest = null;
    for (let i = 0; i < 400 && !droneTest; i++) { const id = 'gen-b-dt-' + i; const L = __ws.bandoLoot({ id }); if (L.keys.includes('drone')) { const r = __ws.searchBando({ id }); droneTest = r.finds.find(f => f.type === 'drone' || f.type === 'parts'); } }
    const nd = sv.drones[sv.drones.length - 1];
    const mon = window.WS_MONSTERS ? null : null;
    return { cnt, total, searches, badN, valid, karenRate: (cnt.karen || 0) / total, droneTest, newDrone: nd && { origin: nd.origin, hp: nd.hp, rarity: nd.rarity }, mythicFree: !sv.drones.some(d => d.origin === 'Bando' && /mythic|legend/.test(d.rarity)) };
  });
  check('7. Loot pool: 1–3 finds, common/uncommon/drone parts/rare weights, Karen ultra-rare (<1.5%), salvaged drone is crashed & never Mythic',
    pool.badN === 0 && pool.valid && pool.cnt.lipo > pool.cnt.iron && pool.cnt.glue > pool.cnt.vtx && pool.cnt.drone > 0 && pool.karenRate > 0 && pool.karenRate < 0.015 &&
    pool.droneTest && (pool.droneTest.type === 'parts' || (pool.newDrone.origin === 'Bando' && pool.newDrone.hp === 0)) && pool.mythicFree, JSON.stringify(pool));

  // 8. Saved state survives reload (migration-safe, no save reset)
  await boot('&autologin=1&any=1&time=day&weather=clear');
  const persistRes = await p.evaluate(async () => {
    const s = __ws.spots.find(x => x.id === (sessionStorage.getItem('smk29BandoId') || '')) || __ws.spots.find(x => x.kind === 'bando');
    const k = Object.keys(__ws.save.bandoSearched);
    __ws.closeAll(); __ws.openBando(s);
    await new Promise(r => setTimeout(r, 500));
    const out = { keys: k.length, searchedShown: !!document.getElementById('bando-searched'), karenSlot: 'karen' in __ws.save.items, lvl: __ws.save.level };
    __ws.closeAll();
    return out;
  });
  check('8. Searched state persists across reload; items migrated with Karen slot (no save reset)', persistRes.keys >= 1 && persistRes.searchedShown && persistRes.karenSlot && persistRes.lvl === 12, JSON.stringify(persistRes));

  // 9. Karen in battle: calls police on the enemy, removes half its CURRENT HP; peek animation with circle portrait
  await p.evaluate(async () => {
    __ws.save.items.karen = 2;
    __ws.closeAll(); __ws.startWildFight(__ws.spawns[0]);
    await new Promise(r => setTimeout(r, 1600));
    const f = __ws.fight; f.enemy.maxHp = Math.max(f.enemy.maxHp, 140); f.enemy.hp = 101;
    __ws.onCmd('items'); await new Promise(r => setTimeout(r, 200));
    __ws.floatItem('karen'); await new Promise(r => setTimeout(r, 200));
    window.__k0 = { hp: f.enemy.hp, qty: __ws.save.items.karen };
    __ws.flick('up');
  });
  await p.waitForFunction(() => window.__karenPeek && document.body.contains(window.__karenPeek), { timeout: 3000 }).catch(() => {});
  await w(900);
  const peek = await p.evaluate(() => { const k = window.__karenPeek; if (!k || !document.body.contains(k)) return { visible: false }; const r = k.getBoundingClientRect(); const img = k.querySelector('img'); return { visible: true, x: r.left, w: r.width, src: img && img.getAttribute('src'), round: getComputedStyle(k.querySelector('.karen-window')).borderRadius }; });
  await p.screenshot({ path: path.join(DEX_DIR, 't231_karen_frame.png') });
  await w(2200);
  const karenRes = await p.evaluate(() => {
    const f = __ws.fight;
    const st = __ws.itemUsableState('karen', 'fight');
    return { k0: window.__k0, hp: f.enemy.hp, last: f.karenLast, qty: __ws.save.items.karen, used: f.karenUsed, secondBlocked: !st.usable, reason: st.reason };
  });
  check('9. Karen removes exactly half of the enemy\'s CURRENT HP (101 → 51) and is consumed',
    karenRes.k0.hp === 101 && karenRes.last && karenRes.last.dmg === 50 && (karenRes.hp === 51 || karenRes.last.before === 101) && karenRes.qty === karenRes.k0.qty - 1, JSON.stringify(karenRes));
  check('10. Karen animation: circle portrait slides on screen (peeking from a window) and Karen is 1 per fight',
    peek.visible && /karen_portrait\.webp/.test(peek.src || '') && /50%/.test(peek.round || '') && karenRes.secondBlocked, JSON.stringify({ peek, reason: karenRes.reason }));

  // 11. Inventory: Karen in the item list with the K-shield icon, ultra rare
  await p.evaluate(() => { __ws.closeAll(); __ws.openItemBag('map'); });
  await w(600);
  const inv = await p.evaluate(() => {
    const t = document.querySelector('[data-item="karen"]');
    if (!t) return { found: false };
    t.scrollIntoView({ block: 'center' });
    const img = t.querySelector('img');
    return { found: true, src: img && img.getAttribute('src'), rarity: t.querySelector('.item-tile-rarity').textContent, name: t.querySelector('.item-tile-name').textContent };
  });
  await w(250);
  const tileBox = await p.evaluate(() => { const r = document.querySelector('[data-item="karen"]').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
  await p.screenshot({ path: path.join(DEX_DIR, 't231_inventory_karen.png'), clip: { x: 0, y: Math.max(0, tileBox.y - 90), width: 412, height: Math.min(915 - Math.max(0, tileBox.y - 90), tileBox.height + 180) } });
  check('11. Inventory lists Karen (ultra rare) with the gold K-shield icon', inv.found && /items\/karen\.webp/.test(inv.src) && /ultra rare/i.test(inv.rarity) && inv.name === 'Karen', JSON.stringify(inv));

  // 12. HUD: avatar joined to the name panel as one pill
  await p.evaluate(() => { __ws.closeAll(); __ws.save.pilotName = 'Ace Pilot 07!'; __ws.updateHud(); });
  await w(300);
  const hud = await p.evaluate(() => {
    const pill = document.querySelector('#hud .hud-level-pill').getBoundingClientRect();
    const av = document.getElementById('btn-pilot').getBoundingClientRect();
    const name = document.getElementById('hud-pilot-name').getBoundingClientRect();
    const bux = document.getElementById('hud-bux').getBoundingClientRect();
    const xp = document.querySelector('#hud .hud-xp-track').getBoundingClientRect();
    return { inside: av.left >= pill.left && av.right <= pill.right + 0.5 && av.top >= pill.top - 0.5 && av.bottom <= pill.bottom + 0.5,
      vCenter: Math.abs((av.top + av.bottom) / 2 - (pill.top + pill.bottom) / 2), rightGap: pill.right - av.right,
      textClear: name.right <= av.left - 2 && bux.right <= av.left - 2 && xp.right <= av.left - 2, pill: [pill.left, pill.top, pill.width, pill.height] };
  });
  await p.screenshot({ path: path.join(DEX_DIR, 't231_hud.png'), clip: { x: 0, y: 0, width: 412, height: 120 } });
  check('12. HUD avatar is part of the name pill (inside its rounded right end, centred) and name/LV/$H/XP fit beside it',
    hud.inside && hud.vCenter <= 1.5 && hud.rightGap >= 3 && hud.rightGap <= 9 && hud.textClear, JSON.stringify(hud));

  check('13. Zero page errors', errs.length === 0, JSON.stringify(errs));
  await b.close(); srv.close();
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
