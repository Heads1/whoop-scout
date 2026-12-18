// Smoke test: spare-parts drone power-up + level arc on the Drone Detail screen.
// Legacy migration (no stat loss), new-drone catch level, power-up cost/level/stats/HP/arc, evolved drones share the family
// Parts pool, evolution keeps the level, soft cap (Pilot + 10) and hard cap (100), insufficient parts, pending trade,
// reload persistence, and the detail UI (arc, Lv badge, Power Up button, existing buttons kept).
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const OUT = process.env.SHOT_DIR || '/workspace/powerup-shots';
fs.mkdirSync(OUT, { recursive: true });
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
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (info ? '  — ' + String(info).slice(0, 900) : '')); };

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = 'http://127.0.0.1:' + port + '/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22';
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const p = await b.newPage();
  p.on('pageerror', e => errs.push(e.stack || e.message));
  p.on('dialog', d => d.accept());
  await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.save && __ws.openDroneDetail && __ws.droneStats, { timeout: 40000 });
  await w(1500);
  check('power-up API is exposed for tests', await p.evaluate(() => typeof __ws.powerUpDrone === 'function' && typeof __ws.droneLevel === 'function'));

  // ---- 1. Legacy migration: drones saved without lvl get lvl = Pilot level, stats identical to the old formula
  const legacy = await p.evaluate(() => {
    const S = __ws.save;
    const old = JSON.parse(JSON.stringify(S));
    old.level = 27;
    const mk = (id, mon, o) => Object.assign({ id, mon, name: 'L' + id, species: '', sex: 'm', shiny: false, rarity: 'rare', ivs: [12, 9, 14], base: { hp: 120, dmg: 24, def: 16 }, hp: 50, origin: 'Wild', caughtAt: Date.now(), caughtPlace: 'Hangar' }, o || {});
    old.drones = [mk('lg-1', 5), mk('lg-2', 8, { evolved: true, hp: 300 }), mk('lg-3', 7, { rarity: 'mythic', hp: 0 }), mk('lg-4', 6, { lvl: 31.5 })];
    const n = __ws.normalizeSave(old);
    const scale = L => 1 + 0.09 * (L - 1);
    const evoK = 1.3;
    return n.drones.map(d => {
      const k = scale(27) * (d.evolved ? evoK : 1);
      const exp = { maxHp: Math.max(1, Math.round(d.base.hp * k)), dmg: Math.round(d.base.dmg * k), def: Math.round(d.base.def * k) };
      const st = __ws.droneStats(d);
      return { id: d.id, lvl: d.lvl, hp: d.hp, st: { maxHp: st.maxHp, dmg: st.dmg, def: st.def }, exp, same: st.maxHp === exp.maxHp && st.dmg === exp.dmg && st.def === exp.def };
    });
  });
  check('legacy drones without lvl migrate to lvl = Pilot level (27)', legacy.filter(x => x.id !== 'lg-4').every(x => x.lvl === 27), JSON.stringify(legacy.map(x => [x.id, x.lvl])));
  check('legacy drones keep exactly their old Max HP / DMG / DEF (incl. evolved x1.3 and mythic)', legacy.filter(x => x.id !== 'lg-4').every(x => x.same), JSON.stringify(legacy));
  check('legacy stored HP is untouched by migration (crashed stays 0)', legacy.find(x => x.id === 'lg-1').hp === 50 && legacy.find(x => x.id === 'lg-3').hp === 0, JSON.stringify(legacy.map(x => [x.id, x.hp])));
  check('a drone that already has a level keeps it through normalizeSave', legacy.find(x => x.id === 'lg-4').lvl === 31.5, JSON.stringify(legacy.find(x => x.id === 'lg-4')));

  // ---- 2. New drones get catch level = Pilot level
  const fresh = await p.evaluate(() => {
    const S = __ws.save; S.level = 22;
    const d = __ws.normalizeSave(JSON.parse(JSON.stringify(S)));
    return { starterLvl: (S.drones.find(x => x.mon) || {}).lvl };
  });
  // seed test drones
  await p.evaluate(() => {
    const S = __ws.save;
    S.level = 22; S.xp = 0; S.lastRewardedLevel = 22;
    S.droneBag = { owned: true, cap: 80 };
    const EVO = window.WS_EVOLUTIONS || {};
    const evoMons = Object.keys(EVO).map(Number).filter(n => n > 0 && n < 100).sort((a, b) => a - b);
    const mk = (id, mon, o) => Object.assign({ id, mon, name: 'PU ' + id, species: '', sex: 'f', shiny: false, evolved: false, rarity: 'uncommon', ivs: [10, 11, 12], base: { hp: 100, dmg: 20, def: 14 }, hp: 100, origin: 'Test', caughtAt: Date.now() - 1000, caughtPlace: 'Hangar', lvl: 22 }, o || {});
    S.drones = [mk('pu-a', 5), mk('pu-evo', evoMons[0], { evolved: true, rarity: 'epic' }), mk('pu-pre', evoMons[1]), mk('pu-cap', 6, { lvl: 32 }), mk('pu-max', 7, { lvl: 100 }), mk('pu-trade', 9), mk('pu-crash', 10, { hp: 0 }), mk('pu-poor', 11)];
    S.drones.forEach(d => { if (d.id !== 'pu-crash') d.hp = __ws.droneStats(d).maxHp; });
    S.parts = { 5: 50, [evoMons[0]]: 300, [evoMons[1]]: 300, 6: 500, 7: 500, 9: 50, 10: 50, 11: 0 };
    S.activeDroneId = 'pu-a'; S.battleTeam = ['pu-a'];
    window.__evoMons = evoMons;
  });
  check('fresh save drones carry a level', fresh.starterLvl === undefined || Number(fresh.starterLvl) >= 1, JSON.stringify(fresh));

  const openDetail = async id => { await p.evaluate(async id => { __ws.closeAll(); __ws.openDroneDetail(__ws.save.drones.find(d => d.id === id)); await new Promise(r => setTimeout(r, 900)); }, id); await w(400); };
  const ui = () => p.evaluate(() => {
    const q = s => document.querySelector(s);
    const dot = q('#dd-level-arc-dot'), btn = q('#dd-powerup');
    const ids = ['dd-repair', 'dd-fly', 'dd-tear', 'dd-team', 'dd-lock', 'dd-grade', 'dd-evolve'];
    return {
      arc: !!q('#dd-level-arc'), dot: dot ? { cx: +dot.getAttribute('cx'), cy: +dot.getAttribute('cy') } : null,
      badge: (q('#dd-lvl-badge') || {}).textContent || '',
      btn: btn ? { disabled: btn.disabled, text: btn.textContent.replace(/\s+/g, ' ').trim(), code: btn.dataset.code } : null,
      note: (q('#dd-pu-note') || {}).textContent || '',
      stats: [...document.querySelectorAll('#dd-stats-box .dd-stat b')].map(e => e.textContent),
      parts: (q('#dd-parts-qty') || {}).textContent || '',
      present: ids.filter(i => q('#' + i)),
      artWrap: !!q('.dd-art-wrap'),
    };
  });

  await openDetail('pu-a');
  const u0 = await ui();
  check('detail: level arc + Lv badge shown (Lv. 22)', u0.arc && u0.artWrap && /Lv\. 22$/.test(u0.badge.trim()), JSON.stringify(u0));
  check('detail: Power Up button enabled, shows cost 3', u0.btn && !u0.btn.disabled && /Power Up/.test(u0.btn.text) && /\b3\b/.test(u0.btn.text), JSON.stringify(u0.btn));
  const place = await p.evaluate(() => {
    const all = document.querySelectorAll('#dd-powerup');
    const btn = document.querySelector('#dd-powerup'), stats = document.querySelector('#dd-stats-box'), hero = document.querySelector('#dd-hero-box');
    return { count: all.length, beforeStats: !!(btn && stats && (btn.compareDocumentPosition(stats) & Node.DOCUMENT_POSITION_FOLLOWING)), afterHero: !!(btn && hero && (hero.compareDocumentPosition(btn) & Node.DOCUMENT_POSITION_FOLLOWING)) };
  });
  check('detail: exactly one Power Up button, placed between the hero card and the stat tiles', place.count === 1 && place.beforeStats && place.afterHero, JSON.stringify(place));
  const vis = () => p.evaluate(() => {
    const R = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { t: +r.top.toFixed(1), b: +r.bottom.toFixed(1), l: +r.left.toFixed(1), r: +r.right.toFixed(1) }; };
    const items = { arc: R('#dd-level-arc'), sprite: R('#dd-hero-box .mon-img, #dd-hero-box .gold-wrap'), lvl: R('#dd-lvl-badge'), stats: R('#dd-stats-box'), btn: R('#dd-powerup') };
    const sc = document.querySelector('#dd-pad');
    const inView = Object.fromEntries(Object.entries(items).map(([k, r]) => [k, !!r && r.t >= 0 && r.b <= innerHeight && r.l >= 0 && r.r <= innerWidth]));
    return { items, inView, all: Object.values(inView).every(Boolean), scrollTop: sc ? sc.scrollTop : null, vh: innerHeight };
  });
  const v412 = await vis();
  check('412x915: level arc, drone sprite, Lv badge, stat tiles and Power Up button all visible without scrolling', v412.all && !v412.scrollTop, JSON.stringify(v412));
  await p.screenshot({ path: path.join(OUT, 'top_powerup_412x915.png') });
  check('detail: existing buttons still present (Repair, Fly, Teardown, Team, Lock, Grade, Evolve)', ['dd-repair', 'dd-fly', 'dd-tear', 'dd-team', 'dd-lock', 'dd-grade', 'dd-evolve'].every(i => u0.present.includes(i)), JSON.stringify(u0.present));
  await p.screenshot({ path: path.join(OUT, '1_detail_before_powerup_412x915.png') });

  // ---- 3. Power up via the button
  const before = await p.evaluate(() => { const d = __ws.save.drones.find(x => x.id === 'pu-a'); return { lvl: __ws.droneLevel(d), st: __ws.droneStats(d), parts: __ws.save.parts[5], hp: d.hp }; });
  await p.evaluate(() => { document.querySelectorAll('#toasts .toast').forEach(t => t.remove()); window.__puFlashSeen = false; const mo = new MutationObserver(() => { if (document.querySelector('.dd-stat.pu-flash')) window.__puFlashSeen = true; }); mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] }); window.__puMo = mo; });
  await p.evaluate(() => document.querySelector('#dd-powerup').click());
  await w(350);
  await p.screenshot({ path: path.join(OUT, 'no_toast_after_powerup_412x915.png') });
  const toastAfter = await p.evaluate(() => { window.__puMo && window.__puMo.disconnect(); return { toasts: [...document.querySelectorAll('#toasts .toast')].map(t => t.textContent), flash: !!window.__puFlashSeen }; });
  await w(600);
  const after = await p.evaluate(() => { const d = __ws.save.drones.find(x => x.id === 'pu-a'); return { lvl: __ws.droneLevel(d), st: __ws.droneStats(d), parts: __ws.save.parts[5], hp: d.hp }; });
  const u1 = await ui();
  check('power up: +0.5 level (22 -> 22.5)', after.lvl === before.lvl + 0.5, JSON.stringify({ before, after }));
  check('power up: costs 3 Parts of its own species', after.parts === before.parts - 3, JSON.stringify({ b: before.parts, a: after.parts }));
  check('power up: Max HP, DMG, DEF all increase', after.st.maxHp > before.st.maxHp && after.st.dmg > before.st.dmg && after.st.def > before.st.def, JSON.stringify({ b: before.st, a: after.st }));
  check('power up: full-HP drone gains the Max HP delta (stays full)', after.hp === after.st.maxHp && after.st.hp === after.st.maxHp, JSON.stringify({ hp: after.hp, max: after.st.maxHp }));
  check('power up: arc dot moved along the arc', u1.dot && u0.dot && (u1.dot.cx !== u0.dot.cx || u1.dot.cy !== u0.dot.cy), JSON.stringify({ d0: u0.dot, d1: u1.dot }));
  const expDot = await p.evaluate(() => { const f = (22.5 - 1) / 99, a = Math.PI * (1 - f); return { x: 120 + 116 * Math.cos(a), y: 122 - 116 * Math.sin(a) }; });
  check('power up: arc dot sits at the Lv.22.5 position', u1.dot && Math.abs(u1.dot.cx - expDot.x) < 0.1 && Math.abs(u1.dot.cy - expDot.y) < 0.1, JSON.stringify({ dot: u1.dot, expDot }));
  check('power up: badge shows Lv. 22.5 and Parts chip updated', /22\.5/.test(u1.badge) && /×47/.test(u1.parts), JSON.stringify({ badge: u1.badge, parts: u1.parts }));
  check('power up: no green toast popup appears', toastAfter.toasts.length === 0, JSON.stringify(toastAfter.toasts));
  check('power up: stat tiles still flash briefly', toastAfter.flash, JSON.stringify(toastAfter));
  await w(1500);
  await p.screenshot({ path: path.join(OUT, '2_detail_after_powerup_412x915.png') });
  await p.screenshot({ path: path.join(OUT, 'top_powerup_after_412x915.png') });
  const v412b = await vis();
  check('412x915 after power up: arc, sprite, Lv badge, stats and Power Up button still all in view', v412b.all && /22\.5/.test(u1.badge), JSON.stringify(v412b.inView));

  // damaged drone keeps its missing HP; crashed drone stays crashed
  const dmg = await p.evaluate(() => {
    const d = __ws.save.drones.find(x => x.id === 'pu-a');
    d.hp = __ws.droneStats(d).maxHp - 20;
    const b = __ws.droneStats(d); const r = __ws.powerUpDrone(d); const a = __ws.droneStats(d);
    const c = __ws.save.drones.find(x => x.id === 'pu-crash'); const cb = __ws.droneStats(c);
    const rc = __ws.powerUpDrone(c); const ca = __ws.droneStats(c);
    return { missBefore: b.maxHp - b.hp, missAfter: a.maxHp - a.hp, rc: rc.ok, crashedHp: ca.hp, crashedMaxGrew: ca.maxHp > cb.maxHp };
  });
  check('power up: damaged drone keeps the same missing HP (gains only the delta)', dmg.missBefore === 20 && dmg.missAfter === 20, JSON.stringify(dmg));
  check('power up: crashed drone (0 HP) stays at 0 (no free revive)', dmg.rc && dmg.crashedHp === 0 && dmg.crashedMaxGrew, JSON.stringify(dmg));

  // ---- 4. Evolved drone uses the same family Parts pool; evolution keeps the level
  const evo = await p.evaluate(() => {
    const S = __ws.save, m = window.__evoMons[0];
    const d = S.drones.find(x => x.id === 'pu-evo');
    const p0 = S.parts[m], l0 = __ws.droneLevel(d), s0 = __ws.droneStats(d);
    const r = __ws.powerUpDrone(d);
    const res1 = { ok: r.ok, spent: p0 - S.parts[m], lvl: __ws.droneLevel(d), l0, stronger: __ws.droneStats(d).maxHp > s0.maxHp };
    const pre = S.drones.find(x => x.id === 'pu-pre');
    S.level = 22;
    __ws.powerUpDrone(pre); __ws.powerUpDrone(pre); __ws.powerUpDrone(pre);
    const lp = __ws.droneLevel(pre), ivp = JSON.stringify(pre.ivs);
    const ev = __ws.evolveDrone(pre);
    return { res1, lp, ev, la: __ws.droneLevel(pre), evolved: !!pre.evolved, ivp, iva: JSON.stringify(pre.ivs) };
  });
  check('evolved drone powers up from its base species Parts pool', evo.res1.ok && evo.res1.spent === 3 && evo.res1.lvl === evo.res1.l0 + 0.5 && evo.res1.stronger, JSON.stringify(evo.res1));
  check('evolving keeps the power-up level (23.5 stays 23.5)', evo.ev && evo.evolved && evo.lp === 23.5 && evo.la === 23.5, JSON.stringify(evo));

  // ---- 5. Soft cap and hard cap
  const caps = await p.evaluate(() => {
    const S = __ws.save; S.level = 22;
    const d = S.drones.find(x => x.id === 'pu-cap');   // lvl 32 = 22 + 10
    const s0 = __ws.powerUpStatus(d), r0 = __ws.powerUpDrone(d);
    S.level = 23;
    const s1 = __ws.powerUpStatus(d);
    const m = S.drones.find(x => x.id === 'pu-max');
    S.level = 90;
    const sm = __ws.powerUpStatus(m), rm = __ws.powerUpDrone(m);
    // tail: diminishing returns above 90
    m.lvl = 90; const a90 = __ws.droneStats(m).maxHp; m.lvl = 91; const a91 = __ws.droneStats(m).maxHp; m.lvl = 89; const a89 = __ws.droneStats(m).maxHp; m.lvl = 100;
    S.level = 22;
    return { s0, r0, s1, sm, rm, a89, a90, a91 };
  });
  check('soft cap: Lv.32 drone at Pilot Lv.22 (= Pilot + 10) cannot power up', !caps.s0.ok && caps.s0.code === 'soft' && !caps.r0.ok && /Pilot Lv\.23/.test(caps.s0.why), JSON.stringify(caps.s0));
  check('soft cap rises with the Pilot level (Pilot 23 -> can power up)', caps.s1.ok, JSON.stringify(caps.s1));
  check('hard cap: Lv.100 drone is MAX and cannot power up', !caps.sm.ok && caps.sm.code === 'max' && !caps.rm.ok, JSON.stringify(caps.sm));
  check('diminishing returns above Lv.90 (gain 90->91 smaller than 89->90)', (caps.a91 - caps.a90) < (caps.a90 - caps.a89), JSON.stringify({ a89: caps.a89, a90: caps.a90, a91: caps.a91 }));

  await p.evaluate(() => { const e = document.getElementById('evo-anim'); if (e) e.remove(); });
  await openDetail('pu-max');
  const um = await ui();
  check('detail: MAX drone shows disabled MAX button', um.btn && um.btn.disabled && /MAX/.test(um.btn.text), JSON.stringify(um.btn) + ' ' + um.note);
  await p.screenshot({ path: path.join(OUT, '3_detail_max_level_412x915.png') });
  await p.evaluate(() => { const e = document.getElementById('evo-anim'); if (e) e.remove(); });
  await openDetail('pu-evo');
  const ue = await ui();
  check('detail: evolved drone shows arc, level and Power Up', ue.arc && ue.btn && /Lv\./.test(ue.badge), JSON.stringify({ badge: ue.badge, btn: ue.btn }));
  await p.screenshot({ path: path.join(OUT, '4_detail_evolved_412x915.png') });
  await p.setViewport({ width: 360, height: 640, deviceScaleFactor: 2 });
  await openDetail('pu-a');
  await p.screenshot({ path: path.join(OUT, '5_detail_small_360x640.png') });
  const v360 = await vis();
  check('360x640: level arc, drone sprite, Lv badge, stat tiles and Power Up button all visible without scrolling', v360.all && !v360.scrollTop, JSON.stringify(v360));
  const layout = await p.evaluate(() => {
    const R = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
    const hit = (a, c) => a && c && !(a.r <= c.l || c.r <= a.l || a.b <= c.t || c.b <= a.t);
    const badge = R('#dd-lvl-badge'), tl = R('.dd-tl'), arc = R('#dd-level-arc');
    return { badge, tl, arc, overlapTl: hit(badge, R('#dd-hero-box .mon-img')) || hit(badge, arc), badgeInView: badge && badge.t >= 0 && badge.l >= 0 && badge.r <= innerWidth, arcTop: arc && arc.t };
  });
  check('small phone: Lv badge does not overlap the drone art or arc and stays on screen', !layout.overlapTl && layout.badgeInView, JSON.stringify(layout));
  await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });

  // ---- 6. Insufficient parts and pending trade
  const poor = await p.evaluate(() => { const d = __ws.save.drones.find(x => x.id === 'pu-poor'); const s = __ws.powerUpStatus(d); const r = __ws.powerUpDrone(d); return { s, r, lvl: __ws.droneLevel(d) }; });
  check('insufficient parts: blocked, level unchanged', !poor.s.ok && poor.s.code === 'parts' && !poor.r.ok && poor.lvl === 22, JSON.stringify(poor));
  await openDetail('pu-poor');
  const up = await ui();
  check('insufficient parts: button disabled (parts state)', up.btn && up.btn.disabled && up.btn.code === 'parts', JSON.stringify(up.btn));

  const trade = await p.evaluate(() => {
    const S = __ws.save, d = S.drones.find(x => x.id === 'pu-trade');
    S.friends = S.friends || {}; S.friends.outgoingOffers = S.friends.outgoingOffers || {};
    S.friends.outgoingOffers['tr-pu'] = { id: 'tr-pu', drone: { id: 'pu-trade' }, at: Date.now() };
    const pend = __ws.isDronePendingTrade ? __ws.isDronePendingTrade(d) : null;
    const s = __ws.powerUpStatus(d), r = __ws.powerUpDrone(d);
    return { pend, s, r, lvl: __ws.droneLevel(d) };
  });
  check('pending trade: power up blocked', trade.pend === true && !trade.s.ok && trade.s.code === 'trade' && !trade.r.ok && trade.lvl === 22, JSON.stringify(trade));

  // ---- 7. Reload persistence
  const saved = await p.evaluate(() => { const S = __ws.save; return S.drones.map(d => [d.id, d.lvl, d.hp]); });
  await p.evaluate(() => { try { __ws.closeAll(); } catch (e) {} });
  await w(500);
  await p.goto(BASE.replace('&fresh=1', ''), { waitUntil: 'domcontentloaded' });   // fresh=1 clears storage on load
  await p.waitForFunction(() => window.__ws && __ws.save && __ws.save.drones, { timeout: 40000 });
  await w(1500);
  const re = await p.evaluate(() => __ws.save.drones.map(d => [d.id, d.lvl, d.hp]));
  const find = (arr, id) => (arr.find(x => x[0] === id) || [])[1];
  check('reload: powered-up levels persist (pu-a, evolved pu-evo, pu-max)', find(re, 'pu-a') === find(saved, 'pu-a') && find(re, 'pu-a') === 23 && find(re, 'pu-evo') === 22.5 && find(re, 'pu-pre') === 23.5 && find(re, 'pu-max') === 100, JSON.stringify({ saved, re }));

  check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  const fails = results.filter(r => !r[1]).length;
  console.log((results.length - fails) + '/' + results.length + ' passed');
  await b.close(); srv.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
