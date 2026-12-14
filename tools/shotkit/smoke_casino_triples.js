// Smoke (pt845u): Whoop Casino new triples. 3 XP stars (1/150, 2,000 XP, Stick Time doubles), 3 coin stacks (1/60, $H 2,500),
// 3 large coins (1/200, $H 5,000), 3 cherries (1/100, 1 random item, Bando weights minus Drone Parts). Each triple is landed on the
// real machine by seeding the outcome roll, checked for reels / payout / message, and screenshotted. Rates measured over many
// natural spins; drone / GiftCard odds unchanged; a pity spin is never a triple; spent counts the spin cost only.
const { launch, check, w } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const SHOTS = process.env.SHOTS || '';
const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name) }); } };
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
const settle = async p => { for (let i = 0; i < 20; i++) { if (await p.evaluate(() => __ws.casinoUi && __ws.casinoUi.spinning)) break; await w(50); } for (let i = 0; i < 80; i++) { if (!(await p.evaluate(() => __ws.casinoUi && __ws.casinoUi.spinning))) break; await w(100); } await w(900); };
const snap = p => p.evaluate(() => { const S = __ws.save; return { bux: S.bux, lvl: S.level, xp: S.xp, items: Object.assign({}, S.items), casino: Object.assign({}, S.casino) }; });
const totalXp = (p, s) => p.evaluate(s => { let t = s.xp; for (let l = 1; l < s.lvl; l++) t += __ws.xpNeed(l); return t; }, s);
const seedPull = async (p, v) => {   // the lever fires the spin a moment after the pull, so keep the seeded roll until the reels start
  await p.evaluate(v => { window.__R = Math.random; Math.random = () => v; __ws.save.casino.sinceEpic = 0; __ws.casinoUi.pull(); }, v);
  for (let i = 0; i < 60; i++) { if (await p.evaluate(() => __ws.casinoUi.spinning)) break; await w(25); }
  await p.evaluate(() => { if (window.__R) { Math.random = window.__R; window.__R = null; } });
};
const B = 1 / 8 + 1 / 60;
const TR = [
  { kind: 'xp3', v: B + 0.003, sym: 'xp', odds: 1 / 150, label: '3 XP stars' },
  { kind: 'stack3', v: B + 1 / 150 + 0.008, sym: 'coinstack', odds: 1 / 60, label: '3 coin stacks' },
  { kind: 'coin3', v: B + 1 / 150 + 1 / 60 + 0.002, sym: 'coin', odds: 1 / 200, label: '3 large coins' },
  { kind: 'cherry3', v: B + 1 / 150 + 1 / 60 + 1 / 200 + 0.005, sym: 'cherry', odds: 1 / 100, label: '3 cherries' },
];
(async () => {
  const L = await launch();
  try {
    const p = await L.open('&bux=60000&lvl=30');
    await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
    await w(800);
    const cas = await p.evaluate(() => { const s = __ws.spots.filter(x => x.kind === 'casino'); return s[0] && s[0].id; });
    await p.evaluate(id => __ws.markers.get(id).getElement().click(), cas); await w(1500);
    wrap('casino screen open', await p.evaluate(() => !!__ws.casinoUi));
    await p.evaluate(() => { __ws.save.droneBag.cap = 99999; });
    let shotN = 1;
    for (const t of TR) {
      const s0 = await snap(p);
      await seedPull(p, t.v); await settle(p);
      const s1 = await snap(p);
      const ui = await p.evaluate(() => ({ msg: __ws.casinoUi.message }));
      const res = await p.evaluate(v => { const R = Math.random, S = __ws.save; S.bux = 100000; S.casino.sinceEpic = 0; Math.random = () => v; let r; try { r = __ws.casinoSpin(); } finally { Math.random = R; } __ws.casinoReveal(r, true); return { kind: r.kind, syms: r.syms, h: r.h, xp: r.xp, item: r.item, title: r.title }; }, t.v);
      const dBux = s1.bux - s0.bux, dXp = (await totalXp(p, s1)) - (await totalXp(p, s0));
      const reels = JSON.stringify(res.syms) === JSON.stringify([t.sym, t.sym, t.sym]);
      let pay = false, want = '';
      if (t.kind === 'xp3') { pay = dBux === -2500 && dXp === 2000 && ui.msg === '+2,000 XP!'; want = '-2500 $H, +2000 XP, "+2,000 XP!"'; }
      if (t.kind === 'stack3') { pay = dBux === 0 && dXp === 0 && ui.msg === '$H 2,500!'; want = 'break-even (net 0 $H), "$H 2,500!"'; }
      if (t.kind === 'coin3') { pay = dBux === 2500 && dXp === 0 && ui.msg === '$H 5,000!'; want = 'net +2500 $H, "$H 5,000!"'; }
      if (t.kind === 'cherry3') {
        const diff = {}; for (const k of new Set([...Object.keys(s0.items), ...Object.keys(s1.items)])) { const d = (s1.items[k] || 0) - (s0.items[k] || 0); if (d) diff[k] = d; }
        const ks = Object.keys(diff);
        const name = ks.length === 1 ? await p.evaluate(k => WS_DATA.ITEMS[k].name, ks[0]) : '';
        pay = dBux === -2500 && dXp === 0 && ks.length === 1 && diff[ks[0]] === 1 && ks[0] !== 'drone' && ui.msg === name + '!';
        want = 'item added ' + JSON.stringify(diff) + ', msg "' + ui.msg + '"';
      }
      wrap(t.label + ': reels show 3 ' + t.sym + ', kind ' + t.kind, res.kind === t.kind && reels, JSON.stringify(res));
      wrap(t.label + ': payout + message (' + want + ')', pay, JSON.stringify({ dBux, dXp, msg: ui.msg }));
      wrap(t.label + ': spent counts the $H 2,500 spin cost only', s1.casino.spent - s0.casino.spent === 2500, JSON.stringify({ spent: s1.casino.spent - s0.casino.spent }));
      await shot(p, String(shotN++).padStart(2, '0') + '_' + t.kind + '.png');
    }
    // Stick Time doubles the 2,000 XP
    const st = await p.evaluate(v => { const R = Math.random, S = __ws.save; S.bux = 100000; S.casino.sinceEpic = 0; S.stickTimeUntil = Date.now() + 3600e3; Math.random = () => v; let r; try { r = __ws.casinoSpin(); } finally { Math.random = R; } __ws.casinoReveal(r, true); S.stickTimeUntil = 0; return { kind: r.kind, xp: r.xp, shown: r.xpShown }; }, TR[0].v);
    wrap('Stick Time doubles the 3 XP stars payout (2,000 -> 4,000)', st.kind === 'xp3' && st.xp === 2000 && st.shown === 4000, JSON.stringify(st));

    // cherry pool weights: Bando weights minus Drone Parts, Prop Set + GiftCard included
    const pool = await p.evaluate(() => {
      const S = __ws.save, R = Math.random; let seed = 99; const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      const N = 200000, got = {}; let added = 0;
      for (let i = 0; i < N; i++) { S.bux = 100000; S.casino.sinceEpic = 0; Math.random = () => { const x = rng(); return x; };
        // force the cherry band on the first draw only
        let first = true; Math.random = () => { if (first) { first = false; return 0.1416667 + 1 / 150 + 1 / 60 + 1 / 200 + 0.005; } return rng(); };
        const before = Object.assign({}, S.items); const r = __ws.casinoSpin(); Math.random = R;
        if (r.kind !== 'cherry3') { got.NOT = (got.NOT || 0) + 1; continue; }
        got[r.item] = (got[r.item] || 0) + 1; if ((S.items[r.item] || 0) === (before[r.item] || 0) + 1) added++;
      }
      return { N, got, added };
    });
    const W = { lipo: 15, glue: 28, iron: 8, vtx: 7, props: 6, beacon: 2.49, stick: 1.5, sciencewall: 1.5, giftcard: 1.5, karen: 1 };
    const TW = Object.values(W).reduce((a, b) => a + b, 0);
    const bad = Object.keys(pool.got).filter(k => !(k in W));
    const off = Object.keys(W).filter(k => Math.abs((pool.got[k] || 0) / pool.N - W[k] / TW) > 0.006);
    wrap('cherry item pool = Bando weights minus Drone Parts (Prop Set + GiftCard in), every win adds exactly that item', bad.length === 0 && off.length === 0 && pool.added === pool.N, JSON.stringify({ got: pool.got, added: pool.added, bad, off }));

    // rates over natural spins, pity counter held at 0 (in chunks so the page stays responsive)
    const M = { N: 0, c: {}, badSym: 0 };
    for (let ch = 0; ch < 100; ch++) { 
      const m = await p.evaluate(() => {
        const S = __ws.save, N = 1000, c = {}; let badSym = 0; const keep = S.drones.slice();
        S.droneBag.cap = 99999;
        for (let i = 0; i < N; i++) { S.bux = 100000; S.casino.sinceEpic = 0; const r = __ws.casinoSpin(); c[r.kind] = (c[r.kind] || 0) + 1;
          const three = r.syms[0] === r.syms[1] && r.syms[1] === r.syms[2];
          if (r.kind === 'h' && three) badSym++;
          if (['xp3', 'stack3', 'coin3', 'cherry3'].includes(r.kind) && !three) badSym++;
          if (r.kind === 'stack3' && r.h !== 2500) badSym++; if (r.kind === 'coin3' && r.h !== 5000) badSym++; if (r.kind === 'xp3' && r.xp !== 2000) badSym++;
        }
        S.drones = keep;
        return { N, c, badSym };
      });
      M.N += m.N; M.badSym += m.badSym; for (const k in m.c) M.c[k] = (M.c[k] || 0) + m.c[k];
    }

    const f = k => (M.c[k] || 0) / M.N;
    const near = (a, b, tol) => Math.abs(a - b) <= tol * b;
    const rates = {}; for (const k of ['drone', 'card', 'h', 'xp3', 'stack3', 'coin3', 'cherry3']) rates[k] = +(f(k) * 100).toFixed(3) + '% (1 in ' + (f(k) ? (1 / f(k)).toFixed(1) : '-') + ')';
    wrap('rates over ' + M.N.toLocaleString('en-US') + ' natural spins: stars 1/150, stacks 1/60, large coins 1/200, cherries 1/100', TR.every(t => near(f(t.kind), t.odds, 0.12)), JSON.stringify(rates));
    wrap('drone ~1 in 8 and GiftCard ~1 in 60 unchanged; triples come out of the small-payout bucket', near(f('drone'), 1 / 8, 0.05) && near(f('card'), 1 / 60, 0.12) && near(f('h'), 1 - 1 / 8 - 1 / 60 - 1 / 150 - 1 / 60 - 1 / 200 - 1 / 100, 0.01), JSON.stringify(rates));
    wrap('reels always match the outcome (small payout never 3 of a kind; triples always 3 matching) and payouts exact', M.badSym === 0, 'bad ' + M.badSym);

    // pity: 40th spin without an Epic is an Epic drone even when the roll lands in a triple band; triples count toward pity
    const pity = await p.evaluate(v => {
      const S = __ws.save, R = Math.random; const out = []; const keep = S.drones.slice();
      for (const t of v) { S.bux = 100000; S.casino.sinceEpic = 39; Math.random = () => t; let r; try { r = __ws.casinoSpin(); } finally { Math.random = R; } out.push({ kind: r.kind, epic: r.drone && r.drone.rarity, pity: r.pity }); }
      S.casino.sinceEpic = 10; Math.random = () => v[0]; let r2; try { r2 = __ws.casinoSpin(); } finally { Math.random = R; }
      S.drones = keep;
      return { out, after: S.casino.sinceEpic, k2: r2.kind };
    }, TR.map(t => t.v));
    wrap('pity spin is never a triple: the 40th spin lands an Epic drone for every triple roll', pity.out.every(o => o.kind === 'drone' && o.epic === 'epic' && o.pity), JSON.stringify(pity.out));
    wrap('a triple counts as a spin without an Epic (pity counter +1)', pity.k2 === 'xp3' && pity.after === 11, JSON.stringify({ k: pity.k2, after: pity.after }));

    // natural pity run: triples never coincide with pity
    const nat = { pityN: 0, pityTriples: 0 };
    for (let ch = 0; ch < 10; ch++) {
      const n = await p.evaluate(first => { const S = __ws.save; let pityTriples = 0, pityN = 0; const keep = S.drones.slice(); if (first) S.casino.sinceEpic = 0; for (let i = 0; i < 1000; i++) { S.bux = 100000; const r = __ws.casinoSpin(); if (r.pity) { pityN++; if (['xp3', 'stack3', 'coin3', 'cherry3'].includes(r.kind)) pityTriples++; } } S.drones = keep; return { pityN, pityTriples }; }, ch === 0);
      nat.pityN += n.pityN; nat.pityTriples += n.pityTriples;
    }
    wrap('50,000 natural spins with pity running: no pity spin was a triple', nat.pityTriples === 0 && nat.pityN > 0, JSON.stringify(nat));

    wrap('no page errors', L.errs.length === 0, JSON.stringify(L.errs));
  } catch (e) { fails++; console.log('FAIL  exception', e && e.stack); }
  await L.close();
  console.log(fails ? fails + ' FAIL' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
