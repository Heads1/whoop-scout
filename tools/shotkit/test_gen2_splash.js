// Gen 2 loading art (Red Giant; hidden until Gen 2 unlocks): html.ws-gen2 swaps the boot splash + title screen art to
// splash_gen2.webp once Gen 2 is live (D.GEN2_RELEASE 2027-01-02T05:00:00Z, trusted time). Covers: early paint (scripts stalled)
// before / at / after the unlock, December (Xmas keeps its art before the unlock), the trusted-time correction after load,
// Golden Day winning over Gen 2 (overlap simulated with the test preview), the latch / saved answer, and that the test
// overrides (?forcegen2=1, ?gen2=1) are ignored on the live channel.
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
const w = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const check = (name, ok, info = '') => { if (!ok) fails++; console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (info ? '  — ' + String(info).slice(0, 700) : '')); };
const T = (y, mo, d, h = 12) => new Date(y, mo - 1, d, h, 0, 0, 0).getTime();
const REL = Date.parse('2027-01-02T05:00:00Z');
const DEC10 = T(2026, 12, 10), DEC30 = T(2026, 12, 30), JAN1 = T(2027, 1, 1), BEFORE = REL - 60000, AT = REL + 1000, JAN2 = T(2027, 1, 2), MAR3 = T(2027, 3, 3), NOV15 = T(2026, 11, 15);

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  async function open(query, opts = {}) {
    const p = await b.newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.setViewport({ width: 412, height: 915 });
    await p.evaluateOnNewDocument((phone, live, ls) => {
      if (live) window.WS_CHANNEL = 'live';
      if (ls) try { Object.keys(ls).forEach(k => localStorage.setItem(k, ls[k])); } catch (e) {}
      if (phone) {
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
      await p.waitForFunction(() => window.__ws && __ws.map && __ws.save && __ws.syncGen2Splash, { timeout: 45000 });
      await w(1200);
    }
    return p;
  }
  const art = p => p.evaluate(() => {
    const t = document.createElement('div'); t.className = 'title-screen'; document.body.appendChild(t);
    const bg = getComputedStyle(t).backgroundImage; t.remove();
    const el = document.getElementById('boot-splash'); const bbg = el ? getComputedStyle(el).backgroundImage : '';
    const name = s => /splash_golden\.webp/.test(s) ? 'golden' : /splash_xmas\.webp/.test(s) ? 'xmas' : /splash_gen2\.webp/.test(s) ? 'gen2' : /splash\.webp/.test(s) ? 'normal' : (s || 'none');
    const rec = (() => { try { return JSON.parse(localStorage.getItem('ws-gen2-boot') || 'null'); } catch (e) { return null; } })();
    const cl = document.documentElement.classList;
    return { cls: cl.contains('ws-gen2'), gcls: cl.contains('ws-golden'), xcls: cl.contains('ws-xmas'), title: name(bg), boot: name(bbg), dataReady: !!window.WS_DATA, rec };
  });
  const decodeBg = p => p.evaluate(() => { const el = document.getElementById('boot-splash'); const m = /url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle(el).backgroundImage); return m ? new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = m[1]; }) : null; });
  const srvq = (server, phone) => '&clockguard=1&srvoffset=' + Math.round(server - (phone || Date.now()));

  try {
    check('art file game-web/img/splash_gen2.webp exists', fs.existsSync(path.join(ROOT, 'img/splash_gen2.webp')));
    // ---------- early paint, scripts still loading (phone clock decides)
    let p = await open('', { wait: 'boot', phone: JAN2 });
    let a = await art(p); await decodeBg(p); await w(150);
    await p.screenshot({ path: path.join(SHOTS, 'title_screen_gen2.png') });
    check('early paint on Jan 2 noon (after the unlock, scripts not loaded): ws-gen2 on <html>, boot splash uses splash_gen2.webp', a.cls && a.boot === 'gen2' && a.title === 'gen2' && !a.dataReady, JSON.stringify(a));
    await p.close();
    p = await open('', { wait: 'boot', phone: BEFORE });
    a = await art(p);
    check('early paint 1 minute before the unlock (still Golden Day, Jan 1 ET): no ws-gen2, golden art', !a.cls && a.gcls && a.boot === 'golden', JSON.stringify(a));
    await p.close();
    p = await open('', { wait: 'boot', phone: AT });
    a = await art(p);
    check('early paint right at the unlock (Jan 2 00:00 ET): Gen 2 art', a.cls && a.boot === 'gen2', JSON.stringify(a));
    await p.close();
    p = await open('', { wait: 'boot', phone: NOV15 });
    a = await art(p); await decodeBg(p); await w(150);
    await p.screenshot({ path: path.join(SHOTS, 'title_screen_before_gen2.png') });
    check('early paint on a normal day before Gen 2: original splash.webp', !a.cls && a.boot === 'normal' && !a.xcls, JSON.stringify(a));
    await p.close();
    p = await open('', { wait: 'boot', phone: DEC10 });
    a = await art(p);
    check('early paint in December (before Gen 2): Xmas art unchanged', !a.cls && a.xcls && a.boot === 'xmas', JSON.stringify(a));
    await p.close();
    p = await open('', { wait: 'boot', phone: JAN1 });
    a = await art(p);
    check('early paint on Golden Day (Jan 1): golden art, Gen 2 not live yet', a.gcls && !a.cls && a.boot === 'golden', JSON.stringify(a));
    await p.close();
    p = await open('', { wait: 'boot', phone: MAR3 });
    a = await art(p);
    check('early paint in March 2027: Gen 2 art is the default', a.cls && a.boot === 'gen2', JSON.stringify(a));
    await p.close();
    // priority: golden over gen2 if both classes are on
    p = await open('&forcegolden=1&forcegen2=1', { wait: 'boot', phone: NOV15 });
    a = await art(p); await decodeBg(p); await w(150);
    await p.screenshot({ path: path.join(SHOTS, 'title_screen_golden_over_gen2.png') });
    check('Golden wins over Gen 2 if both are on (?forcegolden=1&forcegen2=1): golden art', a.cls && a.gcls && a.boot === 'golden' && a.title === 'golden', JSON.stringify(a));
    await p.close();
    p = await open('&xmas=1&forcegen2=1', { wait: 'boot', phone: DEC10 });
    a = await art(p);
    check('Gen 2 replaces Xmas art if both classes are on (?xmas=1&forcegen2=1): gen2 art', a.cls && a.xcls && a.boot === 'gen2', JSON.stringify(a));
    await p.close();

    // ---------- full game, trusted (server) time decides
    p = await open(srvq(JAN2), {});
    a = await art(p);
    check('trusted Jan 2: ws-gen2 on, title screen + boot splash use the Gen 2 art, saved on', a.cls && a.title === 'gen2' && a.boot === 'gen2' && a.rec && a.rec.on === 1, JSON.stringify(a));
    const dec = await p.evaluate(() => __ws.gen2SplashDecision());
    check('gen2SplashDecision on Jan 2 = on / known', dec.on && dec.known, JSON.stringify(dec));
    await p.close();
    p = await open(srvq(BEFORE), {});
    a = await art(p);
    check('trusted 1 minute before the unlock (still Golden Day): no Gen 2 art, golden art, saved off', !a.cls && a.gcls && a.title === 'golden' && a.rec && a.rec.on === 0, JSON.stringify(a));
    await p.close();
    p = await open(srvq(DEC30), {});
    a = await art(p);
    check('trusted Dec 30: Xmas art still on, Gen 2 off', !a.cls && a.xcls && a.title === 'xmas', JSON.stringify(a));
    await p.close();
    p = await open(srvq(JAN1), {});
    a = await art(p);
    check('trusted Golden Day (Jan 1): golden art, Gen 2 off', a.gcls && !a.cls && a.title === 'golden', JSON.stringify(a));
    await p.close();
    p = await open(srvq(MAR3), {});
    a = await art(p);
    check('trusted March 2027: Gen 2 art', a.cls && a.title === 'gen2', JSON.stringify(a));
    await p.close();

    // trusted time corrects a wrong phone clock
    p = await open(srvq(DEC30, JAN2), { phone: JAN2 });
    a = await art(p);
    check('phone says Jan 2 but server time says Dec 30: corrected to the Xmas art after load', !a.cls && a.title === 'xmas' && a.rec && a.rec.on === 0, JSON.stringify(a));
    await p.close();
    p = await open(srvq(JAN2, DEC30), { phone: DEC30 });
    a = await art(p);
    check('phone says Dec 30 but server time says Jan 2: corrected to the Gen 2 art after load', a.cls && a.title === 'gen2', JSON.stringify(a));
    await p.close();
    // Golden Day overlapping Gen 2 (e.g. a time zone where local Jan 1 runs past the unlock): Golden wins
    p = await open(srvq(JAN2), {});
    await p.evaluate(() => { __ws.setTestEventPreview('golden'); __ws.syncGoldenClass(); __ws.syncGen2Splash(); });
    a = await art(p);
    check('Golden Day preview while Gen 2 is live (overlap): golden art wins', a.gcls && a.cls && a.title === 'golden' && a.boot === 'golden', JSON.stringify(a));
    await p.evaluate(() => { __ws.setTestEventPreview(''); __ws.syncGoldenClass(); });
    a = await art(p);
    check('preview off again: back to the Gen 2 art', !a.gcls && a.title === 'gen2', JSON.stringify(a));
    await p.close();
    // no server time yet (offline): the phone-clock guess is left alone, nothing saved
    p = await open('&clockguard=1', { phone: JAN2 });
    a = await art(p);
    const dk = await p.evaluate(() => __ws.gen2SplashDecision());
    check('no server time yet: decision known=false, phone-clock Gen 2 art kept, nothing saved', dk.known === false && a.cls && a.title === 'gen2' && a.rec === null, JSON.stringify({ dk, a }));
    await p.close();

    // saved answers used by the early script on the next cold start
    p = await open('', { wait: 'boot', phone: JAN2, ls: { 'ws-gen2-boot': JSON.stringify({ day: '2027-01-02', on: 0 }) } });
    a = await art(p);
    check('early paint on Jan 2 with today\'s saved "off" (server had said not yet): original art', !a.cls && a.boot === 'normal', JSON.stringify(a));
    await p.close();
    p = await open('', { wait: 'boot', phone: DEC30, ls: { 'ws-gen2-live': '1' } });
    a = await art(p);
    check('early paint with the Gen 2 latch set: Gen 2 art', a.cls && a.boot === 'gen2', JSON.stringify(a));
    await p.close();
    p = await open('', { wait: 'boot', phone: DEC30, ls: { 'ws-gen2-boot': JSON.stringify({ day: '2027-01-02', on: 1 }) } });
    a = await art(p);
    check('early paint with a saved "on": Gen 2 art even if the phone clock went back', a.cls && a.boot === 'gen2', JSON.stringify(a));
    await p.close();

    // ---------- test overrides: work on non-live, ignored on live
    p = await open(srvq(NOV15) + '&forcegen2=1', {});
    a = await art(p);
    check('non-live: ?forcegen2=1 before Gen 2 shows the Gen 2 art', a.cls && a.title === 'gen2', JSON.stringify(a));
    await p.close();
    p = await open(srvq(NOV15) + '&gen2=1', {});
    a = await art(p);
    check('non-live: ?gen2=1 before Gen 2 shows the Gen 2 art', a.cls && a.title === 'gen2', JSON.stringify(a));
    await p.close();
    p = await open(srvq(MAR3) + '&forcegen2=0', {});
    a = await art(p);
    check('non-live: ?forcegen2=0 after Gen 2 shows the original art', !a.cls && a.title === 'normal', JSON.stringify(a));
    await p.close();
    p = await open(srvq(NOV15) + '&forcegen2=1', { live: true });
    a = await art(p);
    const lv = await p.evaluate(() => ({ ch: window.WS_CHANNEL, hooks: __ws.testHooksAllowed(), d: __ws.gen2SplashDecision() }));
    check('LIVE: ?forcegen2=1 is ignored before Gen 2 (original art, class cleared, decision off)', lv.ch === 'live' && !lv.hooks && !lv.d.on && !a.cls && a.title === 'normal', JSON.stringify({ lv, a }));
    await p.close();
    p = await open(srvq(NOV15) + '&gen2=1', { live: true });
    a = await art(p);
    check('LIVE: ?gen2=1 is ignored before Gen 2 (original art)', !a.cls && a.title === 'normal', JSON.stringify(a));
    await p.close();
    p = await open(srvq(JAN2) + '&forcegen2=0', { live: true });
    a = await art(p);
    check('LIVE on trusted Jan 2: Gen 2 art (and ?forcegen2=0 cannot hide it)', a.cls && a.title === 'gen2', JSON.stringify(a));
    await p.close();
    p = await open(srvq(JAN1), { live: true });
    a = await art(p);
    check('LIVE on trusted Jan 1: golden art', a.gcls && a.title === 'golden', JSON.stringify(a));
    await p.close();

    // ---------- static: native launch theme + art, launcher icon untouched, hidden from patch notes
    const ma = fs.readFileSync(path.resolve(__dirname, '../../android/app/src/main/java/com/heads/whoopscout/MainActivity.java'), 'utf8');
    check('Android launch theme: Golden, then Xmas, then Gen 2, else Classic', /setTheme\(goldenDayNow\(\) \? R\.style\.AppTheme_Golden : \(inXmasWindow\(\) \? R\.style\.AppTheme_Xmas : \(gen2SplashNow\(\) \? R\.style\.AppTheme_Gen2 : R\.style\.AppTheme_Classic\)\)\)/.test(ma) && /GEN2_RELEASE_MS = 1798866000000L/.test(ma));
    const nat = path.resolve(__dirname, '../../android/app/src/main/res/drawable-nodpi/splash_art_gen2.webp');
    check('native Gen 2 launch art is the same file as the web art', fs.existsSync(nat) && fs.readFileSync(nat).equals(fs.readFileSync(path.join(ROOT, 'img/splash_gen2.webp'))));
    const man = fs.readFileSync(path.resolve(__dirname, '../../android/app/src/main/AndroidManifest.xml'), 'utf8');
    check('launcher icon: only the existing normal + Golden Day aliases', (man.match(/activity-alias/g) || []).length === 4 && !/gen2/i.test(man));
    const data = fs.readFileSync(path.join(ROOT, 'js/data.js'), 'utf8');
    check('not in patch notes', !/gen2 loading|splash_gen2|red giant/i.test(data));
  } catch (e) { fails++; console.log('FAIL  smoke crashed: ' + (e.stack || e)); }
  const real = errs.filter(m => !/Failed to load resource|net::ERR|WebGL|maplibre|Firebase|permission/i.test(m));
  check('no page errors', real.length === 0, real.slice(0, 3).join(' | '));
  console.log(fails ? 'RESULT: ' + fails + ' FAILED' : 'RESULT: ALL PASS');
  await b.close(); srv.close();
  process.exit(fails ? 1 : 0);
})();
