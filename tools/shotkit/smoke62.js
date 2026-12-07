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

  // ---------------------------------------------------------------- CA-55: nothing on the ground in the sky (max zoom in)
  const audit = () => p.evaluate(() => {
    // CA-57: the horizon is the TRUE horizon line (getHorizon() / 0.85; MapLibre's own value has a 0.85 safety factor and sits below it)
    const tr = __ws.map.transform; const hz = tr.height / 2 + tr.centerOffset.y - tr.getHorizon() / 0.85;
    const bad = [];
    for (const e of document.querySelectorAll('.maplibregl-marker')) {
      if (e.style.display === 'none') continue;
      const r = e.getBoundingClientRect(); if (!r.width) continue;
      if (r.bottom < hz - 1) bad.push(e.className.split(' ').slice(0, 2).join('.') + '@' + Math.round(r.bottom));
    }
    const h = document.getElementById('hero'), hr = h.getBoundingClientRect();
    const heroSky = getComputedStyle(h).visibility !== 'hidden' && hr.bottom < hz;
    return { hz: Math.round(hz), bad, heroSky };
  });
  const surround = (frontM) => p.evaluate((frontM) => {
    for (let i = __ws.spots.length - 1; i >= 0; i--) if (String(__ws.spots[i].id).startsWith('zt-')) __ws.spots.splice(i, 1);
    const c = __ws.map.getCenter(), kinds = ['propstop', 'battle', 'gym', 'bando', 'propstop', 'shop']; let n = 0;
    const add = (id, kind, dN, dE) => __ws.spots.push({ id, kind, lat: c.lat + dN / 111320, lon: c.lng + dE / (111320 * Math.cos(c.lat * Math.PI / 180)), label: 'Test ' + kind });
    if (frontM) add('zt-front', 'propstop', frontM, 0);
    else for (let a = 0; a < 360; a += 30) for (const d of [25, 60]) { const r = a * Math.PI / 180; add('zt-' + a + '-' + d, kinds[n++ % kinds.length], Math.cos(r) * d, Math.sin(r) * d); }
    __ws.renderSpots();
  }, frontM);
  await boot('&autologin=1&any=1&starter=1&bag=1&lvl=22&camzoom=19.3');
  await settle();
  c = await cam();
  check('Max zoom in set up for the sky checks', Math.abs(c.z - 19.3) < 0.01 && Math.abs(c.p - 76) < 0.1, JSON.stringify(c));
  await surround(0); await w(1200);
  let skyTotal = 0, skyDetail = [];
  for (const brg of [0, 60, 120, 180, 240, 300]) {
    await p.evaluate(b => __ws.map.setBearing(b), brg); await w(900);
    const a = await audit(); skyTotal += a.bad.length + (a.heroSky ? 1 : 0); if (a.bad.length) skyDetail.push(brg + ':' + a.bad.slice(0, 3).join(','));
    if (brg === 120) await p.screenshot({ path: path.join(DEX, 'zoom_fix_in.png') });
  }
  check('Max zoom in: no gym / field / prop-stop / shop / building sprite is drawn above the horizon at any rotation (objects behind the pilot are hidden)', skyTotal === 0, skyDetail.join(' ') || 'ok');
  const hidden = await p.evaluate(() => [...document.querySelectorAll('.spot-marker')].filter(e => e.dataset.sky === '1').length);
  check('Behind-the-camera objects are really culled (and so cannot be tapped in the sky)', hidden > 0 && await p.evaluate(() => [...document.querySelectorAll('.maplibregl-marker')].every(e => e.dataset.sky !== '1' || (e.style.display === 'none'))), 'culled=' + hidden);
  // default view: the same cull must not hide anything that used to show
  await p.evaluate(() => __ws.setCamZoom(17.4)); await w(900);
  const defHidden = await p.evaluate(() => { const nearFront = [...document.querySelectorAll('.spot-marker')].filter(e => e.dataset.sky === '1'); return nearFront.length; });
  const defAud = await audit();
  check('Default view: nothing drawn above the horizon either', defAud.bad.length === 0 && !defAud.heroSky, JSON.stringify({ hiddenBySky: defHidden, ...defAud }));
  await p.evaluate(() => __ws.setCamZoom(19.3)); await w(600);
  // CA-56: everything in front of the camera must stay visible (full opacity) at every zoom, however close to the horizon it squeezes.
  await p.evaluate(() => {
    for (let i = __ws.spots.length - 1; i >= 0; i--) if (String(__ws.spots[i].id).startsWith('zt-')) __ws.spots.splice(i, 1);
    const c = __ws.map.getCenter(), kinds = ['propstop', 'battle', 'gym', 'bando', 'shop']; let n = 0;
    for (const d of [40, 90, 150, 220, 300, 400]) for (const off of [-60, 0, 60]) {
      __ws.spots.push({ id: 'zt-f' + d + '-' + off, kind: kinds[n++ % kinds.length], lat: c.lat + d / 111320, lon: c.lng + off / (111320 * Math.cos(c.lat * Math.PI / 180)), label: 'T' });
    }
    __ws.renderSpots();
  });
  await p.evaluate(() => __ws.map.setBearing(0)); await w(1200);
  const frontVis = () => p.evaluate(() => {
    const tr = __ws.map.transform, hz = tr.height / 2 + tr.centerOffset.y - tr.getHorizon(); let total = 0, shown = 0; const missing = [];
    for (const s of __ws.spots) {
      if (!String(s.id).startsWith('zt-f')) continue; const mk = __ws.markers.get(s.id); if (!mk) continue;
      const pr = __ws.map.project([s.lon, s.lat]); if (pr.y < hz + 2) continue;   // only things clearly below the horizon line
      const el = mk.getElement(); const inner = el.querySelector('.sm-dist, .wm-dist'); const op = inner ? Number(getComputedStyle(inner).opacity) : 1;
      total++; if (el.style.display !== 'none' && op > 0.9) shown++; else missing.push(s.id + '@' + Math.round(pr.y - hz));
    }
    const heroOk = getComputedStyle(document.getElementById('hero')).visibility !== 'hidden';
    return { total, shown, missing: missing.slice(0, 5), heroOk, hz: Math.round(hz) };
  });
  for (const z of [19.3, 18.6, 18, 17.4]) {
    await p.evaluate(z => __ws.setCamZoom(z), z); await w(900);
    const fv = await frontVis();
    check(`Zoom ${z}: every Prop-Stop / gym / field in front of the camera stays fully visible (none fade out near the horizon)`, fv.total >= 12 && fv.shown === fv.total && fv.heroOk, JSON.stringify(fv));
    if (z === 19.3) await p.screenshot({ path: path.join(DEX, 'zoom_vanish_smoke.png') });
  }
  await p.evaluate(() => { for (let i = __ws.spots.length - 1; i >= 0; i--) if (String(__ws.spots[i].id).startsWith('zt-')) __ws.spots.splice(i, 1); __ws.renderSpots(); __ws.setCamZoom(19.3); }); await w(600);

  // Bug: tapping a Prop-Stop from max zoom in. Sample every animation frame of the fly-in: the pilot must never be
  // drawn above the horizon, nothing on the ground drawn in the sky, and the camera must come back to the same zoom.
  await boot('&autologin=1&any=1&starter=1&bag=1&lvl=22&camzoom=19.3&slowmo=8');
  await settle();
  for (const dist of [70, 150]) {
    await surround(dist); await w(1200);
    await p.evaluate(() => __ws.map.setBearing(0)); await w(900);
    const tgt = await p.evaluate(() => {
      const cands = [...document.querySelectorAll('.spot-marker.kind-propstop')].filter(x => { if (x.style.display === 'none') return false; const r = x.getBoundingClientRect(); const cx = r.left + r.width / 2; return cx > 30 && cx < 382 && r.top > 100; });
      cands.sort((a, b) => Math.abs(a.getBoundingClientRect().left - 178) - Math.abs(b.getBoundingClientRect().left - 178));
      const e = cands[0];
      if (!e) return null; const r = e.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height * 0.6;
      const hit = document.elementFromPoint(cx, cy); return (hit && e.contains(hit)) ? { x: cx, y: cy } : { x: cx, y: cy, blocked: true };
    });
    await p.evaluate(() => {
      window.__skyLog = []; window.__skyRun = true;
      const loop = () => {
        const tr = __ws.map.transform; const hz = tr.height / 2 + tr.centerOffset.y - tr.getHorizon(); let bad = 0;
        for (const e of document.querySelectorAll('.maplibregl-marker')) { if (e.style.display === 'none') continue; const r = e.getBoundingClientRect(); if (r.width && r.bottom < hz - 1) bad++; }
        const h = document.getElementById('hero'), hr = h.getBoundingClientRect();
        window.__skyLog.push({ bad, heroSky: getComputedStyle(h).visibility !== 'hidden' && hr.bottom < hz, z: __ws.map.getZoom(), pi: __ws.map.getPitch() });
        if (window.__skyRun) requestAnimationFrame(loop);
      };
      loop();
    });
    const shots = [];
    if (tgt) await p.touchscreen.tap(tgt.x, tgt.y);
    for (let i = 0; i < 6 && tgt; i++) { await w(600); const f = path.join(DEX, `.zf_${dist}_${i}.png`); await p.screenshot({ path: f }); shots.push(f); }
    await w(5000);
    const log = await p.evaluate(() => { window.__skyRun = false; return window.__skyLog; });
    const open1 = await p.evaluate(() => document.querySelectorAll('.gscreen, .sheet, .sub-title').length > 0);
    check(`Prop-Stop ${dist} m ahead from max zoom in: tap starts the fly-in (${log.length} frames sampled)`, !!tgt && !tgt.blocked && log.length > 20, JSON.stringify(tgt));
    check(`Fly-in: no sprite and no second pilot ever drawn in the sky (${dist} m)`, log.every(f => f.bad === 0 && !f.heroSky), JSON.stringify({ badFrames: log.filter(f => f.bad || f.heroSky).length }));
    check(`Fly-in keeps max-zoom tilt/zoom limits (${dist} m)`, log.every(f => f.z <= 19.3001 && f.pi <= 76.001 && f.pi >= 29.99), JSON.stringify({ maxZ: Math.max(...log.map(f => f.z)), maxP: Math.max(...log.map(f => f.pi)) }));
    if (dist === 150) {
      try {
        execFileSync('python3', ['-c', `
from PIL import Image
fs=${JSON.stringify(shots)}
sel=[fs[i] for i in (0,1,2,3) if i < len(fs)]
ims=[Image.open(f).convert('RGB') for f in sel]
g=10; c=Image.new('RGB',(sum(i.width for i in ims)+g*(len(ims)+1), ims[0].height+g*2),(15,23,42)); x=g
for im in ims: c.paste(im,(x,g)); x+=im.width+g
c.save('${DEX}/zoom_fix_transition.png')`]);
      } catch (e) { console.log('strip failed', e.message); }
    }
    for (const f of shots) try { fs.unlinkSync(f); } catch (e) { }
    // leave the encounter screen
    await p.evaluate(() => __ws.closeAll()); await w(800);
    c = await cam();
    check(`After the Prop-Stop screen closes the camera is back at max zoom (${dist} m)`, Math.abs(c.z - 19.3) < 0.01 && Math.abs(c.p - 76) < 0.1, JSON.stringify(c));
    await p.evaluate(() => __ws.map.setBearing(0)); await w(600);
  }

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
