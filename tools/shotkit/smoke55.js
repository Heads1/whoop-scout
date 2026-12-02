// Smoke test 55: Stick Time item (rare, 30-min 2x XP boost). Icon in Item Bag, use dialog, blue HUD timer under the Beacon timer,
// 2x XP on every gain, stacking (+30 min), persistence across reload, clean expiry, drop sources. Screenshots: dex/stick_time_*.png
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const DEX = path.resolve(__dirname, '../../dex');
fs.mkdirSync(DEX, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + String(info).slice(0, 900) : ''}`); };

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const open = async (q, ctx) => {
    const p = await ctx.newPage();
    await p.setViewport({ width: 412, height: 915 });
    p.on('pageerror', e => errs.push(e.stack || e.message));
    p.on('dialog', d => d.accept());
    await p.goto(BASE + q, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 30000 });
    await w(700);
    return p;
  };
  const clean = p => p.evaluate(() => { document.querySelectorAll('.toast, #toasts > *').forEach(x => x.remove()); });
  const ctx = await b.createBrowserContext();
  const p = await open('&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22', ctx);

  // 0. data + save defaults
  const d0 = await p.evaluate(() => {
    const it = WS_DATA.ITEMS.stick;
    const legacy = __ws.normalizeSave({ level: 5, xp: 0, items: { props: 0, lipo: 0, glue: 0, iron: 0, vtx: 0, beacon: 0 } });
    return { name: it.name, rarity: it.rarity, img: it.img, desc: it.desc, qty: __ws.save.items.stick, until: __ws.save.stickTimeUntil,
      legacyStick: legacy.items.stick, legacyUntil: legacy.stickTimeUntil, bando: WS_DATA.BANDO.pool.filter(x => x.k === 'stick').map(x => x.w), parkRate: WS_DATA.STICK_TIME_DROP_RATE };
  });
  check('0. Stick Time is a rare item "Stick Time" with description, art path, save defaults (0 in bag, no boost) and legacy-save migration',
    d0.name === 'Stick Time' && d0.rarity === 'rare' && /stick_time\.webp$/.test(d0.img) && /2x|Doubles/i.test(d0.desc) && d0.qty === 0 && d0.until === 0 && d0.legacyStick === 0 && d0.legacyUntil === 0, JSON.stringify(d0));
  check('0b. Drop sources: in the Bando pool (rare weight) and a Community Field win roll', d0.bando.length === 1 && d0.bando[0] > 0 && d0.bando[0] < 2.49 && d0.parkRate > 0 && d0.parkRate < 0.01875 + 1e-9, JSON.stringify(d0));
  const drops = await p.evaluate(() => ({ hit: __ws.rollParkStickDrop(() => 0), miss: __ws.rollParkStickDrop(() => 0.5) }));
  check('0c. Community Field stick roll returns "stick" on a hit and null on a miss', drops.hit === 'stick' && drops.miss === null, JSON.stringify(drops));

  // 1. Item Bag tile + icon (empty first, then with 3)
  await p.evaluate(() => { __ws.save.items.stick = 3; __ws.openItemBag('map'); });
  await w(500);
  const bag = await p.evaluate(() => {
    const t = document.querySelector('.item-tile[data-item="stick"]');
    const im = t && t.querySelector('img');
    return { has: !!t, name: t && t.querySelector('.item-tile-name').textContent, rar: t && t.querySelector('.item-tile-rarity').textContent, qty: t && t.querySelector('.qty-badge').textContent,
      imgOk: !!im && im.complete && im.naturalWidth > 0, w: im && im.naturalWidth, cls: t && t.className, unusable: t && t.classList.contains('unusable'), desc: t && t.querySelector('.item-tile-desc').textContent };
  });
  await p.screenshot({ path: path.join(DEX, 'stick_time_bag.png') });
  check('1. Item Bag shows a usable rare "Stick Time" tile with the gamepad icon loaded, ×3, and description',
    bag.has && bag.name === 'Stick Time' && bag.rar === 'rare' && bag.qty === '×3' && bag.imgOk && !bag.unusable && /30 min/.test(bag.desc), JSON.stringify(bag));

  // 2. Tap tile -> detail/use dialog (nothing consumed yet)
  await p.evaluate(() => document.querySelector('.item-tile[data-item="stick"]').click());
  await w(500);
  const dlg = await p.evaluate(() => {
    const d = document.querySelector('.stick-dlg');
    return { open: !!d, title: d && d.querySelector('.stick-dlg-title').textContent, btn: d && d.querySelector('#stick-dlg-use').textContent, status: d && d.querySelector('#stick-dlg-status').textContent,
      qty: __ws.save.items.stick, until: __ws.save.stickTimeUntil, imgOk: !!d && Array.from(d.querySelectorAll('img')).every(i => i.complete && i.naturalWidth > 0) };
  });
  await p.screenshot({ path: path.join(DEX, 'stick_time_dialog.png') });
  check('2. Tapping Stick Time opens its use dialog (title, "Use Stick Time", not-active status) without consuming it',
    dlg.open && dlg.title === 'Stick Time' && /Use Stick Time/.test(dlg.btn) && /Not active/.test(dlg.status) && dlg.qty === 3 && dlg.until === 0 && dlg.imgOk, JSON.stringify(dlg));

  // 3. Use it -> boost on, qty -1, HUD timer (solo spot, blue)
  const xp0 = await p.evaluate(() => { const S = __ws.save; return S.xp; });
  await p.click('#stick-dlg-use');
  await w(600);
  const used = await p.evaluate(() => {
    const S = __ws.save, hud = document.getElementById('hud-stick');
    const cs = getComputedStyle(hud);
    return { qty: S.items.stick, remMs: __ws.stickTimeRemainingMs(), active: __ws.isStickTimeActive(), hudHidden: hud.classList.contains('hidden'), txt: document.getElementById('hud-stick-time').textContent,
      border: cs.borderTopColor, dlgGone: !document.querySelector('.stick-dlg'), solo: hud.classList.contains('solo') };
  });
  const bagClosed = await p.evaluate(() => !document.querySelector('[data-item-bag="1"]'));
  check('3. Use: consumes 1, starts a 30:00 boost, closes the dialog and bag (like Beacon), shows a blue timer pill (in the Beacon spot when no Beacon is running)',
    used.qty === 2 && used.active && used.remMs > 29.9 * 60000 && used.remMs <= 30 * 60000 && !used.hudHidden && /^(30:00|29:5\d)$/.test(used.txt) && used.dlgGone && bagClosed && used.border === 'rgb(96, 165, 250)' && used.solo, JSON.stringify(used));

  // 4. XP doubling
  const xp = await p.evaluate(() => {
    const S = __ws.save; const out = {};
    S.xp = 0; __ws.gainXp(10); out.on = S.xp;
    S.xp = 0; __ws.gainXp(7, { raw: true }); out.raw = S.xp;
    out.boost = __ws.boostXp(100);
    S.xp = 0; S.walkXpM = 0;
    const lvl0 = S.level; S.xp = 0;
    return out;
  });
  check('4. While active every gainXp is doubled (10 -> 20; boostXp(100) = 200; raw bypass only for pre-boosted callers)', xp.on === 20 && xp.raw === 7 && xp.boost === 200, JSON.stringify(xp));

  // 5. Beacon + Stick Time: stick pill directly under the Beacon pill, blue vs green
  await p.evaluate(() => { __ws.save.items.beacon = 1; __ws.activateBeacon(); __ws.closeAll(); });
  await w(900);
  await clean(p);
  const hud = await p.evaluate(() => {
    const bc = document.getElementById('hud-beacon'), st = document.getElementById('hud-stick');
    const a = bc.getBoundingClientRect(), c = st.getBoundingClientRect();
    return { bTop: a.top, bBottom: a.bottom, bRight: a.right, sTop: c.top, sBottom: c.bottom, sRight: c.right, sLeft: c.left, bLeft: a.left, gap: c.top - a.bottom,
      bW: a.width, bH: a.height, sW: c.width, sH: c.height,
      bVis: !bc.classList.contains('hidden'), sVis: !st.classList.contains('hidden'), solo: st.classList.contains('solo'),
      hasXLabel: !!st.querySelector('.hud-stick-x') || /2\s*[×x]\s*XP/i.test(st.innerText),
      pillText: st.innerText.replace(/\s+/g, ' ').trim(),
      bBorder: getComputedStyle(bc).borderTopColor, sBorder: getComputedStyle(st).borderTopColor, bTxt: document.getElementById('hud-beacon-time').textContent, sTxt: document.getElementById('hud-stick-time').textContent,
      level: document.getElementById('hud-level').getBoundingClientRect().bottom };
  });
  await p.screenshot({ path: path.join(DEX, 'stick_time_overworld.png') });
  check('5. With a Beacon running, the blue Stick Time timer sits directly below the green Beacon timer (same size, same right edge, icon + MM:SS only, no 2× XP label)',
    hud.bVis && hud.sVis && !hud.solo && hud.gap >= 0 && hud.gap <= 12 && Math.abs(hud.sRight - hud.bRight) < 1 && Math.abs(hud.sW - hud.bW) < 0.5 && Math.abs(hud.sH - hud.bH) < 0.5 && !hud.hasXLabel && /^\d{2}:\d{2}$/.test(hud.pillText) && hud.bBorder === 'rgb(74, 222, 128)' && hud.sBorder === 'rgb(96, 165, 250)' && hud.bTop > hud.level - 2, JSON.stringify(hud));

  // 6. Stack: second use while active adds 30 min
  const before2 = await p.evaluate(() => __ws.stickTimeRemainingMs());
  await p.evaluate(() => __ws.openItemBag('map'));
  await w(400);
  await p.evaluate(() => document.querySelector('.item-tile[data-item="stick"]').click());
  await w(400);
  const dlg2 = await p.evaluate(() => ({ btn: document.querySelector('#stick-dlg-use').textContent, status: document.querySelector('#stick-dlg-status').textContent }));
  await p.click('#stick-dlg-use');
  await w(500);
  const after2 = await p.evaluate(() => ({ rem: __ws.stickTimeRemainingMs(), qty: __ws.save.items.stick, txt: document.getElementById('hud-stick-time').textContent }));
  check('6. Using a second Stick Time while active adds 30 min (about 60:00 on the clock, 1 more consumed)',
    /add 30/.test(dlg2.btn) && /Active now/.test(dlg2.status) && after2.rem > before2 + 29.9 * 60000 && after2.rem <= before2 + 30 * 60000 + 1500 && after2.qty === 1 && /^(59|60):/.test(after2.txt), JSON.stringify({ before2, dlg2, after2 }));
  await clean(p);

  // 7. Persistence across reload (no fresh=1)
  const untilBefore = await p.evaluate(() => __ws.save.stickTimeUntil);
  await p.goto(BASE + '&autologin=1&any=1', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 30000 });
  await w(900);
  const re = await p.evaluate(() => ({ until: __ws.save.stickTimeUntil, active: __ws.isStickTimeActive(), rem: __ws.stickTimeRemainingMs(), vis: !document.getElementById('hud-stick').classList.contains('hidden'), txt: document.getElementById('hud-stick-time').textContent, x2: __ws.boostXp(50) }));
  check('7. Boost survives an app reload: same end time, timer shown, XP still doubled',
    re.until === untilBefore && re.active && re.vis && re.rem > 58 * 60000 && re.x2 === 100, JSON.stringify({ untilBefore, re }));

  // 8. Fight win XP doubled (shown + awarded), and in-fight use blocked
  const fx = await p.evaluate(async () => {
    const S = __ws.save;
    const mk = key => Object.assign({}, __ws.spawns[0], { mon: 5, sex: 'm', shiny: false, evolved: false, rarity: 'common', key, pilot: undefined, seed: 4242 });
    const runFight = async key => {
      __ws.closeAll(); S.xp = 0;
      __ws.startWildFight(mk(key));
      for (let i = 0; i < 60 && !(__ws.fightRef && __ws.fightRef.enemy && document.querySelector('#f2-enemy')); i++) await new Promise(r => setTimeout(r, 200));
      const inFight = __ws.itemUsableState('stick', 'fight');
      __ws.winFight();
      await new Promise(r => setTimeout(r, 600));
      const txt = document.body.innerText;
      return { xp: S.xp, lvl: S.level, inFight, shown: (txt.match(/\+([\d,]+) XP/) || [])[1] };
    };
    S.items.stick = Math.max(1, S.items.stick);
    const on = await runFight('x2-on');
    __ws.closeAll();
    const untilKeep = S.stickTimeUntil; S.stickTimeUntil = 0;
    const off = await runFight('x2-off');
    S.stickTimeUntil = untilKeep;
    return { on, off };
  });
  await p.screenshot({ path: path.join(DEX, 'stick_time_fight_win.png') });
  check('8a. A fight win awards and shows double XP while active (same fight: boosted = 2x un-boosted)',
    fx.on.xp > 0 && fx.on.xp === 2 * fx.off.xp && Number(String(fx.off.shown).replace(/,/g, '')) === fx.off.xp, JSON.stringify(fx));
  check('8b. Stick Time cannot be used mid-fight (map only, like Beacon)', fx.on.inFight.usable === false && /overworld/.test(fx.on.inFight.reason || ''), JSON.stringify(fx.on.inFight));

  // 9. Clean expiry
  await p.evaluate(() => { __ws.save.stickTimeUntil = Date.now() + 1500; });
  await w(3200);
  const exp = await p.evaluate(() => { const S = __ws.save; S.xp = 0; __ws.gainXp(10); return { until: S.stickTimeUntil, active: __ws.isStickTimeActive(), hidden: document.getElementById('hud-stick').classList.contains('hidden'), xpAfter: S.xp, beaconStill: __ws.isBeaconActive(), toast: /Stick Time ran out/.test(document.body.innerText) }; });
  await p.screenshot({ path: path.join(DEX, 'stick_time_expired.png') });
  check('9. Expiry: timer pill removed, boost cleared in the save, XP back to 1x (10 -> 10), Beacon unaffected, "ran out" toast',
    exp.until === 0 && !exp.active && exp.hidden && exp.xpAfter === 10 && exp.beaconStill && exp.toast, JSON.stringify(exp));

  // 10. Expiry while the app was closed: stale save value is cleaned on load
  await p.evaluate(() => { __ws.save.stickTimeUntil = Date.now() - 5000; __ws.persist ? __ws.persist() : 0; });
  const stale = await p.evaluate(() => { __ws.checkStickTimeExpiry(); return { until: __ws.save.stickTimeUntil, x: __ws.boostXp(10) }; });
  check('10. A boost that ran out while the app was closed is cleared (no free doubling)', stale.until === 0 && stale.x === 10, JSON.stringify(stale));

  check('No page errors', errs.length === 0, errs.join(' | '));
  await b.close(); srv.close();
  const f = results.filter(x => !x[1]).length;
  console.log(`\n${results.length - f}/${results.length} passed`);
  process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
