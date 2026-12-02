// Who calls requestAnimationFrame? Groups callers by stack location for 5s on the idle map.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(ROOT, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
const w = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625 });
  await p.evaluateOnNewDocument(() => {
    window.__rc = {}; window.__on = false;
    const r0 = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = cb => { if (window.__on) { const s = (new Error().stack || '').split('\n').slice(2, 4).map(x => x.trim().replace(/https?:\/\/[^/]+\//, '')).join(' < '); window.__rc[s] = (window.__rc[s] || 0) + 1; } return r0(cb); };
  });
  await p.goto(`http://127.0.0.1:${srv.address().port}/?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22` + (process.env.EXTRA || ''), { waitUntil: 'domcontentloaded' });
  await w(9000); await p.mouse.click(380, 120); await w(1500);
  await p.evaluate(() => { window.__on = true; }); await w(5000);
  const r = await p.evaluate(() => { window.__on = false; return Object.entries(window.__rc).sort((a, b) => b[1] - a[1]).slice(0, 15); });
  for (const [k, v] of r) console.log((v / 5).toFixed(1) + '/s  ' + k);
  const extra = await p.evaluate(() => ({ infinite: document.getAnimations().map(a => (a.animationName || a.id || '?') + ' on ' + (a.effect.target && (a.effect.target.className || a.effect.target.tagName))).slice(0, 20) }));
  console.log(JSON.stringify(extra));
  await b.close(); srv.close();
})();
