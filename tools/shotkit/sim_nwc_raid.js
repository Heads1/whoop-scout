// Monte-Carlo balance check for the WeBleedMan arena raid (pt691u). Uses the real model in game-web/js/nwc.js
// (boss HP formula, hit damage, boss punch/kick plan, KO/revive) plus the shared pilot skill model (NWC.model.SKILL).
// Usage: node tools/shotkit/sim_nwc_raid.js [trials] [k]
const path = require('path');
global.window = { WS_CHANNEL: 'dev' };
global.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
require(path.resolve(__dirname, '../../game-web/js/nwc.js'));
const M = window.NWC.model;
const trials = Number(process.argv[2]) || 2000;
if (process.argv[3]) M.SCALE.k = Number(process.argv[3]);
const BASE_DMG = 21, POW = 80;                       // average drone base dmg and best usable move power
const atkAt = L => Math.round(BASE_DMG * (1 + 0.09 * (L - 1)));   // game.js droneStats: base.dmg · statScale(pilot level)
const hpAt = L => Math.round(100 * (1 + 0.09 * (L - 1)));

function runRound(players, seed) {
  const rng = M.rngFrom(seed);
  const roster = {};
  players.forEach((p, i) => { roster['p' + i] = { name: 'P' + i, atk: p.atk, pow: p.pow, maxHp: p.maxHp, joinedAt: i }; });
  const r = { n: 1, rid: 'sim-' + seed, fightStart: 0, fightEnd: M.ROUND_MS, roster, dmg: {} };
  const maxHp = M.roundMaxHp(roster, M.ROUND_MS);
  const plan = M.bossPlan(r, r.rid);
  const tr = M.droneTracker(r, plan);
  const next = players.map(p => M.sampleCycleMs(rng, p.skill));
  let dealt = 0;
  for (;;) {
    let i = 0;
    for (let k = 1; k < next.length; k++) if (next[k] < next[i]) i = k;
    const t = next[i];
    if (t >= r.fightEnd) return { win: false, left: 0, hpLeft: (maxHp - dealt) / maxHp, maxHp };
    tr.advance(t);
    const s = tr.st['p' + i];
    if (s.down) { next[i] = s.downUntil + 400; continue; }
    dealt += M.hitDamage(players[i].atk, players[i].pow, M.sampleTiming(rng, players[i].skill), rng);
    if (dealt >= maxHp) return { win: true, left: (r.fightEnd - t) / 1000, hpLeft: 0, maxHp };
    next[i] = t + M.sampleCycleMs(rng, players[i].skill);
  }
}
function party(n, level, mix, rng) {
  const out = [];
  for (let i = 0; i < n; i++) {
    let skill = 'avg', L = level;
    if (mix) { const x = rng(); skill = x < 0.3 ? 'weak' : x < 0.75 ? 'avg' : 'strong'; L = Math.max(1, Math.round(level * (0.6 + rng() * 0.8))); }
    out.push({ atk: atkAt(L), pow: POW, maxHp: hpAt(L), skill });
  }
  return out;
}
const med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const rows = [];
for (const mix of [false, true]) {
  for (const L of [5, 20, 40]) {
    for (const n of [1, 2, 4, 8]) {
      const prng = M.rngFrom(1000 + n * 7 + L);
      let wins = 0; const left = [], hpLeft = []; let hp = 0;
      for (let k = 0; k < trials; k++) {
        const res = runRound(party(n, L, mix, prng), 99991 * k + n * 131 + L);
        hp = res.maxHp;
        if (res.win) { wins++; left.push(res.left); } else hpLeft.push(res.hpLeft);
      }
      rows.push({ party: mix ? 'mixed' : 'avg', level: L, n, hp, win: (100 * wins / trials).toFixed(1) + '%', medSecLeftOnWin: med(left).toFixed(1), medHpLeftOnLoss: (100 * med(hpLeft)).toFixed(1) + '%' });
    }
  }
}
console.log('k=' + M.SCALE.k, 'alpha=' + M.SCALE.alpha, 'fight=' + M.ROUND_MS / 1000 + 's', 'trials=' + trials);
console.table(rows);
