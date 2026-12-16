// Smoke: permanent Whoop Casino at 123 Daniels Crescent, Ajax, ON (special spot 'ajaxdaniels').
// It must draw the timhortons map pin, act as a Whoop Casino (label, tap opens the casino), and stay that way on every
// date: a Wednesday evening (Hump Day PowerHour), Christmas and dates in 2027. Other casino pins keep the casino art.
const { launch, check, w } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const OUT = process.env.OUT || '/workspace/timmies/smoke-out';
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
const A = { lat: 43.868226, lon: -79.049787 };
const DATES = [
  ['Wed Dec 16 2026 18:30 (PowerHour)', 2026, 11, 16, 18, 30],
  ['Wed Dec 23 2026 18:30 (PowerHour)', 2026, 11, 23, 18, 30],
  ['Thu Dec 24 2026 (Christmas Eve)', 2026, 11, 24, 20, 0],
  ['Fri Dec 25 2026 (Christmas Day)', 2026, 11, 25, 12, 0],
  ['Fri Jan 1 2027', 2027, 0, 1, 12, 0],
  ['Sat Jul 3 2027', 2027, 6, 3, 12, 0],
  ['Sun Oct 31 2027 (Halloween)', 2027, 9, 31, 19, 0],
];
const pad = n => String(n).padStart(2, '0');
// Compare the drawn pin canvas with the timhortons and casino art, drawn the same way.
const PIXELS = () => {
  const s = __ws.spots.find(x => x.special === 'ajaxdaniels') || null;
  const m = s && __ws.markers.get(s.id);
  const el = m && m.getElement();
  const cv = el && el.querySelector('canvas');
  const ref = (kind) => { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; WhoopSprites.drawMapPin(c, kind, { cooling: el.dataset.cooling === '1' }); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; };
  const diff = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); return d; };
  let px = null;
  if (cv) {
    const got = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    px = { vsTim: diff(got, ref('timhortons')), vsCasino: diff(got, ref('casino')), dataKind: cv.dataset.kind, w: cv.width, h: cv.height };
  }
  const others = __ws.spots.filter(x => x.kind === 'casino' && x.special !== 'ajaxdaniels').map(x => {
    const mm = __ws.markers.get(x.id), e = mm && mm.getElement(), c = e && e.querySelector('canvas');
    return { special: x.special || null, icon: x.icon || null, dataKind: c ? c.dataset.kind : null };
  });
  return { spot: s, cls: el && el.className, px, others, def: WS_DATA.SPECIAL_SPOTS.find(d => d.id === 'ajaxdaniels') || null };
};
(async () => {
  const L = await launch();
  try {
    const summary = [];
    for (const [label, y, mo, d, h, mi] of DATES) {
      const ts = new Date(y, mo, d, h, mi).getTime();
      const key = y + '-' + pad(mo + 1) + '-' + pad(d);
      const p = await L.open('&lvl=30&spotday=' + key + '&clockguard=1&srvoffset=0', { mock: '43.867776,-79.049787', settle: 3000,
        init: (phoneTs) => { const real0 = Date.now(), R = Date; class F extends R { constructor(...a) { if (a.length) super(...a); else super(phoneTs + (R.now() - real0)); } static now() { return phoneTs + (R.now() - real0); } } window.Date = F; }, initArg: ts });
      await w(2500);
      const m = await p.evaluate(PIXELS);
      const s = m.spot;
      wrap(label + ': Ajax spot is on the map as a Whoop Casino', !!s && s.kind === 'casino' && s.label === 'Whoop Casino' && /kind-casino/.test(m.cls || ''), JSON.stringify(s));
      wrap(label + ': at 123 Daniels Crescent coordinates', !!s && s.lat === A.lat && s.lon === A.lon, JSON.stringify(s && [s.lat, s.lon]));
      wrap(label + ': pin canvas uses the timhortons icon', !!m.px && m.px.dataKind === 'timhortons' && m.px.vsTim === 0 && m.px.vsCasino > 0, JSON.stringify(m.px));
      wrap(label + ': other casino pins keep the casino art', m.others.every(o => !o.icon && o.dataKind !== 'timhortons'), JSON.stringify(m.others));
      // tap: must open the Whoop Casino screen
      const r = await p.evaluate(() => { const s = __ws.spots.find(x => x.special === 'ajaxdaniels'); const e = __ws.markers.get(s.id).getElement().getBoundingClientRect(); return { x: e.x + e.width / 2, y: e.y + e.height / 2 }; });
      await p.mouse.click(r.x, r.y); await w(2500);
      const opened = await p.evaluate(() => { const c = document.getElementById('casino-screen'); return !!(c && c.offsetParent !== null); });
      wrap(label + ': tapping it opens the Whoop Casino', opened, '');
      summary.push({ label, kind: s && s.kind, px: m.px, opened });
      if (label.startsWith('Wed Dec 16')) await p.screenshot({ path: path.join(OUT, 'ajax_powerhour.png') });
      if (label.startsWith('Fri Dec 25')) await p.screenshot({ path: path.join(OUT, 'ajax_xmas.png') });
      await p.close();
    }
    const p = await L.open('&lvl=30');
    const sweep = await p.evaluate(() => {
      const def = WS_DATA.SPECIAL_SPOTS.find(d => d.id === 'ajaxdaniels');
      const bad = [];
      for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2029, 0, 1); t += 86400000) {
        const k = new Date(t).toISOString().slice(0, 10);
        const s = def && __ws.specialSpotFor(def, k);
        if (!s || s.kind !== 'casino' || s.icon !== 'timhortons' || s.lat !== def.lat || s.lon !== def.lon) bad.push(k);
      }
      const tucson = WS_DATA.SPECIAL_SPOTS.filter(d => /^tucson12[nesw]$/.test(d.id));
      return { def, bad: bad.slice(0, 5), badN: bad.length, tucsonFixed: tucson.length === 4 && tucson.every(d => d.fixed === 'casino' && !d.icon), far: __ws.spots.some(s => s.special) };
    });
    wrap('data sweep 2026-2028 every day: Ajax spot stays a casino with the timhortons icon at the same coordinates', !!sweep.def && sweep.def.fixed === 'casino' && sweep.badN === 0, JSON.stringify(sweep));
    wrap('the four Tucson fixed casinos are unchanged (no icon override)', sweep.tucsonFixed, '');
    wrap('special spots not added for a player far away', !sweep.far, '');
    await p.close();
    wrap('no page errors', !L.errs.length, JSON.stringify(L.errs.slice(0, 5)));
    console.log(JSON.stringify(summary));
  } finally { await L.close(); }
  console.log(fails ? fails + ' FAILED' : 'all passed');
  process.exit(fails ? 1 : 0);
})();
