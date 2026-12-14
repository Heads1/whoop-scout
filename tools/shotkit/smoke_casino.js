// Smoke (pt811u/pt815u): Whoop Casino. ~1 in 4 clothing stores is a casino (deterministic from the store id, Merch keeps
// priority, other spot kinds untouched), the casino pin opens the casino screen from the map (same reach rule + "Tap anything
// at any distance"), the lever crank spins, $H 2,500 is deducted, $H/XP payback (XP through gainXp, Stick Time doubles),
// forced drone win (real wild drone, IVs 10-15, no Mythic, Dex = caught), GiftCard win, saved pity counter (40th spin = Epic,
// then reset), spins blocked under $H 2,500 (lever greyed) and with a full Drone Bag, odds sanity, prizes limited to
// drone / giftcard / $H / XP, Back + close. Casino fixes (pt824u): generic prize capsule + tap-to-open reveal (real drone art / name /
// rarity, toast delayed until the tap, shown when a new pull or closing skips it, works without Element.animate), front-view lever
// canvas, price sign reads CASINO_COST, night mode keeps the casino as in light mode.
// Screenshots: SHOTS dir when set.
const { launch, check, w } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const SHOTS = process.env.SHOTS || '';
const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name) }); } };
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
const settle = async p => { for (let i = 0; i < 20; i++) { if (await p.evaluate(() => __ws.casinoUi && __ws.casinoUi.spinning)) break; await w(50); } for (let i = 0; i < 80; i++) { if (!(await p.evaluate(() => __ws.casinoUi && __ws.casinoUi.spinning))) break; await w(100); } await w(300); };
const crank = async p => {   // real pointer drag on the lever, knob down past the bottom
  const k = await p.evaluate(() => { const s = document.getElementById('cas-stage').getBoundingClientRect(), S = s.width / 712; return { x: s.left + 626 * S, y: s.top + (548 - 318) * S, h: s.height }; });
  await p.mouse.move(k.x, k.y); await p.mouse.down();
  for (let i = 1; i <= 24; i++) { await p.mouse.move(k.x, k.y + i * k.h * 0.022); await w(16); }
  await p.mouse.up();
};
const snap = p => p.evaluate(() => { const S = __ws.save; return { bux: S.bux, lvl: S.level, xp: S.xp, n: S.drones.length, items: Object.assign({}, S.items), casino: Object.assign({}, S.casino) }; });
const totalXp = (p, s) => p.evaluate(s => { let t = s.xp; for (let l = 1; l < s.lvl; l++) t += __ws.xpNeed(l); return t; }, s);

