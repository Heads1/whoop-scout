// t488: Item Bag only rebuilds on change; Drone Bag tile art is lazy/async.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(path.join(__dirname, '../../game-web'));
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(ROOT, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
const w = ms => new Promise(r => setTimeout(r, ms));
const res = []; const check = (n, ok, d = '') => { res.push(ok); console.log((ok ? 'PASS' : 'FAIL') + '  ' + n + (d ? '  — ' + d : '')); };
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] });
  const p = await b.newPage(); await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625 });
  await p.goto(`http://127.0.0.1:${srv.address().port}/?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22`, { waitUntil: 'domcontentloaded' });
  await w(9000); await p.mouse.click(380, 120); await w(1500);
  const r = await p.evaluate(async () => {
    __ws.openItemBag(); await new Promise(r => setTimeout(r, 300));
    const g = document.getElementById('ib-grid'); const first = g.firstElementChild;
    await new Promise(r => setTimeout(r, 2300));
    const same = g.firstElementChild === first;
    __ws.save.items.glue = (__ws.save.items.glue || 0) + 2; await new Promise(r => setTimeout(r, 1200));
    const rebuilt = g.firstElementChild !== first;
    const glueQty = g.querySelector('[data-item="glue"] .qty-badge').textContent;
    __ws.closeAll();
    const s = __ws.save, n0 = s.drones.length; for (let i = 0; s.drones.length < 150; i++) { const d = JSON.parse(JSON.stringify(s.drones[i % n0])); d.id = 'pf' + i; d.mon = 1 + (i * 7) % 150; s.drones.push(d); }
    __ws.openDroneBag(); await new Promise(r => setTimeout(r, 2500));
    const tiles = [...document.querySelectorAll('.drone-tile .dt-art img')];
    const loaded = tiles.filter(i => i.complete && i.naturalWidth).length;
    const decodedMB = [...document.querySelectorAll('img')].filter(i => i.complete && i.naturalWidth).reduce((n, i) => n + i.naturalWidth * i.naturalHeight * 4, 0) / 1048576;
    return { same, rebuilt, glueQty, glue: s.items.glue, tiles: tiles.length, lazy: tiles.filter(i => i.loading === 'lazy' && i.decoding === 'async').length, loaded, decodedMB: +decodedMB.toFixed(1) };
  });
  check('item bag: grid NOT rebuilt by the 1 s timer when nothing changed', r.same);
  check('item bag: grid rebuilt when a count changes, shows new count', r.rebuilt && r.glueQty === '×' + r.glue, r.glueQty);
  check('drone bag: tile art is loading=lazy decoding=async', r.tiles > 100 && r.lazy === r.tiles, `${r.lazy}/${r.tiles}`);
  console.log('drone bag 150 drones: tile images loaded now', r.loaded, 'of', r.tiles, '; decoded image memory', r.decodedMB, 'MB');
  console.log(res.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
