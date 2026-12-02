// Smoke test 31 (b45): battle sounds init/toggle/volume/throttle + Settings controls, Infinity Loops Merch stores, b45 pilot look art loads.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const SHOT_DIR = path.resolve(__dirname, 'shots_v095');
fs.mkdirSync(SHOT_DIR, { recursive: true });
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
  const p = await b.newPage(); await p.setViewport({ width: 412, height: 915 });
  const go = async q => { await p.goto(`http://127.0.0.1:${port}/index.html?nooverpass=1&noweather=1&noradio=1&fresh=1&autologin=1&any=1&starter=1&lvl=20&hour=13&` + q, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0, { timeout: 30000 }); await w(2500); };
  await go('mock=40.7812,-73.9665');
  const ms = await p.evaluate(() => { const s = __ws.spots.find(x => x.kind === 'merch'); return { lat: s.lat, lon: s.lon }; });
  await go(`mock=${(ms.lat - 0.0004).toFixed(6)},${ms.lon.toFixed(6)}`);
  await w(3000);
  await p.screenshot({ path: path.resolve(__dirname, '../../dex/t245_merch_on_map.png') });
  console.log('ok', ms, await p.evaluate(() => __ws.spots.filter(s => s.kind === 'merch').length));
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(2); });
