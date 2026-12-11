// Offline country check for the region-locked drones (Screagle #102 = USA, Flannelbeaver #103 = Canada).
// Uses bundled simplified outlines (region-data.js, Natural Earth, public domain): no network, no API key, works offline.
//   WSRegion.countryAt(lat, lon)  -> { country: 'US' | 'CA' | null, clear: bool }   (pure; reads the sticky memory only)
//   WSRegion.update(lat, lon, acc) -> country    (call on every real GPS fix; remembers the last CLEAR country)
//   WSRegion.current()            -> 'US' | 'CA' | null   (null = no fix, a stale fix, or any other country)
// Border tolerance: a point within TOL_M (2 km) of a US/Canada outline is "ambiguous". Ambiguous points keep the last clearly
// known country (up to STICKY_MS), so GPS jitter at the border (or a coast) never flips the lock back and forth. With no
// recent clear fix, the polygon the point is in (or, if just outside by less than TOL_M, the nearest one) decides.
(function () {
  const TOL_M = 2000;
  const STICKY_MS = 30 * 60 * 1000;     // how long a clear fix keeps deciding ambiguous border fixes
  const FIX_TTL_MS = 30 * 60 * 1000;    // current() is null when the newest fix is older than this
  const MAX_ACC_M = 3000;               // a fix this vague is treated as "no fix"
  const M_PER_DEG = 111320;
  const OTHER = 'XX';                   // clearly outside the USA and Canada
  let polys = null;

  function decode() {
    if (polys) return polys;
    polys = [];
    const data = window.WS_REGION_DATA || {};
    Object.keys(data).forEach(code => {
      data[code].forEach(rings => {
        const rs = rings.map(d => {
          const a = new Float64Array(d.length);
          let x = 0, y = 0;
          for (let i = 0; i < d.length; i += 2) { x += d[i]; y += d[i + 1]; a[i] = x / 1000; a[i + 1] = y / 1000; }
          return a;
        });
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        const ex = rs[0];
        for (let i = 0; i < ex.length; i += 2) { if (ex[i] < x0) x0 = ex[i]; if (ex[i] > x1) x1 = ex[i]; if (ex[i + 1] < y0) y0 = ex[i + 1]; if (ex[i + 1] > y1) y1 = ex[i + 1]; }
        polys.push({ code, rings: rs, x0, y0, x1, y1 });
      });
    });
    // Audit memory fix: the decoded outlines above are all we use; drop the raw delta arrays (~110k numbers).
    if (polys.length) window.WS_REGION_DATA = null;
    return polys;
  }
  function inRing(a, x, y) {
    let c = false;
    for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
      const xi = a[i], yi = a[i + 1], xj = a[j], yj = a[j + 1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  function ringDistM(a, x, y, kx) {
    let best = Infinity;
    for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
      const ax = (a[j] - x) * kx, ay = (a[j + 1] - y) * M_PER_DEG, bx = (a[i] - x) * kx, by = (a[i + 1] - y) * M_PER_DEG;
      const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
      let t = L > 0 ? -(ax * dx + ay * dy) / L : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = ax + t * dx, py = ay + t * dy, d2 = px * px + py * py;
      if (d2 < best) best = d2;
    }
    return Math.sqrt(best);
  }
  // Per country: { inside, dist } where dist is metres to that country's nearest outline (Infinity when farther than TOL_M).
  function analyze(lat, lon) {
    const res = {};
    const kx = M_PER_DEG * Math.cos(lat * Math.PI / 180);
    const padY = TOL_M / M_PER_DEG, padX = TOL_M / Math.max(1, kx);
    decode().forEach(p => {
      if (lon < p.x0 - padX || lon > p.x1 + padX || lat < p.y0 - padY || lat > p.y1 + padY) return;
      const r = res[p.code] || (res[p.code] = { inside: false, dist: Infinity });
      if (inRing(p.rings[0], lon, lat)) {
        let inHole = false;
        for (let h = 1; h < p.rings.length; h++) if (inRing(p.rings[h], lon, lat)) { inHole = true; break; }
        if (!inHole) r.inside = true;
      }
      for (let h = 0; h < p.rings.length; h++) {
        const d = ringDistM(p.rings[h], lon, lat, kx);
        if (d < r.dist) r.dist = d;
      }
    });
    return res;
  }
  const state = { last: null, lastT: 0, cur: null, curT: 0 };
  function pick(an) {
    // nominal country: the one the point is inside, else the nearest within tolerance
    let nominal = null, nd = Infinity;
    Object.keys(an).forEach(c => { if (an[c].inside) { nominal = c; nd = an[c].dist; } });
    if (!nominal) Object.keys(an).forEach(c => { if (an[c].dist <= TOL_M && an[c].dist < nd) { nominal = c; nd = an[c].dist; } });
    const clear = nominal ? (an[nominal].inside && nd > TOL_M) : !Object.keys(an).some(c => an[c].dist <= TOL_M);
    return { nominal, clear };
  }
  function countryAt(lat, lon, now) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return { country: null, clear: false, noFix: true };
    const an = analyze(lat, lon);
    const { nominal, clear } = pick(an);
    if (clear) return { country: nominal, clear: true };
    // border / coast: keep the last clearly known country while it is still plausible (within tolerance or "other")
    const t = now == null ? Date.now() : now;
    if (state.last && t - state.lastT <= STICKY_MS) {
      if (state.last === OTHER) return { country: null, clear: false };
      if (an[state.last] && (an[state.last].inside || an[state.last].dist <= TOL_M)) return { country: state.last, clear: false };
    }
    return { country: nominal, clear: false };
  }
  function update(lat, lon, acc, now) {
    const t = now == null ? Date.now() : now;
    if (acc != null && acc > MAX_ACC_M) return state.cur;      // too vague to move the lock either way
    const r = countryAt(lat, lon, t);
    if (r.noFix) { state.cur = null; state.curT = 0; return null; }
    if (r.clear) { state.last = r.country || OTHER; state.lastT = t; }
    state.cur = r.country; state.curT = t;
    return state.cur;
  }
  function current(now) {
    const t = now == null ? Date.now() : now;
    return state.curT && t - state.curT <= FIX_TTL_MS ? state.cur : null;
  }
  function reset() { state.last = null; state.lastT = 0; state.cur = null; state.curT = 0; }
  window.WSRegion = { countryAt, update, current, reset, TOL_M, get state() { return Object.assign({}, state); } };
})();
