// Smoke test 32 (t248u/t249u): opening/closing a drone's detail from the Drone Bag is flash-free — the bag stays mounted, visible and un-re-rendered underneath, and the detail screen is fully opaque from its first frame. Also writes before/after frame strips (dex/t248_*).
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
const DEX = path.resolve(__dirname, '../../dex');
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&fresh=1&autologin=1&any=1&starter=1&lvl=20`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915 });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0, { timeout: 30000 });
  await w(1200);
  await p.evaluate(() => {
    __ws.save.droneBag.cap = 40;
    for (let i = 0; i < 34; i++) __ws.save.drones.push(__ws.makeMonDrone(1 + (i % 25), { id: 'd-sm32-' + i }));
    __ws.openDroneBag();
    const mc = document.querySelector('#map'); if (mc) mc.style.visibility = 'hidden';
  });
  await w(2500);
  // 1-3. open + close the detail 5 times by tapping tiles; watch the bag layer + the detail's first frames
  const res = await p.evaluate(async () => {
    const bagLayer = document.querySelector('#layer > .layer-item:last-child');
    const bagGrid = bagLayer.querySelector('#db-grid');
    let muts = 0, hidden = 0, transparentFirst = 0, opened = 0, closedOk = 0;
    const mo = new MutationObserver(ms => { muts += ms.length; });
    mo.observe(bagLayer, { childList: true, subtree: true, attributes: true, characterData: true });
    const bagIsVisible = () => { const g = bagLayer.querySelector('.gscreen'); const cs = getComputedStyle(g); return bagLayer.isConnected && cs.visibility === 'visible' && cs.display !== 'none' && +cs.opacity === 1; };
    for (let k = 0; k < 5; k++) {
      const tile = bagGrid.querySelector(`[data-tile="d-sm32-${3 + k * 5}"]`);
      tile.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); tile.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); tile.click();
      const top = document.querySelector('#layer > .layer-item:last-child');
      if (top !== bagLayer && top.querySelector('#dd-hero-box')) opened++;
      const gs = top.querySelector('.gscreen');
      if (+getComputedStyle(gs).opacity < 1 || (gs.getAnimations && gs.getAnimations().some(a => a.playState === 'running'))) transparentFirst++;
      if (!bagIsVisible()) hidden++;
      const t0 = performance.now();
      while (performance.now() - t0 < 1100) { await new Promise(r => requestAnimationFrame(r)); if (!bagIsVisible()) hidden++; if (+getComputedStyle(gs).opacity < 1) transparentFirst++; }
      top.querySelector('[data-close]').click();
      await new Promise(r => requestAnimationFrame(r));
      if (document.querySelector('#layer > .layer-item:last-child') === bagLayer && bagIsVisible()) closedOk++;
    }
    mo.disconnect();
    return { opened, closedOk, muts, hidden, transparentFirst };
  });
  check('1. Tapping a tile opens the detail and Back returns to the bag (5×)', res.opened === 5 && res.closedOk === 5, JSON.stringify(res));
  check('2. Bag stays mounted, visible and is not re-rendered while the detail opens/closes', res.hidden === 0 && res.muts === 0, `hidden=${res.hidden} bagMutations=${res.muts}`);
  check('3. Detail screen is fully opaque from its first frame (no see-through fade)', res.transparentFirst === 0, `transparentFrames=${res.transparentFirst}`);
  // 4. no screen toggling for 5 s with the detail left open
  const idle = await p.evaluate(async () => {
    const tile = document.querySelector('[data-tile="d-sm32-16"]'); tile.click();
    const top = document.querySelector('#layer > .layer-item:last-child'); let changes = 0, n0 = document.querySelectorAll('#layer > .layer-item').length;
    const t0 = performance.now();
    while (performance.now() - t0 < 5200) { await new Promise(r => setTimeout(r, 100)); const l = document.querySelector('#layer > .layer-item:last-child'); if (l !== top || document.querySelectorAll('#layer > .layer-item').length !== n0) changes++; }
    return { changes, n0 };
  });
  check('4. Detail left open for 5 s: no screen toggling', idle.changes === 0, JSON.stringify(idle));
  // frame strips: freeze the open transition at 0/40/80/120/160 ms, with the old fade (before) and the fix (after)
  const strip = async (tag, simulateOld) => {
    await p.evaluate(() => { while (document.querySelector('#layer > .layer-item:last-child #dd-hero-box')) document.querySelector('#layer > .layer-item:last-child [data-close]').click(); });
    await p.evaluate(old => {
      const tile = document.querySelector('[data-tile="d-sm32-16"]'); tile.click();
      const gs = document.querySelector('#layer > .layer-item:last-child .gscreen');
      if (old) { gs.classList.remove('stacked'); gs.style.animation = 'fadein .16s ease-out'; }
      window.__gs = gs;
      (gs.getAnimations ? gs.getAnimations() : []).forEach(a => a.pause());
    }, simulateOld);
    const shots = [];
    for (const ms of [0, 40, 80, 120, 160]) {
      await p.evaluate(ms => (window.__gs.getAnimations ? window.__gs.getAnimations() : []).forEach(a => { a.currentTime = ms; }), ms);
      await w(250);
      const f = `/tmp/sm32_${tag}_${ms}.png`; await p.screenshot({ path: f }); shots.push(f);
    }
    return shots;
  };
  const before = await strip('before', true), after = await strip('after', false);
  fs.writeFileSync('/tmp/sm32_frames.json', JSON.stringify({ before, after }));
  check('5. No page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  await b.close(); srv.close();
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
