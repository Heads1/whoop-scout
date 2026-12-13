
// Smoke (pt797u): "Grade this drone" on the drone details page.
// Robot Lady face button floats on the details page (same art + bottom-right spot as the map Challenges button), tap -> she slides in from the right
// with "Wow <pilot>, that's some drone you got there. Let me have a look.", tap -> "Judging by my scans, this drone is a X/100", tap -> she slides out.
// Grade = clamp(round(sum(ivs) / 45 * 100), 1, 100). Screenshots: SHOTS dir (default /tmp/grade-drone).
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const SHOTS = process.env.SHOTS || '/tmp/grade-drone';
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (info ? '  — ' + String(info).slice(0, 700) : '')); };
const PILOT = 'Heads90';
const state = p => p.evaluate(() => { const o = document.getElementById('gd-ov'); return o ? o.dataset.state : 'none'; });
const lineOf = p => p.evaluate(() => { const l = document.getElementById('gd-line'); return l ? l.textContent : null; });
const ladyRect = p => p.evaluate(() => { const l = document.querySelector('#gd-ov .gd-lady'); if (!l) return null; const r = l.getBoundingClientRect(); return { left: r.left, right: r.right, w: r.width }; });
const center = (p, sel) => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
const tapSel = async (p, sel) => { const c = await center(p, sel); await p.mouse.click(c.x, c.y); };
const tapScreen = async p => { await p.mouse.click(200, 300); };
const rectOf = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
const openDetail = (p, id) => p.evaluate(async id => { __ws.closeAll(); __ws.openDroneDetail(__ws.save.drones.find(d => d.id === id)); await new Promise(r => setTimeout(r, 700)); }, id);

