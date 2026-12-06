// Headless repro + regression: evolved drones must keep HP % when the pilot levels up
// (and a one-time load repair restores drones clipped to the unevolved max).
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const DEX = path.resolve(__dirname, '../../dex');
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
const check = (name, ok, detail = '') => {
  results.push([name, !!ok, detail]);
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? '  — ' + detail : ''));
};

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const PORT = srv.address().port;
  const BASE = `http://127.0.0.1:${PORT}/?mock=40.78,-73.97&mockcloud=1&nooverpass=1&noweather=1&noradio=1&time=day&weather=clear&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=20`;
  const b = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']
  });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915 });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.save && __ws.droneStats && __ws.gainXp && __ws.normalizeSave, { timeout: 40000 });
  await w(800);

  const seeded = await p.evaluate(() => {
    const s = __ws.save;
    s.level = 20;
    s.xp = 0;
    s.lastRewardedLevel = 20;
    s.droneBag = { owned: true, cap: 80 };
    const mk = (id, mon, name, evolved) => {
      const d = {
        id, mon, name, species: name, sex: 'm', shiny: false, evolved: !!evolved,
        rarity: 'uncommon', ivs: [12, 12, 12], base: { hp: 100, dmg: 22, def: 14 },
        hp: 1, origin: 'Test', caughtAt: Date.now() - 1000, caughtPlace: 'Hangar'
      };
      return d;
    };
    const evFull = mk('ev-full', 1, 'Sparkolt', true);
    const evHalf = mk('ev-half', 2, 'Lipozilla', true);
    const evDead = mk('ev-dead', 3, 'Cinebulk', true);
    const evAlmost = mk('ev-almost', 4, 'Orangiant', true);
    const unFull = mk('un-full', 5, 'Bumblebutt', false);
    const unHalf = mk('un-half', 6, 'Grem', false);
    s.drones = [evFull, evHalf, evDead, evAlmost, unFull, unHalf];
    s.activeDroneId = evFull.id;
    s.battleTeam = [evFull.id];
    const snap = {};
    for (const d of s.drones) {
      const max = __ws.droneStats(d).maxHp;
      if (d.id === 'ev-full' || d.id === 'un-full') d.hp = max;
      else if (d.id === 'ev-half' || d.id === 'un-half') d.hp = Math.round(max * 0.5);
      else if (d.id === 'ev-dead') d.hp = 0;
      else if (d.id === 'ev-almost') d.hp = Math.max(1, max - 3);
      const st = __ws.droneStats(d);
      snap[d.id] = { hp: st.hp, maxHp: st.maxHp, raw: d.hp, evolved: !!d.evolved };
    }
    const ev = s.drones.find(d => d.id === 'ev-full');
    const k = 1 + 0.09 * (s.level - 1);
    snap.unevolvedMax = Math.max(1, Math.round(ev.base.hp * k));
    snap.evolvedMax = __ws.droneStats(ev).maxHp;
    return snap;
  });

  check('seed: evolved max is above unevolved max',
    seeded.evolvedMax > seeded.unevolvedMax,
    JSON.stringify({ unevolved: seeded.unevolvedMax, evolved: seeded.evolvedMax }));
  check('seed: evolved full HP equals evolved max (not unevolved max)',
    seeded['ev-full'].hp === seeded['ev-full'].maxHp && seeded['ev-full'].maxHp === seeded.evolvedMax,
    JSON.stringify(seeded['ev-full']));

  // What the old (buggy) level-up math would have done to a full evolved drone.
  const wouldBug = await p.evaluate(() => {
    const s = __ws.save;
    const d = s.drones.find(x => x.id === 'ev-full');
    const from = s.level, to = from + 1;
    const kOld = 1 + 0.09 * (from - 1), kNew = 1 + 0.09 * (to - 1);
    const oldMax = Math.round(d.base.hp * kOld); // no evo mult — the bug
    const newMax = Math.round(d.base.hp * kNew);
    const after = Math.max(1, Math.min(newMax, Math.round(d.hp) + Math.max(0, newMax - oldMax)));
    const realNewMax = __ws.droneStats({ ...d }); // still at current level
    return { after, newMax, realWouldBe: Math.round(d.base.hp * kNew * 1.3), rawHpNow: d.hp };
  });
  check('repro: old level-up math would clamp a full evolved drone to the unevolved max',
    wouldBug.after === wouldBug.newMax && wouldBug.after < wouldBug.realWouldBe,
    JSON.stringify(wouldBug));

  const afterLvl = await p.evaluate(() => {
    const need = __ws.xpNeed(__ws.save.level);
    __ws.gainXp(need, { raw: true });
    const out = { level: __ws.save.level };
    for (const d of __ws.save.drones) {
      const st = __ws.droneStats(d);
      out[d.id] = { hp: st.hp, maxHp: st.maxHp, raw: d.hp, pct: st.maxHp ? +(st.hp / st.maxHp).toFixed(4) : 0 };
    }
    return out;
  });
  check('level-up actually reached 21', afterLvl.level === 21, 'level=' + afterLvl.level);
  check('evolved full stays full after level-up',
    afterLvl['ev-full'].hp === afterLvl['ev-full'].maxHp && afterLvl['ev-full'].hp > 0,
    JSON.stringify(afterLvl['ev-full']));
  check('unevolved full stays full after level-up',
    afterLvl['un-full'].hp === afterLvl['un-full'].maxHp,
    JSON.stringify(afterLvl['un-full']));
  check('evolved half keeps ~50% HP after level-up',
    Math.abs(afterLvl['ev-half'].pct - 0.5) <= 0.02,
    JSON.stringify(afterLvl['ev-half']));
  check('unevolved half keeps ~50% HP after level-up',
    Math.abs(afterLvl['un-half'].pct - 0.5) <= 0.02,
    JSON.stringify(afterLvl['un-half']));
  check('crashed evolved stays at 0 after level-up',
    afterLvl['ev-dead'].hp === 0 && afterLvl['ev-dead'].raw === 0,
    JSON.stringify(afterLvl['ev-dead']));
  check('almost-full evolved keeps nearly-full ratio after level-up',
    afterLvl['ev-almost'].hp < afterLvl['ev-almost'].maxHp && afterLvl['ev-almost'].pct >= 0.9,
    JSON.stringify(afterLvl['ev-almost']));

  // One-time load repair fingerprint
  const migrated = await p.evaluate(() => {
    const base = { hp: 100, dmg: 22, def: 14 };
    const level = 25;
    const k = 1 + 0.09 * (level - 1);
    const unevolvedMax = Math.max(1, Math.round(base.hp * k));
    const evolvedMax = Math.max(1, Math.round(base.hp * k * 1.3));
    const raw = __ws.normalizeSave({
      level, xp: 0, lastRewardedLevel: level,
      evolvedHpLevelFix: false,
      drones: [
        { id: 'clip', mon: 1, name: 'Sparkolt', species: 'Spark', sex: 'm', evolved: true, rarity: 'uncommon', ivs: [12, 12, 12], base, hp: unevolvedMax, origin: 'Test', caughtAt: 1 },
        { id: 'hurt', mon: 2, name: 'Lipozilla', species: 'Lipoz', sex: 'm', evolved: true, rarity: 'uncommon', ivs: [12, 12, 12], base, hp: Math.round(unevolvedMax * 0.4), origin: 'Test', caughtAt: 1 },
        { id: 'fine', mon: 3, name: 'Cinebulk', species: 'Cinepuff', sex: 'm', evolved: true, rarity: 'uncommon', ivs: [12, 12, 12], base, hp: evolvedMax, origin: 'Test', caughtAt: 1 },
        { id: 'plain', mon: 5, name: 'Bumblebutt', species: 'Bumblebutt', sex: 'm', evolved: false, rarity: 'uncommon', ivs: [12, 12, 12], base, hp: unevolvedMax, origin: 'Test', caughtAt: 1 }
      ]
    });
    const byId = Object.fromEntries(raw.drones.map(d => [d.id, d.hp]));
    return { unevolvedMax, evolvedMax, byId, flag: !!raw.evolvedHpLevelFix };
  });
  check('load fix tops off evolved drone clipped to unevolved max',
    migrated.byId.clip === migrated.evolvedMax,
    JSON.stringify(migrated));
  check('load fix leaves a genuinely damaged evolved drone alone',
    migrated.byId.hurt === Math.round(migrated.unevolvedMax * 0.4),
    JSON.stringify({ hurt: migrated.byId.hurt, expect: Math.round(migrated.unevolvedMax * 0.4) }));
  check('load fix leaves an already-full evolved drone full',
    migrated.byId.fine === migrated.evolvedMax, JSON.stringify({ fine: migrated.byId.fine }));
  check('load fix does not change an unevolved drone at its real max',
    migrated.byId.plain === migrated.unevolvedMax, JSON.stringify({ plain: migrated.byId.plain }));
  check('load fix sets the one-time flag', migrated.flag, 'flag=' + migrated.flag);

  // Evolution itself still keeps percentage
  const evoKeep = await p.evaluate(() => {
    const s = __ws.save;
    s.level = 20;
    s.parts = s.parts || {};
    s.parts[8] = 200;
    const d = {
      id: 'evo-me', mon: 8, name: 'Carbon Viper', species: 'Carbon Viper', sex: 'm', shiny: false, evolved: false,
      rarity: 'rare', ivs: [10, 10, 10], base: { hp: 110, dmg: 24, def: 16 }, hp: 1, origin: 'Test', caughtAt: Date.now()
    };
    s.drones.push(d);
    const maxBefore = __ws.droneStats(d).maxHp;
    d.hp = Math.round(maxBefore * 0.8);
    const st = __ws.evolveStatus(d);
    const ok = st && st.ok && __ws.evolveDrone(d);
    const after = __ws.droneStats(d);
    return { status: st, ok, beforeMax: maxBefore, beforeHp: Math.round(maxBefore * 0.8), after, pct: after.maxHp ? +(after.hp / after.maxHp).toFixed(4) : 0, evolved: !!d.evolved };
  });
  check('evolve is allowed in this setup', !!(evoKeep.ok && evoKeep.evolved), JSON.stringify(evoKeep));
  check('evolve keeps ~80% HP when max rises',
    Math.abs(evoKeep.pct - 0.8) <= 0.02,
    JSON.stringify(evoKeep));

  // Screenshot: evolved drones at full HP in the bag (fresh page so level-up/evo overlays aren't in the way)
  const p2 = await b.newPage();
  p2.on('pageerror', e => errs.push('shot: ' + e.message));
  await p2.setViewport({ width: 412, height: 915 });
  await p2.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p2.waitForFunction(() => window.__ws && __ws.save && __ws.droneStats && __ws.openDroneBag, { timeout: 40000 });
  await w(600);
  await p2.evaluate(() => {
    const s = __ws.save;
    s.level = 20;
    s.xp = 0;
    s.lastRewardedLevel = 20;
    s.settings.droneSort = 'evolved';
    s.droneBag = { owned: true, cap: 80 };
    const names = [
      [1, 'Sparkolt'], [2, 'Lipozilla'], [3, 'Cinebulk'], [4, 'Orangiant'], [5, 'Bumblebrute']
    ];
    s.drones = names.map(([mon, name], i) => {
      const d = {
        id: 'shot-' + mon, mon, name, species: name, sex: i % 2 ? 'f' : 'm', shiny: false, evolved: true,
        rarity: 'uncommon', ivs: [12, 13, 12], base: { hp: 100 + i * 4, dmg: 22, def: 14 },
        hp: 1, origin: 'Test', caughtAt: Date.now() - i * 1000, caughtPlace: 'Hangar'
      };
      d.hp = __ws.droneStats(d).maxHp;
      return d;
    });
    const plain = {
      id: 'shot-plain', mon: 9, name: 'Gablin', species: 'Gablin', sex: 'm', shiny: false, evolved: false,
      rarity: 'common', ivs: [8, 8, 8], base: { hp: 90, dmg: 18, def: 12 }, hp: 1, origin: 'Test', caughtAt: Date.now() - 9000, caughtPlace: 'Hangar'
    };
    plain.hp = __ws.droneStats(plain).maxHp;
    s.drones.push(plain);
    s.activeDroneId = s.drones[0].id;
    s.battleTeam = [s.drones[0].id];
    const evo = document.getElementById('evo-anim'); if (evo) evo.remove();
    const lu = document.getElementById('levelup'); if (lu) { lu.classList.add('hidden'); lu.innerHTML = ''; }
    const rw = document.getElementById('levelup-rewards'); if (rw) rw.remove();
    document.querySelectorAll('.friends-banner, .ach-banner, .toast, #toasts > *').forEach(x => x.remove());
    __ws.closeAll();
    __ws.openDroneBag();
  });
  await w(1000);
  await p2.evaluate(() => {
    const lu = document.getElementById('levelup'); if (lu) { lu.classList.add('hidden'); lu.innerHTML = ''; }
    const rw = document.getElementById('levelup-rewards'); if (rw) rw.remove();
    document.querySelectorAll('.friends-banner, .ach-banner, .toast, #toasts > *').forEach(x => x.remove());
  });
  const bagHp = await p2.evaluate(() => [...document.querySelectorAll('#db-grid .drone-tile')].map(t => ({
    name: ((t.querySelector('.dt-name-tx') || {}).textContent || '').trim(),
    hp: ((t.querySelector('.dt-hp-txt') || {}).textContent || '').trim()
  })));
  const evolvedTiles = bagHp.filter(t => t.name !== 'Gablin');
  check('bag tiles show evolved drones at full HP',
    evolvedTiles.length >= 5 && evolvedTiles.every(t => {
      const m = t.hp.match(/^(\d+)\s*\/\s*(\d+)$/);
      return m && m[1] === m[2];
    }),
    JSON.stringify(bagHp));
  if (!fs.existsSync(DEX)) fs.mkdirSync(DEX, { recursive: true });
  const shotPath = path.join(DEX, 'evolved_hp_bag.png');
  await p2.screenshot({ path: shotPath });
  console.log('SHOT  ' + shotPath);
  await p2.close();

  check('no page errors', errs.length === 0, errs.join(' | '));

  const fail = results.filter(r => !r[1]).length;
  const pass = results.filter(r => r[1]).length;
  console.log(`\n${pass} passed, ${fail} failed`);
  await b.close();
  srv.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
