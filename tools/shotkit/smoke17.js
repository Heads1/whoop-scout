// Smoke test 17: v0.9.3 — Freedom Units vs Commie Units toggle, persistence (local + Firestore),
// and display across walking milestones/progress, speeds, weather, spot/gym distances,
// drone stats (size, props, weight, top speed), profile/journal stats, and win screen.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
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
    p.on('pageerror', e => errs.push(e.message));
    p.on('dialog', d => d.accept());
    await p.goto(BASE + q, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 20000 });
    await w(900);
    return p;
  };

  const ctx = await b.createBrowserContext();
  const p = await open('&fresh=1&autologin=1&starter=1&bag=1&lvl=12&bux=5000', ctx);

  // 1. Default is Freedom Units + Settings UI toggle labels
  await p.evaluate(() => __ws.openSettings());
  await w(250);
  const defSt = await p.evaluate(() => {
    const fBtn = document.getElementById('st-units-freedom');
    const cBtn = document.getElementById('st-units-commie');
    const anyDesc = document.getElementById('st-any-desc')?.textContent || '';
    return {
      unitSetting: __ws.save.settings.units,
      isMetric: __ws.isMetricUnits(),
      fLabel: fBtn?.textContent.trim(),
      cLabel: cBtn?.textContent.trim(),
      fOn: fBtn?.classList.contains('on'),
      cOn: cBtn?.classList.contains('on'),
      anyDesc
    };
  });
  check('1. Defaults to Freedom Units and Settings toggle shows Freedom Units vs Commie Units',
    defSt.unitSetting === 'freedom' && !defSt.isMetric &&
    defSt.fLabel === 'Freedom Units' && defSt.cLabel === 'Commie Units' &&
    defSt.fOn && !defSt.cOn && /197 ft/.test(defSt.anyDesc),
    JSON.stringify(defSt));

  // 2. Toggle to Commie Units -> persists to local save & mock Firestore, survives reload
  await p.evaluate(() => document.getElementById('st-units-commie').click());
  await w(700); // allow mock cloud save (debounce 5s? let's force cloud flush via visibility/unload or wait/check local + cloud)
  // Trigger onNativePause so cloud save flushes immediately, then wait 300ms
  await p.evaluate(() => window.onNativePause && window.onNativePause());
  await w(350);
  const afterCommie = await p.evaluate(() => {
    const fBtn = document.getElementById('st-units-freedom');
    const cBtn = document.getElementById('st-units-commie');
    const anyDesc = document.getElementById('st-any-desc')?.textContent || '';
    const localRaw = localStorage.getItem('whoopscout.save.v1.mock-uid-123');
    const cloudRaw = localStorage.getItem('whoopscout.mockcloud.players.mock-uid-123');
    return {
      unitSetting: __ws.save.settings.units,
      isMetric: __ws.isMetricUnits(),
      fOn: fBtn?.classList.contains('on'),
      cOn: cBtn?.classList.contains('on'),
      anyDesc,
      localUnits: localRaw ? JSON.parse(localRaw).settings.units : null,
      cloudUnits: cloudRaw ? JSON.parse(cloudRaw).state.settings.units : null
    };
  });
  // Reload without &fresh=1 and verify Commie Units persisted
  await p.goto(BASE + '&autologin=1', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0, { timeout: 20000 });
  await w(600);
  const afterReload = await p.evaluate(() => __ws.save.settings.units);
  check('2. Toggling to Commie Units updates Settings, saves to local + Firestore, and persists across reload',
    afterCommie.unitSetting === 'commie' && afterCommie.isMetric && !afterCommie.fOn && afterCommie.cOn &&
    /60 m/.test(afterCommie.anyDesc) && afterCommie.localUnits === 'commie' && afterCommie.cloudUnits === 'commie' &&
    afterReload === 'commie',
    JSON.stringify({ ...afterCommie, afterReload }));

  // Helper to set units cleanly via Settings UI
  async function setUnitsUi(mode) {
    await p.evaluate((m) => {
      __ws.openSettings();
      document.getElementById(m === 'commie' ? 'st-units-commie' : 'st-units-freedom').click();
      document.querySelector('#layer > :last-child [data-close]').click();
    }, mode);
    await w(150);
  }

  // 3. Walking distance & progress toasts (500 m XP, 1 mi Parts) — underlying constants unchanged
  await setUnitsUi('freedom');
  const walkF = await p.evaluate(() => {
    document.querySelectorAll('#toasts .toast').forEach(t => t.remove());
    __ws.save.walkXpM = 0; __ws.save.walkPartM = 0;
    __ws.awardWalkDistance(505);
    __ws.awardWalkDistance(1120); // total 1625 -> triggers 1 mile Parts
    return {
      xpThresh: __ws.WALK_MILESTONE_M,
      partThresh: __ws.WALK_PART_MILE_M,
      toasts: [...document.querySelectorAll('#toasts .toast')].map(t => t.textContent)
    };
  });
  await setUnitsUi('commie');
  const walkC = await p.evaluate(() => {
    document.querySelectorAll('#toasts .toast').forEach(t => t.remove());
    __ws.save.walkXpM = 0; __ws.save.walkPartM = 0;
    __ws.awardWalkDistance(505);
    __ws.awardWalkDistance(1120);
    return [...document.querySelectorAll('#toasts .toast')].map(t => t.textContent);
  });
  check('3. Walking XP (500 m) & Parts (1 mi) toasts respect Freedom (0.31 mi / 1 mi) vs Commie (500 m / 1.6 km) with fixed thresholds',
    walkF.xpThresh === 500 && walkF.partThresh === 1609 &&
    walkF.toasts.some(t => /0\.31 mi/i.test(t) && /XP/.test(t)) &&
    walkF.toasts.some(t => /1 mi/i.test(t) && /Parts/.test(t)) &&
    walkC.some(t => /500 m/i.test(t) && /XP/.test(t)) &&
    walkC.some(t => /1\.6 km/i.test(t) && /Parts/.test(t)),
    JSON.stringify({ walkF, walkC }));

  // 4. Weather temperatures & wind speed
  await p.evaluate(() => {
    const q = WhoopEnv.quantizeEnvPos(__ws.pos || { lat: 40.7812, lon: -73.9665 });
    const b = WhoopEnv.currentBucketStart();
    localStorage.setItem(`whoopscout.weather.v2.${q.ex}.${q.ey}.${b.bucket}`, JSON.stringify({
      fetchedAt: Date.now(), lat: q.lat, lon: q.lon, cellKey: q.key, bucket: b.bucket,
      condition: 'clear', windy: false, tempC: 20, windKmh: 24, gustsKmh: 44, precipMm: 0, code: 0, source: 'live'
    }));
  });
  await p.evaluate(() => __ws.refreshWeather(false));
  await w(200);
  await setUnitsUi('freedom');
  const wxF = await p.evaluate(() => {
    document.getElementById('hud-env').click();
    const txt = document.getElementById('env-popover').innerText;
    document.getElementById('hud-env').click();
    return txt;
  });
  await setUnitsUi('commie');
  const wxC = await p.evaluate(() => {
    document.getElementById('hud-env').click();
    const txt = document.getElementById('env-popover').innerText;
    document.getElementById('hud-env').click();
    return txt;
  });
  check('4. Weather popover shows °F & mph in Freedom vs °C & km/h in Commie',
    /68°F/.test(wxF) && /27 mph/.test(wxF) && /20°C/.test(wxC) && /44 km\/h/.test(wxC),
    JSON.stringify({ wxF, wxC }));

  // 5. Distances to spots / gyms (too-far toast + spot & gym modals)
  await setUnitsUi('freedom');
  const spotF = await p.evaluate(() => {
    __ws.save.settings.anyDistance = false;
    document.querySelectorAll('#toasts .toast').forEach(t => t.remove());
    const farSpot = Object.assign({}, __ws.spots[0], { lat: 40.78228, lon: -73.9665 }); // ~120 m north
    const markerEl = document.createElement('div');
    // Test enterTarget indirectly via openGym / openBattleGround distance label and out-of-range toast
    __ws.openGym({ id: 'g-u1', kind: 'gym', lat: 40.78228, lon: -73.9665, tier: 2, label: 'Test Gym' });
    const gymTxt = document.querySelector('#layer > :last-child').innerText;
    document.querySelector('#layer > :last-child [data-close]').click();
    __ws.openBattleGround({ id: 'b-u1', kind: 'battle', lat: 40.78228, lon: -73.9665, tier: 1, label: 'Test Park' });
    const bgTxt = document.querySelector('#layer > :last-child').innerText;
    document.querySelector('#layer > :last-child [data-close]').click();
    return { gymTxt, bgTxt, d120: __ws.fmtDist(120), d800: __ws.fmtDist(800) };
  });
  await setUnitsUi('commie');
  const spotC = await p.evaluate(() => {
    __ws.openGym({ id: 'g-u1', kind: 'gym', lat: 40.78228, lon: -73.9665, tier: 2, label: 'Test Gym' });
    const gymTxt = document.querySelector('#layer > :last-child').innerText;
    document.querySelector('#layer > :last-child [data-close]').click();
    __ws.openBattleGround({ id: 'b-u1', kind: 'battle', lat: 40.78228, lon: -73.9665, tier: 1, label: 'Test Park' });
    const bgTxt = document.querySelector('#layer > :last-child').innerText;
    document.querySelector('#layer > :last-child [data-close]').click();
    return { gymTxt, bgTxt, d120: __ws.fmtDist(120), d1500: __ws.fmtDist(1500) };
  });
  check('5. Spot & Gym distances display ft/mi under Freedom vs m/km under Commie',
    /\bft away\b/.test(spotF.gymTxt) && /\bft away\b/.test(spotF.bgTxt) && /\bmi\b/.test(spotF.d800) &&
    /\bm away\b/.test(spotC.gymTxt) && /\bm away\b/.test(spotC.bgTxt) && /\bkm\b/.test(spotC.d1500),
    JSON.stringify({ fGym: spotF.gymTxt.split('\n').slice(0, 3), cGym: spotC.gymTxt.split('\n').slice(0, 3) }));

  // 6. Drone stats (size, prop size, weight, top speed) in Drone Detail, WhoopDex, and Win Screen
  await setUnitsUi('freedom');
  const droneF = await p.evaluate(async () => {
    const d = __ws.save.drones.find(x => x.id === __ws.save.activeDroneId) || __ws.save.drones.find(x => x.mon) || __ws.save.drones[0];
    __ws.openDroneDetail(d);
    await new Promise(r => setTimeout(r, 80));
    const ddTxt = document.getElementById('dd-specs-box')?.innerText || '';
    const ddWalk = document.getElementById('dd-walk-row')?.innerText || '';
    document.querySelector('#layer > :last-child [data-close]').click();
    __ws.save.dex[1] = 2;
    __ws.openDexEntry(1);
    await new Promise(r => setTimeout(r, 80));
    const dexTxt = document.getElementById('dex-specs-row')?.innerText || '';
    document.querySelector('#layer > :last-child [data-close]').click();
    return { ddTxt, ddWalk, dexTxt };
  });
  await setUnitsUi('commie');
  const droneC = await p.evaluate(async () => {
    const d = __ws.save.drones.find(x => x.id === __ws.save.activeDroneId) || __ws.save.drones.find(x => x.mon) || __ws.save.drones[0];
    __ws.openDroneDetail(d);
    await new Promise(r => setTimeout(r, 80));
    const ddTxt = document.getElementById('dd-specs-box')?.innerText || '';
    const ddWalk = document.getElementById('dd-walk-row')?.innerText || '';
    document.querySelector('#layer > :last-child [data-close]').click();
    __ws.openDexEntry(1);
    await new Promise(r => setTimeout(r, 80));
    const dexTxt = document.getElementById('dex-specs-row')?.innerText || '';
    document.querySelector('#layer > :last-child [data-close]').click();
    return { ddTxt, ddWalk, dexTxt };
  });
  check('6a. Drone Detail & WhoopDex show inches/oz/mph/mi under Freedom vs mm/g/km/h/km under Commie',
    /\bin\b/.test(droneF.ddTxt) && /\boz\b/.test(droneF.ddTxt) && /\bmph\b/.test(droneF.ddTxt) && /1\.0 mi/.test(droneF.ddWalk) &&
    /\bin\b/.test(droneF.dexTxt) && /\boz\b/.test(droneF.dexTxt) && /\bmph\b/.test(droneF.dexTxt) &&
    /\bmm\b/.test(droneC.ddTxt) && /\bg\b/.test(droneC.ddTxt) && /km\/h/.test(droneC.ddTxt) && /1\.6 km/.test(droneC.ddWalk) &&
    /\bmm\b/.test(droneC.dexTxt) && /\bg\b/.test(droneC.dexTxt) && /km\/h/.test(droneC.dexTxt),
    JSON.stringify({ droneF, droneC }));

  // Win screen stats check in both modes
  await setUnitsUi('freedom');
  await p.evaluate(() => {
    const sp = __ws.spawns[0];
    __ws.startWildFight(sp);
  });
  await p.waitForFunction(() => !!__ws.fight, { timeout: 10000 });
  await p.evaluate(() => {
    __ws.fight.enemy.hp = 1;
    __ws.fight.move = Object.assign({}, __ws.fight.move, { acc: 1, pow: 90 });
    __ws.doAttack();
  });
  await p.waitForSelector('#win-drone-specs', { timeout: 5000 });
  const winF = await p.evaluate(() => document.getElementById('win-drone-specs')?.innerText || '');
  await p.evaluate(() => { const n = document.getElementById('no-btn'); if (n) n.click(); });
  await w(200);
  await p.evaluate(() => { const d = document.getElementById('af-done'); if (d) d.click(); });
  await w(200);

  await setUnitsUi('commie');
  await p.evaluate(() => {
    const sp = __ws.spawns[1] || __ws.spawns[0];
    __ws.startWildFight(sp);
  });
  await p.waitForFunction(() => !!__ws.fight, { timeout: 10000 });
  await p.evaluate(() => {
    __ws.fight.enemy.hp = 1;
    __ws.fight.move = Object.assign({}, __ws.fight.move, { acc: 1, pow: 90 });
    __ws.doAttack();
  });
  await p.waitForSelector('#win-drone-specs', { timeout: 5000 });
  const winC = await p.evaluate(() => document.getElementById('win-drone-specs')?.innerText || '');
  await p.evaluate(() => { const n = document.getElementById('no-btn'); if (n) n.click(); });
  await w(200);
  await p.evaluate(() => { const d = document.getElementById('af-done'); if (d) d.click(); });
  await w(200);
  check('6b. Win screen stats card shows Size/Props/Weight/Top Speed in Freedom vs Commie units',
    /\bin\b/.test(winF) && /\boz\b|\blb\b/.test(winF) && /\bmph\b/.test(winF) &&
    /\bmm\b|\bcm\b/.test(winC) && /\bg\b|\bkg\b/.test(winC) && /km\/h/.test(winC),
    JSON.stringify({ winF, winC }));

  // 7. Profile & Journal stats
  await setUnitsUi('freedom');
  const profF = await p.evaluate(async () => {
    __ws.save.journal.km = 10.0;
    __ws.save.walkXpM = 250;
    __ws.save.walkPartM = 805;
    __ws.openPilot();
    await new Promise(r => setTimeout(r, 80));
    const pTxt = document.getElementById('pilot-walk-txt')?.innerText || '';
    __ws.openJournal();
    await new Promise(r => setTimeout(r, 80));
    const jNum = document.getElementById('j-walk-num')?.innerText || '';
    const jLbl = document.getElementById('j-walk-lbl')?.innerText || '';
    const jProg = document.getElementById('j-walk-prog')?.innerText || '';
    while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click();
    return { pTxt, jNum, jLbl, jProg };
  });
  await setUnitsUi('commie');
  const profC = await p.evaluate(async () => {
    __ws.openPilot();
    await new Promise(r => setTimeout(r, 80));
    const pTxt = document.getElementById('pilot-walk-txt')?.innerText || '';
    __ws.openJournal();
    await new Promise(r => setTimeout(r, 80));
    const jNum = document.getElementById('j-walk-num')?.innerText || '';
    const jLbl = document.getElementById('j-walk-lbl')?.innerText || '';
    const jProg = document.getElementById('j-walk-prog')?.innerText || '';
    while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click();
    return { pTxt, jNum, jLbl, jProg };
  });
  check('7. Pilot profile & Journal stats convert walked distance, milestone progress & speed cap',
    /6\.21 mi/.test(profF.pTxt) && /0\.31 mi/.test(profF.pTxt) &&
    profF.jNum === '6.21' && profF.jLbl === 'mi Walked' && /12 mph/.test(profF.jProg) &&
    /10\.00 km/.test(profC.pTxt) && /500 m/.test(profC.pTxt) &&
    profC.jNum === '10.00' && profC.jLbl === 'km Walked' && /20 km\/h/.test(profC.jProg),
    JSON.stringify({ profF, profC }));

  // 8. lb/kg formatting check for larger weights & cm formatting check for >100mm frames
  await setUnitsUi('freedom');
  const convF = await p.evaluate(() => ({ wLb: __ws.fmtWeightG(907.185), sIn: __ws.fmtSizeMm(110) }));
  await setUnitsUi('commie');
  const convC = await p.evaluate(() => ({ wKg: __ws.fmtWeightG(1500), sCm: __ws.fmtSizeMm(110, { cmAbove: 100 }) }));
  check('8. Weight & size unit helpers format lb/oz, kg/g, in, and cm/mm cleanly',
    convF.wLb === '2 lb' && convF.sIn === '4.33 in' && convC.wKg === '1.5 kg' && convC.sCm === '11 cm',
    JSON.stringify({ convF, convC }));

  await p.close(); await ctx.close();
  check('9. No page errors', errs.length === 0, JSON.stringify(errs));
  const failed = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  await b.close(); srv.close();
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
