// Smoke: four permanent Whoop Casinos in a 150 m circle (N/E/S/W) around the Tucson special spot (5711 E 12th St).
// They must be casinos on every date: rotating days, Wednesdays (Hump Day PowerHour) and holidays.
const { launch, check, w, at } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const OUT = process.env.OUT || '/workspace/tucson-casino/out';
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
const C = { lat: 32.22063, lon: -110.87056 };
const NEW = ['tucson12n', 'tucson12e', 'tucson12s', 'tucson12w'];
const dist = (a, b) => Math.hypot((a.lat - b.lat) * 111320, (a.lon - b.lon) * 111320 * Math.cos(a.lat * Math.PI / 180));
const DATES = [
  ['Tue Dec 15 2026 (center = casino)', 2026, 11, 15, 13, 0],
  ['Wed Dec 16 2026 12:00', 2026, 11, 16, 12, 0],
  ['Wed Dec 16 2026 18:30 (PowerHour)', 2026, 11, 16, 18, 30],
  ['Wed Dec 23 2026 18:30 (PowerHour)', 2026, 11, 23, 18, 30],
  ['Thu Dec 24 2026 (Christmas Eve)', 2026, 11, 24, 20, 0],
  ['Fri Dec 25 2026 (Christmas Day)', 2026, 11, 25, 12, 0],
  ['Thu Dec 31 2026 (New Years Eve)', 2026, 11, 31, 23, 0],
  ['Fri Jan 1 2027 (New Years / Golden Day)', 2027, 0, 1, 12, 0],
  ['Sat Jan 2 2027', 2027, 0, 2, 12, 0],
  ['Sun Jul 4 2027', 2027, 6, 4, 12, 0],
  ['Sun Oct 31 2027 (Halloween)', 2027, 9, 31, 19, 0],
  ['Tue Dec 14 2027', 2027, 11, 14, 9, 0],
];
const pad = n => String(n).padStart(2, '0');
(async () => {
  const L = await launch();
  try {
    const summary = [];
    for (const [label, y, mo, d, h, mi] of DATES) {
      const ts = new Date(y, mo, d, h, mi).getTime();
      const key = y + '-' + pad(mo + 1) + '-' + pad(d);
      const p = await L.open('&lvl=30&spotday=' + key + '&clockguard=1&srvoffset=0', { mock: '32.220630,-110.870560', settle: 3000,
        init: (phoneTs) => { const real0 = Date.now(), R = Date; class F extends R { constructor(...a) { if (a.length) super(...a); else super(phoneTs + (R.now() - real0)); } static now() { return phoneTs + (R.now() - real0); } } window.Date = F; }, initArg: ts });
      await w(2000);
      const m = await p.evaluate((ids) => {
        const sp = __ws.spots;
        const news = ids.map(id => sp.find(s => s.special === id) || null);
        const center = sp.find(s => s.special === 'tucson12') || null;
        const mk = s => { const e = s && __ws.markers.get(s.id) && __ws.markers.get(s.id).getElement(); return e ? e.className : ''; };
        const casinos = sp.filter(s => s.kind === 'casino').map(s => ({ id: s.id, special: s.special || null }));
        return {
          dow: new Date().getDay(), ph: (() => { try { return !!__ws.powerHourNow(); } catch (e) { return 'n/a'; } })(),
          news: news.map(s => s ? { special: s.special, id: s.id, kind: s.kind, label: s.label, lat: s.lat, lon: s.lon, cls: mk(s) } : null),
          center: center ? { kind: center.kind, id: center.id } : null,
          centerKindFn: __ws.specialSpotKind(WS_DATA.SPECIAL_SPOTS.find(x => x.id === 'tucson12')),
          casinos,
        };
      }, NEW);
      const allNew = m.news.every(s => s && s.kind === 'casino' && s.label === 'Whoop Casino' && s.cls.includes('kind-casino'));
      const geo = m.news.every(s => s && Math.abs(dist(C, s) - 150) < 1);
      const present = NEW.every(id => m.casinos.some(c => c.special === id));
      const dow = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][m.dow];
      wrap(label + ' [' + dow + ', PowerHour live=' + m.ph + ']: 4 new spots are Whoop Casinos on the map', allNew, JSON.stringify(m.news.map(s => s && s.kind)));
      wrap(label + ': each 150 m from center', geo, JSON.stringify(m.news.map(s => s && dist(C, s).toFixed(1))));
      wrap(label + ': center spot unchanged (rotation says ' + m.centerKindFn + ')', m.center && m.center.kind === m.centerKindFn, JSON.stringify(m.center));
      wrap(label + ': 4 new casinos among map casino pins (' + m.casinos.length + ' total)', present, JSON.stringify(m.casinos.map(c => c.special || c.id)));
      summary.push({ label, dow, ph: m.ph, news: m.news.map(s => s && s.kind), center: m.center && m.center.kind, casinos: m.casinos.length });
      if (label.startsWith('Wed Dec 16 2026 18:30')) await p.screenshot({ path: path.join(OUT, 'tucson_powerhour.png') });
      if (label.startsWith('Fri Dec 25')) await p.screenshot({ path: path.join(OUT, 'tucson_xmas.png') });
      await p.close();
    }
    const p = await L.open('&lvl=30');
    const sweep = await p.evaluate(() => {
      const defs = WS_DATA.SPECIAL_SPOTS.filter(d => /^tucson12[nesw]$/.test(d.id));
      const bad = [];
      for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2029, 0, 1); t += 86400000) {
        const k = new Date(t).toISOString().slice(0, 10);
        for (const d of defs) { const s = __ws.specialSpotFor(d, k); if (!s || s.kind !== 'casino' || s.lat !== d.lat || s.lon !== d.lon) bad.push(d.id + '@' + k); }
      }
      const center = WS_DATA.SPECIAL_SPOTS.find(d => d.id === 'tucson12');
      return { n: defs.length, bad: bad.slice(0, 5), badN: bad.length, centerRot: center.rotation.length, centerFixed: center.fixed || null, far: __ws.spots.some(s => s.special) };
    });
    wrap('data sweep 2026-2028 every day: all 4 fixed casinos stay casino at the same coordinates', sweep.n === 4 && sweep.badN === 0, JSON.stringify(sweep));
    wrap('center Tucson spot still rotating (8-step rotation, not fixed)', sweep.centerRot === 8 && !sweep.centerFixed, '');
    wrap('special spots not added for a player far away', !sweep.far, '');
    await p.close();
    wrap('no page errors', !L.errs.length, JSON.stringify(L.errs.slice(0, 5)));
    console.log(JSON.stringify(summary));
  } finally { await L.close(); }
  console.log(fails ? fails + ' FAILED' : 'all passed');
  process.exit(fails ? 1 : 0);
})();
