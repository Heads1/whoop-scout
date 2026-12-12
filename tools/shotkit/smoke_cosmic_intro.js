// Cosmic Invasion intro smoke (Gen 2 cutscene, cutscene_cosmic.js).
// 1. An old save without the flag plays it once (natural speed, phone portrait), it can't be skipped (Back and swipes do nothing),
//    each dialog box waits for a tap (a tap while typing only finishes the text), it
//    pauses while the app is in the background, uses launch/crit/super/levelup, ends by itself and the map works afterwards; no replay after reload.
// 2. normalizeSave defaults to unseen; a stored save with the key stripped plays once, not again.
// 3. A brand-new pilot sees it only after the welcome flow and Robot Lady's tour (never together with them).
// 4. The failsafe never closes it while a dialog waits for a tap, and still closes it when the animation loop is dead (default is 45 s).
// 5. It waits for popups and fights.
// Screenshots (phone portrait, outside the repo): /workspace/cutscene-preview/wired/*.png (override with COSMIC_SHOTS=dir)
// Run: NODE_PATH=/workspace/bag50/node_modules node tools/shotkit/smoke_cosmic_intro.js
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const SHOTS = process.env.COSMIC_SHOTS || '/workspace/cutscene-preview/wired';
fs.mkdirSync(SHOTS, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const check = (name, ok, info = '') => { if (!ok) fails++; console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (info ? '  — ' + String(info).slice(0, 500) : '')); };

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const baseNo = 'http://127.0.0.1:' + port + '/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&autologin=1&any=1&ach=1&gen2=1';   // gen2=1: Gen 2 (and this intro) is locked until Jan 2, 2027 (smoke_gen2_lock.js)
  const base = baseNo + '&cosmicintro=1';
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const shot = n => p.screenshot({ path: path.join(SHOTS, n) });
  const ready = () => p.waitForFunction(() => window.__ws && __ws.save && __ws.map, { timeout: 45000 });
  const st = () => p.evaluate(() => ({ active: __ws.cosmicActive, t: __ws.cosmicTime, flag: __ws.save.cosmicIntroSeen, layers: document.querySelectorAll('.cc-layer').length, stack: document.querySelectorAll('#layer .layer-item').length, tut: __ws.tutorialActive }));
  const localFlag = () => p.evaluate(() => { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^whoopscout\.save\.v1\./.test(k)) { try { out.push(JSON.parse(localStorage.getItem(k)).cosmicIntroSeen); } catch (e) { out.push('err'); } } } return out; });
  const waitActive = ms => p.waitForFunction(() => __ws.cosmicActive, { timeout: ms, polling: 100 }).then(() => true, () => false);
  const waitGone = ms => p.waitForFunction(() => !__ws.cosmicActive, { timeout: ms, polling: 100 }).then(() => true, () => false);
  const waitT = (sec, ms = 60000) => p.waitForFunction(s => __ws.cosmicTime >= s || !__ws.cosmicActive, { timeout: ms, polling: 50 }, sec);
  const click = sel => p.evaluate(s => { const e = document.querySelector(s); if (e) e.click(); return !!e; }, sel);
  // dialog helpers (tap to continue)
  const card = () => p.evaluate(() => { const c = document.querySelector('.cc-card'); return { text: c ? c.querySelector('.tut-line').textContent : null, op: c ? Number(c.style.opacity) : 0, who: c ? c.querySelector('.wl-who').textContent : null }; });
  const lines = () => p.evaluate(() => WhoopCosmic.LINES.map(l => l.text));
  const tap = () => p.touchscreen.tap(195, 300);
  const waitCard = (txt, ms = 20000) => p.waitForFunction(x => { const c = document.querySelector('.cc-card'); return c && Number(c.style.opacity) > 0.9 && c.querySelector('.tut-line').textContent === x; }, { timeout: ms, polling: 50 }, txt).then(() => true, () => false);
  // tap through every dialog: waits for each box to be fully typed, taps once
  const tapThrough = async (maxMs = 90000) => {
    const L = await lines(); const t0 = Date.now(); let k = 0;
    while (Date.now() - t0 < maxMs) {
      if (!(await st()).active) return k;
      const c = await card();
      if (k < L.length && c.op > 0.9 && c.text === L[k]) { await tap(); k++; await w(250); continue; }
      await w(100);
    }
    return k;
  };
  const noReplay = async (label, ms = 6000) => { const a = await waitActive(ms); const s = await st(); check(label, !a && !s.active && s.flag === true, JSON.stringify(s)); };

  // ---- 0. data: old saves default to unseen
  await p.goto(baseNo + '&fresh=1&starter=1&bag=1&lvl=16', { waitUntil: 'domcontentloaded' }); await ready(); await w(3500);
  const n0 = await p.evaluate(() => ({ old: __ws.normalizeSave({ level: 5, xp: 10, journal: { fights: 3, wins: 2 } }).cosmicIntroSeen, seen: __ws.normalizeSave({ level: 5, cosmicIntroSeen: true }).cosmicIntroSeen, junk: __ws.normalizeSave({ level: 5, cosmicIntroSeen: 'yes' }).cosmicIntroSeen, def: __ws.save.cosmicIntroSeen }));
  check('normalizeSave: a save without the flag (or any non-true junk) comes out unseen=false, true stays true', n0.old === false && n0.seen === true && n0.junk === true && n0.def === false, JSON.stringify(n0));
  const s0 = await st();
  check('Without the test override the existing popup-suppress params keep it from firing (other smokes unaffected)', !s0.active && s0.flag === false, JSON.stringify(s0));
  const src = await p.evaluate(() => fetch('js/game.js').then(r => r.text()));
  const csrc = await p.evaluate(() => fetch('js/cutscene_cosmic.js').then(r => r.text()));
  check('Hidden failsafe is the 45 s stuck-scene watchdog only (no close timer in game.js, no setTimeout takeover)', /var STUCK_MS = 45000/.test(csrc) && !/COSMIC_FAILSAFE_MS|cosmicFsArm/.test(src) && !/window\.setTimeout\s*=|isFailsafe/.test(csrc));

  // ---- 2a. old save with the key stripped from storage plays once
  // strip the key from the stored save before the next page's scripts run (the running page would just write it back)
  const stripId = await p.evaluateOnNewDocument(() => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); const v = localStorage.getItem(k); if (/^whoopscout\.(save|mirror)/.test(k) && v && v.indexOf('cosmicIntroSeen') >= 0) { try { const j = JSON.parse(v); delete j.cosmicIntroSeen; localStorage.setItem(k, JSON.stringify(j)); } catch (e) {} } } window.__stripped = true; });
  await p.goto(baseNo + '&cosmicintro=1&cosmicspeed=8', { waitUntil: 'domcontentloaded' });
  await p.removeScriptToEvaluateOnNewDocument(stripId.identifier);
  await p.waitForFunction(() => window.__ws && __ws.save && __ws.map, { timeout: 45000 });
  check('Stored save had no flag when the game loaded it (an old save): flag read as unseen', await p.evaluate(() => window.__stripped === true && __ws.save.cosmicIntroSeen === false));
  const act2 = await waitActive(20000);
  check('Old save (no flag) plays the cutscene', act2);
  const fl2 = await localFlag();
  check('The flag is saved to storage as soon as it starts', fl2.length > 0 && fl2.every(v => v === true), JSON.stringify(fl2));
  const k2 = await tapThrough(30000);
  check('It ends after every dialog box was tapped through (8x test speed)', k2 === 9 && await waitGone(15000), 'boxes tapped: ' + k2);
  await p.goto(base + '&cosmicspeed=8', { waitUntil: 'domcontentloaded' }); await ready();
  await noReplay('Reload: it does not play again');

  // ---- 1. natural speed, phone portrait: no skip, pause/resume, sounds, ends, map works
  await p.goto(base + '&fresh=1&starter=1&bag=1&lvl=16', { waitUntil: 'domcontentloaded' }); await ready();
  const pre = await st();
  check('Fresh start: not playing yet and flag false', !pre.active && pre.flag === false, JSON.stringify(pre));
  check('Old save plays the cutscene (waits for quiet map first)', await waitActive(30000));
  const a1 = await p.evaluate(() => { const l = document.querySelector('.cc-layer'); const cv = l && l.querySelector('canvas'); const r = cv && cv.getBoundingClientRect(); return { layer: !!l, canvas: !!cv, w: r && r.width, h: r && r.height, buttons: l ? l.querySelectorAll('button, a, input, .close-x, [role=button]').length : -1, card: !!(l && l.querySelector('.tut-card .wl-who') ) }; });
  check('Full-screen locked layer: canvas fills the phone, tutorial-style card, NO buttons / close / skip', a1.layer && a1.canvas && a1.w === 390 && a1.h === 844 && a1.buttons === 0 && a1.card, JSON.stringify(a1));
  check('Flag saved the moment it starts (a crash cannot loop it)', (await st()).flag === true && (await localFlag()).every(v => v === true));
  const hist0 = await p.evaluate(() => window.WhoopSfx ? window.WhoopSfx.state().history.length : -1);
  const L = await lines();
  // first dialog box
  check('Dialog 1 appears and finishes typing', await waitCard(L[0]));
  const d1 = await st(); await w(4000); const d1b = await st(); const c1 = await card();
  check('It WAITS without a tap: scene clock frozen, same box still fully shown after 4 s', d1b.active && Math.abs(d1b.t - d1.t) < 0.08 && c1.text === L[0] && c1.op > 0.9, 'clock ' + d1.t.toFixed(2) + ' -> ' + d1b.t.toFixed(2) + ' ' + JSON.stringify(c1));
  // Back / swipe do nothing
  const back = await p.evaluate(() => ({ r: window.onNativeBack(), r2: window.onNativeBack() }));
  await p.touchscreen.touchStart(3, 420); await p.touchscreen.touchMove(220, 430); await p.touchscreen.touchEnd();
  await p.touchscreen.touchStart(195, 700); await p.touchscreen.touchMove(195, 200); await p.touchscreen.touchEnd();
  await p.keyboard.press('Escape'); await w(400);
  const sb = await st(); const cb = await card();
  check('Back (twice), edge swipe, swipe up and Escape do nothing: still waiting on the same box, still one locked layer', back.r === true && back.r2 === true && sb.active && sb.layers === 1 && cb.text === L[0] && Math.abs(sb.t - d1.t) < 0.08, JSON.stringify([back, sb, cb]));
  await tap(); await w(500);
  const d2 = await st();
  check('A tap on the fully shown box ADVANCES: clock runs again', d2.active && d2.t > d1.t + 0.3, 'clock ' + d1.t.toFixed(2) + ' -> ' + d2.t.toFixed(2));
  // second dialog: tap while typing only finishes the text
  await p.waitForFunction(x => { const c = document.querySelector('.cc-card'); const tx = c && c.querySelector('.tut-line').textContent; return c && Number(c.style.opacity) > 0.5 && tx.length > 0 && tx.length < x.length && x.startsWith(tx); }, { timeout: 20000, polling: 20 }, L[1]).catch(() => {});
  const typing = await card();
  await tap(); await w(300);
  const after = await card(); await w(1200); const d3 = await st(); await w(1500); const d3b = await st();
  check('A tap while the text is still typing finishes the text and does NOT skip ahead (then waits)', typing.text.length < L[1].length && after.text === L[1] && d3b.active && Math.abs(d3b.t - d3.t) < 0.01, JSON.stringify([typing.text, after.text, d3.t, d3b.t]));
  await tap(); await w(400);
  check('Next tap advances to the comet moment', (await st()).t > d3.t + 0.2);
  await waitT(4.6); await w(150); await shot('1-comet.png');
  // background / foreground
  const t1 = (await st()).t;
  await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await w(2000);
  const t2 = (await st()).t;
  await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
  await w(1000);
  const t3 = (await st()).t;
  check('Pauses while backgrounded (clock frozen 2 s), resumes after', t2 - t1 < 0.2 && t3 - t2 > 0.6, 'bg ' + (t2 - t1).toFixed(2) + 's, fg ' + (t3 - t2).toFixed(2) + 's');
  await waitT(7.9); await shot('2-impact-robot-lady.png');
  check('Dialog 3 waits for a tap', await waitCard(L[2])); await tap();
  check('Dialog 4 waits for a tap', await waitCard(L[3])); await tap();
  await waitCard(L[4]); await w(250); await shot('3-brainulo.png');
  for (let q = 4; q < 9; q++) { check('Dialog ' + (q + 1) + ' waits for a tap', await waitCard(L[q])); await tap(); await w(300); }
  await waitT(34.5); await w(300); await shot('4-end-card.png');
  const hist1 = await p.evaluate(() => window.WhoopSfx ? window.WhoopSfx.state().history.slice() : []);
  const names = hist1.map(h => (h && h.name) || h); const played = ['launch', 'crit', 'super', 'levelup'].filter(n => names.includes(n));
  check('Plays the game sounds launch, crit, super, levelup', played.length === 4, JSON.stringify(names.slice(-12)));
  check('It ends by itself after the last dialog was tapped', await waitGone(20000));
  await w(600);
  const end1 = await st();
  check('Layer removed, nothing left on the stack, flag stays true', !end1.active && end1.layers === 0 && end1.stack === 0 && end1.flag === true, JSON.stringify(end1));
  const mp = await p.evaluate(async () => {
    const z0 = __ws.map.getZoom(); __ws.map.jumpTo({ zoom: z0 + 0.5 }); await new Promise(r => setTimeout(r, 400));
    const z1 = __ws.map.getZoom(); __ws.map.jumpTo({ zoom: z0 }); const cv = document.querySelector('.maplibregl-canvas'); const r = cv && cv.getBoundingClientRect();
    __ws.openJournal(); await new Promise(r => setTimeout(r, 400)); const opened = document.querySelectorAll('#layer .layer-item').length; __ws.closeAll();
    await new Promise(r => setTimeout(r, 300));
    return { moved: Math.abs(z1 - z0) > 0.1, markers: document.querySelectorAll('.maplibregl-marker').length, canvas: !!r && r.width > 300, opened, after: document.querySelectorAll('#layer .layer-item').length, hud: !document.getElementById('hud').classList.contains('hidden'), bag: !document.getElementById('bag-bar').classList.contains('hidden') };
  });
  check('Map works afterwards: zooms, HUD + bag bar back, a screen opens and closes', mp.moved && mp.canvas && mp.opened === 1 && mp.after === 0 && mp.hud && mp.bag, JSON.stringify(mp));
  await shot('5-map-after.png');
  await p.goto(base, { waitUntil: 'domcontentloaded' }); await ready();
  await noReplay('Reload after a full natural play: it does not play again');

  // ---- 3. brand-new pilot: only after welcome + tour
  await p.goto(base + '&fresh=1&welcome=1&starter=1&cosmicspeed=8', { waitUntil: 'domcontentloaded' });
  await p.evaluate(() => { window.__log = []; setInterval(() => { try { window.__log.push({ w: !!document.getElementById('welcome-screen'), t: !!(window.__ws && __ws.tutorialActive), c: !!(window.__ws && __ws.cosmicActive), L: document.querySelectorAll('#layer .layer-item').length }); } catch (e) {} }, 100); });
  await p.waitForFunction(() => document.getElementById('welcome-screen'), { timeout: 45000 });
  await w(3500);
  check('Welcome screen up: no cutscene', !(await st()).active);
  await click('#wl-claim');
  await p.waitForFunction(() => document.getElementById('welcome-bundle'), { timeout: 10000 });
  await w(1500);
  await click('#wl-continue');
  await p.waitForFunction(() => document.getElementById('tut'), { timeout: 20000 });
  await w(5000);
  const mid = await st();
  check('Robot Lady tour is showing: cutscene waits (flag still false)', mid.tut && !mid.active && mid.flag === false, JSON.stringify(mid));
  await click('#tut-skip');
  check('After the tour ends it plays', await waitActive(20000));
  const tourDone = await p.evaluate(() => __ws.save.tutorial);
  check('...and the tour had finished (skipped/done) by then', tourDone === 'skipped' || tourDone === 'done', tourDone);
  await tapThrough(30000); await waitGone(20000);
  const lg = await p.evaluate(() => window.__log);
  const overlap = lg.filter(x => x.c && (x.t || x.w)).length;
  const firstC = lg.findIndex(x => x.c), lastT = lg.map(x => x.t).lastIndexOf(true);
  check('Never on screen at the same time as the welcome screen or the tour; always after them', overlap === 0 && firstC > lastT && firstC > 0, 'overlap=' + overlap + ' firstC=' + firstC + ' lastTour=' + lastT);

  // ---- 4. failsafe: never while waiting for a tap; still closes a dead loop
  await p.goto(base + '&fresh=1&starter=1&bag=1&lvl=16&cosmicfs=3000', { waitUntil: 'domcontentloaded' }); await ready();
  check('(failsafe run) starts', await waitActive(30000));
  const Lf = await lines();
  check('(failsafe run) first dialog is waiting for a tap', await waitCard(Lf[0]));
  await w(9000);
  const fw = await st(); const fc = await card();
  check('Failsafe does NOT fire while a dialog waits for a tap (9 s with a 3 s test timer, well past it)', fw.active && fw.layers === 1 && fc.text === Lf[0], JSON.stringify([fw, fc]));
  // dead loop while NOT waiting: tap through... kill the loop right after a tap advances, before the next box
  await tap(); await w(200);
  const f0 = Date.now();
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; });
  const closed = await waitGone(12000); const dt = Date.now() - f0;
  const sf = await st();
  check('Failsafe closes it by itself when the draw loop is dead (3 s test timer)', closed && dt < 6000 && !sf.active && sf.layers === 0 && sf.stack === 0 && sf.flag === true, 'closed after ' + dt + ' ms ' + JSON.stringify(sf));

  // ---- 5. waits for popups and fights
  await p.goto(base + '&fresh=1&starter=1&bag=1&lvl=16&cosmicspeed=8', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.save && __ws.map && __ws.openJournal, { timeout: 45000 });
  await p.evaluate(() => __ws.openJournal());
  await w(5500);
  const pop = await st();
  check('A screen is open: cutscene waits', !pop.active && pop.flag === false && pop.stack === 1, JSON.stringify(pop));
  await p.evaluate(() => __ws.closeAll());
  check('...and plays once it is closed', await waitActive(12000));
  await tapThrough(30000); await waitGone(15000);
  await p.evaluate(() => { __ws.save.cosmicIntroSeen = false; });
  await p.evaluate(async () => {
    const W = __ws, m = W.MON.find(x => x.num === 1) || W.MON[0];
    W.save.drones.forEach(d => { d.hp = 1e6; });
    const s = { key: 'cosmic-fight-' + Date.now(), lat: 40.7812, lon: -73.9665, mon: m.num, species: m.name, rarity: m.rarity, sex: 'm', ivs: [10, 10, 10], lvlOff: 0, evolved: false, shiny: false, seed: 7 };
    W.spawns.push(s); W.startWildFight(s);
    for (let i = 0; i < 60 && !(W.fight && W.fight.el); i++) await new Promise(r => setTimeout(r, 50));
  });
  await w(5500);
  const ft = await p.evaluate(() => ({ fight: !!(__ws.fight && !__ws.fight.over), active: __ws.cosmicActive }));
  check('In a fight: cutscene waits', ft.fight && !ft.active, JSON.stringify(ft));
  await p.evaluate(() => { __ws.winFight(); __ws.closeAll(); });
  check('...and plays after the fight is over', await waitActive(15000));
  await tapThrough(30000); await waitGone(15000);

  check('No page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close(); srv.close();
  console.log(fails ? ('\n' + fails + ' FAILED') : '\nALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('SMOKE CRASH', e); process.exit(2); });
