// Smoke: swipe through drones while Robot Lady's IV checker ("Grade this drone") is open.
// Open Drone Detail from the Drone Bag, open the IV checker, swipe left -> next drone (checker stays open, readout + detail update),
// swipe right -> previous drone, close -> detail stays on the swiped-to drone. Also: 1-drone bag, rapid swipes, wrap, vertical drag.
// Screenshots: SHOTS dir (default /workspace/iv-swipe-shots).
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const SHOTS = process.env.SHOTS || '/workspace/iv-swipe-shots';
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (info ? '  — ' + String(info).slice(0, 700) : '')); };
const PILOT = 'Heads90';

const snap = p => p.evaluate(() => {
  const o = document.getElementById('gd-ov'), l = document.getElementById('gd-line');
  const nm = document.querySelector('#dd-pad .dd-name'), hint = document.querySelector('#dd-pad .dd-swipe-hint');
  const stats = Array.from(document.querySelectorAll('#dd-stats-box .dd-stat b')).map(e => e.textContent);
  return { ov: !!o, state: o ? o.dataset.state : 'none', inCls: o ? o.classList.contains('in') : false, line: l ? l.textContent : null,
    name: nm ? nm.textContent.replace('🔒', '').trim() : null, hint: hint ? hint.textContent.trim() : null, stats, mark: o ? o.__mark || null : null };
});
const center = (p, sel) => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
const tapSel = async (p, sel) => { const c = await center(p, sel); await p.mouse.click(c.x, c.y); };
const tapScreen = async p => { await p.mouse.click(200, 300); };
async function drag(p, x0, y0, x1, y1, steps = 10, gap = 12) {
  await p.mouse.move(x0, y0); await p.mouse.down();
  for (let i = 1; i <= steps; i++) { await p.mouse.move(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps); await w(gap); }
  await p.mouse.up();
}
const swipeLeft = (p, gap) => drag(p, 320, 380, 90, 384, 10, gap);
const swipeRight = (p, gap) => drag(p, 90, 380, 320, 384, 10, gap);
const ivLine = (p, id) => p.evaluate(id => { const d = __ws.save.drones.find(x => x.id === id); const gv = [0, 1, 2].map(i => { const n = Number((d.ivs || [])[i]); return Number.isFinite(n) ? Math.max(0, Math.min(15, Math.round(n))) : 8; }); return 'Judging by my scans, this drone is a ' + __ws.droneGrade(d) + '/100. HP ' + gv[0] + ', DMG ' + gv[1] + ', DEF ' + gv[2]; }, id);
const nameOf = (p, id) => p.evaluate(id => __ws.save.drones.find(x => x.id === id).name, id);

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
  await p.goto('http://127.0.0.1:' + port + '/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots && __ws.spots.length > 0, { timeout: 40000 });
  await w(1500);
  const now = Date.now();
  await p.evaluate((name, now) => {
    const s = __ws.save; s.pilotName = name; s.settings = s.settings || {}; s.settings.droneSort = 'recent';
    const mk = (id, mon, nm, ivs, age) => ({ id, mon, name: nm, species: nm, sex: 'f', shiny: false, evolved: false, rarity: 'uncommon', ivs, base: { hp: 100, dmg: 20, def: 14 }, hp: 100, origin: 'Test', caughtAt: now - age, caughtPlace: 'Hangar' });
    s.drones = [mk('iv-a', 5, 'Alpha Test', [15, 15, 15], 1000), mk('iv-b', 6, 'Bravo Test', [0, 0, 0], 2000), mk('iv-c', 7, 'Charlie Test', [8, 9, 7], 3000), mk('iv-d', 8, 'Delta Test', [10, 12, 3], 4000)];
  }, PILOT, now);
  const order = await p.evaluate(() => __ws.sortDrones(__ws.save.drones).map(d => d.id));
  check('Setup: bag order (Recently caught) is A, B, C, D', JSON.stringify(order) === JSON.stringify(['iv-a', 'iv-b', 'iv-c', 'iv-d']), JSON.stringify(order));
  const N = order.length;
  const idx = id => order.indexOf(id);
  const at = i => order[(i + N) % N];
  const hintFor = i => 'Swipe left or right · ' + (((i % N) + N) % N + 1) + ' / ' + N;
  const L = {}; for (const id of order) L[id] = await ivLine(p, id);
  const NM = {}; for (const id of order) NM[id] = await nameOf(p, id);

  // ---- open Drone Detail from the Drone Bag
  await p.evaluate(() => { __ws.closeAll(); __ws.openDroneBag(); }); await w(1000);
  const tiles = await p.evaluate(() => [...document.querySelectorAll('#db-grid .drone-tile')].map(t => t.dataset.tile));
  check('Drone Bag: tiles listed in bag order', JSON.stringify(tiles) === JSON.stringify(order), JSON.stringify(tiles));
  await tapSel(p, '#db-grid .drone-tile[data-tile="iv-a"]'); await w(900);
  let s = await snap(p);
  check('Drone Detail: opened on Drone 1 (A) from the bag', s.name === NM['iv-a'] && s.hint === hintFor(0) && !s.ov, JSON.stringify(s));

  // ---- open Robot Lady's IV checker
  await tapSel(p, '#dd-grade'); await w(800);
  s = await snap(p);
  check('IV checker: line 1 shown', s.ov && s.state === 'line1' && /^Wow /.test(s.line), JSON.stringify(s));
  await tapScreen(p); await w(250);
  s = await snap(p);
  check("IV checker: Drone 1's IVs displayed", s.state === 'line2' && s.line === L['iv-a'], s.line + '  want ' + L['iv-a']);
  await p.evaluate(() => { document.getElementById('gd-ov').__mark = 'same-overlay'; });
  await p.screenshot({ path: path.join(SHOTS, '1_iv_drone1.png') });

  // ---- swipe left -> Drone 2
  await swipeLeft(p); await w(80);
  await p.screenshot({ path: path.join(SHOTS, '2_iv_drone2_after_swipe.png') });
  await w(300);
  s = await snap(p);
  check('Swipe left: IV checker still open (same overlay, no close/reopen)', s.ov && s.state === 'line2' && s.inCls && s.mark === 'same-overlay', JSON.stringify(s));
  check("Swipe left: IV checker updated to Drone 2's IVs", s.line === L['iv-b'], s.line + '  want ' + L['iv-b']);
  check('Swipe left: Drone Detail behind updated to Drone 2', s.name === NM['iv-b'] && s.hint === hintFor(1), JSON.stringify(s));

  // ---- swipe right -> Drone 1
  await swipeRight(p); await w(350);
  s = await snap(p);
  check('Swipe right: IV checker still open and back to Drone 1 IVs', s.ov && s.state === 'line2' && s.mark === 'same-overlay' && s.line === L['iv-a'], JSON.stringify(s));
  check('Swipe right: Drone Detail behind back on Drone 1', s.name === NM['iv-a'] && s.hint === hintFor(0), JSON.stringify(s));

  // ---- swipe right on Drone 1 wraps like the detail swipe (to the last drone)
  await swipeRight(p); await w(350);
  s = await snap(p);
  check('Swipe right on the first drone wraps to the last drone (same as Drone Detail)', s.state === 'line2' && s.line === L[at(-1)] && s.name === NM[at(-1)] && s.hint === hintFor(-1), JSON.stringify(s));
  await swipeLeft(p); await w(350);
  s = await snap(p);
  check('Swipe left from the last drone wraps back to Drone 1', s.state === 'line2' && s.line === L['iv-a'] && s.hint === hintFor(0), JSON.stringify(s));

  // ---- vertical drag does nothing; small movement is still a tap
  await drag(p, 200, 250, 204, 520); await w(350);
  s = await snap(p);
  check('Vertical drag: does not change the drone', s.name === NM['iv-a'] && s.hint === hintFor(0), JSON.stringify(s));
  console.log('INFO  vertical drag left the IV checker ' + (s.ov ? 'open' : 'closed (a drag ends in a click, same as a tap)'));
  if (!s.ov) { await tapSel(p, '#dd-grade'); await w(800); await tapScreen(p); await w(250); await p.evaluate(() => { document.getElementById('gd-ov').__mark = 'same-overlay'; }); }

  // ---- rapid consecutive swipes
  for (let i = 0; i < 3; i++) { await swipeLeft(p, 4); await w(30); }
  await w(900);
  s = await snap(p);
  check('Rapid swipes: 3 quick left swipes land on Drone 4 with its IVs, checker still open', s.ov && s.state === 'line2' && s.mark === 'same-overlay' && s.line === L[at(3)] && s.name === NM[at(3)] && s.hint === hintFor(3), JSON.stringify(s));
  for (let i = 0; i < 2; i++) { await swipeRight(p, 4); await w(30); }
  await w(900);
  s = await snap(p);
  check('Rapid swipes: 2 quick right swipes land back on Drone 2 with its IVs', s.state === 'line2' && s.line === L[at(1)] && s.name === NM[at(1)] && s.hint === hintFor(1), JSON.stringify(s));

  // ---- swipe while still on line 1, then tap -> line 2 shows the swiped-to drone
  await tapScreen(p); await w(700);
  s = await snap(p);
  check('Close: tap on line 2 closes the IV checker', !s.ov, JSON.stringify(s));
  check('Close: Drone Detail stays on the drone swiped to (Drone 2)', s.name === NM[at(1)] && s.hint === hintFor(1), JSON.stringify(s));
  await tapSel(p, '#dd-grade'); await w(800);
  await swipeLeft(p); await w(350);
  s = await snap(p);
  check('Swipe on line 1: checker stays on line 1, detail moves to Drone 3', s.state === 'line1' && /^Wow /.test(s.line) && s.name === NM[at(2)], JSON.stringify(s));
  await tapScreen(p); await w(250);
  s = await snap(p);
  check("Swipe on line 1 then tap: line 2 shows Drone 3's IVs", s.state === 'line2' && s.line === L[at(2)], s.line + '  want ' + L[at(2)]);

  // ---- Android Back while open: same as before (closes the Drone Detail screen)
  const back = await p.evaluate(() => window.onNativeBack());
  await w(700);
  const bagBack = await p.evaluate(() => ({ detail: !!document.getElementById('dd-pad'), ov: !!document.getElementById('gd-ov'), bag: !!document.getElementById('db-grid') }));
  check('Android Back with the IV checker open behaves as before (closes Drone Detail, back to the bag)', back === true && !bagBack.detail && !bagBack.ov && bagBack.bag, JSON.stringify(bagBack));

  // ---- 1-drone bag
  await p.evaluate(() => { const s = __ws.save; s.drones = s.drones.filter(d => d.id === 'iv-a'); __ws.closeAll(); __ws.openDroneBag(); }); await w(1000);
  await tapSel(p, '#db-grid .drone-tile[data-tile="iv-a"]'); await w(900);
  await tapSel(p, '#dd-grade'); await w(800); await tapScreen(p); await w(250);
  s = await snap(p);
  check("1-drone bag: IV checker shows the drone's IVs", s.state === 'line2' && s.line === L['iv-a'], JSON.stringify(s));
  await swipeLeft(p); await w(300); await swipeRight(p); await w(300);
  s = await snap(p);
  check('1-drone bag: swipes do nothing, checker stays open on the same drone and IVs', s.ov && s.state === 'line2' && s.line === L['iv-a'] && s.name === NM['iv-a'], JSON.stringify(s));
  await tapScreen(p); await w(700);
  s = await snap(p);
  check('1-drone bag: tap still closes the IV checker, detail still open', !s.ov && s.name === NM['iv-a'], JSON.stringify(s));

  check('No page errors', errs.length === 0, errs.join(' | '));
  const fails = results.filter(r => !r[1]);
  console.log('\n' + (results.length - fails.length) + '/' + results.length + ' passed');
  await b.close(); srv.close();
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error('SMOKE CRASH', e); process.exit(2); });
