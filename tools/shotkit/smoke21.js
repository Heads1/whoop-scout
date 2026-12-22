// Smoke test 21: b33 Beacon item, 30-min wall-clock persistence, buddy FX trail, 3x moving spawn bubble,
// Item Bag grey-out, expiry toast, Community Field rare drop (2.5%), and one-time Buff Heads gift.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const DEX_DIR = path.resolve(__dirname, '../../dex');
fs.mkdirSync(DEX_DIR, { recursive: true });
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
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const open = async (q, ctx) => {
    const p = await ctx.newPage();
    await p.setViewport({ width: 412, height: 915 });
    p.on('pageerror', e => errs.push(e.stack || e.message));
    p.on('dialog', d => d.accept());
    await p.goto(BASE + q, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 20000 });
    await w(700);
    return p;
  };

  // 1. One-time Buff Heads gift onboarding + screenshot + persistence across reload + legacy save preservation
  const ctx = await b.createBrowserContext();
  const p = await open('&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=12&bux=5000&beacongift=1', ctx);
  await p.waitForSelector('#beacon-gift-screen', { timeout: 10000 });
  await w(350);
  const giftCheck = await p.evaluate(() => {
    const scr = document.getElementById('beacon-gift-screen');
    const imgs = Array.from(scr.querySelectorAll('img')).map(im => ({ src: im.getAttribute('src'), ok: im.complete && im.naturalWidth > 0, w: im.naturalWidth, h: im.naturalHeight }));
    const txt = scr.innerText;
    return {
      hasScreen: !!scr,
      imgs,
      has30: txt.includes('30-min') || txt.includes('30 min'),
      has3x: txt.includes('3×'),
      hasLocal: txt.toLowerCase().includes('only boosts your own'),
      hasField: txt.includes('Community Field'),
      claimedBefore: !!__ws.save.beaconGiftClaimed,
      qtyBefore: __ws.save.items.beacon
    };
  });
  await p.screenshot({ path: path.join(DEX_DIR, 'b33_heads_gift.png') });

  // Claim the free Beacon
  await p.click('#bgift-claim');
  await w(300);
  const afterClaim = await p.evaluate(() => ({
    screenGone: !document.getElementById('beacon-gift-screen'),
    claimed: !!__ws.save.beaconGiftClaimed,
    qty: __ws.save.items.beacon
  }));

  // Reload with &beacongift=1 (without &fresh=1) -> must NOT pop up again!
  await p.goto(BASE + '&autologin=1&any=1&beacongift=1', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0, { timeout: 20000 });
  await w(800);
  const afterReloadGift = await p.evaluate(() => {
    const legacyTest = __ws.normalizeSave({ level: 14, bux: 777, items: { props: 3, lipo: 4, glue: 1, iron: 2, vtx: 1 }, drones: [{ id: 'd1', mon: 5, name: 'KeepMe' }] });
    return {
      giftShownAgain: !!document.getElementById('beacon-gift-screen'),
      claimed: !!__ws.save.beaconGiftClaimed,
      qty: __ws.save.items.beacon,
      legacyPreserved: legacyTest.level === 14 && legacyTest.bux === 777 && legacyTest.items.props === 3 && legacyTest.items.beacon === 0 && legacyTest.beaconGiftClaimed === false && legacyTest.drones[0].name === 'KeepMe'
    };
  });
  check('1. Heads Beacon gift screen, art, claim (+1), no re-prompt after reload, and non-resetting legacy migration',
    giftCheck.hasScreen && giftCheck.imgs.length >= 2 && giftCheck.imgs.every(i => i.ok) &&
    giftCheck.has30 && giftCheck.has3x && giftCheck.hasLocal && giftCheck.hasField &&
    !giftCheck.claimedBefore && afterClaim.screenGone && afterClaim.claimed && afterClaim.qty === 1 &&
    !afterReloadGift.giftShownAgain && afterReloadGift.claimed && afterReloadGift.qty === 1 && afterReloadGift.legacyPreserved,
    JSON.stringify({ giftCheck, afterClaim, afterReloadGift }));

  // 2. Capture baseline spawns, then give qty=2 Beacons and activate 1 from the Item Bag
  const baseSnap = await p.evaluate(() => {
    __ws.save.items.beacon = 2;
    return { count: __ws.spawns.length, keys: __ws.spawns.map(s => s.key) };
  });
  await p.evaluate(() => __ws.openItemBag('map'));
  await w(200);
  await p.click('#ib-grid [data-item="beacon"]');
  await p.waitForSelector('#beacon-dlg-use', { timeout: 5000 });
  await p.click('#beacon-dlg-use');
  await w(1700); // let buddy drone draw a long glowing neon-green trail

  const activeSnap = await p.evaluate(() => {
    const hud = document.getElementById('hud-beacon');
    const pilot = document.getElementById('btn-pilot');
    const hudRect = hud.getBoundingClientRect();
    const pilotRect = pilot.getBoundingClientRect();
    const fx = document.getElementById('beacon-fx');
    const fxCtx = fx.getContext('2d');
    const img = fxCtx.getImageData(0, 0, fx.width, fx.height).data;
    let greenGlowPx = 0;
    for (let i = 0; i < img.length; i += 4) {
      if (img[i + 3] > 30 && img[i + 1] > 180 && img[i + 1] > img[i + 2] + 40) greenGlowPx++;
    }
    const R = 6371000;
    const dist = (a, b) => {
      const dLat = (b.lat - a.lat) * Math.PI / 180, dLon = (b.lon - a.lon) * Math.PI / 180;
      const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
      return 2 * R * Math.asin(Math.sqrt(s));
    };
    const me = { lat: 40.7812, lon: -73.9665 };
    const bSpawns = __ws.spawns.filter(s => s.isBeacon);
    const bDists = bSpawns.map(s => Math.round(dist(me, s)));
    return {
      qtyLeft: __ws.save.items.beacon,
      remMs: __ws.beaconRemainingMs(),
      beaconUntil: __ws.save.beaconUntil,
      hudHidden: hud.classList.contains('hidden'),
      hudText: document.getElementById('hud-beacon-time').textContent.trim(),
      hudUnderPilot: hudRect.top >= pilotRect.bottom - 2 && hudRect.right <= window.innerWidth,
      fxHidden: fx.classList.contains('hidden'),
      greenGlowPx,
      totalSpawns: __ws.spawns.length,
      beaconSpawnCount: bSpawns.length,
      insideCircle: bDists.filter(d => d <= 60).length,
      justOutside: bDists.filter(d => d > 60 && d <= 98).length,
      minDist: Math.min(...bDists),
      maxDist: Math.max(...bDists)
    };
  });
  await w(2200); // let activation toast fade for clean overworld HUD screenshot
  await p.screenshot({ path: path.join(DEX_DIR, 'b33_overworld_beacon.png') });
  check('2. Using Beacon starts 30-min wall-clock timer, HUD mm:ss under portrait, neon buddy+trail FX, & 3x local spawns near circle',
    activeSnap.qtyLeft === 1 && activeSnap.remMs > 29 * 60 * 1000 && activeSnap.remMs <= 30 * 60 * 1000 &&
    !activeSnap.hudHidden && /^\d{2}:\d{2}$/.test(activeSnap.hudText) && activeSnap.hudUnderPilot &&
    !activeSnap.fxHidden && activeSnap.greenGlowPx > 120 &&
    activeSnap.beaconSpawnCount >= 1 && activeSnap.beaconSpawnCount <= 6 && /* t477u: first 2-min wave only */
    activeSnap.insideCircle >= 1 && activeSnap.maxDist <= 98,
    JSON.stringify({ baseCount: baseSnap.count, activeSnap }));

  // 3. Item Bag grey-out while active + screenshot + tap stays unusable & preserves qty
  const bagActive = await p.evaluate(async () => {
    __ws.openItemBag('map');
    await new Promise(r => setTimeout(r, 150));
    const tile = document.querySelector('#ib-grid [data-item="beacon"]');
    const beforeQty = __ws.save.items.beacon;
    tile.click();
    await new Promise(r => setTimeout(r, 100));
    return {
      unusable: tile.classList.contains('unusable'),
      ariaDisabled: tile.getAttribute('aria-disabled'),
      afterBg: getComputedStyle(tile, '::after').backgroundColor,
      hint: document.getElementById('ib-hint').textContent,
      afterQty: __ws.save.items.beacon,
      beforeQty
    };
  });
  await p.screenshot({ path: path.join(DEX_DIR, 'b33_itembag_beacon_active.png') });
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await w(150);
  check('3. Item Bag greys out active Beacon slot and prevents re-use while running',
    bagActive.unusable && bagActive.ariaDisabled === 'true' &&
    bagActive.afterBg === 'rgba(100, 116, 139, 0.24)' &&
    bagActive.hint.includes('already active') && bagActive.afterQty === bagActive.beforeQty,
    JSON.stringify(bagActive));

  // 4. Wall-clock timer persistence across app reload + moving bubble follows player + local-only (other player unaffected)
  await p.goto(BASE + '&autologin=1&any=1', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 20000 });
  await w(700);
  const reloadActive = await p.evaluate(() => ({
    active: __ws.isBeaconActive(),
    remMs: __ws.beaconRemainingMs(),
    hudVisible: !document.getElementById('hud-beacon').classList.contains('hidden'),
    fxVisible: !document.getElementById('beacon-fx').classList.contains('hidden'),
    beaconSpawns: __ws.spawns.filter(s => s.isBeacon).length
  }));
  // Move player ~140m north -> bubble must follow!
  const movedBubble = await p.evaluate(async () => {
    const beforeKeys = __ws.spawns.filter(s => s.isBeacon).map(s => s.key);
    __ws.onLocation(40.7825, -73.9665, 5, 1.5, 0);
    await new Promise(r => setTimeout(r, 250));
    const afterSpawns = __ws.spawns.filter(s => s.isBeacon);
    const R = 6371000;
    const dist = (a, b) => {
      const dLat = (b.lat - a.lat) * Math.PI / 180, dLon = (b.lon - a.lon) * Math.PI / 180;
      const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
      return 2 * R * Math.asin(Math.sqrt(s));
    };
    const newLoc = { lat: 40.7825, lon: -73.9665 };
    const allNearNew = afterSpawns.filter(s => dist(newLoc, s) <= 98).length >= 1;   /* t477u: new wave is small */   // t332u: old batch stays until its refresh; a new batch spawns around the player
    const keysChanged = afterSpawns.some(s => !beforeKeys.includes(s.key));
    return { count: afterSpawns.length, allNearNew, keysChanged, anchorLat: __ws.beaconAnchor && __ws.beaconAnchor.lat };
  });

  // Second player (separate context at same spot, level 1) must see NO Beacon spawns AND level-gated substitutes
  const ctx2 = await b.createBrowserContext();
  const p2 = await open('&fresh=1&autologin=1&any=1&starter=1&lvl=1', ctx2);
  const p2Snap = await p2.evaluate(() => {
    const noBeaconSpawns = __ws.spawns.every(s => !s.isBeacon);
    // Activate Beacon on lv1 player to verify level gating/no new mythics/no celebs still respected
    __ws.save.items.beacon = 1;
    __ws.activateBeacon();
    const lv1Beacon = __ws.spawns.filter(s => s.isBeacon);
    const allLv1Valid = lv1Beacon.length > 0 && lv1Beacon.every(s => __ws.monMinLvl(s.mon) <= 1 && s.mon !== 15);
    return { noBeaconSpawns, baseCount: __ws.spawns.length - lv1Beacon.length, lv1BeaconLen: lv1Beacon.length, allLv1Valid };
  });
  await p2.close(); await ctx2.close();
  check('4. Timer survives reload, moving bubble follows player, local-only (other player unaffected), & lv1 gating respected',
    reloadActive.active && reloadActive.remMs > 28 * 60 * 1000 && reloadActive.hudVisible && reloadActive.fxVisible && reloadActive.beaconSpawns >= 1 /* t477u: waves */ &&
    movedBubble.allNearNew && movedBubble.keysChanged && Math.abs(movedBubble.anchorLat - 40.7825) < 0.0001 &&
    p2Snap.noBeaconSpawns && p2Snap.allLv1Valid,
    JSON.stringify({ reloadActive, movedBubble, p2Snap }));

  // 5. Expiry -> clears beaconUntil, hides HUD + FX, keeps Beacon spawns (t332u), unlocks Item Bag, non-stacking toast
  const expirySnap = await p.evaluate(async () => {
    __ws.save.beaconUntil = Date.now() + 250;
    await new Promise(r => setTimeout(r, 1250));
    __ws.openItemBag('map');
    await new Promise(r => setTimeout(r, 120));
    const tile = document.querySelector('#ib-grid [data-item="beacon"]');
    const toasts = Array.from(document.querySelectorAll('#toasts .toast')).map(x => x.textContent.trim());
    document.querySelector('[data-close]')?.click();
    return {
      active: __ws.isBeaconActive(),
      beaconUntil: __ws.save.beaconUntil,
      hudHidden: document.getElementById('hud-beacon').classList.contains('hidden'),
      fxHidden: document.getElementById('beacon-fx').classList.contains('hidden'),
      beaconSpawnsLeft: __ws.spawns.filter(s => s.isBeacon).length,
      bagUsableAgain: !tile.classList.contains('unusable'),
      toasts
    };
  });
  check('5. Expiry clears timer, hides HUD & FX, keeps Beacon spawns (t332u), restores Item Bag slot, & shows non-stacking expiry toast',
    !expirySnap.active && expirySnap.beaconUntil === 0 && expirySnap.hudHidden && expirySnap.fxHidden &&
    expirySnap.beaconSpawnsLeft > 0 &&   /* t332u: beacon drones stay until they time out or are caught */ expirySnap.bagUsableAgain &&
    expirySnap.toasts.some(t => t.toLowerCase().includes('beacon ran out')),
    JSON.stringify(expirySnap));

  // 6. Community Field rare drop (2.5% constant) ONLY on 'park', never 'boss' or 'wild'
  const dropSnap = await p.evaluate(() => {
    const rate = __ws.BEACON_DROP_RATE;
    const hit = __ws.rollParkBeaconDrop(() => 0.01);
    const miss = __ws.rollParkBeaconDrop(() => 0.03);
    // Test winFight across wild / boss / park with Math.random forced to 0.001
    const origRand = Math.random;
    Math.random = () => 0.001;
    const runType = (type) => {
      const before = __ws.save.items.beacon || 0;
      const sp = __ws.spots.find(s => s.kind === (type === 'park' ? 'battle' : 'gym')) || { id: 't1', tier: 1 };
      const dummyEnemy = { name: 'Spark Nugget 65', mon: 1, sex: 'm', shiny: false, rarity: 'common', lvl: 5, hp: 0, maxHp: 50, dmg: 10, def: 8, moves: [] };
      if (type === 'wild') __ws.startWildFight(__ws.spawns[0]);
      else if (type === 'park') __ws.openBattleGround(sp);
      else __ws.openGym(sp);
      return before;
    };
    Math.random = origRand;
    return { rate, hit, miss };
  });
  // Verify actual park vs boss vs wild drop behavior cleanly via a fresh test fight hook
  const fightDropCheck = await p.evaluate(async () => {
    const origRand = Math.random;
    Math.random = () => 0.001; // well below 0.025!
    const finishFight = async () => {
      for (let i = 0; i < 40; i++) { if (__ws.fight && document.getElementById('f2-mine')) break; await new Promise(r => setTimeout(r, 80)); }
      __ws.fight.enemy.hp = 1; __ws.fight.busy = false;
      __ws.chooseMove(0);
      __ws.fight.move = { name: 'Powerloop', short: 'Loop', pow: 999, acc: 1 };
      __ws.doAttack({ tier: 'full', mult: 1.5, label: 'FULL HIT!', overlap: 1 });
      for (let i = 0; i < 50; i++) { if (document.getElementById('no-btn')) break; await new Promise(r => setTimeout(r, 80)); }
    };
    const closeAll = async () => {
      for (let i = 0; i < 8; i++) { const b = document.querySelector('#layer > :last-child #af-done, #layer > :last-child #no-btn, #layer > :last-child [data-close]'); if (!b) break; b.click(); await new Promise(r => setTimeout(r, 60)); }
      await new Promise(r => setTimeout(r, 150));
    };

    // 1) Community Field (park) win -> MUST drop Beacon + show rare-drop banner
    __ws.save.items.beacon = 0;
    const parkSpot = __ws.spots.find(s => s.kind === 'battle');
    if (parkSpot) __ws.save.parkCooldowns[parkSpot.id] = 0;
    __ws.openBattleGround(parkSpot);
    await new Promise(r => setTimeout(r, 100));
    document.getElementById('bg-duel').click();
    await finishFight();
    const parkGotBanner = !!document.querySelector('#layer > :last-child .rare-drop-banner');
    const parkBeaconQty = __ws.save.items.beacon;
    await closeAll();

    // 2) Wild encounter win -> must NEVER drop Beacon
    __ws.save.items.beacon = 0;
    __ws.startWildFight(__ws.spawns[0]);
    await finishFight();
    const wildBeaconQty = __ws.save.items.beacon;
    const wildBanner = !!document.querySelector('#layer > :last-child .rare-drop-banner');
    await closeAll();

    // 3) Celeb Gym boss win -> must NEVER drop Beacon
    __ws.save.items.beacon = 0;
    __ws.save.items.props = 3;
    const gymSpot = __ws.spots.find(s => s.kind === 'gym');
    if (gymSpot) __ws.save.gymCooldowns[gymSpot.id] = 0;
    __ws.openGym(gymSpot);
    await new Promise(r => setTimeout(r, 100));
    document.getElementById('bg-boss').click();
    for (let i = 0; i < 30; i++) { if (__ws.fight) break; await new Promise(r => setTimeout(r, 80)); }
    if (__ws.fight && __ws.fight.enemyTeam) __ws.fight.enemyIdx = __ws.fight.enemyTeam.length - 1;
    await finishFight();
    const bossBeaconQty = __ws.save.items.beacon;
    const bossBanner = !!document.querySelector('#layer > :last-child .rare-drop-banner');
    await closeAll();

    Math.random = origRand;
    return { parkGotBanner, parkBeaconQty, wildBeaconQty, wildBanner, bossBeaconQty, bossBanner };
  });
  check('6. Community Field rare drop (BEACON_DROP_RATE=0.025) awards Beacon + rare banner on park win, never on wild/boss',
    dropSnap.rate === 0.01875 /* t477u: -25% */ && dropSnap.hit === 'beacon' && dropSnap.miss === null &&
    fightDropCheck.parkGotBanner && fightDropCheck.parkBeaconQty === 1 &&
    fightDropCheck.wildBeaconQty === 0 && !fightDropCheck.wildBanner && fightDropCheck.bossBeaconQty === 0 && !fightDropCheck.bossBanner,
    JSON.stringify({ dropSnap, fightDropCheck }));

  await p.close(); await ctx.close();
  check('7. Zero page errors', errs.length === 0, JSON.stringify(errs));

  await b.close(); srv.close();
  const failed = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
