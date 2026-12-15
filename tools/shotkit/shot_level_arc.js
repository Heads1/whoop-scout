
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const OUT = process.env.OUT || '/workspace/level-arc';
const TAG = process.env.TAG || 'after';
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const sizes = [[412, 915], [360, 640], [768, 1024]];
  for (const [W, H] of sizes) {
    const p = await b.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.setViewport({ width: W, height: H, deviceScaleFactor: 2 });
    await p.goto('http://127.0.0.1:' + port + '/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots && __ws.spots.length > 0, { timeout: 40000 });
    await w(1500);
    await p.evaluate(() => {
      const s = __ws.save;
      const mk = (id, mon, nm, o) => Object.assign({ id, mon, name: nm, species: nm, sex: 'f', shiny: false, evolved: false, rarity: 'uncommon', ivs: [8, 9, 7], base: { hp: 100, dmg: 20, def: 14 }, hp: 100, origin: 'Test', caughtAt: Date.now() - 1000, caughtPlace: 'Hangar' }, o || {});
      s.drones.push(mk('v-leg', 0, 'Legacy Test', { mon: 0, colors: { frame: '#222', prop: '#38BDF8', accent: '#F59E0B', canopy: '#EF4444' } }), mk('v-crash', 10, 'Crashed Test', { hp: 0 }), mk('v-norm', 5, 'Normal Test'), mk('v-shiny', 6, 'Shiny Test', { shiny: true }), mk('v-myth', 7, 'Mythic Test', { rarity: 'mythic' }), mk('v-evo', 8, 'Evolved Test', { evolved: true, rarity: 'epic' }), mk('v-gold', 9, 'Golden Test', { shiny: true, golden: true }));
    });
    const tests = [['legacy','v-leg'],['crashed','v-crash'],['norm', 'v-norm'], ['shiny', 'v-shiny'], ['mythic', 'v-myth'], ['evolved', 'v-evo'], ['golden', 'v-gold']];
    for (const [nm, id] of tests) {
      await p.evaluate(async id => { __ws.closeAll(); __ws.openDroneDetail(__ws.save.drones.find(d => d.id === id)); await new Promise(r => setTimeout(r, 900)); }, id);
      const m = await p.evaluate(() => {
        const q = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: +r.left.toFixed(1), t: +r.top.toFixed(1), r: +r.right.toFixed(1), b: +r.bottom.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; };
        return { hero: q('#dd-hero-box'), img: q('#dd-hero-box .mon-img'), arc: q('.dd-arc'), name: q('.dd-namebox'), tl: q('.dd-tl'), art: q('#dd-hero-box .gold-wrap, #dd-hero-box .mon-img') };
      });
      console.log(W + 'x' + H, nm, JSON.stringify(m));
      await p.screenshot({ path: path.join(OUT, TAG + '_' + nm + '_' + W + 'x' + H + '.png') });
    }
    if (errs.length) console.log('PAGEERRORS', errs.slice(0, 3));
    await p.close();
  }
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
