// Tag-Team Swaps smoke (pt706u): the SWAP control on the normal fight screen (wild, Community Field duel, gym boss) swaps a
// healthy Battle Team drone in mid-fight for that turn (the foe attacks the incoming drone), crash auto-switch still works,
// and it cannot be abused (stalling, swapping during animations, stale/stacked pickers, crashed or off-team picks).
// Run: NODE_PATH=/workspace/bag50/node_modules node tools/shotkit/smoke_tag_team_swaps.js [--shots]
const path = require('path'), fs = require('fs');
const { launch, w, check } = require('./xmas_smoke_lib');
const SHOTS = process.argv.includes('--shots');
const OUT = path.resolve(__dirname, '../../notes/tag-team-swaps');
const SP = key => ({ key, lat: 40.7812, lon: -73.9665, mon: 11, species: 'Spark', rarity: 'common', sex: 'm', ivs: [10, 10, 10], lvlOff: 0, evolved: false, shiny: false, seed: 1 });
let fk = 0;
const setup = (p, type) => p.evaluate(async (typ, key) => {
  const W = __ws; W.closeAll();
  const mk = (num, id) => { const d = W.makeMonDrone(num, { id, origin: 'Test', sex: 'm', ivs: [10, 10, 10] }); return d; };
  W.save.drones = W.save.drones.filter(d => d.id === 'd-starter-001' || !/^d-tt-/.test(d.id));
  const ds = [mk(4, 'd-tt-a'), mk(7, 'd-tt-b'), mk(10, 'd-tt-c'), mk(13, 'd-tt-off')];
  ds.forEach(d => { if (!W.save.drones.find(x => x.id === d.id)) W.save.drones.push(d); });
  W.save.battleTeam = ['d-starter-001', 'd-tt-a', 'd-tt-b', 'd-tt-c'].slice(0, 3);   // starter + a + b ; c is crashed below, off = not on team
  W.save.battleTeam = ['d-starter-001', 'd-tt-a', 'd-tt-b'];
  W.save.drones.forEach(d => { if (/^d-tt-|d-starter-001/.test(d.id)) d.hp = 1e6; });
  W.save.droneBag.owned = true; W.save.level = Math.max(W.save.level, 10);
  W.save.items.props = Math.max(3, W.save.items.props || 0);   // gym boss fights cost 3 Spare Props
  const nap = ms => new Promise(r => setTimeout(r, ms));
  const waitFight = async () => { for (let i = 0; i < 60; i++) { if (W.fight && W.fight.el) return; await nap(100); } };
  if (typ === 'wild') { const sp = { key, lat: 40.7812, lon: -73.9665, mon: 11, species: 'Spark', rarity: 'common', sex: 'm', ivs: [10, 10, 10], lvlOff: 0, evolved: false, shiny: false, seed: 1 }; W.spawns.push(sp); W.startWildFight(sp); }
  else if (typ === 'park') { const s = W.spots.find(x => x.kind === 'battle'); W.save.parkCooldowns[s.id] = 0; W.openBattleGround(s); await nap(100); document.getElementById('bg-duel').click(); }
  else { const s = W.spots.find(x => x.kind === 'gym'); W.save.gymCooldowns[s.id] = 0; W.openGym(s); await nap(100); document.getElementById('bg-boss').click(); }
  await waitFight(); await nap(2600);
  document.querySelectorAll('#encounter-intro, #shiny-intro').forEach(e => e.remove());
  await nap(300);
  const f = W.fight; f.enemy.hp = f.enemy.maxHp = 99999; f.forceEnemyMove = { name: 'Slam', short: 'Slam', pow: 90, acc: 1, fx: { acc: 1 } };
  f.drone = W.save.drones.find(d => d.id === 'd-starter-001'); W.save.activeDroneId = f.drone.id;
  return { type: f.type, drone: f.drone.id };
}, type, 'tt-' + (++fk));
const snap = p => p.evaluate(() => { const f = __ws.fight; const hp = id => __ws.droneStats(__ws.save.drones.find(d => d.id === id)).hp;
  return { turn: f.turn, busy: f.busy, over: f.over, cur: f.drone.id, ehp: f.enemy.hp, hpA: hp('d-starter-001'), hpB: hp('d-tt-a'), hpC: hp('d-tt-b'), pickers: document.querySelectorAll('.layer-item .drone-tile[data-swap]').length, layers: document.querySelectorAll('#layer > .layer-item').length }; });
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(OUT, name) }); };

