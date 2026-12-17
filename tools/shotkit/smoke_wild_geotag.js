// Smoke: wild catch geotag. A wild-caught drone's location line on the drone details page shows the city and state
// it was caught in ("Tulsa, OK") instead of the nearby spot name; shop drones (GoodBang, Whoop Casino) keep the shop name.
// Uses the real reverse geocoder (needs network). Screenshots: OUT (default /workspace/geotag-shots).
const { launch, check, w } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const OUT = process.env.OUT || '/workspace/geotag-shots';
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
const TULSA = { lat: 36.1540, lon: -95.9928 };
const placeText = p => p.evaluate(() => { const e = document.getElementById('dd-place'); return e ? { t: e.textContent, row: e.parentElement.textContent } : null; });
const openDetail = (p, id) => p.evaluate(async id => { __ws.closeAll(); __ws.openDroneDetail(__ws.save.drones.find(d => d.id === id)); await new Promise(r => setTimeout(r, 700)); }, id);
(async () => {
  const L = await launch();
  try {
    const p = await L.open('&lvl=30', { mock: TULSA.lat + ',' + TULSA.lon, settle: 2500 });
    await p.evaluate(() => { try { localStorage.removeItem('ws.geoCache.v1'); } catch (e) {} });
    // 1. Real wild catch next to a "Prop Stop" spot: fight, win, buy.
    const caught = await p.evaluate(async (T) => {
      __ws.closeAll();
      __ws.spots.push({ id: 'geo-test-propstop', kind: 'propstop', lat: T.lat + 0.0001, lon: T.lon + 0.0001, label: 'Prop Stop' });
      const base = __ws.spawns.find(s => s.mon && !s.evolved) || __ws.spawns[0];
      const s0 = Object.assign({}, base, { mon: 2, sex: 'm', shiny: false, evolved: false, rarity: 'common', key: 'geo-test-wild', lat: T.lat, lon: T.lon });
      __ws.save.bux = 999999;
      __ws.startWildFight(s0);
      for (let i = 0; i < 60 && !(__ws.fight && __ws.fight.enemy); i++) await new Promise(r => setTimeout(r, 200));
      await new Promise(r => setTimeout(r, 1500));
      __ws.winFight();
      for (let i = 0; i < 40 && !document.getElementById('buy-btn'); i++) await new Promise(r => setTimeout(r, 200));
      const btn = document.getElementById('buy-btn'); if (!btn) return { nobtn: true };
      const t0 = performance.now(); btn.click(); const clickMs = performance.now() - t0;
      const d = __ws.save.drones.find(x => x.id === 'd-geo-test-wild');
      return d ? { clickMs, place: d.caughtPlace, lat: d.caughtLat, lon: d.caughtLon, geo: d.caughtGeo || null } : { nod: true };
    }, TULSA);
    wrap('wild buy saves the catch point and keeps the old place text (no wait on the lookup)', caught && caught.place === 'Prop Stop' && caught.lat === TULSA.lat && caught.lon === TULSA.lon && !caught.geo && caught.clickMs < 500, JSON.stringify(caught));
    const geo = await p.evaluate(async () => { for (let i = 0; i < 60; i++) { const d = __ws.save.drones.find(x => x.id === 'd-geo-test-wild'); if (d && d.caughtGeo) return d.caughtGeo; await new Promise(r => setTimeout(r, 250)); } return null; });
    wrap('city/state resolved in the background and saved on the drone', geo === 'Tulsa, OK', geo);
    // the first catch of a species shows the DroneDex reveal: tap through it like a player
    for (let i = 0; i < 10 && await p.evaluate(() => !!document.getElementById('dex-reveal')); i++) { await p.mouse.click(206, 700); await w(700); }
    wrap('DroneDex reveal tapped away', await p.evaluate(() => !document.getElementById('dex-reveal')), '');
    await w(800);
    await openDetail(p, 'd-geo-test-wild');
    const pt = await placeText(p);
    wrap('wild drone details: location line shows "Tulsa, OK" (not the spot name)', pt && pt.t === 'Tulsa, OK' && !/Prop Stop|Bando|undefined/.test(pt.row), JSON.stringify(pt));
    await p.evaluate(() => { const e = document.getElementById('dd-place'); if (e) e.closest('.dd-details').scrollIntoView({ block: 'center' }); });
    await w(400);
    await p.screenshot({ path: path.join(OUT, 'wild_geotag_detail.png') });
    const saved = await p.evaluate(() => { const raw = JSON.stringify(__ws.save); return raw.includes('"caughtGeo":"Tulsa, OK"'); });
    wrap('caughtGeo is in the save', saved, '');

    // 2. Shop drones keep the shop name.
    await p.evaluate(() => {
      const src = __ws.save.drones.find(x => x.id === 'd-geo-test-wild');
      const mk = (id, origin, place) => { const d = JSON.parse(JSON.stringify(src)); d.id = id; d.origin = origin; d.caughtPlace = place; delete d.caughtLat; delete d.caughtLon; delete d.caughtGeo; __ws.save.drones.push(d); };
      mk('d-gb-geo-test', 'GoodBang', 'GoodBang (from China)');
      mk('d-casino-geo-test', 'Whoop Casino', 'Whoop Casino');
    });
    for (const [id, want, shot] of [['d-gb-geo-test', 'GoodBang (from China)', 'shop_goodbang_detail.png'], ['d-casino-geo-test', 'Whoop Casino', 'shop_casino_detail.png']]) {
      await openDetail(p, id); await w(1800);
      const t = await placeText(p);
      const d = await p.evaluate(id => { const d = __ws.save.drones.find(x => x.id === id); return { geo: d.caughtGeo || null, lat: d.caughtLat == null ? null : d.caughtLat }; }, id);
      wrap(id + ': shop drone still shows the shop name, nothing added to the save', t && t.t === want && !d.geo && d.lat == null, JSON.stringify({ t, d }));
      await p.evaluate(() => { const e = document.getElementById('dd-place'); if (e) e.closest('.dd-details').scrollIntoView({ block: 'center' }); });
      await w(300);
      if (shot === 'shop_goodbang_detail.png') await p.screenshot({ path: path.join(OUT, shot) });
    }

    // 3. A wild drone caught before geotags (no saved point, world-cell spawn id) is filled in from its id.
    await p.evaluate(() => {
      const src = __ws.save.drones.find(x => x.id === 'd-geo-test-wild');
      const d = JSON.parse(JSON.stringify(src)); d.id = 'd--59995-30128-123456-day|clear-0'; d.caughtPlace = 'Bando'; delete d.caughtLat; delete d.caughtLon; delete d.caughtGeo; __ws.save.drones.push(d);
    });
    await openDetail(p, 'd--59995-30128-123456-day|clear-0'); await w(800);
    const old = await placeText(p);
    const oldSaved = await p.evaluate(() => (__ws.save.drones.find(x => x.id === 'd--59995-30128-123456-day|clear-0') || {}).caughtGeo || null);
    wrap('older wild drone (from its spawn id) shows "Tulsa, OK" and saves it', old && old.t === 'Tulsa, OK' && oldSaved === 'Tulsa, OK', JSON.stringify({ old, oldSaved }));

    // 4. Offline: the old place text stays, no "undefined", no errors; back online it fills in on the next view.
    await p.evaluate(() => {
      const src = __ws.save.drones.find(x => x.id === 'd-geo-test-wild');
      const d = JSON.parse(JSON.stringify(src)); d.id = 'd-geo-test-okc'; d.caughtPlace = 'Bando'; d.caughtLat = 35.4676; d.caughtLon = -97.5164; delete d.caughtGeo; __ws.save.drones.push(d);
      if (typeof __ws.persist === 'function') __ws.persist(); else __ws.setDemoEnv(null, null);   // save it so the reload below still has it
    });
    await p.setOfflineMode(true);
    await openDetail(p, 'd-geo-test-okc'); await w(2500);
    const off = await placeText(p);
    wrap('offline: wild drone keeps its old place text (no "undefined")', off && off.t === 'Bando' && !/undefined|null/.test(off.row), JSON.stringify(off));
    await p.setOfflineMode(false);
    // A new page load clears the in-memory retry timer; reopen there.
    const p2 = await L.open('&lvl=30', { mock: TULSA.lat + ',' + TULSA.lon, settle: 2000, fresh: false });
    await p2.evaluate(() => { const d = __ws.save.drones.find(x => x.id === 'd-geo-test-okc'); return !!d; }).then(ok => wrap('save kept the test drones across reload', ok, ''));
    await openDetail(p2, 'd-geo-test-okc');
    let on = null;
    for (let i = 0; i < 40; i++) { on = await placeText(p2); if (on && on.t !== 'Bando') break; await w(250); }
    wrap('back online: the open details line updates to the city', on && on.t === 'Oklahoma City, OK', JSON.stringify(on));
    await openDetail(p2, 'd-geo-test-wild');
    const again = await placeText(p2);
    wrap('after reload the Tulsa drone still shows "Tulsa, OK"', again && again.t === 'Tulsa, OK', JSON.stringify(again));
    await p2.close();
    await p.close();
    wrap('no page errors', !L.errs.length, JSON.stringify(L.errs.slice(0, 5)));
  } finally { await L.close(); }
  console.log(fails ? fails + ' FAILED' : 'all passed');
  process.exit(fails ? 1 : 0);
})();
