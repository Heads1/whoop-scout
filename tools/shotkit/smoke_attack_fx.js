// Battle attack FX smoke: the 10 approved shared attack animation templates (js/attack_fx.js) wired into the #f2 battle.
// Checks: canvas overlay exists, every damaging move (387 species moves + legacy Throttle Punch / Power Loop + MAX moves)
// resolves to one of the 10 categories, all 10 render both Player->Enemy and Enemy->Player without page errors and clear
// afterwards, non-damaging moves and timing-meter MISS fire no projectile, canvas clears on swap / battle exit.
// Run: NODE_PATH=/workspace/bag50/node_modules node tools/shotkit/smoke_attack_fx.js
const { launch, w, check } = require('./xmas_smoke_lib');
const CATS = ['flames', 'lightning', 'lipo', 'rock', 'wind', 'static', 'beam', 'parts', 'cosmic', 'contact'];
const SAMPLE = { flames: 'MOSFET Flare', lightning: 'Bolt Shock', lipo: '6S Discharge', rock: 'Rock Chuck', wind: 'Prop Wash', static: 'Snow Fuzz', beam: 'Horizon Lock Beam', parts: 'SD Card Toss', cosmic: 'Hundred Billion Stars', contact: 'Throttle Punch' };

const ink = p => p.evaluate(() => { const c = document.getElementById('f2-fx-canvas'); if (!c || !c.width) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 8) n++; return n; });
const installSpy = p => p.evaluate(() => {
  if (window.__fxSpy) return;
  window.__fxSpy = { plays: [], starts: 0 };
  const FX = WS_ATTACK_FX, play = FX.play;
  FX.play = function (o) { __fxSpy.plays.push({ who: o.who, kind: o.kind }); return play.call(FX, o); };
  const st = CanvasRenderingContext2D.prototype.setTransform;
  CanvasRenderingContext2D.prototype.setTransform = function () { if (this.canvas && this.canvas.id === 'f2-fx-canvas') __fxSpy.starts++; return st.apply(this, arguments); };
});
const spy = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__fxSpy)));
const resetSpy = p => p.evaluate(() => { __fxSpy.plays = []; __fxSpy.starts = 0; });

async function openFight(p) {
  await p.evaluate(async () => {
    const W = __ws; W.closeAll();
    const nap = ms => new Promise(r => setTimeout(r, ms));
    W.save.droneBag.owned = true;
    const sp = { key: 'fx-' + Date.now(), lat: 40.7812, lon: -73.9665, mon: 8, species: 'Carbon Viper', rarity: 'rare', sex: 'm', ivs: [12, 12, 12], lvlOff: 0, evolved: false, shiny: false, seed: 7 };
    W.spawns.push(sp); W.startWildFight(sp);
    for (let i = 0; i < 60 && !(W.fight && W.fight.el); i++) await nap(100);
    await nap(2600);
    document.querySelectorAll('#encounter-intro, #shiny-intro').forEach(e => e.remove());
    const f = W.fight; f.enemy.hp = f.enemy.maxHp = 99999; f.drone.hp = 1e6;
    f.forceEnemyMove = { name: 'Balance Charge', short: 'Balance', pow: 0, acc: 1, fx: { acc: 1, heal: 0.01 } };
  });
  await w(300);
  await installSpy(p);
}

