// Accuracy-scaled targeting ring smoke: Full + Perfect zones shrink 1% per accuracy point under 100 (floor 75%), Half zone unchanged,
// enemy accuracy-down / dodge-up shrink them a bit more (capped), faint inner ring on the HIT target at the Full-zone size, 🎯 NN% on move buttons,
// ring speed untouched by accuracy.
// Run: NODE_PATH=/workspace/bag50/node_modules node tools/shotkit/smoke_acc_ring.js [--shot=path.png]
const { launch, w, check } = require('./xmas_smoke_lib');
const SHOT = (process.argv.find(a => a.startsWith('--shot=')) || '').slice(7);
let fails = 0;
const ck = (n, ok, d) => { check(n, ok, d); if (!ok) fails++; };
const near = (a, b, e) => Math.abs(a - b) <= e;
(async () => {
  const L = await launch();
  try {
    const p = await L.open('');
    const A = await p.evaluate(async () => {
      const W = __ws, { rT, rM } = W.TIMING_CFG, out = {};
      // boundary search along the distance axis: last distance that is still >= the given tier
      const edge = (scale, tiers) => { let lo = 0, hi = rT + rM; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (tiers.includes(W.evalTimingOverlap(m, rT, rM, scale).tier)) lo = m; else hi = m; } return lo; };
      out.zones = {};
      for (const acc of [1, 0.9, 0.8, 0.75, 0.6]) {
        const s = W.accZoneScale(acc);
        out.zones[acc] = { scale: s, full: edge(s, ['perfect', 'full']), perfect: edge(s, ['perfect']), half: edge(s, ['perfect', 'full', 'half']) };
      }
      out.legacy = { b: W.evalTimingOverlap(0, rT, rM).tier, n2: W.evalTimingOverlap(2.0, rT, rM).tier, f: W.evalTimingOverlap(27, rT, rM).tier, f2: W.evalTimingOverlap(28, rT, rM).tier, h: W.evalTimingOverlap(63, rT, rM).tier, m: W.evalTimingOverlap(64.5, rT, rM).tier };
      out.shrunk = { at26_100: W.evalTimingOverlap(26, rT, rM, 1).tier, at26_80: W.evalTimingOverlap(26, rT, rM, 0.8).tier, at1_9_80: W.evalTimingOverlap(1.9, rT, rM, 0.8).tier, at1_5_80: W.evalTimingOverlap(1.5, rT, rM, 0.8).tier, at40_75: W.evalTimingOverlap(40, rT, rM, 0.75).tier, at63_75: W.evalTimingOverlap(63, rT, rM, 0.75).tier };
      // debuff
      const sh = (a, d) => W.timingDebuffShrink(a == null ? {} : { accDown: { v: a, t: 2 } }, d == null ? {} : { dodge: { v: d, t: 2 } });
      out.deb = { none: sh(null, null), accSmall: sh(0.15, null), accBig: sh(0.5, null), dodge15: sh(0.15, null) , dodgeMid: sh(null, 0.2), dodge40: sh(null, 0.4), both: sh(0.25, 0.4), expired: W.timingDebuffShrink({ accDown: { v: 0.3, t: 0 } }, { dodge: { v: 0.3, t: 0 } }) };
      const mv = acc => ({ acc, fx: { acc }, pow: 50 });
      out.zs = { a100: W.timingZoneScale(mv(1), {}, {}), a80: W.timingZoneScale(mv(0.8), {}, {}), a80deb: W.timingZoneScale(mv(0.8), { accDown: { v: 0.2, t: 2 } }, { dodge: { v: 0.3, t: 2 } }), a60: W.timingZoneScale(mv(0.6), {}, {}), worst: W.timingZoneScale(mv(0.6), { accDown: { v: 0.9, t: 2 } }, { dodge: { v: 0.9, t: 2 } }), nomv: W.timingZoneScale({ pow: 0, fx: {} }, {}, {}) };
      // ring speed does not depend on accuracy
      out.speed = [0.6, 1].map(a => W.timingPatternForMove({ pow: 70, acc: a, fx: { acc: a } }).speed);
      return out;
    });
    const Z = A.zones, E = 0.1;
    ck('100%: Full 27.5 px, Perfect slack 2.0 px', near(Z[1].full, 27.5, 0.15) && near(Z[1].perfect, 2.0, 0.15), JSON.stringify([Z[1].full, Z[1].perfect]));
    ck('90%: Full 24.8 px, Perfect slack 1.8 px', near(Z[0.9].full, 24.8, 0.15) && near(Z[0.9].perfect, 1.8, 0.15), JSON.stringify([Z[0.9].full, Z[0.9].perfect]));
    ck('80%: Full 22.0 px, Perfect slack 1.6 px', near(Z[0.8].full, 22.0, 0.15) && near(Z[0.8].perfect, 1.6, 0.15), JSON.stringify([Z[0.8].full, Z[0.8].perfect]));
    ck('75%: Full 20.6 px, Perfect slack 1.5 px', near(Z[0.75].full, 20.6, 0.15) && near(Z[0.75].perfect, 1.5, 0.15), JSON.stringify([Z[0.75].full, Z[0.75].perfect]));
    ck('60% hits the 75% floor (same zones as 75%)', Z[0.6].scale === 0.75 && near(Z[0.6].full, Z[0.75].full, 1e-6) && near(Z[0.6].perfect, Z[0.75].perfect, 1e-6), JSON.stringify(Z[0.6]));
    ck('Half zone unchanged (any touch, 64 px) at every accuracy', [1, 0.9, 0.8, 0.75, 0.6].every(a => near(Z[a].half, 64, 0.01)), JSON.stringify([1, 0.9, 0.8, 0.75, 0.6].map(a => +Z[a].half.toFixed(2))));
    ck('default (no scale) judging is the old behaviour', A.legacy.b === 'perfect' && A.legacy.n2 === 'perfect' && A.legacy.f === 'full' && A.legacy.f2 === 'half' && A.legacy.h === 'half' && A.legacy.m === 'miss', JSON.stringify(A.legacy));
    ck('a hit that is Full at 100% is only Half at 80% (26 px); Perfect shrinks (1.9 px -> Full at 80%); Half edge fixed', A.shrunk.at26_100 === 'full' && A.shrunk.at26_80 === 'half' && A.shrunk.at1_9_80 === 'full' && A.shrunk.at1_5_80 === 'perfect' && A.shrunk.at40_75 === 'half' && A.shrunk.at63_75 === 'half', JSON.stringify(A.shrunk));
    const D = A.deb;
    ck('debuff shrink: none/expired = 0', D.none === 0 && D.expired === 0, JSON.stringify([D.none, D.expired]));
    ck('debuff shrink: each effect 5-10% (strength x0.35, clamped)', near(D.accSmall, 0.0525, 1e-6) && near(D.accBig, 0.10, 1e-6) && near(D.dodgeMid, 0.07, 1e-6) && near(D.dodge40, 0.10, 1e-6), JSON.stringify(D));
    ck('debuff shrink: both effects stack but cap at 12%', near(D.both, 0.12, 1e-6), String(D.both));
    ck('zone scale: 100% = 1, 80% = 0.8, 80% + debuffs = 0.8 x 0.88 (cap), 60% = 0.75', A.zs.a100 === 1 && near(A.zs.a80, 0.8, 1e-9) && near(A.zs.a80deb, 0.8 * 0.88, 1e-9) && near(A.zs.a60, 0.75, 1e-9), JSON.stringify(A.zs));
    ck('zone scale never below the overall floor 0.65 (worst case 0.75 x 0.88 = 0.66)', A.zs.worst >= 0.65 && near(A.zs.worst, 0.66, 1e-9), String(A.zs.worst));
    ck('move with no accuracy listed defaults to 95%', near(A.zs.nomv, 0.95, 1e-9));
    ck('ring speed does not depend on accuracy', A.speed[0] === A.speed[1], JSON.stringify(A.speed));

    // in-fight: inner ring size + move button labels + debuff shrinks the drawn ring
    const key = 'accring-1';
    await p.evaluate(async key => {
      const W = __ws; W.closeAll();
      const sp = { key, lat: 40.7812, lon: -73.9665, mon: 11, species: 'Spark', rarity: 'common', sex: 'm', ivs: [10, 10, 10], lvlOff: 0, evolved: false, shiny: false, seed: 1 };
      W.spawns.push(sp); W.startWildFight(sp);
      for (let i = 0; i < 60 && !(W.fight && W.fight.el); i++) await new Promise(r => setTimeout(r, 100));
      await new Promise(r => setTimeout(r, 2600));
      document.querySelectorAll('#encounter-intro, #shiny-intro').forEach(e => e.remove());
    }, key);
    await w(300);
    const B = await p.evaluate(async () => {
      const W = __ws, f = W.fight, out = {};
      f.enemy.hp = f.enemy.maxHp = 99999;
      const btns = [...document.querySelectorAll('#f2-menu [data-move]')];
      const list = W.movesFor(f.drone);
      out.btns = btns.map((b, i) => ({ locked: b.classList.contains('locked'), label: (b.querySelector('.f2-move-acc') || {}).textContent || null, acc: list[i].acc }));
      const open = async (mv, sides) => {
        f.sides.me = sides.me || {}; f.sides.foe = sides.foe || {};
        W.openAttackTiming(mv, () => {});
        const el = document.getElementById('f2-timing-inner');
        const bc = getComputedStyle(el).borderTopColor.match(/[\d.]+/g), res = { d: el.offsetWidth, cs: getComputedStyle(el).borderTopStyle, o: bc.length > 3 ? +bc[3] : 1, tgt: document.getElementById('f2-timing-target').offsetWidth };
        document.getElementById('f2-timing').remove(); f.busy = false;
        return res;
      };
      out.r100 = await open({ pow: 50, acc: 1, fx: { acc: 1 } }, {});
      out.r90 = await open({ pow: 50, acc: 0.9, fx: { acc: 0.9 } }, {});
      out.r80 = await open({ pow: 50, acc: 0.8, fx: { acc: 0.8 } }, {});
      out.r80deb = await open({ pow: 50, acc: 0.8, fx: { acc: 0.8 } }, { me: { accDown: { v: 0.2, t: 2 } }, foe: { dodge: { v: 0.3, t: 2 } } });
      out.r60 = await open({ pow: 50, acc: 0.6, fx: { acc: 0.6 } }, {});
      return out;
    });
    const unl = B.btns.filter(b => !b.locked);
    ck('every unlocked move button shows 🎯 NN%', unl.length > 0 && unl.every(b => b.label === '🎯 ' + Math.round(b.acc * 100) + '%'), JSON.stringify(B.btns.map(b => b.label)));
    ck('inner ring diameter = 2 x Full zone: 100% 55, 90% 49.5, 80% 44, 60% (floor) 41.2', near(B.r100.d, 55, 0.6) && near(B.r90.d, 49.5, 0.6) && near(B.r80.d, 44, 0.6) && near(B.r60.d, 41.2, 0.6), JSON.stringify([B.r100.d, B.r90.d, B.r80.d, B.r60.d]));
    ck('inner ring shrinks further with an enemy debuff on', near(B.r80deb.d, 44 * 0.88, 0.6) && B.r80deb.d < B.r80.d, JSON.stringify([B.r80deb.d]));
    ck('inner ring is faint dashed, HIT target size unchanged', B.r80.cs === 'dashed' && B.r80.o <= 0.5 && near(B.r80.tgt, 62, 0.6), JSON.stringify(B.r80));
    ck('no page errors', L.errs.length === 0, L.errs.slice(0, 3).join(' | '));
    if (SHOT) {
      await p.evaluate(() => {
        const W = __ws, f = W.fight;
        document.querySelectorAll('#f2-menu').forEach(m => m.classList.remove('hidden'));
        f.mode = 'menu';
      });
    }
  } finally { await L.close(); }
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
