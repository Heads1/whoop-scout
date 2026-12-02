// Smoke test 18: v0.9.4 comprehensive verification (all 12 brief notes + hit marker cleanup + smooth GPS movement)
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const SHOT_DIR = path.resolve(__dirname, 'shots_v094');
fs.mkdirSync(SHOT_DIR, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json', '.vrm': 'application/octet-stream' };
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
    p.on('pageerror', e => errs.push(e.message));
    p.on('dialog', d => d.accept());
    await p.goto(BASE + q, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 20000 });
    await w(900);
    return p;
  };

  const ctx = await b.createBrowserContext();
  const p = await open('&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=12&bux=5000', ctx);

  // 1. Live 3D anime pilot in overworld + continuous 360-degree map camera orbit
  const bootVibCount = await p.evaluate(() => __ws.vibrateCount);
  const pilot3dInit = await p.evaluate(() => ({
    supported: !!(window.WS_PILOT3D && window.WS_PILOT3D.isSupported()),
    heroMode: __ws.heroMode,
    orbit: __ws.orbitState,
    heroState: __ws.heroState
  }));
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_overworld_back.png') });
  check('1a. Live 3D pilot initializes in overworld facing away (yaw ~ PI)',
    pilot3dInit.supported && pilot3dInit.heroMode === '3d' &&
    Math.abs((pilot3dInit.orbit.yawRad || 0) - Math.PI) < 0.08,
    JSON.stringify(pilot3dInit));

  await p.evaluate(() => __ws.map.setBearing(270));
  await w(450);
  const orbSide = await p.evaluate(() => __ws.orbitState);
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_overworld_side.png') });
  await p.evaluate(() => __ws.map.setBearing(180));
  await w(450);
  const orbFront = await p.evaluate(() => __ws.orbitState);
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_overworld_front.png') });
  await p.evaluate(() => __ws.map.setBearing(0));
  await w(350);
  check('1b. Map camera rotation continuously orbits 3D pilot yaw (PI -> +PI/2 -> 0)',
    Math.abs((orbSide.yawRad ?? 99) - Math.PI / 2) < 0.12 &&
    Math.abs(orbFront.yawRad ?? 99) < 0.12,
    JSON.stringify({ orbSide, orbFront }));

  // 2 & 13. Smooth GPS movement, jitter filtering, walk vs run gait, and real-fix-only distance/XP
  const gpsRes = await p.evaluate(async () => {
    const startKm = __ws.save.journal.km;
    const startPos = Object.assign({}, __ws.displayPos);
    // Inject small stationary GPS wobble (< jitter deadband) with high acc=20m -> should NOT walk or drift
    __ws.onLocation(40.781205, -73.966505, 20, 0, 0, Date.now());
    await new Promise(r => setTimeout(r, 250));
    const afterJitterPos = Object.assign({}, __ws.displayPos);
    const jitterState = Object.assign({}, __ws.heroState);
    const kmAfterJitter = __ws.save.journal.km;

    // Slow walking fixes (~1.3 m/s North) -> gait='walk', smooth glide between fixes
    __ws.onLocation(40.78126, -73.9665, 6, 1.3, 0, Date.now());
    await new Promise(r => setTimeout(r, 120));
    const walkMidPos = Object.assign({}, __ws.displayPos);
    const walkState = Object.assign({}, __ws.heroState);
    await new Promise(r => setTimeout(r, 850));
    const walkEndPos = Object.assign({}, __ws.displayPos);
    const kmAfterWalk = __ws.save.journal.km;

    // Fast running fixes (~3.4 m/s North) -> gait='run'
    __ws.onLocation(40.78133, -73.9665, 6, 3.4, 0, Date.now());
    await new Promise(r => setTimeout(r, 150));
    const runState = Object.assign({}, __ws.heroState);

    // Verify distance only jumps on real fixes, not continuously on rAF ticks
    const kmTick1 = __ws.save.journal.km;
    await new Promise(r => setTimeout(r, 350));
    const kmTick2 = __ws.save.journal.km;

    return {
      startPos, afterJitterPos, jitterState, kmAfterJitter, startKm,
      walkMidPos, walkEndPos, walkState, kmAfterWalk, runState,
      kmTick1, kmTick2
    };
  });
  check('2 & 13. Smooth GPS glide + jitter filter + walk/run gait + real-fix-only distance',
    gpsRes.jitterState.gait === 'idle' &&
    Math.abs(gpsRes.afterJitterPos.lat - gpsRes.startPos.lat) < 1e-6 &&
    gpsRes.kmAfterJitter === gpsRes.startKm &&
    gpsRes.walkState.gait === 'walk' &&
    gpsRes.walkMidPos.lat > gpsRes.startPos.lat && gpsRes.walkEndPos.lat >= gpsRes.walkMidPos.lat &&
    gpsRes.kmAfterWalk > gpsRes.startKm &&
    gpsRes.runState.gait === 'run' &&
    gpsRes.kmTick1 === gpsRes.kmTick2,
    JSON.stringify({ jitterGait: gpsRes.jitterState.gait, walkGait: gpsRes.walkState.gait, runGait: gpsRes.runState.gait, kmDelta: +(gpsRes.kmAfterWalk - gpsRes.startKm).toFixed(4) }));

  // 3. Spawn vibration: 0 on boot load, +1 when new wild drone spawns afterward
  const vibRes = await p.evaluate(async (atBoot) => {
    const beforeCell = __ws.vibrateCount;
    // Move to a new spawn cell so renderSpawns() spawns fresh drones
    __ws.onLocation(40.7895, -73.9665, 6, 1.5, 0, Date.now());
    await new Promise(r => setTimeout(r, 200));
    const afterCell = __ws.vibrateCount;
    // Calling renderSpawns again with same cell/spawns should NOT re-vibrate
    __ws.renderSpawns();
    const afterRepeat = __ws.vibrateCount;
    return { atBoot, beforeCell, afterCell, afterRepeat };
  }, bootVibCount);
  check('3. Spawn vibration skips initial boot load and vibrates once on new spawns',
    vibRes.atBoot === 0 && vibRes.afterCell === vibRes.beforeCell + 1 && vibRes.afterRepeat === vibRes.afterCell,
    JSON.stringify(vibRes));

  // 4. $H font is green
  const greenRes = await p.evaluate(() => {
    const hud = document.getElementById('hud-bux');
    const c = getComputedStyle(hud).color;
    return { hudText: hud.textContent, color: c };
  });
  check('4. HUD $H font is green (#15803D -> rgb(21, 128, 61))',
    greenRes.color === 'rgb(21, 128, 61)',
    JSON.stringify(greenRes));

  // 5, 6, 7, 9, 10. Battle screen (no player pilot), cleaned-up hit marker, 97% 1.5x perfect, no random player miss, 1 VTX per fight
  await p.evaluate(() => {
    __ws.save.items.vtx = 3;
    __ws.startWildFight(__ws.spawns[0]);
  });
  await p.waitForSelector('#f2 .f2-rival-full', { timeout: 6000 });
  await w(400);
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_battle.png') });

  const battleCheck = await p.evaluate(() => ({
    hasPlayerPilot: !!document.querySelector('.f2-player-full'),
    hasRivalPilot: !!document.querySelector('.f2-rival-full'),
    hasRivalDrone: !!document.getElementById('f2-enemy'),
    hasMyDrone: !!document.getElementById('f2-mine')
  }));
  check('9. Battle screen removes main pilot image, keeps opponent + both drones',
    !battleCheck.hasPlayerPilot && battleCheck.hasRivalPilot && battleCheck.hasRivalDrone && battleCheck.hasMyDrone,
    JSON.stringify(battleCheck));

  // Hit marker math + UI cleanup check
  await p.click('#f2-enemy');
  await p.waitForSelector('#f2-timing', { timeout: 3000 });
  await w(150);
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_hitmarker.png') });

  const timingCheck = await p.evaluate(() => {
    const ov = document.getElementById('f2-timing');
    const card = ov.querySelector('.f2-timing-card');
    const head = ov.querySelector('.f2-timing-head');
    const stage = ov.querySelector('.f2-timing-stage');
    const foot = ov.querySelector('.f2-timing-foot');
    const stageCs = getComputedStyle(stage);
    const { rT, rM } = __ws.TIMING_CFG;
    const tgt = document.getElementById('f2-timing-target');
    const tgtCs = tgt ? getComputedStyle(tgt) : null;
    const p0 = __ws.evalTimingOverlap(0, rT, rM);
    const p2 = __ws.evalTimingOverlap(2, rT, rM);
    const p25 = __ws.evalTimingOverlap(2.5, rT, rM);
    const p3 = __ws.evalTimingOverlap(3, rT, rM);
    const p45 = __ws.evalTimingOverlap(4.5, rT, rM);
    const full = __ws.evalTimingOverlap(12, rT, rM);
    const half = __ws.evalTimingOverlap(30, rT, rM);
    const miss = __ws.evalTimingOverlap(rT + rM + 1, rT, rM);
    return {
      hasCard: !!card,
      hasHead: !!head,
      stageBorder: stageCs.borderTopStyle,
      stageBg: stageCs.backgroundColor,
      preTapFootText: foot ? foot.textContent.trim() : null,
      hasTarget: !!tgt,
      targetText: tgt ? tgt.textContent.trim() : '',
      targetBg: tgtCs ? tgtCs.backgroundColor : '',
      targetColor: tgtCs ? tgtCs.color : '',
      rT, rM,
      hasMover: !!document.getElementById('f2-timing-mover'),
      p0, p2, p25, p3, p45, full, half, miss
    };
  });
  check('5 & 6. Hit marker cleaned up (no white border/card/header/pre-tap text) & 100% (>=99.95%) gives 1.5x PERFECT',
    !timingCheck.hasCard && !timingCheck.hasHead &&
    timingCheck.stageBorder === 'none' &&
    (timingCheck.stageBg === 'rgba(0, 0, 0, 0)' || timingCheck.stageBg === 'transparent') &&
    timingCheck.preTapFootText === '' &&
    timingCheck.hasTarget && timingCheck.hasMover &&
    timingCheck.rT === 31 && timingCheck.rM === 33 &&
    timingCheck.targetText === 'HIT' &&
    timingCheck.targetBg === 'rgb(2, 132, 199)' &&
    timingCheck.targetColor === 'rgb(254, 240, 138)' &&
    timingCheck.p0.tier === 'perfect' && timingCheck.p0.mult === 1.5 &&
    timingCheck.p2.tier === 'perfect' && timingCheck.p25.tier === 'full' && timingCheck.p3.tier === 'full' && timingCheck.p45.tier === 'full' && timingCheck.p45.mult === 1 &&
    timingCheck.full.tier === 'full' && timingCheck.full.mult === 1 &&
    timingCheck.half.tier === 'half' && timingCheck.half.mult === 0.5 &&
    timingCheck.miss.tier === 'miss' && timingCheck.miss.mult === 0,
    JSON.stringify(timingCheck));

  // Dismiss timing overlay with a click, then test 7 (no random miss even with Power Loop acc=0.65)
  await p.click('#f2-timing');
  await w(800);
  const noMissRes = await p.evaluate(() => {
    const f = __ws.fight;
    f.over = false; f.busy = false;
    f.enemy.maxHp = 9999; f.enemy.hp = 9999;
    let hits = 0;
    const origRand = Math.random;
    for (let i = 0; i < 30; i++) {
      const before = f.enemy.hp;
      __ws.applyMove('me', { name: 'Power Loop', pow: 90, fx: { acc: 0.65 } }, { tier: 'perfect', mult: 1.5, overlap: 1 });
      if (f.enemy.hp < before) hits++;
    }
    const beforeZero = f.enemy.hp;
    __ws.applyMove('me', { name: 'Power Loop', pow: 90, fx: { acc: 0.65 } }, { tier: 'miss', mult: 0, overlap: 0 });
    const missOnZero = f.enemy.hp === beforeZero;
    void origRand;
    return { hits, missOnZero };
  });
  check('7. Player attacks never randomly miss (30/30 hit with acc:0.65), only miss when timing=0',
    noMissRes.hits === 30 && noMissRes.missOnZero,
    JSON.stringify(noMissRes));

  // 10. Only 1 VTX Interrupter per fight
  await p.evaluate(() => {
    const f = __ws.fight;
    f.busy = false; f.over = false; f.stunTurns = 0; f.vtxUsed = false;
    __ws.save.items.vtx = 3;
    __ws.onCmd('items');
    __ws.floatItem('vtx');
    __ws.flick('up');
  });
  await w(1800);
  const vtxRes = await p.evaluate(() => {
    const f = __ws.fight;
    const afterFirst = { vtxUsed: f.vtxUsed, stunTurns: f.stunTurns, itemsLeft: __ws.save.items.vtx };
    // Even after stun expires, vtxUsed blocks a 2nd VTX in the same fight
    f.stunTurns = 0; f.busy = false;
    __ws.onCmd('items');
    const btnUsedClass = document.querySelector('[data-fitem="vtx"]')?.classList.contains('used');
    const btnBadge = document.querySelector('[data-fitem="vtx"] .qty-badge')?.textContent.trim();
    __ws.floatItem('vtx');
    __ws.flick('up');
    return { afterFirst, btnUsedClass, btnBadge, stillItemsLeft: __ws.save.items.vtx };
  });
  await w(500);
  await p.evaluate(() => {
    const f = __ws.fight;
    const beforeClose = f ? __ws.save.items.vtx : -1;
    __ws.onCmd('flee');
    return beforeClose;
  });
  await w(350);
  check('10. Only 1 VTX Interrupter can be used per fight (even after stun expires)',
    vtxRes.afterFirst.vtxUsed === true && vtxRes.afterFirst.itemsLeft === 2 &&
    vtxRes.btnUsedClass === true && vtxRes.btnBadge === '1/fight' &&
    vtxRes.stillItemsLeft === 2,
    JSON.stringify(vtxRes));

  // 11. Drone Bag sort by Overall HP
  const hpSortRes = await p.evaluate(async () => {
    __ws.save.drones = [
      Object.assign(__ws.makeMonDrone(2, { id: 'd-hp-low', rarity: 'common' }), { base: { hp: 70, dmg: 18, def: 12 }, hp: 70 }),
      Object.assign(__ws.makeMonDrone(3, { id: 'd-hp-hi', rarity: 'epic' }), { base: { hp: 165, dmg: 22, def: 14 }, hp: 165 }),
      Object.assign(__ws.makeMonDrone(4, { id: 'd-hp-mid', rarity: 'rare' }), { base: { hp: 115, dmg: 20, def: 13 }, hp: 115 })
    ];
    __ws.save.activeDroneId = 'd-hp-low';
    __ws.openDroneBag();
    await new Promise(r => setTimeout(r, 150));
    document.getElementById('db-sort-btn').click();
    await new Promise(r => setTimeout(r, 250));
    const hasHpBtn = !!document.querySelector('.db-sort-opt[data-sort="hp"]');
    document.querySelector('.db-sort-opt[data-sort="hp"]').click();
    await new Promise(r => setTimeout(r, 200));
    const order = [...document.querySelectorAll('#db-grid .drone-tile')].map(t => t.dataset.tile);
    const label = document.getElementById('db-sort-btn').textContent.trim();
    return { hasHpBtn, order, label };
  });
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_dronebag_hp.png') });
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await w(150);
  check('11. Drone Bag sorts by Overall HP (highest maxHp first)',
    hpSortRes.hasHpBtn && JSON.stringify(hpSortRes.order) === '["d-hp-hi","d-hp-mid","d-hp-low"]' && /HP/.test(hpSortRes.label),
    JSON.stringify(hpSortRes));

  // 12. Item Bag shows item descriptions
  await p.evaluate(() => __ws.openItemBag('map'));
  await w(200);
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_itembag.png') });
  const itemBagRes = await p.evaluate(() => {
    const tiles = [...document.querySelectorAll('.item-tile')];
    const descs = tiles.map(t => ({
      key: t.dataset.item,
      name: t.querySelector('.item-tile-name')?.textContent.trim(),
      desc: t.querySelector('.item-tile-desc')?.textContent.trim()
    }));
    return { count: tiles.length, allHaveDesc: descs.every(d => d.desc && d.desc.length > 10), descs };
  });
  check('12. Item Bag renders clear item descriptions for every item',
    itemBagRes.count === 5 && itemBagRes.allHaveDesc,
    JSON.stringify(itemBagRes));

  // 8. Check all 7 updated pilot portraits exist and load cleanly
  const pilotPortraitsOk = await p.evaluate(async () => {
    const names = ['BonerFPV', 'Heyheykoolaid', 'Brundle_Fly', 'BlueSky', 'Mopenguinzfpv', 'Space Mage', 'Safezone FPV'];
    const failed = [];
    for (const n of names) {
      const po = window.WS_PILOTS.get(n);
      if (!po) { failed.push(n + ':missing'); continue; }
      for (const u of [po.bust, po.full]) {
        await new Promise(res => {
          const im = new Image();
          im.onload = () => { if (!im.naturalWidth) failed.push(u + ':0w'); res(); };
          im.onerror = () => { failed.push(u + ':err'); res(); };
          im.src = u;
        });
      }
    }
    return { count: names.length, failed };
  });
  check('8. All 7 updated pilot bust & full portraits resolve & load cleanly',
    pilotPortraitsOk.failed.length === 0,
    JSON.stringify(pilotPortraitsOk));

  // b21-A: Smooth overworld orbit lerp + crossfade tween
  const orbitCheck = await p.evaluate(async () => {
    __ws.map.setBearing(0);
    await new Promise(r => setTimeout(r, 420));
    const startOrb = Object.assign({}, __ws.orbitState);
    __ws.map.setBearing(90);
    await new Promise(r => setTimeout(r, 70));
    const midOrb = Object.assign({}, __ws.orbitState);
    await new Promise(r => setTimeout(r, 500));
    const endOrb = Object.assign({}, __ws.orbitState);
    __ws.map.setBearing(0);
    return { startOrb, midOrb, endOrb };
  });
  const midDiffFromEnd = Math.abs((((orbitCheck.midOrb.smoothedRelDeg || 0) - (orbitCheck.endOrb.smoothedRelDeg || 0) + 540) % 360) - 180);
  check('b21-1. Overworld smooth orbit lerps intermediate bearings without snapping',
    orbitCheck.midOrb.smoothedRelDeg != null && midDiffFromEnd > 5 &&
    Math.abs(((orbitCheck.endOrb.smoothedRelDeg - 270 + 540) % 360) - 180) < 2,
    JSON.stringify(orbitCheck));

  // b21-B: Hood Up (hoodup) inherits parent top color across all 5 angles + Bust + Customizer
  await p.evaluate(() => {
    if (!__ws.save.avatar) __ws.save.avatar = window.WS_PLAYER.defaultAvatar();
    __ws.save.avatar.hair = 'hoodup';
    __ws.save.avatar.hairColor = '#EC4899';
    __ws.save.avatar.top = 'pullover_hoodie';
    __ws.save.avatar.topColor = '#0EA5E9';
    __ws.save.gear.worn = {};
    __ws.openCustomizer({ activeTab: 'hair' });
  });
  await w(700);
  const hoodCheck = await p.evaluate(async () => {
    const P = window.WS_PLAYER;
    const allMatch = P.resolveHoodColor(__ws.save.avatar, __ws.save.gear) === '#0EA5E9';
    const goldColor = P.resolveHoodColor(__ws.save.avatar, { worn: { top: 'Royal Gold Hoodie' } });
    document.getElementById('cust-rot-r').click();
    await new Promise(r => setTimeout(r, 400));
    const lbl1 = document.getElementById('cust-ang-lbl')?.textContent.trim();
    document.getElementById('cust-rot-r').click();
    await new Promise(r => setTimeout(r, 400));
    const lbl2 = document.getElementById('cust-ang-lbl')?.textContent.trim();
    return { allMatch, goldColor, lbl1, lbl2 };
  });
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_customizer_hoodup.png') });
  await p.evaluate(() => { const cl = document.querySelector('#cust-done'); if (cl) cl.click(); });
  await w(200);
  check('b21-2. Hood Up inherits parent top color across all 5 angles, Bust & Customizer + smooth Customizer orbit',
    hoodCheck.allMatch && hoodCheck.goldColor === '#EAB308' && hoodCheck.lbl1 === '3/4 R' && hoodCheck.lbl2 === 'Side R',
    JSON.stringify(hoodCheck));

  // b23-4: Settings has NO Test vibration button or status readout
  await p.evaluate(() => { __ws.openSettings(); });
  await w(350);
  const vibBtnRemoved = await p.evaluate(() => ({
    hasBtn: !!document.getElementById('st-vib-test'),
    hasStatus: !!document.getElementById('st-vib-status'),
    hasOnVibTestStep: typeof window.onVibTestStep !== 'undefined'
  }));
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_settings.png') });
  check('b23-4. Settings removed Test vibration button & status readout',
    !vibBtnRemoved.hasBtn && !vibBtnRemoved.hasStatus && !vibBtnRemoved.hasOnVibTestStep,
    JSON.stringify(vibBtnRemoved));
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await w(200);

  // b23-1: VRM 3D Pilot + 2D fallback switch (WS_CONFIG.pilotRenderer)
  const rendererSwitch = await p.evaluate(async () => {
    const modeStart = __ws.heroMode;
    window.WS_CONFIG.pilotRenderer = '2d';
    await new Promise(r => setTimeout(r, 250));
    const mode2d = __ws.heroMode;
    __ws.openCustomizer();
    await new Promise(r => setTimeout(r, 250));
    const custFull2d = !!document.getElementById('cust-full')?.getContext('2d');
    document.querySelector('[data-close]')?.click();
    await new Promise(r => setTimeout(r, 200));
    window.WS_CONFIG.pilotRenderer = '3d';
    await new Promise(r => setTimeout(r, 350));
    const mode3dBack = __ws.heroMode;
    return { modeStart, mode2d, custFull2d, mode3dBack };
  });
  check('b23-1. WS_CONFIG.pilotRenderer switches cleanly between 3d VRM and 2d fallback',
    rendererSwitch.modeStart === '3d' && rendererSwitch.mode2d === '2d' &&
    rendererSwitch.custFull2d && rendererSwitch.mode3dBack === '3d',
    JSON.stringify(rendererSwitch));

  // b23-2: Community Gym cooldown immediate grey on win + close
  const gymGrey = await p.evaluate(async () => {
    if (__ws.save.drones && __ws.save.drones.length) {
      __ws.save.drones.forEach(d => { d.hp = 999; });
      __ws.save.activeDroneId = __ws.save.drones[0].id;
      __ws.save.battleTeam = [__ws.save.drones[0].id];
    }
    const g = __ws.spots.find(s => s.kind === 'gym');
    if (!g) return { ok: false, reason: 'no_gym' };
    __ws.save.items.props = Math.max(1, __ws.save.items.props || 0);
    __ws.save.gymCooldowns[g.id] = 0;
    __ws.openGym(g);
    await new Promise(r => setTimeout(r, 200));
    const btn = document.getElementById('bg-boss');
    if (btn) btn.click();
    await new Promise(r => setTimeout(r, 250));
    if (!__ws.fight) return { ok: false, reason: 'no_fight' };
    // Force win
    __ws.fight.enemy.hp = 1;
    __ws.fight.move = Object.assign({}, __ws.fight.move, { acc: 1, pow: 99 });
    __ws.doAttack();
    await new Promise(r => setTimeout(r, 1500));
    // Close win screen & after-fight summary
    for (let i = 0; i < 6; i++) {
      const cont = document.getElementById('no-btn') || document.getElementById('af-done') || document.querySelector('#layer > :last-child [data-close]');
      if (!cont) break;
      cont.click();
      await new Promise(r => setTimeout(r, 200));
    }
    await new Promise(r => setTimeout(r, 200));
    const m = __ws.markers.get(g.id);
    const el = m ? m.getElement() : null;
    const pill = el ? el.querySelector('.gym-cd-pill') : null;
    return {
      ok: !!el,
      hasCooldownCls: !!(el && el.classList.contains('cooldown')),
      dataCooling: el ? el.dataset.cooling : null,
      pillVisible: !!(pill && !pill.classList.contains('hidden')),
      cdMs: __ws.gymCooldownLeftMs(g)
    };
  });
  check('b23-2. Community gym marker grays immediately on cooldown with pill timer',
    gymGrey.ok && gymGrey.hasCooldownCls && gymGrey.dataCooling === '1' && gymGrey.pillVisible && gymGrey.cdMs > 0,
    JSON.stringify(gymGrey));

  // b23-3 & b23-6: Enhanced shiny intro + shiny drone details twinkle
  const shinyChecks = await p.evaluate(async () => {
    __ws.forceShiny(true);
    const sp = Object.assign({}, __ws.spawns[0], { shiny: null });
    __ws.startWildFight(sp);
    await new Promise(r => setTimeout(r, 250));
    const si = document.getElementById('shiny-intro');
    const hasGold = !!(si && si.querySelector('.si-gold'));
    const hasRing = !!(si && si.querySelector('.si-gold-ring'));
    // Wait for shiny intro -> fight, then flee cleanly so stack & timers stay 100% clean
    for (let i = 0; i < 40; i++) {
      const fleeBtn = document.querySelector('[data-cmd="flee"]');
      if (fleeBtn) { fleeBtn.click(); break; }
      await new Promise(r => setTimeout(r, 100));
    }
    await new Promise(r => setTimeout(r, 250));
    while (document.querySelector('#layer > :last-child [data-close]')) { document.querySelector('#layer > :last-child [data-close]').click(); await new Promise(r => setTimeout(r, 80)); }
    const shDrone = Object.assign({}, __ws.save.drones[0], { id: 'd-sh-test', shiny: true, mon: 1, name: 'Spark Nugget 65' });
    __ws.save.drones.push(shDrone);
    __ws.openDroneDetail(shDrone);
    await new Promise(r => setTimeout(r, 450));
    const ddTwinkle = !!document.querySelector('#dd-hero-box .shiny-twinkle-layer');
    const starCnt = document.querySelectorAll('#dd-hero-box .shiny-twinkle-star').length;
    document.querySelector('[data-close]')?.click();
    await new Promise(r => setTimeout(r, 120));
    return { hasGold, hasRing, ddTwinkle, starCnt };
  });
  check('b23-3 & b23-6. Enhanced shiny encounter gold/ring + shiny drone details twinkle',
    shinyChecks.hasGold && shinyChecks.hasRing && shinyChecks.ddTwinkle && shinyChecks.starCnt >= 1,
    JSON.stringify(shinyChecks));

  // b23-7: Level-up Max HP delta fix
  const lvlHpDelta = await p.evaluate(async () => {
    const L0 = __ws.save.level;
    const k0 = 1 + 0.09 * (L0 - 1);
    const k1 = 1 + 0.09 * (L0);
    const dFull = __ws.makeMonDrone(1, { id: 'd-hp-full', rarity: 'common' });
    dFull.hp = Math.round(dFull.base.hp * k0);
    const dDmg = __ws.makeMonDrone(2, { id: 'd-hp-dmg', rarity: 'common' });
    const dmgOld = Math.round(dDmg.base.hp * k0) - 20;
    dDmg.hp = dmgOld;
    const dKo = __ws.makeMonDrone(3, { id: 'd-hp-ko', rarity: 'common' });
    dKo.hp = 0;
    __ws.save.drones.push(dFull, dDmg, dKo);
    const fullNewMax = Math.round(dFull.base.hp * k1);
    const dmgDelta = Math.round(dDmg.base.hp * k1) - Math.round(dDmg.base.hp * k0);
    __ws.gainXp(__ws.xpNeed(L0) - __ws.save.xp);
    await new Promise(r => setTimeout(r, 450));
    const luBtn = document.getElementById('lu-ok'); if (luBtn) luBtn.click();
    const lu = document.getElementById('levelup'); if (lu) lu.classList.add('hidden');
    await new Promise(r => setTimeout(r, 150));
    return {
      newLvl: __ws.save.level,
      fullHp: dFull.hp, fullNewMax,
      dmgHp: dDmg.hp, dmgExpected: dmgOld + dmgDelta,
      koHp: dKo.hp
    };
  });
  check('b23-7. Level-up increases alive drones current HP by max-HP delta and keeps 0-HP crashed at 0',
    lvlHpDelta.fullHp === lvlHpDelta.fullNewMax && lvlHpDelta.dmgHp === lvlHpDelta.dmgExpected && lvlHpDelta.koHp === 0,
    JSON.stringify(lvlHpDelta));

  // b23-8 & b23-10: Circular X close buttons + Prop-Stop immediate close after spin with rewards
  const closeAndProp = await p.evaluate(async () => {
    __ws.openItemBag();
    await new Promise(r => setTimeout(r, 150));
    const cx = document.querySelector('#layer .close-x');
    const cs = cx ? getComputedStyle(cx) : null;
    const bagCloseOk = !!(cx && cx.textContent.trim() === '✕' && cx.getAttribute('aria-label') === 'Close' && parseFloat(cs.width) >= 36 && cs.borderRadius === '50%');
    cx?.click();
    await new Promise(r => setTimeout(r, 150));

    const ps = __ws.spots.find(s => s.kind === 'propstop');
    __ws.save.spinCooldowns[ps.id] = 0;
    const xpBefore = __ws.save.xp;
    const lvlBefore = __ws.save.level;
    const itemsBefore = Object.values(__ws.save.items).reduce((a, b) => a + b, 0);
    __ws.openPropStop(ps);
    await new Promise(r => setTimeout(r, 120));
    __ws.propFling(1.4);
    await new Promise(r => setTimeout(r, 250));
    const closeEl = document.querySelector('#layer .close-x');
    const closeText = closeEl ? closeEl.textContent.trim() : '';
    const r = closeEl.getBoundingClientRect();
    const hitEl = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const hitDesc = hitEl ? (hitEl.tagName + '#' + hitEl.id + '.' + hitEl.className) : 'null';
    const closeHittable = hitEl === closeEl || closeEl.contains(hitEl);
    closeEl?.click();
    await new Promise(r => setTimeout(r, 120));
    const layerChildrenAfter = document.querySelectorAll('#layer > *').length;
    const itemsAfter = Object.values(__ws.save.items).reduce((a, b) => a + b, 0);
    const xpGained = (__ws.save.level > lvlBefore) || (__ws.save.xp > xpBefore);
    return { bagCloseOk, closeText, closeHittable, hitDesc, rect: { l: r.left, t: r.top, w: r.width, h: r.height }, layerChildrenAfter, layerHtml: document.getElementById('layer').innerHTML.slice(0, 180), itemsGained: itemsAfter - itemsBefore, xpGained };
  });
  check('b23-8 & b23-10. Circular X close buttons and Prop-Stop closes immediately after spin with rewards',
    closeAndProp.bagCloseOk && closeAndProp.closeText === '✕' && closeAndProp.closeHittable && closeAndProp.layerChildrenAfter === 0 &&
    closeAndProp.itemsGained >= 2 && closeAndProp.xpGained,
    JSON.stringify(closeAndProp));

  // b23-9: Drone Bag sort option applies & auto-closes sort tray immediately
  const sortAutoClose = await p.evaluate(async () => {
    __ws.openDroneBag();
    await new Promise(r => setTimeout(r, 150));
    const btn = document.getElementById('db-sort-btn');
    const tray = document.getElementById('db-sort-tray');
    btn.click();
    await new Promise(r => setTimeout(r, 60));
    const opened = tray.classList.contains('open') && btn.getAttribute('aria-expanded') === 'true';
    const azOpt = tray.querySelector('.db-sort-opt[data-sort="az"]');
    azOpt.click();
    await new Promise(r => setTimeout(r, 60));
    const closed = !tray.classList.contains('open') && btn.getAttribute('aria-expanded') === 'false';
    const sortVal = __ws.save.settings.droneSort;
    document.querySelector('#layer [data-close]')?.click();
    await new Promise(r => setTimeout(r, 100));
    return { opened, closed, sortVal };
  });
  check('b23-9. Drone Bag sort option applies and auto-closes sort tray immediately',
    sortAutoClose.opened && sortAutoClose.closed && sortAutoClose.sortVal === 'az',
    JSON.stringify(sortAutoClose));

  // b21-4: New-batch (#026-#050) Mythics removed/replaced with Epics + normalizeSave() migration
  const migCheck = await p.evaluate(() => {
    const M = window.WS_MONSTERS;
    const newBatchMythics = M.filter(m => m.num >= 26 && m.num <= 50 && m.rarity === 'mythic');
    const m30 = M.find(m => m.num === 30);
    const m40 = M.find(m => m.num === 40);
    const m15 = M.find(m => m.num === 15);
    const oldSave = {
      level: 14,
      xp: 35,
      activeDroneId: 'd-tm-1',
      battleTeam: ['d-tm-1', 'd-cr-2'],
      drones: [
        { id: 'd-tm-1', mon: 30, name: 'Thundermane', species: 'Thundermane', nickname: 'VoltKitty', rarity: 'mythic', level: 14, xp: 88, shiny: true, sex: 'f', ivs: [12, 11, 10], hp: 140, base: { hp: 130, dmg: 30, def: 20 } },
        { id: 'd-cr-2', mon: 40, name: 'Carbon Rex', species: 'Carbon Rex', rarity: 'mythic', level: 9, xp: 12, shiny: false, sex: 'm', ivs: [9, 9, 9], hp: 90, base: { hp: 134, dmg: 29, def: 23 } }
      ],
      activeDrone: { id: 'd-tm-1', mon: 30, name: 'Thundermane', species: 'Thundermane', nickname: 'VoltKitty', rarity: 'mythic', level: 14, xp: 88, shiny: true, sex: 'f' },
      dex: { 30: 2, 40: 1, Thundermane: 2, 'Carbon Rex': 1 },
      dexShiny: { 30: 1 },
      journal: { rarest: { mon: 40, name: 'Carbon Rex', rarity: 'mythic' } }
    };
    const mig = __ws.normalizeSave(oldSave);
    const mig2 = __ws.normalizeSave(JSON.parse(JSON.stringify(mig)));
    const d0 = mig.drones[0], d1 = mig.drones[1];
    return {
      newBatchMythicsCount: newBatchMythics.length,
      m30: m30 && { name: m30.name, type: m30.type, rarity: m30.rarity },
      m40: m40 && { name: m40.name, type: m40.type, rarity: m40.rarity },
      m15: m15 && { name: m15.name, rarity: m15.rarity },
      d0: { id: d0.id, mon: d0.mon, name: d0.name, species: d0.species, nickname: d0.nickname, rarity: d0.rarity, level: d0.level, xp: d0.xp, shiny: d0.shiny, sex: d0.sex },
      d1: { id: d1.id, mon: d1.mon, name: d1.name, species: d1.species, rarity: d1.rarity, level: d1.level, xp: d1.xp, shiny: d1.shiny, sex: d1.sex },
      activeDroneId: mig.activeDroneId,
      activeMon: mig.activeDrone && mig.activeDrone.species,
      battleTeam: mig.battleTeam,
      dex30: mig.dex[30],
      dex40: mig.dex[40],
      dexOldKeysGone: mig.dex.Thundermane === undefined && mig.dex['Carbon Rex'] === undefined,
      dexShiny30: mig.dexShiny[30],
      rarest: mig.journal.rarest,
      idempotent: JSON.stringify(mig.drones) === JSON.stringify(mig2.drones) && mig2.dex[30] === 2 && mig2.dex[40] === 2
    };
  });
  check('b21-4. New-batch Mythics replaced by Epics (#030 Volt Lynx, #040 Carbon Ankylo) & normalizeSave() migrates owned mythics + dex',
    migCheck.newBatchMythicsCount === 0 &&
    migCheck.m30?.name === 'Volt Lynx' && migCheck.m30?.type === 'LiPo' && migCheck.m30?.rarity === 'epic' &&
    migCheck.m40?.name === 'Carbon Ankylo' && migCheck.m40?.type === 'Carbon' && migCheck.m40?.rarity === 'epic' &&
    migCheck.m15?.name === 'Infinity-90' && migCheck.m15?.rarity === 'mythic' &&
    migCheck.d0.mon === 30 && migCheck.d0.species === 'Volt Lynx' && migCheck.d0.rarity === 'epic' &&
    migCheck.d0.nickname === 'VoltKitty' && migCheck.d0.level === 14 && migCheck.d0.xp === 88 && migCheck.d0.shiny === true && migCheck.d0.sex === 'f' &&
    migCheck.d1.mon === 40 && migCheck.d1.name === 'Carbon Ankylo' && migCheck.d1.species === 'Carbon Ankylo' && migCheck.d1.rarity === 'epic' &&
    migCheck.d1.level === 9 && migCheck.d1.xp === 12 && migCheck.d1.shiny === false && migCheck.d1.sex === 'm' &&
    migCheck.activeDroneId === 'd-tm-1' && migCheck.activeMon === 'Volt Lynx' &&
    migCheck.battleTeam.length === 2 && migCheck.battleTeam[0] === 'd-tm-1' && migCheck.battleTeam[1] === 'd-cr-2' &&
    migCheck.dex30 === 2 && migCheck.dex40 === 2 && migCheck.dexOldKeysGone && migCheck.dexShiny30 === 1 &&
    migCheck.rarest?.name === 'Carbon Ankylo' && migCheck.rarest?.rarity === 'epic' && migCheck.idempotent,
    JSON.stringify(migCheck));

  // b22-1: Community gym smart-ass loser lines (verbatim lines, >=20 total, no back-to-back repeats) + win screen screenshot
  const loserCheck = await p.evaluate(async () => {
    const L = window.WS_DATA.LOSER_LINES || [];
    const has1 = L.includes("Wow, I like it better broken, actually.");
    const has2 = L.includes("Ok, I guess you win...you gonna fix my drone....or");
    let repeated = false, prev = null;
    for (let i = 0; i < 40; i++) {
      const nxt = __ws.pickLoserLine();
      if (nxt === prev) repeated = true;
      prev = nxt;
    }
    document.querySelectorAll('#layer [data-close]').forEach(b => b.click());
    await new Promise(r => setTimeout(r, 150));
    if (__ws.save.drones && __ws.save.drones.length) {
      __ws.save.drones.forEach(d => { d.hp = 999; });
      __ws.save.activeDroneId = __ws.save.drones[0].id;
      __ws.save.battleTeam = [__ws.save.drones[0].id];
    }
    const park = __ws.spots.find(s => s.kind === 'battle');
    let gymLine = '', hasVictoryBadge = false, hasBuyBtn = false;
    if (park) {
      __ws.openBattleGround(park);
      await new Promise(r => setTimeout(r, 200));
      const fBtn = document.getElementById('bg-duel');
      if (fBtn) fBtn.click();
      await new Promise(r => setTimeout(r, 250));
      if (__ws.fight) {
        __ws.fight.enemy.hp = 1;
        __ws.fight.move = Object.assign({}, __ws.fight.move, { acc: 1, pow: 99 });
        __ws.doAttack();
        await new Promise(r => setTimeout(r, 1500));
        gymLine = (document.querySelector('.rival-quote-pill .grow > div:nth-child(2)')?.textContent || '').replace(/^[“"]|[”"]$/g, '');
        hasVictoryBadge = !!document.querySelector('.win-player-badge, .win-player-bust');
        hasBuyBtn = !!document.querySelector('#buy-btn');
      }
    }
    return { count: L.length, has1, has2, repeated, gymLine, isFromLoserList: L.includes(gymLine), hasVictoryBadge, hasBuyBtn };
  });
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_gym_win.png') });
  await p.evaluate(() => { const b = document.getElementById('no-btn'); if (b) b.click(); });
  await w(250);
  await p.evaluate(() => { const c = document.querySelector('#layer [data-close]'); if (c) c.click(); });
  await w(350);
  check('b22-1. Community gym win uses smart-ass loser lines (verbatim + >=20, no repeat) and hides Victory badge',
    loserCheck.count >= 20 && loserCheck.has1 && loserCheck.has2 && !loserCheck.repeated &&
    loserCheck.isFromLoserList && !loserCheck.hasVictoryBadge && !loserCheck.hasBuyBtn,
    JSON.stringify(loserCheck));

  // b22-2: Overworld 3D pilot pauses when modal/fight is open and resumes when closed
  const pauseCheck = await p.evaluate(async () => {
    for (let i = 0; i < 6; i++) {
      const c = document.querySelector('#af-done, #layer > :last-child [data-close], #layer [data-close]');
      if (!c) break;
      c.click();
      await new Promise(r => setTimeout(r, 80));
    }
    await new Promise(r => setTimeout(r, 150));
    const unpaused1 = __ws.orbitState.paused;
    __ws.openSettings();
    await new Promise(r => setTimeout(r, 200));
    const pausedInModal = __ws.orbitState.paused;
    document.querySelector('#layer [data-close]')?.click();
    await new Promise(r => setTimeout(r, 200));
    const resumed = __ws.orbitState.paused;
    return { unpaused1, pausedInModal, resumed };
  });
  check('b22-2. Overworld 3D pilot pauses when obscured by modal and resumes on close',
    !pauseCheck.unpaused1 && pauseCheck.pausedInModal && !pauseCheck.resumed,
    JSON.stringify(pauseCheck));

  // b23-11: Balance pass (45m respawn, ~0.14/cell density, level/time/biome gating, XP curve/payouts, save preservation)
  const balCheck = await p.evaluate(() => {
    const counts = [];
    for (let i = 0; i < 16; i++) {
      counts.push(__ws.computeSpawns({ timeOfDay: 'day', weather: 'clear', windy: false, weatherTags: ['clear'], inPark: false }, { lat: 40.70 + i * 0.03, lon: -74.05 + i * 0.03 }).length);
    }
    const avgSpawns = counts.reduce((a, b) => a + b, 0) / counts.length;
    __ws.save.level = 1;
    const lv1Pool = __ws.computeSpawns({ timeOfDay: 'day', weather: 'clear', windy: false, weatherTags: ['clear'], inPark: false }, { lat: 40.78, lon: -73.97 });
    const lv1HasRareEpicMythic = lv1Pool.some(s => s.rarity === 'rare' || s.rarity === 'epic' || s.rarity === 'mythic');
    __ws.save.level = 25;
    const lv25Pools = [];
    for (let i = 0; i < 10; i++) lv25Pools.push(...__ws.computeSpawns({ timeOfDay: 'dawn', weather: 'clear', windy: false, weatherTags: ['clear'], inPark: true }, { lat: 40.72 + i * 0.02, lon: -73.95 + i * 0.02 }));
    const wr5 = __ws.wildRewards({ rarity: 'common', lvl: 5 }, 5, () => 0.5).xp;
    const preserved = __ws.normalizeSave({ level: 25, xp: 1200, dex: { 1: 2, 15: 1 }, drones: [{ id: 'd1', mon: 1, name: 'Spark Nugget 65', hp: 120 }] });
    return {
      bucketMin: WS_DATA.SPAWN_BALANCE.bucketMinutes,
      avgSpawns,
      lv1HasRareEpicMythic,
      lv25Count: lv25Pools.length,
      xp10: __ws.xpNeed(10),
      xp20: __ws.xpNeed(20),
      wr5,
      preservedLvl: preserved.level,
      preservedDex15: preserved.dex[15]
    };
  });
  check('b23-11. Balance pass: 10m bucket (CA-23), ~8 avg spawns (t324u), Lv1 gated from rare/epic/mythic, trimmed XP, saves preserved',
    balCheck.bucketMin === 10 && balCheck.avgSpawns >= 4 && balCheck.avgSpawns <= 11 &&
    !balCheck.lv1HasRareEpicMythic && balCheck.xp10 === 2000 && balCheck.xp20 === 7000 &&
    balCheck.wr5 < 35 && balCheck.preservedLvl === 25 && balCheck.preservedDex15 === 1,
    JSON.stringify(balCheck));

  // b23-12: Unified Shared Map — two players ~50m and ~300m apart, different load times & levels
  const sharedCtxA = await b.createBrowserContext();
  const sharedCtxB = await b.createBrowserContext();
  const openAt = async (ctx, lat, lon, lvl) => {
    const pg = await ctx.newPage();
    await pg.setViewport({ width: 412, height: 915 });
    pg.on('pageerror', e => errs.push(e.message));
    pg.on('dialog', d => d.accept());
    await pg.goto(`http://127.0.0.1:${port}/index.html?mock=${lat},${lon}&nooverpass=1&noweather=1&noradio=1&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=${lvl}&bux=1000`, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 20000 });
    await w(500);
    return pg;
  };
  const snapPlayer = pg => pg.evaluate(() => {
    const { tx, ty } = __ws.spotTileOf(__ws.save ? 0 : 0, 0);
    void tx; void ty;
    const c = __ws.map.getCenter();
    const myTile = __ws.spotTileOf(c.lat, c.lng);
    const cellLat = 0.0012, cellLon = 0.0016;
    const myCell = { cx: Math.floor(c.lng / cellLon), cy: Math.floor(c.lat / cellLat) };
    const env = __ws.env;
    return {
      lvl: __ws.save.level,
      tile: myTile,
      cell: myCell,
      env: { timeOfDay: env.timeOfDay, weather: env.weather, windy: env.windy, envCellKey: env.envCellKey, envBucket: env.envBucket },
      spots: __ws.spots.map(s => ({ id: s.id, kind: s.kind, lat: s.lat, lon: s.lon, leader: s.leader || null, store: s.store || null, tile: __ws.spotTileOf(s.lat, s.lon) })),
      spawns: __ws.spawns.map(sp => {
        const parts = sp.key.split(':');
        return { key: sp.key, cx: Number(parts[0]), cy: Number(parts[1]), lat: sp.lat, lon: sp.lon, mon: sp.mon, worldMon: sp.worldMon, substituted: sp.substituted, species: sp.species, sex: sp.sex, ivs: sp.ivs, lvlOff: sp.lvlOff, minLvl: __ws.monMinLvl(__ws.MON.find(m => m.num === sp.mon)), worldMinLvl: __ws.monMinLvl(__ws.MON.find(m => m.num === sp.worldMon)) };
      })
    };
  });
  const cmpSnaps = (a, bSnap) => {
    const inTileWin = (t, c) => Math.abs(t.tx - c.tx) <= 1 && Math.abs(t.ty - c.ty) <= 1;
    const spotsA = a.spots.filter(s => inTileWin(s.tile, bSnap.tile));
    const spotsB = bSnap.spots.filter(s => inTileWin(s.tile, a.tile));
    const spotMapA = Object.fromEntries(spotsA.map(s => [s.id, s]));
    const spotMapB = Object.fromEntries(spotsB.map(s => [s.id, s]));
    const spotIdsMatch = spotsA.length > 0 && spotsA.length === spotsB.length &&
      spotsA.every(s => {
        const o = spotMapB[s.id];
        return o && o.kind === s.kind && Math.abs(o.lat - s.lat) < 1e-9 && Math.abs(o.lon - s.lon) < 1e-9 && o.leader === s.leader && o.store === s.store;
      });
    const inCellWin = (sp, c) => Math.abs(sp.cx - c.cx) <= 3 && Math.abs(sp.cy - c.cy) <= 3;
    const spA = a.spawns.filter(sp => inCellWin(sp, bSnap.cell));
    const spB = bSnap.spawns.filter(sp => inCellWin(sp, a.cell));
    const spMapB = Object.fromEntries(spB.map(sp => [sp.key, sp]));
    const keysMatch = spA.length > 0 && spA.length === spB.length &&
      spA.every(sp => {
        const o = spMapB[sp.key];
        return o && Math.abs(o.lat - sp.lat) < 1e-9 && Math.abs(o.lon - sp.lon) < 1e-9 && o.worldMon === sp.worldMon && o.sex === sp.sex && o.lvlOff === sp.lvlOff;
      });
    const speciesExactSameLvl = spA.every(sp => spMapB[sp.key] && spMapB[sp.key].mon === sp.mon);
    const subOkDiffLvl = spA.every(sp => {
      const o = spMapB[sp.key];
      if (!o) return false;
      if (o.worldMinLvl <= bSnap.lvl) return o.mon === o.worldMon && !o.substituted;
      return o.substituted && o.minLvl <= bSnap.lvl;
    });
    const envMatch = JSON.stringify(a.env) === JSON.stringify(bSnap.env);
    return { envMatch, spotOverlap: spotsA.length, spotIdsMatch, spawnOverlap: spA.length, keysMatch, speciesExactSameLvl, subOkDiffLvl };
  };

  // Pair 1: ~50m apart, same level (20 vs 20), loaded at different times
  const pgA1 = await openAt(sharedCtxA, 40.7812, -73.9665, 20);
  await w(450);
  const pgB1 = await openAt(sharedCtxB, 40.78155, -73.9662, 20);
  const pair50 = cmpSnaps(await snapPlayer(pgA1), await snapPlayer(pgB1));
  await pgB1.close();

  // Pair 2: ~300m apart, different levels (20 vs 1), loaded at different times
  await w(350);
  const pgB2 = await openAt(sharedCtxB, 40.7834, -73.9642, 1);
  const pair300DiffLvl = cmpSnaps(await snapPlayer(pgA1), await snapPlayer(pgB2));
  await pgA1.close(); await pgB2.close();
  await sharedCtxA.close(); await sharedCtxB.close();

  check('b23-12. Unified Shared Map: 50m same-level & 300m diff-level players share identical spots/gyms/env/keys & deterministic substitution',
    pair50.envMatch && pair50.spotIdsMatch && pair50.keysMatch && pair50.speciesExactSameLvl &&
    pair300DiffLvl.envMatch && pair300DiffLvl.spotIdsMatch && pair300DiffLvl.keysMatch && pair300DiffLvl.subOkDiffLvl,
    JSON.stringify({ pair50, pair300DiffLvl }));

  check('no page errors', errs.length === 0, JSON.stringify(errs));

  await b.close(); srv.close();
  const failed = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})();
