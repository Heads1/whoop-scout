// Smoke test 20: b26 runtime audit of ALL 16 b23-era features + live item-bag grey tint everywhere.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const SHOT_DIR = path.resolve(__dirname, 'shots_v095');
fs.mkdirSync(SHOT_DIR, { recursive: true });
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
    await w(800);
    return p;
  };

  const ctx = await b.createBrowserContext();
  const p = await open('&fresh=1&autologin=1&any=0&starter=1&bag=1&lvl=12&bux=5000', ctx);

  // 1. Overworld Item Bag grey tint + live updating (VTX/LiPo unusable outside fight, Glue/Iron unusable at full HP -> usable when hurt, Props unusable without open gym -> usable when gym open in reach)
  const ovBag = await p.evaluate(async () => {
    __ws.save.items = { props: 2, lipo: 2, glue: 2, iron: 1, vtx: 2 };
    __ws.save.settings.anyDistance = false;
    __ws.save.drones.forEach(d => { d.hp = 999; });
    const g = __ws.spots.find(s => s.kind === 'gym');
    if (g) { g.lat = 40.79; g.lon = -73.98; __ws.save.gymCooldowns[g.id] = 0; }
    __ws.openItemBag('map');
    await new Promise(r => setTimeout(r, 150));
    const snap = () => {
      const out = {};
      document.querySelectorAll('#ib-grid .item-tile').forEach(t => {
        const cs = getComputedStyle(t);
        const afterBg = getComputedStyle(t, '::after').backgroundColor;
        out[t.dataset.item] = {
          unusable: t.classList.contains('unusable'),
          empty: t.classList.contains('empty'),
          ariaDisabled: t.getAttribute('aria-disabled'),
          bg: cs.backgroundColor,
          filter: cs.filter,
          afterBg
        };
      });
      return out;
    };
    const sAllFullNoGym = snap();

    // Damage a drone while Item Bag stays open -> Glue & Iron must live-update to usable!
    __ws.save.drones[0].hp = 10;
    __ws.refreshDroneViews();
    await new Promise(r => setTimeout(r, 80));
    const sHurtNoGym = snap();

    // Move an open gym within reach (enable anyDistance) while Item Bag stays open -> Props must live-update to usable!
    __ws.save.settings.anyDistance = true;
    __ws.renderSpots();
    await new Promise(r => setTimeout(r, 80));
    const sHurtWithGym = snap();

    // Put gym on cooldown -> Props must live-update back to unusable!
    __ws.spots.filter(x => x.kind === 'gym').forEach(x => { __ws.save.gymCooldowns[x.id] = Date.now() + 60000; });
    __ws.renderSpots();
    await new Promise(r => setTimeout(r, 80));
    const sGymCooling = snap();
    const toastCount = document.querySelectorAll('#toasts .toast').length;
    return { sAllFullNoGym, sHurtNoGym, sHurtWithGym, sGymCooling, toastCount };
  });
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_itembag_grey.png') });
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await w(150);

  check('1. Overworld Item Bag greys out unusable items (VTX/LiPo/full-HP Glue&Iron/no-gym Props) with grey card overlay & live updates',
    ovBag.sAllFullNoGym.vtx.unusable && ovBag.sAllFullNoGym.lipo.unusable &&
    ovBag.sAllFullNoGym.glue.unusable && ovBag.sAllFullNoGym.iron.unusable && ovBag.sAllFullNoGym.props.unusable &&
    ovBag.sAllFullNoGym.vtx.afterBg === 'rgba(100, 116, 139, 0.24)' &&
    !ovBag.sHurtNoGym.glue.unusable && !ovBag.sHurtNoGym.iron.unusable && ovBag.sHurtNoGym.props.unusable &&
    !ovBag.sHurtWithGym.props.unusable && ovBag.sGymCooling.props.unusable && ovBag.toastCount === 0,
    JSON.stringify({
      init: Object.fromEntries(Object.entries(ovBag.sAllFullNoGym).map(([k, v]) => [k, v.unusable])),
      hurt: Object.fromEntries(Object.entries(ovBag.sHurtNoGym).map(([k, v]) => [k, v.unusable])),
      withGym: ovBag.sHurtWithGym.props.unusable,
      coolGym: ovBag.sGymCooling.props.unusable
    }));

  // 2. In-fight Item Bag (#f2-items tray + openItemBag('fight')) grey tint & live updates
  const fightBag = await p.evaluate(async () => {
    __ws.save.drones.forEach(d => { d.hp = 999; });
    __ws.save.items = { props: 2, lipo: 2, glue: 2, iron: 1, vtx: 2 };
    const sp = __ws.spawns[0];
    __ws.startWildFight(sp);
    for (let i = 0; i < 40; i++) {
      if (__ws.fight && document.querySelector('[data-cmd="items"]')) break;
      await new Promise(r => setTimeout(r, 100));
    }
    __ws.onCmd('items');
    await new Promise(r => setTimeout(r, 120));
    const snapTray = () => {
      const out = {};
      document.querySelectorAll('#f2-items .f2-item').forEach(b => {
        out[b.dataset.fitem] = {
          unusable: b.classList.contains('unusable'),
          used: b.classList.contains('used'),
          afterBg: getComputedStyle(b, '::after').backgroundColor
        };
      });
      return out;
    };
    const tFull = snapTray();

    // Hurt drone, activate LiPo, stun enemy -> glue/iron become usable, lipo/vtx become unusable live!
    __ws.fight.drone.hp = 10;
    __ws.fight.lipoTurns = 2;
    __ws.fight.stunTurns = 2;
    __ws.fight.busy = false;
    __ws.updateFightUi();
    await new Promise(r => setTimeout(r, 80));
    const tHurtStun = snapTray();

    // Open full Item Bag sheet during fight -> must reflect exact same live fight usability!
    __ws.openItemBag('fight');
    await new Promise(r => setTimeout(r, 120));
    const sheetFight = {};
    document.querySelectorAll('#ib-grid .item-tile').forEach(t => {
      sheetFight[t.dataset.item] = t.classList.contains('unusable');
    });
    document.querySelector('#layer > :last-child [data-close]')?.click();
    await new Promise(r => setTimeout(r, 100));
    return { tFull, tHurtStun, sheetFight };
  });
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_fight_items_grey.png') });
  await p.evaluate(() => { if (__ws.fight) __ws.onCmd('flee'); });
  await w(250);
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await w(150);

  check('2. In-fight Items tray & in-fight Item Bag grey out Props, full-HP Glue/Iron, active LiPo, stunned/used VTX & update live',
    fightBag.tFull.props.unusable && fightBag.tFull.glue.unusable && fightBag.tFull.iron.unusable &&
    !fightBag.tFull.lipo.unusable && !fightBag.tFull.vtx.unusable &&
    fightBag.tFull.props.afterBg === 'rgba(100, 116, 139, 0.26)' &&
    !fightBag.tHurtStun.glue.unusable && !fightBag.tHurtStun.iron.unusable &&
    fightBag.tHurtStun.lipo.unusable && fightBag.tHurtStun.vtx.unusable &&
    fightBag.sheetFight.props && !fightBag.sheetFight.glue && fightBag.sheetFight.lipo && fightBag.sheetFight.vtx,
    JSON.stringify(fightBag));

  // 3. Settings has NO Test vibration button or status + single-pulse vibrateShort
  await p.evaluate(() => __ws.openSettings());
  await w(200);
  const vibChk = await p.evaluate(() => {
    const txt = document.getElementById('layer')?.innerText || '';
    const res = {
      hasBtn: !!document.getElementById('st-vib-test'),
      hasStatus: !!document.getElementById('st-vib-status'),
      hasVibCard: !!document.getElementById('st-vib-card'),
      hasWfx: !!document.getElementById('st-wfx'),
      demoPills: document.querySelectorAll('[data-dtime], [data-dwx]').length,
      hasEnvTitle: txt.includes('Environment & Demo'),
      hasVibTitle: txt.includes('Haptics & Vibration'),
      hasMapCard: !!document.getElementById('st-map-card'),
      hasGlobal: typeof window.onVibTestStep !== 'undefined'
    };
    document.querySelector('[data-close]')?.click();
    return res;
  });
  await w(120);
  check('3. Settings removed Haptics & Vibration and Environment & Demo cards while keeping Map & Gameplay',
    !vibChk.hasBtn && !vibChk.hasStatus && !vibChk.hasVibCard && !vibChk.hasWfx &&
    vibChk.demoPills === 0 && !vibChk.hasEnvTitle && !vibChk.hasVibTitle &&
    vibChk.hasMapCard && !vibChk.hasGlobal,
    JSON.stringify(vibChk));

  // 4. Community gym cooldown immediate grey-out + pill + NO opaque grey square artifact on canvas
  const gymGrey = await p.evaluate(async () => {
    __ws.save.drones.forEach(d => { d.hp = 999; });
    __ws.save.activeDroneId = __ws.save.drones[0].id;
    __ws.save.battleTeam = [__ws.save.drones[0].id];
    const g = __ws.spots.find(s => s.kind === 'gym');
    __ws.save.items.props = 3;
    __ws.save.gymCooldowns[g.id] = 0;
    __ws.openGym(g);
    await new Promise(r => setTimeout(r, 150));
    document.getElementById('bg-boss')?.click();
    for (let w0 = 0; w0 < 40; w0++) { if (__ws.fight && !__ws.fight.busy) break; await new Promise(r => setTimeout(r, 100)); }
    for (let k = 0; k < 3; k++) {
      if (!__ws.fight || __ws.fight.over) break;
      __ws.fight.enemy.hp = 1;
      __ws.fight.move = Object.assign({}, __ws.fight.move, { acc: 1, pow: 99 });
      __ws.fight.busy = false;
      __ws.doAttack({ tier: 'perfect', mult: 1.5, overlap: 1 });
      for (let t = 0; t < 30; t++) {
        await new Promise(r => setTimeout(r, 100));
        if (!__ws.fight || __ws.fight.over || (!__ws.fight.busy && __ws.fight.enemyIdx > k)) break;
      }
    }
    for (let i = 0; i < 6; i++) {
      const cont = document.getElementById('no-btn') || document.getElementById('af-done') || document.querySelector('#layer > :last-child [data-close]');
      if (!cont) break;
      cont.click();
      await new Promise(r => setTimeout(r, 150));
    }
    const m = __ws.markers.get(g.id);
    const el = m ? m.getElement() : null;
    const pill = el ? el.querySelector('.gym-cd-pill') : null;
    const cv = el ? el.querySelector('canvas') : null;
    let cornerAlpha = -1;
    if (cv) {
      const d = cv.getContext('2d').getImageData(0, 0, 1, 1).data;
      cornerAlpha = d[3];
    }
    return {
      hasCooldownCls: !!(el && el.classList.contains('cooldown')),
      dataCooling: el ? el.dataset.cooling : null,
      pillVisible: !!(pill && !pill.classList.contains('hidden')),
      cdMs: __ws.gymCooldownLeftMs(g),
      cornerAlpha
    };
  });
  check('4. Community gym grays immediately on cooldown with pill timer and transparent corners (no grey square)',
    gymGrey.hasCooldownCls && gymGrey.dataCooling === '1' && gymGrey.pillVisible && gymGrey.cdMs > 0 && gymGrey.cornerAlpha === 0,
    JSON.stringify(gymGrey));

  // 5. Doubled shiny sparkle + gold flash/ring + shiny drone details twinkles
  const shinyRes = await p.evaluate(async () => {
    __ws.forceShiny(true);
    const sp = Object.assign({}, __ws.spawns[0], { shiny: null });
    __ws.startWildFight(sp);
    await new Promise(r => setTimeout(r, 250));
    const si = document.getElementById('shiny-intro');
    const hasGold = !!(si && si.querySelector('.si-gold'));
    const hasRing = !!(si && si.querySelector('.si-gold-ring'));
    for (let i = 0; i < 50; i++) {
      const fleeBtn = document.querySelector('[data-cmd="flee"]');
      if (fleeBtn) { fleeBtn.click(); break; }
      await new Promise(r => setTimeout(r, 100));
    }
    await new Promise(r => setTimeout(r, 250));
    while (document.querySelector('#layer > :last-child [data-close]')) { document.querySelector('#layer > :last-child [data-close]').click(); await new Promise(r => setTimeout(r, 80)); }
    const shDrone = Object.assign({}, __ws.save.drones[0], { id: 'd-sh-test', shiny: true, mon: 1, name: 'Spark Nugget 65' });
    __ws.save.drones.push(shDrone);
    __ws.openDroneDetail(shDrone);
    await new Promise(r => setTimeout(r, 420));
    const ddTwinkle = !!document.querySelector('#dd-hero-box .shiny-twinkle-layer');
    const starCnt = document.querySelectorAll('#dd-hero-box .shiny-twinkle-star').length;
    const cornerSparkle = !!document.querySelector('#dd-hero-box .shiny-corner-logo');
    document.querySelector('[data-close]')?.click();
    await new Promise(r => setTimeout(r, 120));
    return { hasGold, hasRing, ddTwinkle, starCnt, cornerSparkle };
  });
  check('5. Doubled shiny sparkle + gold ring/flash + shiny details twinkles & corner badge',
    shinyRes.hasGold && shinyRes.hasRing && shinyRes.ddTwinkle && shinyRes.starCnt >= 1 && shinyRes.cornerSparkle,
    JSON.stringify(shinyRes));

  // 6. Level-up HP delta fill (alive drones gain newMax-oldMax, 0-HP stays 0)
  const lvlHpDelta = await p.evaluate(async () => {
    const L0 = __ws.save.level;
    const k0 = 1 + 0.09 * (L0 - 1), k1 = 1 + 0.09 * L0;
    const dFull = __ws.makeMonDrone(1, { id: 'd-hp-full', rarity: 'common' }); dFull.hp = Math.round(dFull.base.hp * k0);
    const dDmg = __ws.makeMonDrone(2, { id: 'd-hp-dmg', rarity: 'common' }); const dmgOld = Math.round(dDmg.base.hp * k0) - 20; dDmg.hp = dmgOld;
    const dKo = __ws.makeMonDrone(3, { id: 'd-hp-ko', rarity: 'common' }); dKo.hp = 0;
    __ws.save.drones.push(dFull, dDmg, dKo);
    const fullNewMax = Math.round(dFull.base.hp * k1);
    const dmgDelta = Math.round(dDmg.base.hp * k1) - Math.round(dDmg.base.hp * k0);
    __ws.gainXp(__ws.xpNeed(L0) - __ws.save.xp);
    await new Promise(r => setTimeout(r, 350));
    document.getElementById('lu-ok')?.click();
    document.getElementById('levelup')?.classList.add('hidden');
    return { fullHp: dFull.hp, fullNewMax, dmgHp: dDmg.hp, dmgExpected: dmgOld + dmgDelta, koHp: dKo.hp };
  });
  check('6. Level-up HP delta fill adds max-HP gain to alive drones and keeps 0-HP crashed at 0',
    lvlHpDelta.fullHp === lvlHpDelta.fullNewMax && lvlHpDelta.dmgHp === lvlHpDelta.dmgExpected && lvlHpDelta.koHp === 0,
    JSON.stringify(lvlHpDelta));

  // 7. Circular X close buttons, Prop-Stop instant close + no grey square, Sort menu auto-close
  const uiOps = await p.evaluate(async () => {
    __ws.openItemBag('map');
    await new Promise(r => setTimeout(r, 120));
    const cx = document.querySelector('#layer .close-x');
    const cs = cx ? getComputedStyle(cx) : null;
    const bagCloseOk = !!(cx && cx.textContent.trim() === '✕' && parseFloat(cs.width) >= 36 && cs.borderRadius === '50%');
    cx?.click();
    await new Promise(r => setTimeout(r, 100));

    const ps = __ws.spots.find(s => s.kind === 'propstop');
    __ws.save.spinCooldowns[ps.id] = 0;
    const itemsBefore = Object.values(__ws.save.items).reduce((a, b) => a + b, 0);
    const xpBefore = __ws.save.xp, lvlBefore = __ws.save.level;
    __ws.openPropStop(ps);
    await new Promise(r => setTimeout(r, 100));
    __ws.propFling(1.6);
    await new Promise(r => setTimeout(r, 180));
    document.querySelector('#layer .close-x')?.click();
    await new Promise(r => setTimeout(r, 100));
    const layerAfter = document.querySelectorAll('#layer > *').length;
    const itemsAfter = Object.values(__ws.save.items).reduce((a, b) => a + b, 0);
    const xpGained = (__ws.save.level > lvlBefore) || (__ws.save.xp > xpBefore);
    const psEl = __ws.markers.get(ps.id)?.getElement();
    const psCv = psEl?.querySelector('canvas');
    const psCornerAlpha = psCv ? psCv.getContext('2d').getImageData(0, 0, 1, 1).data[3] : -1;

    __ws.openDroneBag();
    await new Promise(r => setTimeout(r, 120));
    document.getElementById('db-sort-btn').click();
    await new Promise(r => setTimeout(r, 60));
    const sortOpened = document.getElementById('db-sort-tray').classList.contains('open');
    document.querySelector('.db-sort-opt[data-sort="hp"]').click();
    await new Promise(r => setTimeout(r, 60));
    const sortClosed = !document.getElementById('db-sort-tray').classList.contains('open');
    const sortVal = __ws.save.settings.droneSort;
    document.querySelector('#layer [data-close]')?.click();
    return { bagCloseOk, layerAfter, itemsDelta: itemsAfter - itemsBefore, xpGained, psCornerAlpha, sortOpened, sortClosed, sortVal };
  });
  check('7. Circular X close buttons, instant Prop-Stop close (no grey square), and sort menu auto-close',
    uiOps.bagCloseOk && uiOps.layerAfter === 0 && uiOps.itemsDelta >= 1 && uiOps.xpGained &&
    uiOps.psCornerAlpha === 0 && uiOps.sortOpened && uiOps.sortClosed && uiOps.sortVal === 'hp',
    JSON.stringify(uiOps));

  // 8. Community gym smart-ass loser lines
  const loserChk = await p.evaluate(async () => {
    const L = window.WS_DATA.LOSER_LINES || [];
    let rep = false, prev = null;
    for (let i = 0; i < 30; i++) { const n = __ws.pickLoserLine(); if (n === prev) rep = true; prev = n; }
    return { count: L.length, has1: L.includes("Wow, I like it better broken, actually."), rep };
  });
  check('8. Gym loser lines present (>=20) with no back-to-back repeats',
    loserChk.count >= 20 && loserChk.has1 && !loserChk.rep,
    JSON.stringify(loserChk));

  // 9. Unified Shared Map + deterministic substitutes across two players
  const sharedCtxA = await b.createBrowserContext();
  const sharedCtxB = await b.createBrowserContext();
  const openAt = async (c, lat, lon, lvl) => {
    const pg = await c.newPage();
    await pg.setViewport({ width: 412, height: 915 });
    pg.on('pageerror', e => errs.push(e.stack || e.message));
    await pg.goto(`http://127.0.0.1:${port}/index.html?mock=${lat},${lon}&nooverpass=1&noweather=1&noradio=1&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=${lvl}&bux=1000`, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 20000 });
    await w(450);
    return pg;
  };
  const snapPlayer = pg => pg.evaluate(() => {
    const c = __ws.map.getCenter();
    const cellLat = 0.0012, cellLon = 0.0016;
    return {
      lvl: __ws.save.level,
      tile: __ws.spotTileOf(c.lat, c.lng),
      cell: { cx: Math.floor(c.lng / cellLon), cy: Math.floor(c.lat / cellLat) },
      env: __ws.env,
      spots: __ws.spots.map(s => ({ id: s.id, kind: s.kind, lat: s.lat, lon: s.lon, leader: s.leader || null, tile: __ws.spotTileOf(s.lat, s.lon) })),
      spawns: __ws.spawns.map(sp => {
        const parts = sp.key.split(':');
        return { key: sp.key, cx: Number(parts[0]), cy: Number(parts[1]), lat: sp.lat, lon: sp.lon, mon: sp.mon, worldMon: sp.worldMon, substituted: sp.substituted, minLvl: __ws.monMinLvl(__ws.MON.find(m => m.num === sp.mon)), worldMinLvl: __ws.monMinLvl(__ws.MON.find(m => m.num === sp.worldMon)) };
      })
    };
  });
  const pgA = await openAt(sharedCtxA, 40.7812, -73.9665, 20);
  const pgB = await openAt(sharedCtxB, 40.78155, -73.9662, 1);
  const sA = await snapPlayer(pgA), sB = await snapPlayer(pgB);
  const inTileWin = (t, c) => Math.abs(t.tx - c.tx) <= 1 && Math.abs(t.ty - c.ty) <= 1;
  const spA = sA.spots.filter(s => inTileWin(s.tile, sB.tile));
  const spBMap = Object.fromEntries(sB.spots.filter(s => inTileWin(s.tile, sA.tile)).map(s => [s.id, s]));
  const spotsMatch = spA.length > 0 && spA.every(s => spBMap[s.id] && spBMap[s.id].leader === s.leader && spBMap[s.id].kind === s.kind);
  const inCellWin = (sp, c) => Math.abs(sp.cx - c.cx) <= 3 && Math.abs(sp.cy - c.cy) <= 3;
  const wA = sA.spawns.filter(sp => inCellWin(sp, sB.cell));
  const wBMap = Object.fromEntries(sB.spawns.filter(sp => inCellWin(sp, sA.cell)).map(sp => [sp.key, sp]));
  const spawnsMatch = wA.length > 0 && wA.every(sp => {
    const o = wBMap[sp.key];
    return o && o.worldMon === sp.worldMon && (o.worldMinLvl <= sB.lvl ? o.mon === o.worldMon : o.substituted && o.minLvl <= sB.lvl);
  });
  await pgA.close(); await pgB.close(); await sharedCtxA.close(); await sharedCtxB.close();
  check('9. Unified Shared Map + deterministic level-gated substitutes across players',
    JSON.stringify(sA.env) === JSON.stringify(sB.env) && spotsMatch && spawnsMatch,
    JSON.stringify({ spotOverlap: spA.length, spawnOverlap: wA.length, sALen: sA.spawns.length, sBLen: sB.spawns.length, cellA: sA.cell, cellB: sB.cell, spotsMatch, spawnsMatch }));

  await p.close(); await ctx.close();
  check('10. Zero page errors', errs.length === 0, JSON.stringify(errs));

  await b.close(); srv.close();
  const failed = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
