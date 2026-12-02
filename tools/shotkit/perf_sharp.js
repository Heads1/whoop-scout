// t488 #2 comparison only: same map view at native DPR 3 vs ?mapdpr=2 (cap stays OFF in source).
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(path.join(__dirname, '../../game-web'));
const OUT = path.resolve(__dirname, '../../dex');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(ROOT, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
const w = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [tag, extra] of [['native', '&mapdpr=3'], ['cap2', '']]) {
    const p = await b.newPage(); await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 3 });
    await p.evaluateOnNewDocument(() => { document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '*,*::before,*::after{animation-duration:0.001s!important;animation-delay:0s!important;animation-iteration-count:1!important;transition:none!important}'; document.head.appendChild(st); }); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22&time=day&weather=clear${extra}`, { waitUntil: 'domcontentloaded' });
    await w(11000); await p.mouse.click(380, 120); await w(4000);
    const info = await p.evaluate(() => { const c = document.querySelector('#map canvas'); return { canvasW: c.width, cssW: c.clientWidth, dpr: devicePixelRatio }; });
    console.log(tag, JSON.stringify(info));
    await p.screenshot({ path: path.join(OUT, `t488_sharp_${tag}.png`) });
    await p.close();
  }
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
