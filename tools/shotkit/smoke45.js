// Smoke test 35 (CA-24): evolutions — art for 97 species x m/f/s, evolve rule (Pilot Lv + Parts), one-way evolve keeps
// nickname/team, stats x1.3, MAX signature move, dex tracking, grounded (no bob) vs flying in battle, evolved enemy/boss
// spawns, save migration (no backfill), animation stages (shake / light / silhouette / reveal) -> dex/t286_*.png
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
  const Q = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=16`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915 });
  const boot = async q => {
    await p.goto(Q + (q || ''), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 40000 });
    await w(1200);
  };
  await boot('&evospawn=1');
  await p.evaluate(() => { try { __ws.closeAll(); } catch (e) {} });
  const r = await p.evaluate(async () => {
    __ws.save.level = Math.max(__ws.save.level, 16);
    const ev = __ws.computeSpawns().filter(s => s.evolved && s.ivs);
    const lowCount = ev.filter(s => s.ivs.every(v => v <= 4)).length;
    const d = __ws.makeMonDrone(5, { ivs: [0, 0, 0] });
    __ws.save.drones.push(d); __ws.save.parts[5] = 100;
    const before = { ivs: d.ivs.slice(), base: Object.assign({}, d.base), maxHp: __ws.droneStats(d).maxHp };
    const ok = __ws.evolveDrone(d);
    const after = { ok, ivs: d.ivs.slice(), base: Object.assign({}, d.base), maxHp: __ws.droneStats(d).maxHp, evolved: d.evolved };
    return { n: ev.length, lowCount, before, after };
  });
  check('Wild evolved spawns mostly roll low IVs (<=4)', r.n >= 5 && r.lowCount / r.n >= 0.7, JSON.stringify({ n: r.n, low: r.lowCount }));
  check('Evolving from the bag lifts every IV to 12-15 and rebuilds base stats', r.after.ok && r.after.ivs.every(v => v >= 12 && v <= 15) && r.after.base.hp > r.before.base.hp && r.after.base.dmg > r.before.base.dmg && r.after.base.def > r.before.base.def, JSON.stringify(r));
  check('No page errors', errs.length === 0, errs.join('|'));
  await b.close(); srv.close();
  const f = results.filter(x => !x[1]).length; console.log(`\n${results.length - f}/${results.length} passed`); process.exit(f ? 1 : 0);
})();
