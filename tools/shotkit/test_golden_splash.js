// Golden Day loading art (hidden New Year's Day surprise): html.ws-golden swaps the boot splash + title screen art to
// splash_golden.webp. Covers: early paint (scripts stalled) on Jan 1 / a normal day / December, the trusted-time correction after
// load, the master switch (EVENTS.newyear.on), Golden beating Xmas, the same-day cache, and that the test overrides
// (?forcegolden=1, the Preview New Year's Day switch) are ignored on the live channel.
// Screenshots go to $GD_SHOTS (default /workspace/golden-day-art/wired); nothing in the repo is rewritten.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const SHOTS = process.env.GD_SHOTS || '/workspace/golden-day-art/wired';
try { fs.mkdirSync(SHOTS, { recursive: true }); } catch (e) {}
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json' };
let delayJsMs = 0;
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  const send = () => { s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); };
  if (delayJsMs > 0 && path.extname(f) === '.js') setTimeout(send, delayJsMs); else send();
});
const __ws_pv = v => v === 'golden';
const w = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const check = (name, ok, info = '') => { if (!ok) fails++; console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (info ? '  — ' + String(info).slice(0, 700) : '')); };
const T = (y, mo, d, h = 12) => new Date(y, mo - 1, d, h, 0, 0, 0).getTime();
const JAN1 = T(2027, 1, 1), JUN15 = T(2026, 11, 15), DEC10 = T(2026, 12, 10), JAN2 = T(2027, 1, 2);

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  // opts: phone = the phone's clock (ms), live = WS_CHANNEL 'live', ls = localStorage seed, wait = 'boot' (stalled scripts) | 'game'
  async function open(query, opts = {}) {
    const p = await b.newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.setViewport({ width: 412, height: 915 });
    await p.evaluateOnNewDocument((phone, live, ls) => {
      if (live) window.WS_CHANNEL = 'live';
      if (ls) try { Object.keys(ls).forEach(k => localStorage.setItem(k, ls[k])); } catch (e) {}
      if (phone) {   // phone clock = `phone` (advancing), so the early script's new Date() sees it
        const RD = Date, off = phone - RD.now();
        class FD extends RD { constructor(...a) { if (a.length === 0) super(RD.now() + off); else super(...a); } static now() { return RD.now() + off; } }
        window.Date = FD;
      }
    }, opts.phone || 0, !!opts.live, opts.ls || null);
    const base = 'http://127.0.0.1:' + port + '/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&shot=1';
    if (opts.wait === 'boot') {
      delayJsMs = 2500;
      p.goto(base + query, { waitUntil: 'load', timeout: 60000 }).catch(() => {});
      await p.waitForFunction(() => { const el = document.getElementById('boot-splash'); return el && /splash/.test(getComputedStyle(el).backgroundImage || ''); }, { timeout: 15000 });
    } else {
      delayJsMs = 0;
      await p.goto(base + '&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22' + query, { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__ws && __ws.map && __ws.save && __ws.syncGoldenClass, { timeout: 45000 });
      await w(1200);
    }
    return p;
  }
  const art = p => p.evaluate(() => {
    const t = document.createElement('div'); t.className = 'title-screen'; document.body.appendChild(t);
    const bg = getComputedStyle(t).backgroundImage; t.remove();
    const el = document.getElementById('boot-splash'); const bbg = el ? getComputedStyle(el).backgroundImage : '';
    const name = s => /splash_golden\.webp/.test(s) ? 'golden' : /splash_xmas\.webp/.test(s) ? 'xmas' : /splash_gen2\.webp/.test(s) ? 'gen2' : /splash\.webp/.test(s) ? 'normal' : (s || 'none');
    const rec = (() => { try { return JSON.parse(localStorage.getItem('ws-golden-boot') || 'null'); } catch (e) { return null; } })();
    return { cls: document.documentElement.classList.contains('ws-golden'), xcls: document.documentElement.classList.contains('ws-xmas'), title: name(bg), boot: name(bbg), dataReady: !!window.WS_DATA, rec };
  });
  const decodeBg = p => p.evaluate(() => { const el = document.getElementById('boot-splash'); const m = /url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle(el).backgroundImage); return m ? new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = m[1]; }) : null; });

  try {
    // ---------- early paint, scripts still loading (phone date decides, like the Xmas early script)
    let p = await open('', { wait: 'boot', phone: JAN1 });
    let a = await art(p); await decodeBg(p); await w(150);
    await p.screenshot({ path: path.join(SHOTS, 'title_screen_golden_day.png') });
    check('early paint on Jan 1 (phone date, scripts not loaded): ws-golden on <html>, boot splash uses splash_golden.webp', a.cls && a.boot === 'golden' && !a.dataReady, JSON.stringify(a));
    await p.close();
    p = await open('', { wait: 'boot', phone: JUN15 });
    a = await art(p); await decodeBg(p); await w(150);
    await p.screenshot({ path: path.join(SHOTS, 'title_screen_normal_day.png') });
    check('early paint on a normal day: no ws-golden, original splash.webp', !a.cls && a.boot === 'normal' && !a.xcls, JSON.stringify(a));
    await p.close();
    p = await open('', { wait: 'boot', phone: DEC10 });
    a = await art(p);
    check('early paint in December: Xmas art, no golden', !a.cls && a.xcls && a.boot === 'xmas', JSON.stringify(a));
    await p.close();
    p = await open('', { wait: 'boot', phone: JAN2 });
    a = await art(p);
    check('early paint on Jan 2: golden off, Gen 2 art (Gen 2 unlocks Jan 2 00:00 ET)', !a.cls && !a.xcls && a.boot === 'gen2', JSON.stringify(a));
    await p.close();
    p = await open('&xmas=1&forcegolden=1', { wait: 'boot', phone: DEC10 });
    a = await art(p);
    check('Golden beats Xmas if both are on (?xmas=1&forcegolden=1): golden art', a.cls && a.xcls && a.boot === 'golden' && a.title === 'golden', JSON.stringify(a));
    await p.close();

    // ---------- full game, trusted (server) time decides
    const srv = (server, phone) => '&clockguard=1&srvoffset=' + Math.round(server - (phone || Date.now()));
    p = await open(srv(JAN1), {});
    a = await art(p);
    check('trusted Jan 1: ws-golden on, title screen + boot splash use the golden art, today cached on', a.cls && a.title === 'golden' && a.boot === 'golden' && a.rec && a.rec.on === 1 && a.rec.day === '2027-01-01', JSON.stringify(a));
    const dec = await p.evaluate(() => __ws.goldenDayDecision());
    check('goldenDayDecision on Jan 1 = on / known / master on', dec.on && dec.known && dec.master, JSON.stringify(dec));
    // master switch off => normal art, cached off
    const off = await p.evaluate(() => { WS_DATA.EVENTS.newyear.on = false; const r = __ws.syncGoldenClass(); const d = __ws.goldenDayDecision(); WS_DATA.EVENTS.newyear.on = true; return { r, d }; });
    a = await art(p);
    check('EVENTS.newyear.on = false: golden off, class removed, normal art, cached off, decision master=false', off.r === false && !off.d.on && off.d.master === false && !a.cls && a.title === 'normal' && a.rec && a.rec.on === 0, JSON.stringify({ off, a }));
    const back = await p.evaluate(() => __ws.syncGoldenClass());
    check('switch back on: golden again without a restart', back === true);
    await p.close();

    p = await open(srv(JUN15), {});
    a = await art(p);
    check('trusted Jun 15: normal art, no golden class', !a.cls && a.title === 'normal' && a.boot === 'normal' && a.rec && a.rec.on === 0, JSON.stringify(a));
    await p.close();
    p = await open(srv(DEC10), {});
    a = await art(p);
    check('trusted Dec 10: Xmas art still on, golden off', !a.cls && a.xcls && a.title === 'xmas', JSON.stringify(a));
    await p.close();
    p = await open(srv(JAN2), {});
    a = await art(p);
    check('trusted Jan 2: golden off, Gen 2 art (the day after)', !a.cls && a.title === 'gen2', JSON.stringify(a));
    await p.close();

    // trusted time corrects a wrong phone clock
    const WRONG = T(2027, 1, 1, 9);
    p = await open(srv(JUN15, WRONG), { phone: WRONG });
    a = await art(p);
    check('phone says Jan 1 but server time says Jun 15: corrected to the normal art after load', !a.cls && a.title === 'normal' && a.rec && a.rec.on === 0, JSON.stringify(a));
    await p.close();
    p = await open(srv(JAN1, T(2027, 6, 15)), { phone: T(2027, 6, 15) });
    a = await art(p);
    check('phone says Jun 15 but server time says Jan 1: corrected to golden after load', a.cls && a.title === 'golden', JSON.stringify(a));
    await p.close();
    // no server time at all (offline): the phone-date guess is left alone, nothing cached
    p = await open('&clockguard=1', { phone: JAN1 });
    a = await art(p);
    const dk = await p.evaluate(() => __ws.goldenDayDecision());
    check('no server time yet: decision known=false, phone-date art kept, nothing cached', dk.known === false && a.cls && a.title === 'golden' && a.rec === null, JSON.stringify({ dk, a }));
    await p.close();

    // same-day cache is used by the early script on the next cold start (master switch seen off earlier today)
    p = await open('', { wait: 'boot', phone: JAN1, ls: { 'ws-golden-boot': JSON.stringify({ day: '2027-01-01', on: 0 }) } });
    a = await art(p);
    check('early paint on Jan 1 with today\'s cached "off": normal art (cache beats the phone date)', !a.cls && a.boot === 'normal', JSON.stringify(a));
    await p.close();
    p = await open('', { wait: 'boot', phone: JAN1, ls: { 'ws-golden-boot': JSON.stringify({ day: '2026-12-31', on: 1 }) } });
    a = await art(p);
    check('early paint on Jan 1 with yesterday\'s cache: ignored, phone date decides', a.cls && a.boot === 'golden', JSON.stringify(a));
    await p.close();

    // ---------- test overrides: work on non-live, ignored on live
    p = await open(srv(JUN15) + '&forcegolden=1', {});
    a = await art(p);
    check('non-live: ?forcegolden=1 on a normal day shows the golden art', a.cls && a.title === 'golden', JSON.stringify(a));
    await p.close();
    p = await open(srv(JUN15), {});
    await p.evaluate(() => { __ws.setTestEventPreview('golden'); __ws.syncGoldenClass(); });
    a = await art(p);
    check('non-live: the Preview New Year\'s Day switch (set after load, then synced) shows the golden art', a.cls && a.title === 'golden' && __ws_pv(await p.evaluate(() => __ws.testEventPreview())), JSON.stringify(a));
    await p.close();
    p = await open('', { wait: 'boot', phone: JUN15, ls: { 'whoopscout.testEvent': 'golden' } });
    a = await art(p);
    check('non-live early paint: the Preview New Year\'s Day switch is read before first paint', a.cls && a.boot === 'golden', JSON.stringify(a));
    await p.close();
    p = await open(srv(JUN15) + '&forcegolden=1', { live: true });
    await p.evaluate(() => { localStorage.setItem('whoopscout.testEvent', 'golden'); __ws.syncGoldenClass(true); });
    a = await art(p);
    const lv = await p.evaluate(() => ({ ch: window.WS_CHANNEL, hooks: __ws.testHooksAllowed(), pv: __ws.testEventPreview(), d: __ws.goldenDayDecision() }));
    check('LIVE: ?forcegolden=1 and the preview switch are ignored (normal art, class cleared, decision off)', lv.ch === 'live' && !lv.hooks && lv.pv === '' && !lv.d.on && !a.cls && a.title === 'normal', JSON.stringify({ lv, a }));
    await p.close();
    p = await open(srv(JAN1), { live: true });
    a = await art(p);
    check('LIVE on trusted Jan 1: golden art (the real event still works)', a.cls && a.title === 'golden', JSON.stringify(a));
    await p.close();
  } catch (e) { fails++; console.log('FAIL  smoke crashed: ' + (e.stack || e)); }
  const real = errs.filter(m => !/Failed to load resource|net::ERR|WebGL|maplibre|Firebase|permission/i.test(m));
  check('no page errors', real.length === 0, real.slice(0, 3).join(' | '));
  console.log(fails ? 'RESULT: ' + fails + ' FAILED' : 'RESULT: ALL PASS');
  await b.close(); srv.close();
  process.exit(fails ? 1 : 0);
})();
