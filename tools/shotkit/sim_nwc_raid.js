// NWC-EVENT (REMOVE: raid balance simulator, reads NWC.model from nwc.js)
// Monte-Carlo balance check for the WeBleedMan arena raid (pt691u). Uses the real model in game-web/js/nwc.js:
// boss HP formula, hit damage, the deterministic team tracker (3-drone teams, permanent deaths, auto-switch, wipe),
// plus the shared pilot skill model (NWC.model.SKILL). Team fights: a pilot whose 3 drones are all down leaves,
// repairs (30–60 s) and re-enters with a fresh 3 if ≥ 8 s are left and someone is still fighting. Solo: out = loss.
// Usage: node tools/shotkit/sim_nwc_raid.js [trials] [k] [teamPress] [kTeam]
const path = require('path');
global.window = { WS_CHANNEL: 'dev' };
global.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
require(path.resolve(__dirname, '../../game-web/js/nwc.js'));
const M = window.NWC.model;
const trials = Number(process.argv[2]) || 2000;
if (process.argv[3]) M.SCALE.k = Number(process.argv[3]);
if (process.argv[4]) M.BOSS.teamPress = Number(process.argv[4]);
if (process.argv[5]) M.SCALE.kTeam = Number(process.argv[5]);
const BASE_DMG = 21, POW = 80;                       // average drone base dmg and best usable move power
const atkAt = L => Math.round(BASE_DMG * (1 + 0.09 * (L - 1)));   // game.js droneStats: base.dmg · statScale(pilot level)
const hpAt = L => Math.round(100 * (1 + 0.09 * (L - 1)));
const team = (p, tag) => [0, 1, 2].map(i => ({ id: tag + i, atk: p.atk, pow: p.pow, maxHp: p.maxHp, hp0: p.maxHp }));

function runRound(players, seed) {
  const rng = M.rngFrom(seed);
  const roster = {};
  players.forEach((p, i) => { roster['p' + i] = { name: 'P' + i, atk: p.atk, pow: p.pow, joinedAt: i, entries: { e0: { at: 0, team: team(p, 'p' + i + 'a') } } }; });
  const r = { n: 1, rid: 'sim-' + seed, fightStart: 0, fightEnd: M.ROUND_MS, roster, dmg: {} };
  const maxHp = M.roundMaxHp(roster, M.ROUND_MS);
  const tr = M.teamTracker(r, r.rid);
  const next = players.map(p => M.sampleCycleMs(rng, p.skill));
  const back = players.map(() => 0);
  let dealt = 0, reentries = 0;
  const K = o => Object.assign(o, { deaths: tr.attacks.reduce((a, x) => a + x.hits.filter(h => h.ko).length, 0) });
  for (;;) {
    let i = 0;
    for (let k = 1; k < next.length; k++) if (next[k] < next[i]) i = k;
    const t = next[i];
    if (t >= r.fightEnd) { tr.advance(r.fightEnd); return K({ win: false, wipe: false, left: 0, hpLeft: (maxHp - dealt) / maxHp, maxHp, reentries }); }
    tr.advance(t);
    if (tr.wiped(t)) return K({ win: false, wipe: true, left: 0, hpLeft: (maxHp - dealt) / maxHp, maxHp, reentries });
    const p = tr.P['p' + i];
    if (p.out) {
      if (players.length > 1 && !back[i]) {
        const at = p.outAt + 30000 + rng() * 30000;
        back[i] = 1;
        if (at <= r.fightEnd - 8000) {
          reentries++;
          roster['p' + i].entries['e' + p.entries] = { at, team: team(players[i], 'p' + i + 'r' + p.entries) };
          next[i] = at + 300; continue;
        }
      }
      next[i] = Infinity;
      if (next.every(x => x === Infinity)) return K({ win: false, wipe: true, left: 0, hpLeft: (maxHp - dealt) / maxHp, maxHp, reentries });
      continue;
    }
    back[i] = 0;
    dealt += M.hitDamage(players[i].atk, players[i].pow, M.sampleTiming(rng, players[i].skill), rng);
    if (dealt >= maxHp) return K({ win: true, left: (r.fightEnd - t) / 1000, hpLeft: 0, maxHp, reentries });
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
      let wins = 0, wipes = 0, re = 0, dd = 0; const left = [], hpLeft = []; let hp = 0;
      for (let k = 0; k < trials; k++) {
        const res = runRound(party(n, L, mix, prng), 99991 * k + n * 131 + L);
        hp = res.maxHp; re += res.reentries; dd += res.deaths;
        if (res.win) { wins++; left.push(res.left); } else { hpLeft.push(res.hpLeft); if (res.wipe) wipes++; }
      }
      rows.push({ party: mix ? 'mixed' : 'avg', level: L, n, hp, win: (100 * wins / trials).toFixed(1) + '%', wipeLoss: (100 * wipes / trials).toFixed(1) + '%', dronesLostPerPilot: (dd / trials / n).toFixed(2), reentriesPerFight: (re / trials).toFixed(2), medSecLeftOnWin: med(left).toFixed(1), medHpLeftOnLoss: (100 * med(hpLeft)).toFixed(1) + '%' });
    }
  }
}
console.log('k=' + M.SCALE.k, 'kTeam=' + M.SCALE.kTeam, 'alpha=' + M.SCALE.alpha, 'boss hit=' + M.BOSS.lo + '–' + M.BOSS.hi, 'teamPress=' + M.BOSS.teamPress, 'fight=' + M.ROUND_MS / 1000 + 's', 'trials=' + trials);
console.table(rows);
