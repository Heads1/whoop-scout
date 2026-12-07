// Xmas event auto-end: Dec 31 (local) still ON, Jan 1 00:00 OFF, with no new build / patch note.
// Covers the shared helper, the boot script in index.html, the Android launch theme rule, the in-game features
// (html.ws-xmas, snow weather, snowmen, GiftCard Xmas rolls), owned Xmas drones/clothing staying, and a live midnight flip.
const fs = require('fs'), path = require('path'), vm = require('vm');
const { launch, check, w, at } = require('./xmas_smoke_lib');
const T = (mo, d, h = 12, mi = 0, s = 0, ms = 0) => new Date(2026, mo - 1, d, h, mi, s, ms).getTime();
(async () => {
  // ---- static: index.html boot script (runs before first paint) with a faked clock
  const html = fs.readFileSync(path.resolve(__dirname, '../../game-web/index.html'), 'utf8');
  const boot = /<script>\s*\(function \(\) \{\s*try \{\s*var q = [\s\S]*?<\/script>/.exec(html)[0].replace(/^<script>|<\/script>$/g, '');
  const runBoot = (now, cache) => {
    let res = null; const RealDate = Date;
    class FD extends RealDate { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }
    const ctx = { window: {}, location: { search: '' }, localStorage: { getItem: () => cache || null }, Date: FD, JSON, String, document: { documentElement: { classList: { toggle: (c, on) => { res = !!on; } } } } };
    vm.runInNewContext(boot, ctx); return res;
  };
  check('index.html boot script: Dec 31 23:59:59 ON', runBoot(T(12, 31, 23, 59, 59, 900)) === true);
  check('index.html boot script: Jan 1 00:00:00 OFF', runBoot(T(1, 1, 0, 0, 0, 0)) === false);
  check('index.html boot script: Jan 1 ignores a stale Dec 31 cache', runBoot(T(1, 1, 0, 5), JSON.stringify({ day: '2026-12-31', on: 1 })) === false);
  check('index.html boot script: Dec 1 00:00 ON, Nov 30 23:59 OFF (start date unchanged)', runBoot(T(12, 1, 0, 0)) === true && runBoot(T(11, 30, 23, 59, 59)) === false);
  // ---- static: Android launch splash theme uses the same Dec 1-31 calendar rule
  const ma = fs.readFileSync(path.resolve(__dirname, '../../android/app/src/main/java/com/heads/whoopscout/MainActivity.java'), 'utf8');
  check('Android launch theme: Xmas only when month==DECEMBER && day 1..31, else Classic', /month == Calendar\.DECEMBER && day >= 1 && day <= 31/.test(ma) && /setTheme\(inXmasWindow\(\) \? R\.style\.AppTheme_Xmas : R\.style\.AppTheme_Classic\)/.test(ma));

  const L = await launch();
  try {
    let p = await L.open(at(T(12, 31, 12)));
    const win = await p.evaluate(() => { const f = (...a) => __ws.xmasInWindow(new Date(...a)); return { nov30: f(2026, 10, 30, 23, 59, 59, 999), dec1: f(2026, 11, 1, 0, 0, 0, 0), dec31: f(2026, 11, 31, 23, 59, 59, 999), jan1: f(2027, 0, 1, 0, 0, 0, 0), jan1b: f(2027, 0, 1, 0, 0, 0, 1) }; });
    check('wsXmasInWindow: Dec 1 00:00 ON, Dec 31 23:59:59.999 ON, Jan 1 00:00 OFF, Nov 30 OFF', win.dec1 && win.dec31 && !win.jan1 && !win.jan1b && !win.nov30, JSON.stringify(win));
    const probe = async () => p.evaluate(() => {
      let variants = 0; for (let i = 0; i < 400; i++) { const r = __ws.giftRollDrone(); if (r.xmasVariant) variants++; }
      const sn = __ws.forceSnowmanNear ? __ws.forceSnowmanNear() : null;
      return { on: __ws.xmasOn(), cls: document.documentElement.classList.contains('ws-xmas'), weather: __ws.xmasEventWeather(), snow: __ws.computeSnowmen().length, variants, markers: document.querySelectorAll('.xmas-twinkle').length };
    });
    const dec31 = await probe();
    check('Dec 31 12:00: event ON (xmasOn, html.ws-xmas, snow weather, snowmen, GiftCard Xmas rolls)', dec31.on && dec31.cls && dec31.weather === 'snow' && dec31.snow > 0 && dec31.variants > 0, JSON.stringify(dec31));
    await p.close();

    // Jan 1 of the next year (the window only looks at the current year's Dec 1-31)
    p = await L.open(at(new Date(2027, 0, 1, 0, 0, 5).getTime()));
    const jan1 = await probe();
    check('Jan 1 00:00:05: event OFF (xmasOn, html.ws-xmas, snow weather, snowmen, GiftCard Xmas rolls)', !jan1.on && !jan1.cls && jan1.weather === null && jan1.snow === 0 && jan1.variants === 0, JSON.stringify(jan1));
    check('Jan 1: no Xmas pin twinkles left on the map', jan1.markers === 0);
    const keep = await p.evaluate(() => {
      const s = JSON.parse(JSON.stringify(__ws.save));
      const dr = JSON.parse(JSON.stringify(s.drones[0])); dr.id = 'd-keep-xmas'; dr.mon = 34; dr.shiny = true; dr.xmasVariant = true; s.drones.push(dr);
      s.ownedClothes = (s.ownedClothes || []).concat(['top:hoodie_snowflake', 'top:tee_xmastree', 'hat:beanie_snowflake']);
      s.dexXmas = { 34: 1 }; s.items.giftcard = 2;
      const n = __ws.normalizeSave(s);
      const x = n.drones.find(d => d.id === 'd-keep-xmas');
      return { drone: !!(x && x.xmasVariant && x.shiny), art: __ws.monSrc(34, 'm', true, false, true), clothes: ['top:hoodie_snowflake', 'top:tee_xmastree', 'hat:beanie_snowflake'].every(k => n.ownedClothes.includes(k)), dex: !!(n.dexXmas && n.dexXmas[34]), gift: n.items.giftcard === 2 };
    });
    check('Jan 1: owned Xmas drone keeps its Xmas variant + shiny + art; owned Xmas clothes, Xmas dex and GiftCards stay', keep.drone && /034-xs\.webp$/.test(keep.art) && keep.clothes && keep.dex && keep.gift, JSON.stringify(keep));
    await p.close();

    // ---- live flip: app open across Dec 31 -> Jan 1 local midnight
    const shift = T(12, 31, 23, 59, 50);
    p = await L.open(at(shift), { settle: 2500 });
    // put a Xmas twinkle-bearing pin on the map by forcing a render (shops/gyms near the mock position)
    const pre = await p.evaluate(() => ({ on: __ws.xmasOn(), cls: document.documentElement.classList.contains('ws-xmas'), tw: document.querySelectorAll('.xmas-twinkle').length, sn: document.querySelectorAll('.snowman-marker, [data-snowman]').length }));
    await w(13000);
    const post = await p.evaluate(() => { __ws.xmasFlipWatch(); return { on: __ws.xmasOn(), cls: document.documentElement.classList.contains('ws-xmas'), tw: document.querySelectorAll('.xmas-twinkle').length, weather: __ws.xmasEventWeather(), snow: __ws.computeSnowmen().length, boot: JSON.parse(localStorage.getItem('ws-xmas-boot') || 'null') }; });
    check('before midnight the event is ON', pre.on && pre.cls, JSON.stringify(pre));
    check('live flip at local midnight: class, twinkles, snow weather and snowmen switch off without a restart', !post.on && !post.cls && post.tw === 0 && post.weather === null && post.snow === 0 && post.boot && post.boot.on === 0, JSON.stringify(post));
    await p.close();
    check('no page errors', L.errs.length === 0, L.errs.slice(0, 3).join(' | '));
  } finally { await L.close(); }
})().catch(e => { console.log('FAIL  crashed: ' + e.message); process.exit(1); });
