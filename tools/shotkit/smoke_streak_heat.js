// Streak Heat smoke (pt704u): fight-screen flame meter (streak/10, "Hot Props" at 10+), milestone payouts
// (3 in a row = 1 Prop Set, 5 in a row = 1 LiPo) paid once per streak, reset on loss/flee, no retro pay on old saves,
// and the existing 10-win shiny boost unchanged (1/4096 -> 1/2048).
// Run: NODE_PATH=/workspace/bag50/node_modules node tools/shotkit/smoke_streak_heat.js
const { launch, w, check } = require('./xmas_smoke_lib');
const SP = (key, mon = 11) => ({ key, lat: 40.7812, lon: -73.9665, mon, species: 'Spark', rarity: 'common', sex: 'm', ivs: [10, 10, 10], lvlOff: 0, evolved: false, shiny: false, seed: 1 });
let fk = 0;
async function fight(p) {
  await p.evaluate((sp) => { __ws.closeAll(); __ws.spawns.push(sp); __ws.startWildFight(sp); }, SP('sh-' + (++fk)));
  await w(2600);
  await p.evaluate(() => document.querySelectorAll('#encounter-intro, #shiny-intro').forEach(e => e.remove()));
  await w(300);
}
const meter = p => p.evaluate(() => {
  const m = document.querySelector('#f2-heat'); if (!m) return null;
  const b = m.getBoundingClientRect();
  const hits = [];
  for (const s of ['#f2-mine', '#f2-enemy', '.f2-panel', '#f2-hint', '.f2-rival-full', '#enemy-card', '.f2-quote']) {
    const e = document.querySelector(s); if (!e) continue;
    const r = e.getBoundingClientRect();
    if (!(b.right <= r.left || b.left >= r.right || b.bottom <= r.top || b.top >= r.bottom)) hits.push(s);
  }
  return { txt: m.querySelector('.f2-heat-txt').textContent, hot: m.classList.contains('hot'), on: m.querySelectorAll('.f2-heat-segs i.on').length,
    streak: m.dataset.streak, rect: [b.left, b.top, b.right, b.bottom].map(Math.round), overlapBoxes: hits, anim: getComputedStyle(m).animationName,
    flameFill: getComputedStyle(m.querySelector('.f2-heat-flame path')).fill, inField: !!m.closest('#f2-field') };
});
const st = p => p.evaluate(() => ({ streak: __ws.save.journal.streak, paid: __ws.save.journal.streakHeatPaid, props: __ws.save.items.props || 0, lipo: __ws.save.items.lipo || 0 }));
const win = async p => { await p.evaluate(() => { __ws.fight.enemy.hp = 0; __ws.winFight(); }); await w(300); };
const toasts = p => p.evaluate(() => [...document.querySelectorAll('#toasts .toast')].map(t => t.textContent));

