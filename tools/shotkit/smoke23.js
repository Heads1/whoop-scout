// Smoke test 23: t200u overworld visual update (recolored map, full-opacity markers + 360 rot no-pop, distance fog + old-WebView fallback)
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const DEX_DIR = path.resolve(__dirname, '../../dex');
fs.mkdirSync(DEX_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.mp3': 'audio/mpeg', '.json': 'application/json'
};
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, info = '') => {
  results.push([name, !!ok]);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
};

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1`;
  const b = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const errs = [];
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport({ width: 412, height: 915 });
  p.on('pageerror', e => errs.push(e.message));
  p.on('dialog', d => d.accept());

  await p.goto(BASE + '&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=12&bux=5000&time=day&weather=clear', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => {
    return window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0 &&
      __ws.map.isStyleLoaded && __ws.map.isStyleLoaded();
  }, { timeout: 30000 });
  await w(2500);

  // 1. Inspect recolored MapLibre style palette (Day)
  const paletteDay = await p.evaluate(() => {
    const m = __ws.map;
    const bg = m.getPaintProperty('background', 'background-color');
    const park = m.getPaintProperty('park', 'fill-color');
    const wood = m.getPaintProperty('landcover_wood', 'fill-color');
    const water = m.getPaintProperty('water', 'fill-color');
    const roadMinor = m.getPaintProperty('road_minor', 'line-color');
    const roadCase = m.getPaintProperty('road_minor_casing', 'line-color');
    const roadMajor = m.getPaintProperty('road_trunk_primary', 'line-color');
    const bldg = m.getPaintProperty('building-3d', 'fill-extrusion-color');
    const sky = m.getSky ? m.getSky() : null;
    const hexRgb = h => {
      if (!h || typeof h !== 'string' || !h.startsWith('#')) return null;
      return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    };
    const bgRgb = hexRgb(bg), parkRgb = hexRgb(park), roadRgb = hexRgb(roadMinor), bldgRgb = hexRgb(bldg);
    return {
      bg, park, wood, water, roadMinor, roadCase, roadMajor, bldg, sky,
      bgIsGreenTint: !!(bgRgb && bgRgb[1] > bgRgb[0] && bgRgb[1] > bgRgb[2] && bgRgb[0] < 190),
      parkDeeperThanBg: !!(parkRgb && bgRgb && parkRgb[1] < bgRgb[1]),
      roadDarkSlate: !!(roadRgb && roadRgb[0] < 120 && roadRgb[1] < 140 && roadRgb[2] < 150),
      bldgNotWhite: !!(bldgRgb && bldgRgb[0] < 185 && bldgRgb[1] < 195 && bldgRgb[2] < 195)
    };
  });
  check('1. MapLibre Day palette uses mint-sage land, deeper parks, dark slate roads, soft buildings, sky/fog',
    paletteDay.bgIsGreenTint && paletteDay.parkDeeperThanBg && paletteDay.roadDarkSlate &&
    paletteDay.bldgNotWhite && paletteDay.sky && !!paletteDay.sky['fog-color'],
    JSON.stringify(paletteDay));

  await p.screenshot({ path: path.join(DEX_DIR, 't200u_after_day.png') });

  // 2. Full opacity on all visible POIs & drones + slow 360-degree rotation test (no pop-in/pop-out)
  const rotTest = await p.evaluate(async () => {
    const m = __ws.map;
    const snapshotMarkers = () => {
      const spots = [...document.querySelectorAll('.spot-marker')].map(el => ({
        op: Number(getComputedStyle(el.querySelector('.sm-dist') || el).opacity),
        culled: el.dataset.culled,
        decluttered: el.dataset.decluttered,
        dist: Number(el.dataset.dist)
      }));
      const drones = [...document.querySelectorAll('.whoop-marker')].map(el => ({
        op: Number(getComputedStyle(el.querySelector('.wm-dist') || el).opacity),
        culled: el.dataset.culled,
        dist: Number(el.dataset.dist)
      }));
      return {
        visSpots: spots.filter(s => s.culled !== '1').length,
        spotFullOp: spots.filter(s => s.culled !== '1').every(s => s.op === 1),
        spotNoDeclutter: spots.every(s => s.decluttered === '0'),
        visDrones: drones.filter(d => d.culled !== '1').length,
        droneFullOp: drones.filter(d => d.culled !== '1').every(d => d.op === 1)
      };
    };

    const baseline = snapshotMarkers();
    const mismatches = [];
    for (let b = 0; b < 360; b += 15) {
      m.jumpTo({ bearing: b });
      await new Promise(r => setTimeout(r, 35));
      const cur = snapshotMarkers();
      if (cur.visSpots !== baseline.visSpots || cur.visDrones !== baseline.visDrones ||
          !cur.spotFullOp || !cur.droneFullOp || !cur.spotNoDeclutter) {
        mismatches.push({ b, cur });
      }
    }
    m.jumpTo({ bearing: 0 });
    return { baseline, mismatchCount: mismatches.length, sampleMismatch: mismatches[0] || null };
  });
  check('2. All visible POIs & drones at opacity=1.0; slow 360deg rotation produces 0 pop-ins/pop-outs',
    rotTest.baseline.visSpots > 0 && rotTest.baseline.visDrones > 0 &&
    rotTest.baseline.spotFullOp && rotTest.baseline.droneFullOp &&
    rotTest.baseline.spotNoDeclutter && rotTest.mismatchCount === 0,
    JSON.stringify(rotTest));

  // 3. Screen-space #distance-fog layer stack, pitch adaptation, weather/time response, and Chromium 69 fallback
  const fogCheck = await p.evaluate(() => {
    const fog = document.getElementById('distance-fog');
    const mapEl = document.getElementById('map');
    const heroEl = document.getElementById('hero');
    const hudEl = document.getElementById('hud');
    const stFog = getComputedStyle(fog);
    const zFog = Number(stFog.zIndex), zMap = Number(getComputedStyle(mapEl).zIndex);
    const zHero = Number(getComputedStyle(heroEl).zIndex), zHud = Number(getComputedStyle(hudEl).zIndex);

    const dayBg = fog.style.backgroundImage || fog.style.background;
    const dayHex = fog.dataset.fogHex;

    // Test flatter pitch
    __ws.map.jumpTo({ pitch: 15 });
    WhoopEnv.updateDistanceFog(__ws.env, { x: 206, y: 500 }, 15);
    const flatBg = fog.style.background;
    const flatPitch = fog.dataset.pitch;

    // Restore tilted pitch
    __ws.map.jumpTo({ pitch: 62 });
    WhoopEnv.updateDistanceFog(__ws.env, { x: 206, y: 620 }, 62);

    // Test fog weather boost
    __ws.setDemoEnv('day', 'fog');
    const foggyBg = fog.style.background;

    // Test Chromium 69 fallback (no map.setSky)
    const origSetSky = __ws.map.setSky;
    delete __ws.map.setSky;
    let fallbackErr = null;
    try {
      __ws.setDemoEnv('dusk', 'clear');
    } catch (e) { fallbackErr = e.message; }
    const duskFallbackHex = fog.dataset.fogHex;
    const duskFallbackBg = fog.style.background;
    __ws.map.setSky = origSetSky;

    return {
      zOrderOk: zMap < zFog && zFog < zHero && zHero < zHud,
      zMap, zFog, zHero, zHud,
      pointerEvents: stFog.pointerEvents,
      dayHex,
      flatChanged: flatBg !== dayBg && flatPitch === '15',
      fogWeatherChanged: foggyBg !== dayBg,
      fallbackErr,
      duskFallbackHex,
      duskFallbackOk: !!duskFallbackBg && duskFallbackHex !== dayHex
    };
  });
  check('3. #distance-fog z-stack (map < fog < hero < hud), pointer-events:none, pitch/weather adaptation & Chromium 69 setSky-less fallback',
    fogCheck.zOrderOk && fogCheck.pointerEvents === 'none' && fogCheck.flatChanged &&
    fogCheck.fogWeatherChanged && !fogCheck.fallbackErr && fogCheck.duskFallbackOk,
    JSON.stringify(fogCheck));

  // 4. Dusk & Night overworld captures + palette check
  await p.evaluate(() => { __ws.setDemoEnv('dusk', 'clear'); });
  await w(1000);
  await p.screenshot({ path: path.join(DEX_DIR, 't200u_after_dusk.png') });

  const nightInfo = await p.evaluate(() => {
    __ws.setDemoEnv('night', 'clear');
    const m = __ws.map;
    return {
      cls: document.getElementById('app').className,
      bg: m.getPaintProperty('background', 'background-color'),
      road: m.getPaintProperty('road_minor', 'line-color'),
      fogHex: document.getElementById('distance-fog').dataset.fogHex,
      skyFog: m.getSky ? m.getSky()['fog-color'] : null
    };
  });
  await w(1000);
  await p.screenshot({ path: path.join(DEX_DIR, 't200u_after_night.png') });
  check('4. Night theme & dark-blue distance fog applied cleanly',
    nightInfo.cls.includes('env-night') && nightInfo.fogHex !== fogCheck.dayHex && nightInfo.skyFog === nightInfo.fogHex,
    JSON.stringify(nightInfo));

  // 5. CA-12: Camera fly/zoom transition keeps #distance-fog smoothly centered (never jumps to 0px 0px / corners)
  await p.evaluate(() => { __ws.setDemoEnv('day', 'clear'); });
  await w(300);
  const fogFlightRes = await p.evaluate(async () => {
    const fog = document.getElementById('distance-fog');
    const samples = [];
    // Test behind-camera / off-screen heroPt rejection directly
    WhoopEnv.updateDistanceFog(__ws.env, { x: -62344, y: -31737 }, 62);
    const afterNeg = fog.style.background;
    WhoopEnv.updateDistanceFog(__ws.env, { x: 2824, y: 2005 }, 62);
    const afterPos = fog.style.background;

    // Trigger actual far marker tap (enterTarget flight) and sample fog center across flight + modal open/close
    const mks = [...document.querySelectorAll('.sm-dist')].map(el => el.parentElement).filter(el => el.style.display !== 'none');
    mks.sort((a, b) => Number(b.dataset.dist || 0) - Number(a.dataset.dist || 0));
    const t0 = performance.now();
    if (mks[0]) mks[0].click();
    await new Promise(resolve => {
      const step = () => {
        const bg = fog.style.background || '';
        const m = bg.match(/at (\d+px \d+px)/);
        samples.push({ ms: Math.round(performance.now() - t0), at: m ? m[1] : null });
        if (performance.now() - t0 < 800) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
    // Close modal if opened
    const closeBtn = document.querySelector('[data-close]');
    if (closeBtn) closeBtn.click();
    await new Promise(r => setTimeout(r, 200));
    const afterClose = (fog.style.background.match(/at (\d+px \d+px)/) || [])[1] || null;
    const anyCorner = samples.some(x => x.at === '0px 0px' || x.at === '412px 915px');
    return {
      negSafe: !afterNeg.includes('at 0px 0px'),
      posSafe: !afterPos.includes('at 412px 915px'),
      sampleCount: samples.length,
      anyCorner,
      firstAt: samples[0]?.at,
      midAt: samples[Math.floor(samples.length / 2)]?.at,
      afterClose
    };
  });
  check('5. Camera flyTo/modal transitions keep #distance-fog centered (no corner jump or white flood)',
    fogFlightRes.negSafe && fogFlightRes.posSafe && fogFlightRes.sampleCount > 5 && !fogFlightRes.anyCorner && !!fogFlightRes.afterClose,
    JSON.stringify(fogFlightRes));

  check('6. Zero page errors', errs.length === 0, JSON.stringify(errs));

  await b.close();
  srv.close();
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})();
