// Smoke test 59: Xmas weekend update, part 2. D (boss-win save: instant cloud send + durable phone copy), E (clothing
// stores never flip to Merch, stock changes only at local midnight), B/J achievements, L Science Wall, G GiftCard cap /
// dropdown / Xmas odds, I winter clothes in store stock, M Xmas map pins with fallback + twinkle, #17 trusted clock.
// Screenshots: dex/sciencewall_pick.png, dex/giftcard_orders_dropdown.png, dex/winter_shop.png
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
  const newPage = async () => {
    const ctx = await b.createBrowserContext();
    const p = await ctx.newPage();
    await p.setViewport({ width: 412, height: 915 });
    p.on('pageerror', e => errs.push(e.stack || e.message));
    p.on('dialog', d => d.accept());
    return p;
  };
  const p = await newPage();
  await boot(p, '&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22&ach=1');
  await p.evaluate(() => { document.querySelectorAll('.layer-item').forEach(x => x.remove()); __ws.closeAll(); });

  // ---------------------------------------------------------------- D. boss win reaches the cloud right away
  const dA = await p.evaluate(async () => {
    const gym = __ws.spots.find(s => s.kind === 'gym');
    __ws.save.items.props = 3; __ws.save.gymCooldowns = {};
    __ws.openGym(gym); await new Promise(r => setTimeout(r, 600));
    document.getElementById('bg-boss').click(); await new Promise(r => setTimeout(r, 1500));
    const f = __ws.fight; f.enemyIdx = f.enemyTeam.length - 1; f.enemy = f.enemyTeam[f.enemyIdx]; f.enemy.hp = 0;
    const t0 = Date.now();
    __ws.advanceBossEnemy();
    await new Promise(r => setTimeout(r, 1200));
    const doc = JSON.parse(localStorage.getItem('whoopscout.mockcloud.players.mock-uid-123') || '{}');
    return { ms: Date.now() - t0, memBadges: Object.keys(__ws.save.badges).length, cloudBadges: Object.keys((doc.state || {}).badges || {}).length, cloudFights: ((doc.state || {}).journal || {}).fights, memFights: __ws.save.journal.fights };
  });
  check('D1. Big Gym Boss win is in the cloud copy ~1 s later (was: waited out the 5 s quiet period)', dA.memBadges === 1 && dA.cloudBadges === 1 && dA.cloudFights === dA.memFights, JSON.stringify(dA));
  await p.evaluate(() => { const n = document.getElementById('no-btn'); if (n) n.click(); }); await w(500);
  await p.evaluate(() => { const n = document.getElementById('af-done'); if (n) n.click(); __ws.closeAll(); }); await w(300);

  // D2: durable phone copy (mirror) wins when the WebView loses its last localStorage write and the cloud write was lost too
  const p2 = await newPage();
  await boot(p2, '&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=10&mirrormock=1');
  const old = await p2.evaluate(() => ({ local: localStorage.getItem('whoopscout.save.v1.mock-uid-123'), cloud: localStorage.getItem('whoopscout.mockcloud.players.mock-uid-123') }));
  await p2.evaluate(() => { __ws.save.badges.heads = Date.now(); __ws.gainXp(5000); });
  await w(400);
  const after = await p2.evaluate(() => ({ lvl: __ws.save.level, mirror: !!localStorage.getItem('whoopscout.mirror.mock-uid-123') }));
  await p2.evaluate(o => {   // simulate: WebView never flushed the newest localStorage write and the cloud write never landed
    localStorage.setItem('whoopscout.save.v1.mock-uid-123', o.local);
    if (o.cloud) localStorage.setItem('whoopscout.mockcloud.players.mock-uid-123', o.cloud); else localStorage.removeItem('whoopscout.mockcloud.players.mock-uid-123');
    Object.keys(localStorage).filter(k => k.startsWith('ws_bak_')).forEach(k => localStorage.removeItem(k));
  }, old);
  await boot(p2, '&autologin=1&any=1&mirrormock=1');
  const rec = await p2.evaluate(() => ({ lvl: __ws.save.level, heads: !!__ws.save.badges.heads }));
  check('D2. The durable phone copy brings the newest progress back after a lost WebView write (level + badge kept)', after.mirror && rec.lvl === after.lvl && rec.lvl > 10 && rec.heads, JSON.stringify({ after, rec }));
  await p2.close();

  // ---------------------------------------------------------------- E. clothing store look + stock are deterministic
  const e = await p.evaluate(() => {
    const base = [];
    for (let tx = 0; tx < 6; tx++) for (let ty = 0; ty < 6; ty++) base.push(...__ws.generatedTileSpots(7000 + tx, 3000 + ty));
    const norm = l => l.map(s => __ws.applyDailyMerch(Object.assign({}, s)));
    const full = __ws.ensureNearbyMerch(norm(base));
    const kindOf = {}; full.forEach(s => { if (s.kind === 'shop' || s.kind === 'merch') kindOf[s.id] = s.kind; });
    // walk away: only some tiles loaded; come back: a different subset
    let flips = 0, shared = 0;
    for (const keep of [[0, 1, 2], [1, 2, 3], [3, 4, 5], [0, 5], [2, 4]]) {
      const sub = base.filter(s => { const t = __ws.spotTileOf(s.lat, s.lon); return keep.includes(t.tx - 7000); });
      for (const s of __ws.ensureNearbyMerch(norm(sub))) if (kindOf[s.id]) { shared++; if (kindOf[s.id] !== s.kind) flips++; }
    }
    const shop = full.find(s => s.kind === 'shop') || __ws.spots.find(s => s.kind === 'shop');
    const d0 = new Date(2026, 11, 5, 0, 30).getTime();
    const a = __ws.shopInventory(shop, d0), b2 = __ws.shopInventory(shop, d0 + 22 * 3600e3), c = __ws.shopInventory(shop, d0 + 24 * 3600e3);
    const ids = x => x.items.map(i => i.key).join('|');
    return { shared, flips, merch: Object.values(kindOf).filter(k => k === 'merch').length, shops: Object.keys(kindOf).length, sameDay: ids(a) === ids(b2), nextDay: ids(a) !== ids(c), nextIn: a.nextInMs, winId: a.winId };
  });
  check('E. Shops keep the same look whichever tiles are loaded (0 flips), stock is the same all day and changes at local midnight',
    e.shared > 10 && e.flips === 0 && e.merch > 0 && e.sameDay && e.nextDay && e.winId === '2026-12-05' && Math.abs(e.nextIn - 23.5 * 3600e3) < 1000, JSON.stringify(e));

  // ---------------------------------------------------------------- B / J achievements
  const ach = await p.evaluate(() => {
    const A = __ws.save.achievements;
    const was = { major: !!A.unlocked.majoraward, sw: !!A.unlocked.sciencewaller };
    __ws.save.journal.robotLady = 1; __ws.save.journal.teardowns = 4999;
    __ws.achCheck();
    const mid = { major: !!A.unlocked.majoraward, sw: !!A.unlocked.sciencewaller };
    __ws.save.journal.teardowns = 5000; __ws.achCheck();
    const defs = WS_DATA.ACHIEVEMENTS.filter(a => a.id === 'majoraward' || a.id === 'sciencewaller').map(a => [a.name, a.stat, a.goal]);
    return { was, mid, end: { sw: !!A.unlocked.sciencewaller }, defs };
  });
  check("B/J. \"It's a major award!\" unlocks from journal.robotLady >= 1 (retroactive), Science Waller at 5,000 teardowns",
    !ach.was.major && !ach.was.sw && ach.mid.major && !ach.mid.sw && ach.end.sw && JSON.stringify(ach.defs) === JSON.stringify([["It's a major award!", 'robotLady', 1], ['Science Waller', 'teardowns', 5000]]), JSON.stringify(ach));
  await clean(p); await p.evaluate(() => __ws.closeAll());

  // ---------------------------------------------------------------- L. Science Wall
  const l0 = await p.evaluate(() => {
    const S = __ws.save;
    for (let i = 0; i < 3; i++) S.drones.push(Object.assign({}, S.drones[0], { id: 'd-sw-' + i, starter: false, origin: 'Test', locked: false }));
    S.items.sciencewall = 2;
    const team = S.drones.find(d => S.battleTeam.includes(d.id));
    const r1 = __ws.scienceWallTearDown(team);     // blocked: on the team / active
    return { blocked: !r1.ok, qty: S.items.sciencewall, data: WS_DATA.ITEMS.sciencewall && WS_DATA.ITEMS.sciencewall.img, bando: WS_DATA.BANDO.pool.find(x => x.k === 'sciencewall').w, snow: WS_DATA.XMAS_EVENT.snowmen.itemPool.find(x => x.k === 'sciencewall').w, present: WS_DATA.FRIEND_PRESENT.itemPool.find(x => x.k === 'sciencewall').w, park: WS_DATA.SCIENCE_WALL.parkDropRate, drop: __ws.rollParkScienceDrop(() => 0.001), nodrop: __ws.rollParkScienceDrop(() => 0.5) };
  });
  check('L0. Science Wall: rare item, icon path img/items/science_wall.webp, drops from Fields (1%), Bandos, snowmen, presents; team/active drone refused, nothing used',
    l0.blocked && l0.qty === 2 && l0.data === 'img/items/science_wall.webp' && l0.bando > 0 && l0.snow > 0 && l0.present > 0 && l0.park === 0.01 && l0.drop === 'sciencewall' && l0.nodrop === null, JSON.stringify(l0));
  await p.evaluate(() => { __ws.openItemBag('map'); }); await w(700);
  await p.evaluate(() => document.querySelector('[data-item="sciencewall"]').click()); await w(900);
  const lPick = await p.evaluate(() => ({ title: (document.querySelector('.sub-header') || {}).innerText || '', tiles: document.querySelectorAll('[data-tile]').length, blocked: document.querySelectorAll('[data-tile][disabled]').length }));
  await clean(p);
  await p.screenshot({ path: path.join(DEX, 'sciencewall_pick.png') });
  const target = await p.evaluate(() => { const d = __ws.save.drones.find(x => x.id === 'd-sw-0'); return { mon: d.mon, parts: __ws.partsCount(d.mon), td: __ws.save.journal.teardowns }; });
  await p.evaluate(() => document.querySelector('[data-tile="d-sw-0"]').click()); await w(500);
  const modal = await p.evaluate(() => { const m = document.getElementById('ws-confirm-modal'); return m ? m.innerText : ''; });
  await p.evaluate(() => document.getElementById('ws-modal-confirm').click()); await w(800);
  const l1 = await p.evaluate(t => ({ gone: !__ws.save.drones.some(x => x.id === 'd-sw-0'), parts: __ws.partsCount(t.mon), qty: __ws.save.items.sciencewall, td: __ws.save.journal.teardowns }), target);
  check('L1. Item Bag -> Drone Bag pick -> "Are you sure?" -> drone torn down into 10 Parts, 1 Science Wall used, counts as a teardown',
    /Science Wall/.test(lPick.title) && lPick.tiles >= 4 && lPick.blocked >= 1 && /Are you sure\?/.test(modal) && l1.gone && l1.parts === target.parts + 10 && l1.qty === 1 && l1.td === target.td + 1, JSON.stringify({ lPick, modal: modal.slice(0, 120), target, l1 }));
  await p.evaluate(() => __ws.closeAll()); await clean(p);

  // ---------------------------------------------------------------- G. GiftCard
  const g = await p.evaluate(() => {
    const S = __ws.save;
    S.items.giftcard = 1;
    S.giftOrders = [];
    for (let i = 0; i < 10; i++) S.giftOrders.push({ id: 'gb-t' + i, orderedAt: Date.now(), readyAt: Date.now() + 3600e3 * (i + 1), drone: { mon: 9, sex: 'm', shiny: false, ivs: [5, 5, 5], rarity: 'uncommon', fullHp: true } });
    const why = __ws.giftCardBlockReason();
    const res = __ws.orderGiftCard();
    const G = WS_DATA.GIFTCARD;
    // Xmas odds
    const N = 30000; let sh = 0, var_ = 0, varSh = 0, flag = 0; const c = {};
    const X = G.xmas.variantSpecies;
    for (let i = 0; i < N; i++) { const r = __ws.giftRollDrone(undefined, true); c[r.rarity] = (c[r.rarity] || 0) + 1; if (r.shiny) sh++; if (X.includes(r.mon)) { var_++; if (r.shiny) varSh++; } if (r.xmasVariant) flag++; }
    return { why, res, qty: S.items.giftcard, n: S.giftOrders.length, max: __ws.giftMaxOrders, weights: G.rarityWeights, c, sh, var_, varSh, flag };
  });
  check('G1. An 11th GiftCard order is refused with a clear message and the card is kept (max 10 open orders)',
    g.max === 10 && /already have 10/.test(g.why || '') && g.res === null && g.qty === 1 && g.n === 10, JSON.stringify({ why: g.why, qty: g.qty, n: g.n }));
  check('G2. Xmas event: rarity 50/36/14, variant species (#048/#083/#034) show up, shinies boosted and Xmas shinies flagged',
    g.weights.uncommon === 50 && g.weights.rare === 36 && g.weights.epic === 14 && g.var_ > 0 && g.sh > 0 && g.flag === g.var_  /* every Xmas-species roll is an Xmas variant (base and shiny) */, JSON.stringify(g));
  await p.evaluate(() => { __ws.openItemBag('map'); }); await w(900);
  const dd = await p.evaluate(() => { const d = document.querySelector('#ib-orders details'); return { has: !!d, open: d && d.open, head: d && d.querySelector('summary').innerText }; });
  await p.evaluate(() => { const sm = document.querySelector('#ib-orders summary'); sm.click(); }); await w(1400);
  const dd2 = await p.evaluate(() => { const d = document.querySelector('#ib-orders details'); return { open: d && d.open, rows: document.querySelectorAll('#ib-orders .gb-order').length }; });
  await p.evaluate(() => { const o = document.getElementById('ib-orders'); o.scrollIntoView({ block: 'end' }); }); await clean(p);
  await p.screenshot({ path: path.join(DEX, 'giftcard_orders_dropdown.png') });
  check('G3. Pending orders sit in a dropdown, closed by default with the count in the header, and stay open across the 1 s refresh',
    dd.has && dd.open === false && /\(10\/10\)/.test(dd.head) && dd2.open === true && dd2.rows === 10, JSON.stringify({ dd, dd2 }));
  await p.evaluate(() => __ws.closeAll());

  // ---------------------------------------------------------------- I. winter clothes in stock during the event
  const iw = await p.evaluate(() => {
    const xm = WS_DATA.CLOTHES_CATALOG.filter(x => x.xmas).map(x => x.key);
    const shops = __ws.spots.filter(s => s.kind === 'shop');
    const per = shops.map(s => __ws.shopInventory(s).items.filter(i => i.xmas).length);
    const santa = WS_DATA.CLOTHES_CATALOG.some(x => /santa/i.test(x.key + x.name));
    return { xm, per, santa, on: __ws.xmasOn() };
  });
  check('I. Winter styles (Snowflake Hoodie, Xmas Tree Tee, Snowflake Beanie) are in every clothing store (1 each) during XMAS_EVENT; no Santa Hat in stores',
    iw.on && JSON.stringify(iw.xm) === JSON.stringify(['top:hoodie_snowflake', 'top:tee_xmastree', 'hat:beanie_snowflake']) && iw.per.length > 0 && iw.per.every(n => n === 1) && !iw.santa, JSON.stringify(iw));
  const shopSpot = await p.evaluate(() => { const s = __ws.spots.find(x => x.kind === 'shop'); return s.id; });
  await p.evaluate(id => { const s = __ws.spots.find(x => x.id === id); __ws.openShop(s); }, shopSpot); await w(900); await clean(p);
  await p.screenshot({ path: path.join(DEX, 'winter_shop.png') });
  await p.evaluate(() => __ws.closeAll());

  // ---------------------------------------------------------------- M. Xmas pins fall back + twinkle
  await w(800);
  const m = await p.evaluate(() => {
    const st = window.WhoopSprites && WhoopSprites.xmasPinState ? WhoopSprites.xmasPinState() : null;
    const cv = document.querySelector('.spot-marker.kind-gym canvas, .spot-marker.kind-shop canvas');
    let drawn = false;
    if (cv) { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) { drawn = true; break; } }
    return { st, drawn, tw: document.querySelectorAll('.spot-marker.kind-gym .xmas-twinkle, .spot-marker.kind-shop .xmas-twinkle, .spot-marker.kind-merch .xmas-twinkle').length, twOther: document.querySelectorAll('.spot-marker.kind-propstop .xmas-twinkle').length, cls: document.documentElement.classList.contains('ws-xmas') };
  });
  check('M. Xmas pins: shops/gyms try <kind>_xmas.webp, fall back to the normal pin when missing (still drawn), twinkle only on shops/merch/gyms',
    m.cls && m.st && ['missing', 'xmas', 'loading'].includes(m.st.gym) && m.drawn && m.tw > 0 && m.twOther === 0, JSON.stringify(m));

  // ---------------------------------------------------------------- #17 trusted clock
  const t1 = await p.evaluate(() => Math.abs(__ws.trustedNow() - Date.now()));
  const p3 = await newPage();
  await boot(p3, '&fresh=1&autologin=1&any=1&starter=1&bag=1&clockguard=1&srvoffset=7200000');
  const t2 = await p3.evaluate(() => {
    const off = __ws.trustedNow() - Date.now();
    __ws.save.beaconUntil = 0;
    const s = __ws.spots[0];
    return { off, bando: __ws.bandoWindow(s).startAt <= __ws.trustedNow() };
  });
  await p3.close();
  check('#17. Browser builds keep the plain clock; with the clock guard, timers use server time (here +2 h offset)', t1 < 50 && Math.abs(t2.off - 7200000) < 50 && t2.bando, JSON.stringify({ t1, t2 }));

  const realErrs = errs.filter(x => !/ResizeObserver|net::ERR/.test(x));
  check('No page errors', realErrs.length === 0, realErrs.join('\n').slice(0, 900));
  const fails = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - fails}/${results.length} passed`);
  await b.close(); srv.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
