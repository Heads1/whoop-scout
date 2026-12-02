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
  await boot();
  const r = await p.evaluate(async () => {
    const mk = (mon, key) => Object.assign({}, __ws.spawns[0], { mon, sex: 'm', shiny: false, evolved: false, rarity: mon === 100 ? 'mythic' : 'common', key, pilot: undefined, seed: 12345 });
    const a = __ws.choosePilot(mk(100, 'inv-a')), b = __ws.choosePilot(Object.assign(mk(100, 'inv-b'), { seed: 999 }));
    const other = __ws.choosePilot(mk(5, 'other'));
    __ws.closeAll();
    __ws.startWildFight(mk(100, 'inv-c'));
    for (let i = 0; i < 60 && !(__ws.fightRef && __ws.fightRef.enemy && document.querySelector('#f2-enemy')); i++) await new Promise(r => setTimeout(r, 200));
    return { a, b, other, fightPilot: __ws.fightRef && __ws.fightRef.pilot, enemy: __ws.fightRef && __ws.fightRef.enemy.name };
  });
  await w(2200);
  await p.screenshot({ path: path.join(DEX, 't335_invertix_pilot.png') });
  check('Invertix always spawns with Metal craft Fpv; other drones keep random pilots', r.a === 'Metal craft Fpv' && r.b === 'Metal craft Fpv' && r.fightPilot === 'Metal craft Fpv' && r.other !== 'Metal craft Fpv' && /Invertix/.test(r.enemy), JSON.stringify(r));
  check('No page errors', errs.length === 0, errs.join('|'));
  await b.close(); srv.close();
  const f = results.filter(x => !x[1]).length; console.log(`\n${results.length - f}/${results.length} passed`); process.exit(f ? 1 : 0);
})();