async function flow(p, id, want, shotPrefix, ivText) {
  await openDetail(p, id);
  await tapSel(p, '#dd-grade');
  await w(40);
  const st0 = await state(p);
  check(id + ': tapping the face button starts the slide-in', st0 === 'entering' || st0 === 'line1', st0);
  await w(700);
  const l1 = await lineOf(p);
  check(id + ': line 1 has the pilot name', l1 === "Wow " + PILOT + ", that's some drone you got there. Let me have a look.", l1);
  if (shotPrefix) await p.screenshot({ path: path.join(SHOTS, shotPrefix + '02_line1.png') });
  await tapScreen(p); await w(200);
  const l2 = await lineOf(p);
  check(id + ': one tap -> line 2 with the grade', l2 === 'Judging by my scans, this drone is a ' + want + '/100. ' + ivText, l2);
  if (shotPrefix) await p.screenshot({ path: path.join(SHOTS, shotPrefix + '03_score.png') });
  await tapScreen(p); await w(120);
  const st1 = await state(p);
  check(id + ': next tap starts the slide-out', st1 === 'leaving', st1);
  await w(700);
  const st2 = await state(p);
  check(id + ': she is gone and the details page is back', st2 === 'none' && await p.evaluate(() => !!document.getElementById('dd-pad') && !!document.getElementById('dd-grade')), st2);
  if (shotPrefix) await p.screenshot({ path: path.join(SHOTS, shotPrefix + '04_after.png') });
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
  await p.goto('http://127.0.0.1:' + port + '/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots && __ws.spots.length > 0, { timeout: 40000 });
  await w(1500);
  await p.evaluate((name) => {
    const s = __ws.save; s.pilotName = name;
    const mk = (id, mon, nm, ivs) => ({ id, mon, name: nm, species: nm, sex: 'f', shiny: false, evolved: false, rarity: 'uncommon', ivs, base: { hp: 100, dmg: 20, def: 14 }, hp: 100, origin: 'Test', caughtAt: Date.now() - 1000, caughtPlace: 'Hangar' });
    s.drones.push(mk('g-perfect', 5, 'Perfect Test', [15, 15, 15]), mk('g-min', 6, 'Zero Test', [0, 0, 0]), mk('g-mid', 7, 'Mid Test', [8, 9, 7]));
  }, PILOT);

  // ---- score math
  const sc = await p.evaluate(() => ({
    perfect: __ws.droneGrade({ ivs: [15, 15, 15] }), min: __ws.droneGrade({ ivs: [0, 0, 0] }), mid: __ws.droneGrade({ ivs: [8, 9, 7] }),
    ten: __ws.droneGrade({ ivs: [10, 10, 10] }), near: __ws.droneGrade({ ivs: [15, 15, 14] }), half: __ws.droneGrade({ ivs: [7, 8, 8] }),
    missing: __ws.droneGrade({}), nul: __ws.droneGrade(null), partial: __ws.droneGrade({ ivs: [15, 15] }), over: __ws.droneGrade({ ivs: [99, 99, 99] }), neg: __ws.droneGrade({ ivs: [-5, -5, -5] })
  }));
  check('Score: perfect IVs (15/15/15) = 100', sc.perfect === 100, JSON.stringify(sc));
  check('Score: minimum IVs (0/0/0) = 1 (clamped up from 0)', sc.min === 1);
  check('Score: mid drone 8/9/7 = 53 (24/45)', sc.mid === 53);
  check('Score: 10/10/10 = 67, 15/15/14 = 98, 7/8/8 = 51', sc.ten === 67 && sc.near === 98 && sc.half === 51);
  check('Score: missing IVs follow the game default of 8/8/8 (= 53) and bad numbers are clamped to 0-15', sc.missing === 53 && sc.nul === 53 && sc.partial === 84 && sc.over === 100 && sc.neg === 1);
  check('Pilot name set for the test', await p.evaluate(n => __ws.pilotDisplayName() === n, PILOT));

  // ---- details page: button
  const before = await p.evaluate(() => JSON.stringify(__ws.save));
  await openDetail(p, 'g-mid');
  const btn = await rectOf(p, '#dd-grade');
  check('Details: Robot Lady face button is on the page', !!btn && btn.w === 48 && btn.h === 48, JSON.stringify(btn));
  check('Details: same spot as the map button (14px from the right, 30px from the bottom)', !!btn && Math.abs(412 - btn.r - 14) < 0.6 && Math.abs(915 - btn.b - 30) < 0.6, JSON.stringify(btn));
  const look = await p.evaluate(() => {
    const dd = document.getElementById('dd-grade'), hd = document.getElementById('hud-daily');
    const di = dd.querySelector('img'), hi = hd && hd.querySelector('img');
    const a = getComputedStyle(dd), c = hd ? getComputedStyle(hd) : null;
    return { srcSame: !!hi && di.getAttribute('src') === hi.getAttribute('src'), src: di.getAttribute('src'), noText: dd.textContent.trim() === '', bgSame: !!c && a.backgroundImage === c.backgroundImage, borderSame: !!c && a.border === c.border, shadowSame: !!c && a.boxShadow === c.boxShadow, radius: a.borderRadius };
  });
  check('Details: same face art, circle, border and glow as the map button, and no text label', look.srcSame && look.noText && look.bgSame && look.borderSame && look.shadowSame, JSON.stringify(look));
  // existing controls: still there, and the floating button must not cover them once the page is scrolled to the bottom
  const ids = ['dd-team', 'dd-lock', 'dd-repair', 'dd-fly', 'dd-tear', 'dd-dex-jump'];
  const present = await p.evaluate(ids => ids.map(i => !!document.getElementById(i)), ids);
  const tiles = await p.evaluate(() => { const box = document.getElementById('dd-stats-box'); const t = Array.from(box.querySelectorAll('.dd-stat')).map(e => (e.querySelector('span') || {}).textContent); const r = box.getBoundingClientRect(); const tw = Array.from(box.querySelectorAll('.dd-stat')).map(e => e.getBoundingClientRect()); return { t, box: box.textContent, cols: getComputedStyle(box).gridTemplateColumns.split(' ').length, widths: tw.map(x => Math.round(x.width)), gaps: tw.length > 1 ? tw.slice(1).map((x, i) => Math.round(x.left - tw[i].right)) : [], filled: tw.length ? Math.round(tw[tw.length - 1].right - tw[0].left) : 0, boxW: Math.round(r.width) }; });
  check('Details: the IVs tile is gone; only Max HP, DMG, DEF are left', JSON.stringify(tiles.t) === JSON.stringify(['Max HP', 'DMG', 'DEF']) && !/IVs/.test(tiles.box), JSON.stringify(tiles.t));
  check('Details: the 3 tiles fill the row in equal columns with no empty gap', tiles.cols === 3 && new Set(tiles.widths).size === 1 && tiles.gaps.every(g => g === 6) && Math.abs(tiles.filled - tiles.boxW) <= 1, JSON.stringify(tiles));
  check('Details: every existing control is still there', present.every(Boolean), JSON.stringify(present));
  await p.evaluate(() => { const pad = document.getElementById('dd-pad'); pad.scrollTop = pad.scrollHeight; });
  await w(300);
  const over = await p.evaluate(() => {
    const g = document.getElementById('dd-grade').getBoundingClientRect();
    const hit = Array.from(document.querySelectorAll('#dd-pad button, #dd-pad [data-close]')).filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && r.left < g.right && r.right > g.left && r.top < g.bottom && r.bottom > g.top; }).map(e => e.id || e.className || e.textContent.trim().slice(0, 20));
    return hit;
  });
  check('Details (scrolled to the bottom): the button does not cover any existing control', over.length === 0, JSON.stringify(over));
  await p.evaluate(() => { document.getElementById('dd-pad').scrollTop = 0; });
  await w(300);
  const overTop = await p.evaluate(() => {
    const g = document.getElementById('dd-grade').getBoundingClientRect();
    return Array.from(document.querySelectorAll('#dd-pad button, #dd-pad [data-close]')).filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && r.left < g.right && r.right > g.left && r.top < g.bottom && r.bottom > g.top; }).map(e => e.id || e.className || e.textContent.trim().slice(0, 20));
  });
  console.log('INFO  controls under the button at scroll-top (floating overlay, scrolls clear): ' + JSON.stringify(overTop));
  await p.screenshot({ path: path.join(SHOTS, '01_details_button.png') });

  // ---- taps during the slide-in are ignored; then the full flow
  await tapSel(p, '#dd-grade');
  await w(30);
  const lr0 = await ladyRect(p);
  check('Slide-in: she starts off to the right and is partly off-screen at first', !!lr0 && lr0.left > 412 * 0.55, JSON.stringify(lr0));
  await tapScreen(p); await w(20);
  check('Slide-in: a tap while she is still sliding does nothing', (await state(p)) !== 'line2' && /^Wow /.test(await lineOf(p)), await lineOf(p));
  await w(700);
  const lr1 = await ladyRect(p);
  check('Slide-in: she ends fully on screen on the right side', !!lr1 && lr1.left < lr0.left - 100 && lr1.right <= 412 + 14 && lr1.left > 412 * 0.12, JSON.stringify(lr1));
  await tapScreen(p); await w(100); await tapScreen(p); await w(60);
  const lr2 = await ladyRect(p);
  check('Slide-out: she slides back to the right', (await state(p)) === 'leaving' && !!lr2 && lr2.left > lr1.left, JSON.stringify(lr2));
  await w(700);
  check('Slide-out: gone, details page still open', (await state(p)) === 'none' && await p.evaluate(() => !!document.getElementById('dd-pad')));

  await flow(p, 'g-mid', 53, '', 'HP 8, DMG 9, DEF 7');
  await flow(p, 'g-perfect', 100, '', 'HP 15, DMG 15, DEF 15');
  await flow(p, 'g-min', 1, '', 'HP 0, DMG 0, DEF 0');
  // screenshots on the mid drone
  await flow(p, 'g-mid', 53, '', 'HP 8, DMG 9, DEF 7');
  await openDetail(p, 'g-mid');
  await p.screenshot({ path: path.join(SHOTS, '01_details_button.png') });
  await tapSel(p, '#dd-grade'); await w(120);
  await p.screenshot({ path: path.join(SHOTS, '02a_slide_mid.png') });
  await w(700);
  await p.screenshot({ path: path.join(SHOTS, '02_line1.png') });
  await tapScreen(p); await w(250);
  await p.screenshot({ path: path.join(SHOTS, '03_score.png') });
  const fit = await p.evaluate(() => { const l = document.getElementById('gd-line'), c = document.querySelector('#gd-ov .gd-card'); const a = l.getBoundingClientRect(), b = c.getBoundingClientRect(); return { text: l.textContent, inside: a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom, overflow: l.scrollWidth > l.clientWidth + 1, lines: Math.round(a.height / parseFloat(getComputedStyle(l).lineHeight)) }; });
  check('Score line: new text with the IVs, fits inside the dialog card (wrapping ok)', fit.text === 'Judging by my scans, this drone is a 53/100. HP 8, DMG 9, DEF 7' && fit.inside && !fit.overflow, JSON.stringify(fit));
  // drone with missing IVs: the line uses the same 8 default as the score
  const oldIv = await p.evaluate(async () => { const d = __ws.save.drones.find(x => x.id === 'g-mid'); const keep = JSON.parse(JSON.stringify(d)); delete d.ivs; __ws.closeAll(); __ws.openDroneDetail(d); await new Promise(r => setTimeout(r, 600)); return keep; });
  await tapSel(p, '#dd-grade'); await w(700); await tapScreen(p); await w(200);
  const lOld = await lineOf(p);
  check('Score line: a drone with no IVs shows the default 8/8/8 (= 53/100)', lOld === 'Judging by my scans, this drone is a 53/100. HP 8, DMG 8, DEF 8', lOld);
  await tapScreen(p); await w(600);
  await p.evaluate(k => { const s = __ws.save; const i = s.drones.findIndex(x => x.id === 'g-mid'); const o = {}; Object.keys(k).forEach(key => { o[key] = key === 'ivs' ? k[key] : s.drones[i][key]; if (key === 'ivs') return; }); s.drones[i] = o; }, oldIv);
  await tapScreen(p); await w(900);
  await p.screenshot({ path: path.join(SHOTS, '04_after.png') });

  const after = await p.evaluate(() => JSON.stringify(__ws.save));
  const drA = JSON.parse(before).drones, drB = JSON.parse(after).drones;
  check('Save: drones (incl. IVs) are untouched by grading', JSON.stringify(drA) === JSON.stringify(drB));
  // old save without ivs: grading must not write ivs onto the drone
  const noWrite = await p.evaluate(() => { const d = { id: 'x', mon: 5 }; __ws.droneGrade(d); return !('ivs' in d); });
  check('Save: grading a drone with no IVs does not write to it', noWrite);
  check('No page errors', errs.length === 0, errs.join(' | '));
  const fails = results.filter(r => !r[1]);
  console.log('\n' + (results.length - fails.length) + '/' + results.length + ' passed');
  await b.close(); srv.close();
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error('SMOKE CRASH', e); process.exit(2); });