(async () => {
  const L = await launch();
  const p = await L.open('');
  // shiny boost unchanged
  const odds = await p.evaluate(() => { const j = __ws.save.journal; const s0 = j.streak; const o = []; for (const s of [0, 9, 10, 14]) { j.streak = s; o.push(__ws.shinyOdds ? __ws.shinyOdds() : null); } j.streak = s0; return o; });
  if (odds[0] != null) check('shiny odds unchanged: 4096 below 10, 2048 at 10+', odds[0] === 4096 && odds[1] === 4096 && odds[2] === 2048 && odds[3] === 2048, JSON.stringify(odds));

  // meter at streak 0 and 2
  await p.evaluate(() => { __ws.save.journal.streak = 0; });
  await fight(p);
  let m = await meter(p);
  check('meter on fight screen at streak 0 shows 0/10, unlit', m && m.txt === '0/10' && !m.hot && m.on === 0 && m.inField, JSON.stringify(m));
  await p.evaluate(() => __ws.closeAll());
  await p.evaluate(() => { __ws.save.journal.streak = 2; delete __ws.save.journal.streakHeatPaid; });
  await fight(p);
  m = await meter(p);
  check('meter at streak 2 shows 2/10 with 2 lit segments', m && m.txt === '2/10' && m.on === 2 && !m.hot, JSON.stringify(m));
  check('meter has no animation (battery)', m && (m.anim === 'none' || !m.anim), m && m.anim);

  // layout on several sizes
  for (const [W, H] of [[412, 915], [360, 640], [320, 568], [320, 480]]) {
    await p.setViewport({ width: W, height: H }); await w(400);
    const r = await meter(p);
    const inView = r.rect[0] >= 0 && r.rect[2] <= W && r.rect[3] <= H;
    // compare against a render of the same fight without the meter to see whether drone pixels sit under it
    const px = await p.evaluate(() => {
      const mEl = document.querySelector('#f2-heat'), b = mEl.getBoundingClientRect();
      return { b: [b.left, b.top, b.right, b.bottom] };
    });
    check(`meter inside the screen at ${W}x${H}`, inView, JSON.stringify(r.rect));
    const shotA = await p.screenshot({ encoding: 'base64' });
    await p.evaluate(() => { document.querySelector('#f2-heat').style.visibility = 'hidden'; });
    const shotB = await p.screenshot({ encoding: 'base64' });
    await p.evaluate(() => { document.querySelector('#f2-heat').style.visibility = ''; });
    const diff = await p.evaluate(async (a, b, rect) => {
      const load = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = 'data:image/png;base64,' + src; });
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      const c = document.createElement('canvas'); c.width = ib.width; c.height = ib.height;
      const g = c.getContext('2d'); g.drawImage(ib, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      // pixels inside the meter rect that differ from the plain background rows just left of the meter = drone/UI art under the meter
      const [l, t, r, bt] = rect; let art = 0, tot = 0;
      for (let y = Math.ceil(t) + 1; y < bt - 1; y++) {
        const bx = Math.min(c.width - 1, Math.floor(r) - 3);   // right end of the meter rect is plain field background
        const bg = [d[(y * c.width + bx) * 4], d[(y * c.width + bx) * 4 + 1], d[(y * c.width + bx) * 4 + 2]];
        for (let x = Math.ceil(l) + 1; x < r - 1; x++) {
          const i = (y * c.width + x) * 4; tot++;
          if (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 40) art++;
        }
      }
      return { art, tot };
    }, shotA, shotB, r.rect);
    check(`meter does not cover drone/UI art at ${W}x${H}`, diff.art / diff.tot < 0.01, JSON.stringify(diff));
  }
  await p.setViewport({ width: 412, height: 915 }); await w(300);

  // win -> 3: Prop Set once
  let a = await st(p);
  await win(p);
  let b = await st(p);
  await w(1600);
  let t = await toasts(p);
  check('3 in a row pays 1 Prop Set', b.streak === 3 && b.props === a.props + 1 && b.paid === 3, JSON.stringify({ a, b }));
  check('milestone toast at 3', t.some(x => /3 wins in a row! \+1 Prop Set/.test(x)), JSON.stringify(t));
  await p.evaluate(() => __ws.closeAll());
  await fight(p);
  m = await meter(p);
  check('next fight shows 3/10', m && m.txt === '3/10' && m.on === 3, JSON.stringify(m));
  await win(p); b = await st(p);
  check('4 in a row pays nothing more', b.streak === 4 && b.props === a.props + 1, JSON.stringify(b));
  await p.evaluate(() => __ws.closeAll());
  await fight(p); await win(p); b = await st(p);
  await w(1600); t = await toasts(p);
  check('5 in a row pays 1 LiPo', b.streak === 5 && b.lipo === a.lipo + 1 && b.props === a.props + 1 && b.paid === 5, JSON.stringify(b));
  check('milestone toast at 5', t.some(x => /5 wins in a row! \+1 LiPo/.test(x)), JSON.stringify(t));

  // reload mid-streak: no re-pay
  await p.evaluate(() => __ws.closeAll());
  await w(6000);   // let the save settle to storage
  await p.goto(p.url().replace('&fresh=1', ''), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.save, { timeout: 45000 }); await w(1500);
  let c = await st(p);
  check('reload keeps streak + paid markers', c.streak === 5 && c.paid === 5, JSON.stringify(c));
  // simulate a re-render / extra win after reload
  await fight(p); await win(p); b = await st(p);
  check('6 in a row after reload pays nothing again', b.streak === 6 && b.props === c.props && b.lipo === c.lipo, JSON.stringify(b));

  // up to 10 -> Hot Props, no extra payout at 10
  for (let i = 0; i < 4; i++) { await p.evaluate(() => __ws.closeAll()); await fight(p); await win(p); }
  b = await st(p);
  check('10 in a row: no extra milestone payout', b.streak === 10 && b.props === c.props && b.lipo === c.lipo, JSON.stringify(b));
  await p.evaluate(() => __ws.closeAll());
  await fight(p);
  m = await meter(p);
  check('meter at 10 shows Hot Props with lit flame and 10 lit segments', m && m.txt === 'Hot Props' && m.hot && m.on === 10 && m.flameFill !== 'rgb(148, 163, 184)', JSON.stringify(m));
  await win(p); b = await st(p);
  await p.evaluate(() => __ws.closeAll()); await fight(p); m = await meter(p);
  check('11+ stays Hot Props, still no payout', b.streak === 11 && b.props === c.props && b.lipo === c.lipo && m && m.txt === 'Hot Props', JSON.stringify({ b, m: m && m.txt }));

  // loss resets streak and paid; a new streak can earn again
  await p.evaluate(() => __ws.closeAll()); await fight(p);
  await p.evaluate(() => {
    // crash every owned drone, then take a hit so the normal KO -> loss path runs
    for (const d of __ws.save.drones) d.hp = 0;
    __ws.fight.drone.hp = 0;
  });
  // drive the fight until the player drone is KO'd
  for (let i = 0; i < 12 && !(await p.evaluate(() => !!document.querySelector('#ko-loss') || !__ws.fight || __ws.fight.over)); i++) {
    await p.evaluate(() => { try { __ws.onCmd('fight'); __ws.chooseMove('throttle'); __ws.fight.drone.hp = 0; __ws.doAttack(); } catch (e) { } });
    await w(2500);
  }
  await p.evaluate(() => { const k = document.querySelector('#ko-loss'); if (k) k.click(); });
  await w(1500);
  b = await st(p);
  check('loss resets streak and milestone markers', b.streak === 0 && (b.paid === 0 || b.paid == null), JSON.stringify(b));
  await p.evaluate(() => { for (const d of __ws.save.drones) d.hp = __ws.droneStats(d).maxHp; __ws.closeAll(); });
  const before = b;
  for (let i = 0; i < 3; i++) { await p.evaluate(() => __ws.closeAll()); await fight(p); await win(p); }
  b = await st(p);
  check('new streak pays the 3-win Prop Set again (once per streak)', b.streak === 3 && b.props === before.props + 1, JSON.stringify({ before, b }));

  // flee resets
  await p.evaluate(() => __ws.closeAll()); await fight(p);
  await p.evaluate(() => { document.querySelector('[data-cmd="flee"]').click(); });
  await w(1000);
  b = await st(p);
  check('flee resets streak and milestone markers', b.streak === 0 && (b.paid === 0 || b.paid == null), JSON.stringify(b));
  await p.evaluate(() => __ws.closeAll());
  await p.close();

  // old save from before Streak Heat, mid-streak at 4: no retroactive Prop Set on the next win, LiPo still paid at 5
  const p2 = await L.open('');
  await p2.evaluate(() => {
    const k = 'whoopscout.save.v1.mock-uid-123';
    const o = JSON.parse(localStorage.getItem(k));
    o.journal.streak = 4; delete o.journal.streakHeatPaid;
    const txt = JSON.stringify(o);
    localStorage.setItem(k, txt);
    for (const kk of Object.keys(localStorage)) if (/mockcloud|ws_bak/.test(kk)) localStorage.setItem(kk, txt);
  });
  await p2.goto(p2.url().replace('&fresh=1', ''), { waitUntil: 'domcontentloaded' });
  await p2.waitForFunction(() => window.__ws && __ws.save, { timeout: 45000 }); await w(1500);
  let o1 = await st(p2);
  check('old save mid-streak loads with streak kept, passed milestones marked paid', o1.streak === 4 && o1.paid === 3, JSON.stringify(o1));
  await fight(p2); await win(p2);
  let o2 = await st(p2);
  check('old save: win to 5 pays no retro Prop Set, pays the LiPo', o2.streak === 5 && o2.props === o1.props && o2.lipo === o1.lipo + 1, JSON.stringify({ o1, o2 }));
  await p2.close();

  console.log('errors:', L.errs);
  check('no page errors', L.errs.length === 0, JSON.stringify(L.errs));
  await L.close();
})();
