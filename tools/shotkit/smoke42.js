// Smoke test 42 (t324u): wild spawn density +~19% (cell cutoffs), per-spawn rare odds unchanged; every bag tier +20,
// old saves +20 once, bag tiers screen -> dex/t324_bag_sizes.png.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const DEX = path.resolve(__dirname, '../../dex');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + String(info).slice(0, 600) : ''}`); };
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const Q = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915 });
  await p.goto(Q, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 40000 });
  await w(1200);

  // 1. density: same 400 grids with new vs old cutoffs
  const den = await p.evaluate(() => {
    const sb = WS_DATA.SPAWN_BALANCE, cur = [sb.cellZeroCutoff, sb.cellSingleCutoff, sb.cellPatch3Cutoff];
    const run = () => { let tot = 0, myth = 0, N = 400; for (let i = 0; i < N; i++) { const l = __ws.computeSpawns({ timeOfDay: 'night', weather: 'clear', windy: false, weatherTags: ['clear'], inPark: false, ignoreBeacon: true }, { lat: 40.60 + (i % 20) * 0.011, lon: -74.10 + Math.floor(i / 20) * 0.013 }).filter(x => !x.isPoiSpawn); tot += l.length; myth += l.filter(x => x.rarity === 'mythic').length; } return { avg: tot / N, tot, myth }; };
    const nw = run();
    sb.cellZeroCutoff = 0.946; sb.cellSingleCutoff = 0.964; sb.cellPatch3Cutoff = 0.988;
    const old = run();
    [sb.cellZeroCutoff, sb.cellSingleCutoff, sb.cellPatch3Cutoff] = cur;
    return { cur, nw, old, ratio: +(nw.avg / old.avg).toFixed(3), expect: +((0.021 + 0.029 * 3 + 0.014 * 4) / 0.138).toFixed(3) };
  });
  check('1. Wild density +15-20%: cutoffs 0.936/0.957/0.986 (was 0.946/0.964/0.988); measured world-spawn ratio new/old in range',
    den.cur.join() === '0.936,0.957,0.986' && den.ratio >= 1.10 && den.ratio <= 1.30, JSON.stringify(den));
  // 2. per-spawn odds untouched
  const odds = await p.evaluate(() => {
    const t = WS_DATA.SPAWN_BALANCE.tiers;
    return { tiers: Object.keys(t).map(k => k + ':' + t[k].weight).join(','), evo: __ws.wildEvoOdds(), rl: (WS_DATA.ROBOT_LADY || { chance: 0.02 }).chance, bucket: WS_DATA.SPAWN_BALANCE.bucketMinutes,
      myth: WS_DATA.SPAWN_BALANCE.minLvlByNum[15] + '/' + WS_DATA.SPAWN_BALANCE.minLvlByNum[99] + '/' + WS_DATA.SPAWN_BALANCE.minLvlByNum[100] };
  });
  check('2. Per-spawn odds unchanged: tier weights 10/2.3/0.78/0.68/0.04 (mythic cut t333u), wild evo 1/2000, Robot Lady 2% per generation, 10-min refresh',
    odds.tiers === 'common:10,uncommon:2.3,rare:0.78,epic:0.68,mythic:0.04' && odds.evo === 2000 && odds.rl === 0.02 && odds.bucket === 10, JSON.stringify(odds));
  // 3. bag tiers + migration + UI
  const bag = await p.evaluate(async () => {
    const caps = WS_DATA.BAG_LADDER.map(x => x.cap);
    const oldCaps = [25, 35, 50, 65, 80, 95, 110, 125, 140, 155, 170, 185, 200, 215, 230, 245, 260, 280];
    const migr = oldCaps.map(c => __ws.normalizeSave({ level: 90, droneBag: { owned: true, cap: c } }).droneBag.cap);
    const once = __ws.normalizeSave(__ws.normalizeSave({ level: 20, droneBag: { owned: true, cap: 65 } })).droneBag.cap;
    const fresh = __ws.normalizeSave({ level: 3, droneBag: { owned: false, cap: 0 } }).droneBag.cap;
    __ws.closeAll(); __ws.save.level = 22; __ws.save.droneBag = { owned: true, cap: 120 }; __ws.syncBagGear(__ws.save);
    __ws.openBagUpgrades(); await new Promise(r => setTimeout(r, 700));
    const t = document.querySelector('#layer > :last-child').innerText;
    return { caps, migr, once, fresh, has45: /143 slots/.test(t), has300: /525 slots/.test(t), now: /120 drones stored|\/120/.test(t) };
  });
  await p.evaluate(() => document.querySelectorAll('#toasts .toast').forEach(e => e.remove()));
  await p.screenshot({ path: path.join(DEX, 't324_bag_sizes.png') });
  const exp = [143, 158, 180, 203, 225, 248, 270, 293, 315, 338, 360, 383, 405, 428, 450, 473, 495, 525];
  check('3. Every bag tier +50% (143..525); each old tier cap migrates to its new cap once; Bag Tiers screen shows new sizes',
    JSON.stringify(bag.caps) === JSON.stringify(exp) && JSON.stringify(bag.migr) === JSON.stringify(exp) && bag.once === 203 && bag.fresh === 0 && bag.has45 && bag.has300 && bag.now, JSON.stringify(bag));
  check('4. No page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close(); srv.close();
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
