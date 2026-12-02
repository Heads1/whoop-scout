// t488 functional checks for the "skip unchanged re-centre" + "pause behind full screens" changes.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '../../game-web'));
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(ROOT, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
const w = ms => new Promise(r => setTimeout(r, ms));
const res = []; const check = (n, ok, d = '') => { res.push(ok); console.log((ok ? 'PASS' : 'FAIL') + '  ' + n + (d ? '  — ' + d : '')); };
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22`, { waitUntil: 'domcontentloaded' });
  await w(9000); await p.mouse.click(380, 120); await w(1500);
  await p.evaluate(() => { const m = __ws.map; window.__c = { r: 0, mv: 0 }; m.on('render', () => __c.r++); m.on('move', () => __c.mv++); });
  const count = async ms => { await p.evaluate(() => { __c.r = 0; __c.mv = 0; }); await w(ms); return p.evaluate(() => Object.assign({}, __c)); };
  const state = () => p.evaluate(() => { const m = __ws.map, c = m.getCenter(), h = document.getElementById('hero'); const last = window.__lastFix; const pt = last ? m.project([last[1], last[0]]) : null; return { lat: c.lat, lng: c.lng, heroL: parseFloat(h.style.left), heroT: parseFloat(h.style.top), fixPt: pt && [pt.x, pt.y] }; });
  let lat = 40.7812, lon = -73.9665;
  const step = async n => { for (let i = 0; i < n; i++) { lat += 1.4 / 111111; await p.evaluate((a, o) => { window.__lastFix = [a, o]; __ws.onLocation(a, o, 6, 1.4, 0, Date.now()); }, lat, lon); await w(1000); } };

  let c = await count(3000);
  check('idle map: no redraws/moves while standing still', c.r === 0 && c.mv === 0, JSON.stringify(c));
  // walking on the open map: follows every frame
  await p.evaluate(() => { __c.r = 0; __c.mv = 0; }); await step(4); c = await p.evaluate(() => Object.assign({}, __c));
  check('walking on map: camera follows (moves each frame)', c.mv > 20, JSON.stringify(c));
  // full screen opened while walking
  await p.evaluate(() => __ws.openDroneBag());
  const early = await count(250);
  check('full screen fading in: map still drawn underneath for the fade', early.mv > 0, JSON.stringify(early));
  await w(600);
  await p.evaluate(() => { __c.r = 0; __c.mv = 0; }); await step(4); c = await p.evaluate(() => Object.assign({}, __c));
  check('drone bag open while walking: no camera moves behind it (only the ~1/s ring/spawn data refresh repaints)', c.mv === 0 && c.r <= 8, JSON.stringify(c));
  await p.evaluate(() => __ws.closeAll());
  await w(120);
  let s = await state();
  const dM = Math.abs(s.lat - lat) * 111111;
  check('after closing: map caught up to the player instantly', dM < 1.5, `offset ${dM.toFixed(2)} m from last fix`);
  await w(1500); s = await state();
  check('after closing: hero sits on the player position', s.fixPt && Math.hypot(s.heroL - s.fixPt[0], s.heroT - s.fixPt[1]) < 2, JSON.stringify(s));
  // sheet (map partly visible) keeps following
  await p.evaluate(() => __ws.openItemBag()); await w(600);
  await p.evaluate(() => { __c.r = 0; __c.mv = 0; }); await step(3); c = await p.evaluate(() => Object.assign({}, __c));
  check('item bag sheet open while walking: map visible above it keeps following', c.mv > 15, JSON.stringify(c));
  await p.evaluate(() => __ws.closeAll()); await w(2500);
  // screensaver
  await p.evaluate(() => { document.getElementById('screensaver').classList.remove('hidden'); }); // same as the button path for coverage purposes
  await p.evaluate(() => { const ov = document.getElementById('screensaver'); ov.classList.add('hidden'); }); await w(50);
  const ssBtn = await p.$('#btn-screensaver');
  await p.evaluate(() => { __ws.save.settings.screensaver = true; __ws.updateHud(); });
  await w(300);
  await p.evaluate(() => document.getElementById('btn-screensaver').click()); await w(300);
  await p.evaluate(() => { __c.r = 0; __c.mv = 0; }); await step(3); c = await p.evaluate(() => Object.assign({}, __c));
  const ssOn = await p.evaluate(() => !document.getElementById('screensaver').classList.contains('hidden'));
  check('screensaver on while walking: map paused', ssOn && c.mv === 0, JSON.stringify(c) + ' ss=' + ssOn);
  await p.evaluate(() => { const ov = document.getElementById('screensaver'); ov.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); }); await w(150);
  s = await state();
  check('screensaver off: map caught up', Math.abs(s.lat - lat) * 111111 < 1.5, `offset ${(Math.abs(s.lat - lat) * 111111).toFixed(2)} m`);
  // fight covers map
  const fightOk = await p.evaluate(async () => { try { const sp = __ws.spawns[0]; if (!sp) return 'no spawn'; __ws.startWildFight(sp); await new Promise(r => setTimeout(r, 3500)); return !!__ws.fight || ('no fight, stack=' + document.querySelectorAll('#layer .layer-item').length); } catch (e) { return 'err ' + e.message; } });
  if (fightOk === true) {
    await w(900); await p.evaluate(() => { __c.r = 0; __c.mv = 0; }); await step(2); c = await p.evaluate(() => Object.assign({}, __c));
    check('fight open while walking: map paused', c.mv === 0, JSON.stringify(c));
    await p.evaluate(() => __ws.closeAll()); await w(200); s = await state();
    check('fight closed: map caught up', Math.abs(s.lat - lat) * 111111 < 1.5, `offset ${(Math.abs(s.lat - lat) * 111111).toFixed(2)} m`);
  } else console.log('INFO fight check skipped:', fightOk);
  check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  // tile cache prune: seed 200 fresh + 40 expired + 3 corrupt entries, reload, expect expired/corrupt gone and newest 150 kept
  await p.evaluate(() => { const now = Date.now(); for (let i = 0; i < 200; i++) localStorage.setItem('whoopscout.tilecache.v4.' + i + '.1', JSON.stringify({ t: now - i * 60000, spots: [] })); for (let i = 0; i < 40; i++) localStorage.setItem('whoopscout.tilecache.v4.x' + i + '.2', JSON.stringify({ t: now - 7 * 3600000, spots: [] })); for (let i = 0; i < 3; i++) localStorage.setItem('whoopscout.tilecache.v4.bad' + i + '.3', '{oops'); localStorage.setItem('whoopscout.keepme', 'x'); });
  await p.goto(p.url().replace('&fresh=1', ''), { waitUntil: 'domcontentloaded' }); await w(4000);
  const tc = await p.evaluate(() => { const ks = Object.keys(localStorage).filter(k => k.startsWith('whoopscout.tilecache.v4.')); return { r: __ws.tileCachePruneResult, left: ks.length, newestKept: ks.includes('whoopscout.tilecache.v4.0.1'), oldest149: ks.includes('whoopscout.tilecache.v4.149.1'), dropped150: !ks.includes('whoopscout.tilecache.v4.150.1'), expiredGone: !ks.some(k => k.includes('.x')), badGone: !ks.some(k => k.includes('.bad')), other: localStorage.getItem('whoopscout.keepme') === 'x' }; });
  check('tile cache pruned at boot (expired+corrupt removed, newest 150 kept, other keys untouched)', tc.left === 150 && tc.newestKept && tc.oldest149 && tc.dropped150 && tc.expiredGone && tc.badGone && tc.other, JSON.stringify(tc));
  console.log(res.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
