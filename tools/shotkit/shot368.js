// t368u: Prop-stop visibility options — map compare (Current/A/B/C) + blue vs current gym/spin.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const { spawnSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../game-web');
const DEX = path.resolve(__dirname, '../../dex');
const TMP = path.join(DEX, 't368_raw');
fs.mkdirSync(TMP, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const BOOT = 'mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=16';

async function boot(page, port, extra) {
  const q = extra ? `${BOOT}&${extra}` : BOOT;
  await page.goto(`http://127.0.0.1:${port}/index.html?${q}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__ws && __ws.map && __ws.spots && __ws.spots.length > 0, { timeout: 40000 });
  await w(1200);
}

async function placeStopsAndFrame(page) {
  return page.evaluate(() => {
    const origin = __ws.displayPos || { lat: 40.7812, lon: -73.9665 };
    const to = (m, bearingDeg) => {
      const rad = bearingDeg * Math.PI / 180;
      const dLat = (m * Math.cos(rad)) / 111320;
      const dLon = (m * Math.sin(rad)) / (111320 * Math.cos(origin.lat * Math.PI / 180));
      return { lat: origin.lat + dLat, lon: origin.lon + dLon };
    };
    // Keep generated spots, add a near / mid / far / farther line so all four looks share the same layout.
    const extras = [
      { id: 'shot368-near', m: 95, a: 6 },
      { id: 'shot368-mid', m: 250, a: -16 },
      { id: 'shot368-far', m: 470, a: 12 },
      { id: 'shot368-far2', m: 640, a: -6 }
    ];
    for (const e of extras) {
      if (__ws.spots.some(s => s.id === e.id)) continue;
      const p = to(e.m, e.a);
      __ws.spots.push({ id: e.id, kind: 'propstop', lat: p.lat, lon: p.lon, label: 'Corner Prop-Stop' });
    }
    if (!__ws.spots.some(s => s.kind === 'gym')) {
      const p = to(40, 90);
      __ws.spots.push({ id: 'shot368-gym', kind: 'gym', lat: p.lat, lon: p.lon, label: 'Community Gym', tier: 2 });
    }
    __ws.renderSpots();
    __ws.map.jumpTo({ center: [origin.lon, origin.lat], zoom: 17.2, pitch: 62, bearing: 0 });
    __ws.updateMapPerspective();
    if (__ws.syncEnv) __ws.syncEnv(true);
    return {
      look: __ws.STOP_LOOK || '',
      cls: document.getElementById('app').className,
      nStops: __ws.spots.filter(s => s.kind === 'propstop').length,
      fogBg: (document.getElementById('distance-fog') || {}).style && document.getElementById('distance-fog').style.background
        ? document.getElementById('distance-fog').style.background.slice(0, 180)
        : ''
    };
  });
}

async function waitPins(page) {
  await page.waitForFunction(() => {
    const cvs = [...document.querySelectorAll('.spot-marker.kind-propstop canvas')];
    if (cvs.length < 3) return false;
    return cvs.some(cv => {
      try {
        const ctx = cv.getContext('2d');
        const d = ctx.getImageData(Math.floor(cv.width / 2), Math.floor(cv.height / 2), 1, 1).data;
        return d[3] > 20;
      } catch (e) { return false; }
    });
  }, { timeout: 15000 });
  await w(900);
}

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await b.newPage();
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });

  const looks = [
    { key: 'current', qs: '', file: 'map_current.png' },
    { key: 'A', qs: 'stops=A', file: 'map_A.png' },
    { key: 'B', qs: 'stops=B', file: 'map_B.png' },
    { key: 'C', qs: 'stops=C', file: 'map_C.png' }
  ];
  for (const L of looks) {
    await boot(page, port, L.qs);
    const info = await placeStopsAndFrame(page);
    await waitPins(page);
    // Nudge one more frame so fog + scale settle after jumpTo.
    await page.evaluate(() => { __ws.updateMapPerspective(); if (__ws.syncEnv) __ws.syncEnv(true); });
    await w(600);
    const out = path.join(TMP, L.file);
    await page.screenshot({ path: out, type: 'png' });
    console.log('MAP', L.key, JSON.stringify({ look: info.look, nStops: info.nStops, cls: info.cls.match(/stops-look-\w+|env-\w+/g) }));
  }

  // Gym + spin screens: current vs C
  for (const L of [
    { key: 'current', qs: '', gym: 'gym_current.png', spin: 'spin_current.png' },
    { key: 'C', qs: 'stops=C', gym: 'gym_C.png', spin: 'spin_C.png' }
  ]) {
    await boot(page, port, L.qs);
    await placeStopsAndFrame(page);
    await waitPins(page);
    await page.evaluate(() => {
      const g = __ws.spots.find(s => s.kind === 'gym');
      __ws.openGym(g);
    });
    await page.waitForSelector('.gym-spin-card .gym-ps-logo', { timeout: 10000 });
    await page.waitForFunction(() => {
      const im = document.querySelector('.gym-ps-logo');
      return im && im.complete && im.naturalWidth > 0;
    }, { timeout: 10000 });
    await w(500);
    await page.screenshot({ path: path.join(TMP, L.gym), type: 'png' });
    await page.evaluate(() => { __ws.closeAll(); });
    await w(300);
    await page.evaluate(() => {
      const s = __ws.spots.find(x => x.id === 'shot368-near') || __ws.spots.find(x => x.kind === 'propstop');
      __ws.openPropStop(s);
    });
    await page.waitForSelector('#ps-disc img', { timeout: 10000 });
    await page.waitForFunction(() => {
      const im = document.querySelector('#ps-disc img');
      return im && im.complete && im.naturalWidth > 0;
    }, { timeout: 10000 });
    await w(500);
    await page.screenshot({ path: path.join(TMP, L.spin), type: 'png' });
    console.log('UI', L.key, 'ok');
  }

  await b.close();
  srv.close();

  const r = spawnSync('python3', [path.join(__dirname, 'compose368.py')], {
    encoding: 'utf8',
    env: Object.assign({}, process.env, { T368_RAW: TMP, T368_DEX: DEX })
  });
  process.stdout.write(r.stdout || '');
  if (r.status !== 0) {
    process.stderr.write(r.stderr || '');
    process.exit(r.status || 1);
  }
})().catch(e => { console.error(e); process.exit(2); });
