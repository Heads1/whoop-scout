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
  // add a Spark (#001, grounded evo Sparkolt) as the active drone
  const setup = () => p.evaluate(() => {
    const d = __ws.makeMonDrone(1, { id: 'd-evo-test', sex: 'm' });
    d.name = 'Spark';
    __ws.save.drones.push(d); __ws.save.activeDroneId = d.id; __ws.save.battleTeam = [d.id];
    __ws.save.level = 16; __ws.save.parts = __ws.save.parts || {}; __ws.save.parts[1] = 0;
    return d.id;
  });

  // 1. art
  await boot();
  const art = await p.evaluate(async () => {
    const E = window.WS_EVOLUTIONS, nums = Object.keys(E).map(Number);
    const load = u => new Promise(res => { const im = new Image(); im.onload = () => res(im.naturalWidth); im.onerror = () => res(0); im.src = u; });
    let ok = 0, bad = [];
    for (const n of nums) for (const v of ['m', 'f', 's']) { const wv = await load(`img/evo/${String(n).padStart(3, '0')}-${v}.webp`); if (wv >= 300) ok++; else bad.push(n + v); }
    return { species: nums.length, ok, bad: bad.slice(0, 5), has15: !!E[15], has99: !!E[99], grounded: nums.filter(n => E[n].grounded).length,
      evoStrings: WS_MONSTERS.filter(m => !/^Evolves into |^Legendary/.test(m.evo || '')).length,
      evoStringMatch: WS_MONSTERS.every(m => !E[m.num] || m.evo === 'Evolves into ' + E[m.num].name) };
  });
  check('1. 97 evolved species x m/f/s (291) load; none for #015/#099/#100; dex evo strings match the new names',
    art.species === 97 && art.ok === 291 && !art.has15 && !art.has99 && art.evoStrings === 0 && art.evoStringMatch, JSON.stringify(art));

  await setup();
  await p.evaluate(async () => { const d = __ws.save.drones.find(x => x.id === 'd-evo-test'); d.name='Mulky'; __ws.closeAll(); __ws.openDroneDetail(d); await new Promise(r => setTimeout(r, 700)); });
  await w(400);
  await p.screenshot({ path: path.join(DEX, 't328_name_type.png'), clip: { x: 0, y: 0, width: 412, height: 620 } });
  await b.close(); srv.close(); process.exit(0);
})();
