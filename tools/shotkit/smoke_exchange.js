// Smoke: Item Exchange (sell-only, multi-sell). Price table covers every bag item (exact final table), Community Field -> Exchange conversion is
// stable and leaves the other gyms alone, and the sell flow with REAL touch taps (ghost-click guard): pick -> quantity pop-up
// (number box, -/+/Max) -> confirm. Covers selling a quantity, clamping/validation (0, negative, decimal, empty, over the stack),
// a big stack (400 LiPo), Cancel / tap-outside, a double confirm paying once, overselling, and reload.
const { launch, check, w } = require('./xmas_smoke_lib');
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
const FINAL = { lipo: 100, glue: 150, iron: 1400, vtx: 1500, props: 1500, beacon: 2250, stick: 2500, sciencewall: 2500, giftcard: 3000, karen: 4000 };
const center = async (p, sel) => { await p.evaluate(s => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center' }); }, sel); await w(150); return p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel); };
const touch = async (p, sel) => { const c = await center(p, sel); if (!c) throw new Error('missing ' + sel); await p.touchscreen.tap(c.x, c.y); await w(350); };
const view = p => p.evaluate(() => ({ bux: __ws.save.bux, items: JSON.parse(JSON.stringify(__ws.save.items)), modal: !!document.getElementById('xch-modal'), qty: (document.getElementById('xch-qty') || {}).value, total: ((document.getElementById('xch-total') || {}).textContent || '').trim(), sellOff: (document.getElementById('xch-sell') || {}).disabled, tiles: [...document.querySelectorAll('[data-xch]')].map(t => t.dataset.xch) }));
const setVal = (p, v) => p.evaluate(v => { const i = document.getElementById('xch-qty'); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, v);
const blur = p => p.evaluate(() => { const i = document.getElementById('xch-qty'); i.dispatchEvent(new Event('change', { bubbles: true })); i.blur(); });
const open = (p, items, bux) => p.evaluate((items, bux) => { const S = __ws.save; S.bux = bux; for (const k of Object.keys(WS_DATA.ITEMS)) S.items[k] = 0; Object.assign(S.items, items); __ws.closeAll(); __ws.openExchange({ id: 'x' }); }, items, bux);
(async () => {
  const L = await launch();
  try {
    const p = await L.open('&lvl=30');
    await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); await w(500);
    // ---- price table
    const pt = await p.evaluate(() => { const D = WS_DATA, keys = Object.keys(D.ITEMS); return { keys, prices: keys.map(k => [k, __ws.exchangePrice(k), D.ITEMS[k].rarity]) }; });
    wrap('every bag item has a positive whole $H price', pt.prices.every(([, v]) => Number.isInteger(v) && v > 0), JSON.stringify(pt.prices));
    wrap('price table is exactly the final table (one table: WS_DATA.EXCHANGE.prices)', pt.keys.length === Object.keys(FINAL).length && pt.prices.every(([k, v]) => FINAL[k] === v), JSON.stringify(pt.prices));
    const rank = { common: 0, uncommon: 1, rare: 2, ultra: 3 };
    wrap('a rarer tier never sells for less than a commoner tier', pt.prices.every(([, a, ra]) => pt.prices.every(([, b, rb]) => !(rank[ra] < rank[rb]) || a < b)), '');
    wrap('unknown item id has no price', await p.evaluate(() => __ws.exchangePrice('nope') === 0 && __ws.exchangePrice('__proto__') === 0), '');
    // ---- placement: about 1 in 4 small Community Fields ('battle') become Exchanges; big Community Gyms never convert
    const pl = await p.evaluate(() => {
      const all = []; for (let tx = -9270; tx < -9230; tx++) for (let ty = 6780; ty < 6820; ty++) all.push(...__ws.resolveTileSpots([], tx, ty, true));
      const fields = all.filter(s => s.kind === 'battle');
      const a = __ws.applyExchanges(JSON.parse(JSON.stringify(fields))), b = __ws.applyExchanges(JSON.parse(JSON.stringify(fields)));
      const ex = a.filter(s => s.kind === 'exchange');
      const allAfter = __ws.applyExchanges(JSON.parse(JSON.stringify(all)));
      const gymsBefore = all.filter(s => s.kind === 'gym'), gymsAfter = allAfter.filter(s => s.kind === 'gym');
      // the real map path (buildTileUnion -> finishSpots pipeline used by the map)
      const { tx, ty } = __ws.spotTileOf(40.7812, -73.9665);
      const c = {}; c[__ws.spotTileOf(40.7812, -73.9665).tx] = 1;
      const gymIds = new Set(gymsBefore.map(g => g.id));
      return { n: fields.length, ex: ex.length, same: JSON.stringify(a) === JSON.stringify(b), labels: [...new Set(ex.map(s => s.label))],
        stillFields: a.filter(s => s.kind === 'battle').length,
        gyms: gymsBefore.length, gymsAfter: gymsAfter.length, gymsSame: JSON.stringify(gymsBefore) === JSON.stringify(gymsAfter),
        fromGym: allAfter.filter(s => s.kind === 'exchange' && gymIds.has(s.id)).length,
        fromField: allAfter.filter(s => s.kind === 'exchange').every(s => fields.some(f => f.id === s.id)),
        bandos: all.filter(s => s.kind === 'bando').length, bandosAfter: allAfter.filter(s => s.kind === 'bando').length,
        mapEx: (__ws.spots || []).filter(s => s.kind === 'exchange').length, mapGyms: (__ws.spots || []).filter(s => s.kind === 'gym').length, mapFields: (__ws.spots || []).filter(s => s.kind === 'battle').length };
    });
    wrap('about 1 in 4 Community Fields become an Item Exchange (15-35%)', pl.ex / pl.n > 0.15 && pl.ex / pl.n < 0.35, pl.ex + '/' + pl.n);
    wrap('placement is deterministic, rest stay fields, every Exchange was a field', pl.same && pl.stillFields === pl.n - pl.ex && pl.fromField && pl.labels.join() === 'Item Exchange', JSON.stringify(pl));
    wrap('big Community Gyms never convert (same count, same data)', pl.gyms > 0 && pl.gymsAfter === pl.gyms && pl.gymsSame && pl.fromGym === 0, JSON.stringify({ gyms: pl.gyms, after: pl.gymsAfter, same: pl.gymsSame, fromGym: pl.fromGym }));
    wrap('Bandos never convert', pl.bandos === pl.bandosAfter, pl.bandos + ' -> ' + pl.bandosAfter);
    wrap('live map has Exchanges and still has gyms and fields', pl.mapEx > 0 && pl.mapGyms > 0 && pl.mapFields > 0, JSON.stringify({ ex: pl.mapEx, gyms: pl.mapGyms, fields: pl.mapFields }));
    // ---- cluster rule: at most one Exchange per cluster of Community Fields (EXCHANGE.clusterM, provisional 500 m)
    const cl = await p.evaluate(() => {
      const D = WS_DATA, R = D.EXCHANGE.clusterM, keep = R;
      const __h = o => { let h = 2166136261 >>> 0; const str = String(o.id) + '|item-exchange-cluster'; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
      const mk = () => { const all = []; for (let tx = -9270; tx < -9230; tx++) for (let ty = 6780; ty < 6820; ty++) all.push(...__ws.resolveTileSpots([], tx, ty, true)); return all; };
      const dm = (a, b) => Math.hypot((a.lat - b.lat) * 111320, (a.lon - b.lon) * 111320 * Math.cos(a.lat * Math.PI / 180));
      const clusters = (fields, r) => { const n = fields.length, par = fields.map((_, i) => i); const f = i => { while (par[i] !== i) i = par[i]; return i; };
        if (r > 0) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (dm(fields[i], fields[j]) <= r) par[f(j)] = f(i);
        const size = {}; for (let i = 0; i < n; i++) size[f(i)] = (size[f(i)] || 0) + 1; return { root: i => f(i), size }; };
      D.EXCHANGE.clusterM = 0; const before = __ws.applyExchanges(mk());
      D.EXCHANGE.clusterM = keep; const after = __ws.applyExchanges(mk()), again = __ws.applyExchanges(mk());
      const fields = before.filter(s => s.kind === 'battle' || s.kind === 'exchange');
      const C = clusters(fields, R);
      const exB = new Set(before.filter(s => s.kind === 'exchange').map(s => s.id)), exA = new Set(after.filter(s => s.kind === 'exchange').map(s => s.id));
      const per = {}; fields.forEach((s, i) => { if (exA.has(s.id)) { const r = C.root(i); per[r] = (per[r] || 0) + 1; } });
      let viol = 0, multi = 0; for (const r in C.size) if (C.size[r] > 1) { multi++; if ((per[r] || 0) > 1) viol++; }
      // removed ones were eligible; kept ones were eligible; a field outside any cluster is unchanged
      let outsideChanged = 0; fields.forEach((s, i) => { if (C.size[C.root(i)] < 2 && exB.has(s.id) !== exA.has(s.id)) outsideChanged++; });
      const subset = [...exA].every(id => exB.has(id));
      // lowest hash kept in each multi-Exchange cluster
      let lowestOk = true; const byRoot = {}; fields.forEach((s, i) => { if (exB.has(s.id)) { const r = C.root(i); (byRoot[r] = byRoot[r] || []).push(s); } });
      for (const r in byRoot) if (C.size[r] > 1 && byRoot[r].length > 1) { const want = byRoot[r].slice().sort((a, b) => (__h(a) - __h(b)) || String(a.id).localeCompare(String(b.id)))[0]; if (!exA.has(want.id)) lowestOk = false; }
      // synthetic: 3 eligible fields close together + 1 eligible field far away
      const elig = []; for (let n = 0; n < 4000 && elig.length < 4; n++) if (__ws.isExchangeId('syn-' + n)) elig.push('syn-' + n);
      const o = { lat: 40.78, lon: -73.96 }, dLat = m => m / 111320;
      const syn = [{ id: elig[0], d: 0 }, { id: elig[1], d: 150 }, { id: elig[2], d: 300 }, { id: elig[3], d: 3000 }].map(x => ({ id: x.id, kind: 'battle', lat: o.lat + dLat(x.d), lon: o.lon, label: 'Community Field' }));
      const synAfter = __ws.applyExchanges(syn.map(s => Object.assign({}, s)));
      const synAfter2 = __ws.applyExchanges(syn.slice().reverse().map(s => Object.assign({}, s)));
      const synEx = synAfter.filter(s => s.kind === 'exchange').map(s => s.id);
      const wantSyn = [elig[0], elig[1], elig[2]].slice().sort((a, b) => (__h({ id: a }) - __h({ id: b })) || a.localeCompare(b))[0];
      return { R, before: exB.size, after: exA.size, clusters: multi, viol, outsideChanged, subset, lowestOk, deterministic: JSON.stringify(after) === JSON.stringify(again),
        synEx, wantSyn, farKept: synEx.includes(elig[3]), synOrderFree: JSON.stringify(synEx.slice().sort()) === JSON.stringify(synAfter2.filter(s => s.kind === 'exchange').map(s => s.id).sort()) };
    });
    wrap('cluster distance constant is set (provisional 500 m)', cl.R === 500, cl.R);
    wrap('cluster rule: no cluster of Community Fields has more than one Exchange', cl.clusters > 0 && cl.viol === 0, JSON.stringify({ clusters: cl.clusters, violating: cl.viol }));
    wrap('cluster rule only removes Exchanges, never adds; fields outside clusters unchanged', cl.subset && cl.outsideChanged === 0 && cl.after <= cl.before, JSON.stringify({ before: cl.before, after: cl.after, outsideChanged: cl.outsideChanged }));
    wrap('cluster rule keeps the eligible field with the lowest hash', cl.lowestOk, '');
    wrap('cluster rule is deterministic', cl.deterministic && cl.synOrderFree, '');
    wrap('synthetic cluster of 3 eligible fields keeps exactly one (lowest hash); the far field stays an Exchange', cl.synEx.length === 2 && cl.synEx.includes(cl.wantSyn) && cl.farKept, JSON.stringify(cl.synEx));
    console.log('CLUSTER before=' + cl.before + ' after=' + cl.after + ' clusters=' + cl.clusters);

    // ---- pick screen + quantity pop-up (touch)
    await open(p, { lipo: 400, glue: 3, karen: 1 }, 1000); await w(500);
    let v = await view(p);
    wrap('pick screen lists only items you have', v.tiles.join() === 'glue,karen,lipo' || v.tiles.slice().sort().join() === 'glue,karen,lipo', v.tiles.join());
    await touch(p, '[data-xch="lipo"]'); v = await view(p);
    wrap('TOUCH tap on an item opens the quantity pop-up and it stays open; starts at 1', v.modal && v.qty === '1' && v.total === 'Sell 1 LiPo for $H 100 total?', JSON.stringify({ q: v.qty, t: v.total }));
    await touch(p, '#xch-max'); v = await view(p);
    wrap('Max = whole stack (400) and the total reads "Sell 400 LiPo for $H 40,000 total?"', v.qty === '400' && v.total === 'Sell 400 LiPo for $H 40,000 total?', JSON.stringify({ q: v.qty, t: v.total }));
    await touch(p, '#xch-plus'); v = await view(p);
    wrap('+ at Max stays at 400 (never above what you own)', v.qty === '400' && !v.sellOff, v.qty);
    await touch(p, '#xch-minus'); await touch(p, '#xch-minus'); v = await view(p);
    wrap('- steps down (400 -> 398)', v.qty === '398' && v.total === 'Sell 398 LiPo for $H 39,800 total?', v.qty + ' ' + v.total);
    await setVal(p, '1'); await touch(p, '#xch-minus'); v = await view(p);
    wrap('- at 1 stays at 1 (never 0)', v.qty === '1' && !v.sellOff, v.qty);
    // typing with the real keyboard
    await p.focus('#xch-qty'); await p.evaluate(() => document.getElementById('xch-qty').select()); await p.keyboard.type('9999'); await w(100); v = await view(p);
    wrap('typing 9999 clamps to the 400 you own', v.qty === '400' && v.total.startsWith('Sell 400 LiPo'), v.qty);
    await setVal(p, '0'); v = await view(p);
    wrap('0 is invalid: Sell greyed, no total', v.sellOff === true && /Enter a whole number/.test(v.total), JSON.stringify({ s: v.sellOff, t: v.total }));
    await p.evaluate(() => document.getElementById('xch-sell').click()); await w(150); v = await view(p);
    wrap('clicking Sell on 0 sells nothing and keeps the pop-up', v.modal && v.bux === 1000 && v.items.lipo === 400, JSON.stringify({ bux: v.bux, lipo: v.items.lipo }));
    await blur(p); v = await view(p);
    wrap('0 snaps to 1 when you leave the box', v.qty === '1' && !v.sellOff, v.qty);
    await setVal(p, '-5'); v = await view(p);
    wrap('negative is invalid', v.sellOff === true, v.qty);
    await blur(p); v = await view(p);
    wrap('negative snaps to 1 on blur', v.qty === '1', v.qty);
    await setVal(p, '2.5'); v = await view(p);
    wrap('decimal is invalid', v.sellOff === true, v.qty);
    await blur(p); v = await view(p);
    wrap('decimal rounds down to a whole number (2) on blur', v.qty === '2' && !v.sellOff, v.qty);
    await setVal(p, ''); v = await view(p);
    wrap('empty is invalid', v.sellOff === true, '');
    await blur(p); v = await view(p);
    wrap('empty snaps to 1 on blur', v.qty === '1', v.qty);
    // outside / cancel
    await p.touchscreen.tap(10, 890); await w(350); v = await view(p);
    wrap('tap outside closes it, nothing sold', !v.modal && v.bux === 1000 && v.items.lipo === 400, JSON.stringify({ bux: v.bux, lipo: v.items.lipo }));
    await touch(p, '[data-xch="lipo"]'); await touch(p, '#xch-cancel'); v = await view(p);
    wrap('Cancel closes it, nothing sold', !v.modal && v.bux === 1000 && v.items.lipo === 400, '');
    // Android Back (window.onNativeBack, what MainActivity.onBackPressed calls) with the quantity pop-up open: close ONLY the pop-up
    await touch(p, '[data-xch="lipo"]'); await setVal(p, '5');
    const bk1 = await p.evaluate(() => ({ open: !!document.getElementById('xch-modal') }));
    const bk2 = await p.evaluate(() => { const r = window.onNativeBack(); return { r, modal: !!document.getElementById('xch-modal'), grid: !!document.getElementById('xch-grid'), title: ((document.querySelector('.sub-title') || {}).textContent || '') }; }); await w(200);
    v = await view(p);
    wrap('Back with the quantity pop-up open closes only the pop-up (handled, Exchange screen still there, nothing sold)', bk1.open && bk2.r === true && !bk2.modal && bk2.grid && /Item Exchange/.test(bk2.title) && v.bux === 1000 && v.items.lipo === 400, JSON.stringify({ bk1, bk2, bux: v.bux, lipo: v.items.lipo }));
    await touch(p, '[data-xch="lipo"]'); v = await view(p);
    wrap('after Back the same item opens the pop-up again (Exchange still works)', v.modal && v.qty === '1', JSON.stringify({ modal: v.modal, qty: v.qty }));
    await touch(p, '#xch-cancel');
    const bk3 = await p.evaluate(() => { const r = window.onNativeBack(); return { r, grid: !!document.getElementById('xch-grid'), modal: !!document.getElementById('xch-modal') }; }); await w(300);
    wrap('Back again (no pop-up open) leaves the Exchange as before', bk3.r === true && !bk3.grid && !bk3.modal, JSON.stringify(bk3));
    await open(p, { lipo: 400, glue: 3, karen: 1 }, 1000); await w(500);
    // sell a quantity
    await touch(p, '[data-xch="lipo"]'); await setVal(p, '7'); await touch(p, '#xch-sell'); v = await view(p);
    wrap('Sell 7: LiPo 400 -> 393, $H +700', !v.modal && v.items.lipo === 393 && v.bux === 1700, JSON.stringify({ bux: v.bux, lipo: v.items.lipo }));
    // big stack
    await p.evaluate(() => { __ws.save.items.lipo = 400; __ws.save.bux = 1000; __ws.closeAll(); __ws.openExchange({ id: 'x' }); }); await w(400);
    await touch(p, '[data-xch="lipo"]'); await touch(p, '#xch-max'); await touch(p, '#xch-sell'); v = await view(p);
    wrap('big stack: Max + Sell sells all 400 LiPo for $H 40,000 in one go', !v.modal && v.items.lipo === 0 && v.bux === 41000 && !v.tiles.includes('lipo'), JSON.stringify({ bux: v.bux, lipo: v.items.lipo, tiles: v.tiles }));
    // double confirm pays once
    await touch(p, '[data-xch="glue"]'); await setVal(p, '2');
    await p.evaluate(() => { const b = document.getElementById('xch-sell'); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.click(); b.click(); });
    await w(300); v = await view(p);
    wrap('double confirm pays once (glue 3 -> 1, $H +300)', v.items.glue === 1 && v.bux === 41300, JSON.stringify({ bux: v.bux, glue: v.items.glue }));
    // last item + oversell
    await touch(p, '[data-xch="karen"]'); await touch(p, '#xch-sell'); v = await view(p);
    wrap('last Karen sells for $H 4,000 and the tile goes away', v.items.karen === 0 && v.bux === 45300 && !v.tiles.includes('karen'), JSON.stringify({ bux: v.bux, tiles: v.tiles }));
    const bad = await p.evaluate(() => { const S = __ws.save; S.items.glue = 5; const b = S.bux; const rs = [0, -1, 1.5, 6, 999, NaN, '2', null, Infinity].map(q => __ws.exchangeSell('glue', q)); rs.push(__ws.exchangeSell('karen', 1), __ws.exchangeSell('nope', 1)); return { rs, same: S.bux === b, glue: S.items.glue }; });
    wrap('exchangeSell rejects 0, negative, decimal, over-stack, non-numbers, items you lack', bad.rs.every(x => x === false) && bad.same && bad.glue === 5, JSON.stringify(bad));
    const okq = await p.evaluate(() => { const S = __ws.save, b = S.bux; const r = __ws.exchangeSell('glue', 5); return { r, d: S.bux - b, glue: S.items.glue }; });
    wrap('exactly the whole stack is accepted', okq.r === true && okq.d === 750 && okq.glue === 0, JSON.stringify(okq));
    // ---- reload keeps it
    const keep = await view(p);
    await p.goto(p.url().replace('&fresh=1', ''), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.save, { timeout: 45000 }); await w(1500);
    const after = await p.evaluate(() => ({ bux: __ws.save.bux, karen: __ws.save.items.karen, glue: __ws.save.items.glue }));
    wrap('reload: balance and sold items kept', after.bux === keep.bux && after.karen === 0 && after.glue === 0, JSON.stringify(after));
    wrap('no page errors', !L.errs.length, JSON.stringify(L.errs));
  } finally { await L.close(); }
  console.log(fails ? 'FAIL ' + fails : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
