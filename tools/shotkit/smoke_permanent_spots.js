// Smoke: permanent map spots (Dec 17). Store rotation (Clothing Store <-> Infinity Loops Merch at local midnight, from the
// extensible WS_DATA.STORE_ROTATION list; the pin art updates when a store flips), permanent Bandos (saved once shown, never
// vanish on reload / Overpass failure / OSM changes, never become the gym), the shared registry mapTiles/{tx_ty} (mock
// Friends adapter: merge, push, another pilot reading it, rules not deployed -> phone copy only), and old spots unchanged.
// No network: Overpass is mocked in-page, Firestore is the in-memory mock (?mockfriends=1), no Android bridge.
const { launch, check, w } = require('./xmas_smoke_lib');
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail === undefined ? '' : (typeof detail === 'string' ? detail : JSON.stringify(detail))); if (!ok) fails++; };
const TULSA = { lat: 36.1540, lon: -95.9928 };
function hash32(str) { let h = 2166136261 >>> 0; str = String(str); for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
// Overpass mock + a movable clock (for local midnight), installed before any page script runs.
function init() {
  window.__ov = { mode: 'ok', calls: 0, fixtures: {} };
  const realFetch = window.fetch.bind(window);
  window.fetch = function (url, opts) {
    if (String(url).includes('overpass')) {
      window.__ov.calls++;
      if (window.__ov.mode === 'fail') return Promise.reject(new Error('mock overpass down'));
      const body = decodeURIComponent(String((opts && opts.body) || '').replace(/^data=/, ''));
      const m = /\((-?[\d.]+),(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)\)/.exec(body);
      const tx = m ? Math.round(Number(m[2]) / 0.008) : 0, ty = m ? Math.round(Number(m[1]) / 0.006) : 0;
      const els = window.__ov.fixtures[tx + ':' + ty] || [];
      const json = window.__ov.mode === 'remark' ? { elements: [], remark: 'runtime error: Query timed out' } : { elements: els };
      return Promise.resolve(new Response(JSON.stringify(json), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    return realFetch(url, opts);
  };
  const RD = Date; let off = 0;
  class FD extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + off); } static now() { return RD.now() + off; } }
  window.Date = FD; window.__setClockOffset = ms => { off = ms; };
}
(async () => {
  const L = await launch();
  try {
    const p = await L.open('&lvl=30&spotreg=1&mockfriends=1', { mock: TULSA.lat + ',' + TULSA.lon, settle: 2500, init });
    const env = await p.evaluate(() => ({ off: __ws.spotReg.regOff(), kind: __ws.spotReg.friendsApi && __ws.spotReg.friendsApi.kind, android: typeof window.Android, hasGet: !!(__ws.spotReg.friendsApi && __ws.spotReg.friendsApi.mapTileGet) }));
    wrap('registry on (spotreg=1), mock Friends adapter has mapTileGet/Put, no Android bridge (zero live Firestore)', !env.off && env.kind === 'mock' && env.hasGet && env.android === 'undefined', env);

    // ---------------- 1. store rotation
    const rot = await p.evaluate(() => ({ list: WS_DATA.STORE_ROTATION, live: __ws.spotReg.storeRotation('2026-12-17'), lbl: __ws.spotReg.storeLabelOf('merch') }));
    wrap('STORE_ROTATION is an ordered, weighted list: Infinity Loops Merch 1, Clothing Store 3', JSON.stringify(rot.list) === JSON.stringify([{ kind: 'merch', weight: 1 }, { kind: 'shop', weight: 3 }]) && rot.live.length === 2 && rot.lbl === 'Infinity Loops Merch', rot);
    const days = ['2026-12-17', '2026-12-18', '2026-12-25', '2027-01-01'];
    const ids = Array.from({ length: 600 }, (_, i) => (i % 3 ? 'osm-node-' : 'gen-s-') + (i * 7919 + 13));
    const picks = await p.evaluate((ids, days) => days.map(d => ids.map(id => __ws.spotReg.storeKindFor(id, d))), ids, days);
    let same = true, merch = 0;
    days.forEach((d, j) => ids.forEach((id, i) => { const old = hash32(id + '|il-merch|' + d) % 4 === 0 ? 'merch' : 'shop'; if (picks[j][i] !== old) same = false; if (picks[j][i] === 'merch') merch++; }));
    wrap('every store keeps exactly the type the old "1 in 4 Merch" roll gave it (no reshuffle)', same, 'merch share ' + (merch / (ids.length * days.length)).toFixed(3));
    const hol = await p.evaluate(() => {
      const keep = WS_DATA.STORE_ROTATION;
      WS_DATA.STORE_ROTATION = keep.concat([{ kind: 'xmasshop', weight: 1, from: '12-20', to: '01-02' }]);
      const r = { dec10: __ws.spotReg.storeRotation('2026-12-10').map(e => e.kind), dec24: __ws.spotReg.storeRotation('2026-12-24').map(e => e.kind), jan01: __ws.spotReg.storeRotation('2027-01-01').map(e => e.kind), rotated: __ws.spotReg.isRotatedStoreKind('xmasshop') };
      WS_DATA.STORE_ROTATION = keep;
      return r;
    });
    wrap('a future holiday store slots into the same list with a date window (wraps New Year)', hol.dec10.join() === 'merch,shop' && hol.dec24.join() === 'merch,shop,xmasshop' && hol.jan01.join() === 'merch,shop,xmasshop' && hol.rotated, hol);
    // a store that is a Clothing Store today and Infinity Loops Merch tomorrow (device-local dates)
    const flip = await p.evaluate(() => {
      const dk = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const now = new Date(), today = dk(now), tmr = dk(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 30));
      let id = null;
      for (let i = 0; i < 5000 && !id; i++) { const c = 'osm-node-flip' + i; if (__ws.spotReg.storeKindFor(c, today) === 'shop' && __ws.spotReg.storeKindFor(c, tmr) === 'merch' && !__ws.isCasinoId(c)) id = c; }
      const pos = __ws.spots[0] || { lat: 36.154, lon: -95.9928 };
      __ws.spots.push(__ws.applyDailyMerch({ id, kind: 'shop', lat: 36.15405, lon: -95.99285, label: 'Flip Hobby Shop', osm: true }));
      __ws.spotReg.renderSpots();
      const m = __ws.markers.get(id), el = m && m.getElement();
      const ms = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 30).getTime() - Date.now();
      return { id, today, tmr, ms, art: el && el.dataset.art, cls: el && el.className, cv: el && el.querySelector('canvas').dataset.kind, ll: m && m.getLngLat() };
    });
    wrap('test store is a Clothing Store pin today', flip.id && flip.art === 'shop' && /kind-shop/.test(flip.cls) && flip.cv === 'shop', flip);
    await p.evaluate(ms => window.__setClockOffset(ms), flip.ms);
    // the game's own 30 s timer notices local midnight (game left open) and flips the store
    await w(31500);
    const after = await p.evaluate(id => { const s = __ws.spots.find(x => x.id === id), m = __ws.markers.get(id), el = m && m.getElement(); return { kind: s && s.kind, label: s && s.label, art: el && el.dataset.art, cls: el && el.className, cv: el && el.querySelector('canvas').dataset.kind, ll: m && m.getLngLat(), day: __ws.spotReg.appliedStoreDay }; }, flip.id);
    wrap('after local midnight (game left open) the store is Infinity Loops Merch', after.kind === 'merch' && after.label === 'Infinity Loops Merch' && after.day === flip.tmr, after);
    wrap('its pin art was redrawn as Merch (renderSpots rebuilds a pin whose type changed)', after.art === 'merch' && /kind-merch/.test(after.cls) && after.cv === 'merch', after);
    wrap('the pin did not move', after.ll && flip.ll && Math.abs(after.ll.lat - flip.ll.lat) < 1e-9 && Math.abs(after.ll.lng - flip.ll.lng) < 1e-9, [flip.ll, after.ll]);
    const fixedCasinos = await p.evaluate(() => WS_DATA.SPECIAL_SPOTS.filter(d => d.fixed === 'casino').every(d => __ws.specialSpotKind(d, '2026-12-18') === 'casino' && __ws.specialSpotKind(d, '2026-12-19') === 'casino'));
    wrap('permanent casinos (fixed: casino) stay casinos every day', fixedCasinos, '');
    await p.evaluate(() => { window.__setClockOffset(0); __ws.spotReg.relabelShopsForStoreDay(); });

    // ---------------- 2. permanent Bandos + registry
    const T = await p.evaluate(() => {
      const R = __ws.spotReg;
      const { tx, ty } = __ws.spotTileOf(36.1540, -95.9928);
      // build a tile fixture: 6 parks (find ids that are / aren't Bandos), 2 shops, 2 Prop-Stops
      const b = R.tileBounds(tx, ty), parks = [], bandoIds = [];
      for (let n = 1000; parks.length < 6; n++) {
        const id = 'osm-way-' + n, isB = __ws.isBandoId(id);
        if (isB && bandoIds.length >= 2) continue;
        if (!isB && parks.length - bandoIds.length >= 4) continue;
        const f = 0.15 + parks.length * 0.12;
        const la = b.minLat + f * (b.maxLat - b.minLat), lo = b.minLon + f * (b.maxLon - b.minLon);
        parks.push({ type: 'way', id: n, tags: { leisure: 'park', name: 'Park ' + n }, bounds: { minlat: la - 0.0004, maxlat: la + 0.0004, minlon: lo - 0.0004, maxlon: lo + 0.0004 } });
        if (isB) bandoIds.push(id);
      }
      const nodes = [
        { type: 'node', id: 501, lat: b.minLat + 0.3 * (b.maxLat - b.minLat), lon: b.minLon + 0.7 * (b.maxLon - b.minLon), tags: { shop: 'hobby', name: 'Hobby One' } },
        { type: 'node', id: 502, lat: b.minLat + 0.7 * (b.maxLat - b.minLat), lon: b.minLon + 0.3 * (b.maxLon - b.minLon), tags: { shop: 'toys' } },
        { type: 'node', id: 503, lat: b.minLat + 0.5 * (b.maxLat - b.minLat), lon: b.minLon + 0.2 * (b.maxLon - b.minLon), tags: { amenity: 'cafe', name: 'Bean' } },
        { type: 'node', id: 504, lat: b.minLat + 0.2 * (b.maxLat - b.minLat), lon: b.minLon + 0.5 * (b.maxLon - b.minLon), tags: { highway: 'bus_stop' } }
      ];
      window.__ov.fixtures[tx + ':' + ty] = parks.concat(nodes);
      // clean slate: no saved tiles, no Bando index, empty shared registry
      for (const k of Object.keys(localStorage)) if (k.startsWith('whoopscout.spotreg')) localStorage.removeItem(k);
      R.reset();
      return { tx, ty, tk: tx + ':' + ty, tid: tx + '_' + ty, bandoIds, gym: R.isGymTile(tx, ty) };
    });
    const first = await p.evaluate(async T => {
      const R = __ws.spotReg; const c0 = __ov.calls;
      const list = await R.fetchTileSpots(T.tx, T.ty, false);
      const m = new Map([[T.tk, list]]);
      const u = R.buildTileUnion(T.tx, T.ty, m);
      await new Promise(r => setTimeout(r, 300));
      const saved = JSON.parse(localStorage.getItem(R.REG_KEY + '.' + T.tx + '.' + T.ty) || 'null');
      return { calls: __ov.calls - c0, kinds: list.map(s => s.id + ':' + s.kind), bandos: u.filter(s => s.kind === 'bando' && s.tile === T.tk).map(s => s.id), saved: saved && { src: saved.src, n: saved.items.length, bandos: saved.bandos } };
    }, T);
    wrap('first load asks Overpass once and saves the tile on the phone', first.calls === 1 && first.saved && first.saved.src === 'osm' && first.saved.n === 10, first);
    wrap('Bandos shown are saved with the tile (permanent from now on)', first.bandos.length >= 1 && first.bandos.every(id => first.saved.bandos.includes(id)), first);
    await w(400);
    const shared = await p.evaluate(T => __ws.spotReg.friendsApi.peekMapTile(T.tid), T);
    wrap('the tile (places + Bandos) was pushed to the shared registry mapTiles/{tx_ty}', shared && shared.src === 'osm' && shared.ids.length === 10 && first.bandos.every(id => shared.bandos.includes(id)), shared && { ids: shared.ids.length, bandos: shared.bandos });

    const fail1 = await p.evaluate(async T => {
      const R = __ws.spotReg; __ov.mode = 'fail'; const c0 = __ov.calls; R.reset();
      const list = await R.fetchTileSpots(T.tx, T.ty, false);
      __ov.mode = 'ok';
      return { calls: __ov.calls - c0, bandos: list.filter(s => s.kind === 'bando').map(s => s.id), n: list.length, temp: list.some(s => s.tempTile) };
    }, T);
    wrap('Overpass down: the saved tile is used (no Overpass call), same Bandos, no stand-ins', fail1.calls === 0 && !fail1.temp && fail1.n >= 10 && first.bandos.every(id => fail1.bandos.includes(id)), fail1);
    const reload = await p.evaluate(T => { const R = __ws.spotReg; R.reset(); const l = R.loadCachedTile(T.tx, T.ty); return l && l.filter(s => s.kind === 'bando').map(s => s.id); }, T);
    wrap('after a restart the phone copy loads instantly with the same Bandos', reload && first.bandos.every(id => reload.includes(id)), reload);

    // OSM later loses a Bando's park (and gains a new park): the 30-day re-check only ADDS
    const recheck = await p.evaluate(async (T, gone) => {
      const R = __ws.spotReg, fx = __ov.fixtures[T.tk];
      __ov.fixtures[T.tk] = fx.filter(e => 'osm-way-' + e.id !== gone).concat([{ type: 'node', id: 777, lat: fx[0].bounds.minlat + 0.0001, lon: fx[0].bounds.minlon + 0.002, tags: { amenity: 'library', name: 'New Library' } }]);
      const e = R.regLoadLocal(T.tx, T.ty); e.t = 1; R.regSaveLocal(T.tx, T.ty, e);
      const c0 = __ov.calls;
      await R.fetchTileSpots(T.tx, T.ty, false);
      for (let i = 0; i < 30 && __ov.calls === c0; i++) await new Promise(r => setTimeout(r, 100));
      await new Promise(r => setTimeout(r, 500));
      const list = R.loadCachedTile(T.tx, T.ty);
      __ov.fixtures[T.tk] = fx;
      return { asked: __ov.calls - c0, gone: list.find(s => s.id === gone), added: !!list.find(s => s.id === 'osm-node-777'), n: list.length };
    }, T, first.bandos[0]);
    wrap('an old tile is re-checked in the background: the new place is ADDED', recheck.asked === 1 && recheck.added, recheck);
    wrap('a Bando whose place left OSM stays on the map, still a Bando, same spot', recheck.gone && recheck.gone.kind === 'bando', recheck.gone);

    // a saved Bando is never the tile's gym; the gym goes to another park
    const gymT = await p.evaluate(() => {
      const R = __ws.spotReg; let tx = -12000, ty = 6020; while (!R.isGymTile(tx, ty)) tx++;
      const b = R.tileBounds(tx, ty), mk = (n, la, lo, big) => ({ id: 'osm-way-' + n, kind: 'battle', lat: b.minLat + la * (b.maxLat - b.minLat), lon: b.minLon + lo * (b.maxLon - b.minLon), label: 'P' + n, tier: big ? 3 : 1, osm: true });
      let bigN = 5000; while (__ws.isBandoId('osm-way-' + bigN)) bigN++;
      const raw = [mk(bigN, 0.3, 0.3, true), mk(bigN + 9001, 0.7, 0.7, false)];
      const plain = __ws.resolveTileSpots(raw.map(x => Object.assign({}, x)), tx, ty, true);
      const e = R.regNormalize({ src: 'osm', items: raw.map(R.regPack), bandos: ['osm-way-' + bigN] });
      const withSaved = R.regResolve(e, tx, ty);
      return { big: 'osm-way-' + bigN, plain: plain.map(s => s.id + ':' + s.kind), saved: withSaved.map(s => s.id + ':' + s.kind) };
    });
    wrap('gym tile: the big park is the gym normally; once it is a saved Bando it stays a Bando and the other park is the gym', gymT.plain.includes(gymT.big + ':gym') && gymT.saved.includes(gymT.big + ':bando') && gymT.saved.some(x => x.endsWith(':gym')), gymT);
    const dedupe = await p.evaluate(T => {
      const R = __ws.spotReg, l = R.loadCachedTile(T.tx, T.ty), bd = l.find(s => s.kind === 'bando');
      const twin = Object.assign({}, bd, { id: 'osm-way-0000-twin', lat: bd.lat + 0.00005, permBando: false });
      const lst = l.filter(s => s.id !== bd.id).concat([twin, bd]);
      const u = R.buildTileUnion(T.tx, T.ty, new Map([[T.tk, lst]]));
      return { kept: !!u.find(s => s.id === bd.id && s.kind === 'bando') };
    }, T);
    wrap('a saved Bando is never dropped by the 22 m duplicate-pin rule', dedupe.kept, dedupe);
    const temp = await p.evaluate(async () => {
      const R = __ws.spotReg; __ov.mode = 'fail';
      const tx = -12100, ty = 6100; localStorage.removeItem(R.REG_KEY + '.' + tx + '.' + ty); R.reset();
      const list = await R.fetchTileSpots(tx, ty, false); __ov.mode = 'ok';
      const plain = __ws.resolveTileSpots([], tx, ty, true);
      return { n: list.length, temp: list.every(s => s.tempTile), bandos: list.filter(s => s.kind === 'bando').length, saved: localStorage.getItem(R.REG_KEY + '.' + tx + '.' + ty), sameCoords: list.every((s, i) => s.id === plain[i].id && s.lat === plain[i].lat && s.lon === plain[i].lon) };
    });
    wrap('Overpass down on a never-seen tile: stand-in spots (same coords) with no Bandos, nothing saved', temp.n > 0 && temp.temp && temp.bandos === 0 && temp.saved === null && temp.sameCoords, temp);
    const remark = await p.evaluate(async () => {
      const R = __ws.spotReg; __ov.mode = 'remark'; const tx = -12101, ty = 6101; R.reset();
      const list = await R.fetchTileSpots(tx, ty, false); __ov.mode = 'ok';
      return { temp: list.every(s => s.tempTile), saved: localStorage.getItem(R.REG_KEY + '.' + tx + '.' + ty) };
    });
    wrap('an Overpass "timed out" remark is a failure, not an empty tile (nothing saved)', remark.temp && remark.saved === null, remark);
    const empty = await p.evaluate(async () => {
      const R = __ws.spotReg; const tx = -12102, ty = 6102; R.reset();
      const list = await R.fetchTileSpots(tx, ty, false);
      const plain = __ws.resolveTileSpots([], tx, ty, true);
      const saved = JSON.parse(localStorage.getItem(R.REG_KEY + '.' + tx + '.' + ty) || 'null');
      return { src: saved && saved.src, same: JSON.stringify(list.map(s => [s.id, s.kind, s.lat, s.lon])) === JSON.stringify(plain.map(s => [s.id, s.kind, s.lat, s.lon])) };
    });
    wrap('a tile Overpass confirms is empty is saved as WORLD_SEED (gen) with the same spots as before', empty.src === 'gen' && empty.same, empty);

    // ---------------- 3. shared registry: another pilot, merge, rules not deployed
    const other = await p.evaluate(async T => {
      const R = __ws.spotReg;
      for (const k of Object.keys(localStorage)) if (k.startsWith('whoopscout.spotreg')) localStorage.removeItem(k);
      R.reset(); const c0 = __ov.calls;
      const list = await R.fetchTileSpots(T.tx, T.ty, false);
      return { calls: __ov.calls - c0, bandos: list.filter(s => s.kind === 'bando').map(s => s.id), n: list.length };
    }, T);
    wrap('a new phone reads the shared copy first: no Overpass call, same places and Bandos', other.calls === 0 && first.bandos.every(id => other.bandos.includes(id)) && other.n >= 10, other);
    const merge = await p.evaluate(async T => {
      const R = __ws.spotReg, F = R.friendsApi;
      const doc = F.peekMapTile(T.tid);
      doc.items.push({ id: 'osm-node-9001', k: 'propstop', la: doc.items[0].la, lo: doc.items[0].lo + 0.0005, l: 'Remote Stop' }); doc.ids.push('osm-node-9001'); doc.bandos.push('osm-way-424242');
      F.setMapTileDoc(T.tid, doc);
      const e = R.regLoadLocal(T.tx, T.ty);
      e.items.push({ id: 'osm-node-9002', k: 'shop', la: e.items[0].la, lo: e.items[0].lo + 0.001, l: 'Local Shop' });
      R.regSaveLocal(T.tx, T.ty, e);
      const st = R.state.sync; delete st[T.tk]; R.reset();
      const ok = await R.regSyncTile(T.tx, T.ty);
      const loc = R.regLoadLocal(T.tx, T.ty), rem = F.peekMapTile(T.tid);
      return { ok, loc: ['osm-node-9001', 'osm-node-9002'].every(id => loc.items.some(o => o.id === id)) && loc.bandos.includes('osm-way-424242'), rem: ['osm-node-9001', 'osm-node-9002'].every(id => rem.ids.includes(id)) && rem.bandos.includes('osm-way-424242') };
    }, T);
    wrap('merge: the phone and the shared copy both end up with every place and Bando from either side', merge.ok && merge.loc && merge.rem, merge);
    const race = await p.evaluate(async T => {
      const R = __ws.spotReg, F = R.friendsApi;
      // the phone has an extra place; meanwhile someone else added one to the shared copy (our first write is refused)
      const e = R.regLoadLocal(T.tx, T.ty); e.items.push({ id: 'osm-node-9100', k: 'shop', la: e.items[0].la, lo: e.items[0].lo + 0.0013 }); R.regSaveLocal(T.tx, T.ty, e);
      const origGet = F.mapTileGet; let n = 0;
      F.mapTileGet = function (tile) { n++; const r = origGet(tile); if (n === 1) { const d = F.peekMapTile(tile); d.items.push({ id: 'osm-node-9200', k: 'shop', la: d.items[0].la, lo: d.items[0].lo + 0.0017 }); d.ids.push('osm-node-9200'); F.setMapTileDoc(tile, d); } return r; };
      R.reset();
      const ok = await R.regSyncTile(T.tx, T.ty);
      F.mapTileGet = origGet;
      const rem = F.peekMapTile(T.tid);
      return { ok, gets: n, both: rem.ids.includes('osm-node-9100') && rem.ids.includes('osm-node-9200') };
    }, T);
    wrap('two phones writing at once: the refused write re-reads, merges and succeeds (nothing lost)', race.ok && race.gets === 2 && race.both, race);
    const rules = await p.evaluate(async T => {
      const R = __ws.spotReg, F = R.friendsApi;
      F.setMapTilesRules(false); R.reset();
      const e = R.regLoadLocal(T.tx, T.ty); e.bandos = e.bandos.concat(['osm-way-555555']).sort(); R.regSaveLocal(T.tx, T.ty, e);
      const ok = await R.regSyncTile(T.tx, T.ty);
      const st = R.state;
      const list = await R.fetchTileSpots(T.tx, T.ty, false);
      const callsBefore = F.peekMapTileCalls().length;
      await R.regSyncTile(T.tx, T.ty);
      const out = { ok, reason: st.reason, off: st.offUntil > Date.now(), n: list.length, bandos: list.filter(s => s.kind === 'bando').length, quiet: F.peekMapTileCalls().length === callsBefore };
      F.setMapTilesRules(true);
      return out;
    }, T);
    wrap('rules not deployed yet: sync is refused quietly, the phone copy carries on, and it stops asking for a while', rules.ok === false && rules.reason === 'rules' && rules.off && rules.n >= 10 && rules.bandos >= 1 && rules.quiet, rules);

    // ---------------- 4. existing spots unchanged
    const keep = await p.evaluate(() => {
      const R = __ws.spotReg; let gen = true, osm = true, mig = true, n = 0;
      for (let tx = -12010; tx < -11990; tx++) for (let ty = 6015; ty < 6030; ty++) {
        n++;
        const plain = __ws.resolveTileSpots([], tx, ty, true).map(s => [s.id, s.kind, s.lat, s.lon, s.label]);
        const viaReg = R.regResolve(R.regNormalize({ src: 'gen', items: [], bandos: [] }), tx, ty).map(s => [s.id, s.kind, s.lat, s.lon, s.label]);
        if (JSON.stringify(plain) !== JSON.stringify(viaReg)) gen = false;
        // a real-place tile: use the WORLD_SEED places as stand-in OSM places
        const raw = __ws.generatedTileSpots(tx, ty).map(s => Object.assign({}, s, { id: 'osm-node-' + Math.abs(hash(s.id)), kind: s.kind === 'gym' ? 'battle' : s.kind, osm: true, gen: undefined }));
        const a = __ws.resolveTileSpots(raw.map(x => Object.assign({}, x)), tx, ty, true).map(s => [s.id, s.kind, s.lat, s.lon, s.label, s.tier]);
        const b = R.regResolve(R.regNormalize({ src: 'osm', items: raw.map(R.regPack), bandos: [] }), tx, ty).map(s => [s.id, s.kind, s.lat, s.lon, s.label, s.tier]);
        if (JSON.stringify(a) !== JSON.stringify(b)) osm = false;
      }
      function hash(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h; }
      // old 6 h tile cache (v4) is carried over as-is, Bandos included
      const tx = -12200, ty = 6200, raw = __ws.generatedTileSpots(tx, ty).map(s => Object.assign({}, s, { id: 'osm-way-' + (900000 + Math.floor(s.lat * 1000) % 1000) + s.id.length, kind: s.kind === 'gym' ? 'battle' : s.kind, osm: true }));
      const resolved = __ws.resolveTileSpots(raw, tx, ty, true);
      localStorage.setItem('whoopscout.tilecache.v4.' + tx + '.' + ty, JSON.stringify({ t: Date.now(), spots: resolved }));
      localStorage.removeItem(R.REG_KEY + '.' + tx + '.' + ty); R.reset();
      const carried = R.loadCachedTile(tx, ty) || [];
      const k1 = resolved.map(s => s.id + ':' + s.kind).sort().join(), k2 = carried.map(s => s.id + ':' + s.kind).sort().join();
      mig = k1 === k2;
      return { n, gen, osm, mig, k1, k2 };
    });
    wrap('WORLD_SEED tiles: identical ids, types, coords and labels through the registry (' + keep.n + ' tiles)', keep.gen, '');
    wrap('real-place tiles: identical ids, types (gym/field/Bando/store/Prop-Stop), coords and labels through the registry', keep.osm, '');
    wrap('today\'s cached map (old 6 h tile cache) is carried into the registry unchanged', keep.mig, keep.mig ? '' : keep);
    const errs = L.errs.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
    wrap('no page errors', errs.length === 0, errs.slice(0, 3));
  } catch (e) { console.log('FAIL  crashed — ' + (e && e.stack || e)); fails++; }
  finally { await L.close(); }
  console.log(fails ? 'SMOKE FAIL (' + fails + ')' : 'SMOKE PASS');
  process.exit(fails ? 1 : 0);
})();
