const puppeteer = require('puppeteer-core');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../game-web');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const fp = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!fs.existsSync(fp)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => { results.push([name, !!ok, detail]); console.log(ok ? 'PASS' : 'FAIL', '-', name, detail ? '· ' + detail : ''); };

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.78,-73.97&mockcloud=ok&nooverpass=1&noweather=1&noradio=1&time=day&weather=wind`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport({ width: 412, height: 915 });
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + '&fresh=1&autologin=1&any=1&starter=1');
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 20000 });
  await w(1500);

  // Set cooldowns on one gym, one propstop, and one battle ground so both active and cooled states + pill are tested
  await p.evaluate(() => {
    const g = __ws.spots.find(s => s.kind === 'gym');
    const ps = __ws.spots.find(s => s.kind === 'propstop');
    const bg = __ws.spots.find(s => s.kind === 'battle');
    if (g) __ws.save.gymCooldowns[g.id] = Date.now() + 7200000;
    if (ps) __ws.save.spinCooldowns[ps.id] = Date.now() + 300000;
    if (bg) __ws.save.parkCooldowns[bg.id] = Date.now() + 600000;
    __ws.renderSpots();
    __ws.renderSpawns();
    __ws.map.setMinPitch(0);
    __ws.map.setMaxPitch(65);
  });
  await w(200);

  const poses = [
    { bearing: 0, pitch: 62 },
    { bearing: 75, pitch: 62 },
    { bearing: 185, pitch: 62 },
    { bearing: 290, pitch: 45 },
    { bearing: 130, pitch: 0 }
  ];

  for (const pose of poses) {
    const res = await p.evaluate(async ({ bearing, pitch }) => {
      const m = __ws.map;
      m.jumpTo({ bearing, pitch });
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const mapRect = m.getContainer().getBoundingClientRect();
      const items = [];
      for (const [id, mk] of __ws.markers.entries()) {
        const el = mk.getElement();
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        const ll = mk.getLngLat();
        const pt = m.project(ll);
        const ax = r.left + r.width / 2 - mapRect.left;
        const ay = r.bottom - mapRect.top;
        const dx = Math.abs(ax - pt.x);
        const dy = Math.abs(ay - pt.y);
        const kind = id.startsWith('w:') ? 'wild'
          : el.classList.contains('kind-gym') ? 'gym'
          : el.classList.contains('kind-propstop') ? 'propstop'
          : el.classList.contains('kind-battle') ? 'battle'
          : el.classList.contains('kind-shop') ? 'shop'
          : 'other';
        items.push({
          id, kind,
          cooldown: el.classList.contains('cooldown'),
          pos: cs.position,
          dx: +dx.toFixed(2),
          dy: +dy.toFixed(2),
          hasPill: !!el.querySelector('.gym-cd-pill:not(.hidden)')
        });
      }
      const bad = items.filter(x => x.pos !== 'absolute' || x.dx > 2 || x.dy > 2);
      const kinds = Array.from(new Set(items.map(x => x.kind)));
      return {
        bearing, pitch,
        total: items.length,
        kinds,
        bad,
        hasGymPill: items.some(x => x.kind === 'gym' && x.hasPill),
        hasCooledStop: items.some(x => x.kind === 'propstop' && x.cooldown),
        hasCooledBattle: items.some(x => x.kind === 'battle' && x.cooldown)
      };
    }, pose);
    check(`Markers stay pinned to map.project(lngLat) at bearing=${pose.bearing} pitch=${pose.pitch}`,
      res.total >= 8 &&
      ['gym', 'propstop', 'battle', 'shop', 'wild'].every(k => res.kinds.includes(k)) &&
      res.bad.length === 0 && res.hasGymPill && res.hasCooledStop && res.hasCooledBattle,
      JSON.stringify({ total: res.total, kinds: res.kinds, bad: res.bad.slice(0, 3), pill: res.hasGymPill, cooledStop: res.hasCooledStop, cooledBattle: res.hasCooledBattle }));
  }

  await p.close(); await ctx.close();
  check('no page errors', errs.length === 0, errs.slice(0, 5).join(' | '));
  const failed = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  await b.close(); srv.close();
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