(async () => {
  const L = await launch();
  try {
    const p = await L.open('&bux=60000&lvl=30');
    await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
    await w(800);

    // ---- 1. deterministic placement
    const pl = await p.evaluate(() => {
      const run = () => { const all = []; for (let tx = -9300; tx < -9240; tx++) for (let ty = 6770; ty < 6830; ty++) all.push(...__ws.resolveTileSpots([], tx, ty, true)); return __ws.ensureNearbyMerch(all); };
      const before = []; for (let tx = -9300; tx < -9240; tx++) for (let ty = 6770; ty < 6830; ty++) before.push(...__ws.resolveTileSpots([], tx, ty, true));
      const kindsBefore = {}; before.forEach(s => { const k = (s.kind === 'shop' || s.kind === 'merch') ? 'store' : s.kind; kindsBefore[k] = (kindsBefore[k] || 0) + 1; });
      const a = run(), b = run();
      const c = {}; a.forEach(s => c[s.kind] = (c[s.kind] || 0) + 1);
      const kindsAfter = {}; a.forEach(s => { const k = (s.kind === 'shop' || s.kind === 'merch' || s.kind === 'casino') ? 'store' : s.kind; kindsAfter[k] = (kindsAfter[k] || 0) + 1; });
      const ca = a.filter(s => s.kind === 'casino').map(s => s.id).sort().join(), cb = b.filter(s => s.kind === 'casino').map(s => s.id).sort().join();
      const badCasino = a.filter(s => s.kind === 'casino' && (!__ws.isCasinoId(s.id) || s.label !== 'Whoop Casino')).length;
      const missed = a.filter(s => s.kind === 'shop' && __ws.isCasinoId(s.id)).length;
      // re-labelling a list that already has casinos (the daily Merch pass) gives the same result
      const again = __ws.ensureNearbyMerch(a.map(s => __ws.applyDailyMerch(s)));
      const cc = again.filter(s => s.kind === 'casino').map(s => s.id).sort().join();
      const mA = a.filter(s => s.kind === 'merch').map(s => s.id).sort().join(), mB = again.filter(s => s.kind === 'merch').map(s => s.id).sort().join();
      return { c, ratio: c.casino / (c.casino + c.shop), same: ca === cb && ca === cc, merchSame: mA === mB, badCasino, missed, kindsBefore, kindsAfter };
    });
    wrap('about 1 in 4 clothing stores is a Whoop Casino (3,600 tiles)', pl.ratio > 0.21 && pl.ratio < 0.29, JSON.stringify(pl.c) + ' ratio ' + pl.ratio.toFixed(3));
    wrap('placement is deterministic (same casinos every run and after the daily Merch relabel)', pl.same && pl.badCasino === 0 && pl.missed === 0);
    wrap('Infinity Loops Merch unchanged by casinos; no other spot type removed', pl.merchSame && JSON.stringify(pl.kindsBefore) === JSON.stringify(pl.kindsAfter) && pl.c.merch > 0, JSON.stringify(pl.kindsAfter));

    // ---- 2. casino on the map, opens from the pin
    const cas = await p.evaluate(() => { const s = __ws.spots.filter(x => x.kind === 'casino'); const m = s.length && __ws.markers.get(s[0].id); return { n: s.length, id: s[0] && s[0].id, marker: !!(m && m.getElement().classList.contains('kind-casino')), pin: !!document.querySelector('.spot-marker.kind-casino canvas[data-kind="casino"]') }; });
    wrap('casino pins on the map (kind-casino marker with the casino pin art)', cas.n > 0 && cas.marker && cas.pin, JSON.stringify(cas));
    const pinArt = await p.evaluate(() => new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth + 'x' + i.naturalHeight); i.onerror = () => r('missing'); i.src = 'img/locations/casino.webp'; }));
    wrap('map icon img/locations/casino.webp is 160x141 like the store icons', pinArt === '160x141', pinArt);
    // reach rule: far casino + toggle off -> no screen
    const far = await p.evaluate(() => { __ws.save.settings.anyDistance = false; __ws.closeAll(); const pos = __ws.map.getCenter(); const reach = WS_DATA.REACH_M; const s = __ws.spots.filter(x => x.kind === 'casino').map(x => ({ x, d: Math.hypot((x.lat - pos.lat) * 111000, (x.lon - pos.lng) * 84000) })).sort((a, b) => b.d - a.d)[0]; return s && s.d > reach * 1.5 ? s.x.id : null; });
    if (far) {
      await p.evaluate(id => __ws.markers.get(id).getElement().click(), far); await w(700);
      const opened = await p.evaluate(() => !!document.querySelector('.casino-screen'));
      wrap('out of reach with "Tap anything at any distance" off: casino does not open', !opened);
    } else console.log('INFO  no far casino on this map; reach-rule check skipped');
    await p.evaluate(() => { __ws.save.settings.anyDistance = true; __ws.closeAll(); }); await w(500);
    await p.evaluate(id => __ws.markers.get(id).getElement().click(), cas.id); await w(1500);
    const open1 = await p.evaluate(() => ({ screen: !!document.querySelector('.casino-screen #cas-stage'), ui: !!__ws.casinoUi, bux: (document.getElementById('cas-bux') || {}).textContent }));
    wrap('tapping the casino pin opens the casino screen', open1.screen && open1.ui, JSON.stringify(open1));
    await shot(p, '01_casino_idle.png');

    // ---- 3. crank -> spin, $H deducted ($H/XP payback forced)
    let s0 = await snap(p); const xp0 = await totalXp(p, s0);
    await p.evaluate(() => __ws.casinoForce('h'));
    await crank(p); await w(250);
    const mid = await p.evaluate(() => ({ spinning: __ws.casinoUi.spinning, bux: __ws.save.bux }));
    let s1 = await snap(p);
    wrap('cranking the lever spins the reels', mid.spinning);
    await shot(p, '02_casino_spinning.png');
    await settle(p);
    s1 = await snap(p); const xp1 = await totalXp(p, s1);
    const paid = s1.bux - (s0.bux - 2500);
    wrap('$H 2,500 deducted per spin, small payback under the cost', paid >= 150 && paid < 2500 && s1.casino.spins === s0.casino.spins + 1, 'payback ' + paid);
    wrap('XP granted through the normal XP path', xp1 - xp0 >= 10 && xp1 - xp0 <= 50, 'xp +' + (xp1 - xp0));
    wrap('$H spin: no drone, no item', s1.n === s0.n && JSON.stringify(s1.items) === JSON.stringify(s0.items));
    await w(900); await shot(p, '03_casino_payout_H.png');
    // Stick Time doubles casino XP (same gainXp path)
    s0 = await snap(p); const xpa = await totalXp(p, s0);
    const r2 = await p.evaluate(() => { __ws.save.stickTimeUntil = Date.now() + 3600e3; __ws.casinoForce('h'); const r = __ws.casinoSpin(); __ws.casinoReveal(r, true); __ws.save.stickTimeUntil = 0; return r; });
    s1 = await snap(p); const xpb = await totalXp(p, s1);
    wrap('Stick Time doubles casino XP', xpb - xpa === 2 * r2.xp && r2.xpShown === 2 * r2.xp, 'xp ' + r2.xp + ' -> +' + (xpb - xpa));
    // ---- 4. forced drone win
    s0 = await snap(p);
    await p.evaluate(() => __ws.casinoForce('drone'));
    await p.evaluate(() => __ws.casinoUi.pull()); await w(300); await settle(p); await w(1200);
    const dw = await p.evaluate(n => { const S = __ws.save, d = S.drones[S.drones.length - 1]; return { n: S.drones.length, d: { mon: d.mon, rarity: d.rarity, ivs: d.ivs, origin: d.origin, shiny: d.shiny }, dex: S.dex[d.mon], tray: __ws.casinoUi.trayCount, msg: __ws.casinoUi.message, name: d.name }; }, s0.n);
    wrap('forced drone win adds one real drone (origin Whoop Casino)', dw.n === s0.n + 1 && dw.d.origin === 'Whoop Casino', JSON.stringify(dw.d));
    wrap('drone IVs are 10-15 on HP, DMG and DEF, never a Mythic', dw.d.ivs.length === 3 && dw.d.ivs.every(v => v >= 10 && v <= 15) && dw.d.rarity !== 'mythic');
    wrap('drone registered in the Dex as caught', dw.dex === 2);
    wrap('prize capsule dropped into the tray; the message does not name the drone', dw.tray >= 1 && /Drone win/.test(dw.msg) && dw.msg.indexOf(dw.name) < 0, dw.msg);
    await shot(p, '04_casino_payout_drone.png');
    // ---- 4b. capsule: generic art, no toast before the tap, tap opens it and shows the REAL prize
    const cap0 = await p.evaluate(() => { const c = document.querySelector('#cas-chute .cas-cap'), t = (document.getElementById('toasts') || {}).innerText || ''; return { has: !!c, src: c && c.querySelector('img').getAttribute('src'), toast: /added to Drone Bag/.test(t), fx: document.getElementById('cas-fx').children.length }; });
    wrap('capsule is the generic capsule; no "added to Drone Bag" toast and no reveal before the tap', cap0.has && /capsule_generic/.test(cap0.src) && !cap0.toast && cap0.fx === 0, JSON.stringify(cap0));
    const cpos = await p.evaluate(() => { const r = document.querySelector('#cas-chute .cas-cap').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await shot(p, '04a_capsule_in_tray.png');
    await p.mouse.click(cpos.x, cpos.y); await w(2300);
    const rv = await p.evaluate(() => { const S = __ws.save, d = S.drones[S.drones.length - 1], img = document.querySelector('#cas-fx .cas-droneW img'), t = (document.getElementById('toasts') || {}).innerText || ''; return { name: d.name, art: img && img.getAttribute('src'), want: __ws.monArtSrc(d), msg: __ws.casinoUi.message, count: (t.match(/added to Drone Bag/g) || []).length, toastName: t.indexOf(d.name) >= 0, op: img && getComputedStyle(img.parentNode.parentNode).opacity, halves: document.querySelectorAll('#cas-fx .cas-half').length }; });
    wrap('tap opens the capsule: the won drone\'s own art pops out, capsule halves shown', !!rv.art && rv.art === rv.want && rv.op === '1' && rv.halves === 2, JSON.stringify({ art: rv.art, want: rv.want, op: rv.op, halves: rv.halves }));
    wrap('reveal shows the drone name + rarity; "added to Drone Bag" toast appears once, after the tap', rv.msg.indexOf(rv.name) >= 0 && rv.count === 1 && rv.toastName, JSON.stringify({ msg: rv.msg, count: rv.count }));
    await shot(p, '04b_capsule_reveal.png');
    // new pull without tapping: the toast is shown at that moment, the prize was already saved
    await p.evaluate(() => __ws.casinoForce('drone')); await p.evaluate(() => __ws.casinoUi.pull()); await w(300); await settle(p); await w(1200);
    const np0 = await p.evaluate(() => { const S = __ws.save, d = S.drones[S.drones.length - 1], t = (document.getElementById('toasts') || {}).innerText || ''; return { name: d.name, n: S.drones.length, toast: t.indexOf(d.name + ' added to Drone Bag') >= 0 }; });
    await w(3500);
    const pulled = await p.evaluate(() => { __ws.casinoForce('h'); return __ws.casinoUi.pull(); });
    for (let i = 0; i < 30; i++) { await w(100); if (await p.evaluate(nm => ((document.getElementById('toasts') || {}).innerText || '').indexOf(nm + ' added to Drone Bag') >= 0, np0.name)) break; }
    const np1 = await p.evaluate(nm => { const t = (document.getElementById('toasts') || {}).innerText || ''; return { pulled: 0, t, why: __ws.casinoCanSpin(), spin: __ws.casinoUi.spinning, toast: t.indexOf(nm + ' added to Drone Bag') >= 0, caps: document.querySelectorAll('#cas-chute .cas-cap').length }; }, np0.name); np1.pulled = pulled;
    wrap('starting a new pull without tapping the capsule shows its toast (drone already in the bag)', !np0.toast && np1.toast && np0.n > 0, JSON.stringify({ np0, np1 }));
    await settle(p); await w(500);
    // Element.animate missing (old WebView): the tween fallback still reveals the drone
    await p.evaluate(() => { window.__animSaved = Element.prototype.animate; Element.prototype.animate = undefined; __ws.casinoForce('drone'); __ws.casinoUi.pull(); }); await w(300); await settle(p); await w(1200);
    const cp2 = await p.evaluate(() => { const r = document.querySelector('#cas-chute .cas-cap').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, noAnim: typeof Element.prototype.animate !== 'function' }; });
    await p.mouse.click(cp2.x, cp2.y); await w(2300);
    const rv2 = await p.evaluate(() => { const S = __ws.save, d = S.drones[S.drones.length - 1], img = document.querySelector('#cas-fx .cas-droneW img'), w2 = img && img.parentNode.parentNode, top = document.querySelectorAll('#cas-fx .cas-half')[1]; const r = { name: d.name, art: img && img.getAttribute('src'), want: __ws.monArtSrc(d), op: w2 && w2.style.opacity, tf: w2 && w2.style.transform, topOp: top && top.style.opacity }; Element.prototype.animate = window.__animSaved; return r; });
    wrap('without Element.animate the tween fallback reveals the drone (full opacity, settled)', cp2.noAnim && rv2.art === rv2.want && parseFloat(rv2.op) === 1 && /scale\(1(\.0+)?\)/.test(rv2.tf || '') && parseFloat(rv2.topOp) === 0, JSON.stringify(rv2));
    await p.evaluate(() => { __ws.casinoForce('h'); __ws.casinoUi.pull(); }); await settle(p); await w(300);
    // ---- 4c. price sign + front-view lever
    const ui = await p.evaluate(() => { const cv = document.getElementById('cas-lever-cv'); const px = () => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; }; __ws.casinoUi.setLever(0); const rest = px(); __ws.casinoUi.setLever(1.25); const mid = px(); __ws.casinoUi.setLever(2.5); const full = px(); __ws.casinoUi.setLever(0); return { sign: document.getElementById('cas-price').textContent, cost: __ws.CASINO_COST, oldImgs: !!document.getElementById('cas-rod') || !!document.getElementById('cas-hub') || !!document.getElementById('cas-knob'), rest, mid, full, cvIsCanvas: cv.tagName === 'CANVAS' }; });
    wrap('price sign reads the real CASINO_COST', ui.sign === '$H ' + ui.cost.toLocaleString('en-US') && ui.cost === 2500, ui.sign);
    wrap('lever is one front-view canvas (old 3-piece images gone) and draws at rest / mid / full pull', ui.cvIsCanvas && !ui.oldImgs && ui.rest > 500 && ui.mid > 500 && ui.full > 500 && ui.rest !== ui.mid, JSON.stringify(ui));
    const many = await p.evaluate(() => { const out = []; for (let i = 0; i < 400; i++) out.push(__ws.casinoRollDrone(false)); const ep = []; for (let i = 0; i < 60; i++) ep.push(__ws.casinoRollDrone(true)); return { myth: out.filter(d => d.rarity === 'mythic' || d.rarity === 'legendary').length, lowIv: out.concat(ep).filter(d => d.ivs.some(v => v < 10 || v > 15)).length, epicOk: ep.every(d => d.rarity === 'epic'), rar: out.reduce((a, d) => (a[d.rarity] = (a[d.rarity] || 0) + 1, a), {}), mons: new Set(out.map(d => d.mon)).size, gen2: out.filter(d => d.mon >= 104).length }; });
    wrap('400 drone rolls: no Mythic, all IVs 10-15, many species, Rare/Epic boosted', many.myth === 0 && many.lowIv === 0 && many.mons > 20 && (many.rar.rare || 0) + (many.rar.epic || 0) > 40, JSON.stringify(many));
    wrap('pity rolls are always Epic; Gen 2 stays locked before Jan 2', many.epicOk && many.gen2 === 0);
    // casino shiny: flat 1 in 100 per casino drone (stubbed uniform rng, 20,000 rolls)
    const sh = await p.evaluate(() => { let seed = 12345; const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; let n = 0, e = 0; for (let i = 0; i < 20000; i++) if (__ws.casinoRollDrone(false, rng).shiny) n++; for (let i = 0; i < 20000; i++) if (__ws.casinoRollDrone(true, rng).shiny) e++;
      return { n, e, rate: n / 20000, pityRate: e / 20000 }; });
    wrap('casino drone shiny rate about 1 in 100 over 20,000 stubbed rolls (normal and pity Epic rolls)', Math.abs(sh.rate - 0.01) < 0.003 && Math.abs(sh.pityRate - 0.01) < 0.003, JSON.stringify(sh));

    // ---- 5. GiftCard win
    s0 = await snap(p);
    await p.evaluate(() => __ws.casinoForce('card'));
    await p.evaluate(() => __ws.casinoUi.pull()); await w(300); await settle(p); await w(1200);
    s1 = await snap(p);
    wrap('GiftCard win gives one GoodBang GiftCard item, no drone, cost deducted', s1.items.giftcard === (s0.items.giftcard || 0) + 1 && s1.n === s0.n && s1.bux === s0.bux - 2500, JSON.stringify({ gc: s1.items.giftcard, bux: s1.bux - s0.bux }));
    await shot(p, '05_casino_payout_card.png');

    // ---- 6. pity counter (saved)
    const pity = await p.evaluate(() => {
      const S = __ws.save, R = Math.random; S.casino.sinceEpic = 37;
      let q = 0; const seq = [0.99, 0.3, 0.6, 0.9, 0.4]; Math.random = () => seq[q++ % seq.length];   // every natural roll lands on the $H branch (above the triple bands, which end at ~0.206)
      const a = __ws.casinoSpin(); const n38 = S.casino.sinceEpic;
      const b = __ws.casinoSpin(); const n39 = S.casino.sinceEpic;
      const c = __ws.casinoSpin(); const n40 = S.casino.sinceEpic;
      Math.random = R;
      return { a: a.kind, b: b.kind, c: c.kind, cr: c.drone && c.drone.rarity, n38, n39, n40, saved: JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => /save/i.test(k) && /casino/.test(localStorage.getItem(k) || '')) || 'null') || {}).casino };
    });
    wrap('pity: spins without an Epic count up and the 40th is an Epic drone, then the count resets', pity.a === 'h' && pity.b === 'h' && pity.n38 === 38 && pity.n39 === 39 && pity.c === 'drone' && pity.cr === 'epic' && pity.n40 === 0, JSON.stringify(pity));
    wrap('pity counter is in the saved game', !!pity.saved && Number.isFinite(pity.saved.sinceEpic), JSON.stringify(pity.saved));

    // ---- 7. odds sanity (2,000 natural spins) + only allowed prizes
    const odds = await p.evaluate(() => {
      const S = __ws.save, keepDrones = S.drones.slice(), items0 = JSON.stringify(Object.assign({}, S.items, { giftcard: 0 }));
      S.droneBag.cap = 99999; const c = { h: 0, drone: 0, card: 0 }; let maxH = 0, minH = 1e9; const gained = {};
      for (let i = 0; i < 2000; i++) { S.bux = 100000; S.casino.sinceEpic = 0; const before = Object.assign({}, S.items); const r = __ws.casinoSpin(); c[r.kind]++; if (r.kind === 'h') { maxH = Math.max(maxH, r.h); minH = Math.min(minH, r.h); } if (r.kind !== 'cherry3') for (const k of Object.keys(S.items)) if ((S.items[k] || 0) !== (before[k] || 0)) gained[k] = (gained[k] || 0) + 1; }
      const items1 = JSON.stringify(Object.assign({}, gained, { giftcard: 0 }));   // pt845u: 3-cherry wins may add items; any other spin may only add a GiftCard
      S.drones = keepDrones; S.bux = 60000;
      return { c, maxH, minH, itemsSame: Object.keys(gained).every(k => k === 'giftcard') };
    });
    wrap('odds: about 1 in 8 drone hits, GiftCard rare (~1 in 60), the rest $H', odds.c.drone > 180 && odds.c.drone < 330 && odds.c.card > 12 && odds.c.card < 60, JSON.stringify(odds.c));
    wrap('$H payback always under the cost; prizes are only drone / GiftCard / $H / XP', odds.maxH < 2500 && odds.minH >= 150 && odds.itemsSame, JSON.stringify(odds));

    // ---- 8. blocked under $H 2,500 (greyed lever) and with a full bag
    await p.evaluate(() => { __ws.save.bux = 2400; }); await w(400);
    const poorUi = await p.evaluate(() => ({ poor: __ws.casinoUi.poor, filter: getComputedStyle(document.getElementById('cas-lever')).filter, blocked: __ws.casinoSpin().blocked, bux: __ws.save.bux }));
    s0 = await snap(p);
    await crank(p); await w(600);
    s1 = await snap(p);
    const spinPoor = await p.evaluate(() => __ws.casinoUi.spinning);
    wrap('under $H 2,500: lever greyed out and spins blocked', poorUi.poor && /grayscale/.test(poorUi.filter) && !!poorUi.blocked && poorUi.bux === 2400 && !spinPoor && s1.bux === 2400 && s1.casino.spins === s0.casino.spins, JSON.stringify(poorUi));
    await shot(p, '06_casino_poor.png');
    await p.evaluate(() => { const S = __ws.save; S.bux = 10000; S.droneBag.cap = S.drones.length; }); await w(300);
    const full = await p.evaluate(() => { const r = __ws.casinoSpin(); return { blocked: r.blocked, bux: __ws.save.bux }; });
    wrap('full Drone Bag: spin blocked like a catch, nothing deducted', /full/.test(full.blocked || '') && full.bux === 10000, JSON.stringify(full));
    await p.evaluate(() => { __ws.save.droneBag.cap = 9999; });

    // ---- 9. sounds through WhoopSfx, Back/close
    const sf = await p.evaluate(() => (__ws.sfx.state().history || []).map(h => h.name).filter(n => /^casino/.test(n)));
    wrap('casino sounds play through the game sound system', sf.includes('casinoRatchet') && sf.includes('casinoThunk'), [...new Set(sf)].join(','));
    // closing the screen without tapping the capsule still tells the player what they won
    await p.evaluate(() => { __ws.save.bux = 60000; __ws.casinoForce('drone'); __ws.casinoUi.pull(); }); await w(300); await settle(p); await w(1200);
    const cl0 = await p.evaluate(() => { const d = __ws.save.drones[__ws.save.drones.length - 1]; return { name: d.name, toast: ((document.getElementById('toasts') || {}).innerText || '').indexOf(d.name + ' added to Drone Bag') >= 0 }; });
    await p.evaluate(() => { window.onNativeBack(); }); await w(400);
    const cl1 = await p.evaluate(nm => ((document.getElementById('toasts') || {}).innerText || '').indexOf(nm + ' added to Drone Bag') >= 0, cl0.name);
    wrap('closing the casino without tapping the capsule shows the "added to Drone Bag" toast', !cl0.toast && cl1, JSON.stringify({ cl0, cl1 }));
    const back = await p.evaluate(() => { window.onNativeBack(); return !document.querySelector('.casino-screen') && !__ws.casinoUi; });
    wrap('Back closes the casino', back);
    // ---- 10. night mode: the casino is art, so #layer is not inverted while it is open; other screens keep night mode; closing restores it
    const nm = await p.evaluate(() => {
      __ws.setNightMode(true);
      const f = () => getComputedStyle(document.getElementById('layer')).filter;
      __ws.openCasino({ id: 'casino-night' });
      const open = { cls: document.getElementById('layer').classList.contains('casino-open'), layer: f(), img: getComputedStyle(document.querySelector('#cas-stage img')).filter, canvas: getComputedStyle(document.getElementById('cas-reels')).filter };
      window.onNativeBack();
      const closed = { cls: document.getElementById('layer').classList.contains('casino-open'), layer: f() };
      __ws.setNightMode(false);
      return { open, closed };
    });
    wrap('night mode: casino screen is not inverted (art stays as in light mode)', nm.open.cls && nm.open.layer === 'none' && nm.open.img === 'none' && nm.open.canvas === 'none', JSON.stringify(nm.open));
    wrap('night mode: after closing the casino, the rest of the game is inverted again as before', !nm.closed.cls && /invert/.test(nm.closed.layer), JSON.stringify(nm.closed));
    console.log('page errors', JSON.stringify(L.errs));
    wrap('no page errors', L.errs.length === 0);
  } finally { await L.close(); }
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
