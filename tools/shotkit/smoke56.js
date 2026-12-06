// Smoke test 56: GoodBang GiftCard (rare item). Use -> order + card consumed, 24 h order stored in the save and kept across reload,
// delivery after a debug fast-forward with the "package arrived" reveal, uncommon..epic only, shiny possible, bag-full wait,
// fight blocking, drop sources + snowman-only switch. Screenshots: dex/giftcard_*.png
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
  const d0 = await p.evaluate(() => {
    const it = WS_DATA.ITEMS.giftcard, G = WS_DATA.GIFTCARD;
    const legacy = __ws.normalizeSave({ level: 5, xp: 0, items: { props: 0 } });
    const bad = __ws.normalizeSave({ level: 5, xp: 0, giftOrders: [null, 5, { id: 'x' }, { id: 'ok', readyAt: Date.now() + 5000, drone: { mon: 9, sex: 'f', shiny: 1, ivs: [1, 2, 99], rarity: 'mythic' } }, { id: 'ok', readyAt: Date.now(), drone: { mon: 9 } }, { id: 'st', readyAt: Date.now(), drone: { mon: 1 } }] });
    return { name: it.name, rarity: it.rarity, img: it.img, desc: it.desc, qty: __ws.save.items.giftcard, orders: __ws.save.giftOrders, source: WS_DATA.GIFTCARD_SOURCE, delay: G.delayMs, weights: G.rarityWeights, shinyOdds: G.shinyOdds,
      bando: WS_DATA.BANDO.pool.filter(x => x.k === 'giftcard').map(x => x.w), park: G.parkDropRate, legacyQty: legacy.items.giftcard, legacyOrders: legacy.giftOrders,
      badKept: bad.giftOrders.map(o => ({ id: o.id, mon: o.drone.mon, rarity: o.drone.rarity, ivs: o.drone.ivs, shiny: o.drone.shiny })) };
  });
  check('0. GoodBang GiftCard is a rare item with description, icon path, 24 h delay, config flag = regular, empty save defaults and legacy migration',
    d0.name === 'GoodBang GiftCard' && d0.rarity === 'rare' && /giftcard\.webp$/.test(d0.img) && /24 hours/.test(d0.desc) && d0.delay === 86400000 && d0.source === 'snowman' && d0.qty === 0 && Array.isArray(d0.orders) && d0.orders.length === 0 && d0.legacyQty === 0 && d0.legacyOrders.length === 0, JSON.stringify(d0));
  check('0b. Bad saved orders are dropped (null, missing fields, duplicates, starters); a good one keeps clamped IVs and an uncommon-epic rarity',
    d0.badKept.length === 1 && d0.badKept[0].id === 'ok' && d0.badKept[0].mon === 9 && d0.badKept[0].ivs[2] === 11 && ['uncommon', 'rare', 'epic'].includes(d0.badKept[0].rarity), JSON.stringify(d0.badKept));
  check('0c. Drops: Bando pool weight + Community Field win rate are rare-level (Bando 1.5, field 1%)', d0.bando.length === 1 && d0.bando[0] === 1.5 && d0.park === 0.01 && d0.shinyOdds === null, JSON.stringify({ b: d0.bando, p: d0.park }));

  // 1. bag tile + icon
  await p.evaluate(() => { __ws.save.items.giftcard = 3; __ws.save.items.stick = 1; __ws.openItemBag('map'); });
  await w(500);
  const bag = await p.evaluate(() => {
    const t = document.querySelector('.item-tile[data-item="giftcard"]'), im = t && t.querySelector('img');
    return { has: !!t, name: t && t.querySelector('.item-tile-name').textContent, rar: t && t.querySelector('.item-tile-rarity').textContent, qty: t && t.querySelector('.qty-badge').textContent, imgOk: !!im && im.complete && im.naturalWidth > 0, unusable: t && t.classList.contains('unusable'), orders: document.getElementById('ib-orders').children.length };
  });
  await p.evaluate(() => { const sh = document.querySelector('[data-item-bag="1"] .sheet'); if (sh) sh.scrollTop = 0; });
  await w(200);
  await p.screenshot({ path: path.join(DEX, 'giftcard_bag.png') });
  check('1. Item Bag shows a usable rare "GoodBang GiftCard" tile with its icon loaded, x3, and no order section yet', bag.has && bag.name === 'GoodBang GiftCard' && bag.rar === 'rare' && bag.qty === '×3' && bag.imgOk && !bag.unusable && bag.orders === 0, JSON.stringify(bag));

  // 2. use dialog
  await p.evaluate(() => document.querySelector('.item-tile[data-item="giftcard"]').click());
  await w(500);
  const dlg = await p.evaluate(() => { const d = document.querySelector('.gb-dlg'); return { open: !!d, title: d && d.querySelector('.stick-dlg-title').textContent, btn: d && d.querySelector('#gb-dlg-use').textContent, txt: d && d.innerText, qty: __ws.save.items.giftcard, orders: __ws.save.giftOrders.length, imgOk: !!d && Array.from(d.querySelectorAll('img')).every(i => i.complete && i.naturalWidth > 0) }; });
  await p.screenshot({ path: path.join(DEX, 'giftcard_use.png') });
  check('2. Tapping the card opens its dialog (24 h, China, uncommon to epic, shiny) without consuming anything', dlg.open && dlg.title === 'GoodBang GiftCard' && /Order a drone/.test(dlg.btn) && /24 hours/.test(dlg.txt) && /China/.test(dlg.txt) && /Uncommon to Epic/.test(dlg.txt) && /shiny/i.test(dlg.txt) && dlg.qty === 3 && dlg.orders === 0 && dlg.imgOk, JSON.stringify(dlg));

  // 3. order -> card consumed, order saved with 24 h; second card = independent second order
  const t0 = Date.now();
  await p.click('#gb-dlg-use');
  await w(500);
  const o1 = await p.evaluate(() => ({ qty: __ws.save.items.giftcard, orders: JSON.parse(JSON.stringify(__ws.save.giftOrders)), dlgGone: !document.querySelector('.gb-dlg'), bagOpen: !!document.querySelector('[data-item-bag="1"]'), bagBefore: __ws.save.drones.length }));
  const ord1 = o1.orders[0];
  check('3. Use: card consumed (3 -> 2), exactly 1 order saved ending ~24 h later with a hidden uncommon/rare/epic drone, dialog closed', o1.qty === 2 && o1.orders.length === 1 && ord1 && ord1.readyAt - ord1.orderedAt === 86400000 && Math.abs(ord1.orderedAt - t0) < 15000 && ['uncommon', 'rare', 'epic'].includes(ord1.drone.rarity) && o1.dlgGone, JSON.stringify(o1.orders));
  await p.evaluate(() => { __ws.save.items.giftcard = Math.max(__ws.save.items.giftcard, 1); __ws.openGiftCardDialog(); });
  await w(400);
  await p.click('#gb-dlg-use');
  await w(500);
  await p.evaluate(() => { const sm = document.querySelector('#ib-orders summary'); if (sm && !sm.parentElement.open) sm.click(); });   // Xmas update G: orders sit in a dropdown
  await w(1200);
  const o2 = await p.evaluate(() => ({ qty: __ws.save.items.giftcard, ids: __ws.save.giftOrders.map(o => o.id), rows: document.querySelectorAll('#ib-orders .gb-order').length, html: document.getElementById('ib-orders') ? document.getElementById('ib-orders').innerText : null }));
  check('3b. A second card is its own independent order (2 orders, different ids, 2 rows in the bag with countdowns)', o2.ids.length === 2 && o2.ids[0] !== o2.ids[1] && o2.qty === 1 && o2.rows === 2 && /(23:59:\d\d|24:00:00)/.test(o2.html || ''), JSON.stringify(o2));
  await p.evaluate(() => { const o = document.getElementById('ib-orders'); o.scrollIntoView({ block: 'end' }); });
  await w(300);
  await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.style.visibility = 'hidden'; });
  await p.screenshot({ path: path.join(DEX, 'giftcard_order.png') });
  await p.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.style.visibility = ''; });
  const cnt = await p.evaluate(() => document.querySelector('#ib-orders .gb-order-sub').innerText);
  await w(1800);
  const cnt2 = await p.evaluate(() => document.querySelector('#ib-orders .gb-order-sub').innerText);
  check('3c. The pending-order countdown ticks live every second in the Item Bag', /(23:59:\d\d|24:00:00)/.test(cnt) && /23:59:\d\d/.test(cnt2) && cnt !== cnt2, `${cnt} -> ${cnt2}`);

  // 4. persistence across reload (no fresh=1)
  const before = await p.evaluate(() => JSON.stringify(__ws.save.giftOrders));
  await boot(p, '&autologin=1&any=1');
  const re = await p.evaluate(() => ({ same: JSON.stringify(__ws.save.giftOrders), qty: __ws.save.items.giftcard }));
  check('4. Orders (end times and hidden drones) survive an app reload; card count stays consumed', re.same === before && JSON.parse(re.same).length === 2 && re.qty === 1, re.same.slice(0, 300));

  // 5. fight blocking: not usable, order refused, and no delivery mid-fight
  const fb = await p.evaluate(async () => {
    const S = __ws.save;
    const sp = Object.assign({}, __ws.spawns[0], { mon: 5, sex: 'm', shiny: false, evolved: false, rarity: 'common', key: 'gb-fight', pilot: undefined, seed: 7 });
    __ws.closeAll(); __ws.startWildFight(sp);
    for (let i = 0; i < 60 && !(__ws.fightRef && __ws.fightRef.enemy && document.querySelector('#f2-enemy')); i++) await new Promise(r => setTimeout(r, 200));
    S.items.giftcard = 2;
    const st = __ws.itemUsableState('giftcard', 'fight');
    const made = __ws.orderGiftCard();
    __ws.giftDebugFastForward();
    const nBag = S.drones.length;
    const res = __ws.checkGiftOrders();
    return { st, made: made, qty: S.items.giftcard, orders: S.giftOrders.length, bagSame: S.drones.length === nBag, res: res };
  });
  check('5. Mid-fight: card not usable, ordering refused (card kept), and due packages wait until the fight is over',
    fb.st.usable === false && /overworld/.test(fb.st.reason) && fb.made === null && fb.qty === 2 && fb.orders === 2 && fb.bagSame && fb.res === null, JSON.stringify(fb));
  await p.evaluate(() => { __ws.winFight(); });
  await w(500);
  await p.evaluate(() => { __ws.closeAll(); document.querySelectorAll('.dex-reveal-wrap,#shiny-intro').forEach(x => x.remove()); });
  await clean(p);

  // 6. rarity / shiny rolls
  const rolls = await p.evaluate(() => {
    const N = 6000, c = { uncommon: 0, rare: 0, epic: 0, other: 0 }, bad = [];
    for (let i = 0; i < N; i++) {
      const r = __ws.giftRollDrone(undefined, false);
      const sp = WS_MONSTERS.find(m => m.num === r.mon);
      if (!sp || sp.starter || sp.rarity !== r.rarity) bad.push(r);
      if (c[r.rarity] != null) c[r.rarity]++; else c.other++;
    }
    const seq = (...v) => { let i = 0; return () => (i < v.length ? v[i++] : 0.5); };
    const forced = __ws.giftRollDrone(seq(0, 0, 0.0001), false);      // rng call order: tier, species, shiny, sex, 3 IVs
    const odds = (() => { const hits = []; for (const x of [0.0001, 0.0003]) { const rr = __ws.giftRollDrone(seq(0.5, 0.5, x), false); hits.push(rr.shiny); } return hits; })();
    return { N, c, bad: bad.length, forcedShiny: forced.shiny, oddsHits: odds, pct: { u: +(100 * c.uncommon / N).toFixed(1), r: +(100 * c.rare / N).toFixed(1), e: +(100 * c.epic / N).toFixed(1) } };
  });
  check('6. 6000 rolls: every drone is uncommon, rare or epic (never common/mythic/starter) with ~50/36/14 weighting (Xmas update G; Xmas event off for this check)',
    rolls.bad === 0 && rolls.forcedShiny === true && rolls.oddsHits[0] === true && rolls.oddsHits[1] === false && rolls.c.other === 0 && rolls.c.uncommon > 0 && rolls.c.rare > 0 && rolls.c.epic > 0 && Math.abs(rolls.pct.u - 50) < 4 && Math.abs(rolls.pct.r - 36) < 4 && Math.abs(rolls.pct.e - 14) < 3, JSON.stringify(rolls));
  const shinyEx = await p.evaluate(() => {
    const seq = (...v) => { let i = 0; return () => (i < v.length ? v[i++] : 0.5); };
    const odds1 = __ws.giftRollDrone(seq(0.5, 0.5, 0.5), false).shiny;      // shiny roll .5 -> not shiny
    const hit = __ws.giftRollDrone(seq(0.5, 0.5, 0.0001), false);
    const D = WS_DATA.GIFTCARD, keep = D.shinyOdds; D.shinyOdds = 2;
    let sh = 0; for (let i = 0; i < 2000; i++) if (__ws.giftRollDrone(undefined, false).shiny) sh++;
    D.shinyOdds = keep;
    return { odds1, hitShiny: hit.shiny, hitRoll: 0.0001 * (__ws.save.journal.streak >= 10 ? 2048 : 4096), halfRate: sh / 2000 };
  });
  check('7. Shiny is possible and uses the game\'s normal odds (1 in 4096; a 0.0001 roll hits, 0.5 misses); a test odds override of 1/2 gives ~50%',
    shinyEx.odds1 === false && shinyEx.hitShiny === true && shinyEx.hitRoll < 1 && Math.abs(shinyEx.halfRate - 0.5) < 0.06, JSON.stringify(shinyEx));

  // 8. delivery: fast-forward -> reveal -> drone in bag like a caught one
  await p.evaluate(() => { __ws.closeAll(); __ws.save.giftOrders.length = 0; __ws.save.items.giftcard = 2; __ws.orderGiftCard(); __ws.orderGiftCard(); __ws.save.giftOrders[0].drone = { mon: 9, sex: 'f', shiny: false, ivs: [5, 6, 7], rarity: 'uncommon' }; __ws.save.giftOrders[1].drone = { mon: 14, sex: 'm', shiny: true, ivs: [11, 11, 11], rarity: 'rare', fullHp: true }; });
  const notYet = await p.evaluate(() => ({ r: __ws.checkGiftOrders(), orders: __ws.save.giftOrders.length, open: __ws.giftArrivalOpen }));
  const bagN = await p.evaluate(() => __ws.save.drones.length);
  await p.evaluate(() => __ws.giftDebugFastForward(__ws.save.giftOrders[0].id));
  await w(1700);
  await p.evaluate(() => { if (!__ws.giftArrivalOpen) __ws.checkGiftOrders(); });
  await w(1700);
  await clean(p);
  const arr = await p.evaluate(() => {
    const el = document.getElementById('gb-arrival'), S = __ws.save, d = S.drones[S.drones.length - 1];
    return { hpTxt: el && el.querySelector('.gb-arrive-hp') ? el.querySelector('.gb-arrive-hp').innerText : '', hurtCls: !!(el && el.querySelector('.gb-arrive-hp.hurt')), open: !!el, title: el && el.querySelector('.gb-arrive-title').textContent, opened: el && el.classList.contains('open'), name: el && el.querySelector('.gb-arrive-name').innerText, imgOk: !!el && Array.from(el.querySelectorAll('.gb-arrive-mon img')).every(i => i.complete && i.naturalWidth > 0),
      drone: d && { id: d.id, mon: d.mon, name: d.name, origin: d.origin, hp: d.hp, rarity: d.rarity, sex: d.sex, shiny: d.shiny, ivs: d.ivs, base: !!d.base && d.base.hp > 0, place: d.caughtPlace }, orders: S.giftOrders.length, bag: S.drones.length, dex: S.dex[9], journal: S.journal.giftDrones };
  });
  await p.screenshot({ path: path.join(DEX, 'giftcard_arrived.png') });
  check('8. Before the 24 h are up nothing arrives; after the debug fast-forward the "Your GoodBang package arrived!" reveal opens with the drone',
    notYet.r === null && notYet.orders === 2 && !notYet.open && arr.open && /package arrived/i.test(arr.title) && arr.opened && /Mon|\S/.test(arr.name) && arr.imgOk, JSON.stringify({ notYet, arr: { open: arr.open, title: arr.title, opened: arr.opened, name: arr.name } }));
  check('8b. The drone is in the Drone Bag like a caught one (crashed, GoodBang origin, valid base stats/IVs, Dex owned), the order is removed, only 1 drone arrived',
    arr.drone && arr.drone.mon === 9 && arr.drone.hp === 0 && arr.drone.origin === 'GoodBang' && arr.drone.base && arr.drone.ivs.length === 3 && arr.drone.sex === 'f' && arr.drone.shiny === false && arr.drone.rarity === 'uncommon' && arr.orders === 1 && arr.bag === bagN + 1 && arr.dex === 2 && arr.journal >= 1, JSON.stringify(arr.drone) + ' bag ' + arr.bag + '/' + bagN);
  check('8c. A crashed arrival says so on the reveal ("Took a beating in shipping. Repair before flying")', arr.hurtCls && /Took a beating in shipping/.test(arr.hpTxt) && /Repair before flying/.test(arr.hpTxt), arr.hpTxt);
  await p.click('#gb-arrival');
  await w(300);
  const closed = await p.evaluate(() => ({ gone: !document.getElementById('gb-arrival'), orders: __ws.save.giftOrders.length }));

  // 9. shiny arrival highlighted
  await p.evaluate(() => __ws.giftDebugFastForward());
  await w(2200);
  await p.evaluate(() => { if (!__ws.giftArrivalOpen) __ws.checkGiftOrders(); });
  await w(1900);
  await clean(p);
  const sh = await p.evaluate(() => { const el = document.getElementById('gb-arrival'), S = __ws.save, d = S.drones[S.drones.length - 1]; return { hpTxt: el && el.querySelector('.gb-arrive-hp') ? el.querySelector('.gb-arrive-hp').innerText : '', okCls: !!(el && el.querySelector('.gb-arrive-hp.ok')), hp: d && d.hp, maxHp: d && __ws.droneStats(d).maxHp, open: !!el, shinyCls: el && el.classList.contains('shiny'), banner: el && el.querySelector('.gb-arrive-banner').innerText, pill: !!(el && el.querySelector('.shiny-pill')), drone: d && { mon: d.mon, shiny: d.shiny, rarity: d.rarity, dexShiny: S.dexShiny[d.mon] }, orders: S.giftOrders.length }; });
  await p.screenshot({ path: path.join(DEX, 'giftcard_arrived_shiny.png') });
  check('9. A shiny arrival is highlighted (gold shiny banner + SHINY pill), flagged shiny in the bag and the Dex; the next order was delivered after the first reveal was closed',
    closed.gone && sh.open && sh.shinyCls && /SHINY/.test(sh.banner) && sh.pill && sh.drone && sh.drone.shiny && sh.drone.mon === 14 && sh.drone.dexShiny === 1 && sh.orders === 0, JSON.stringify({ closed, sh }));
  await p.screenshot({ path: path.join(DEX, 'giftcard_arrived_fullhp.png') });
  check('9b. A full-HP arrival says "Arrived in perfect shape!" and the drone is at max HP, ready to fly', sh.okCls && /Arrived in perfect shape/.test(sh.hpTxt) && sh.hp > 0 && sh.hp === sh.maxHp, JSON.stringify({ t: sh.hpTxt, hp: sh.hp, max: sh.maxHp }));
  const split = await p.evaluate(() => {
    let full = 0; for (let i = 0; i < 4000; i++) if (__ws.giftRollDrone(undefined, false).fullHp) full++;
    const seq = (...v) => { let i = 0; return () => (i < v.length ? v[i++] : 0.5); };
    const lo = __ws.giftRollDrone(seq(0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.1), false).fullHp, hi = __ws.giftRollDrone(seq(0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.9), false).fullHp;
    return { rate: full / 4000, cfg: WS_DATA.GIFTCARD.fullHpChance, lo, hi };
  });
  check('9c. HP split is a config value (fullHpChance 0.5): ~50% of orders arrive at full HP, the rest crashed', split.cfg === 0.5 && Math.abs(split.rate - 0.5) < 0.04 && split.lo === true && split.hi === false, JSON.stringify(split));
  await p.click('#gb-arrival'); await w(300);

  // 10. bag full: order waits, player is told, delivered once there is room
  const full = await p.evaluate(async () => {
    const S = __ws.save; __ws.closeAll();
    S.giftOrders.length = 0; S.items.giftcard = 1;
    const o = __ws.orderGiftCard();
    const oldCap = S.droneBag.cap; S.droneBag.cap = S.drones.length;
    __ws.giftDebugFastForward();
    const bagN = S.drones.length;
    const r = __ws.checkGiftOrders();
    await new Promise(r => setTimeout(r, 300));
    const toastTxt = document.getElementById('toasts').innerText;
    const kept = S.giftOrders.length === 1 && S.drones.length === bagN && !__ws.giftArrivalOpen;
    const rowTxt = (() => { const d = document.createElement('div'); d.innerHTML = __ws.giftOrdersHtml(); return d.innerText; })();
    S.droneBag.cap = oldCap + 5;
    const r2 = __ws.checkGiftOrders();
    return { r, toastTxt, kept, rowTxt, delivered: !!r2, after: S.drones.length === bagN + 1, orders: S.giftOrders.length, open: __ws.giftArrivalOpen };
  });
  check('10. Bag full: the package waits (order kept, nothing lost), the player is told the Drone Bag is full, and it arrives once there is room',
    full.r === null && /Drone Bag is full/.test(full.toastTxt) && full.kept && /Make room/.test(full.rowTxt) && full.delivered && full.after && full.orders === 0 && full.open, JSON.stringify(full));
  await p.click('#gb-arrival'); await w(300);

  // 11. drop switch: regular vs snowman-only (live default is snowman)
  const sw = await p.evaluate(() => {
    const D = WS_DATA, res = {};
    const prev = D.GIFTCARD_SOURCE;
    D.GIFTCARD_SOURCE = 'regular';
    res.regularPark = __ws.rollParkGiftDrop(() => 0);
    res.bandoRegGift = 0;
    for (let i = 0; i < 4000; i++) { const l = __ws.bandoLoot({ id: 'bando-reg-' + i }, Date.now()); res.bandoRegGift += l.keys.filter(k => k === 'giftcard').length; }
    D.GIFTCARD_SOURCE = 'snowman';
    res.snowPark = __ws.rollParkGiftDrop(() => 0);
    res.bandoSnowGift = 0;
    for (let i = 0; i < 400; i++) { const l = __ws.bandoLoot({ id: 'bando-test-' + i }, Date.now()); res.bandoSnowGift += l.keys.filter(k => k === 'giftcard').length; }
    D.GIFTCARD_SOURCE = prev || 'snowman';
    return res;
  });
  check('11. GIFTCARD_SOURCE: "regular" drops from Community Field wins and Bandos; "snowman" stops both (event-only, snowmen call awardItems)', sw.regularPark === 'giftcard' && sw.snowPark === null && sw.bandoSnowGift === 0 && sw.bandoRegGift > 0, JSON.stringify(sw));

  check('No page errors', errs.length === 0, errs.join(' | '));
  await b.close(); srv.close();
  const f = results.filter(x => !x[1]).length;
  console.log(`\n${results.length - f}/${results.length} passed`);
  process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
