// Gen 2 evolutions smoke (#104-#127): 24 evolution lines (m/f/s/fs art = 96 files, 384x384), names/links/evo strings, Gen 1 rule
// (Pilot Lv.15 + 100 Parts, stats x1.3, Special 2 unlocks as a MAX move), own Dex entries after each base, and the Jan 2 lock:
// with Gen 2 locked (?gen2=0, same gate as live) nothing about the evolutions shows (no Dex entry, no name, no art request),
// with ?gen2=1 (test builds only) they all show. Screenshots go to $GEN2_EVO_SHOTS (default /tmp/gen2-evo-shots).
// Run: cd tools/shotkit && NODE_PATH=/workspace/bag50/node_modules node smoke_gen2_evolutions.js
const { launch, w, check } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const SHOTS = process.env.GEN2_EVO_SHOTS || '/tmp/gen2-evo-shots';
fs.mkdirSync(SHOTS, { recursive: true });
const NUMS = Array.from({ length: 24 }, (_, i) => 104 + i);
const HOVER = [104, 108, 120, 125];
(async () => {
  const L = await launch();
  let fails = 0;
  const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
  try {
    // ---------- 1. Gen 2 unlocked (test override)
    let p = await L.open('&lvl=30&gen2=1');
    const data = await p.evaluate(async (NUMS) => {
      const W = __ws, E = window.WS_EVOLUTIONS, all = window.WS_MONSTERS, pad = n => String(n).padStart(3, '0');
      const load = u => new Promise(r => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => r(null); i.src = u; });
      const badArt = []; let artN = 0;
      for (const n of NUMS) for (const v of ['m', 'f', 's', 'fs']) { const sz = await load('img/evo/' + pad(n) + '-' + v + '.webp'); artN++; if (!sz || sz[0] !== 384 || sz[1] !== 384) badArt.push(n + v); }
      const names = NUMS.map(n => E[n] && E[n].name);
      return { artN, badArt, has: NUMS.every(n => E[n]), no128: !E[128], names, uniq: new Set(names).size === 24, noDigits: names.every(x => x && !/\d/.test(x)),
        baseOk: NUMS.every(n => E[n] && E[n].base === all.find(m => m.num === n).name),
        evoStr: NUMS.every(n => all.find(m => m.num === n).evo === 'Evolves into ' + E[n].name), galax: all.find(m => m.num === 128).evo,
        hover: NUMS.filter(n => !E[n].grounded), gen1n: Object.keys(E).filter(k => k < 104).length,
        descOk: NUMS.every(n => E[n].creature && E[n].desc && E[n].desc.includes(all.find(m => m.num === n).name)),
        srcs: NUMS.every(n => W.monSrcOf({ mon: n, sex: 'm', shiny: false, evolved: true }) === 'img/evo/' + pad(n) + '-m.webp' && W.monSrcOf({ mon: n, sex: 'f', shiny: false, evolved: true }) === 'img/evo/' + pad(n) + '-f.webp' &&
          W.monSrcOf({ mon: n, sex: 'm', shiny: true, evolved: true }) === 'img/evo/' + pad(n) + '-s.webp' && W.monSrcOf({ mon: n, sex: 'f', shiny: true, evolved: true }) === 'img/evo/' + pad(n) + '-fs.webp') };
    }, NUMS);
    wrap('data: 24 Gen 2 evolutions (104-127, none for Galaxion), 96 art files 384x384, unique names without numbers, base links + evo strings', data.has && data.no128 && data.artN === 96 && data.badArt.length === 0 && data.uniq && data.noDigits && data.baseOk && data.evoStr && /does not evolve/.test(data.galax) && data.descOk && data.gen1n === 97, JSON.stringify(data).slice(0, 500));
    wrap('data: hovering vs grounded matches the designs', JSON.stringify(data.hover) === JSON.stringify(HOVER) && data.srcs, JSON.stringify(data.hover));

    // ---------- 2. rule, stats, MAX move for every line (state evolve) + a real evolveDrone on three
    const rule = await p.evaluate(async (NUMS) => {
      const W = __ws, S = W.save, out = { rows: [], need: window.WS_DATA.EVOLUTION.parts, minLvl: window.WS_DATA.EVOLUTION.minLevel };
      S.level = 16; S.parts = S.parts || {};
      for (const n of NUMS) {
        const d = W.makeMonDrone(n, { id: 'ev-' + n, sex: n % 2 ? 'f' : 'm', rarity: 'common', ivs: [10, 10, 10] }); S.drones.push(d);
        S.parts[n] = 99; const s99 = W.evolveStatus(d);
        S.level = 10; S.parts[n] = 100; const low = W.evolveStatus(d);
        S.level = 16; const ok = W.evolveStatus(d);
        const b = W.droneStats(d), mvB = W.movesFor(d)[3];
        d.evolved = true; const a = W.droneStats(d), mvA = W.movesFor(d)[3];
        out.rows.push({ n, s99: s99.ok, low: low.ok && false, lowWhy: /Lv\.15/.test(low.why), ok: ok.ok, hp: a.maxHp / b.maxHp, dmg: a.dmg / b.dmg, def: a.def / b.def, lockedB: !!mvB.locked, lockedA: !!mvA.locked, max: /MAX$/.test(mvA.name), pow: mvA.pow, powB: mvB.pow, label: W.speciesLabel(d) });
        d.evolved = false;
      }
      // real evolve on three lines
      const real = [];
      for (const n of [104, 116, 127]) {
        const S2 = W.save, d = W.makeMonDrone(n, { id: 'rv-' + n, sex: 'm', rarity: 'common', ivs: [10, 10, 10] }); S2.drones.push(d); d.name = window.WS_MONSTERS.find(m => m.num === n).name; S2.parts[n] = 100; S2.level = 16;
        const nm = window.WS_EVOLUTIONS[n].name; W.closeAll(); const ok = W.evolveDrone(d);
        for (let i = 0; i < 100 && document.getElementById('evo-anim'); i++) await new Promise(r => setTimeout(r, 150));
        real.push({ n, why: ok ? '' : W.evolveStatus(d).why, ok, evolved: d.evolved, name: d.name === nm, parts: S2.parts[n], dexEvo: !!(S2.dexEvo && S2.dexEvo[n]), swapped: S2 !== W.save, again: W.evolveStatus(d).ok });
      }
      out.real = real; return out;
    }, NUMS);
    const rr = rule.rows;
    wrap('rule: Pilot Lv.15 + ' + rule.need + ' Parts (99 not enough, Lv.10 not enough) for all 24', rule.need === 100 && rule.minLvl === 15 && rr.every(r => !r.s99 && r.lowWhy && r.ok), JSON.stringify(rr.filter(r => r.s99 || !r.lowWhy || !r.ok).slice(0, 2)));
    wrap('stats: evolved HP/DMG/DEF about x1.3 on all 24', rr.every(r => r.hp > 1.25 && r.hp < 1.35 && r.dmg > 1.2 && r.dmg < 1.4 && r.def > 1.2 && r.def < 1.4), JSON.stringify(rr.filter(r => !(r.hp > 1.25 && r.hp < 1.35 && r.dmg > 1.2 && r.def > 1.2)).slice(0, 2)));
    wrap('moves: Special 2 locked until evolution, then a MAX move (pow x1.25, cap 135) on all 24', rr.every(r => r.lockedB && !r.lockedA && r.max && r.pow === Math.min(135, Math.round(r.powB * 1.25))), JSON.stringify(rr.filter(r => !(r.lockedB && !r.lockedA && r.max)).slice(0, 2)));
    wrap('labels: an evolved drone is labelled with the evolved name', rr.every(r => r.label === data.names[r.n - 104]), '');
    wrap('real evolve (#104, #116, #127): one-way, spends 100 Parts, renames, own Dex entry marked', rule.real.every(r => r.ok && r.evolved && r.name && r.parts === 0 && r.dexEvo && !r.again), JSON.stringify(rule.real));

    // ---------- 3. Dex: an evolved entry follows every Gen 2 base; detail pages + evolve row
    const dex = await p.evaluate(async (NUMS) => {
      const W = __ws, nap = ms => new Promise(r => setTimeout(r, ms)), L = W.visibleDexList();
      const order = NUMS.every(n => { const i = L.findIndex(e => e.key === String(n)); return i >= 0 && L[i + 1] && L[i + 1].key === 'e' + n; });
      const n128 = L.findIndex(e => e.key === '128'); const n131 = L.findIndex(e => e.key === '131'); const lastG1 = Math.max(...L.map((e, i) => (e.num <= 103 ? i : -1)));
      const pages = [];
      for (const n of NUMS) { W.save.dex[String(n)] = 2; W.save.dexEvo = W.save.dexEvo || {}; W.save.dexEvo[n] = 2; }
      for (const n of NUMS) {
        W.closeAll(); W.openDexEntry('e' + n); await nap(70); const te = document.body.innerText;
        W.closeAll(); W.openDexEntry(String(n)); await nap(70); const rows = [...document.querySelectorAll('.dex-evo-row')].map(x => x.innerText).join(' ');
        pages.push({ n, evoPage: te.includes(window.WS_EVOLUTIONS[n].name), baseRow: rows.includes(window.WS_EVOLUTIONS[n].name) });
      }
      W.closeAll();
      return { order, n128, n131, last: L.length - 1, lastG1, e128: L.some(e => ['e128', 'e129', 'e130', 'e131'].includes(e.key)), count: L.filter(e => e.num >= 104 && e.evo).length, pages };
    }, NUMS);
    wrap('dex: 24 evolved Gen 2 entries, each right after its base; Galaxion and the 3 Legendaries have none; Gen 1 order untouched', dex.order && dex.count === 24 && !dex.e128 && dex.n128 === dex.last - 3 && dex.n131 === dex.last && dex.lastG1 < dex.n128, JSON.stringify({ o: dex.order, c: dex.count, n128: dex.n128, last: dex.last }));
    wrap('dex: evolved detail pages show the new name; every base page links to its evolution', dex.pages.every(x => x.evoPage && x.baseRow), JSON.stringify(dex.pages.filter(x => !x.evoPage || !x.baseRow).slice(0, 3)));

    // ---------- 4. screenshots: Whoopdex evolved entries for a few lines (+ base page with the evolve row), evolve animation
    for (const n of [104, 110, 116, 122, 127]) {
      await p.evaluate((n) => { const S = __ws.save; S.dex[String(n)] = 2; S.dexEvo = S.dexEvo || {}; S.dexEvo[n] = 2; __ws.closeAll(); __ws.openDexEntry('e' + n); }, n);
      await w(900); await p.evaluate(() => document.querySelectorAll('#toasts .toast').forEach(t => t.remove())); await p.screenshot({ path: path.join(SHOTS, 'dex_evo_' + n + '.png') });
    }
    await p.evaluate(() => { __ws.closeAll(); __ws.openDexEntry('110'); }); await w(800); await p.evaluate(() => document.querySelectorAll('#toasts .toast').forEach(t => t.remove())); await p.screenshot({ path: path.join(SHOTS, 'dex_base_110_evolve_row.png') });
    await p.close();
    for (const st of ['light', 'sil', 'reveal']) {
      p = await L.open('&lvl=30&gen2=1&evofreeze=' + st);
      await p.evaluate(() => { const S = __ws.save; S.level = 16; const d = __ws.makeMonDrone(117, { id: 'anim', sex: 'm', rarity: 'rare' }); d.name = 'Roverly'; S.drones.push(d); S.activeDroneId = d.id; S.parts = S.parts || {}; S.parts[117] = 100; __ws.closeAll(); __ws.evolveDrone(d); });
      await p.waitForFunction(s => { const e = document.getElementById('evo-anim'); return e && e.dataset.stage === s; }, { timeout: 20000 }, st);
      await w(st === 'sil' ? 1700 : 900);
      const info = await p.evaluate(() => { const im = document.querySelector('#evo-anim .evo-img'); return im && im.getAttribute('src'); });
      await p.screenshot({ path: path.join(SHOTS, 'evolve_anim_117_' + st + '.png') });
      if (st !== 'light') wrap('animation (' + st + '): Roverly -> Roverex art swaps in', /img\/evo\/117-m\.webp/.test(info || ''), String(info));
      await p.close();
    }

    // ---------- 5. Gen 2 locked: nothing about the evolutions shows (same gate as live; ?gen2=0 forces it off in test builds)
    const reqs = [];
    p = await L.open('&lvl=30&gen2=0');
    p.on('request', r => reqs.push(r.url()));
    const locked = await p.evaluate(async (NUMS) => {
      const W = __ws, S = W.save, nap = ms => new Promise(r => setTimeout(r, ms)), E = window.WS_EVOLUTIONS;
      const evoNames = NUMS.map(n => E[n].name), baseNames = NUMS.map(n => window.WS_MONSTERS.find(m => m.num === n).name);
      const d = W.makeMonDrone(110, { id: 'g2-evolved', sex: 'm', rarity: 'rare', ivs: [12, 12, 12] }); d.evolved = true; S.drones.push(d);
      for (const n of NUMS) { S.dex[String(n)] = 2; S.dexEvo = S.dexEvo || {}; S.dexEvo[n] = 2; S.parts[n] = 100; }
      S.level = 20; W.syncGen2(); W.persist();
      const re = new RegExp('\\b(' + evoNames.concat(baseNames).join('|') + ')\\b'), hits = [];
      const scan = l => { const t = document.body.innerText, h = document.documentElement.outerHTML.replace(/<script[\s\S]*?<\/script>/g, ''); const m = re.exec(t) || re.exec(h); if (m) hits.push(l + ':' + m[0]); if (/img\/evo\/1(0[4-9]|1\d|2[0-7])-/.test(h)) hits.push(l + ':evo-img'); };
      const open = async (l, fn, ms = 150) => { try { W.closeAll(); await fn(); await nap(ms); scan(l); } catch (e) { hits.push(l + ' ERR ' + e.message); } };
      const list = W.visibleDexList();
      await open('bag', () => W.openDroneBag(), 500); await open('journal', () => W.openJournal(), 500); await open('pilot', () => W.openPilot(), 400);
      for (const e of list) await open('dex ' + e.key, () => W.openDexEntry(e.key), 20);
      for (const k of ['104', 'e104', 'e110', 'e127', '110', '127']) await open('dex direct ' + k, () => W.openDexEntry(k), 120);
      for (const x of S.drones) await open('detail ' + x.id, () => W.openDroneDetail(x), 120);
      W.closeAll(); await nap(500);
      return { live: W.gen2Live, hidden: list.filter(e => e.num >= 104).length, evoEntries: list.filter(e => e.evo && e.num >= 104).length, hits: hits.slice(0, 6), screens: list.length,
        hiddenFn: NUMS.every(n => W.gen2Hidden(n)) };
    }, NUMS);
    wrap('locked: Gen 2 off, no Gen 2 or evolved Dex entry, gen2Hidden() true for all 24', locked.live === false && locked.hidden === 0 && locked.evoEntries === 0 && locked.hiddenFn, JSON.stringify(locked));
    wrap('locked: no evolution name, base name or evolution art anywhere in the Bag, Journal, Pilot, every Dex entry or direct Dex opens', locked.hits.length === 0, JSON.stringify(locked.hits));
    const evoReq = reqs.filter(u => /img\/evo\/1(0[4-9]|1\d|2[0-7])-/.test(u));
    wrap('locked: no Gen 2 evolution art requested over the network', evoReq.length === 0, evoReq.slice(0, 4).join(' '));
    wrap('no page errors', L.errs.length === 0, L.errs.slice(0, 3).join(' | '));
  } catch (e) { console.log('FAIL  crashed: ' + (e && e.stack || e)); fails++; }
  finally { await L.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();