(async () => {
  const L = await launch();
  const p = await L.open('');
  for (const type of ['wild', 'park', 'boss']) {
    const info = await setup(p, type);
    check(`${type}: fight screen opened as the right type`, (type === 'boss' ? info.type === 'boss' : info.type === (type === 'wild' ? 'wild' : 'park')), JSON.stringify(info));
    const hasBtn = await p.evaluate(() => { const b = document.querySelector('#f2 [data-cmd="swap"]'); return !!b && !b.disabled && b.textContent.trim() === 'SWAP'; });
    check(`${type}: SWAP control is on the fight screen`, hasBtn);
    if (type === 'wild') await shot(p, '1-swap-button.png');
    const s0 = await snap(p);
    await p.click('#f2 [data-cmd="swap"]'); await w(350);
    const picker = await p.evaluate(() => [...document.querySelectorAll('.drone-tile[data-swap]')].map(e => e.dataset.swap).sort());
    const tiles = await p.evaluate(() => [...document.querySelectorAll('#db-grid .drone-tile')].map(e => e.dataset.tile).sort());
    check(`${type}: picker offers only the healthy Battle Team drones other than the flying one`, JSON.stringify(picker) === JSON.stringify(['d-tt-a', 'd-tt-b']) && JSON.stringify(tiles) === JSON.stringify(['d-starter-001', 'd-tt-a', 'd-tt-b']), JSON.stringify({ picker, tiles }));
    if (type === 'wild') await shot(p, '2-swap-picker.png');
    // double-tap protection: a second SWAP press while the picker is open does nothing
    await p.evaluate(() => __ws.onCmd('swap')); await w(100);
    const stacked = await p.evaluate(() => document.querySelectorAll('#db-grid').length);
    check(`${type}: a second SWAP press does not stack a second picker`, stacked === 1, 'grids=' + stacked);
    await p.click('[data-swap="d-tt-a"]'); await w(250);
    const s1 = await snap(p);
    if (type === 'wild') await shot(p, '3-right-after-swap.png');
    await w(1800);
    const s2 = await snap(p);
    check(`${type}: swap spends the turn (foe attacked the incoming drone, outgoing drone untouched, no player attack)`, s2.cur === 'd-tt-a' && s2.turn === s0.turn + 1 && s2.ehp === s0.ehp && s2.hpB < s0.hpB && s2.hpA === s0.hpA && !s2.busy, JSON.stringify({ s0, s1, s2 }));
    // active button state + moves refreshed
    const ui = await p.evaluate(() => ({ name: document.getElementById('f2-myname').textContent, want: __ws.save.drones.find(d => d.id === 'd-tt-a').name, moves: document.querySelectorAll('#f2-menu [data-move]').length }));
    check(`${type}: fight UI shows the incoming drone and its moves`, ui.name.includes(ui.want) && ui.moves >= 2, JSON.stringify(ui));
    await p.evaluate(() => __ws.closeAll());
    await w(200);
  }

  // ---- exploit guards on a wild fight
  await setup(p, 'wild');
  let r = await p.evaluate(() => {
    const W = __ws, f = W.fight, d = id => W.save.drones.find(x => x.id === id), out = {};
    f.busy = true;   // an animation / enemy turn is running
    out.duringAnim = W.swapDroneIntoFight(d('d-tt-a'), true);
    W.onCmd('swap'); out.pickerDuringAnim = document.querySelectorAll('#db-grid').length;
    f.busy = false;
    out.sameDrone = W.swapDroneIntoFight(d('d-starter-001'), true);
    out.offTeam = W.swapDroneIntoFight(d('d-tt-off'), true);
    d('d-tt-b').hp = 0; out.crashedPick = W.swapDroneIntoFight(d('d-tt-b'), true); d('d-tt-b').hp = 1e6;
    out.freeSwapHealthyCur = W.swapDroneIntoFight(d('d-tt-a'), false);   // the free post-crash swap only when the flying drone crashed
    out.cur = f.drone.id; out.turn = f.turn;
    return out;
  });
  check('guards: no swap during an animation/enemy turn, same drone, off-team drone, crashed drone, or a free swap with a healthy drone', r.duringAnim === false && r.pickerDuringAnim === 0 && r.sameDrone === false && r.offTeam === false && r.crashedPick === false && r.freeSwapHealthyCur === false && r.cur === 'd-starter-001', JSON.stringify(r));
  // stale picker: open the picker, then the fight goes busy; tapping a tile does nothing and the picker closes
  r = await p.evaluate(async () => {
    const W = __ws, f = W.fight; W.onCmd('swap'); await new Promise(r => setTimeout(r, 300));
    f.busy = true; document.querySelector('[data-swap="d-tt-a"]').click(); await new Promise(r => setTimeout(r, 200));
    const o = { cur: f.drone.id, grids: document.querySelectorAll('#db-grid').length }; f.busy = false; return o;
  });
  check('guards: a stale swap picker tapped mid-animation does nothing and closes', r.cur === 'd-starter-001' && r.grids === 0, JSON.stringify(r));
  // stalling: swapping back and forth never skips the foe's attack and never heals
  r = await p.evaluate(async () => {
    const W = __ws, f = W.fight, nap = ms => new Promise(r => setTimeout(r, ms)), hits = [];
    const hpTot = () => W.save.drones.filter(d => ['d-starter-001', 'd-tt-a', 'd-tt-b'].includes(d.id)).reduce((s, d) => s + W.droneStats(d).hp, 0);
    const h0 = hpTot(), t0 = f.turn; let n = 0;
    for (let i = 0; i < 6; i++) {
      const target = f.drone.id === 'd-starter-001' ? 'd-tt-a' : 'd-starter-001';
      W.onCmd('swap'); await nap(250);
      const t = document.querySelector(`[data-swap="${target}"]`); if (!t) break; t.click(); n++;
      for (let k = 0; k < 60 && (f.busy || f.mode === 'idle'); k++) await nap(100);
    }
    return { n, turns: f.turn - t0, lost: h0 - hpTot(), ehp: f.enemy.hp, max: f.enemy.maxHp };
  });
  check('anti-stall: 6 back-and-forth swaps = 6 turns, the foe hit every time, nobody healed, foe not damaged', r.n === 6 && r.turns === 6 && r.lost > 0 && r.ehp === r.max, JSON.stringify(r));

  // ---- crash auto-switch still works (KO -> pick another)
  r = await p.evaluate(async () => {
    const W = __ws, f = W.fight, nap = ms => new Promise(r => setTimeout(r, ms));
    for (let k = 0; k < 60 && f.busy; k++) await nap(100);
    f.drone.hp = 1; f.enemy.hp = 99999;
    f.busy = false; W.afterPlayerAction(); await nap(2800);
    const ko = !document.getElementById('f2-ko').classList.contains('hidden') && !!document.getElementById('ko-pick');
    document.getElementById('ko-pick').click(); await nap(300);
    const tile = document.querySelector('[data-swap]'); const id = tile && tile.dataset.swap; const t0 = f.turn;
    // a crashed drone's free swap must still be allowed
    tile.click(); await nap(300);
    return { ko, picked: id, cur: f.drone.id, busy: f.busy, over: f.over, free: f.turn === t0, koHidden: document.getElementById('f2-ko').classList.contains('hidden') };
  });
  check('crash auto-switch (Pick another whoop) still works and stays free', r.ko && r.cur === r.picked && !r.busy && !r.over && r.free && r.koHidden, JSON.stringify(r));

  // ---- raid untouched
  // (the raid is a replayed shared fight with its own auto-switch, so mid-fight swaps are deliberately not part of it)
  // NWC-EVENT (KEEP: checks the raid keeps its own team system)
  const nwcSrc = fs.readFileSync(path.resolve(__dirname, '../../game-web/js/nwc.js'), 'utf8');
  check('NWC raid keeps its own team system (no mid-fight swap hooks in nwc.js)', !/battleSwap|swapDroneIntoFight/.test(nwcSrc));

  // ---- layout on small screens: SWAP / FLEE / ITEMS / FIGHT inside the panel, no overlap with each other or the Streak Heat meter
  await p.evaluate(() => __ws.closeAll());
  await setup(p, 'wild');
  for (const [W_, H_] of [[412, 915], [360, 640], [320, 568]]) {
    await p.setViewport({ width: W_, height: H_ }); await w(400);
    const lay = await p.evaluate(() => {
      const R = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; };
      const names = { fight: '[data-cmd="fight"]', items: '[data-cmd="items"]', swap: '[data-cmd="swap"]', flee: '[data-cmd="flee"]', heat: '#f2-heat', panel: '.f2-panel', stats: '#f2-stats' };
      const r = {}; for (const k in names) r[k] = R(names[k]);
      const ov = (a, b) => a && b && !(a.right <= b.left + 0.5 || a.left >= b.right - 0.5 || a.bottom <= b.top + 0.5 || a.top >= b.bottom - 0.5);
      const btn = ['fight', 'items', 'swap', 'flee'];
      const inPanel = btn.every(k => r[k].left >= r.panel.left - 1 && r[k].right <= r.panel.right + 1 && r[k].bottom <= r.panel.bottom + 1 && r[k].top >= r.panel.top - 1);
      let pairs = []; for (let i = 0; i < btn.length; i++) for (let j = i + 1; j < btn.length; j++) if (ov(r[btn[i]], r[btn[j]])) pairs.push(btn[i] + '/' + btn[j]);
      return { inPanel, pairs, heatOverlapsSwap: !!(r.heat && ov(r.heat, r.swap)), heatOverlapsAny: r.heat ? btn.concat(['panel']).filter(k => ov(r.heat, r[k])) : [], swapW: Math.round(r.swap.width), swapH: Math.round(r.swap.height), fitsView: r.panel.bottom <= innerHeight + 1 && r.swap.right <= innerWidth };
    });
    check(`layout ${W_}x${H_}: buttons inside the panel, no overlaps, SWAP clear of the Streak Heat meter`, lay.inPanel && lay.pairs.length === 0 && !lay.heatOverlapsSwap && lay.heatOverlapsAny.length === 0 && lay.fitsView, JSON.stringify(lay));
    if (SHOTS && W_ === 360) await p.screenshot({ path: path.join(OUT, '4-small-screen-360x640.png') });
  }
  check('no page errors', L.errs.length === 0, L.errs.slice(0, 3).join(' | '));
  await L.close();
})();
