// Smoke: pt904u rotating landmark spots (WS_DATA.SPECIAL_SPOTS). Tulsa (7332 E 63rd St) is an Item Exchange on Dec 15 2026,
// Tucson (5711 E 12th St) a Whoop Casino; both step one landmark type per local day after that, date-only (same for everyone).
const { launch, check, w } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const OUT = process.env.OUT || '/workspace/tulsa-spot';
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
const ORDER = ['exchange', 'propstop', 'battle', 'shop', 'gym', 'bando', 'merch', 'casino'];
const SPOTS = [{ id: 'tulsa63', lat: 36.07245, lon: -95.89451, off: 0 }, { id: 'tucson12', lat: 32.22063, lon: -110.87056, off: 7 }];
const dayKey = n => new Date(Date.UTC(2026, 11, 15) + n * 86400000).toISOString().slice(0, 10);
(async () => {
  const L = await launch();
  try {
    let p = await L.open('&lvl=30');
    const keys = Array.from({ length: 30 }, (_, i) => dayKey(i));
    const r = await p.evaluate(k => WS_DATA.SPECIAL_SPOTS.map(def => ({ id: def.id, kinds: k.map(d => __ws.specialSpotKind(def, d)) })), keys);
    for (const s of SPOTS) {
      const got = r.find(x => x.id === s.id);
      wrap(s.id + ' rotation (day 0 = ' + ORDER[s.off] + ', then one step per day)', got && got.kinds.every((k, i) => k === ORDER[(i + s.off) % 8]), got && got.kinds.slice(0, 9).join(','));
    }
    wrap('the two spots are never the same type on the same day', r[0].kinds.every((k, i) => k !== r[1].kinds[i]), '');
    wrap('not on the map far away', await p.evaluate(() => !__ws.spots.some(s => s.special)), '');
    await p.close();
    for (const s of SPOTS) {
      for (const tz of ['America/Chicago', 'America/Phoenix']) {
        const pg = await L.open('&lvl=30&spotday=2026-12-15', { mock: (s.lat - 0.0004).toFixed(6) + ',' + s.lon.toFixed(6), settle: 3000 });
        await pg.emulateTimezone(tz);
        await pg.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 }); await w(2000);
        const m = await pg.evaluate((sid) => {
          const sp = __ws.spots.filter(x => x.special); const s = sp.find(x => x.special === sid); if (!s) return null;
          const fixed = sp.filter(x => /^tucson12[nesw]$/.test(x.special));
          const tulsaFixed = sp.filter(x => x.special === 'tulsa63casino' || x.special === 'tulsa63exchange');
          const fixedOk = sid === 'tucson12'
            ? (fixed.length === 4 && fixed.every(x => x.kind === 'casino'))
            : (tulsaFixed.length === 2 && tulsaFixed.some(x => x.special === 'tulsa63casino' && x.kind === 'casino') && tulsaFixed.some(x => x.special === 'tulsa63exchange' && x.kind === 'exchange'));
          const d = (a, b) => Math.hypot((a.lat - b.lat) * 111000, (a.lon - b.lon) * 111000 * Math.cos(a.lat * Math.PI / 180));
          const el = __ws.markers.get(s.id) && __ws.markers.get(s.id).getElement();
          return { n: sp.length, fixedOk, id: s.id, kind: s.kind, cls: el ? el.className : '', stacked: __ws.spots.filter(x => x !== s && d(x, s) < 22).length };
        }, s.id);
        const wantN = s.id === 'tucson12' ? 5 : 3;   // Tucson: center + 4 fixed casinos; Tulsa: center + fixed casino + fixed exchange
        wrap(s.id + ' on the map today as ' + ORDER[s.off] + ' (' + tz + ')', m && m.n === wantN && m.fixedOk && m.kind === ORDER[s.off] && m.cls.includes('kind-' + ORDER[s.off]) && !m.stacked, JSON.stringify(m));
        if (tz === 'America/Chicago') await pg.screenshot({ path: path.join(OUT, s.id + '_today.png') });
        await pg.close();
      }
    }
    wrap('no page errors', !L.errs.length, JSON.stringify(L.errs.slice(0, 5)));
  } finally { await L.close(); }
  console.log(fails ? fails + ' FAILED' : 'all passed');
  process.exit(fails ? 1 : 0);
})();
