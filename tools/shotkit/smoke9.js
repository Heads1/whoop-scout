// Smoke test 9: all 14 v0.9.0 requirements end-to-end.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => { results.push([name, !!ok, detail]); console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? '  — ' + detail : '')); };

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const PORT = srv.address().port;
  const BASE = `http://127.0.0.1:${PORT}/?mock=40.78,-73.97&mockcloud=1&nooverpass=1&noweather=1&noradio=1&time=day&weather=clear`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  const open = async (q, ctx) => {
    const p = await (ctx || b).newPage();
    await p.setViewport({ width: 412, height: 915 });
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + q, { waitUntil: 'domcontentloaded' });
    await w(3800);
    return p;
  };

  // ---------------------------------------------------------------- 1. XP curve, Walking XP + jitter filter, Rare Prop Sets
  let ctx = await b.createBrowserContext();
  let p = await open('&fresh=1&autologin=1&any=1&starter=1&bag=1&bux=5000', ctx);
  await p.mouse.click(380, 120); await w(800);

  // Note 1: XP curve
  const xpCurve = await p.evaluate(() => ({
    l1: __ws.xpNeed(1), l5: __ws.xpNeed(5), l10: __ws.xpNeed(10), l20: __ws.xpNeed(20),
    l30: __ws.xpNeed(30), l40: __ws.xpNeed(40), l50: __ws.xpNeed(50), l90: __ws.xpNeed(90)
  }));
  check('1. XP curve Option B (1-30 unchanged: 5:700, 10:2000, 20:7000, 30:15700; 40:33700, 50:141600, 90:8134200)',
    xpCurve.l5 === 700 && xpCurve.l10 === 2000 && xpCurve.l20 === 7000 && xpCurve.l30 === 15700
      && xpCurve.l40 === 33700 && xpCurve.l50 === 141600 && xpCurve.l90 === 8134200,
    JSON.stringify(xpCurve));

  // Note 2: Walking XP +500m milestone, jitter filter, speed-lock filter, persistence
  const walkRes = await p.evaluate(() => {
    const startXp = __ws.save.xp;
    const startLvl = __ws.save.level;
    const lat0 = 40.78, lon0 = -73.97;
    const stepLat = m => m / 111111;
    // Seed anchor at (lat0, lon0) with good accuracy
    __ws.onLocation(lat0, lon0, 6);
    // Jitter step < 4m (should be ignored)
    __ws.onLocation(lat0 + stepLat(2), lon0, 8);
    const afterJitter = __ws.save.walkXpM;
    // Poor accuracy > 35m (should be ignored)
    __ws.onLocation(lat0 + stepLat(60), lon0, 50);
    const afterBadAcc = __ws.save.walkXpM;
    // Walk 600 m in 5 clean 120 m segments (well below 20 km/h if mocked or within step threshold < 200m)
    // Wait: onLocation checks dt speed only against lastWalkFixT; space timestamps via short synthetic steps < 200m
    // Actually dt is real Date.now() (<1ms), so 120m in 1ms > 20 km/h! Wait: let's verify speed check and test realistic walk vs fast spike.
    return { startXp, startLvl, afterJitter, afterBadAcc };
  });
  const walkReal = await p.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const stepLat = m => m / 111111;
    let lat = 40.78, lon = -73.97;
    // Teleport >= 200 m re-anchors without granting XP
    __ws.onLocation(lat + stepLat(250), lon, 6);
    lat += stepLat(250);
    const afterSpike = __ws.save.walkXpM;
    // Clear speed hysteresis with 3 stationary fixes if triggered, then wait 1.5 s and walk 5 m (~12 km/h)
    __ws.onLocation(lat, lon, 6); __ws.onLocation(lat, lon, 6); __ws.onLocation(lat, lon, 6);
    await wait(1500);
    lat += stepLat(5);
    __ws.onLocation(lat, lon, 6);
    const afterStep = __ws.save.walkXpM;
    // Set walkXpM = 496 and take one clean 5 m step after 1.5 s -> triggers +35 XP milestone & wraps walkXpM
    const xpBefore = __ws.save.xp + __ws.save.level * 10000;
    __ws.save.walkXpM = 496;
    await wait(1500);
    lat += stepLat(5);
    __ws.onLocation(lat, lon, 6);
    const xpAfter = __ws.save.xp + __ws.save.level * 10000;
    return { afterSpike, afterStep, remAfterMilestone: __ws.save.walkXpM, xpGain: xpAfter - xpBefore };
  });
  check('2. Walking XP filters jitter/bad-GPS/fast spikes and awards +12 XP at 500 m',
    walkRes.afterJitter === 0 && walkRes.afterBadAcc === 0 && walkReal.afterSpike === 0 && walkReal.afterStep >= 4 && walkReal.xpGain === 12 && walkReal.remAfterMilestone < 20,
    JSON.stringify({ walkRes, walkReal }));

  // Note 3: Rare Prop Sets
  const propsCheck = await p.evaluate(() => {
    const item = window.WS_DATA.ITEMS.props;
    let psProps = 0;
    for (let i = 0; i < 400; i++) {
      const h = __ws.rollPropStopHaul(3);
      psProps += h.filter(k => k === 'props').length;
    }
    return { rarity: item.rarity, price: item.price, psPropsOver400: psProps };
  });
  check('3. Prop Set is rare ($H 180) with low Prop-Stop drop rate',
    propsCheck.rarity === 'rare' && propsCheck.price === 180 && propsCheck.psPropsOver400 > 0 && propsCheck.psPropsOver400 < 120,
    JSON.stringify(propsCheck));

  // ---------------------------------------------------------------- 4 & 5. Drone Bag 3-across square tile grid + Drone Detail page
  await p.evaluate(() => {
    const d2 = __ws.makeMonDrone(4, { id: 'd-test-2', origin: 'Riverside Park', sex: 'f', shiny: true, ivs: [12, 13, 14] });
    const d3 = __ws.makeMonDrone(7, { id: 'd-test-3', origin: 'East Field', sex: 'm', ivs: [9, 10, 11] });
    __ws.save.drones.push(d2, d3);
    __ws.openDroneBag();
  });
  await w(250);
  const gridGeo = await p.evaluate(() => {
    const grid = document.querySelector('.drone-grid');
    const tiles = Array.from(document.querySelectorAll('.drone-tile'));
    const rects = tiles.map(t => t.getBoundingClientRect());
    const square = rects.every(r => Math.abs(r.width - r.height) <= 3);
    const sameRow3 = rects.length >= 3 && Math.abs(rects[0].top - rects[1].top) < 3 && Math.abs(rects[1].top - rects[2].top) < 3;
    const onlyArtHp = tiles.every(t => !!(t.querySelector('img.mon-img') || t.querySelector('canvas')) && !!t.querySelector('.hp-track') && !!t.querySelector('.dt-hp-txt') && /^\d+\/\d+$/.test(t.querySelector('.dt-hp-txt').textContent.trim()) && !t.querySelector('.parts-chip'));
    return { hasGrid: !!grid, count: tiles.length, square, sameRow3, onlyArtHp };
  });
  check('4. Drone Bag is a 3-across square tile grid showing only drone art + HP',
    gridGeo.hasGrid && gridGeo.count >= 3 && gridGeo.square && gridGeo.sameRow3 && gridGeo.onlyArtHp,
    JSON.stringify(gridGeo));

  // Tap shiny tile -> Drone Detail page
  await p.click('[data-tile="d-test-2"]'); await w(250);
  const detailInfo = await p.evaluate(() => {
    const wrap = document.querySelector('.dd-hero') && document.querySelector('.dd-hero').parentElement;
    const txt = wrap ? wrap.textContent : '';
    return {
      hasWrap: !!wrap,
      hasRepair: !!document.getElementById('dd-repair'),
      hasFly: !!document.getElementById('dd-fly'),
      hasTeardown: !!document.getElementById('dd-tear'),
      moves: document.querySelectorAll('.dex-move-row').length,
      hasShiny: !!document.querySelector('.dd-hero .shiny-corner-logo'),
      hasSex: !!document.querySelector('.dd-details .sexg'),
      hasCaughtPlace: /Riverside Park/.test(txt),
      hasCaughtDate: /Bought at:/.test(txt),
      hasStats: /HP/.test(txt) && /DMG/.test(txt) && /DEF/.test(txt)
    };
  });
  check('5. Tapping a tile opens Drone Detail page with Repair, Fly, Teardown, 4 moves, stats, gender/shiny & caught place/date',
    detailInfo.hasWrap && detailInfo.hasRepair && detailInfo.hasFly && detailInfo.hasTeardown && detailInfo.moves === 4 && detailInfo.hasShiny && detailInfo.hasSex && detailInfo.hasCaughtPlace && detailInfo.hasCaughtDate && detailInfo.hasStats,
    JSON.stringify(detailInfo));
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await w(200);

  // ---------------------------------------------------------------- 6 & 10. Shop in-place update (no flash) + random seeded inventory / SOLD OUT
  const shopCheck = await p.evaluate(() => {
    const s = __ws.spots.find(x => x.kind === 'shop');
    const invA = __ws.shopInventory(s, 1795668519057);
    const invB = __ws.shopInventory(s, 1795668519057 + 24 * 3600 * 1000 + 5000);   // fix E: stock rotates at local midnight (was every 3 h)
    const allKeys = WS_DATA.CLOTHES_CATALOG.map(c => c.key);
    const hasMissingOrOut = inv => allKeys.some(k => inv.stock[k] == null || inv.stock[k] === 0);
    const someOmittedOrSold = hasMissingOrOut(invA) && hasMissingOrOut(invB);
    const differs = JSON.stringify(invA.stock) !== JSON.stringify(invB.stock);
    __ws.openShop(s);
    window.__shopNodeBefore = document.querySelector('.clerk-card');
    return { stockA: invA.stock, stockB: invB.stock, someOmittedOrSold, differs };
  });
  await w(200);
  const buyAction = await p.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('.price-btn[data-buy-cloth]')).find(b => !b.disabled);
    if (!btn) return { ok: false };
    const k = btn.dataset.buyCloth;
    const buxBefore = __ws.save.bux;
    btn.click();
    const sameNode = document.querySelector('.clerk-card') === window.__shopNodeBefore;
    const buxText = document.getElementById('shop-bux').textContent;
    const ownSpan = document.querySelector(`[data-own="${k}"]`);
    return {
      ok: true,
      k,
      sameNode,
      buxDropped: __ws.save.bux < buxBefore,
      ownInc: __ws.save.ownedClothes.includes(k),
      ownSpanSynced: ownSpan && ownSpan.textContent.includes('in wardrobe'),
      buxHeaderSynced: !!buxText
    };
  });
  check('6. Shop purchase updates counters in place without closing/rebuilding modal (no flash)',
    buyAction.ok && buyAction.sameNode && buyAction.buxDropped && buyAction.ownInc && buyAction.ownSpanSynced && buyAction.buxHeaderSynced,
    JSON.stringify(buyAction));
  check('10. Shop inventory is randomly seeded per 3h window with omitted/SOLD OUT items',
    shopCheck.someOmittedOrSold && shopCheck.differs,
    JSON.stringify(shopCheck));
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await w(200);

  // ---------------------------------------------------------------- 7. OSM real-world place names (hidden on map, shown in open panels + park inheritance + fallback)
  const osmCheck = await p.evaluate(() => {
    const fakeOverpass = {
      elements: [
        { type: 'way', id: 100, center: { lat: 40.7805, lon: -73.9705 }, bounds: { minlat: 40.779, maxlat: 40.782, minlon: -73.972, maxlon: -73.969 }, tags: { leisure: 'park', name: 'Riverside Park' } },
        { type: 'node', id: 101, lat: 40.7807, lon: -73.9703, tags: { leisure: 'playground' } },
        { type: 'node', id: 102, lat: 40.7812, lon: -73.9685, tags: { amenity: 'cafe', name: 'Bluebird Café' } },
        { type: 'node', id: 103, lat: 40.7820, lon: -73.9710, tags: { amenity: 'library' } }
      ]
    };
    const parsed = __ws.parseOverpass(fakeOverpass, { lat: 40.78, lon: -73.97 });
    const pg = parsed.find(x => x.id === 'osm-node-101');
    const cafe = parsed.find(x => x.id === 'osm-node-102');
    const unnamedLib = parsed.find(x => x.id === 'osm-node-103');
    const mapPinsHaveText = Array.from(document.querySelectorAll('.spot-marker')).some(m => m.textContent.trim().length > 0);

    // Open a Battle Ground with real place name vs without
    __ws.openBattleGround(pg);
    const bgTitleNamed = document.querySelector('.big-title') ? document.querySelector('.big-title').textContent : '';
    while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click();

    __ws.openBattleGround({ id: 'plain-1', kind: 'battle', lat: 40.78, lon: -73.97, tier: 1, label: 'Battle Ground' });
    const bgTitleFallback = document.querySelector('.big-title') ? document.querySelector('.big-title').textContent : '';
    while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click();

    return {
      pgLabel: pg && pg.label,
      cafeLabel: cafe && cafe.label,
      libLabel: unnamedLib && unnamedLib.label,
      mapPinsHaveText,
      bgTitleNamed,
      bgTitleFallback
    };
  });
  check('7. OSM POI names inherited/derived, hidden on map pins, shown in panels with fallback',
    osmCheck.pgLabel === 'Riverside Park Playground' && osmCheck.cafeLabel === 'Bluebird Café' && osmCheck.libLabel === 'Library' && !osmCheck.mapPinsHaveText && osmCheck.bgTitleNamed === 'Riverside Park Playground' && osmCheck.bgTitleFallback === 'Battle Ground',
    JSON.stringify(osmCheck));

  // ---------------------------------------------------------------- 8, 9 & 12. Gym full-body scene + Prop-Stop inside Gym + Gym leader outfit equip
  const gymInfo = await p.evaluate(() => {
    const g = __ws.spots.find(x => x.kind === 'gym');
    __ws.save.spinCooldowns = {};
    __ws.openGym(g);
    return { id: g.id, leader: g.leader, hasCanvas: !!document.getElementById('gym-scene-cvs'), hasSpinBtn: !!document.getElementById('gym-spin-btn'), hasChallenge: !!document.getElementById('bg-boss') };
  });
  await w(350);
  const gymSceneOk = await p.evaluate(() => {
    const c = document.getElementById('gym-scene-cvs');
    if (!c) return { ok: false };
    const cx = c.getContext('2d');
    const d = cx.getImageData(0, 0, c.width, c.height).data;
    let nonZero = 0;
    for (let i = 0; i < d.length; i += 400) if (d[i] + d[i + 1] + d[i + 2] > 20) nonZero++;
    return { ok: nonZero > 20, nonZero, w: c.width, h: c.height };
  });
  await p.click('#gym-spin-btn'); await w(250);
  const gymSpinRes = await p.evaluate(id => ({
    cooled: (__ws.save.spinCooldowns[id + ':spin'] || 0) > Date.now(),
    disabled: document.getElementById('gym-spin-btn').disabled,
    meta: document.getElementById('gym-spin-msg').textContent
  }), gymInfo.id);
  check('8. Gym embeds working Prop-Stop spin button with cooldown',
    gymInfo.hasSpinBtn && gymSpinRes.cooled && gymSpinRes.disabled && /\+20 XP/.test(gymSpinRes.meta),
    JSON.stringify(gymSpinRes));
  check('9. Gym screen renders animated full-scene arena + celeb pilot + boss drone',
    gymInfo.hasCanvas && gymInfo.hasChallenge && gymSceneOk.ok,
    JSON.stringify(gymSceneOk));
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await w(200);

  // Note 12: Gym leader outfit unlock & equip in Wardrobe
  const outfitRes = await p.evaluate(() => {
    const lead = window.WS_DATA.LEADERS[0];
    if (!__ws.save.cosmetics.includes(lead.cosmetic)) __ws.save.cosmetics.push(lead.cosmetic);
    __ws.openWardrobe();
    const btns = Array.from(document.querySelectorAll('.cosmetic-btn'));
    const target = btns.find(b => b.dataset.cos === lead.cosmetic);
    if (target) target.click();
    const meta = window.WS_DATA.COSMETICS[lead.cosmetic];
    return {
      btnCount: btns.length,
      equipped: __ws.save.gear.worn && __ws.save.gear.worn[meta.slot] === lead.cosmetic,
      isOn: !!document.querySelector(`[data-cos="${lead.cosmetic}"]`) && document.querySelector(`[data-cos="${lead.cosmetic}"]`).classList.contains('equipped'),
      slot: meta.slot,
      cosmetic: lead.cosmetic
    };
  });
  check('12. Unlocked gym leader outfits are equippable in Wardrobe and persist into save.gear.worn',
    outfitRes.btnCount >= 1 && outfitRes.equipped && outfitRes.isOn,
    JSON.stringify(outfitRes));
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await w(200);

  // ---------------------------------------------------------------- 11. Screensaver mode (button above Drone Bag, Settings toggle, blackout + wake)
  await p.evaluate(() => __ws.openSettings()); await w(200);
  const ssToggleBefore = await p.evaluate(() => __ws.save.settings.screensaver);
  await p.evaluate(() => { const el = document.getElementById('st-screensaver'); el.scrollIntoView({ block: 'center' }); el.click(); });
  await w(150);
  const ssToggleAfter = await p.evaluate(() => __ws.save.settings.screensaver);
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await w(200);
  const ssPos = await p.evaluate(() => {
    const ss = document.getElementById('btn-screensaver').getBoundingClientRect();
    const db = document.getElementById('btn-dronebag').getBoundingClientRect();
    return { ssBottom: ss.bottom, dbTop: db.top, dx: Math.abs(ss.left - db.left), w: ss.width, h: ss.height };
  });
  await p.click('#btn-screensaver'); await w(200);
  const ssActive = await p.evaluate(() => {
    const el = document.getElementById('screensaver');
    return { hidden: el.classList.contains('hidden'), bg: getComputedStyle(el).backgroundColor };
  });
  await p.click('#screensaver'); await w(200);
  const ssWoke = await p.evaluate(() => document.getElementById('screensaver').classList.contains('hidden'));
  check('11. Screensaver button sits above Drone Bag, Settings toggle works, blackout activates & wakes on tap',
    ssPos.ssBottom <= ssPos.dbTop - 4 && ssPos.dx < 6 && ssToggleBefore === false && ssToggleAfter === true && !ssActive.hidden && /0, 0, 0/.test(ssActive.bg) && ssWoke,
    JSON.stringify({ ssPos, ssToggleBefore, ssToggleAfter, ssActive, ssWoke }));

  // ---------------------------------------------------------------- 13 & 14. Encounter zoom intro (non-shiny) + "NEW" uncaught badge
  // Ensure spawn[0] is NOT owned in Dex and NOT shiny
  const encSetup = await p.evaluate(() => {
    const sp = __ws.spawns[0];
    sp.shiny = false;
    delete __ws.save.dex[sp.mon];
    __ws.startWildFight(sp);
    return sp.mon;
  });
  await w(150);
  const introRunning = await p.evaluate(() => ({
    hasEncIntro: !!document.getElementById('encounter-intro'),
    noShinyIntro: !document.getElementById('shiny-intro'),
    scale: document.querySelector('#encounter-intro .si-stage') ? document.querySelector('#encounter-intro .si-stage').style.transform : ''
  }));
  await p.waitForSelector('#f2', { timeout: 4000 });
  const newBadgeUncaught = await p.evaluate(() => !!document.getElementById('f2-new-badge'));
  await p.click('[data-cmd="flee"]'); await w(250);

  // Now mark the same species Owned (dex === 2) and start another fight -> NO "NEW" badge
  await p.evaluate(mon => {
    const sp = __ws.spawns[0];
    sp.shiny = false;
    __ws.save.dex[mon] = 2;
    __ws.startWildFight(sp);
  }, encSetup);
  await p.waitForSelector('#f2', { timeout: 4000 });
  const newBadgeOwned = await p.evaluate(() => !!document.getElementById('f2-new-badge'));
  await p.click('[data-cmd="flee"]'); await w(200);

  check('13. Non-shiny wild encounter plays zoom-in close-up intro without shiny effects',
    introRunning.hasEncIntro && introRunning.noShinyIntro && /scale\(/.test(introRunning.scale),
    JSON.stringify(introRunning));
  check('14. "NEW" uncaught badge shows on enemy card when not owned, hidden when owned',
    newBadgeUncaught === true && newBadgeOwned === false,
    JSON.stringify({ newBadgeUncaught, newBadgeOwned }));

  await p.close(); await ctx.close();
  check('no page errors', errs.length === 0, JSON.stringify(errs));
  const failed = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  await b.close(); srv.close();
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
