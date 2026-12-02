// Smoke test 58: Xmas update loot. Wild-win Drone Part (every wild win, top of the win screen, buy or not), snowmen map
// loot spots behind the XMAS_EVENT switch (spawn density, tap range, crumble, rewards incl. GiftCard, persistence,
// respawn, switch off), and the event snow weather. Screenshots: dex/win_drone_part.png, dex/snowman_map.png,
// dex/snowman_crumble.png, dex/snowman_bubbles.png, dex/xmas_weather.png
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const DEX = path.resolve(__dirname, '../../dex');
fs.mkdirSync(DEX, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + String(info).slice(0, 900) : ''}`); };

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const boot = async (p, q) => {
    await p.goto(BASE + q, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 30000 });
    await w(900);
  };
  const clean = p => p.evaluate(() => { document.querySelectorAll('.toast, #toasts > *').forEach(x => x.remove()); });
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport({ width: 412, height: 915 });
  p.on('pageerror', e => errs.push(e.stack || e.message));
  p.on('dialog', d => d.accept());
  await boot(p, '&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22');
  await p.evaluate(() => { document.querySelectorAll('.layer-item').forEach(x => x.remove()); __ws.closeAll(); });

  // 0. data + config + save defaults

  // 0. wild win -> 1 Drone Part of that species, shown with XP / $H
  const sp0 = await p.evaluate(() => { __ws.save.recentPilots = []; const sp = Object.assign({}, __ws.spawns[0], { key: 'dp-1', seed: 'dp-1' }); __ws.startWildFight(sp); return sp.mon; });
  await p.waitForFunction(() => __ws.fight && !__ws.fight.over, { timeout: 15000 }); await w(500);
  const before = await p.evaluate(m => __ws.partsCount(m), sp0);
  await p.evaluate(() => { __ws.fight.enemy.hp = 0; __ws.winFight(); });
  await w(1500); await clean(p);
  const win = await p.evaluate(m => {
    const hdr = document.querySelector('.compact-rewards'), chip = document.getElementById('win-part-chip');
    const kids = hdr ? Array.from(hdr.children).map(c => c.innerText.trim()) : [];
    const cv = chip && chip.querySelector('canvas');
    return { after: __ws.partsCount(m), kids, chip: chip && chip.innerText, drawn: !!cv && (() => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return true; return false; })(), name: WS_MONSTERS.find(x => x.num === m).name, cfg: WS_DATA.WILD_WIN_PARTS };
  }, sp0);
  await p.screenshot({ path: path.join(DEX, 'win_drone_part.png') });
  check('0. Wild win: +1 Drone Part of the beaten species, chip at the top of the win screen next to XP and $H (icon drawn)',
    win.cfg === 1 && win.after === before + 1 && win.kids.length >= 3 && /XP/.test(win.kids[0]) && /\$H/.test(win.kids[1]) && win.chip && win.chip.includes(`+1 ${win.name} Part`) && win.drawn, JSON.stringify({ before, win }));
  // buy it: the part stays (not doubled, not removed)
  const buy = await p.evaluate(async m => { __ws.save.bux = 99999; const n = __ws.save.drones.length; document.getElementById('buy-btn').click(); await new Promise(r => setTimeout(r, 900)); return { bought: __ws.save.drones.length === n + 1, parts: __ws.partsCount(m) }; }, sp0);
  check('0b. Buying the drone keeps the part (part is given whether or not you buy)', buy.bought && buy.parts === win.after, JSON.stringify(buy));
  // no thanks path
  await p.evaluate(() => { __ws.closeAll(); const sp = Object.assign({}, __ws.spawns[1] || __ws.spawns[0], { key: 'dp-2', seed: 'dp-2' }); __ws.startWildFight(sp); });
  await p.waitForFunction(() => __ws.fight && !__ws.fight.over, { timeout: 15000 }); await w(500);
  const nt = await p.evaluate(async () => { const m = __ws.fight.enemy.mon, b0 = __ws.partsCount(m); __ws.fight.enemy.hp = 0; __ws.winFight(); await new Promise(r => setTimeout(r, 900)); document.getElementById('no-btn').click(); await new Promise(r => setTimeout(r, 600)); return { b0, b1: __ws.partsCount(m), last: __ws.save && true }; });
  check('0c. Saying "No, Thanks" still keeps the Drone Part', nt.b1 === nt.b0 + 1, JSON.stringify(nt));
  await p.evaluate(() => { __ws.closeAll(); document.querySelectorAll('.dex-reveal-wrap').forEach(x => x.remove()); }); await w(400);

  // 1. snowmen: switch, density, determinism
  const s1 = await p.evaluate(() => {
    const X = WS_DATA.XMAS_EVENT, all = __ws.computeSnowmen(), again = __ws.computeSnowmen();
    const tiles = {}; all.forEach(s => { const mm = /^snow-(-?\d+)-(-?\d+)-/.exec(s.id); const k = mm[1] + ',' + mm[2]; tiles[k] = (tiles[k] || 0) + 1; });
    return { enabled: X.enabled, on: __ws.xmasOn(), n: all.length, same: JSON.stringify(all) === JSON.stringify(again), tiles, perTile: Object.values(tiles), src: WS_DATA.GIFTCARD_SOURCE };
  });
  check('1. XMAS_EVENT switch is ON on the test branch; ~1-2 snowmen per map tile (9 tiles around you), same for everyone at the same time; GIFTCARD_SOURCE stays "regular"',
    s1.enabled === true && s1.on && s1.n >= 9 && s1.n <= 18 && Object.keys(s1.tiles).length === 9 && s1.perTile.every(c => c >= 1 && c <= 2) && s1.same && s1.src === 'regular', JSON.stringify(s1));

  // 2. on the map
  const near = await p.evaluate(() => __ws.forceSnowmanNear());
  await w(1200); await clean(p);
  const mk = await p.evaluate(() => { const els = Array.from(document.querySelectorAll('.spot-marker.kind-snowman')); const im = els.map(e => e.querySelector('img')); return { n: els.length, ok: im.every(i => i && i.complete && i.naturalWidth > 0), near: !!document.querySelector('.kind-snowman[data-snow^="snow-near-"]') }; });
  await p.screenshot({ path: path.join(DEX, 'snowman_map.png') });
  check('2. Snowmen are drawn on the map as POIs with the snowman art (a test one ~25 m away)', near && mk.n >= 1 && mk.ok && mk.near, JSON.stringify({ near, mk }));
  const sz = await p.evaluate(() => {
    const el = document.querySelector('.kind-snowman[data-snow^="snow-near-"]');
    const z0 = __ws.map.getZoom();
    const box = el && el.getBoundingClientRect();
    const s0 = Number(el && el.dataset.scale) || 1;
    __ws.map.setZoom(z0 + 1.2); __ws.updateMapPerspective();
    const sIn = Number(el && el.dataset.scale) || 1;
    __ws.map.setZoom(z0 - 1.2); __ws.updateMapPerspective();
    const sOut = Number(el && el.dataset.scale) || 1;
    __ws.map.setZoom(z0); __ws.updateMapPerspective();
    const sBack = Number(el && el.dataset.scale) || 1;
    return { w: el && parseFloat(el.style.width), h: el && parseFloat(el.style.height), hasDist: !!(el && el.querySelector('.sm-dist')), z0, s0, sIn, sOut, sBack };
  });
  check('2b. Snowmen are half the original pin size (31×35, was 62×70) and scale with map zoom like other spots (bigger when zoomed in, smaller when zoomed out)',
    sz.w === 31 && sz.h === 35 && sz.hasDist && sz.sIn > sz.s0 && sz.sOut < sz.s0 && Math.abs(sz.sBack - sz.s0) < 0.02, JSON.stringify(sz));

  // 3. out of range: nothing happens except a toast
  const far = await p.evaluate(async () => {
    __ws.save.settings.anyDistance = false;
    const far = __ws.snowmen.filter(s => !s.near).sort((a, b) => b.lat - a.lat)[0];
    const r = __ws.interactSnowman(far.id);
    await new Promise(r => setTimeout(r, 300));
    return { r, collected: !!(__ws.save.snowmen || {})[far.id], toast: document.getElementById('toasts').innerText };
  });
  check('3. Tapping a snowman out of range does nothing ("Too far — walk closer")', far.r === null && !far.collected && /Too far/.test(far.toast), JSON.stringify(far));
  await clean(p);

  // 4. in range: tap -> crumble -> gone -> reward
  const pre = await p.evaluate(() => ({ bux: __ws.save.bux, items: Object.assign({}, __ws.save.items), parts: Object.assign({}, __ws.save.parts || {}), id: __ws.snowmen.find(s => s.near).id }));
  const box = await p.evaluate(id => { const el = document.querySelector(`.kind-snowman[data-snow="${id}"]`); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, pre.id);
  await p.mouse.click(box.x, box.y);
  await w(560);
  // captureBeyondViewport:false grabs the live frame (the default re-render restarts the CSS animation)
  await p.screenshot({ path: path.join(DEX, 'snowman_crumble.png'), captureBeyondViewport: false });
  const cr = await p.evaluate(id => { const el = document.querySelector(`.kind-snowman[data-snow="${id}"]`); return { crumbling: !!el && el.classList.contains('crumbling'), chunks: el ? el.querySelectorAll('.snow-crumble-fx i').length : 0 }; }, pre.id);
  check('4. Tap in range: the snowman shakes and crumbles into snow chunks', cr.crumbling && cr.chunks >= 10, JSON.stringify(cr));
  await w(1500); await clean(p);
  const post = await p.evaluate(id => {
    const orbs = Array.from(document.querySelectorAll('#orbs .item-orb'));
    const bux = document.querySelector('.item-orb-bux');
    const imgs = orbs.map(o => o.querySelector('img')).filter(Boolean);
    return { gone: !document.querySelector(`.kind-snowman[data-snow="${id}"]`), inList: __ws.snowmen.some(s => s.id === id), saved: !!(__ws.save.snowmen || {})[id], bux: __ws.save.bux, items: __ws.save.items, parts: __ws.save.parts || {},
      sheet: !!(document.getElementById('snow-reward') || document.querySelector('.snow-reward') || document.querySelector('.layer')),
      orbN: orbs.length, hasBux: !!bux, buxTxt: bux ? bux.innerText.replace(/\s+/g, ' ').trim() : '',
      imgsOk: imgs.length > 0 && imgs.every(i => i.complete && i.naturalWidth > 0),
      partOrbs: orbs.filter(o => o.querySelector('canvas') && !o.classList.contains('item-orb-bux')).length,
      rw: __ws.snowmanReward({ id }) };
  }, pre.id);
  const gotItems = Object.keys(post.rw.items).every(k => post.items[k] === (pre.items[k] || 0) + post.rw.items[k]);
  const gotParts = !post.rw.parts || post.parts[post.rw.parts.num] === (pre.parts[post.rw.parts.num] || 0) + post.rw.parts.qty;
  const expectParts = post.rw.parts ? post.rw.parts.qty : 0;
  const expectItemOrbs = Object.values(post.rw.items).reduce((a, q) => a + q, 0);
  await p.screenshot({ path: path.join(DEX, 'snowman_bubbles.png') });
  check('4b. Then he is gone from the map, the collect is saved, and the rewards show as left-side item bubbles ($H, items, Drone Parts) with no popup',
    post.gone && !post.inList && post.saved && post.bux === pre.bux + post.rw.bux && gotItems && gotParts && !post.sheet
    && post.hasBux && post.buxTxt.includes('$H') && post.buxTxt.includes(String(post.rw.bux))
    && post.orbN === 1 + expectItemOrbs + expectParts && post.imgsOk && post.partOrbs === expectParts,
    JSON.stringify({ gone: post.gone, saved: post.saved, rw: post.rw, orbs: { n: post.orbN, bux: post.buxTxt, imgsOk: post.imgsOk, parts: post.partOrbs }, sheet: post.sheet }));

  // 5. reward mix
  const mix = await p.evaluate(() => {
    const N = 4000, c = { bux: 0, items: 0, parts: 0, gift: 0, kinds: {} }; let minB = 1e9, maxB = 0;
    for (let i = 0; i < N; i++) { const r = __ws.snowmanReward({ id: 'snow-mix-' + i }); if (r.bux > 0) c.bux++; minB = Math.min(minB, r.bux); maxB = Math.max(maxB, r.bux); if (Object.keys(r.items).filter(k => k !== 'giftcard').length) c.items++; if (r.parts) c.parts++; if (r.items.giftcard) c.gift++; Object.keys(r.items).forEach(k => c.kinds[k] = (c.kinds[k] || 0) + 1); }
    return { bux: c.bux / N, items: c.items / N, parts: c.parts / N, gift: c.gift / N, minB, maxB, kinds: c.kinds };
  });
  check('5. Reward mix (4000 snowmen): always $H (40-140), always 1-2 items, Drone Parts ~60%, GoodBang GiftCard ~8%',
    mix.bux === 1 && mix.minB >= 40 && mix.maxB <= 140 && mix.items === 1 && Math.abs(mix.parts - 0.6) < 0.04 && Math.abs(mix.gift - 0.08) < 0.015 && mix.kinds.giftcard > 0, JSON.stringify(mix));

  // 6. a GiftCard snowman pays the card (works in snowman-only mode too)
  const gc = await p.evaluate(async () => {
    WS_DATA.GIFTCARD_SOURCE = 'snowman';
    let id = null; for (let i = 0; i < 2000 && !id; i++) if (__ws.snowmanReward({ id: 'snow-gc-' + i }).items.giftcard) id = 'snow-gc-' + i;
    const before = __ws.save.items.giftcard || 0;
    // drop a fake snowman into the live list so the normal collect path runs
    __ws.snowmen.push({ id, kind: 'snowman', lat: 0, lon: 0 });
    const res = __ws.collectSnowman(id);
    __ws.showSnowmanOrbs(res);
    await new Promise(r => setTimeout(r, 400));
    const giftImgs = Array.from(document.querySelectorAll('#orbs .item-orb img')).filter(i => /giftcard/.test(i.src));
    WS_DATA.GIFTCARD_SOURCE = 'regular';
    return { id, gained: (__ws.save.items.giftcard || 0) - before, sheet: !!(document.getElementById('snow-reward') || document.querySelector('.snow-reward')),
      orb: giftImgs.length > 0 && giftImgs.every(i => i.complete && i.naturalWidth > 0) };
  });
  await clean(p);
  check('6. Snowmen can hand out a GoodBang GiftCard (also with GIFTCARD_SOURCE = "snowman"), shown as a left-side item bubble with no popup', gc.id && gc.gained === 1 && gc.orb && !gc.sheet, JSON.stringify(gc));

  // 7. respawn window
  const rs = await p.evaluate(() => {
    const ms = WS_DATA.XMAS_EVENT.snowmen.respawnMs, now = Date.now();
    const a = __ws.snowmenForTile(1, 1, now).map(s => s.id), b = __ws.snowmenForTile(1, 1, now + ms).map(s => s.id), w = __ws.snowWindow(1, 1, now);
    return { ms, changed: a.join() !== b.join(), nextIn: w.nextAt - now };
  });
  check('7. Snowmen respawn: a new set is built every 6 h per tile (collected ones stay gone until then)', rs.ms === 6 * 3600000 && rs.changed && rs.nextIn > 0 && rs.nextIn <= rs.ms, JSON.stringify(rs));

  // 8. persists across reload
  await boot(p, '&autologin=1&any=1&snowhere=1');
  const rl = await p.evaluate(id => ({ saved: !!(__ws.save.snowmen || {})[id], back: __ws.computeSnowmen().some(s => s.id === id), others: __ws.computeSnowmen().length, onMap: !!document.querySelector(`.kind-snowman[data-snow="${id}"]`) }), pre.id);
  check('8. After an app reload the collected snowman stays gone (others still there)', rl.saved && !rl.back && !rl.onMap && rl.others >= 9, JSON.stringify(rl));

  // 9. event weather
  await w(800);
  const wx = await p.evaluate(() => ({ st: (() => { const e = __ws.env; return { weather: e.weather, src: e.weatherSource, ev: e.eventWeather }; })(), snowCls: document.getElementById('app') ? document.getElementById('app').classList.contains('env-snow') : document.body.className, ov: __ws.getOverlaySnapshot ? __ws.getOverlaySnapshot() : null }));
  await clean(p);
  await p.screenshot({ path: path.join(DEX, 'xmas_weather.png') });
  check('9. Xmas event weather: the game\'s existing snow weather plays (snow particles + snowy map tint)', wx.st.weather === 'snow' && wx.st.src === 'event' && wx.st.ev === 'snow' && wx.snowCls === true, JSON.stringify(wx).slice(0, 600));
  const demo = await p.evaluate(() => { const st = __ws.setDemoEnv(null, 'rain'); const r = { weather: st.weather, src: st.weatherSource }; __ws.setDemoEnv(null, 'auto'); return r; });
  check('9b. A demo weather picked in Settings still wins over the event weather', demo.weather === 'rain' && demo.src === 'demo', JSON.stringify(demo));

  // 10. switch off
  await boot(p, '&autologin=1&any=1&xmas=0');
  const off = await p.evaluate(() => ({ on: __ws.xmasOn(), n: __ws.computeSnowmen().length, markers: document.querySelectorAll('.kind-snowman').length, weather: __ws.env.weather, src: __ws.env.weatherSource }));
  check('10. With the event switch off there are no snowmen and no event weather', !off.on && off.n === 0 && off.markers === 0 && off.src !== 'event', JSON.stringify(off));

  check('No page errors', errs.length === 0, errs.join(' | '));
  await b.close(); srv.close();
  const f = results.filter(x => !x[1]).length;
  console.log(`\n${results.length - f}/${results.length} passed`);
  process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
