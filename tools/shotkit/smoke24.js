// Smoke test 24: t201u-t205u new location icons (shop, gym, propstop, battle) + Prop-Stop spin screen + cooldown state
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
  await w(2200);

  // 1. Place one of each of the 4 location kinds visibly in front of the player so all 4 new markers appear clearly in one overworld shot
  const all4 = await p.evaluate(() => {
    const kinds = ['shop', 'gym', 'propstop', 'battle'];
    const baseLat = 40.7812, baseLon = -73.9665;
    const offsets = {
      shop:     [0.00055, -0.00070],
      gym:      [0.00075, -0.00018],
      propstop: [0.00050,  0.00045],
      battle:   [0.00080,  0.00075],
    };
    const picked = {};
    for (const k of kinds) {
      const s = __ws.spots.find(x => x.kind === k);
      if (s) {
        s.lat = baseLat + offsets[k][0];
        s.lon = baseLon + offsets[k][1];
        picked[k] = s.id;
      }
    }
    __ws.renderSpots();
    return picked;
  });
  await w(900);

  const markerStats = await p.evaluate(() => {
    const out = {};
    for (const k of ['shop', 'gym', 'propstop', 'battle']) {
      const el = document.querySelector('.spot-marker.kind-' + k);
      const cv = el && el.querySelector('canvas');
      const r = el && el.getBoundingClientRect();
      // Check non-transparent pixel count on the canvas
      let px = 0;
      if (cv) {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 40) px++;
      }
      out[k] = {
        exists: !!el,
        w: r ? Math.round(r.width) : 0,
        h: r ? Math.round(r.height) : 0,
        opaquePx: px,
        opacity: el ? el.dataset.opacity : null
      };
    }
    return out;
  });
  check('1. All 4 new location markers rendered on overworld with WebP pixels & gym tallest',
    ['shop', 'gym', 'propstop', 'battle'].every(k => markerStats[k].exists && markerStats[k].opaquePx > 600 && markerStats[k].opacity === '1') &&
    markerStats.gym.h > markerStats.battle.h && markerStats.gym.h > markerStats.propstop.h && markerStats.gym.h > markerStats.shop.h,
    JSON.stringify(markerStats));
  await p.screenshot({ path: path.join(DEX_DIR, 't201u_overworld_all4.png') });

  // 2. Cooldown / used Prop-Stop (plus Gym & Battle Field cooldowns) visual state
  const cdCheck = await p.evaluate((picked) => {
    const now = Date.now();
    __ws.save.spinCooldowns[picked.propstop] = now + 8 * 60 * 1000;
    __ws.save.gymCooldowns[picked.gym] = now + 22 * 60 * 1000;
    __ws.save.parkCooldowns[picked.battle] = now + 15 * 60 * 1000;
    __ws.renderSpots();
    const psEl = document.querySelector('.spot-marker.kind-propstop');
    const gymEl = document.querySelector('.spot-marker.kind-gym');
    const shopEl = document.querySelector('.spot-marker.kind-shop');
    const pill = gymEl && gymEl.querySelector('.gym-cd-pill');
    return {
      psCool: !!(psEl && psEl.classList.contains('cooldown') && psEl.dataset.cooling === '1'),
      psFilter: psEl ? getComputedStyle(psEl.querySelector('canvas')).filter : '',
      gymCool: !!(gymEl && gymEl.classList.contains('cooldown')),
      gymPill: pill ? { hidden: pill.classList.contains('hidden'), text: pill.textContent } : null,
      shopStillActive: !!(shopEl && !shopEl.classList.contains('cooldown'))
    };
  }, all4);
  await w(450);
  check('2. Used/cooldown Prop-Stop & Gym/Field show desaturated cooldown visuals while active Store stays vivid',
    cdCheck.psCool && cdCheck.psFilter.includes('grayscale') && cdCheck.gymCool &&
    cdCheck.gymPill && !cdCheck.gymPill.hidden && cdCheck.shopStillActive,
    JSON.stringify(cdCheck));
  await p.screenshot({ path: path.join(DEX_DIR, 't201u_overworld_cooldown.png') });

  // 3. Reset Prop-Stop cooldown, open Prop-Stop spin screen, inspect new propstop-spin.webp & test hub-centered spin
  const spinInit = await p.evaluate((psId) => {
    __ws.save.spinCooldowns = {};
    const ps = __ws.spots.find(x => x.id === psId) || __ws.spots.find(x => x.kind === 'propstop');
    __ws.openPropStop(ps);
    return true;
  }, all4.propstop);
  await w(400);

  const propUi = await p.evaluate(() => {
    const img = document.querySelector('#ps-prop img');
    const prop = document.getElementById('ps-prop');
    const disc = document.getElementById('ps-disc');
    const r0 = prop.getBoundingClientRect();
    return {
      hasImg: !!img,
      src: img ? img.getAttribute('src') : null,
      complete: img ? img.complete : false,
      natW: img ? img.naturalWidth : 0,
      natH: img ? img.naturalHeight : 0,
      cx0: r0.left + r0.width / 2,
      cy0: r0.top + r0.height / 2,
      discRect: disc ? disc.getBoundingClientRect() : null
    };
  });
  await p.screenshot({ path: path.join(DEX_DIR, 't201u_propstop_spin.png') });

  // Fling the prop and check smooth hub-centered rotation + reward/cooldown
  await p.evaluate(() => { __ws.propFling(1.9); });
  await w(180);
  const spinMid = await p.evaluate(() => {
    const prop = document.getElementById('ps-prop');
    const disc = document.getElementById('ps-disc');
    const r1 = prop.getBoundingClientRect();
    return {
      transform: prop.style.transform,
      cx1: r1.left + r1.width / 2,
      cy1: r1.top + r1.height / 2,
      coolingImmediate: disc.classList.contains('cooling')
    };
  });
  check('3. Prop-Stop spin screen loads propstop-spin.webp (360x360) and spins centered on hub without wobble',
    propUi.hasImg && propUi.src === 'img/locations/propstop-spin.webp' &&
    propUi.complete && propUi.natW === 360 && propUi.natH === 360 &&
    /rotate\([^0]/.test(spinMid.transform) &&
    Math.abs(spinMid.cx1 - propUi.cx0) < 1.5 && Math.abs(spinMid.cy1 - propUi.cy0) < 1.5 &&
    spinMid.coolingImmediate,
    JSON.stringify({ propUi: { src: propUi.src, natW: propUi.natW, natH: propUi.natH, cx0: propUi.cx0, cy0: propUi.cy0 }, spinMid }));

  check('4. Zero page errors', errs.length === 0, JSON.stringify(errs));

  await b.close();
  srv.close();
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})();
