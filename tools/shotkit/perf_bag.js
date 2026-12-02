// Drone bag stress: 150 drones, open bag, measure open time, DOM nodes, images, heap; save size and persist() cost.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(ROOT, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
const w = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] });
  const p = await b.newPage(); await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625 });
  await p.goto(`http://127.0.0.1:${srv.address().port}/?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22`, { waitUntil: 'domcontentloaded' });
  await w(9000); await p.mouse.click(380, 120); await w(1500);
  const r = await p.evaluate(async () => {
    const s = __ws.save, base = s.drones.length;
    const n0 = s.drones.length;
    for (let i = 0; s.drones.length < 150; i++) { const d = JSON.parse(JSON.stringify(s.drones[i % n0])); d.id = 'perf' + i; d.mon = 1 + (i * 7) % 150; s.drones.push(d); }
    const json = JSON.stringify(s);
    let t = performance.now(); for (let i = 0; i < 20; i++) JSON.stringify(s); const strMs = (performance.now() - t) / 20;
    t = performance.now(); for (let i = 0; i < 20; i++) localStorage.setItem('perf.tmp', json); const lsMs = (performance.now() - t) / 20; localStorage.removeItem('perf.tmp');
    const h0 = performance.memory.usedJSHeapSize;
    t = performance.now(); __ws.openDroneBag(); const openMs = performance.now() - t;
    await new Promise(r => setTimeout(r, 2500));
    const imgs = [...document.querySelectorAll('img')].filter(i => i.complete && i.naturalWidth);
    const decodedMB = imgs.reduce((n, i) => n + i.naturalWidth * i.naturalHeight * 4, 0) / 1048576;
    const shown = imgs.slice(0, 3).map(i => [i.naturalWidth, Math.round(i.getBoundingClientRect().width)]);
    return { baseDrones: base, drones: s.drones.length, saveKB: +(json.length / 1024).toFixed(1), stringifyMs: +strMs.toFixed(2), lsWriteMs: +lsMs.toFixed(2), bagOpenMs: Math.round(openMs), dom: document.getElementsByTagName('*').length, imgs: imgs.length, decodedMB: +decodedMB.toFixed(1), natVsShown: shown, heapDeltaMB: +((performance.memory.usedJSHeapSize - h0) / 1048576).toFixed(1), heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) };
  });
  console.log(JSON.stringify(r));
  await b.close(); srv.close();
})();
