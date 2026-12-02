// t440u: clothing-store merch designation rotates each local day (?storeday=N).
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const DEX = path.resolve(__dirname, '../../dex');
fs.mkdirSync(DEX, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  await p.setViewport({ width: 412, height: 915 });
  const boot = async (storeday, mock = '40.7812,-73.9665') => {
    const q = `mock=${mock}&nooverpass=1&noweather=1&noradio=1&time=day&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22&storeday=${storeday}`;
    await p.goto(`http://127.0.0.1:${port}/index.html?` + q, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0, { timeout: 30000 });
    await w(1800);
  };
  const go = (storeday) => boot(storeday);
  const snapshot = () => p.evaluate(() => {
    const shops = __ws.spots.filter(s => s.kind === 'shop' || s.kind === 'merch')
      .map(s => ({ id: s.id, kind: s.kind, lat: s.lat, lon: s.lon, label: s.label }))
      .sort((a, b) => a.id.localeCompare(b.id));
    const merch = shops.filter(s => s.kind === 'merch');
    return {
      day: __ws.storeDayId(),
      shops: shops.length,
      merch: merch.length,
      merchIds: merch.map(s => s.id),
      merchPos: merch.map(s => [s.id, +s.lat.toFixed(6), +s.lon.toFixed(6)]),
      shopPos: shops.map(s => [s.id, +s.lat.toFixed(6), +s.lon.toFixed(6)]),
    };
  });
  const shotMerch = async (name, storeday, snap) => {
    const ms = (snap.merchPos && snap.merchPos[0]) || null;
    if (ms) {
      const lat = (ms[1] - 0.00045).toFixed(6);
      const lon = Number(ms[2]).toFixed(6);
      await boot(storeday, `${lat},${lon}`);
      // Confirm the same store is still merch beside the player, then wait for pins.
      await p.waitForFunction((id) => __ws && __ws.spots.some(s => s.id === id && s.kind === 'merch'), { timeout: 30000 }, ms[0]);
      await w(2800);
    }
    const dest = path.join(DEX, name);
    await p.screenshot({ path: dest });
    return dest;
  };

  await go(1);
  const a1 = await snapshot();
  const shotA = await shotMerch('t440_store_dayA.png', 1, a1);
  check('1. storeday=1 reports itself and has at least one merch store', a1.day === '1' && a1.merch >= 1 && a1.shops >= 4, JSON.stringify({ day: a1.day, shops: a1.shops, merch: a1.merch, ids: a1.merchIds }));

  await go(1);
  const a2 = await snapshot();
  check('2. storeday=1 is stable within the day (same merch ids and pin positions)',
    JSON.stringify(a1.merchPos) === JSON.stringify(a2.merchPos) && JSON.stringify(a1.shopPos) === JSON.stringify(a2.shopPos),
    JSON.stringify({ first: a1.merchPos, second: a2.merchPos }));

  await go(2);
  const b1 = await snapshot();
  const shotB = await shotMerch('t440_store_dayB.png', 2, b1);
  check('3. storeday=2 has merch, and at least one Infinity Loops pin moved vs day 1',
    b1.day === '2' && b1.merch >= 1 && JSON.stringify(b1.merchPos) !== JSON.stringify(a1.merchPos),
    JSON.stringify({ day1: a1.merchPos, day2: b1.merchPos }));

  await go(2);
  const b2 = await snapshot();
  check('4. storeday=2 is stable within the day',
    JSON.stringify(b1.merchPos) === JSON.stringify(b2.merchPos),
    JSON.stringify({ first: b1.merchPos, second: b2.merchPos }));

  await go(3);
  const c1 = await snapshot();
  const shotC = await shotMerch('t440_store_dayC.png', 3, c1);
  const posKey = x => x.shopPos.map(p => p[0] + ':' + p[1] + ':' + p[2]).join('|');
  check('5. storeday=3 differs from day 1 and day 2, and clothing-store pin positions stay put',
    c1.day === '3' && c1.merch >= 1
      && JSON.stringify(c1.merchPos) !== JSON.stringify(a1.merchPos)
      && JSON.stringify(c1.merchPos) !== JSON.stringify(b1.merchPos)
      && posKey(c1) === posKey(a1) && posKey(c1) === posKey(b1),
    JSON.stringify({ day1: a1.merchPos, day2: b1.merchPos, day3: c1.merchPos, pinsSame: posKey(c1) === posKey(a1) }));

  const ratioOk = [a1, b1, c1].every(s => s.merch / s.shops > 0.08 && s.merch / s.shops < 0.5);
  check('6. Merch stays about 1 in 4 on all three days', ratioOk, JSON.stringify([a1, b1, c1].map(s => ({ day: s.day, shops: s.shops, merch: s.merch }))));

  console.log('shots', shotA, shotB, shotC);
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  await b.close(); srv.close();
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
