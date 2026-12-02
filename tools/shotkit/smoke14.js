const puppeteer = require('puppeteer-core');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../game-web');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const fp = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!fs.existsSync(fp)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => { results.push([name, !!ok, detail]); console.log(ok ? 'PASS' : 'FAIL', '-', name, detail ? '· ' + detail : ''); };

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.78,-73.97&mockcloud=ok&nooverpass=1&noweather=1&noradio=1&time=day&weather=clear`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport({ width: 412, height: 915 });
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + '&fresh=1&autologin=1&starter=1');
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 20000 });
  await w(1200);

  // Simulate 60 km/h (16.67 m/s) route: 20 steps of ~42 m (~840 m total)
  const routeRes = await p.evaluate(async () => {
    const startSpots = __ws.spots.map(s => s.id);
    const startCenter = __ws.map.getCenter();
    const startXp = __ws.save.xp;
    const stepLat = 42 / 111320;
    let lat = 40.78;
    const lon = -73.97;
    for (let i = 1; i <= 20; i++) {
      lat += stepLat;
      // 60 km/h = 16.67 m/s
      __ws.onLocation(lat, lon, 6, 16.67, 0, Date.now());
      await new Promise(r => setTimeout(r, 60));
    }
    await new Promise(r => setTimeout(r, 700));
    const endCenter = __ws.map.getCenter();
    const endSpots = __ws.spots.map(s => s.id);
    const heroRect = document.getElementById('hero').getBoundingClientRect();
    const hasSpeedOverlay = !!document.getElementById('speedlock');
    const bagVisible = !document.getElementById('bag-bar').classList.contains('hidden');
    const spawnCount = document.querySelectorAll('.whoop-marker').length;
    const spotsRefreshed = JSON.stringify(startSpots) !== JSON.stringify(endSpots);
    return {
      hasSpeedOverlay,
      bagVisible,
      spawnCount,
      spotsRefreshed,
      movedLatDeg: +(endCenter.lat - startCenter.lat).toFixed(5),
      heroOnScreen: heroRect.width > 0 && heroRect.top > 100 && heroRect.top < 850,
      walkXpM: __ws.save.walkXpM,
      walkPartM: __ws.save.walkPartM,
      km: __ws.save.journal.km,
      xpDelta: __ws.save.xp - startXp
    };
  });
  check('60 km/h route: no speedlock overlay, bag bar visible, spawns active, spots refresh, player/map tracks smoothly',
    !routeRes.hasSpeedOverlay && routeRes.bagVisible && routeRes.spawnCount >= 6 &&
    routeRes.spotsRefreshed && routeRes.movedLatDeg > 0.005 && routeRes.heroOnScreen,
    JSON.stringify(routeRes));
  check('60 km/h route: walking distance rewards (XP/Parts/km) stay blocked above walking speed',
    routeRes.walkXpM === 0 && routeRes.walkPartM === 0 && routeRes.km === 0 && routeRes.xpDelta === 0,
    JSON.stringify({ walkXpM: routeRes.walkXpM, walkPartM: routeRes.walkPartM, km: routeRes.km, xpDelta: routeRes.xpDelta }));

  // Confirm Prop-Stop, Shop, Gym, and Wild Encounter are all playable right after/while moving at 60 km/h (with reach range enabled via any=1 or nearest within 60m)
  const playRes = await p.evaluate(async () => {
    __ws.save.settings.anyDistance = true;
    // Inject another 60 km/h GPS tick right before interactions
    __ws.onLocation(40.788, -73.97, 6, 16.67, 0, Date.now());
    const ps = __ws.spots.find(s => s.kind === 'propstop');
    const sh = __ws.spots.find(s => s.kind === 'shop');
    const gy = __ws.spots.find(s => s.kind === 'gym');
    const sp = __ws.spawns[0];

    __ws.openPropStop(ps);
    await new Promise(r => setTimeout(r, 80));
    const psOpen = !!document.getElementById('ps-disc');
    document.querySelector('[data-close]').click();

    __ws.openShop(sh);
    await new Promise(r => setTimeout(r, 80));
    const shopOpen = !!document.getElementById('shop-bux') && !!document.querySelector('.clerk-card') && /CLOTHING CLERK/.test(document.body.innerText);
    document.querySelector('[data-close]').click();

    __ws.openGym(gy);
    await new Promise(r => setTimeout(r, 80));
    const gymOpen = !!document.getElementById('bg-boss');
    document.querySelector('[data-close]').click();

    __ws.startWildFight(sp);
    for (let i = 0; i < 40 && !__ws.fight; i++) await new Promise(r => setTimeout(r, 60));
    const fightOpen = !!(__ws.fight && !__ws.fight.over);
    if (__ws.fight) __ws.onCmd('flee');
    return { psOpen, shopOpen, gymOpen, fightOpen };
  });
  check('All gameplay interactions (Prop-Stop, Shop, Gym, Wild Battle) work while moving at 60 km/h',
    playRes.psOpen && playRes.shopOpen && playRes.gymOpen && playRes.fightOpen,
    JSON.stringify(playRes));

  // Verify walking speed (~1.4 m/s) STILL awards walking distance/XP normally afterwards
  const walkAfterRes = await p.evaluate(async () => {
    const startXp = __ws.save.xp;
    let lat = 40.788;
    // 550m at ~1.4 m/s via explicit speed=1.4 on 10m-100m steps
    for (let i = 1; i <= 6; i++) {
      lat += 95 / 111320;
      __ws.onLocation(lat, -73.97, 6, 1.4, 0, Date.now());
      await new Promise(r => setTimeout(r, 40));
    }
    return { km: __ws.save.journal.km, walkXpM: __ws.save.walkXpM, xpGain: __ws.save.xp - startXp };
  });
  check('Walking speed (~5 km/h) still earns walking km & XP after riding at 60 km/h',
    walkAfterRes.km > 0.5 && walkAfterRes.xpGain === 12,
    JSON.stringify(walkAfterRes));

  await p.close(); await ctx.close();
  check('no page errors', errs.length === 0, errs.slice(0, 5).join(' | '));
  const failed = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  await b.close(); srv.close();
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
