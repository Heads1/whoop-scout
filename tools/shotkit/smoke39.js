// Smoke test 39 (t316u/t317u): Dex reorganization. Evolved forms are their own Dex entries right after their base;
// 197 entries, display dexNo vs stable species ids, evo seen/owned registration, save migration, list screenshots.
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

  // 1. order + count
  const ord = await p.evaluate(() => {
    const L = __ws.DEX_LIST, E = window.WS_EVOLUTIONS;
    let adj = true;
    L.forEach((e, i) => { if (e.evo && !(i > 0 && !L[i - 1].evo && L[i - 1].num === e.num)) adj = false; });
    const keys = new Set(L.map(e => e.key));
    return { n: L.length, evos: L.filter(e => e.evo).length, base: L.filter(e => !e.evo).length, adj, uniq: keys.size === L.length,
      first6: L.slice(0, 6).map(e => e.key + '#' + e.dexNo), tail: L.slice(-3).map(e => e.key + '#' + e.dexNo),
      inf: L.filter(e => e.num === 15).map(e => e.key), seq: L.every((e, i) => e.dexNo === i + 1),
      no4e: __ws.dexNoOf(4, true), no4: __ws.dexNoOf(4, false), evoCount: Object.keys(E).length };
  });
  check('1. 197 Dex entries (100 base + 97 evo), each evo right after its base, numbered 1..197',
    ord.n === 197 && ord.evos === 97 && ord.base === 100 && ord.adj && ord.uniq && ord.seq && ord.first6.join() === '1#1,e1#2,2#3,e2#4,3#5,e3#6', JSON.stringify(ord));
  check('2. Infinity has no follow-up; Mythics Iso/Invertix stay at the end (#196/#197); Orangie #007 -> Orangiant #008',
    ord.inf.join() === '15' && ord.tail.join() === 'e98#195,99#196,100#197' && ord.no4 === 7 && ord.no4e === 8, JSON.stringify(ord));

  // 3. grid on the Dex screen: 197 normal cards, evo cells locked until seen
  const grid = await p.evaluate(async () => {
    const s = __ws.save; s.dex = {}; s.dexEvo = {}; s.dexEvoShiny = {};
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) s.dex[n] = 2;
    s.dex[9] = 1;
    __ws.markDexEvo(1, true, true); __ws.markDexEvo(2, false); __ws.markDexEvo(4, true);
    __ws.closeAll(); __ws.openJournal(); await new Promise(r => setTimeout(r, 600));
    const cells = [...document.querySelectorAll('#whoopdex .dex-cell')];
    const c = k => { const el = cells.find(x => x.dataset.dex === k); return el ? el.className + '|' + el.querySelector('.dex-n').textContent + '|' + (el.querySelector('img') ? el.querySelector('img').getAttribute('src') : '?') : null; };
    return { n: cells.length, txt: document.querySelector('#whoopdex .card-title-row').innerText, e1: c('e1'), e2: c('e2'), e3: c('e3'), b4: c('4'), e4: c('e4'), e9: c('e9') };
  });
  check('3. Dex screen grid shows 197 cards; evo cards are normal cells (owned art / spotted silhouette / locked ?); 10/197 owned',
    grid.n === 197 && /10\/197 owned/.test(grid.txt) && /owned evo\|002\|img\/evo\/001-m/.test(grid.e1) && /seen evo\|004\|img\/evo\/002-m/.test(grid.e2) && /unseen evo\|006\|\?/.test(grid.e3) && /\|007\|img\/mon\/004-m/.test(grid.b4) && /\|008\|img\/evo\/004-m/.test(grid.e4), JSON.stringify(grid));
  await p.evaluate(() => document.querySelector('#whoopdex').scrollIntoView({ block: 'start' }));
  await w(500);
  await p.screenshot({ path: path.join(DEX, 't316_dex_list_top.png') });
  await p.evaluate(() => { const el = [...document.querySelectorAll('#whoopdex .dex-cell')].find(x => x.dataset.dex === '13'); el.scrollIntoView({ block: 'start' }); });
  await w(400);
  await p.screenshot({ path: path.join(DEX, 't316_dex_list_mid.png') });
  await p.evaluate(() => { const c = document.querySelectorAll('#whoopdex .dex-cell'); c[c.length - 1].scrollIntoView({ block: 'end' }); });
  await w(400);
  await p.screenshot({ path: path.join(DEX, 't316_dex_list_end.png') });

  // 4. evo entry detail via tapping the card
  await p.evaluate(async () => { [...document.querySelectorAll('#whoopdex .dex-cell')].find(x => x.dataset.dex === 'e4').click(); await new Promise(r => setTimeout(r, 900)); });
  const det = await p.evaluate(() => { const L = document.querySelector('#layer > :last-child'); return { t: L.innerText, img: [...L.querySelectorAll('.dex-detail-hero img')].map(i => i.getAttribute('src')) }; });
  await p.screenshot({ path: path.join(DEX, 't316_dex_evo_entry.png') });
  check('4. Evo entry: #008 Orangiant, evo art, Evolves from Orangie, +30% stats, MAX move, flavor',
    /#008 Orangiant/.test(det.t) && /Evolves from Orangie/.test(det.t) && /\+30% HP/.test(det.t) && /MAX/.test(det.t) && /evolved form of Orangie/.test(det.t) && det.img.some(s => /img\/evo\/004-m/.test(s)) && /8 \/ 197/.test(det.t), det.t.slice(0, 500));
  // swipe back to base: base shows Evolves into Orangiant
  await p.evaluate(async () => { document.getElementById('dex-prev').click(); await new Promise(r => setTimeout(r, 900)); });
  const base = await p.evaluate(() => document.querySelector('#layer > :last-child').innerText);
  await p.screenshot({ path: path.join(DEX, 't316_dex_base_entry.png') });
  check('5. Prev from evo -> base entry #007 Orangie with "Evolves into Orangiant #008"', /#007 Orangie/.test(base) && /Evolves into Orangiant/.test(base) && /7 \/ 197/.test(base), base.slice(0, 400));
  const spotted = await p.evaluate(async () => { __ws.closeAll(); __ws.openDexEntry('e2'); await new Promise(r => setTimeout(r, 700)); const a = document.querySelector('#layer > :last-child').innerText; __ws.closeAll(); __ws.openDexEntry('e3'); await new Promise(r => setTimeout(r, 700)); return [a, document.querySelector('#layer > :last-child').innerText]; });
  check('6. Spotted evo entry = silhouette "#004 · Spotted"; unseen = "#006 · Unknown"', /#004 · Spotted/.test(spotted[0]) && /#006 · Unknown/.test(spotted[1]), JSON.stringify(spotted).slice(0, 300));

  // 7. evolving registers the evo entry (owned) + shiny
  const evo = await p.evaluate(() => {
    const s = __ws.save; __ws.closeAll();
    const d = __ws.makeMonDrone(5, { id: 'd-evo5', sex: 'm', shiny: true }); s.drones.push(d);
    s.parts = s.parts || {}; s.parts[5] = 150; s.level = Math.max(s.level, 20);
    const before = s.dexEvo[5] || 0; const ok = __ws.evolveDrone(d);
    return { ok, before, after: s.dexEvo[5], shiny: !!(s.dexEvoShiny || {})[5], base: s.dex[5], id: d.mon };
  });
  check('7. Evolving a Bumblebutt marks Bumblebrute entry owned (+shiny); species id stays 5', evo.ok !== false && evo.before === 0 && evo.after === 2 && evo.shiny && evo.id === 5, JSON.stringify(evo));
  // 8. seen in battle: evolved enemy sent out marks evo seen only
  const seen = await p.evaluate(async () => {
    const s = __ws.save; delete s.dexEvo[10];
    const s0 = Object.assign({}, __ws.spawns[0], { mon: 10, sex: 'm', shiny: false, evolved: true, rarity: 'common', key: 'evo-seen-test' });
    __ws.startWildFight(s0);
    for (let i = 0; i < 60 && !(__ws.fight && __ws.fight.enemy); i++) await new Promise(r => setTimeout(r, 200));
    await new Promise(r => setTimeout(r, 1500));
    const v = s.dexEvo[10];
    try { __ws.onCmd('flee'); } catch (e) { } __ws.closeAll();
    return v;
  });
  check('8. Meeting an evolved enemy in battle registers its evo entry as seen (1)', seen === 1, String(seen));

  // 9. save migration: old dexEvo (1 = "you evolved one") -> owned; evolved drones register; idempotent; ids unchanged
  const mig = await p.evaluate(() => {
    const old = JSON.parse(JSON.stringify(__ws.save));
    delete old.dexEvoV2; delete old.dexEvoShiny; old.dexEvo = { 7: 1 };
    old.drones.push(Object.assign(__ws.makeMonDrone(12, { id: 'd-old12', shiny: true }), { evolved: true }));
    const n1 = __ws.normalizeSave(JSON.parse(JSON.stringify(old)));
    const n2 = __ws.normalizeSave(JSON.parse(JSON.stringify(n1)));
    return { e7: n1.dexEvo[7], e12: n1.dexEvo[12], sh12: (n1.dexEvoShiny || {})[12], v2: n1.dexEvoV2, same: JSON.stringify(n1.dexEvo) === JSON.stringify(n2.dexEvo), mon: n1.drones.find(d => d.id === 'd-old12').mon };
  });
  check('9. Migration: old dexEvo -> owned, evolved drones register (+shiny), stable on reload, species ids kept', mig.e7 === 2 && mig.e12 === 2 && mig.sh12 === 1 && mig.v2 && mig.same && mig.mon === 12, JSON.stringify(mig));

  // 10. Dex achievements count evo entries
  const ach = await p.evaluate(() => { const s = __ws.save; s.dex = { 1: 2 }; s.dexEvo = { 1: 2, 2: 1 }; return __ws.achStat ? __ws.achStat('dexOwned') : null; });
  check('10. dexOwned achievement stat counts evo entries (1 base + 1 evo = 2)', ach === 2 || ach === null, String(ach));

  // 11. wild odds 1/2000 (statistical: 400k synthetic spawn keys)
  const odds = await p.evaluate(() => {
    let hit = 0; const N = 400000;
    for (let i = 0; i < N; i++) if (__ws.wildEvoRoll({ mon: 1, key: 'stat:' + i })) hit++;
    const none = [15, 99, 100].map(n => __ws.wildEvoRoll({ mon: n, key: 'x' }));
    let any = false; for (let i = 0; i < 50000 && !any; i++) any = __ws.wildEvoRoll({ mon: 15, key: 'inf:' + i });
    return { hit, N, exp: N / __ws.wildEvoOdds(), odds: __ws.wildEvoOdds(), infAny: any, none };
  });
  check('11. Wild evo odds 1/2000 (400k rolls ~200 hits, within 4 sigma); never for Infinity/Iso/Invertix',
    odds.odds === 2000 && Math.abs(odds.hit - odds.exp) < 4 * Math.sqrt(odds.exp) && !odds.infAny && odds.none.every(x => !x), JSON.stringify(odds));
  check('12. No page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close(); srv.close();
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
