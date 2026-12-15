// Smoke: evolved WeBleed drones. Evolved variant art (img/evo/NNN-wb{,s,r,rs}.webp) and labels for all 4 WeBleed species x 4 variants,
// the default-name rename on evolve (nicknames stay), the already-evolved fixup, the evolve animation art, normal (non-WeBleed)
// evolutions unchanged, and the NWC gating / Dex numbering staying intact. Bleedwing's evolution entry (#101) is NOT in WS_EVOLUTIONS yet
// (adding it would renumber the Dex); its code paths are exercised here with a test-only stub entry that is removed again.
// Run: cd tools/shotkit && NODE_PATH=<shotkit node_modules> node smoke_webleed_evo.js
const { launch, w, check } = require('./xmas_smoke_lib');
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
(async () => {
  const L = await launch();
  try {
    const p = await L.open('&lvl=30');
    const A = await p.evaluate(async () => {
      const W = __ws, S = W.save, pad = n => String(n).padStart(3, '0'), E = window.WS_EVOLUTIONS;
      const load = u => new Promise(r => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => r(null); i.src = u; });
      const NUMS = [16, 26, 29, 101], VARS = [['', false, false], ['s', true, false], ['r', false, true], ['rs', true, true]];
      const out = { badArt: [], srcBad: [], srcBase: [], labelBad: [], labelBase: [], artN: 0 };
      const NAME = { 16: 'WeBleed Proculord', 26: 'WeBleed Milliarch', 29: 'WeBleed Surgeflare', 101: 'WeBleed Crimsonwing' };
      const BASE = { 16: 'WeBleed Propula', 26: 'WeBleed Milliant', 29: 'WeBleed Surge', 101: 'Bleedwing' };
      for (const n of NUMS) for (const [t] of VARS) { const sz = await load('img/evo/' + pad(n) + '-wb' + t + '.webp'); out.artN++; if (!sz || sz[0] !== 384 || sz[1] !== 384) out.badArt.push(n + t); }
      out.hasEvo = { 16: !!E[16], 26: !!E[26], 29: !!E[29], 101: !!E[101] };
      out.evoNames = { 16: E[16].name, 26: E[26].name, 29: E[29].name };
      // stub entry for #101 (test only; removed again below)
      const stub = n => { if (n === 101) E[101] = { name: 'Crimsonwing', base: 'Bleedwing', grounded: true, creature: 'test', desc: 'test' }; };
      for (const n of NUMS) {
        if (n === 101) {
          // without an evolution entry the art/label for #101 is the base art
          for (const [t, sh, rd] of VARS) { const d = W.makeMonDrone(n, { nwcVariant: true, red: rd, shiny: sh }); d.evolved = true; if (W.monSrcOf(d) !== 'img/mon/101-wb' + t + '.webp') out.srcBase.push(t); }
          const d0 = W.makeMonDrone(101, { nwcVariant: true }); d0.evolved = true; out.base101Label = W.speciesLabel(d0);
          stub(101);
        }
        for (const [t, sh, rd] of VARS) {
          const d = W.makeMonDrone(n, { nwcVariant: true, red: rd, shiny: sh }); d.evolved = true;
          if (W.monSrcOf(d) !== 'img/evo/' + pad(n) + '-wb' + t + '.webp') out.srcBad.push(n + t + ':' + W.monSrcOf(d));
          if (W.speciesLabel(d) !== NAME[n]) out.labelBad.push(n + t + ':' + W.speciesLabel(d));
          d.evolved = false;
          if (W.monSrcOf(d) !== 'img/mon/' + pad(n) + '-wb' + t + '.webp') out.srcBase.push(n + t);
          if (W.speciesLabel(d) !== BASE[n]) out.labelBase.push(n + t + ':' + W.speciesLabel(d));
        }
      }
      delete E[101];
      out.stubGone = !E[101];
      return out;
    });
    wrap('art: 16 evolved WeBleed files (4 species x normal/shiny/red/red shiny) exist, 384x384', A.artN === 16 && A.badArt.length === 0, JSON.stringify(A.badArt));
    wrap('evolutions.js: Proculord / Milliarch / Surgeflare entries; #101 has no entry yet (Dex numbering held)', A.hasEvo[16] && A.hasEvo[26] && A.hasEvo[29] && !A.hasEvo[101] && A.evoNames[16] === 'Proculord' && A.evoNames[26] === 'Milliarch' && A.evoNames[29] === 'Surgeflare', JSON.stringify(A));
    wrap('evolved variant drone -> evolved WeBleed art, all 4 species x 4 variants (101 with test stub)', A.srcBad.length === 0, JSON.stringify(A.srcBad));
    wrap('evolved variant drone label: WeBleed Proculord / Milliarch / Surgeflare / Crimsonwing (x4 variants)', A.labelBad.length === 0, JSON.stringify(A.labelBad));
    wrap('base (not evolved) variant art and labels unchanged; #101 without an entry keeps base art', A.srcBase.length === 0 && A.labelBase.length === 0 && A.base101Label === 'Bleedwing', JSON.stringify([A.srcBase, A.labelBase, A.base101Label]));
    wrap('test stub removed again', A.stubGone, '');

    // ---- rename on evolve (+ real animation art), nickname kept, plain species keep the old behaviour
    const B = await p.evaluate(async () => {
      const W = __ws, S = W.save, nap = ms => new Promise(r => setTimeout(r, ms)); S.level = 30; S.parts = S.parts || {};
      const mk = (n, o) => { const d = W.makeMonDrone(n, Object.assign({ id: 'we-' + n + '-' + Math.random().toString(36).slice(2, 6), ivs: [10, 10, 10], rarity: 'common' }, o)); S.drones.push(d); S.parts[n] = 100; return d; };
      const go = async d => { W.closeAll(); const ok = W.evolveDrone(d); const ov = document.getElementById('evo-anim'); const from = ov && ov.querySelector('.evo-img').getAttribute('src'); let swapped = null;
        for (let i = 0; i < 120 && document.getElementById('evo-anim'); i++) { const im = document.querySelector('#evo-anim .evo-img'); if (im && /\/evo\//.test(im.getAttribute('src'))) swapped = im.getAttribute('src'); await nap(100); }
        return { ok, from, swapped, name: d.name, evolved: d.evolved, label: W.speciesLabel(d) }; };
      const r = {};
      r.mil = await go(mk(26, { nwcVariant: true, name: 'WeBleed Milliant' }));
      r.nick = await go(mk(16, { nwcVariant: true, shiny: true, name: 'Count Zippy' }));
      r.surge = await go(mk(29, { nwcVariant: true, red: true, shiny: true, name: 'WeBleed Surge' }));
      r.plainMil = await go(mk(26, { name: 'Milliant' }));
      r.spark = await go(mk(1, { name: 'Spark' }));
      r.sparkNick = await go(mk(1, { name: 'Bolty' }));
      return r;
    });
    wrap('evolve WeBleed Milliant -> renamed "WeBleed Milliarch"; animation goes WeBleed art -> evolved WeBleed art', B.mil.ok && B.mil.name === 'WeBleed Milliarch' && B.mil.from === 'img/mon/026-wb.webp' && B.mil.swapped === 'img/evo/026-wb.webp', JSON.stringify(B.mil));
    wrap('animation keeps shiny / red+shiny: 016 shiny wbs -> evo wbs, 029 red shiny wbrs -> evo wbrs', B.nick.from === 'img/mon/016-wbs.webp' && B.nick.swapped === 'img/evo/016-wbs.webp' && B.surge.from === 'img/mon/029-wbrs.webp' && B.surge.swapped === 'img/evo/029-wbrs.webp', JSON.stringify([B.nick.from, B.nick.swapped, B.surge.from, B.surge.swapped]));
    wrap('custom nickname stays ("Count Zippy"), default WeBleed Surge -> "WeBleed Surgeflare"', B.nick.name === 'Count Zippy' && B.nick.label === 'WeBleed Proculord' && B.surge.name === 'WeBleed Surgeflare', JSON.stringify([B.nick.name, B.surge.name]));
    wrap('non-WeBleed evolutions unchanged: Milliant -> Milliarch (plain art), Spark -> Sparkolt, nickname kept', B.plainMil.name === 'Milliarch' && B.plainMil.swapped === 'img/evo/026-m.webp' && B.plainMil.from === 'img/mon/026-m.webp' && B.spark.name === 'Sparkolt' && B.spark.swapped === 'img/evo/001-m.webp' && B.sparkNick.name === 'Bolty' && B.spark.label === 'Sparkolt', JSON.stringify([B.plainMil, B.spark, B.sparkNick]));

    // ---- already-evolved fixup (normalizeSave) + detail page label
    const C = await p.evaluate(async () => {
      const W = __ws, nap = ms => new Promise(r => setTimeout(r, ms));
      const mk = (n, o) => { const d = W.makeMonDrone(n, Object.assign({ id: 'old-' + n + Math.random().toString(36).slice(2, 5), ivs: [10, 10, 10], rarity: 'common' }, o)); d.evolved = true; return d; };
      const ds = [mk(26, { nwcVariant: true, name: 'WeBleed Milliant' }), mk(16, { nwcVariant: true, name: 'My Vamp' }), mk(29, { nwcVariant: true, red: true, shiny: true, name: 'WeBleed Surge' }), mk(26, { name: 'Milliarch' })];
      const s = W.normalizeSave({ drones: JSON.parse(JSON.stringify(ds)) });
      const out = { names: s.drones.map(d => d.name), srcs: s.drones.map(d => W.monSrcOf(d)), labels: s.drones.map(d => W.speciesLabel(d)) };
      // detail page of an already-evolved WeBleed Milliarch shows the evolved art + "Evolved form" label
      W.save.drones.push(ds[0]); W.closeAll(); W.openDroneDetail(ds[0]); await nap(300);
      const t = document.body.innerText, im = [...document.querySelectorAll('#dd-hero-box img, .dd-hero img')].map(i => i.getAttribute('src'));
      out.card = /Evolved form · WeBleed Milliarch/.test(t); out.hero = im; W.closeAll();
      return out;
    });
    wrap('already-evolved drones fixed on load: default name -> evolved WeBleed name, nickname + plain species untouched', JSON.stringify(C.names) === JSON.stringify(['WeBleed Milliarch', 'My Vamp', 'WeBleed Surgeflare', 'Milliarch']), JSON.stringify(C.names));
    wrap('already-evolved variant drones use the evolved WeBleed art; plain evolved unchanged', JSON.stringify(C.srcs) === JSON.stringify(['img/evo/026-wb.webp', 'img/evo/016-wb.webp', 'img/evo/029-wbrs.webp', 'img/evo/026-m.webp']), JSON.stringify(C.srcs));
    wrap('drone detail: "Evolved form · WeBleed Milliarch" label and evolved WeBleed art', C.card && C.hero.some(s => /img\/evo\/026-wb\.webp$/.test(s)), JSON.stringify([C.card, C.hero]));

    // ---- Crimsonwing evolve flow (test-only stub entry): Evolve button logic, cost, stat + MAX move rules, rename; and the gating
    const D = await p.evaluate(async () => {
      const W = __ws, S = W.save, E = window.WS_EVOLUTIONS, EV = window.WS_DATA.EVOLUTION, nap = ms => new Promise(r => setTimeout(r, ms)), o = {};
      const d = W.makeMonDrone(101, { id: 'bw-1', nwcVariant: true, ivs: [10, 10, 10], rarity: 'rare' }); S.drones.push(d);
      o.hiddenNoEntry = W.evolveStatus(d).hidden === true;
      E[101] = { name: 'Crimsonwing', base: 'Bleedwing', grounded: true, creature: 'test', desc: 'test' };
      S.level = 14; S.parts[101] = 100; o.lowLvl = W.evolveStatus(d); S.level = 15; S.parts[101] = 99; o.lowParts = W.evolveStatus(d); S.parts[101] = 100; o.ready = W.evolveStatus(d);
      o.rule = [EV.minLevel, EV.parts];
      { const t = W.makeMonDrone(101, { id: 'bw-stat', nwcVariant: true, ivs: [10, 10, 10], rarity: 'rare' }), s0 = W.droneStats(t); t.evolved = true; const s1 = W.droneStats(t); o.statX = [s1.maxHp / s0.maxHp, s1.dmg / s0.dmg, s1.def / s0.def]; }
      W.closeAll(); const ok = W.evolveDrone(d); for (let i = 0; i < 120 && document.getElementById('evo-anim'); i++) await nap(100);
      o.done = { ok, name: d.name, label: W.speciesLabel(d), src: W.monSrcOf(d), parts: S.parts[101], again: W.evolveStatus(d).ok };
      delete E[101];
      // gating
      const N = window.NWC; o.gate = { hardOff: N.hardOff === true || (window.WS_DATA.NWC_EVENT && window.WS_DATA.NWC_EVENT.hardOff === true), on: !!(N.on && N.on()), entry: !!E[101], e101: W.DEX_LIST.some(x => x.key === 'e101'), len: W.DEX_LIST.length, no102: W.dexNoOf(102), no103: W.dexNoOf(103), no101: W.dexNoOf(101), visible101: W.visibleDexList().some(x => x.num === 101 && !W.save.dex[101]) };
      return o;
    });
    wrap('Bleedwing without an evolution entry: no Evolve button (hidden), as before', D.hiddenNoEntry, '');
    wrap('Crimsonwing flow (stub entry): Pilot Lv.15 + 100 Parts gate, evolves once, spends 100 Parts, renamed "WeBleed Crimsonwing", evolved art', D.lowLvl.ok === false && D.lowParts.ok === false && D.ready.ok === true && D.rule[0] === 15 && D.rule[1] === 100 && D.done.ok && D.done.name === 'WeBleed Crimsonwing' && D.done.label === 'WeBleed Crimsonwing' && D.done.src === 'img/evo/101-wb.webp' && D.done.parts === 0 && !D.done.again, JSON.stringify(D.done));
    wrap('global stat rule holds for Bleedwing: evolved HP/DMG/DEF about x1.3 (its Special 2 is not evolution-locked in monsters.js, so no MAX upgrade: held for Heads)', D.statX.every(x => x > 1.25 && x < 1.35), JSON.stringify(D.statX));
    wrap('gating intact: NWC hardOff stays on, event off, no #101 evolution entry, no e101 Dex entry, Dex numbers unchanged (#101=198, #102=199, #103=200, 252 entries)', D.gate.hardOff && !D.gate.on && !D.gate.entry && !D.gate.e101 && D.gate.len === 252 && D.gate.no101 === 198 && D.gate.no102 === 199 && D.gate.no103 === 200, JSON.stringify(D.gate));

    wrap('no page errors', L.errs.length === 0, L.errs.slice(0, 3).join(' | '));
  } catch (e) { console.log('FAIL  smoke crashed: ' + e.stack); fails++; }
  await L.close();
  console.log(fails ? 'DONE with ' + fails + ' failure(s)' : 'DONE all passed');
  process.exit(fails ? 1 : 0);
})();