(async () => {
  const L = await launch();
  const p = await L.open('');
  await openFight(p);

  const base = await p.evaluate(() => { const c = document.querySelectorAll('#f2-field #f2-fx-canvas'); return { n: c.length, pe: c[0] && getComputedStyle(c[0]).pointerEvents, kinds: window.WS_ATTACK_FX && WS_ATTACK_FX.KINDS }; });
  check('battle field has one transparent #f2-fx-canvas overlay (pointer-events none)', base.n === 1 && base.pe === 'none', JSON.stringify(base));
  check('WS_ATTACK_FX exposes all 10 categories', !!base.kinds && CATS.every(c => base.kinds.includes(c)) && base.kinds.length === 10, JSON.stringify(base.kinds));

  const map = await p.evaluate((CATS) => {
    const FX = WS_ATTACK_FX, out = { total: 0, bad: [], dist: {}, zero: 0, zeroBad: [], maxBad: [], legacy: {} };
    CATS.forEach(c => out.dist[c] = 0);
    for (const sp of WS_MONSTERS) for (const m of sp.moves) {
      if (m.pow > 0) { out.total++; const k = FX.kindForMove(m, sp.type); if (!CATS.includes(k)) out.bad.push(sp.name + ':' + m.name + '->' + k); else out.dist[k]++;
        if (m.lockedUntilEvo) { const km = FX.kindForMove(Object.assign({}, m, { name: m.name + ' MAX' }), sp.type); if (km !== k) out.maxBad.push(m.name); } }
      else { out.zero++; if (FX.kindForMove(m, sp.type) !== null) out.zeroBad.push(m.name); }
    }
    out.legacy.punch = FX.kindForMove({ name: 'Throttle Punch', pow: 50 }, null);
    out.legacy.loop = FX.kindForMove({ name: 'Power Loop', pow: 90 }, null);
    const u = t => FX.kindForMove({ name: 'Zzz Unknown', pow: 10 }, t);
    out.fallback = { LiPo: u('LiPo'), Brushless: u('Brushless'), Carbon: u('Carbon'), Analog: u('Analog'), Digital: u('Digital') };
    return out;
  }, CATS);
  check('all 387 damaging species moves resolve to one of the 10 categories', map.total === 387 && map.bad.length === 0, JSON.stringify({ total: map.total, bad: map.bad }));
  check('every category is used by at least one move', CATS.every(c => map.dist[c] > 0), JSON.stringify(map.dist));
  check('MAX evolved 4th moves use the same category as the base move', map.maxBad.length === 0, JSON.stringify(map.maxBad));
  check('legacy Throttle Punch / Power Loop map to contact', map.legacy.punch === 'contact' && map.legacy.loop === 'contact', JSON.stringify(map.legacy));
  check('type fallbacks: LiPo lightning, Brushless wind, Carbon contact, Analog static, Digital beam', JSON.stringify(map.fallback) === JSON.stringify({ LiPo: 'lightning', Brushless: 'wind', Carbon: 'contact', Analog: 'static', Digital: 'beam' }), JSON.stringify(map.fallback));
  check('non-damaging moves get no category', map.zeroBad.length === 0, 'zero=' + map.zero + ' bad=' + JSON.stringify(map.zeroBad));
  console.log('DIST ' + JSON.stringify(map.dist));

  // ---- Player -> Enemy, all 10 categories (enemy answers with a non-damaging move)
  for (const cat of CATS) {
    await resetSpy(p);
    const ehp0 = await p.evaluate((name) => { const W = __ws, f = W.fight; f.busy = false; f.move = { name, short: name, pow: 60, acc: 1, fx: { acc: 1 } }; window.__nums = []; if (!window.__numObs) { window.__numObs = new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('f2-num')) __nums.push(n.textContent); }))); __numObs.observe(document.getElementById('f2-fx'), { childList: true }); } W.doAttack({ mult: 1 }); }, SAMPLE[cat]);
    let peak = 0;
    for (let i = 0; i < 12; i++) { await w(70); peak = Math.max(peak, await ink(p)); }
    await w(1600);
    const s = await spy(p), after = await ink(p), ehp1 = await p.evaluate(() => window.__nums.slice());
    check(cat + ' Player->Enemy: plays its category, draws on the canvas, damage lands, canvas clears', s.plays.length === 1 && s.plays[0].who === 'mine' && s.plays[0].kind === cat && peak > 50 && after === 0 && ehp1.some(t => /−\d/.test(t)), JSON.stringify({ plays: s.plays, peak, after, nums: ehp1 }));
    await w(1200);
  }

  // ---- Enemy -> Player, all 10 categories (player uses a non-damaging move so the foe acts)
  for (const cat of CATS) {
    await p.evaluate(() => { const f = __ws.fight; f.busy = false; f.drone.hp = 1e6; });
    await w(200);
    await resetSpy(p);
    await p.evaluate((name) => {
      const W = __ws, f = W.fight;
      f.forceEnemyMove = { name, short: name, pow: 60, acc: 1, fx: { acc: 1 } };
      f.move = { name: 'Balance Charge', short: 'Balance', pow: 0, acc: 1, fx: { acc: 1, heal: 0.01 } };
      W.doAttack({ mult: 1 });
    }, SAMPLE[cat]);
    let peak = 0;
    for (let i = 0; i < 30; i++) { await w(70); peak = Math.max(peak, await ink(p)); }
    await w(1200);
    const s = await spy(p), after = await ink(p);
    check(cat + ' Enemy->Player: plays its category, draws on the canvas, canvas clears', s.plays.length === 1 && s.plays[0].who === 'enemy' && s.plays[0].kind === cat && peak > 50 && after === 0, JSON.stringify({ plays: s.plays, peak, after }));
    await p.evaluate(() => { __ws.fight.forceEnemyMove = { name: 'Balance Charge', short: 'Balance', pow: 0, acc: 1, fx: { acc: 1, heal: 0.01 } }; });
    await w(600);
  }

  // ---- non-damaging player move: no FX
  await p.evaluate(() => { __ws.fight.busy = false; });
  await resetSpy(p);
  await p.evaluate(() => { const W = __ws, f = W.fight; f.move = { name: 'Balance Charge', short: 'Balance', pow: 0, acc: 1, fx: { acc: 1, heal: 0.01 } }; W.doAttack({ mult: 1 }); });
  let peak0 = 0; for (let i = 0; i < 30; i++) { await w(60); peak0 = Math.max(peak0, await ink(p)); }
  let s = await spy(p);
  check('non-damaging moves fire no attack animation', s.plays.length === 0 && peak0 === 0, JSON.stringify({ plays: s.plays, peak0 }));
  await w(1500);

  // ---- timing MISS: no FX, existing MISS behavior
  await p.evaluate(() => { __ws.fight.busy = false; });
  await resetSpy(p);
  await p.evaluate(() => { const W = __ws, f = W.fight; f.move = { name: 'Bolt Shock', short: 'Bolt Shock', pow: 60, acc: 1, fx: { acc: 1 } }; W.doAttack({ mult: 0 }); });
  peak0 = 0; for (let i = 0; i < 8; i++) { await w(60); peak0 = Math.max(peak0, await ink(p)); }
  s = await spy(p);
  const missTxt = await p.evaluate(() => [...document.querySelectorAll('.f2-num')].map(e => e.textContent).join('|'));
  check('timing-meter MISS fires no attack animation', s.plays.length === 0 && peak0 === 0, JSON.stringify({ plays: s.plays, peak0, missTxt }));
  await w(2500);

  // ---- swap clears the canvas
  await openFight(p);
  await p.evaluate(() => {
    const W = __ws;
    const d = W.makeMonDrone(4, { id: 'd-fx-swap', origin: 'Test', sex: 'm', ivs: [10, 10, 10] });
    if (!W.save.drones.find(x => x.id === d.id)) W.save.drones.push(d);
    d.hp = 1e6;
    W.save.battleTeam = [W.fight.drone.id, 'd-fx-swap'];
    W.fight.busy = false; W.fight.move = { name: 'Rock Chuck', short: 'Rock', pow: 60, acc: 1, fx: { acc: 1 } }; W.doAttack({ mult: 1 });
  });
  await w(250);
  const midInk = await ink(p);
  const swapRes = await p.evaluate(() => { const W = __ws; W.fight.drone.hp = 0; const ok = W.swapDroneIntoFight(W.save.drones.find(x => x.id === 'd-fx-swap'), false); return { ok, active: WS_ATTACK_FX.isActive() }; });
  await w(80);
  const swapInk = await ink(p);
  check('drone swap mid-animation stops the FX and clears the canvas', midInk > 50 && swapRes.ok && !swapRes.active && swapInk === 0, JSON.stringify({ midInk, swapRes, swapInk }));
  await w(2500);

  // ---- battle exit clears / stops
  await p.evaluate(() => { const W = __ws; W.fight.busy = false; W.fight.move = { name: 'Bolt Shock', short: 'Bolt', pow: 60, acc: 1, fx: { acc: 1 } }; W.doAttack({ mult: 1 }); });
  await w(120);
  const exitMid = await p.evaluate(() => WS_ATTACK_FX.isActive());
  await p.evaluate(() => __ws.closeAll());
  await w(300);
  const exitAfter = await p.evaluate(() => ({ active: WS_ATTACK_FX.isActive(), canvas: document.querySelectorAll('#f2-fx-canvas').length }));
  check('leaving the battle stops the FX and removes the canvas', exitMid && !exitAfter.active && exitAfter.canvas === 0, JSON.stringify({ exitMid, exitAfter }));

  check('no page errors', L.errs.length === 0, L.errs.join(' | '));
  await L.close();
})().catch(e => { console.error(e); process.exit(1); });
