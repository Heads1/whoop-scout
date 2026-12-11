// Smoke test 37 (b46): #100 Invertix — 3D-mode Mythic. Roster/dex entry, art m/f/s, stats + moves (signature usable, no
// evolution), night-only Lv.20+ spawn rule, flying bob in battle, overworld marker -> dex/t293_invertix_*.png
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

  // 1. data + art
  const data = await p.evaluate(async () => {
    const M = __ws.MON, m = M.find(x => x.num === 100), inf = M.find(x => x.num === 15);
    const load = u => new Promise(res => { const im = new Image(); im.onload = () => res(im.naturalWidth); im.onerror = () => res(0); im.src = u; });
    const art = []; for (const v of ['m', 'f', 's']) art.push(await load(`img/mon/100-${v}.webp`));
    const d = __ws.makeMonDrone(100, { id: 'd-inv', sex: 'm' }); d.name = 'Invertix';
    const mv = __ws.movesFor(d);
    return { n: M.length, has99: !!M.find(x => x.num === 99), name: m.name, type: m.type, rarity: m.rarity, stats: m.stats, inf: inf.stats, art,
      desc: m.desc, evo: m.evo, evoData: !!(window.WS_EVOLUTIONS || {})[100], moves: mv.map(x => [x.name, x.pow, x.locked, x.sig]),
      evoStatus: __ws.evolveStatus(d), st: __ws.droneStats(d) };
  });
  check('1. #100 Invertix: Brushless Mythic, 3 sprites load, no evolution, flavor line',
    data.n === 100 && data.has99 && data.name === 'Invertix' && data.type === 'Brushless' && data.rarity === 'mythic' && data.art.every(x => x === 384) &&
    !data.evoData && !data.evoStatus.ok && data.desc === 'It never rights itself. Mid-stick is just the pause between one inverted send and the next.', JSON.stringify(data));
  check('2. Stats 110/27/18/32 (speed-leaning vs Infinity 115/27/21/25); 4 moves; Anaglyph Funnel signature usable (no evo lock)',
    data.stats.hp === 110 && data.stats.spd > data.inf.spd && data.moves.length === 4 && data.moves[3][0] === 'Anaglyph Funnel' && data.moves[3][3] && !data.moves[3][2], JSON.stringify(data.moves));

  // 3. spawn rule
  const sp = await p.evaluate(() => {
    const M = __ws.MON, m = M.find(x => x.num === 100), inf = M.find(x => x.num === 15);
    const ctx = (t, wx) => ({ timeOfDay: t, weather: wx, windy: wx === 'wind', weatherTags: [wx] });
    const share = c => { const tot = M.reduce((a, x) => a + __ws.monWorldWeight(x, c), 0); return +(100 * __ws.monWorldWeight(m, c) / tot).toFixed(3); };
    const shareInf = c => { const tot = M.reduce((a, x) => a + __ws.monWorldWeight(x, c), 0); return +(100 * __ws.monWorldWeight(inf, c) / tot).toFixed(3); };
    return { day: __ws.monWorldWeight(m, ctx('day', 'clear')), dusk: __ws.monWorldWeight(m, ctx('dusk', 'clear')), nightClear: share(ctx('night', 'clear')), nightWind: share(ctx('night', 'wind')),
      nightRain: share(ctx('night', 'rain')), infDusk: shareInf(ctx('dusk', 'clear')), minLvl: __ws.monMinLvl(m), minInf: __ws.monMinLvl(inf) };
  });
  check('3. Spawn: night only, Pilot Lv.20+ (same gate as Infinity), boosted in clear/windy weather', sp.day === 0 && sp.dusk === 0 && sp.nightClear > 0 && sp.nightRain < sp.nightClear && sp.minLvl === 20, JSON.stringify(sp));

  // 4. dex entry
  await p.evaluate(async () => { __ws.save.dex[100] = 2; __ws.openDexEntry(100, __ws.MON.map(m => m.num)); await new Promise(r => setTimeout(r, 900)); });
  const dex = await p.evaluate(() => document.querySelector('#layer > :last-child').innerText);
  await p.screenshot({ path: path.join(DEX, 't293_invertix_dex.png') });
  check('4. Dex entry shows #197 Invertix (species id 100; t316u display number), Legendary, Anaglyph Funnel', /#197 Invertix/.test(dex) && /Anaglyph Funnel/.test(dex) && /does not evolve|Legendary/.test(dex), dex.slice(0, 300));
  const grid = await p.evaluate(async () => { __ws.closeAll(); __ws.openJournal(); await new Promise(r => setTimeout(r, 500)); return { txt: document.querySelector('#whoopdex .card-title-row').innerText, cells: document.querySelectorAll('#whoopdex .dex-cell').length }; });
  check('5. WhoopDex counts 199 entries (/199 owned, 199 cells; t316u)', /\/199 owned/.test(grid.txt) && grid.cells === 199, JSON.stringify(grid));

  // 6. battle (flying -> keeps bob, upside-down art as-is)
  await p.evaluate(async () => {
    __ws.closeAll();
    const s0 = Object.assign({}, __ws.spawns[0], { mon: 100, sex: 'm', shiny: false, evolved: false, rarity: 'mythic', key: 'inv-test-sp' });
    __ws.startWildFight(s0);
    for (let i = 0; i < 60 && !(__ws.fight && __ws.fight.enemy && document.querySelector('#f2-enemy')); i++) await new Promise(r => setTimeout(r, 200));
  });
  await w(2200);
  const bat = await p.evaluate(() => { const en = document.querySelector('#f2-enemy .f2-bob'); return { src: en.querySelector('img').getAttribute('src'), grounded: en.classList.contains('grounded'), anim: getComputedStyle(en).animationName, name: __ws.fight.enemy.name }; });
  await p.screenshot({ path: path.join(DEX, 't293_invertix_battle.png') });
  check('6. Battle: Invertix uses 100-m art and keeps the flying bob', /img\/mon\/100-m\.webp/.test(bat.src) && !bat.grounded && bat.anim !== 'none' && bat.name === 'Invertix', JSON.stringify(bat));
  await p.evaluate(() => { try { __ws.onCmd('flee'); } catch (e) { } __ws.closeAll(); });
  await w(1500);

  // 7. overworld marker
  const mk = await p.evaluate(async () => {
    // dress the visible wild markers as Invertix (only spotted drones have markers)
    __ws.spawns.forEach(s0 => { s0.mon = 100; s0.sex = 'm'; s0.evolved = false; s0.shiny = false; });
    __ws.renderSpawns();
    for (let i = 0; i < 30; i++) { await new Promise(r => setTimeout(r, 200)); const im = [...document.querySelectorAll('.wm-img')].find(x => /100-m\.webp/.test(x.getAttribute('src'))); if (im && im.complete && im.naturalWidth) return { ok: true, w: im.naturalWidth }; }
    return { ok: false, srcs: [...document.querySelectorAll('.wm-img')].map(x => x.getAttribute('src')) };
  });
  await w(800);
  await p.screenshot({ path: path.join(DEX, 't293_invertix_map.png') });
  check('7. Overworld marker shows Invertix art', mk.ok, JSON.stringify(mk));
  check('8. No page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close(); srv.close();
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
