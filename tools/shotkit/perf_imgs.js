// Which images get fetched at boot + idle map, and their decoded size.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(ROOT, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
const w = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625 });
  const got = [];
  p.on('requestfinished', r => { const u = r.url(); if (/\/img\//.test(u)) got.push(u.replace(/^.*\/img\//, '')); });
  const t0 = Date.now();
  await p.goto(`http://127.0.0.1:${srv.address().port}/?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22`, { waitUntil: 'domcontentloaded' });
  await w(9000); await p.mouse.click(380, 120); await w(4000);
  const by = {}; let bytes = 0, px = 0;
  for (const g of got) { const d = g.split('/')[0]; by[d] = (by[d] || 0) + 1; const f = path.join(ROOT, 'img', g.split('?')[0]); if (fs.existsSync(f)) bytes += fs.statSync(f).size; }
  const decoded = await p.evaluate(() => performance.getEntriesByType('resource').filter(e => /\/img\//.test(e.name)).length);
  const mem = await p.evaluate(() => (performance.memory.usedJSHeapSize / 1048576).toFixed(1));
  const loadMs = await p.evaluate(() => Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd));
  console.log(JSON.stringify({ imgFiles: got.length, byFolder: by, fileKB: Math.round(bytes / 1024), resEntries: decoded, heapMB: mem, domContentLoadedMs: loadMs }));
  await b.close(); srv.close();
})();
