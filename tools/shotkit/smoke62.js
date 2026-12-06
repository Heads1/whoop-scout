// Smoke test 62 (CA-54): Pokemon GO style one-finger zoom on the overworld.
// Double-tap, hold the second tap and slide: down = closer (camera lowers toward the horizon, pilot + map pieces grow),
// up = farther (camera tips toward top-down, never flat). Pinch and wheel use the same zoom+tilt curve. The classic
// view (zoom 17.4, tilt 62) is unchanged and is the default. Zoom is remembered locally.
// Screenshots: dex/zoom_out.png, dex/zoom_default.png, dex/zoom_in.png, dex/zoom_preview.png
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../game-web');
const DEX = path.resolve(__dirname, '../../dex');
fs.mkdirSync(DEX, { recursive: true });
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
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + String(info).slice(0, 900) : ''}`); };

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&shot=1`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const p = await b.newPage();
  await p.setViewport({ width: 412, height: 915, hasTouch: true });
  p.on('pageerror', e => errs.push(e.stack || e.message));
  p.on('dialog', d => d.accept());
  const cdp = await p.target().createCDPSession();
  // Events carry a virtual timestamp that advances like a real finger would (a loaded test box can't stretch the taps)
  let vt = Date.now() / 1000;
  const touch = (type, pts, dtMs = 30) => { vt += dtMs / 1000; return cdp.send('Input.dispatchTouchEvent', { type, timestamp: vt, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: i + 1 })) }); };
  const fresh = () => { vt = Math.max(vt, Date.now() / 1000); };   // a new gesture starts "now"
  const tap = async (x, y) => { fresh(); await touch('touchStart', [[x, y]]); await w(60); await touch('touchEnd', [], 60); };
  // double-tap, hold the second press, slide vertically by dy in small steps, release
  // (retried if a heavily loaded test box stretched the gap between the two taps past the real double-tap window)
  const dtSlide = async (x, y, dy, steps = 12) => {
    for (let tries = 0; tries < 4; tries++) {
      const z0 = await p.evaluate(() => __ws.map.getZoom());
      const gap = await p.evaluate(() => performance.now());
      fresh(); await touch('touchStart', [[x, y]]); await touch('touchEnd', [], 60);
      await touch('touchStart', [[x, y]], 110);
      const took = (await p.evaluate(() => performance.now())) - gap;
      await w(80);
      for (let i = 1; i <= steps; i++) { await touch('touchMove', [[x, y + dy * i / steps]]); await w(25); }
      await w(80); await touch('touchEnd', []); await w(400);
      const z1 = await p.evaluate(() => __ws.map.getZoom());
      if (Math.abs(z1 - z0) > 0.05 || took < 250) return;
      await w(500);
    }
  };
  const cam = () => p.evaluate(() => ({ z: +__ws.map.getZoom().toFixed(3), p: +__ws.map.getPitch().toFixed(2), b: +__ws.map.getBearing().toFixed(2), hero: document.getElementById('hero').style.transform }));
  // an empty spot of map (the hit target is the map canvas itself, not a marker or HUD)
  const emptyPt = () => p.evaluate(() => {
    for (let y = 560; y < 800; y += 20) for (let x = 120; x < 320; x += 20) {
      const el = document.elementFromPoint(x, y);
      if (el && el.classList.contains('maplibregl-canvas')) {
        const ok = [[0, 40], [0, -40], [30, 0], [-30, 0], [0, 200], [0, -200]].every(([dx, dy]) => { const e2 = document.elementFromPoint(x + dx, y + dy); return e2 && e2.classList.contains('maplibregl-canvas'); });
        if (ok) return [x, y];
      }
    }
    return [206, 860];
  });
  const boot = async q => {
    await p.goto(BASE + q, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 30000 });
    await w(1500);
  };
  const settle = async () => { await p.evaluate(() => new Promise(r => { const m = __ws.map; if (m.loaded() && m.areTilesLoaded()) r(); else m.once('idle', r); setTimeout(r, 8000); })); await w(1200); };
  // tap a wild drone where it is drawn on screen; true if its encounter opened
  const tapSpawn = async () => {
    for (let attempt = 0; attempt < 8; attempt++) {
      const t = await p.evaluate(() => {
        const H = innerHeight, W = innerWidth;
        const els = [...document.querySelectorAll('.whoop-marker')].filter(el => el.style.display !== 'none');
        let best = null;
        for (const el of els) {
          const img = el.querySelector('.wm-img'); if (!img) continue;
          const r = img.getBoundingClientRect();
          const cx = r.left + r.width / 2, cy = r.top + r.height * 0.6;
          if (cx < 70 || cx > W - 70 || cy < 140 || cy > H - 140 || r.width < 6) continue;
          const hit = document.elementFromPoint(cx, cy);
          if (!hit || !el.contains(hit)) continue;
          if (!best || r.width > best.w) best = { x: Math.round(cx), y: Math.round(cy), w: r.width, mon: el.dataset.mon };
        }
        return best;
      });
      if (t) {
        await p.touchscreen.tap(t.x, t.y);
        await w(2200);
        const opened = await p.evaluate(() => !!__ws.fight || document.querySelectorAll('.gscreen').length > 0);
        return { ...t, opened };
      }
      await p.evaluate(a => __ws.map.setBearing(__ws.map.getBearing() + 45), attempt); await settle();
    }
    return null;
  };
  const closeFight = () => p.evaluate(() => { if (__ws.fight) { const n = document.getElementById('no-btn') || document.querySelector('[data-cmd="flee"]'); if (n) n.click(); } __ws.closeAll(); });

  await boot('&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22');
  await settle();

  let c = await cam();
  check('Default view is the classic one (zoom 17.4, tilt 62, pilot not scaled)', Math.abs(c.z - 17.4) < 0.01 && Math.abs(c.p - 62) < 0.05 && c.hero === '', JSON.stringify(c));
  const curve = await p.evaluate(() => { const r = __ws.camZoomRange; return { min: __ws.pitchForZoom(r.min), def: __ws.pitchForZoom(r.def), max: __ws.pitchForZoom(r.max), r }; });
  check('Tilt follows zoom: top-down-ish when out, over the shoulder when in (never flat, never first person)', curve.min >= 25 && curve.min < 45 && curve.def === 62 && curve.max > 70 && curve.max <= 80, JSON.stringify(curve));
  await p.screenshot({ path: path.join(DEX, 'zoom_default.png') });

  const [ex, ey] = await emptyPt();
  // single tap: nothing moves
  const c0 = await cam(); await tap(ex, ey); await w(400); c = await cam();
  check('A single tap on the ground leaves the camera alone', c.z === c0.z && c.p === c0.p, JSON.stringify([c0, c]));
  await w(500);
  // quick double tap (no hold, no slide): no zoom change
  fresh(); await touch('touchStart', [[ex, ey]]); await touch('touchEnd', [], 60); await touch('touchStart', [[ex, ey]], 110); await touch('touchEnd', [], 60); await w(500); c = await cam();
  check('A quick double-tap without a hold does not zoom', c.z === c0.z && c.p === c0.p, JSON.stringify(c));
  await w(500);
  // one-finger drag still spins the camera, no zoom
  fresh(); await touch('touchStart', [[ex, ey]]); for (let i = 1; i <= 10; i++) { await touch('touchMove', [[ex + i * 12, ey]]); await w(20); } await touch('touchEnd', []); await w(500);
  c = await cam();
  check('One-finger drag still spins the camera (no zoom)', Math.abs(c.b - c0.b) > 5 && c.z === c0.z, JSON.stringify([c0.b, c.b, c.z]));
  await w(500);

  // double-tap-hold-slide DOWN = closer
  await dtSlide(ex, ey, 120); c = await cam();
  check('Double-tap, hold and slide down zooms in and lowers the camera', c.z > 17.4 + 0.8 && c.p > 62 && /scale\(/.test(c.hero), JSON.stringify(c));
  const cIn1 = c;
  await w(400);
  // slide UP = farther
  await dtSlide(ex, ey, -200); c = await cam();
  check('Double-tap, hold and slide up zooms out and tips the camera toward top-down', c.z < cIn1.z - 1.5 && c.p < cIn1.p, JSON.stringify(c));
  await w(400);
  // the zoom follows the finger 1:1 and stays where released (no snap back)
  await w(800); const cStay = await cam();
  check('Zoom stays where it was released (no snap back)', Math.abs(cStay.z - c.z) < 0.001, JSON.stringify([c, cStay]));

  // max zoom in
  await dtSlide(ex, ey, 600, 20); c = await cam();
  check('Max zoom in clamps at the over-the-shoulder limit', Math.abs(c.z - 19.3) < 0.01 && Math.abs(c.p - 76) < 0.1, JSON.stringify(c));
  await settle();
  await p.screenshot({ path: path.join(DEX, 'zoom_in.png') });
  let hit = await tapSpawn();
  check('Tapping a wild drone at max zoom in opens it', hit && hit.opened, JSON.stringify(hit));
  await closeFight(); await w(800);
  c = await cam();
  check('After an encounter the zoom level is kept', Math.abs(c.z - 19.3) < 0.01 && Math.abs(c.p - 76) < 0.1, JSON.stringify(c));

  // max zoom out
  const [ex2, ey2] = await emptyPt();
  await w(500);
  await dtSlide(ex2, ey2, -700, 20); c = await cam();
  check('Max zoom out clamps (camera stays tilted, not flat top-down)', Math.abs(c.z - 16) < 0.01 && Math.abs(c.p - 30) < 0.1, JSON.stringify(c));
  await settle();
  await p.screenshot({ path: path.join(DEX, 'zoom_out.png') });
  hit = await tapSpawn();
  check('Tapping a wild drone at max zoom out opens it', hit && hit.opened, JSON.stringify(hit));
  await closeFight(); await w(800);

  // pinch still zooms (and the tilt follows)
  const [px, py] = await emptyPt();
  const pc0 = await cam();
  fresh(); await touch('touchStart', [[px - 40, py], [px + 40, py]]);
  for (let i = 1; i <= 10; i++) { await touch('touchMove', [[px - 40 - i * 12, py], [px + 40 + i * 12, py]]); await w(25); }
  await touch('touchEnd', []); await w(500);
  c = await cam();
  check('Two-finger pinch still zooms, with the tilt following', c.z > pc0.z + 0.8 && c.p > pc0.p, JSON.stringify([pc0, c]));

  // 'Tap anything at any distance' setting is still there and still works
  const anyRow = await p.evaluate(() => { __ws.openSettings(); const row = document.getElementById('st-any-row'); const r = { row: !!row, on: !!(document.getElementById('st-any') && document.getElementById('st-any').classList.contains('on')), save: __ws.save.settings.anyDistance }; __ws.closeAll(); return r; });
  check("'Tap anything at any distance' is still in Settings and on", anyRow.row && anyRow.on && anyRow.save === true, JSON.stringify(anyRow));

  // zoom is remembered after a reload
  const zBefore = (await cam()).z;
  await w(600);
  await boot('&autologin=1&any=1&starter=1&bag=1&lvl=22');
  c = await cam();
  check('Zoom level is remembered after reopening', Math.abs(c.z - zBefore) < 0.01 && Math.abs(c.p - (await p.evaluate(z => __ws.pitchForZoom(z), zBefore))) < 0.1, JSON.stringify([zBefore, c]));

  // side-by-side preview
  try {
    execFileSync('python3', ['-c', `
from PIL import Image, ImageDraw
names=['zoom_out','zoom_default','zoom_in']; labels=['Zoomed out','Default','Zoomed in']
ims=[Image.open('${DEX}/'+n+'.png').convert('RGB') for n in names]
g=16; W=sum(i.width for i in ims)+g*(len(ims)+1); H=ims[0].height+g*2+40
c=Image.new('RGB',(W,H),(15,23,42)); d=ImageDraw.Draw(c); x=g
for im,l in zip(ims,labels):
  c.paste(im,(x,g+40)); d.text((x+8,g+8),l,fill=(255,255,255)); x+=im.width+g
c.save('${DEX}/zoom_preview.png')`]);
    check('Side-by-side preview written', fs.existsSync(path.join(DEX, 'zoom_preview.png')));
  } catch (e) { check('Side-by-side preview written', false, e.message); }

  const realErrs = errs.filter(x => !/ResizeObserver|net::ERR/.test(x));
  check('No page errors', realErrs.length === 0, realErrs.join('\n').slice(0, 900));
  const fails = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - fails}/${results.length} passed`);
  await b.close(); srv.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
