// Smoke test 25: t206 clustered spawns (3/4 patches + singles, count parity, spacing, no dupes, forward tip bias, 1 vib/patch, shop bag UI)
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

  await p.goto(BASE + '&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=25&bux=50000&time=day&weather=clear', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => {
    return window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0 &&
      __ws.map.isStyleLoaded && __ws.map.isStyleLoaded();
  }, { timeout: 30000 });
  await w(1800);

  // 1. Sample clustered world distribution, parity, spacing, patch radius, zero duplicate species (Lv25 & Lv1)
  const distStats = await p.evaluate(() => {
    const haversine = (a, b) => {
      const R = 6371000;
      const dLat = (b.lat - a.lat) * Math.PI / 180, dLon = (b.lon - a.lon) * Math.PI / 180;
      const la1 = a.lat * Math.PI / 180, la2 = b.lat * Math.PI / 180;
      return 2 * R * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2));
    };
    const poiSpots = __ws.spots.filter(s => ['propstop', 'gym', 'battle', 'shop'].includes(s.kind));

    // Determinism check
    const d1 = __ws.computeSpawns({ timeOfDay: 'day', weather: 'clear', windy: false, ignoreBeacon: true });
    const d2 = __ws.computeSpawns({ timeOfDay: 'day', weather: 'clear', windy: false, ignoreBeacon: true });
    const detOk = d1.length === d2.length && d1.every((x, i) => x.key === d2[i].key && x.mon === d2[i].mon && x.lat === d2[i].lat && x.patchId === d2[i].patchId);

    const N = 120;
    let worldTotal = 0, poiTotal = 0, singles = 0, p3 = 0, p4 = 0;
    let minDroneSep = Infinity, minPoiSep = Infinity, maxPatchR = 0;
    let dupSpeciesPatches = 0;

    for (let k = 0; k < N; k++) {
      const pos = { lat: 40.70 + (k % 12) * 0.015, lon: -74.02 + Math.floor(k / 12) * 0.018 };
      const list = __ws.computeSpawns({ timeOfDay: 'day', weather: 'clear', windy: false, ignoreBeacon: true }, pos);
      const world = list.filter(x => !x.isPoiSpawn && !x.isBeacon);
      const pois = list.filter(x => x.isPoiSpawn);
      worldTotal += world.length;
      poiTotal += pois.length;

      const byPatch = new Map();
      for (const sp of world) {
        if (!sp.patchId) {
          singles++;
        } else {
          if (!byPatch.has(sp.patchId)) byPatch.set(sp.patchId, []);
          byPatch.get(sp.patchId).push(sp);
          if (sp.patchCenter) {
            const pr = haversine(sp, sp.patchCenter);
            if (pr > maxPatchR) maxPatchR = pr;
          }
        }
      }
      for (const [, mems] of byPatch) {
        if (mems.length === 3) p3++;
        else if (mems.length === 4) p4++;
        const uniq = new Set(mems.map(m => m.mon));
        if (uniq.size !== mems.length) dupSpeciesPatches++;
      }
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const d = haversine(list[i], list[j]);
          if (d < minDroneSep) minDroneSep = d;
        }
        for (const s of poiSpots) {
          const d = haversine(list[i], s);
          if (d < minPoiSep) minPoiSep = d;
        }
      }
    }

    // Also verify Lv.1 gated substitution inside patches preserves zero duplicate species
    const savedLvl = __ws.save.level;
    __ws.save.level = 1;
    let lv1Dupes = 0, lv1Patches = 0;
    for (let k = 0; k < 40; k++) {
      const pos = { lat: 40.72 + (k % 8) * 0.014, lon: -74.00 + Math.floor(k / 8) * 0.016 };
      const world = __ws.computeSpawns({ timeOfDay: 'day', weather: 'clear', windy: false, ignoreBeacon: true }, pos).filter(x => !x.isPoiSpawn);
      const byP = new Map();
      for (const sp of world) if (sp.patchId) { if (!byP.has(sp.patchId)) byP.set(sp.patchId, []); byP.get(sp.patchId).push(sp); }
      for (const [, mems] of byP) {
        lv1Patches++;
        if (new Set(mems.map(m => m.mon)).size !== mems.length) lv1Dupes++;
      }
    }
    __ws.save.level = savedLvl;

    const avgWorld = worldTotal / N;
    const patchDrones = p3 * 3 + p4 * 4;
    return {
      detOk, N,
      avgWorld: Number(avgWorld.toFixed(3)),
      perCell: Number((avgWorld / 49).toFixed(4)),
      avgPoi: Number((poiTotal / N).toFixed(3)),
      singles, p3, p4,
      patchSharePct: Number(((patchDrones / Math.max(1, worldTotal)) * 100).toFixed(1)),
      singleSharePct: Number(((singles / Math.max(1, worldTotal)) * 100).toFixed(1)),
      minDroneSep: Number(minDroneSep.toFixed(2)),
      minPoiSep: minPoiSep === Infinity ? 999 : Number(minPoiSep.toFixed(2)),
      maxPatchR: Number(maxPatchR.toFixed(2)),
      dupSpeciesPatches,
      lv1Patches, lv1Dupes
    };
  });
  check('1. Clustered spawns: 3s/4s + singles, avg ~8.0/grid (t324u +19%), >=24m drone & >=28m POI buffers, <=60m patch radius, 0 duplicate species (Lv25 & Lv1)',
    distStats.detOk && distStats.p3 > 0 && distStats.p4 > 0 && distStats.singles > 0 &&
    distStats.avgWorld >= 6.9 && distStats.avgWorld <= 9.2 &&
    distStats.minDroneSep >= 23.9 && distStats.minPoiSep >= 27.9 && distStats.maxPatchR <= 62 &&
    distStats.dupSpeciesPatches === 0 && distStats.lv1Patches > 0 && distStats.lv1Dupes === 0,
    JSON.stringify(distStats));

  // 2. Forward tip detection bias (heading North vs South) + shared world invariance + single vibration per patch
  const fwdAndVib = await p.evaluate(async () => {
    const base = { lat: 40.7812, lon: -73.9665 };
    const off = (dE, dN) => ({ lat: base.lat + dN / 111320, lon: base.lon + dE / (111320 * Math.cos(base.lat * Math.PI / 180)) });

    // Walk North (two GPS fixes moving north) -> travelBearing ~ 0 deg
    __ws.onLocation(base.lat - 0.00025, base.lon, 5, 1.8, 0, Date.now() - 2000);
    __ws.onLocation(base.lat, base.lon, 5, 1.8, 0, Date.now());
    const brgN = __ws.activeDetectBearing();

    const aheadPt = off(0, 250);   // 250m North (ahead of 60m tip!)
    const behindPt = off(0, -210); // 210m South (behind player)
    const detAheadN = __ws.isSpawnDetected(aheadPt, base, brgN, false);
    const detBehindN = __ws.isSpawnDetected(behindPt, base, brgN, false);

    // Reverse heading South -> shared world coords unchanged, detection flips South!
    const detAheadS = __ws.isSpawnDetected(aheadPt, base, 180, false);
    const detBehindS = __ws.isSpawnDetected(behindPt, base, 180, false);

    // Single vibration per patch test: inject a patch of 4 ahead & a lone single far away, then step closer
    const v0 = __ws.vibrateCount;
    const pCenter = off(0, 255);
    const patchSpawns = [0, 1, 2, 3].map(i => {
      const a = (i * Math.PI) / 2;
      const pt = { lat: pCenter.lat + (Math.sin(a) * 28) / 111320, lon: pCenter.lon + (Math.cos(a) * 28) / (111320 * Math.cos(pCenter.lat * Math.PI / 180)) };
      return {
        key: 'testpatch:' + i, lat: pt.lat, lon: pt.lon, rarity: 'common', species: 'Test ' + i,
        mon: i + 1, worldMon: i + 1, substituted: false, sex: 'm', ivs: [10, 10, 10], lvlOff: 0,
        seed: 100 + i, patchId: 'patch:test:ahead', patchSize: 4, patchCenter: pCenter,
        spawnContext: { timeOfDay: 'day', weather: 'clear', windy: false }
      };
    });
    // Temporarily put all 4 outside detection first, then walk 30m North so the patch enters forward detection
    const farSouth = off(0, -350);
    __ws.onLocation(farSouth.lat + 0.0002, farSouth.lon, 5, 1.8, 0, Date.now() - 1000);
    __ws.onLocation(farSouth.lat, farSouth.lon, 5, 1.8, 0, Date.now());
    const savedCompute = __ws.spawns;
    // Inject into live spawns array cleanly after moving North to base
    __ws.spawns.splice(0, __ws.spawns.length, ...patchSpawns);
    __ws.renderSpawns(); // none detected yet from farSouth
    const visBefore = document.querySelectorAll('.whoop-marker').length;
    const vBeforePatch = __ws.vibrateCount;

    // Wait >360ms for debounce, then walk North to base -> patch of 4 enters tip detection together
    await new Promise(r => setTimeout(r, 400));
    __ws.onLocation(base.lat - 0.0002, base.lon, 5, 1.8, 0, Date.now() - 800);
    // Re-inject patchSpawns if cell changed during onLocation
    const curKeys = new Set(__ws.spawns.map(x => x.key));
    if (!curKeys.has('testpatch:0')) { __ws.spawns.splice(0, __ws.spawns.length, ...patchSpawns); __ws.renderSpawns(); }
    const visPatch = document.querySelectorAll('.whoop-marker').length;
    const vAfterPatch = __ws.vibrateCount;

    // Now add a lone single drone entering detection after debounce -> +1 vibration
    await new Promise(r => setTimeout(r, 400));
    const singleSp = {
      key: 'testsingle:0', lat: off(35, 120).lat, lon: off(35, 120).lon, rarity: 'common', species: 'Lone',
      mon: 5, worldMon: 5, substituted: false, sex: 'm', ivs: [10, 10, 10], lvlOff: 0,
      seed: 999, patchId: null, patchSize: 1, patchCenter: null,
      spawnContext: { timeOfDay: 'day', weather: 'clear', windy: false }
    };
    __ws.spawns.push(singleSp);
    __ws.renderSpawns();
    const vAfterSingle = __ws.vibrateCount;

    return {
      brgN: Math.round(brgN),
      detAheadN, detBehindN, detAheadS, detBehindS,
      visBefore, visPatch,
      vibPatchDelta: vAfterPatch - vBeforePatch,
      vibSingleDelta: vAfterSingle - vAfterPatch
    };
  });
  check('2. Forward tip detection bias (250m ahead detected, 210m behind hidden, flips on reverse) + 1 vibration per patch + 1 per single',
    fwdAndVib.detAheadN && !fwdAndVib.detBehindN && !fwdAndVib.detAheadS && fwdAndVib.detBehindS &&
    fwdAndVib.visBefore === 0 && fwdAndVib.visPatch === 4 &&
    fwdAndVib.vibPatchDelta === 1 && fwdAndVib.vibSingleDelta === 1,
    JSON.stringify(fwdAndVib));

  // 3. Position a crisp 4-drone mixed patch near the leading edge of the player's circle and capture t206_clusters.png
  await p.evaluate(() => {
    const base = { lat: 40.7812, lon: -73.9665 };
    const off = (dE, dN) => ({ lat: base.lat + dN / 111320, lon: base.lon + dE / (111320 * Math.cos(base.lat * Math.PI / 180)) });
    __ws.onLocation(base.lat - 0.0002, base.lon, 5, 1.8, 0, Date.now() - 800);
    __ws.onLocation(base.lat, base.lon, 5, 1.8, 0, Date.now());
    const pCenter = off(0, 72); // right at leading edge of 60m circle ahead of player!
    const offsets = [[0, 0], [-30, 26], [30, 24], [-4, 48]];
    const mons = [1, 4, 7, 10];
    const patch = offsets.map(([dx, dy], i) => {
      const pt = off(dx, 72 + dy);
      const m = __ws.MON.find(x => x.num === mons[i]) || __ws.MON[i];
      return {
        key: 'shotpatch:' + i, lat: pt.lat, lon: pt.lon, rarity: m.rarity, species: m.name,
        mon: m.num, worldMon: m.num, substituted: false, sex: 'm', ivs: [10, 10, 10], lvlOff: 0,
        seed: 700 + i, patchId: 'patch:shot:ahead', patchSize: 4, patchCenter: pCenter,
        spawnContext: { timeOfDay: 'day', weather: 'clear', windy: false }
      };
    });
    __ws.spawns.splice(0, __ws.spawns.length, ...patch);
    __ws.renderSpawns();
    __ws.map.jumpTo({ center: [base.lon, base.lat], bearing: 0, pitch: 62, zoom: 17.4 });
  });
  await w(900);
  await p.screenshot({ path: path.join(DEX_DIR, 't206_clusters.png') });

  // 4. Shop backpack upgrade item checks (mid tier & max sold out) + screenshots
  const shopMid = await p.evaluate(() => {
    __ws.save.level = 30;
    __ws.save.bux = 25000;
    __ws.save.droneBag = { owned: true, cap: 105 };
    __ws.syncBagGear(__ws.save);
    const shop = __ws.spots.find(s => s.kind === 'shop') || __ws.spots[0];
    __ws.openShop(shop);
    const row = document.getElementById('shop-bag-row');
    const txt = row ? row.innerText.replace(/\s+/g, ' ').trim() : '';
    const hasTiersBtn = !!(row && row.querySelector('[data-open-tiers]'));
    return { txt, hasTiersBtn, hasTierCount: /TIER\s+\d+\/18|18\s+Tiers|of\s+18/i.test(txt) };
  });
  await w(450);
  await p.screenshot({ path: path.join(DEX_DIR, 't206_shop_mid.png') });
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await w(150);

  const shopMax = await p.evaluate(() => {
    __ws.save.level = 90;
    __ws.save.droneBag = { owned: true, cap: 525 };
    __ws.syncBagGear(__ws.save);
    const shop = __ws.spots.find(s => s.kind === 'shop') || __ws.spots[0];
    __ws.openShop(shop);
    const row = document.getElementById('shop-bag-row');
    const txt = row ? row.innerText.replace(/\s+/g, ' ').trim() : '';
    const hasBtn = !!(row && row.querySelector('button'));
    return { txt, hasBtn, hasSoldOut: /sold out/i.test(txt), hasTierCount: /TIER\s+\d+\/18|All\s+18|All\s+Tiers|of\s+18/i.test(txt) };
  });
  await w(450);
  await p.screenshot({ path: path.join(DEX_DIR, 't206_shop_max.png') });

  check('3. Shop backpack item hides tier count/progress at mid tier & shows only "Sold out" with no extra option at max tier',
    !shopMid.hasTiersBtn && !shopMid.hasTierCount &&
    shopMax.hasSoldOut && !shopMax.hasBtn && !shopMax.hasTierCount,
    JSON.stringify({ shopMid, shopMax }));

  check('4. Zero page errors', errs.length === 0, JSON.stringify(errs));

  await b.close();
  srv.close();
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})();
