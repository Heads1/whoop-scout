// Smoke test 10: all 5 v0.9.1 requirements end-to-end.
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

  let ctx = await b.createBrowserContext();
  let p = await open('&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=12&bux=5000', ctx);
  await p.mouse.click(380, 120); await w(800);

  // ---------------------------------------------------------------- Note 1: Instant Drone Bag heal & Detail return
  await p.evaluate(() => {
    const s0 = __ws.save.drones[0];
    s0.caughtAt = 1000;
    const dA = __ws.makeMonDrone(10, { id: 'd-crashed-a', hp: 0, caughtAt: 3000, ivs: [10, 10, 10] });
    const dB = __ws.makeMonDrone(5, { id: 'd-crashed-b', hp: 0, caughtAt: 2000, ivs: [9, 9, 9] });
    __ws.save.drones.push(dA, dB);
    __ws.save.battleTeam.push(dA.id, dB.id);
    __ws.save.items.iron = 3;
    __ws.save.items.glue = 2;
    __ws.openDroneBag();
  });
  await w(250);
  // Path A: Bag -> crashed tile -> Detail -> Repair -> Iron -> returns to fresh Detail & bag tile already healed
  await p.click('[data-tile="d-crashed-a"]'); await w(200);
  await p.click('#dd-repair'); await w(200);
  await p.click('[data-rep="iron"]'); await w(200);
  const pathA = await p.evaluate(() => {
    const bagTile = document.querySelector('[data-tile="d-crashed-a"]');
    const layers = document.querySelectorAll('#layer > .layer-item').length;
    const repDoneBtn = document.querySelector('#rep-pad [data-close]');
    if (repDoneBtn) repDoneBtn.click();
    const detailHp = document.querySelector('#dd-hero-box')?.textContent || '';
    const detailRepDis = !!document.getElementById('dd-repair')?.disabled;
    const bagTileAfter = document.querySelector('[data-tile="d-crashed-a"]');
    return {
      layersBeforeClose: layers,
      bagTileCrashedLive: bagTile?.classList.contains('crashed'),
      bagTileHpLive: bagTile?.querySelector('.dt-hp-txt')?.textContent,
      returnedToDetail: !!document.getElementById('dd-hero-box'),
      detailHasFullHp: !/Crashed/.test(detailHp) && /HP \d+\/\d+/.test(detailHp),
      detailRepDis,
      bagTileStillHealthy: !bagTileAfter?.classList.contains('crashed')
    };
  });
  check('1a. Repair from Detail updates Detail & underlying Drone Bag tile immediately and returns to Detail',
    !pathA.bagTileCrashedLive && !/^0\//.test(pathA.bagTileHpLive || '0/') && pathA.returnedToDetail && pathA.detailHasFullHp && pathA.detailRepDis && pathA.bagTileStillHealthy,
    JSON.stringify(pathA));
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await w(200);

  // Path B: Repair mode openDroneBag('iron') heals tile right away without closing bag
  await p.evaluate(() => __ws.openDroneBag('iron')); await w(200);
  await p.click('[data-tile="d-crashed-b"]'); await w(200);
  const pathB = await p.evaluate(() => {
    const tile = document.querySelector('[data-tile="d-crashed-b"]');
    return {
      stillOpen: !!document.getElementById('db-grid'),
      crashed: tile?.classList.contains('crashed'),
      hpTxt: tile?.querySelector('.dt-hp-txt')?.textContent
    };
  });
  check('1b. Direct repair in Drone Bag re-renders tile art & HP immediately without closing bag',
    pathB.stillOpen && pathB.crashed === false && !/^0\//.test(pathB.hpTxt || '0/'),
    JSON.stringify(pathB));
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await w(200);

  // ---------------------------------------------------------------- Note 2: After-fight repair popup stays open across consecutive uses
  await p.evaluate(() => {
    const d = __ws.save.drones.find(x => x.id === __ws.save.activeDroneId);
    d.hp = 1;
    __ws.save.items.glue = 2;
    __ws.save.items.iron = 1;
    __ws.openAfterFight();
  });
  await w(200);
  await p.click('#af-repair'); await w(200);
  await p.click('[data-rp="glue"]'); await w(200);
  const afterGlue1 = await p.evaluate(() => ({
    popupOpen: !!document.getElementById('rp-body'),
    glueBadge: document.querySelector('[data-rp="glue"] .qty-badge')?.textContent,
    rpHp: document.querySelector('#rp-body .rp-hp-txt')?.textContent,
    afHp: document.querySelector('.af-hptxt')?.textContent
  }));
  await p.click('[data-rp="glue"]'); await w(200);
  const afterGlue2 = await p.evaluate(() => ({
    popupOpen: !!document.getElementById('rp-body'),
    glueBadge: document.querySelector('[data-rp="glue"] .qty-badge')?.textContent,
    rpHp: document.querySelector('#rp-body .rp-hp-txt')?.textContent,
    afHp: document.querySelector('.af-hptxt')?.textContent
  }));
  // Close manually, then verify auto-close when all heal items run out
  await p.click('#layer > :last-child [data-close]'); await w(150);
  const closedManually = await p.evaluate(() => !document.getElementById('rp-body'));
  await p.evaluate(() => {
    const d = __ws.save.drones.find(x => x.id === __ws.save.activeDroneId);
    d.hp = 5;
    __ws.save.items.glue = 1;
    __ws.save.items.iron = 0;
    __ws.refreshDroneViews();
  });
  await p.click('#af-repair'); await w(200);
  await p.click('[data-rp="glue"]'); await w(200);
  const closedWhenOut = await p.evaluate(() => !document.getElementById('rp-body'));
  check('2. After-fight repair popup stays open for consecutive E6000 uses, updates counts/HP live, closes on Done or when out',
    afterGlue1.popupOpen && afterGlue1.glueBadge === '×1' && afterGlue2.popupOpen && afterGlue2.glueBadge === '×0' && /Full HP/.test(afterGlue2.rpHp || '') && closedManually && closedWhenOut,
    JSON.stringify({ afterGlue1, afterGlue2, closedManually, closedWhenOut }));
  await p.evaluate(() => { const d = document.getElementById('af-done'); if (d) d.click(); });
  await w(200);

  // ---------------------------------------------------------------- Note 3: Drone Bag animated circle sort buttons + persistence + modes
  await p.evaluate(() => __ws.openDroneBag()); await w(200);
  const sortCollapsed = await p.evaluate(() => {
    const tray = document.getElementById('db-sort-tray');
    const optRect = document.querySelector('.db-sort-opt').getBoundingClientRect();
    return { open: tray.classList.contains('open'), w: optRect.width, h: optRect.height };
  });
  await p.click('#db-sort-btn'); await w(300);
  const sortExpanded = await p.evaluate(() => {
    const tray = document.getElementById('db-sort-tray');
    const opts = [...document.querySelectorAll('.db-sort-opt')];
    return { open: tray.classList.contains('open'), count: opts.length, circular: opts.every(o => Math.abs(o.getBoundingClientRect().width - o.getBoundingClientRect().height) <= 2) };
  });
  await p.click('[data-sort="az"]'); await w(200);
  const orderAz = await p.evaluate(() => [...document.querySelectorAll('#db-grid .drone-tile')].map(t => __ws.save.drones.find(d => d.id === t.dataset.tile).name));
  await p.click('#db-sort-btn'); await w(120);
  await p.click('[data-sort="dex"]'); await w(200);
  const orderDex = await p.evaluate(() => [...document.querySelectorAll('#db-grid .drone-tile')].map(t => __ws.save.drones.find(d => d.id === t.dataset.tile).mon || 999));
  await p.click('#db-sort-btn'); await w(120);
  await p.click('[data-sort="recent"]'); await w(200);
  const orderRecent = await p.evaluate(() => [...document.querySelectorAll('#db-grid .drone-tile')].map(t => __ws.save.drones.find(d => d.id === t.dataset.tile).caughtAt || 0));
  await p.click('#db-sort-btn'); await w(120);
  await p.click('[data-sort="az"]'); await w(200);
  const sortReCollapsed = await p.evaluate(() => !document.getElementById('db-sort-tray').classList.contains('open'));
  // Reopen in battleSwap mode & verify persisted sort ('az') still active
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await p.evaluate(() => { __ws.startWildFight(__ws.spawns[0]); });
  await p.waitForSelector('#f2 [data-cmd="swap"]', { timeout: 4000 });
  await p.click('[data-cmd="swap"]'); await w(250);
  const swapSorted = await p.evaluate(() => ({
    savedSort: __ws.save.settings.droneSort,
    activeOpt: document.querySelector('.db-sort-opt.active')?.dataset.sort,
    names: [...document.querySelectorAll('#db-grid .drone-tile')].map(t => __ws.save.drones.find(d => d.id === t.dataset.tile).name)
  }));
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); __ws.onCmd('flee'); });
  await w(250);

  const azSortedOk = orderAz.join('|') === orderAz.slice().sort((a, b) => a.localeCompare(b)).join('|');
  const dexSortedOk = orderDex.every((v, i, a) => i === 0 || a[i - 1] <= v);
  const recentSortedOk = orderRecent.every((v, i, a) => i === 0 || a[i - 1] >= v);
  check('3. Drone Bag Sort expands/collapses circle options (Recent / A–Z / Dex #), persists & works in swap mode',
    !sortCollapsed.open && sortExpanded.open && sortExpanded.count === 5 && sortExpanded.circular && azSortedOk && dexSortedOk && recentSortedOk && sortReCollapsed && swapSorted.savedSort === 'az' && swapSorted.activeOpt === 'az',
    JSON.stringify({ sortExpanded, orderAz, orderDex, orderRecent, sortReCollapsed, swapSorted }));

  // ---------------------------------------------------------------- Note 4: Wild drone density ~half of v0.9 + rarer spaced gyms
  const densityRes = await p.evaluate(() => {
    const counts = [];
    for (let i = 0; i < 20; i++) {
      const list = __ws.computeSpawns({ timeOfDay: 'day', weather: 'clear', windy: false, weatherTags: ['clear'] }, { lat: 40.70 + i * 0.03, lon: -74.05 + i * 0.03 });
      counts.push(list.length);
    }
    const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
    // Test gym spacing & count with 12 dense OSM parks + empty OSM fallback
    const denseParks = Array.from({ length: 12 }, (_, i) => ({
      id: `osm-way-${1000 + i}`, kind: 'battle', lat: 40.78 + (i % 4) * 0.002, lon: -73.97 + Math.floor(i / 4) * 0.002, label: `Park ${i}`, tier: 1
    }));
    const resDense = __ws.finishSpots(denseParks, { lat: 40.78, lon: -73.97 });
    const gymsDense = resDense.filter(s => s.kind === 'gym');
    const dist = (a, b) => {
      const R = 6371000, dLat = (b.lat - a.lat) * Math.PI / 180, dLon = (b.lon - a.lon) * Math.PI / 180;
      const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
      return 2 * R * Math.asin(Math.sqrt(x));
    };
    const minGymSep = gymsDense.length >= 2 ? dist(gymsDense[0], gymsDense[1]) : 9999;
    const genCounts = [];
    for (let i = 0; i < 12; i++) {
      const resGen = __ws.finishSpots([], { lat: 40.70 + i * 0.02, lon: -74.05 + i * 0.02 });
      genCounts.push(resGen.filter(s => s.kind === 'gym').length);
    }
    return { wildAvg: avg, denseGymCount: gymsDense.length, minGymSep: Math.round(minGymSep), genGymMin: Math.min(...genCounts), genGymMax: Math.max(...genCounts) };
  });
  check('4. Wild drone density lowered (~5-10) and gyms capped, >= 500 m spaced, with >= 1 reachable',
    densityRes.wildAvg >= 4 && densityRes.wildAvg <= 12 && densityRes.denseGymCount >= 1 && densityRes.denseGymCount <= 2 && densityRes.minGymSep >= 500 && densityRes.genGymMin >= 1 && densityRes.genGymMax <= 2,
    JSON.stringify(densityRes));

  // ---------------------------------------------------------------- Note 5: Win screen defeated drone stats next to buy option
  await p.evaluate(() => {
    const sp = __ws.spawns[0];
    sp.shiny = false;
    __ws.startWildFight(sp);
  });
  await p.waitForSelector('#f2 [data-cmd="fight"]', { timeout: 4000 });
  await p.evaluate(() => {
    __ws.fight.enemy.hp = 1;
    __ws.fight.move = Object.assign({}, __ws.fight.move, { acc: 1, pow: 90 });
    __ws.doAttack();
  });
  await p.waitForSelector('#win-drone-stats', { timeout: 5000 });
  const winStats = await p.evaluate(() => {
    const box = document.getElementById('win-drone-stats');
    const txt = box ? box.textContent : '';
    const buy = document.getElementById('buy-btn');
    return {
      hasBox: !!box,
      hasHp: /HP/.test(txt),
      hasAtt: /ATT/.test(txt),
      hasDef: /DEF/.test(txt),
      hasLv: /Lv\.\d+/.test(txt),
      hasIvs: /IVs \d+\/\d+\/\d+/.test(txt),
      moves: box ? box.querySelectorAll('.win-mv-chip').length : 0,
      aboveBuy: !!(box && buy && box.getBoundingClientRect().bottom <= buy.getBoundingClientRect().top + 100)
    };
  });
  check('5. Win screen shows defeated drone HP / ATT / DEF, level, IVs & moves above Buy option',
    winStats.hasBox && winStats.hasHp && winStats.hasAtt && winStats.hasDef && winStats.hasLv && winStats.hasIvs && winStats.moves >= 1 && winStats.aboveBuy,
    JSON.stringify(winStats));

  await p.close(); await ctx.close();
  check('no page errors', errs.length === 0, JSON.stringify(errs));
  const failed = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  await b.close(); srv.close();
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
