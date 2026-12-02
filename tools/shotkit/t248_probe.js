// t248/t249 probe: frame-by-frame capture of opening the drone detail from the Drone Bag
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
const TAG = process.argv[2] || 'probe';
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&fresh=1&autologin=1&any=1&starter=1&lvl=20`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  await p.setViewport({ width: 412, height: 915 });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0, { timeout: 30000 });
  await w(1200);
  await p.evaluate(() => {
    __ws.save.droneBag.cap = 40;
    for (let i = 0; i < 34; i++) __ws.save.drones.push(__ws.makeMonDrone(1 + (i % 25), { id: 'd-probe-' + i }));
    __ws.openDroneBag();
    try { __ws.map.stop(); } catch (e) {}
    const mc = document.querySelector('#map'); if (mc) mc.style.visibility = 'hidden';
  });
  await w(3000);
  // install probes
  await p.evaluate(() => {
    window.__probe = { muts: 0, frames: [] };
    const bagLayer = document.querySelector('#layer > .layer-item:last-child');
    window.__bagLayer = bagLayer;
    new MutationObserver(ms => { window.__probe.muts += ms.length; }).observe(bagLayer, { childList: true, subtree: true, attributes: true });
    const t0 = performance.now();
    const tick = () => {
      const layers = [...document.querySelectorAll('#layer > .layer-item')];
      const top = layers[layers.length - 1];
      const gs = top && top.querySelector('.gscreen');
      const cs = gs ? getComputedStyle(gs) : null;
      const bagGs = bagLayer.querySelector('.gscreen'); const bcs = getComputedStyle(bagGs);
      const hero = document.querySelector('#dd-hero-box img');
      window.__probe.frames.push({ t: Math.round(performance.now() - t0), n: layers.length, topOp: cs ? +cs.opacity : null, topTf: cs ? cs.transform : null,
        bagVis: bcs.visibility + '/' + bcs.display + '/' + bcs.opacity, bagConnected: bagLayer.isConnected, heroLoaded: hero ? (hero.complete && hero.naturalWidth > 0) : null });
      if (performance.now() - t0 < 1500) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const cdp = await p.target().createCDPSession();
  const frames = [];
  cdp.on('Page.screencastFrame', async f => { frames.push({ t: f.metadata.timestamp, data: f.data }); try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch (e) {} });
  await cdp.send('Page.startScreencast', { format: 'png', maxWidth: 206, maxHeight: 458, everyNthFrame: 1 });
  await w(150);
  await p.evaluate(() => { const t = document.querySelector('[data-tile="d-probe-16"]'); t.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); t.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); t.click(); });
  await w(1300);
  await cdp.send('Page.stopScreencast');
  console.log('layers after', await p.evaluate(() => [document.querySelectorAll('#layer > .layer-item').length, document.visibilityState, document.hasFocus()]));
  const probe = await p.evaluate(() => window.__probe);
  console.log('bag mutations during open:', probe.muts);
  console.log(probe.frames.slice(0, 20).map(f => JSON.stringify(f)).join('\n'));
  // contact sheet of first 16 frames after click
  const outDir = `/tmp/t248_${TAG}`; fs.mkdirSync(outDir, { recursive: true });
  frames.forEach((f, i) => fs.writeFileSync(path.join(outDir, `f${String(i).padStart(2, '0')}.png`), Buffer.from(f.data, 'base64')));
  console.log('frames', frames.length, frames.map(f => (f.t - frames[0].t).toFixed(3)).join(' '));
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(2); });
