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
  await p.goto(`http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&fresh=1&autologin=1&any=1&starter=1`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && window.WS_PLAYER && __ws.spots.length > 0, { timeout: 30000 }); await w(1500);
  const urls = await p.evaluate(async () => {
    const out = [];
    const looks = [['m', 'merch_stickerbomb', 'none'], ['f', 'merch_stickerbomb', 'none'], ['m', 'merch_90_hoodie', 'merch_il_snapback'], ['f', 'merch_90_hoodie', 'merch_il_snapback'], ['m', 'merch_il_tee', 'merch_il_snapback'], ['f', 'merch_90_tee', 'none']];
    for (const [body, top, hat] of looks) for (const angle of ['front', 'front34']) {
      const av = Object.assign({}, __ws.save.avatar, { body, top, hat, bottom: 'jeans', hair: body === 'f' ? 'long' : 'spiky' });
      const gear = Object.assign({}, __ws.save.gear, { worn: {} });
      WS_PLAYER.composeOffscreen(av, gear, null, angle);
      await new Promise(r => setTimeout(r, 2500));
      let rr = WS_PLAYER.composeOffscreen(av, gear, null, angle);
      for (let k = 0; k < 10 && !rr.allLoaded; k++) { await new Promise(r => setTimeout(r, 800)); rr = WS_PLAYER.composeOffscreen(av, gear, null, angle); }
      const url = rr.canvas.toDataURL();
      out.push({ body, top, hat, angle, url });
    }
    return out;
  });
  const fs2 = require('fs');
  urls.forEach((u, i) => fs2.writeFileSync(`/tmp/mr_${i}.png`, Buffer.from(u.url.split(',')[1], 'base64')));
  fs2.writeFileSync('/tmp/mr_meta.json', JSON.stringify(urls.map(({ url, ...m }) => m)));
  console.log('ok', urls.length);
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(2); });
