// Field Gauntlet smoke (pt898u): entry cost (1 Prop Set) at a Community Field, 3 runs a day, HP carries over between fights,
// rounds get harder (round 5 = Field Champion squad at your level + 5 with the boss AI), the between-rounds pick, cash out,
// the round 3 checkpoint (half the pot banked), losing forfeits the unbanked pot, and the full-clear rewards (2 Prop Sets,
// rare roll, first-clear Whoop Champ Snapback). Old saves (no save.gauntlet) are safe.
// Run: NODE_PATH=/workspace/bag50/node_modules node tools/shotkit/smoke_gauntlet.js
const path = require('path'), fs = require('fs');
const { launch, w, check } = require('./xmas_smoke_lib');
const OUT = process.env.GAUNTLET_SHOTS || path.resolve(__dirname, '../../notes/gauntlet');
fs.mkdirSync(OUT, { recursive: true });
const shot = (p, n) => p.screenshot({ path: path.join(OUT, n + '.png') });

(async () => {
  const L = await launch();
  let p = null;
  for (let i = 0; i < 3 && !p; i++) { try { p = await L.open(''); } catch (e) { if (i === 2) throw e; } }   // busy machines: retry the first load
  const ws = (fn, ...a) => p.evaluate(fn, ...a);
  await ws(() => {
    window.__field = __ws.spots.find(x => x.kind === 'battle');
    const s = __ws.save;
    s.items.props = 10;
    // a healthy 3-drone team so the fights can run
    s.drones.forEach(d => { d.hp = __ws.droneStats(d).maxHp; });
    s.battleTeam = s.drones.slice(0, 3).map(d => d.id);
    window.__win = () => { __ws.fight.enemy.hp = 0; __ws.winFight(); };
    window.__clean = () => document.querySelectorAll('#encounter-intro, #shiny-intro, .lvlup, .level-up').forEach(e => e.remove());
  });
  check('setup: a Community Field (Battle Ground) exists on the map', await ws(() => !!window.__field));

  // ---- 0. old save: no save.gauntlet at all, or junk, is filled in safely
  const old = await ws(() => {
    const s = __ws.save; delete s.gauntlet;
    const a = __ws.gauntletState();
    s.gauntlet = 'junk'; const b = __ws.gauntletState();
    s.gauntlet = { runs: 'x', run: { round: 99 } }; const c = __ws.gauntletState();
    const n = __ws.normalizeSave(JSON.parse(JSON.stringify(Object.assign({}, s, { gauntlet: undefined }))));
    return { a: JSON.stringify(a), b: b.runs === 0 && b.run == null, c: c.runs === 0 && c.run === null, n: !!n };
  });
  check('0. old saves (no / junk save.gauntlet) load safely with 0 runs and no run', old.b && old.c && old.n && /"runs":0/.test(old.a), JSON.stringify(old));

  // ---- 1. entry at a Community Field
  await ws(() => { __ws.closeAll(); __ws.openBattleGround(__field); });
  await w(400);
  const btn = await ws(() => { const b = document.getElementById('bg-gauntlet'); return b ? b.innerText : null; });
  check('1a. the Community Field screen has a Field Gauntlet button (1 Prop Set); NPC Duel is still there', /Field Gauntlet/.test(btn || '') && /1 Prop Set/.test(btn || '') && await ws(() => !!document.getElementById('bg-duel')), btn);
  await p.click('#bg-gauntlet');
  await w(500);
  await shot(p, '1-entry');
  const entry = await ws(() => ({ open: !!document.getElementById('gt-enter'), txt: document.getElementById('gt-enter').innerText, left: document.getElementById('gt-left').innerText }));
  check('1b. entry screen shows the cost and 3 of 3 runs left', entry.open && /1 Prop Set/.test(entry.txt) && /3 of 3/.test(entry.left), JSON.stringify(entry));
  const props0 = await ws(() => __ws.save.items.props);
  await p.click('#gt-enter');
  await w(900);
  const f1 = await ws(() => { __clean(); const f = __ws.fight; return { type: f && f.type, round: f && f.gauntletRound, lvl: f && f.enemy.lvl, props: __ws.save.items.props, runs: __ws.gauntletState().runs, phase: __ws.gauntletState().run.phase, base: __ws.gauntletBaseLvl() }; });
  check('1c. entering costs exactly 1 Prop Set, uses 1 run and starts round 1', f1.type === 'gauntlet' && f1.round === 1 && f1.props === props0 - 1 && f1.runs === 1 && f1.phase === 'fight', JSON.stringify(f1) + ' props0=' + props0);

  // ---- 2. HP carryover + round 1 win -> pick
  const hpSet = await ws(() => { const d = __ws.fight.drone; d.hp = Math.round(__ws.droneStats(d).maxHp * 0.4); return { id: d.id, hp: __ws.droneStats(d).hp }; });
  await ws(() => __win());
  await w(700);
  const afterR1 = await ws((id) => { const d = __ws.save.drones.find(x => x.id === id); const st = __ws.gauntletState(); return { hp: __ws.droneStats(d).hp, pick: !!document.getElementById('gauntlet-pick'), pot: st.run.pot, phase: st.run.phase, fight: !!__ws.fight }; }, hpSet.id);
  check('2a. round 1 win: no heal (HP carries over), pot = 100 XP / $H 80, pick screen opens', afterR1.hp === hpSet.hp && afterR1.pick && afterR1.pot.xp === 100 && afterR1.pot.bux === 80 && afterR1.phase === 'pick' && !afterR1.fight, JSON.stringify(afterR1) + ' set=' + hpSet.hp);
  await shot(p, '2-between-rounds-pick');
  const glue0 = await ws(() => __ws.save.items.glue || 0);
  await p.click('[data-gt-pick="glue"]');
  await w(500);
  const cashUi = await ws(() => ({ cash: !!document.getElementById('gt-cash'), next: (document.getElementById('gt-next') || {}).innerText, glue: __ws.save.items.glue || 0, phase: __ws.gauntletState().run.phase }));
  check('2b. picking the Glue adds 1 E6000 Glue and shows the cash-out prompt', cashUi.cash && cashUi.glue === glue0 + 1 && cashUi.phase === 'cash' && /Round 2/.test(cashUi.next), JSON.stringify(cashUi));
  await shot(p, '3-cash-out-prompt');
  await p.click('#gt-next');
  await w(900);
  const f2 = await ws((id) => { __clean(); const f = __ws.fight; const d = __ws.save.drones.find(x => x.id === id); return { round: f && f.gauntletRound, lvl: f && f.enemy.lvl, hp: f && f.enemy.maxHp, myHp: __ws.droneStats(d).hp }; }, hpSet.id);
  check('2c. keep going: round 2 starts and your whoop still has the HP it ended round 1 with', f2.round === 2 && f2.myHp === hpSet.hp, JSON.stringify(f2));

  // ---- 3. scaling
  const sc = await ws(() => {
    const run = __ws.gauntletState().run, base = __ws.gauntletBaseLvl();
    const foes = [1, 2, 3, 4].map(r => { const e = __ws.gauntletFoe(run, r).enemy; return { r, off: e.lvl - base, rarity: e.rarity, maxHp: e.maxHp, dmg: e.dmg }; });
    const ch = __ws.gauntletChampion(run);
    return { base, foes, champ: ch.squad.map(e => ({ off: e.lvl - base, maxHp: e.maxHp, name: e.name })) };
  });
  const offs = sc.foes.map(x => x.off).join(','), champOffs = sc.champ.map(x => x.off).join(',');
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  check('3a. rounds 1-4 are your level +0/+1/+2/+3 (uncommon, uncommon, rare, rare)', offs === '0,1,2,3' && sc.foes.map(x => x.rarity).join(',') === 'uncommon,uncommon,rare,rare', JSON.stringify(sc.foes));
  check('3b. round 5 is a 3-drone Field Champion squad built around your level + 5 (+4/+5/+7)', champOffs === '4,5,7' && sc.champ.length === 3, JSON.stringify(sc.champ));
  check('3c. the champion squad is tougher than the round 4 foe', avg(sc.champ.map(x => x.maxHp)) > sc.foes[3].maxHp, JSON.stringify(sc));
  // ---- 4. round 2 win -> pot pick grows +25%, then round 3 win -> checkpoint banks half
  await ws(() => __win()); await w(700);
  const potPick = await ws(() => { const r0 = JSON.stringify(__ws.gauntletState().run.pot); document.querySelector('[data-gt-pick="pot"]').click(); return { before: JSON.parse(r0), after: __ws.gauntletState().run.pot }; });
  check('4a. "Bigger Pot" grows the pot by 25% (250 XP / $H 200 -> 313 / 250)', potPick.before.xp === 250 && potPick.after.xp === 313 && potPick.after.bux === 250, JSON.stringify(potPick));
  await w(400);
  await ws(() => document.getElementById('gt-next').click()); await w(900);
  const pre3 = await ws(() => ({ bux: __ws.save.bux, round: __ws.fight.gauntletRound, pot: __ws.gauntletState().run.pot }));
  await ws(() => { __clean(); __win(); }); await w(700);
  const cp = await ws(() => { const st = __ws.gauntletState(); return { bux: __ws.save.bux, pot: st.run.pot, banked: st.run.banked, ui: !!document.getElementById('gt-checkpoint') }; });
  const potAt3 = { xp: pre3.pot.xp + 200, bux: pre3.pot.bux + 160 };
  check('4b. clearing round 3 banks half the pot right away (checkpoint)', pre3.round === 3 && cp.bux - pre3.bux === Math.floor(potAt3.bux / 2) && cp.pot.bux === potAt3.bux - Math.floor(potAt3.bux / 2) && cp.banked.bux === Math.floor(potAt3.bux / 2) && cp.ui, JSON.stringify({ pre3, cp, potAt3 }));

  // ---- 5. loss in round 4 forfeits the unbanked pot (banked part kept)
  await ws(() => document.querySelector('[data-gt-pick="lipo"]').click()); await w(400);
  await ws(() => document.getElementById('gt-next').click()); await w(900);
  const pre4 = await ws(() => ({ bux: __ws.save.bux, xp: __ws.save.xp, lvl: __ws.save.level, round: __ws.fight.gauntletRound, pot: __ws.gauntletState().run.pot }));
  await ws(() => { __clean(); __ws.loseFight(); }); await w(900);
  const lost = await ws(() => ({ bux: __ws.save.bux, xp: __ws.save.xp, lvl: __ws.save.level, run: __ws.gauntletState().run, end: __ws.gauntletState().lastEnd }));
  check('5. losing round 4 ends the run and pays nothing more (unbanked pot gone, banked kept)', pre4.round === 4 && lost.run === null && lost.end === 'lost' && lost.bux === pre4.bux && lost.xp === pre4.xp && lost.lvl === pre4.lvl, JSON.stringify({ pre4, lost }));
  await ws(() => { const b = document.getElementById('cont-btn'); if (b) b.click(); }); await w(400);
  await ws(() => __ws.closeAll());

  // ---- 6. cash out after round 1 (run 2)
  await ws(() => __ws.save.drones.forEach(d => { d.hp = __ws.droneStats(d).maxHp; }));
  const r2 = await ws(() => { __ws.closeAll(); const ok = __ws.startGauntlet(__field); return { ok, runs: __ws.gauntletState().runs }; });
  await w(900);
  await ws(() => { __clean(); __win(); }); await w(700);
  await ws(() => document.querySelector('[data-gt-pick="pot"]').click()); await w(300);
  const preCash = await ws(() => ({ bux: __ws.save.bux, pot: __ws.gauntletState().run.pot }));
  await ws(() => document.getElementById('gt-cash').click()); await w(400);
  const cashed = await ws(() => ({ bux: __ws.save.bux, run: __ws.gauntletState().run, end: __ws.gauntletState().lastEnd }));
  check('6. cash out banks the whole pot ($H ' + preCash.pot.bux + ') and ends the run', r2.ok && r2.runs === 2 && cashed.bux - preCash.bux === preCash.pot.bux && preCash.pot.bux === 100 && cashed.run === null && cashed.end === 'cashed', JSON.stringify({ preCash, cashed }));

  // ---- 7. full clear (run 3): 2 Prop Sets back, rare item (forced), first-clear outfit stays OFF
  await ws(() => { __ws.save.drones.forEach(d => { d.hp = __ws.droneStats(d).maxHp; }); WS_DATA.GAUNTLET.__rc = WS_DATA.GAUNTLET.clearRareChance; __ws.save.journal.streak = 10; __ws.save.journal.streakHeatPaid = 5; /* Streak Heat milestones already paid, so its Prop Set can't muddy the count */ WS_DATA.GAUNTLET.clearRareChance = 1; });
  const before7 = await ws(() => ({ props: __ws.save.items.props, sw: __ws.save.items.sciencewall || 0, st: __ws.save.items.stick || 0, bux: __ws.save.bux, owned: (__ws.save.ownedClothes || []).length }));
  await ws(() => { __ws.closeAll(); __ws.startGauntlet(__field); }); await w(900);
  let champ = null;
  for (let r = 1; r <= 5; r++) {
    const info = await ws(() => { __clean(); const f = __ws.fight; return f ? { round: f.gauntletRound, bossAi: !!f.bossAi, team: f.enemyTeam ? f.enemyTeam.length : 0 } : null; });
    if (r === 5) champ = info;
    await ws(() => __win()); await w(700);
    if (r < 5) { await ws(() => document.querySelector('[data-gt-pick="glue"]').click()); await w(300); await ws(() => document.getElementById('gt-next').click()); await w(900); }
  }
  check('7a. round 5 is the Field Champion: 3-drone squad with the boss AI', champ && champ.round === 5 && champ.bossAi && champ.team === 3, JSON.stringify(champ));
  await w(500);
  await shot(p, '4-clear');
  const clr = await ws((b) => { const s = __ws.save, st = __ws.gauntletState(); return { props: s.items.props - b.props, rare: (s.items.sciencewall || 0) - b.sw + (s.items.stick || 0) - b.st, screen: !!document.getElementById('gauntlet-clear'), clears: st.clears, first: !!st.firstClearAt, owed: st.outfitOwed, owned: (s.ownedClothes || []).length - b.owned, runs: st.runs, run: st.run, bux: s.bux - b.bux }; }, before7);
  // run 3 cost 1 Prop Set, the clear gives 2 back -> net +1
  check('7b. full clear: 2 Prop Sets back (net +1 after the entry), clear screen shown, run ended', clr.props === 1 && clr.screen && clr.run === null && clr.clears === 1, JSON.stringify(clr));
  check('7c. the rare roll gives a Science Wall or Stick Time (forced to 100% here; live chance 10%)', clr.rare === 1, JSON.stringify(clr));
  check('7d. first clear grants the Whoop Champ Snapback (hat:whoop_champ_snapback) right away', clr.first && clr.owed === false && clr.owned === 1 && await ws(() => __ws.save.ownedClothes.includes('hat:whoop_champ_snapback')), JSON.stringify(clr));
  const potTotal = await ws(() => WS_DATA.GAUNTLET.pots.reduce((a, p) => a + p.bux, 0));
  check('7e. over the whole run (round 3 checkpoint + the clear) the full pot is paid', clr.bux === potTotal, 'bux=' + clr.bux + ' total=' + potTotal);
  const grant = await ws(() => {
    const s = __ws.save, k = 'hat:whoop_champ_snapback';
    s.ownedClothes = s.ownedClothes.filter(x => x !== k);
    __ws.gauntletState().outfitOwed = true;            // an older save that cleared while the piece was still OFF
    __ws.updateHud();
    const owned = s.ownedClothes.includes(k), owed = __ws.gauntletState().outfitOwed;
    const norm = __ws.normalizeSave(JSON.parse(JSON.stringify(s))).ownedClothes.includes(k);
    return { owned, owed, norm };
  });
  check('7f. a save with outfitOwed gets the hat handed over (and it survives normalizeSave)', grant.owned && grant.owed === false && grant.norm, JSON.stringify(grant));
  const shop = await ws(() => {
    const cat = WS_DATA.CLOTHES_CATALOG.find(c => c.key === 'hat:whoop_champ_snapback');
    const inStores = __ws.spots.filter(x => x.kind === 'shop' || x.kind === 'merch').slice(0, 30).some(sp => { try { return JSON.stringify(__ws.shopInventory(sp)).includes('whoop_champ_snapback'); } catch (e) { return false; } });
    return { cat: !!cat && cat.reward === true && cat.price === 0, inStores, enabled: WS_DATA.GAUNTLET.outfit.enabled, hat: (WS_PLAYER.HATS || []).some(h => h.id === 'whoop_champ_snapback') };
  });
  check('7g. the hat is in the catalog (reward-only, never stocked in stores) and in the hat list; reward is ON', shop.cat && !shop.inStores && shop.enabled && shop.hat, JSON.stringify(shop));
  await ws(() => { const s = __ws.save; if (!s.avatar) s.avatar = WS_PLAYER.randomAvatar('m', s.ownedClothes, s.cosmetics); s.avatar.hat = 'whoop_champ_snapback'; __ws.closeAll(); __ws.openWardrobe({ clothCat: 'hat' }); });
  await w(1500);
  await shot(p, '5-hat-on-character');
  const worn = await ws(() => /whoop_champ_snapback/.test(document.body.innerHTML) && [...document.querySelectorAll('img')].filter(i => /hat_whoop_champ_snapback/.test(i.src)).every(i => i.complete && i.naturalWidth > 0));
  check('7h. the wardrobe draws the pilot wearing the Whoop Champ Snapback, and its tile icon loads', worn, String(worn));
  await ws(() => __ws.closeAll());
  await ws(() => { WS_DATA.GAUNTLET.clearRareChance = WS_DATA.GAUNTLET.__rc; __ws.closeAll(); });

  // ---- 8. 3 runs a day
  const lim = await ws(() => { const props = __ws.save.items.props; const ok = __ws.startGauntlet(__field); return { ok, left: __ws.gauntletRunsLeft(), props: __ws.save.items.props - props, fight: !!__ws.fight }; });
  await ws(() => { __ws.closeAll(); __ws.openBattleGround(__field); }); await w(300);
  await ws(() => document.getElementById('bg-gauntlet').click()); await w(400);
  const limUi = await ws(() => ({ dis: document.getElementById('gt-enter').disabled, left: document.getElementById('gt-left').innerText }));
  check('8a. a 4th run the same day is refused (no Prop Set taken), Enter is disabled', lim.ok === false && lim.left === 0 && lim.props === 0 && !lim.fight && limUi.dis && /0 of 3/.test(limUi.left), JSON.stringify({ lim, limUi }));
  const nd = await ws(() => { const st = __ws.gauntletState(); st.day = '2000-01-01'; return __ws.gauntletRunsLeft(); });
  check('8b. the next day the runs reset to 3', nd === 3, String(nd));
  const back = await ws(() => { const st = __ws.gauntletState(); st.day = '2999-01-01'; st.runs = 3; return __ws.gauntletRunsLeft(); });
  check('8c. a clock set back never re-opens runs', back === 0, String(back));
  await ws(() => { const st = __ws.gauntletState(); st.day = ''; st.runs = 0; __ws.closeAll(); });

  // ---- 9. no Prop Set = no entry; app closed mid-fight = run lost
  const np = await ws(() => { const s = __ws.save, k = s.items.props; s.items.props = 0; const ok = __ws.startGauntlet(__field); const r = { ok, run: __ws.gauntletState().run, runs: __ws.gauntletState().runs }; s.items.props = k; return r; });
  check('9a. with 0 Prop Sets the Gauntlet cannot be entered (no run used)', np.ok === false && np.run === null && np.runs === 0, JSON.stringify(np));
  const cut = await ws(() => { const st = __ws.gauntletState(); st.run = { id: 'x', spotId: 'x', round: 2, phase: 'fight', pot: { xp: 100, bux: 80 }, banked: { xp: 0, bux: 0 } }; const s2 = __ws.gauntletState(); return { run: s2.run, end: s2.lastEnd }; });
  check('9b. a run whose fight was cut off (app closed) counts as lost on next open', cut.run === null && cut.end === 'lost', JSON.stringify(cut));
  const resume = await ws(() => { const st = __ws.gauntletState(); st.run = { id: 'y', spotId: __field.id, spotLabel: 'x', tier: 1, round: 2, phase: 'cash', pot: { xp: 250, bux: 200 }, banked: { xp: 0, bux: 0 } }; __ws.closeAll(); __ws.openBattleGround(__field); const t = document.getElementById('bg-gauntlet').innerText; document.getElementById('bg-gauntlet').click(); const r = { t, cash: !!document.getElementById('gt-cash') }; st.run = null; __ws.closeAll(); return r; });
  check('9c. a paused run (screen closed between rounds) resumes from the Community Field', /continue run/.test(resume.t) && resume.cash, JSON.stringify(resume));

  check('no page errors', L.errs.length === 0, L.errs.slice(0, 3).join(' | '));
  await L.close();
})().catch(e => { console.log('FAIL  crashed: ' + (e && e.stack || e)); process.exit(1); });
