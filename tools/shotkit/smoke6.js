// v0.6 smoke: local solar day/night, Open-Meteo mapping + fallback, map restyling, night glow/hero,
// weather canvas overlays + pause, HUD weather/time icon + popover, Settings toggle/override, spawn hooks.
const puppeteer = require('puppeteer-core');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = '/workspace/fpv-gps-game/game-web';
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
}).listen(8776);

const results = [];
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };

(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  await p.setViewport({ width: 412, height: 915, hasTouch: true, isMobile: true });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const w = ms => new Promise(r => setTimeout(r, ms));
  const ev = (fn, ...args) => p.evaluate(fn, ...args);

  // Force clean start with noweather=1 first, then test live failure fallback explicitly
  await p.goto('http://127.0.0.1:8776/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&fresh=1&autologin=1&any=1&starter=1&noradio=1');
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.map.loaded && __ws.map.loaded(), { timeout: 30000 }).catch(() => {});
  await w(2000);

  // 1. Solar phase & smooth blend weights across NYC Nov 25 2026
  const solar = await ev(() => {
    const f = __ws.computeSolar;
    const dawn = f(new Date('2026-11-25T11:45:00Z'), 40.7812, -73.9665); // ~6:45 AM EST
    const day  = f(new Date('2026-11-25T17:00:00Z'), 40.7812, -73.9665); // ~12:00 PM EST
    const dusk = f(new Date('2026-11-25T21:40:00Z'), 40.7812, -73.9665); // ~4:40 PM EST
    const night= f(new Date('2026-11-26T02:00:00Z'), 40.7812, -73.9665); // ~9:00 PM EST
    const sumW = w => +(w.day + w.dawn + w.dusk + w.night).toFixed(4);
    return {
      dawn: { p: dawn.phase, alt: +dawn.altDeg.toFixed(1), sum: sumW(dawn.weights), w: dawn.weights },
      day:  { p: day.phase, alt: +day.altDeg.toFixed(1), sum: sumW(day.weights), sr: !!day.sunrise, ss: !!day.sunset },
      dusk: { p: dusk.phase, alt: +dusk.altDeg.toFixed(1), sum: sumW(dusk.weights), w: dusk.weights },
      night:{ p: night.phase, alt: +night.altDeg.toFixed(1), sum: sumW(night.weights) }
    };
  });
  check('solar calculator phases (dawn/day/dusk/night) & smooth weights',
    solar.dawn.p === 'dawn' && solar.day.p === 'day' && solar.dusk.p === 'dusk' && solar.night.p === 'night' &&
    solar.day.sr && solar.day.ss && Math.abs(solar.dawn.sum - 1) < 0.01 && Math.abs(solar.dusk.sum - 1) < 0.01,
    JSON.stringify(solar));

  // 2. Weather code mapping & wind gusts threshold
  const wxMap = await ev(() => ({
    clear: __ws.mapWeatherCode(0, 10, 5),
    cloudy: __ws.mapWeatherCode(3, 18, 12),
    fog: __ws.mapWeatherCode(45, 5, 3),
    drizzle: __ws.mapWeatherCode(53, 15, 10),
    rain: __ws.mapWeatherCode(61, 22, 14),
    heavy: __ws.mapWeatherCode(82, 42, 28),
    storm: __ws.mapWeatherCode(95, 55, 34),
    snow: __ws.mapWeatherCode(73, 12, 8),
    gustyClear: __ws.mapWeatherCode(1, 38, 22)
  }));
  check('WMO weather mapping & >=35 km/h gust windy flag',
    wxMap.clear.condition === 'clear' && !wxMap.clear.windy &&
    wxMap.cloudy.condition === 'cloudy' &&
    wxMap.fog.condition === 'fog' &&
    wxMap.drizzle.condition === 'drizzle' &&
    wxMap.rain.condition === 'rain' &&
    wxMap.heavy.condition === 'heavy_rain' && wxMap.heavy.windy &&
    wxMap.storm.condition === 'thunderstorm' && wxMap.storm.windy &&
    wxMap.snow.condition === 'snow' &&
    wxMap.gustyClear.condition === 'clear' && wxMap.gustyClear.windy,
    JSON.stringify(wxMap));

  // 3. Failed weather fetch falls back silently to clear (no toast/banner)
  const fallback = await ev(async () => {
    const origFetch = window.fetch;
    window.fetch = () => Promise.reject(new Error('network down'));
    try {
      const res = await WhoopEnv.fetchWeather({ lat: 40.78, lon: -73.97 }, true, false);
      return { res, toasts: document.querySelectorAll('.toast').length, banner: document.getElementById('status-banner').textContent };
    } finally { window.fetch = origFetch; }
  });
  check('failed weather fetch falls back silently to clear',
    fallback.res.condition === 'clear' && !fallback.res.windy && fallback.res.source === 'fallback' && fallback.toasts === 0 && !fallback.banner,
    JSON.stringify(fallback));

  // 4. HUD weather/time icon has no default text label; tap opens popover with condition + sunrise/sunset
  const hudBtn = await ev(() => {
    const b = document.getElementById('hud-env');
    const r = b.getBoundingClientRect();
    const cr = document.getElementById('hud-compass').getBoundingClientRect();
    return { txt: b.textContent.trim(), hasSvg: !!b.querySelector('svg'), left: r.left, compassRight: cr.right, popHidden: document.getElementById('env-popover').classList.contains('hidden') };
  });
  check('HUD env icon sits beside compass with no default text', hudBtn.hasSvg && hudBtn.txt === '' && hudBtn.left > hudBtn.compassRight && hudBtn.popHidden, JSON.stringify(hudBtn));

  await p.click('#hud-env'); await w(150);
  const popOpen = await ev(() => ({ hidden: document.getElementById('env-popover').classList.contains('hidden'), text: document.getElementById('env-popover').innerText.replace(/\s+/g, ' ').trim() }));
  check('tapping HUD env icon opens condition popover', !popOpen.hidden && /Sunrise|24h/.test(popOpen.text), popOpen.text);
  await p.click('#hud-env'); await w(120);
  check('tapping HUD env icon again closes popover', await ev(() => document.getElementById('env-popover').classList.contains('hidden')));

  // 5. Map restyling across day -> dusk -> night + night marker glow & lit hero
  const themes = await ev(() => {
    const snap = () => ({
      cls: document.getElementById('app').className,
      bg: __ws.map.getPaintProperty('background', 'background-color'),
      road: __ws.map.getPaintProperty('road_minor', 'line-color'),
      sky: __ws.map.getSky()['sky-color'],
      spotFilter: getComputedStyle(document.querySelector('.spot-marker canvas')).filter,
      heroFilter: getComputedStyle(document.getElementById('hero')).filter
    });
    __ws.setDemoEnv('day', 'clear'); const day = snap();
    __ws.setDemoEnv('dusk', 'clear'); const dusk = snap();
    __ws.setDemoEnv('night', 'clear'); const night = snap();
    return { day, dusk, night };
  });
  check('map restyles across day / dusk / night with readable night blue + marker/hero glow',
    themes.day.cls.includes('env-day') && themes.dusk.cls.includes('env-dusk') && themes.night.cls.includes('env-night') &&
    themes.day.bg !== themes.night.bg && themes.day.sky !== themes.dusk.sky && themes.dusk.sky !== themes.night.sky &&
    themes.night.bg !== '#000000' && themes.night.spotFilter.includes('drop-shadow') && themes.night.heroFilter.includes('drop-shadow'),
    JSON.stringify(themes));

  // 6. Weather canvas overlays + wind sway + pause when toggled off or modal open
  const hasOverlayPixels = async () => {
    await w(450);
    return ev(() => {
      const c = document.getElementById('weather-canvas');
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 0) n++;
      return { n, snap: __ws.getOverlaySnapshot() };
    });
  };
  await ev(() => __ws.setDemoEnv('day', 'rain'));
  const rainPx = await hasOverlayPixels();
  check('rain overlay renders translucent streaks', rainPx.snap.active && rainPx.n > 10, JSON.stringify(rainPx));

  await ev(() => __ws.setDemoEnv('day', 'snow'));
  const snowPx = await hasOverlayPixels();
  check('snow overlay renders snowflakes', snowPx.snap.active && snowPx.n > 10, JSON.stringify(snowPx));

  await ev(() => __ws.setDemoEnv('day', 'wind'));
  const windPx = await hasOverlayPixels();
  const hasWindClass = await ev(() => document.getElementById('app').classList.contains('env-windy'));
  check('wind overlay renders leaves/gusts & sways whoops', windPx.snap.active && hasWindClass && windPx.n > 5, JSON.stringify({ windPx, hasWindClass }));

  await ev(() => __ws.setDemoEnv('day', 'fog'));
  const fogPx = await hasOverlayPixels();
  check('fog overlay renders mist haze', fogPx.snap.active && fogPx.n > 20, JSON.stringify(fogPx));

  // Settings: weatherFx & Demo overrides removed; weather canvas still pauses when modal opens & resumes on close
  await p.click('#btn-settings'); await w(250);
  const settingsState = await ev(() => ({
    snap: __ws.getOverlaySnapshot(),
    hasWfx: !!document.getElementById('st-wfx'),
    hasVibCard: !!document.getElementById('st-vib-card'),
    demoPills: document.querySelectorAll('[data-dtime], [data-dwx]').length,
    txt: (document.getElementById('layer')?.innerText || ''),
    norm: (() => {
      const n = __ws.normalizeSave({ settings: { weatherFx: false, demoTime: 'night', demoWeather: 'snow' } });
      return { fx: n.settings.weatherFx, dt: n.settings.demoTime, dw: n.settings.demoWeather };
    })()
  }));
  check('weather canvas pauses when Settings layer opens', !settingsState.snap.active && settingsState.snap.paused, JSON.stringify(settingsState.snap));
  check('Settings removed Environment & Demo / Haptics & Vibration & normalizeSave clears stale demo overrides',
    !settingsState.hasWfx && !settingsState.hasVibCard && settingsState.demoPills === 0 &&
    !settingsState.txt.includes('Environment & Demo') && !settingsState.txt.includes('Haptics & Vibration') &&
    settingsState.norm.fx === true && settingsState.norm.dt === 'auto' && settingsState.norm.dw === 'auto',
    JSON.stringify({ hasWfx: settingsState.hasWfx, hasVibCard: settingsState.hasVibCard, demoPills: settingsState.demoPills, norm: settingsState.norm }));
  await ev(() => document.querySelector('[data-close]').click());
  await w(350);
  const resumed = await ev(() => __ws.getOverlaySnapshot());
  check('closing Settings resumes weather overlay', resumed.active && resumed.fxEnabled, JSON.stringify(resumed));

  // 7. Spawn hooks: determinism within window, timeOfDay/weather context & weight boost
  const spawnChecks = await ev(() => {
    __ws.setDemoEnv('night', 'rain');
    const ctxNight = __ws.getSpawnContext();
    const s1 = __ws.computeSpawns();
    const s2 = __ws.computeSpawns();
    const det = s1.length === s2.length && s1.every((x, i) => x.key === s2[i].key && x.species === s2[i].species);

    __ws.setDemoEnv('day', 'clear');
    const ctxDay = __ws.getSpawnContext();
    const sDay = __ws.computeSpawns();
    const diffWindow = s1.length && sDay.length && s1[0].key !== sDay[0].key;

    const nightBoost = __ws.spawnWeight({ name: 'Test', w: 1, spawnTimes: ['night'], timeBoost: 3 }, { timeOfDay: 'night', weather: 'clear', weatherTags: ['clear'] });
    const dayMiss = __ws.spawnWeight({ name: 'Test', w: 1, spawnTimes: ['night'], timeBoost: 3, onlyTimes: true }, { timeOfDay: 'day', weather: 'clear', weatherTags: ['clear'] });
    const rainBoost = __ws.spawnWeight({ name: 'Test', w: 1, spawnWeather: ['rain'], weatherBoost: 4 }, { timeOfDay: 'day', weather: 'heavy_rain', weatherTags: ['heavy_rain', 'rain'] });
    return { ctxNight, ctxDay, det, diffWindow, nightBoost, dayMiss, rainBoost, hasCtxField: !!(s1[0] && s1[0].spawnContext && s1[0].spawnContext.timeOfDay === 'night') };
  });
  check('spawn hooks: deterministic within window, shifts on window change, boosts/filters by timeOfDay & weather',
    spawnChecks.det && spawnChecks.diffWindow && spawnChecks.hasCtxField && spawnChecks.nightBoost === 3 && spawnChecks.dayMiss === 0 && spawnChecks.rainBoost === 4,
    JSON.stringify(spawnChecks));

  check('no page errors', errs.length === 0, JSON.stringify(errs));

  await b.close();
  srv.close();
  const failed = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})();
