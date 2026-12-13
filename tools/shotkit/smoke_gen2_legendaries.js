// Cosmic Legendaries smoke (#129 Dark Matter, #130 Red Giant, #131 Disasteroid): Mythic-tier ("Legendary") wild drones that go live
// with the rest of Gen 2 (Jan 2). Data (stats / moves inside Gen 1's Mythic ranges, no evolution, sig move unlocked), 4 art files
// each (one shared design: no female / shiny art exists yet), Lv.20 gate + spawn conditions, a wild encounter, Dex entries, and
// the Jan 2 lock (?gen2=0 = same gate as live: no Dex entry, name, art request or spawn). Screenshots: $LEGEND_SHOTS (default
// /tmp/legendaries-shots). Run: cd tools/shotkit && NODE_PATH=/workspace/bag50/node_modules node smoke_gen2_legendaries.js
const { launch, w, check } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const SHOTS = process.env.LEGEND_SHOTS || '/tmp/legendaries-shots';
fs.mkdirSync(SHOTS, { recursive: true });
const NUMS = [129, 130, 131];
(async () => {
  const L = await launch();
  let fails = 0;
  const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
  try {
    let p = await L.open('&lvl=30&gen2=1');
    const data = await p.evaluate(async (NUMS) => {
      const W = __ws, all = window.WS_MONSTERS, by = n => all.find(m => m.num === n), pad = String;
      const g1m = all.filter(m => [15, 99, 100].includes(m.num)), rng = k => [Math.min(...g1m.map(m => m.stats[k])), Math.max(...g1m.map(m => m.stats[k]))];
      const load = u => new Promise(r => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => r(null); i.src = u; });
      const out = { rows: [], badArt: [] };
      for (const n of NUMS) {
        const m = by(n); for (const v of ['m', 'f', 's', 'fs']) { const sz = await load('img/mon/' + n + '-' + v + '.webp'); if (!sz || sz[0] !== 384 || sz[1] !== 384) out.badArt.push(n + v); }
        const slots = m.moves.map(x => x.slot).join(',');
        const maxPow = s => Math.max(...g1m.map(g => g.moves.find(x => x.slot === s).pow));
        out.rows.push({ n, name: m.name, rarity: m.rarity, label: m.rarityLabel, evo: m.evo, noEvoData: !window.WS_EVOLUTIONS[n], slots, sigUnlocked: m.moves.every(x => !x.lockedUntilEvo), sigIdx: m.moves.findIndex(x => x.sig),
          statsOk: ['hp', 'dmg', 'def', 'spd'].every(k => m.stats[k] >= rng(k)[0] && m.stats[k] <= rng(k)[1]), powOk: m.moves.every(x => x.pow <= maxPow(x.slot)),
          inPool: W.MON.some(x => x.num === n), minLvl: W.monMinLvl(m), w: m.spawn.w, srcs: [W.monSrc(n, 'm', false), W.monSrc(n, 'f', true)] });
      }
      const gal = by(128);
      out.galW = gal.spawn.w; out.tier = window.WS_DATA.SPAWN_BALANCE.tiers.mythic;
      // spawn conditions: Dark Matter night only; all three can roll under their boost conditions and (Lv.20 gate) not below
      const ctx = (timeOfDay, weather) => ({ timeOfDay, weather, windy: weather === 'wind', weatherTags: [weather] });
      out.dmNight = W.monWorldWeight(by(129), ctx('night', 'fog')) > 0; out.dmDay = W.monWorldWeight(by(129), ctx('day', 'clear'));
      out.rgDay = W.monWorldWeight(by(130), ctx('day', 'clear')); out.rgNight = W.monWorldWeight(by(130), ctx('night', 'rain'));
      out.dsStorm = W.monWorldWeight(by(131), ctx('night', 'thunderstorm')); out.dsDayClear = W.monWorldWeight(by(131), ctx('day', 'clear'));
      out.galNight = W.monWorldWeight(gal, ctx('night', 'clear'));
      return out;
    }, NUMS);
    const rows = data.rows;
    wrap('data: 3 Legendaries (Mythic tier, "Legendary" label, no evolution, no evolution data), 4 art files each 384x384', rows.length === 3 && rows.every(r => r.rarity === 'mythic' && r.label === 'Legendary' && /does not evolve/.test(r.evo) && r.noEvoData && r.inPool) && data.badArt.length === 0, JSON.stringify(rows.map(r => [r.n, r.name, r.rarity, r.evo]).concat([data.badArt])));
    wrap('data: 4 moves each, all unlocked (like Galaxion), sig = Special 2; stats and move power inside Gen 1 Mythic ranges', rows.every(r => r.slots === 'basic,charged,special1,special2' && r.sigUnlocked && r.sigIdx === 3 && r.statsOk && r.powOk), JSON.stringify(rows.filter(r => !(r.sigUnlocked && r.statsOk && r.powOk))));
    wrap('encounter: Lv.20 pilot gate and the same Mythic spawn weight as Galaxion; art path is img/mon/NNN-*.webp', rows.every(r => r.minLvl === 20 && r.w === data.galW && r.srcs[0] === 'img/mon/' + r.n + '-m.webp' && r.srcs[1] === 'img/mon/' + r.n + '-fs.webp'), JSON.stringify({ lv: rows.map(r => r.minLvl), w: rows.map(r => r.w), galW: data.galW, tier: data.tier }));
    wrap('encounter: Dark Matter night only; Red Giant favours clear days; Disasteroid favours storms (all > 0 under their conditions)', data.dmNight && data.dmDay === 0 && data.rgDay > data.rgNight && data.dsStorm > data.dsDayClear && data.dsDayClear > 0 && data.galNight > 0, JSON.stringify({ dmN: data.dmNight, dmD: data.dmDay, rgD: data.rgDay, rgN: data.rgNight, dsS: data.dsStorm, dsC: data.dsDayClear }));
    await p.close();

    // below Lv.20 they never appear in a pilot's world pool
    p = await L.open('&gen2=1');
    const low = await p.evaluate(() => { const W = __ws; W.save.level = 12; return [129, 130, 131].map(n => ({ n, gated: W.monMinLvl(window.WS_MONSTERS.find(m => m.num === n)) > W.save.level, lvl: W.save.level })); });
    wrap('encounter: a Lv.12 pilot is below the Lv.20 gate for all three', low.every(x => x.gated), JSON.stringify(low));
    await p.close();

    // ---------- Dex entries + a wild encounter screen per Legendary (screenshots, Gen 2 unlocked)
    p = await L.open('&lvl=30&gen2=1');
    for (const n of NUMS) {
      await p.evaluate((n) => { const S = __ws.save; S.dex[String(n)] = 2; __ws.closeAll(); __ws.openDexEntry(String(n)); }, n);
      await w(900); await p.evaluate(() => document.querySelectorAll('#toasts .toast').forEach(t => t.remove()));
      await p.screenshot({ path: path.join(SHOTS, 'dex_' + n + '.png') });
    }
    const enc = [];
    for (const n of NUMS) {
      const r = await p.evaluate(async (n) => {
        const W = __ws, nap = ms => new Promise(r => setTimeout(r, ms)); W.closeAll();
        const m = window.WS_MONSTERS.find(x => x.num === n);
        const s = { key: 'leg-' + n + '-' + Date.now(), lat: 40.7812, lon: -73.9665, mon: n, species: m.name, rarity: 'mythic', sex: 'm', ivs: [12, 12, 12], lvlOff: 0, evolved: false, shiny: false, seed: 5 };
        W.spawns.push(s); W.startWildFight(s);
        for (let i = 0; i < 60 && !(W.fight && W.fight.el); i++) await nap(50);
        await nap(2700); document.querySelectorAll('#encounter-intro, #shiny-intro').forEach(e => e.remove());
        const f = W.fight; const t = document.body.innerText;
        return { n, enemy: f && f.enemy && f.enemy.mon, rarity: f && f.enemy && f.enemy.rarity, name: t.includes(m.name), legendary: /Legendary/i.test(t), moves: f && f.enemy && W.movesFor(f.enemy).length };
      }, n);
      enc.push(r);
      await p.evaluate(() => document.querySelectorAll('#toasts .toast').forEach(t => t.remove()));
      await p.screenshot({ path: path.join(SHOTS, 'encounter_' + n + '.png') });
      await p.evaluate(() => { try { __ws.endFightFlee(true); } catch (e) { } __ws.closeAll(); }); await w(400);
    }
    wrap('encounter: a wild Dark Matter / Red Giant / Disasteroid fight starts as a Legendary with 4 moves', enc.every(e => e.enemy === e.n && e.rarity === 'mythic' && e.name && e.moves === 4), JSON.stringify(enc));
    await p.close();

    // ---------- locked (same gate as live): nothing shows
    const reqs = [];
    p = await L.open('&lvl=30&gen2=0');
    p.on('request', r => reqs.push(r.url()));
    const locked = await p.evaluate(async (NUMS) => {
      const W = __ws, S = W.save, nap = ms => new Promise(r => setTimeout(r, ms)), names = ['Dark Matter', 'Red Giant', 'Disasteroid'];
      for (const n of NUMS) { S.dex[String(n)] = 2; S.drones.push(W.makeMonDrone(n, { id: 'leg-' + n, rarity: 'mythic', sex: 'm', ivs: [14, 14, 14] })); }
      W.syncGen2(); W.persist();
      const re = new RegExp('\\b(' + names.join('|') + ')\\b'), hits = [];
      const scan = l => { const t = document.body.innerText, h = document.documentElement.outerHTML.replace(/<script[\s\S]*?<\/script>/g, ''); const m = re.exec(t) || re.exec(h); if (m) hits.push(l + ':' + m[0]); if (/img\/mon\/1(29|3[01])-/.test(h)) hits.push(l + ':img'); };
      const open = async (l, fn, ms = 150) => { try { W.closeAll(); await fn(); await nap(ms); scan(l); } catch (e) { hits.push(l + ' ERR ' + e.message); } };
      const list = W.visibleDexList();
      await open('bag', () => W.openDroneBag(), 500); await open('journal', () => W.openJournal(), 500);
      for (const e of list) await open('dex ' + e.key, () => W.openDexEntry(e.key), 15);
      for (const k of ['129', '130', '131']) await open('dex direct ' + k, () => W.openDexEntry(k), 120);
      let spawned = 0; for (let i = 0; i < 4; i++) { try { W.computeSpawns(); } catch (e) { } spawned += W.spawns.filter(s => s.mon >= 129 && s.mon <= 131).length; await nap(100); }
      W.closeAll();
      return { live: W.gen2Live, dexN: list.filter(e => e.num >= 129).length, pool: W.MON_POOL.some(m => m.num >= 129), hidden: NUMS.every(n => W.gen2Hidden(n)), hits: hits.slice(0, 6), spawned };
    }, NUMS);
    wrap('locked: Gen 2 off; no Legendary Dex entry, roll-pool entry or spawn; gen2Hidden() true', locked.live === false && locked.dexN === 0 && !locked.pool && locked.hidden && locked.spawned === 0, JSON.stringify(locked));
    wrap('locked: no Legendary name or art anywhere in the Bag, Journal, every Dex entry or direct Dex opens', locked.hits.length === 0, JSON.stringify(locked.hits));
    const legReq = reqs.filter(u => /img\/mon\/1(29|3[01])-/.test(u));
    wrap('locked: no Legendary art requested over the network', legReq.length === 0, legReq.slice(0, 3).join(' '));
    wrap('no page errors', L.errs.length === 0, L.errs.slice(0, 3).join(' | '));
  } catch (e) { console.log('FAIL  crashed: ' + (e && e.stack || e)); fails++; }
  finally { await L.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();

