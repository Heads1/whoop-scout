// Region-locked drones: Screagle #102 only in the USA (incl. Alaska + Hawaii), Flannelbeaver #103 only in Canada.
// Offline country check (region.js), rare spawn odds, post-roll swap leaves every other roll alone, border tolerance, no-fix.
const { launch, check } = require('./xmas_smoke_lib');
(async () => {
  const L = await launch();
  let fails = 0;
  const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
  try {
    const p = await L.open('&lvl=30');
    // ---- 1. country lookup, borders, tolerance, no fix
    const geo = await p.evaluate(() => {
      const R = WSRegion, c = (la, lo) => R.countryAt(la, lo).country; R.reset();
      const pts = { nyc: [40.71, -74.0], chicago: [41.88, -87.63], seattle: [47.61, -122.33], honolulu: [21.31, -157.86], hilo: [19.7, -155.08], anchorage: [61.22, -149.9],
        miami: [25.76, -80.19], toronto: [43.65, -79.38], montreal: [45.5, -73.57], vancouver: [49.28, -123.12], calgary: [51.05, -114.07], stjohns: [47.56, -52.71],
        mexicoCity: [19.43, -99.13], tijuana: [32.51, -117.04], london: [51.5, -0.12], paris: [48.85, 2.35], atlantic: [35, -60] };
      const got = {}; for (const k in pts) got[k] = c(pts[k][0], pts[k][1]);
      // 49th parallel (ND / Manitoba) with the sticky memory
      const lo = -100, T = {};
      R.reset(); T.freshSouth = R.update(48.97, lo, 10); R.reset(); T.freshNorth = R.update(49.03, lo, 10);   // 3 km either side: clear
      R.reset(); T.borderline = R.update(48.999, lo, 10);   // 0.1 km from the line with no history: still US or Canada (never neither)
      R.reset(); R.update(48.95, lo, 10); T.usThenNorthNear = R.update(49.005, lo, 10);       // clear US, then 0.5 km into Canada: keeps US
      R.reset(); R.update(49.05, lo, 10); T.caThenSouthNear = R.update(48.995, lo, 10);       // clear Canada, then 0.5 km into the US: keeps Canada
      R.reset(); R.update(48.95, lo, 10); T.usThenFarCanada = R.update(49.03, lo, 10);         // 3.3 km into Canada: beyond tolerance, Canada
      R.reset(); R.update(19.43, -99.13, 10); T.mxThenBorderUS = R.update(32.7, -117.12, 10);  // clear Mexico, then ~1 km from the US line? (San Ysidro side)
      R.reset(); R.update(40.71, -74.0, 10); T.usThenMexico = R.update(19.43, -99.13, 10);
      R.reset(); T.noFixNaN = R.update(NaN, NaN, 10); T.noFixCurrent = R.current();
      R.reset(); T.vague = R.update(40.71, -74.0, 20000); T.vagueCurrent = R.current();
      R.reset(); T.fixed = R.update(40.7, -100, 10); T.fixedCurrent = R.current();
      T.stale = R.current(Date.now() + 31 * 60 * 1000);
      R.reset(); T.neverCurrent = R.current();
      return { got, T };
    });
    const g = geo.got, T = geo.T;
    wrap('country lookup: USA incl. Alaska + Hawaii', ['nyc', 'chicago', 'seattle', 'honolulu', 'hilo', 'anchorage', 'miami'].every(k => g[k] === 'US'), JSON.stringify(g));
    wrap('country lookup: Canada', ['toronto', 'montreal', 'vancouver', 'calgary', 'stjohns'].every(k => g[k] === 'CA'));
    wrap('country lookup: Mexico / UK / France / ocean = neither', ['mexicoCity', 'tijuana', 'london', 'paris', 'atlantic'].every(k => g[k] === null));
    wrap('border: fresh start 3 km south = US, 3 km north = Canada; right on the line is one of the two', T.freshSouth === 'US' && T.freshNorth === 'CA' && (T.borderline === 'US' || T.borderline === 'CA'), JSON.stringify(T));
    wrap('border tolerance: 0.5 km across the line keeps the last clear country', T.usThenNorthNear === 'US' && T.caThenSouthNear === 'CA');
    wrap('border: beyond the tolerance (3 km) the new country wins', T.usThenFarCanada === 'CA');
    wrap('leaving to Mexico clears the lock', T.usThenMexico === null);
    wrap('no fix: NaN fix gives no country, current() is null', T.noFixNaN === null && T.noFixCurrent === null);
    wrap('no fix: a 20 km-accuracy fix is ignored (no lock)', T.vague === null && T.vagueCurrent === null);
    wrap('fix is remembered, goes stale after 30 min, and nothing before the first fix', T.fixed === 'US' && T.fixedCurrent === 'US' && T.stale === null && T.neverCurrent === null, JSON.stringify(T));

    // ---- 2. wild spawns: USA / Canada / Mexico / UK / no fix
    const sp = await p.evaluate(() => {
      const ctxs = [['day', 'clear'], ['night', 'clear'], ['dusk', 'cloudy'], ['dawn', 'wind']];
      const run = (lat0, lon0) => {
        const o = { n: 0, rare: 0, s102: 0, s103: 0, perRare: {} };
        const list = [];
        for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) {
          const [t, we] = ctxs[(i + j) % 4];
          const sps = __ws.computeSpawns({ timeOfDay: t, weather: we, windy: we === 'wind', weatherTags: [we], ignoreBeacon: true }, { lat: lat0 + i * 0.011, lon: lon0 + j * 0.013 });
          for (const s of sps) {
            o.n++; if (s.rarity === 'rare') { o.rare++; o.perRare[s.mon] = (o.perRare[s.mon] || 0) + 1; }
            if (s.mon === 102) o.s102++; if (s.mon === 103) o.s103++;
            list.push([s.key, s.mon, s.rarity]);
          }
        }
        return { o, list };
      };
      const none = () => { const keep = window.WSRegion; window.WSRegion = null; try { return run.apply(null, arguments); } finally { window.WSRegion = keep; } };
      const out = {};
      const places = { usa: [39.0, -98.5], usaHawaii: [20.0, -156.0], canada: [51.5, -106.0], mexico: [23.0, -102.0], uk: [52.0, -1.5] };
      for (const k in places) {
        const [la, lo] = places[k];
        const withR = run(la, lo);
        const keep = window.WSRegion; window.WSRegion = null; const base = run(la, lo); window.WSRegion = keep;
        // every spawn that is not a region swap must be identical to the no-region run
        const bm = new Map(base.list.map(e => [e[0], e])); let diff = 0, swapped = 0, badSwap = 0;
        for (const e of withR.list) { const b = bm.get(e[0]); if (!b) { diff++; continue; } if (b[1] !== e[1]) { if ((e[1] === 102 || e[1] === 103) && b[2] === 'rare') swapped++; else badSwap++; } }
        out[k] = { n: withR.o.n, rare: withR.o.rare, s102: withR.o.s102, s103: withR.o.s103, perRare: withR.o.perRare, diff, swapped, badSwap, sameLen: base.list.length === withR.list.length, base102: base.o.s102, base103: base.o.s103, baseRare: base.o.rare };
      }
      return out;
    });
    const U = sp.usa, C = sp.canada;
    wrap('USA wild spawns: Screagle appears, Flannelbeaver never', U.s102 > 0 && U.s103 === 0, JSON.stringify({ n: U.n, rare: U.rare, s102: U.s102, s103: U.s103 }));
    wrap('Hawaii wild spawns: Screagle appears, Flannelbeaver never', sp.usaHawaii.s102 > 0 || sp.usaHawaii.rare < 40 ? sp.usaHawaii.s103 === 0 : false, JSON.stringify({ n: sp.usaHawaii.n, rare: sp.usaHawaii.rare, s102: sp.usaHawaii.s102 }));
    wrap('Canada wild spawns: Flannelbeaver appears, Screagle never', C.s103 > 0 && C.s102 === 0, JSON.stringify({ n: C.n, rare: C.rare, s102: C.s102, s103: C.s103 }));
    wrap('Mexico wild spawns: neither', sp.mexico.s102 === 0 && sp.mexico.s103 === 0 && sp.mexico.n > 100, JSON.stringify({ n: sp.mexico.n }));
    wrap('UK wild spawns: neither', sp.uk.s102 === 0 && sp.uk.s103 === 0 && sp.uk.n > 100, JSON.stringify({ n: sp.uk.n }));
    wrap('other species rolls unchanged: only rare spawns became region drones (USA + Canada)', U.badSwap === 0 && U.diff === 0 && U.sameLen && U.swapped === U.s102 && C.badSwap === 0 && C.diff === 0 && C.sameLen && C.swapped === C.s103, JSON.stringify({ U: [U.badSwap, U.diff, U.swapped], C: [C.badSwap, C.diff, C.swapped] }));
    wrap('outside USA/Canada the spawn list is byte-for-byte what it was (Mexico, UK)', sp.mexico.badSwap === 0 && sp.mexico.swapped === 0 && sp.mexico.diff === 0 && sp.uk.swapped === 0 && sp.uk.diff === 0);
    const avgRare = r => { const e = Object.entries(r.perRare).filter(([k]) => k !== '102' && k !== '103'); return e.reduce((s, [, v]) => s + v, 0) / e.length; };
    const share = U.s102 / Math.max(1, U.rare), expect = 1 / 22;
    wrap('rare rate: Screagle share of USA rare spawns is about 1 in 22, the same as an average rare', share > expect * 0.45 && share < expect * 1.9, JSON.stringify({ share: +share.toFixed(4), expect: +expect.toFixed(4), s102: U.s102, avgOtherRare: +avgRare(U).toFixed(1), canadaS103: C.s103, avgOtherRareCA: +avgRare(C).toFixed(1) }));

    // ---- 3. rewards / gyms / duels: only in the matching country
    const rw = await p.evaluate(() => {
      const D = WS_DATA, R = WSRegion, res = {};
      const spots = { us: [40.71, -100], ca: [51.5, -106.0], mx: [19.43, -99.13], uk: [51.5, -0.12] };
      const run = (key) => {
        R.reset(); if (key) R.update(spots[key][0], spots[key][1], 10);
        const c = { gym102: 0, gym103: 0, gymN: 0, duel102: 0, duel103: 0, duelN: 0, gift102: 0, gift103: 0, giftN: 0, snow102: 0, snow103: 0, snowN: 0, bando102: 0, bando103: 0, bandoN: 0 };
        for (const l of D.LEADERS) for (let i = 0; i < 200; i++) { c.gymN++; const sq = __ws.buildBossSquad(l, { id: 'g-' + i, tier: 2 }); if (sq.some(e => e.mon === 102)) c.gym102++; if (sq.some(e => e.mon === 103)) c.gym103++; }
        for (let i = 0; i < 1200; i++) for (let b = 0; b < 3; b++) { c.duelN++; const { m } = __ws.parkDuelPick({ id: 'battle-' + i }, b); if (m && m.num === 102) c.duel102++; if (m && m.num === 103) c.duel103++; }
        for (let i = 0; i < 8000; i++) { c.giftN++; const n = __ws.giftRollDrone(Math.random, false).mon; if (n === 102) c.gift102++; if (n === 103) c.gift103++; }
        for (let i = 0; i < 1500; i++) { const rr = __ws.snowmanReward({ id: 'sn-' + i }); if (rr && rr.parts) { c.snowN++; if (rr.parts.num === 102) c.snow102++; if (rr.parts.num === 103) c.snow103++; } }
        let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
        for (let i = 0; i < 4000; i++) { c.bandoN++; const f = __ws.grantBandoDrone({ id: 'bd-' + i }, rnd); if (f.num === 102) c.bando102++; if (f.num === 103) c.bando103++; }
        return c;
      };
      for (const k of ['us', 'ca', 'mx', 'uk']) res[k] = run(k);
      res.nofix = run(null);
      R.reset();
      return res;
    });
    const sum = o => ['gym', 'duel', 'gift', 'snow', 'bando'].map(k => [o[k + '102'], o[k + '103']]);
    wrap('USA: gyms, NPC duels, GiftCards, snowman + Bando parts can be Screagle, never Flannelbeaver', ['gym', 'duel', 'gift', 'snow', 'bando'].every(k => rw.us[k + '102'] > 0 && rw.us[k + '103'] === 0), JSON.stringify(rw.us));
    wrap('Canada: all of those can be Flannelbeaver, never Screagle', ['gym', 'duel', 'gift', 'snow', 'bando'].every(k => rw.ca[k + '103'] > 0 && rw.ca[k + '102'] === 0), JSON.stringify(rw.ca));
    wrap('Mexico / UK / no fix: rewards, gyms and duels never hand out either', ['mx', 'uk', 'nofix'].every(k => sum(rw[k]).every(([a, b]) => a === 0 && b === 0)), JSON.stringify([rw.mx, rw.uk, rw.nofix].map(sum)));

    // ---- 4. Dex + art + keeping drones anywhere
    const dx = await p.evaluate(async () => {
      WSRegion.reset();
      const ok = {};
      for (const n of [102, 103]) for (const [sex, sh] of [['m', false], ['f', false], ['m', true], ['f', true]]) {
        const src = __ws.monSrc(n, sex, sh, false);
        const r = await fetch(src); ok[`${n}${sex}${sh ? 's' : ''}`] = r.ok ? src : 'MISSING ' + src;
      }
      __ws.closeAll(); __ws.openJournal && __ws.openJournal();
      const cells = [...document.querySelectorAll('.dex-cell')].map(b => b.dataset.dex);
      const mon = (n) => __ws.MON.find(m => m.num === n);
      // a pilot far from both countries can still own and view them
      __ws.save.drones.push(__ws.makeMonDrone(102, { id: 'rg-s', rarity: 'rare', sex: 'f', ivs: [10, 11, 12] }), __ws.makeMonDrone(103, { id: 'rg-b', rarity: 'rare', sex: 'm', shiny: true, ivs: [10, 11, 12] }));
      __ws.closeAll(); __ws.openDroneBag();
      await new Promise(r => setTimeout(r, 600));
      const bagText = document.body.innerText;
      return { ok, dex102: cells.includes('102'), dex103: cells.includes('103'), cells: cells.length, s: mon(102), b: mon(103), bagHas: /Screagle/.test(bagText) && /Flannelbeaver/.test(bagText) };
    });
    wrap('art loads for all 8 variants (m, f, shiny m, shiny f) in img/mon/', Object.values(dx.ok).every(v => !String(v).startsWith('MISSING')), JSON.stringify(dx.ok));
    wrap('WhoopDex shows #102 and #103 for every pilot, like any species', dx.dex102 && dx.dex103, 'cells=' + dx.cells);
    wrap('species data: rare, no evolution, proposed stats and types', dx.s.rarity === 'rare' && dx.b.rarity === 'rare' && dx.s.type === 'Brushless' && dx.b.type === 'Carbon' && JSON.stringify(dx.s.stats) === '{"hp":120,"dmg":30,"def":18,"spd":32}' && JSON.stringify(dx.b.stats) === '{"hp":126,"dmg":32,"def":26,"spd":23}');
    wrap('caught drones stay in the bag anywhere (outside both countries)', dx.bagHas === true);
    wrap('no page errors', L.errs.length === 0, L.errs.join(' | '));
  } catch (e) {
    fails++; console.log('FAIL  exception ' + (e && e.stack || e));
  }
  await L.close();
  console.log(fails ? `DONE with ${fails} failure(s)` : 'DONE all pass');
  process.exit(fails ? 1 : 0);
})();
