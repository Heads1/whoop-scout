// Screenshots for the Item Exchange prototype: map pin next to a clothing store, pick screen, confirm screen. OUT default /workspace/exchange.
const { launch, w } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const OUT = process.env.OUT || '/workspace/exchange';
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const L = await launch();
  try {
    let p = await L.open('&lvl=30');
    const pairs = await p.evaluate(() => {
      const all = []; for (let tx = -9270; tx < -9230; tx++) for (let ty = 6780; ty < 6820; ty++) all.push(...__ws.resolveTileSpots([], tx, ty, true));
      const S = __ws.applyExchanges(__ws.ensureNearbyMerch(all)), ex = S.filter(s => s.kind === 'exchange'), st = S.filter(s => s.kind === 'shop');
      const out = [];
      for (const c of ex) for (const s of st) { const d = Math.hypot((c.lat - s.lat) * 111000, (c.lon - s.lon) * 84000); if (d > 40 && d < 90) out.push({ d, c: { lat: c.lat, lon: c.lon, id: c.id }, s: { lat: s.lat, lon: s.lon, id: s.id } }); }
      return out.sort((a, b) => a.d - b.d).slice(0, 8);
    });
    await p.close();
    let done = false;
    for (const pair of pairs) {
      const mid = { lat: (pair.c.lat + pair.s.lat) / 2 - 0.00025, lon: (pair.c.lon + pair.s.lon) / 2 };
      p = await L.open('&lvl=30', { mock: mid.lat.toFixed(6) + ',' + mid.lon.toFixed(6), settle: 4000 });
      await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 }); await w(2500);
      const vis = await p.evaluate(ids => ids.map(id => { const m = __ws.markers.get(id); if (!m) return null; const r = m.getElement().getBoundingClientRect(); return { id, x: Math.round(r.left), y: Math.round(r.top), k: m.getElement().className }; }), [pair.c.id, pair.s.id]);
      console.log('try', pair.d.toFixed(0), JSON.stringify(vis));
      if (vis.every(v => v && v.x > 10 && v.x < 380 && v.y > 120 && v.y < 800) && /kind-exchange/.test(vis[0].k) && /kind-shop/.test(vis[1].k)) {
        await p.screenshot({ path: path.join(OUT, '01_map_exchange_and_store.png') });
        done = true; break;
      }
      await p.close();
    }
    if (!done) throw new Error('no visible pair');
    await p.evaluate(() => { const S = __ws.save; S.bux = 12500; Object.assign(S.items, { lipo: 400, glue: 6, iron: 2, vtx: 1, props: 3, beacon: 1, stick: 1, sciencewall: 0, giftcard: 1, karen: 1 }); });
    const exId = await p.evaluate(() => { const s = __ws.spots.find(x => x.kind === 'exchange'); return s && s.id; });
    await p.evaluate(id => __ws.markers.get(id).getElement().click(), exId); await w(1500);
    if (!(await p.evaluate(() => !!document.getElementById('xch-grid')))) { await p.evaluate(() => { __ws.closeAll(); __ws.openExchange({ id: 'x' }); }); await w(800); }
    await p.screenshot({ path: path.join(OUT, '02_exchange_pick.png') });
    await p.evaluate(() => { __ws.openExchangeQty('lipo', () => {}); const i = document.getElementById('xch-qty'); i.value = '25'; i.dispatchEvent(new Event('input', { bubbles: true })); }); await w(500);
    await p.screenshot({ path: path.join(OUT, '03_exchange_confirm.png') });
    console.log('errs', JSON.stringify(L.errs));
  } finally { await L.close(); }
})();
