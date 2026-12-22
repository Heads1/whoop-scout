// Smoke: permanent Whoop Casino at 801 Eden Court, Frederick, MD 21701 (special spot "frederickeden").
// It must be a Whoop Casino with the normal casino map pin, and tapping it opens the casino, on every date: Wednesdays
// (Hump Day PowerHour), Christmas, New Year and dates in 2027. The Ajax Tim Hortons pin and Tucson casinos stay as they were.
const { launch, check, w } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const OUT = process.env.OUT || '/workspace/frederick/smoke-out';
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
const A = { lat: 39.433700, lon: -77.392945 };
const DATES = [
  ['Wed Dec 16 2026 17:30 (PowerHour countdown)', 2026, 11, 16, 17, 30],
  ['Wed Dec 16 2026 18:30 (PowerHour)', 2026, 11, 16, 18, 30],
  ['Wed Dec 23 2026 18:30 (PowerHour)', 2026, 11, 23, 18, 30],
  ['Thu Dec 24 2026 (Christmas Eve)', 2026, 11, 24, 20, 0],
  ['Fri Dec 25 2026 (Christmas Day)', 2026, 11, 25, 12, 0],
  ['Fri Jan 1 2027', 2027, 0, 1, 12, 0],
  ['Sat Jul 3 2027', 2027, 6, 3, 12, 0],
  ['Sun Oct 31 2027 (Halloween)', 2027, 9, 31, 19, 0],
];
const pad = n => String(n).padStart(2, '0');
const PIXELS = () => {
  const s = __ws.spots.find(x => x.special === 'frederickeden') || null;
  const m = s && __ws.markers.get(s.id);
  const el = m && m.getElement();
  const cv = el && el.querySelector('canvas');
  const ref = (kind) => { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; WhoopSprites.drawMapPin(c, kind, { cooling: el.dataset.cooling === '1' }); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; };
  const diff = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); return d; };
  let px = null;
  if (cv) {
    const got = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    px = { vsCasino: diff(got, ref('casino')), vsTim: diff(got, ref('timhortons')), dataKind: cv.dataset.kind };
  }
  return { spot: s, cls: el && el.className, px, specials: __ws.spots.filter(x => x.special).map(x => x.special + ':' + x.kind) };
};
(async () => {
  const L = await launch();
  try {
    const summary = [];
    for (const [label, y, mo, d, h, mi] of DATES) {
      const ts = new Date(y, mo, d, h, mi).getTime();
      const key = y + '-' + pad(mo + 1) + '-' + pad(d);
      const p = await L.open('&lvl=30&spotday=' + key + '&clockguard=1&srvoffset=0', { mock: A.lat + ',' + A.lon, settle: 3000,
        init: (phoneTs) => { const real0 = Date.now(), R = Date; class F extends R { constructor(...a) { if (a.length) super(...a); else super(phoneTs + (R.now() - real0)); } static now() { return phoneTs + (R.now() - real0); } } window.Date = F; }, initArg: ts });
      await w(2500);
      const m = await p.evaluate(PIXELS);
      const s = m.spot;
      wrap(label + ': Frederick spot is on the map as a Whoop Casino', !!s && s.kind === 'casino' && s.label === 'Whoop Casino' && /kind-casino/.test(m.cls || ''), JSON.stringify(s));
      wrap(label + ': at 801 Eden Court coordinates', !!s && s.lat === A.lat && s.lon === A.lon, JSON.stringify(s && [s.lat, s.lon]));
      wrap(label + ': pin canvas uses the normal casino icon', !!m.px && m.px.dataKind === 'casino' && m.px.vsCasino === 0 && m.px.vsTim > 0 && !s.icon, JSON.stringify(m.px));
      const r = await p.evaluate(() => { const s = __ws.spots.find(x => x.special === 'frederickeden'); __ws.map.jumpTo({ center: [s.lon, s.lat] }); return true; });
      await w(1200);
      if (label.startsWith('Wed Dec 16 2026 18:30')) await p.screenshot({ path: path.join(OUT, 'frederick_powerhour.png') });
      if (label.startsWith('Fri Dec 25')) await p.screenshot({ path: path.join(OUT, 'frederick_xmas.png') });
      const pt = await p.evaluate(() => { const s = __ws.spots.find(x => x.special === 'frederickeden'); const e = __ws.markers.get(s.id).getElement().getBoundingClientRect(); return { x: e.x + e.width / 2, y: e.y + e.height / 2 }; });
      await p.mouse.click(pt.x, pt.y); await w(2500);
      const opened = await p.evaluate(() => { const c = document.getElementById('casino-screen'); return !!(c && c.offsetParent !== null); });
      wrap(label + ': tapping it opens the Whoop Casino', opened, '');
      summary.push({ label, kind: s && s.kind, px: m.px, opened, specials: m.specials });
      await p.close();
    }
    const p = await L.open('&lvl=30');
    const sweep = await p.evaluate(() => {
      const def = WS_DATA.SPECIAL_SPOTS.find(d => d.id === 'frederickeden');
      const bad = [];
      for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2029, 0, 1); t += 86400000) {
        const k = new Date(t).toISOString().slice(0, 10);
        const s = def && __ws.specialSpotFor(def, k);
        if (!s || s.kind !== 'casino' || s.icon || s.lat !== def.lat || s.lon !== def.lon) bad.push(k);
      }
      const ajax = WS_DATA.SPECIAL_SPOTS.find(d => d.id === 'ajaxdaniels');
      const tucson = WS_DATA.SPECIAL_SPOTS.filter(d => /^tucson12[nesw]$/.test(d.id));
      const linth = WS_DATA.SPECIAL_SPOTS.find(d => d.id === 'linthicumcheddington');
      return { def, bad: bad.slice(0, 5), badN: bad.length, ajaxOk: !!ajax && ajax.fixed === 'casino' && ajax.icon === 'timhortons', tucsonFixed: tucson.length === 4 && tucson.every(d => d.fixed === 'casino' && !d.icon),  linthOk: !!linth && linth.fixed === 'casino' && !linth.icon && linth.lat === 39.216428 && linth.lon === -76.657872, far: __ws.spots.some(s => s.special), n: WS_DATA.SPECIAL_SPOTS.length };
    });
    wrap('data sweep 2026-2028 every day: Frederick spot stays a casino with the normal icon at the same coordinates', !!sweep.def && sweep.def.fixed === 'casino' && sweep.badN === 0, JSON.stringify(sweep));
    wrap('Ajax Tim Hortons casino, the four Tucson fixed casinos and the Linthicum casino are unchanged', sweep.ajaxOk && sweep.tucsonFixed && sweep.linthOk, JSON.stringify(sweep));
    const fx = await p.evaluate(() => WS_DATA.SPECIAL_SPOTS.filter(d => d.fixed === 'casino').map(d => d.id + '@' + d.lat + ',' + d.lon + (d.icon ? ':' + d.icon : '')));
    const want = ['tucson12n@32.221977,-110.87056', 'tucson12e@32.22063,-110.868967', 'tucson12s@32.219283,-110.87056', 'tucson12w@32.22063,-110.872153', 'ajaxdaniels@43.868226,-79.049787:timhortons', 'linthicumcheddington@39.216428,-76.657872', 'frederickeden@39.4337,-77.392945', 'tulsa63casino@36.07245,-95.89404'];
    wrap('fixed casino list = the 6 existing permanent casinos unchanged + Frederick at 39.433700,-77.392945', JSON.stringify(fx) === JSON.stringify(want), JSON.stringify(fx));
    wrap('special spots not added for a player far away', !sweep.far, '');
    await p.close();
    wrap('no page errors', !L.errs.length, JSON.stringify(L.errs.slice(0, 5)));
    console.log(JSON.stringify(summary));
  } finally { await L.close(); }
  console.log(fails ? fails + ' FAILED' : 'all passed');
  process.exit(fails ? 1 : 0);
})();
