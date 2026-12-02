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
  const Q = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&nostarterfix=1`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915 });
  const boot = async q => {
    await p.goto(Q + (q || ''), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 40000 });
    await w(1200);
  };
  await boot('&welcome=1');
  const r = await p.evaluate(async () => {
    await new Promise(r => setTimeout(r, 800));
    const claim = document.getElementById('wl-claim'); if (claim) claim.click();
    await new Promise(r => setTimeout(r, 500));
    const cont = document.getElementById('wl-continue'); if (cont) cont.click();
    await new Promise(r => setTimeout(r, 500));
    __ws.closeAll && __ws.closeAll();
    const hadLegacyBefore = __ws.save.drones.some(d => d.id === 'd-starter' && !d.mon);
    const st = __ws.pickStarter ? __ws.pickStarter(1) : null;
    const legacyAfter = __ws.save.drones.filter(d => d.id === 'd-starter' && !d.mon).length;
    return { hadLegacyBefore, owned: __ws.save.droneBag.owned, legacyAfter, names: __ws.save.drones.map(d => d.name), team: __ws.save.battleTeam, active: __ws.save.activeDroneId, starter: st && st.name };
  });
  check('New pilot with Beginner Bag: picking a starter removes the Loop-75 placeholder', r.owned && r.legacyAfter === 0 && r.names.length === 1 && !r.team.includes('d-starter') && r.active === 'd-starter-001', JSON.stringify(r));
  const m = await p.evaluate(() => {
    const raw = JSON.parse(JSON.stringify(__ws.save));
    const leg = { id: 'd-starter', name: 'Loop-75 Custom', species: 'Loop-75 Custom', rarity: 'uncommon', base: { hp: 100, dmg: 22, def: 14 }, hp: 100, origin: 'Starter', ivs: [10, 10, 10] };
    raw.drones.unshift(leg); raw.battleTeam = ['d-starter', raw.drones[1].id]; raw.activeDroneId = 'd-starter';
    const out = __ws.normalizeSave(raw);
    return { names: out.drones.map(d => d.name), team: out.battleTeam, active: out.activeDroneId };
  });
  check('Existing saves with both drones lose the Loop-75 placeholder', m.names.length === 1 && !m.names.includes('Loop-75 Custom') && !m.team.includes('d-starter') && m.active && m.active !== 'd-starter', JSON.stringify(m));
  check('No page errors', errs.length === 0, errs.join('|'));
  await b.close(); srv.close();
  const f = results.filter(x => !x[1]).length; console.log(`\n${results.length - f}/${results.length} passed`); process.exit(f ? 1 : 0);
})();
