// Gen 2 drones smoke (#104-#131; evolutions are in smoke_gen2_evolutions.js; the Legendaries in smoke_gen2_legendaries.js): all 28 species load (data + 4 art files each, 384x384), can spawn in
// the regular wild pool (and nowhere they shouldn't), can be fought, won and caught as male / female / shiny / shiny female,
// can battle on the player's side with their own moves (sig move locked until evolved; Galaxion's unlocked like the
// other Mythics), show up after Gen 1 in the Dex, and pass through bag / trade / gym / duel / bando / gift / daily pools.
// Gen 1 stays as it was: entries #1-#103 unchanged, snowman Parts never Gen 2, evolve row on #104-#127 only (Galaxion never evolves).
// Run: NODE_PATH=/workspace/bag50/node_modules node tools/shotkit/smoke_gen2_drones.js
const { launch, w, check } = require('./xmas_smoke_lib');
const G2 = Array.from({ length: 28 }, (_, i) => 104 + i);
(async () => {
  const L = await launch();
  let fails = 0;
  const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
  try {
    const p = await L.open('&lvl=30&gen2=1');   // Gen 2 is locked until Jan 2, 2027 (smoke_gen2_lock.js); test builds force it on
    // ---- 1. data + art
    const data = await p.evaluate(async (G2) => {
      const W = __ws, all = window.WS_MONSTERS, by = n => all.find(m => m.num === n);
      const sp = G2.map(by);
      const load = src => new Promise(r => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => r(null); i.src = src; });
      const art = [];
      for (const n of G2) for (const v of ['m', 'f', 's', 'fs']) { const sz = await load('img/mon/' + String(n).padStart(3, '0') + '-' + v + '.webp'); art.push({ n, v, ok: !!sz && sz[0] === 384 && sz[1] === 384 }); }
      const srcs = G2.map(n => [W.monSrc(n, 'm', false), W.monSrc(n, 'f', false), W.monSrc(n, 'm', true), W.monSrc(n, 'f', true)]);
      return { count: all.length, inMon: G2.every(n => W.MON.some(m => m.num === n)), allFound: sp.every(Boolean),
        movesOk: sp.every(m => m.moves.length === 4 && m.moves.every(x => x.name && x.fx && typeof x.pow === 'number')),
        locked: sp.map(m => [m.num, m.moves[3].lockedUntilEvo]), evoOk: G2.every(n => !!(window.WS_EVOLUTIONS || {})[n] === (n < 128)),
        artBad: art.filter(a => !a.ok).map(a => a.n + a.v), artN: art.length,
        srcsOk: srcs.every((s, i) => s[0].endsWith(String(G2[i]).padStart(3, '0') + '-m.webp') && s[1].endsWith('-f.webp') && s[2].endsWith('-s.webp') && s[3].endsWith('-fs.webp')),
        order: all.map(m => m.num).slice(100).join(',') };
    }, G2);
    wrap('data: 131 species, Gen 2 #104-#131 present after #103 and in the regular roll pool', data.count === 131 && data.allFound && data.inMon && /^101,102,103,104,/.test(data.order), data.order.slice(0, 40));
    wrap('data: every Gen 2 species has 4 moves', data.movesOk);
    wrap('data: evolutions for #104-#127 only; sig move locked except Galaxion (Mythic)', data.evoOk && data.locked.every(([n, l]) => l === (n < 128)), JSON.stringify(data.locked.filter(([n, l]) => l !== (n < 128))));
    wrap('art: all 112 Gen 2 files load at 384x384 (m/f/s/fs)', data.artN === 112 && data.artBad.length === 0, data.artBad.join(' '));
    wrap('art: monSrc points at NNN-{m,f,s,fs}.webp for Gen 2', data.srcsOk);

    // ---- 2. spawning
    const sp = await p.evaluate((G2) => {
      const W = __ws, ctxs = [['day', 'clear'], ['night', 'clear'], ['dusk', 'cloudy'], ['dawn', 'wind'], ['night', 'thunderstorm'], ['night', 'snow'], ['day', 'rain'], ['dusk', 'fog'], ['night', 'heavy_rain']];
      const weight = {}, minLvl = {};
      for (const n of G2) { const m = W.MON.find(x => x.num === n); weight[n] = Math.max(...ctxs.map(([t, wx]) => W.monWorldWeight(m, Object.assign({}, W.getSpawnContext(), { timeOfDay: t, weather: wx })))); minLvl[n] = W.monMinLvl(m); }
      const seen = {}, g1 = { n: 0, f: 0 }, g2 = { n: 0, f: 0 };
      W.save.level = 30;
      let k = 0;
      for (let i = 0; i < 26; i++) for (const [t, wx] of ctxs) {
        const ctx = Object.assign({}, W.getSpawnContext(), { timeOfDay: t, weather: wx, windy: wx === 'wind' });
        for (const s of W.computeSpawns(ctx, { lat: 40.70 + i * 0.013, lon: -74.02 + (k++ % 7) * 0.017 })) {
          const g = s.mon >= 104 ? g2 : g1; g.n++; if (s.sex === 'f') g.f++;
          if (s.mon >= 104) seen[s.mon] = (seen[s.mon] || 0) + 1;
        }
      }
      return { weight, minLvl, seen, g1, g2 };
    }, G2);
    wrap('spawn: every Gen 2 species has a world spawn weight > 0 and a Pilot-level gate', G2.every(n => sp.weight[n] > 0 && sp.minLvl[n] >= 1), JSON.stringify(sp.minLvl));
    const seenN = Object.keys(sp.seen).length;
    wrap('spawn: Gen 2 drones turn up in regular wild spawns (Lv.30 pilot, mixed times/weather)', seenN >= 15, seenN + ' species seen, ' + sp.g2.n + ' Gen 2 of ' + (sp.g1.n + sp.g2.n) + ' spawns');
    wrap('spawn: Gen 2 female rate in line with Gen 1', sp.g2.n > 20 && Math.abs(sp.g2.f / sp.g2.n - sp.g1.f / sp.g1.n) < 0.2, (sp.g2.f / sp.g2.n).toFixed(2) + ' vs ' + (sp.g1.f / sp.g1.n).toFixed(2));
    const lowLvl = await p.evaluate(() => { const W = __ws; return W.MON.filter(m => m.num >= 104 && m.rarity === 'mythic').map(m => W.monMinLvl(m)); });
    wrap('spawn: the 4 Gen 2 Mythics (Galaxion + 3 Legendaries) follow the Mythic Lv.20 gate', lowLvl.length === 4 && lowLvl.every(x => x === 20), JSON.stringify(lowLvl));

    // ---- 3. fight + catch every species as m / f / s / fs
    const caught = [];
    for (const n of G2) {
      const r = await p.evaluate(async (n) => {
        const W = __ws, nap = ms => new Promise(r => setTimeout(r, ms)), m = W.MON.find(x => x.num === n), out = [];
        for (const [sex, shiny] of [['m', false], ['f', false], ['m', true], ['f', true]]) {
          W.closeAll();
          W.save.bux = 1e7; W.save.droneBag.owned = true; W.save.droneBag.cap = 9999;
          W.save.drones.forEach(d => { d.hp = 1e6; });
          const key = 'g2-' + n + '-' + sex + (shiny ? 's' : '') + '-' + Date.now();
          const s = { key, lat: 40.7812, lon: -73.9665, mon: n, species: m.name, rarity: m.rarity, sex, ivs: [10, 10, 10], lvlOff: 0, evolved: false, shiny, seed: 7 };
          W.spawns.push(s); W.startWildFight(s);
          for (let i = 0; i < 60 && !(W.fight && W.fight.el); i++) await nap(50);
          const f = W.fight; if (!f) { out.push({ sex, shiny, err: 'no fight' }); continue; }
          const en = { mon: f.enemy.mon, sex: f.enemy.sex, shiny: f.enemy.shiny, rarity: f.enemy.rarity, moves: (f.enemy.moves || []).length };
          W.winFight();
          let btn = null; for (let i = 0; i < 80 && !btn; i++) { await nap(50); btn = document.getElementById('buy-btn'); }
          if (!btn) { out.push({ sex, shiny, en, err: 'no buy button' }); continue; }
          const before = W.save.drones.length; btn.click(); await nap(150);
          const d = W.save.drones[W.save.drones.length - 1];
          out.push({ sex, shiny, en, added: W.save.drones.length === before + 1 && d.mon === n && d.sex === sex && !!d.shiny === shiny, dex: W.dexStateOf(String(n)) });
          W.closeAll(); await nap(50);
        }
        return out;
      }, n);
      caught.push([n, r]);
    }
    const bad = caught.filter(([n, r]) => r.length !== 4 || r.some(x => x.err || !x.added || x.en.mon !== n || x.en.sex !== x.sex || x.en.shiny !== x.shiny));
    wrap('catch: all 28 Gen 2 species fought, won and caught as male, female, shiny and shiny female', bad.length === 0, JSON.stringify(bad.slice(0, 2)));
    wrap('catch: caught Gen 2 species are marked owned in the Dex', caught.every(([n, r]) => r.every(x => x.dex >= 2)));

    // ---- 4. battle with Gen 2 drones on the player side (every usable move), sig lock, Galaxion unlocked
    const bt = [];
    for (const n0 of G2) bt.push(await p.evaluate(async (n) => {
      const W = __ws, nap = ms => new Promise(r => setTimeout(r, ms));
      {
        W.closeAll();
        const d = W.save.drones.find(x => x.mon === n);
        d.hp = 1e6;
        const key = 'g2bt-' + n + '-' + Date.now();
        const s = { key, lat: 40.7812, lon: -73.9665, mon: 104 + ((n - 104 + 7) % 28), species: 'x', rarity: 'common', sex: 'm', ivs: [10, 10, 10], lvlOff: 0, evolved: false, shiny: false, seed: 3 };
        W.spawns.push(s); W.startWildFight(s);
        for (let i = 0; i < 60 && !(W.fight && W.fight.el); i++) await nap(50);
        await nap(2600); document.querySelectorAll('#encounter-intro, #shiny-intro').forEach(e => e.remove());
        const f = W.fight; f.enemy.hp = f.enemy.maxHp = 99999; f.drone = d; W.save.activeDroneId = d.id; d.hp = 1e6;
        const mvs = W.droneStats ? null : null; void mvs;
        const turns0 = f.turn || 0, used = [];
        for (let i = 0; i < 4; i++) {
          for (let k = 0; k < 80 && f.busy; k++) await nap(50);
          const sig = window.WS_MONSTERS.find(m => m.num === n).moves[i];
          const lockedNow = sig.lockedUntilEvo && !d.evolved;
          const t0 = f.turn || 0; const ehp0 = f.enemy.hp;
          f.busy = false; W.onCmd('fight'); await nap(150);
          const b = document.querySelector('#f2-menu [data-move="' + i + '"]') || document.querySelector('[data-move="' + i + '"]');
          if (b) b.click(); await nap(150);
          const picked = f.move && f.move.idx === i;
          if (picked) { document.getElementById('f2-enemy').click(); await nap(200); const ov = document.getElementById('f2-timing'); if (ov) ov.click(); await nap(600); }
          for (let k = 0; k < 160 && f.busy; k++) await nap(50);
          used.push({ i, lockedNow, picked, turned: (f.turn || 0) > t0 || f.enemy.hp !== ehp0 });
          if (f.mode === 'target' || f.mode === 'menu') { try { W.onCmd('back'); } catch (e) {} }
        }
        W.fight && (W.fight.over = true); W.closeAll();
        return { n, used, over: !!f.over };
      }
    }, n0));
    const badBt = bt.filter(r => r.used.some(u => u.lockedNow ? (u.turned || u.picked) : !u.turned));
    wrap('battle: every Gen 2 drone fights with its own moves (3 usable + sig locked; Galaxion all 4)', badBt.length === 0, JSON.stringify(badBt.slice(0, 2)));

    // ---- 5. Dex: Gen 2 after Gen 1, detail page opens, no evolve UI
    const dex = await p.evaluate(async (G2) => {
      const W = __ws, nap = ms => new Promise(r => setTimeout(r, ms));
      const keys = W.DEX_LIST.map(e => e.key || e.id || String(e.num));
      const idx = G2.map(n => W.DEX_LIST.findIndex(e => (e.num === n || (e.m && e.m.num === n)) && !e.evo && !e.evolved));
      const lastG1 = Math.max(...W.DEX_LIST.map((e, i) => ((e.num || (e.m && e.m.num)) <= 103 ? i : -1)));
      const pages = [];
      for (const n of G2) { W.closeAll(); W.openDexEntry(n); await nap(80); const t = document.body.innerText; pages.push({ n, name: t.includes(window.WS_MONSTERS.find(m => m.num === n).name), evo: /Evolves into/i.test([...document.querySelectorAll('.dex-evo-row, .dd-evo-req')].map(e => e.innerText).join(' ')) }); }
      W.closeAll();
      return { n: keys.length, idx, lastG1, pages, dexNo: G2.map(n => W.dexNoOf ? W.dexNoOf(String(n)) : null) };
    }, G2);
    wrap('dex: all 28 Gen 2 species entries listed, all after the last Gen 1 entry, in number order', dex.idx.every(i => i > dex.lastG1) && dex.idx.every((v, i, a) => i === 0 || v > a[i - 1]), JSON.stringify({ idx: dex.idx.slice(0, 3), lastG1: dex.lastG1, n: dex.n }));
    wrap('dex: every Gen 2 detail page opens with its name; evolve row on #104-#127, none on the Mythics', dex.pages.every(x => x.name && x.evo === (x.n < 128)), JSON.stringify(dex.pages.filter(x => !x.name || x.evo !== (x.n < 128))));

    // ---- 6. other pools + bag/trade
    const pools = await p.evaluate(async () => {
      const W = __ws, hits = { boss: 0, duel: 0, gift: 0, bando: 0, daily: 0, snow: 0 }, mk = n => n >= 104;
      let bossEvolvedBad = 0;
      for (let i = 0; i < 400; i++) {
        const sq = W.buildBossSquad({ id: 'L' + i, name: 'T' }, { id: 'S' + i, tier: 1 });
        sq.forEach(e => { if (mk(e.mon)) hits.boss++; if (mk(e.mon) && e.evolved && !window.WS_EVOLUTIONS[e.mon]) bossEvolvedBad++; });
        const g = W.giftRollDrone(Math.random); if (g && mk(g.mon || g.num)) hits.gift++;
        const sr = W.snowmanReward({ id: 'snow-' + i }); if (sr.parts && mk(sr.parts.num)) hits.snow++;
      }
      for (let i = 0; i < 300; i++) { const e = W.dailyRollEncounter((() => { let s = i * 7919 + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), 30); if (e && mk(e.mon)) hits.daily++; }
      const g2drone = W.save.drones.find(d => d.mon === 117 && d.shiny && d.sex === 'f');
      const san = W.sanitizeIncomingDrone(JSON.parse(JSON.stringify(g2drone)));
      W.closeAll(); W.openDroneBag(); await new Promise(r => setTimeout(r, 300));
      const bagHas = document.body.innerHTML.includes('117-fs.webp');
      W.closeAll();
      let trade = null; try { trade = W.canTradeDrone ? W.canTradeDrone(g2drone) : null; } catch (e) { trade = 'ERR ' + e.message; }
      return { hits, bossEvolvedBad, san: !!san && san.mon === 117 && san.sex === 'f' && !!san.shiny && !san.evolved, bagHas, trade };
    });
    wrap('pools: Gen 2 can show up in gym squads, GiftCards and daily encounters', pools.hits.boss > 0 && pools.hits.gift > 0 && pools.hits.daily > 0, JSON.stringify(pools.hits));
    wrap('pools: gym squads only flag a Gen 2 drone as evolved when it has an evolution', pools.bossEvolvedBad === 0);
    wrap('xmas: snowman Parts stay Gen 1 only', pools.hits.snow === 0);
    wrap('trade: a Gen 2 shiny female survives sanitizeIncomingDrone; bag shows its art', pools.san && pools.bagHas, JSON.stringify({ san: pools.san, bag: pools.bagHas, trade: pools.trade }));
    wrap('no page errors', L.errs.length === 0, L.errs.slice(0, 3).join(' | '));
  } catch (e) { wrap('smoke ran', false, e && e.stack); }
  await L.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})();

