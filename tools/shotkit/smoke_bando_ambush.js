// Bando Ambush smoke (pt706u): a Bando search can wake a hostile drone; win = keep the loot (+ maybe a bonus find),
// lose/flee/close = the loot is gone, the Bando cooldown applies either way, no free re-roll.
// Run: NODE_PATH=/workspace/bag50/node_modules node tools/shotkit/smoke_bando_ambush.js
const path = require('path');
const { launch, w, check } = require('./xmas_smoke_lib');
const OUT = path.resolve(__dirname, '../../notes/bando-ambush');
const shot = (p, n) => p.screenshot({ path: path.join(OUT, n + '.png') });

(async () => {
  const L = await launch();
  const p = await L.open('');
  await p.evaluate(() => { const s = __ws.spots.find(x => x.kind === 'bando'); window.__b = s; window.__mk = (id) => Object.assign({}, s, { id }); });

  // ---- 1. odds: seeded roll, ~18% ambush, ~25% bonus on top, Karen / Stick Time small
  const odds = await p.evaluate(() => {
    const now = Date.now(), N = 30000; let amb = 0, bon = 0; const by = {};
    for (let i = 0; i < N; i++) { const r = __ws.bandoAmbushRoll({ id: 'odds-' + i }, now); if (r.ambush) amb++; if (r.bonus) { bon++; by[r.bonus] = (by[r.bonus] || 0) + 1; } }
    const a = __ws.bandoAmbushRoll({ id: 'odds-7' }, now), b = __ws.bandoAmbushRoll({ id: 'odds-7' }, now);
    return { amb: amb / N, bon: bon / N, karen: (by.karen || 0) / bon, stick: (by.stick || 0) / bon, keys: Object.keys(by).sort().join(','), det: JSON.stringify(a) === JSON.stringify(b) };
  });
  check('1a. ambush chance is ~18% per search', Math.abs(odds.amb - 0.18) < 0.012, JSON.stringify(odds));
  check('1b. bonus find on ~25% of rolls (only used on a win); Karen ~3.8% and Stick Time ~5.8% of bonus finds', Math.abs(odds.bon - 0.25) < 0.012 && odds.karen < 0.07 && odds.karen > 0.015 && odds.stick < 0.1 && odds.stick > 0.03, JSON.stringify(odds));
  check('1c. bonus finds are only existing items (iron, vtx, props, beacon, stick, karen)', odds.keys === 'beacon,iron,karen,props,stick,vtx', odds.keys);
  check('1d. roll is deterministic per Bando + window (no re-roll by reopening)', odds.det);

  // pick synthetic Bandos: one with a bonus roll, one without, one with a 3-find loot + bonus (small-screen test)
  const picks = await p.evaluate(() => {
    __ws.setBandoAmbush('on');
    const now = Date.now(); const out = {};
    for (let i = 0; i < 4000 && !(out.bonus && out.plain && out.big); i++) {
      const id = 'amb-' + i, s = __mk(id), r = __ws.bandoAmbushRoll(s, now), L = __ws.bandoLoot(s, now);
      if (r.bonus && !out.bonus && !L.keys.includes('drone') && L.keys.length <= 2) out.bonus = id;
      if (!r.bonus && !out.plain && !L.keys.includes('drone')) out.plain = id;
      if (r.bonus && !out.big && L.keys.length === 3 && !L.keys.includes('drone')) out.big = id;
    }
    return out;
  });
  check('setup: found test Bandos', picks.bonus && picks.plain && picks.big, JSON.stringify(picks));

  const snap = () => p.evaluate(() => JSON.stringify(__ws.save.items));
  const startAmbush = async (id) => {
    await p.evaluate((id) => { __ws.closeAll(); __ws.openBando(__mk(id)); }, id);
    await w(500);
    await p.click('#bando-search');
  };

  // ---- 2. ambush -> fight -> WIN with a bonus find
  {
    const id = picks.bonus;
    const pre = await p.evaluate((id) => { const s = __mk(id), L = __ws.bandoLoot(s), R = __ws.bandoAmbushRoll(s); return { keys: L.keys, bonus: R.bonus, items: JSON.stringify(__ws.save.items), streak: __ws.save.journal.streak }; }, id);
    await startAmbush(id);
    await w(1300);
    const trig = await p.evaluate((id) => { const s = __mk(id); return { panel: !!document.getElementById('bando-ambush'), txt: (document.getElementById('bando-ambush') || {}).innerText, searched: __ws.bandoSearchedNow(s), cd: __ws.save.bandoNextAt[id] - Date.now(), items: JSON.stringify(__ws.save.items), lastFind: !!(__ws.save.bandoLastFind && __ws.save.bandoLastFind[id]), fight: !!__ws.fight }; }, id);
    await shot(p, '1-ambush-trigger');
    check('2a. search wakes a hostile drone: AMBUSH panel shows, search + cooldown (1-12h) already committed, loot NOT granted yet',
      trig.panel && /AMBUSH/.test(trig.txt) && trig.searched && trig.cd > 3500 * 1000 && trig.cd <= 12 * 3600 * 1000 + 1000 && trig.items === pre.items && !trig.lastFind && !trig.fight, JSON.stringify(trig));
    await w(1800);
    const f = await p.evaluate(() => { const f = __ws.fight; return f && { type: f.type, lvl: f.enemy.lvl, name: f.enemy.name, pilot: f.pilot, mine: f.drone.lvl, hasHeat: !!document.getElementById('f2-heat'), items: JSON.stringify(__ws.save.items) }; });
    await w(600);
    await p.evaluate(() => document.querySelectorAll('#encounter-intro, #shiny-intro').forEach(e => e.remove()));
    await shot(p, '2-ambush-fight');
    check('2b. then the normal battle screen opens against a hostile drone at your level (+0/+1); loot still not granted',
      f && f.type === 'bando' && f.lvl >= 22 && f.lvl <= 23 && f.items === pre.items, JSON.stringify(f));
    const again = await p.evaluate((id) => ({ search: __ws.startBandoSearch(__mk(id)), plain: __ws.searchBando(__mk(id)) }), id);
    check('2c. no free reroll: searching again during the fight is refused', again.search === null && again.plain === null);
    await p.evaluate(() => { __ws.fight.enemy.hp = 0; __ws.winFight(); });
    await w(900);
    const win = await p.evaluate((id, pre) => {
      const before = JSON.parse(pre.items), now = __ws.save.items, got = {};
      for (const k of Object.keys(now)) { const d = (now[k] || 0) - (before[k] || 0); if (d) got[k] = d; }
      const want = {}; for (const k of pre.keys) want[k] = (want[k] || 0) + 1; want[pre.bonus] = (want[pre.bonus] || 0) + 1;
      return { got, want, finds: document.querySelectorAll('.bando-find').length, bonusTiles: document.querySelectorAll('.bando-find.bonus').length, note: (document.querySelector('.bando-ambush-note') || {}).innerText, fight: !!__ws.fight, searched: __ws.bandoSearchedNow(__mk(id)), streak: __ws.save.journal.streak };
    }, id, pre);
    await shot(p, '3-ambush-win-bonus-find');
    check('2d. win: you get the loot PLUS the bonus find (' + pre.bonus + '), shown on the Bando screen; cooldown still applies',
      JSON.stringify(win.got) === JSON.stringify(win.want) && win.finds === pre.keys.length + 1 && win.bonusTiles === 1 && /beaten/.test(win.note) && !win.fight && win.searched, JSON.stringify(win));
    check('2e. the ambush win counts as a battle win in the streak', win.streak === (pre.streak || 0) + 1, win.streak + ' vs ' + pre.streak);
  }

  // ---- 2f. a jackpot bonus find (Karen / Stick Time) lands on the win screen too
  {
    const id = await p.evaluate(() => { const now = Date.now(); for (let i = 0; i < 20000; i++) { const s = __mk('jp-' + i), r = __ws.bandoAmbushRoll(s, now); if (r.bonus === 'stick' && __ws.bandoLoot(s, now).keys.length <= 2) return 'jp-' + i; } return null; });
    const pre = await p.evaluate((id) => JSON.parse(JSON.stringify(__ws.save.items)), id);
    await startAmbush(id);
    await w(3600);
    await p.evaluate(() => { __ws.fight.enemy.hp = 0; __ws.winFight(); });
    await w(900);
    const r = await p.evaluate((pre) => ({ stick: (__ws.save.items.stick || 0) - (pre.stick || 0), tile: !!document.querySelector('.bando-find.bonus') }), pre);
    await shot(p, '3b-ambush-win-stick-time-bonus');
    check('2f. a Stick Time bonus find is granted on a win and shown', r.stick === 1 && r.tile, JSON.stringify(r));
  }

  // ---- 3. ambush -> LOSE: nothing granted, cooldown stays, no re-roll
  {
    const id = picks.plain;
    const pre = await snap();
    await startAmbush(id);
    await w(3600);
    const inFight = await p.evaluate(() => !!(__ws.fight && __ws.fight.type === 'bando'));
    await p.evaluate(() => { __ws.loseFight(); });
    await w(900);
    await shot(p, '4-ambush-loss');
    const mid = await p.evaluate((id) => ({ items: JSON.stringify(__ws.save.items), lastFind: !!(__ws.save.bandoLastFind && __ws.save.bandoLastFind[id]), searched: __ws.bandoSearchedNow(__mk(id)), streak: __ws.save.journal.streak }), id);
    check('3a. loss: loot is not granted, no find record, cooldown stays, streak resets', inFight && mid.items === pre && !mid.lastFind && mid.searched && mid.streak === 0, JSON.stringify(mid));
    await p.evaluate(() => { const b = document.getElementById('cont-btn'); if (b) b.click(); });
    await w(500);
    await p.evaluate(() => { const b = document.getElementById('af-done'); if (b) b.click(); });
    await w(600);
    const end = await p.evaluate((id) => ({ note: (document.querySelector('.bando-ambush-note') || {}).innerText, finds: document.querySelectorAll('.bando-find').length, cd: !!document.getElementById('bando-cd'), reroll: __ws.startBandoSearch(__mk(id)) }), id);
    await shot(p, '5-ambush-loss-bando-screen');
    check('3b. back on the Bando screen: "loot is gone" line + countdown, no finds, and a re-search is refused', /loot is gone/.test(end.note) && end.finds === 0 && end.cd && end.reroll === null, JSON.stringify(end));
  }

  // ---- 4. ambush -> FLEE: same as a loss
  {
    const id = 'amb-flee-1';
    const pre = await snap();
    await startAmbush(id);
    await w(3600);
    const inFight = await p.evaluate(() => !!(__ws.fight && __ws.fight.type === 'bando'));
    await p.evaluate(() => { __ws.onCmd('flee'); });
    await w(700);
    const r = await p.evaluate((id) => ({ items: JSON.stringify(__ws.save.items), lastFind: !!(__ws.save.bandoLastFind && __ws.save.bandoLastFind[id]), searched: __ws.bandoSearchedNow(__mk(id)), fight: !!__ws.fight, reroll: __ws.startBandoSearch(__mk(id)), note: (document.querySelector('.bando-ambush-note') || {}).innerText }), id);
    check('4. flee: loot is gone, cooldown stays, fleeing then re-searching gives nothing', inFight && r.items === pre && !r.lastFind && r.searched && !r.fight && r.reroll === null && /loot is gone/.test(r.note), JSON.stringify(r));
  }

  // ---- 5. leaving the Bando screen during the ambush beat forfeits the loot (no fight, nothing granted)
  {
    const id = 'amb-close-1';
    const pre = await snap();
    await startAmbush(id);
    await w(1300);
    await p.evaluate(() => __ws.closeAll());
    await w(2400);
    const r = await p.evaluate((id) => ({ items: JSON.stringify(__ws.save.items), fight: !!__ws.fight, searched: __ws.bandoSearchedNow(__mk(id)), reroll: __ws.startBandoSearch(__mk(id)) }), id);
    check('5. closing the screen mid-ambush forfeits the loot and cannot be re-searched', r.items === pre && !r.fight && r.searched && r.reroll === null, JSON.stringify(r));
  }

  // ---- 6. no healthy whoop: the ambush still happens and costs the loot (no free searches with a crashed team)
  {
    const id = 'amb-down-1';
    const pre = await snap();
    const hp = await p.evaluate(() => { const o = __ws.save.drones.map(d => [d, d.hp]); __ws.save.drones.forEach(d => { d.hp = 0; }); window.__hp = o; return __ws.save.drones.length; });
    await startAmbush(id);
    await w(3200);
    const r = await p.evaluate((id) => ({ items: JSON.stringify(__ws.save.items), fight: !!__ws.fight, note: (document.querySelector('.bando-ambush-note') || {}).innerText, searched: __ws.bandoSearchedNow(__mk(id)) }), id);
    await p.evaluate(() => { window.__hp.forEach(([d, h]) => { d.hp = h; }); });
    check('6. all whoops crashed: ambush costs the loot, no fight starts', r.items === pre && !r.fight && /loot is gone/.test(r.note) && r.searched, JSON.stringify({ hp, r }));
  }

  // ---- 7. a normal (non-ambush) search is unchanged
  {
    await p.evaluate(() => __ws.setBandoAmbush('off'));
    const id = 'amb-normal-1';
    const pre = await p.evaluate((id) => ({ keys: __ws.bandoLoot(__mk(id)).keys, items: JSON.stringify(__ws.save.items) }), id);
    await startAmbush(id);
    await w(1900);
    const r = await p.evaluate((id) => ({ finds: document.querySelectorAll('.bando-find').length, ambush: !!document.getElementById('bando-ambush'), fight: !!__ws.fight, searched: __ws.bandoSearchedNow(__mk(id)), last: __ws.save.bandoLastFind[id].finds.length }), id);
    check('7. no ambush: search behaves as before (loot granted right away, no fight)', r.finds === pre.keys.length && r.last === pre.keys.length && !r.ambush && !r.fight && r.searched, JSON.stringify(r));
  }

  // ---- 8. small screen (320x568): ambush panel and a 4-find win fit
  {
    await p.setViewport({ width: 320, height: 568 });
    await p.evaluate(() => __ws.setBandoAmbush('on'));
    const id = picks.big;
    await startAmbush(id);
    await w(1300);
    const a = await p.evaluate(() => { const e = document.getElementById('bando-ambush').getBoundingClientRect(); return [e.left, e.right, e.top, e.bottom].map(Math.round); });
    await shot(p, '6-small-screen-ambush');
    await w(3400);
    await p.evaluate(() => { __ws.fight.enemy.hp = 0; __ws.winFight(); });
    await w(900);
    const b = await p.evaluate(() => { const els = [...document.querySelectorAll('.bando-find')].map(e => e.getBoundingClientRect()); return { n: els.length, minL: Math.round(Math.min(...els.map(r => r.left))), maxR: Math.round(Math.max(...els.map(r => r.right))), maxB: Math.round(Math.max(...els.map(r => r.bottom))), cd: document.getElementById('bando-searched').getBoundingClientRect().bottom | 0, vw: innerWidth, vh: innerHeight }; });
    await shot(p, '7-small-screen-win');
    check('8. 320x568: ambush panel and the 4-find win screen stay inside the screen', a[0] >= 0 && a[1] <= 320 && b.n === 4 && b.minL >= 0 && b.maxR <= 320 && b.cd <= 568, JSON.stringify({ a, b }));
    await p.setViewport({ width: 412, height: 915 });
  }

  check('no page errors', L.errs.length === 0, L.errs.slice(0, 3).join(' | '));
  await L.close();
})().catch(e => { console.log('FAIL  crashed — ' + e.stack); process.exit(1); });
