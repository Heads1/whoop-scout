// t488 visual identity: same scenes from a given web root; several frames each so the idle-frame hero can be matched.
// usage: ROOT=<game-web dir> TAG=before|after node perf_visual.js
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '../../game-web'));
const TAG = process.env.TAG || 'after';
const OUT = path.resolve(__dirname, '../../dex/t488');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(ROOT, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
const w = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
  // Same for both roots: collapse CSS animations/transitions to their end state so frames are comparable.
  await p.evaluateOnNewDocument(() => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '*,*::before,*::after{animation-duration:0.001s!important;animation-delay:0s!important;animation-iteration-count:1!important;transition:none!important}'; document.head.appendChild(st); }); });
  await p.goto(`http://127.0.0.1:${srv.address().port}/?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22`, { waitUntil: 'domcontentloaded' });
  await w(10000); await p.mouse.click(380, 120); await w(3000);
  await p.evaluate(() => { const s = __ws.save, n0 = s.drones.length; for (let i = 0; s.drones.length < 40; i++) { const d = JSON.parse(JSON.stringify(s.drones[i % n0])); d.id = 'vis' + i; d.name = 'Vis ' + i; d.mon = 1 + (i * 7) % 150; s.drones.push(d); } s.items = Object.assign({}, s.items, { glue: 3, iron: 1 }); });
  const shots = async (name, n = 6) => { for (let i = 0; i < n; i++) { await p.screenshot({ path: path.join(OUT, `${TAG}_${name}_${i}.png`) }); await w(120); } };
  await shots('map');
  await p.evaluate(() => __ws.openDroneBag()); await w(2500); await shots('dronebag', 2);
  await p.evaluate(() => { const sp = document.querySelector('.layer-item .screen-pad'); if (sp) sp.scrollTop = 1400; }); await w(2500); await shots('dronebag_scrolled', 2);
  await p.evaluate(() => __ws.closeAll()); await w(1500); await shots('map_after_close');
  await p.evaluate(() => __ws.openItemBag()); await w(2500); await shots('itembag', 2);
  await w(2200); await shots('itembag_later', 2);
  await p.evaluate(() => __ws.closeAll()); await w(800);
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
