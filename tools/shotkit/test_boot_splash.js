// Boot loading screen: during the Xmas event the Xmas art must be on screen from first
// paint, even while later scripts are still loading. ?xmas=0 keeps the original art.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../game-web');
const DEX = path.resolve(__dirname, '../../dex');
fs.mkdirSync(DEX, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json' };

let delayJsMs = 0;
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  const send = () => {
    s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(s);
  };
  // Stall game/lib scripts so we can photograph the HTML+CSS loading screen before data.js runs.
  if (delayJsMs > 0 && path.extname(f) === '.js') setTimeout(send, delayJsMs);
  else send();
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + String(info).slice(0, 900) : ''}`); };

const splashInfo = () => {
  const el = document.getElementById('boot-splash');
  const bg = el ? getComputedStyle(el).backgroundImage : '';
  const art = /splash_xmas\.webp/.test(bg) ? 'xmas' : /splash\.webp/.test(bg) ? 'original' : (bg || 'none');
  return {
    cls: document.documentElement.classList.contains('ws-xmas'),
    boot: !!el,
    hidden: !!(el && el.classList.contains('hidden')),
    bg, art,
    dataReady: !!(window.WS_DATA && window.wsXmasEventOn),
    gameReady: !!(window.__ws && typeof __ws.xmasOn === 'function')
  };
};

async function waitSplash(page) {
  await page.waitForFunction(() => {
    const el = document.getElementById('boot-splash');
    if (!el) return false;
    const bg = getComputedStyle(el).backgroundImage || '';
    return /splash(?:_xmas)?\.webp/.test(bg);
  }, { timeout: 10000 });
  // let the webp decode so the screenshot is the real art, not the dark fill
  await page.evaluate(() => {
    const bg = getComputedStyle(document.getElementById('boot-splash')).backgroundImage;
    const m = /url\(["']?([^"')]+)["']?\)/.exec(bg);
    if (!m) return;
    return new Promise((res) => { const i = new Image(); i.onload = i.onerror = res; i.src = m[1]; });
  });
}

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&shot=1`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const p = await b.newPage();
  await p.setViewport({ width: 412, height: 915 });
  p.on('pageerror', e => errs.push(e.stack || e.message));

  const shot = async (name) => {
    const out = path.join(DEX, name);
    await p.screenshot({ path: out });
    return out;
  };

  // --- Early paint with JS delayed (reproduces the old ~1s flash window) ---
  delayJsMs = 1800;
  const navXmas = p.goto(BASE, { waitUntil: 'load', timeout: 60000 }).catch(() => {});
  await waitSplash(p);
  let early = await p.evaluate(splashInfo);
  await shot('boot_splash_xmas_early.png');
  check('early paint (scripts still loading): ws-xmas is already on <html>', early.cls && early.boot && !early.hidden && !early.dataReady, JSON.stringify(early));
  check('early paint: loading screen uses splash_xmas.webp, not splash.webp', early.art === 'xmas', JSON.stringify(early));

  await shot('boot_splash_xmas_seq1.png');
  await w(500);
  const mid = await p.evaluate(splashInfo);
  await shot('boot_splash_xmas_seq2.png');
  check('mid-wait (still before data.js): still Xmas art, no original flash',
    mid.cls && mid.art === 'xmas' && !mid.dataReady, JSON.stringify(mid));

  delayJsMs = 0; // let anything not yet requested through
  await p.waitForFunction(() => window.__ws, { timeout: 30000 });
  await navXmas;
  await w(800);
  const ready = await p.evaluate(splashInfo);
  await shot('boot_splash_xmas_ready.png');
  await shot('boot_splash_xmas_seq3.png');
  check('after game load: still Xmas loading art until the game hides it',
    ready.cls && ready.art === 'xmas', JSON.stringify(ready));
  const cache = await p.evaluate(() => localStorage.getItem('ws-xmas-boot'));
  let cacheOk = false;
  try { const rec = JSON.parse(cache); cacheOk = rec && rec.on === 1 && /^\d{4}-\d{2}-\d{2}$/.test(rec.day); } catch (e) {}
  check('game writes same-day ws-xmas-boot cache so the next launch stays Xmas', cacheOk, cache);

  // Contact sheet of the three sequence frames
  try {
    execFileSync('ffmpeg', ['-y',
      '-i', path.join(DEX, 'boot_splash_xmas_seq1.png'),
      '-i', path.join(DEX, 'boot_splash_xmas_seq2.png'),
      '-i', path.join(DEX, 'boot_splash_xmas_seq3.png'),
      '-filter_complex', 'hstack=inputs=3',
      path.join(DEX, 'boot_splash_xmas_sequence.png')
    ], { stdio: 'pipe' });
    check('wrote dex/boot_splash_xmas_sequence.png contact sheet', fs.existsSync(path.join(DEX, 'boot_splash_xmas_sequence.png')));
  } catch (e) {
    check('wrote dex/boot_splash_xmas_sequence.png contact sheet', false, e.message);
  }

  // --- ?xmas=0 must keep the original art from first paint (post-event / override) ---
  delayJsMs = 1800;
  const ctx2 = await b.createBrowserContext();
  const p2 = await ctx2.newPage();
  await p2.setViewport({ width: 412, height: 915 });
  const nav0 = p2.goto(BASE + '&xmas=0', { waitUntil: 'load', timeout: 60000 }).catch(() => {});
  await waitSplash(p2);
  const early0 = await p2.evaluate(splashInfo);
  await p2.screenshot({ path: path.join(DEX, 'boot_splash_original_early.png') });
  check('?xmas=0 early paint: original splash, no ws-xmas',
    !early0.cls && early0.art === 'original' && !early0.dataReady, JSON.stringify(early0));
  delayJsMs = 0;
  await p2.waitForFunction(() => window.__ws, { timeout: 30000 });
  await nav0;
  await w(600);
  const ready0 = await p2.evaluate(splashInfo);
  await p2.screenshot({ path: path.join(DEX, 'boot_splash_original_ready.png') });
  check('?xmas=0 after load: still original art (event off)',
    !ready0.cls && ready0.art === 'original', JSON.stringify(ready0));
  await ctx2.close();

  // --- Fresh context, no delay: default December load is Xmas immediately ---
  delayJsMs = 0;
  const ctx3 = await b.createBrowserContext();
  const p3 = await ctx3.newPage();
  await p3.setViewport({ width: 412, height: 915 });
  const nav3 = p3.goto(BASE, { waitUntil: 'load', timeout: 60000 }).catch(() => {});
  await p3.waitForFunction(() => document.getElementById('boot-splash'), { timeout: 10000 });
  const first = await p3.evaluate(splashInfo);
  check('default December first paint: ws-xmas on before/at first boot-splash', first.cls && first.boot, JSON.stringify(first));
  await nav3;
  await ctx3.close();

  const nErr = errs.filter(e => !/net::ERR/.test(e));
  check('no page errors', nErr.length === 0, nErr[0] || '');

  await b.close();
  srv.close();
  const fail = results.filter(r => !r[1]).length;
  console.log(`${results.filter(r => r[1]).length} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
