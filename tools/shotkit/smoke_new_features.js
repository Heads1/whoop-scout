// Functional + visual verification for all 5 new features in v1.1.3-test2-b134 on exact built assets/www/
const fs = require('fs');
const path = require('path');
const { launch, check, w } = require('./xmas_smoke_lib');

const OUT = path.resolve(__dirname, '../../shots_b134');
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const L = await launch();
  let fails = 0;
  const pageErrors = [];
  const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };

  try {
    // ?beeper=1: browser-test override so the Beeper Hunt can be exercised while the Xmas snowmen are on
    const p = await L.open('&lvl=35&mockfriends=1&nodemo=0&beeper=1');
    p.on('pageerror', e => pageErrors.push(String(e)));
    await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
    await w(400);

    // ---- 1. Functional: Weekly Crew Challenge
    const rCrew = await p.evaluate(() => {
      const F = __ws.features;
      const ch = F.currentCrewChallenge();
      const b0 = __ws.save.bux;
      F.recordCrewContrib(ch.id, ch.goal);
      const agg1 = F.crewAggregateChallenge();
      const claimed = F.claimCrewChallengeCrate();
      const b1 = __ws.save.bux;
      const agg2 = F.crewAggregateChallenge();
      __ws.closeAll();
      { const rb = document.getElementById('rew-drone-add'); if (rb) rb.click(); }   // take the crate drone
      __ws.closeAll();
      // Reset to nice in-progress state for screenshot
      __ws.save.crew.contrib = Math.min(ch.goal - 12, 42);
      __ws.save.crew.claimedWeek = '';
      return { goal: ch.goal, total: agg1.total, qualified: agg1.qualified, claimed, buxGain: b1 - b0, claimedAfter: agg2.claimed };
    });
    wrap('Weekly Crew Challenge: contrib, qualify, claim Crew Crate (+$H 500)', rCrew.total >= rCrew.goal && rCrew.qualified && rCrew.claimed && rCrew.buxGain === 500 && rCrew.claimedAfter, JSON.stringify(rCrew));

    // ---- 2. Functional: Async Crew Raid Boss
    const rRaid = await p.evaluate(() => {
      const F = __ws.features;
      const before = F.crewAggregateRaid();
      const launched = F.launchCrewRaidRun();
      const inFight = !!(__ws.fight && __ws.fight.type === 'raid');
      if (inFight) {
        __ws.fight.raidDmgDealt = 4180;
        F.finishCrewRaidRun(__ws.fight, false);
      }
      __ws.closeAll();
      const after = F.crewAggregateRaid();
      // Test victory claim
      __ws.save.crew.raidDmg = after.boss.hp;
      const vClaim = F.claimCrewRaidReward();
      __ws.closeAll();
      // Restore realistic mid-week state for screenshot
      __ws.save.crew.raidDmg = 14250;
      __ws.save.crew.raidClaimedWeek = '';
      return { runsBefore: before.runsLeft, launched, inFight, runsAfter: after.runsLeft, dmgLogged: after.totalDmg, vClaim };
    });
    wrap('Async Crew Raid Boss: launch battle, log damage, decrement daily runs, claim Victory Reward', rRaid.launched && rRaid.inFight && rRaid.runsAfter === rRaid.runsBefore - 1 && rRaid.dmgLogged >= 4180 && rRaid.vClaim, JSON.stringify(rRaid));

    // ---- 3. Functional: Drone Mastery + Gold Signature Tune
    const rMastery = await p.evaluate(() => {
      const F = __ws.features;
      const d = __ws.save.drones[0];
      const m = F.ensureDroneMastery(d);
      m.wins = 32; m.buddyMiles = 14.2; m.perfects = 55; m.bossKos = 4; // > 400 pts -> Gold
      const infoGold = F.droneMasteryInfo(d);
      m.tune = 'wider_ring';
      const hasWider = F.droneHasTune(d, 'wider_ring');
      m.tune = 'opening_shield';
      const hasShield = F.droneHasTune(d, 'opening_shield');
      m.wins = 70; m.bossKos = 8;
      const infoAce = F.droneMasteryInfo(d);
      // Set back to Gold for screenshot so Tune picker is active & Ace preview shows progress
      m.wins = 32; m.bossKos = 4; m.tune = 'wider_ring';
      return { goldTier: infoGold.tierId, hasWider, hasShield, aceTier: infoAce.tierId };
    });
    wrap('Drone Mastery: Bronze->Silver->Gold->Ace progression & Signature Tunes', rMastery.goldTier === 'gold' && rMastery.hasWider && rMastery.hasShield && rMastery.aceTier === 'ace', JSON.stringify(rMastery));

    await w(1500);
    await p.evaluate(() => { const r = document.getElementById('dex-reveal'); if (r) r.click(); __ws.closeAll(); });

    // ---- 4. Functional: Fly Spot Passport + Anti-Spoof Gate
    await p.evaluate(() => {
      window.__toastLog = [];
      new MutationObserver(muts => {
        for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1 && n.classList.contains('toast')) window.__toastLog.push(n.textContent);
      }).observe(document.getElementById('toasts'), { childList: true });
    });
    const rPassport = await p.evaluate(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const F = __ws.features;
      const A = __ws.antiSpoof;
      A.resetForTest();
      // Blocked while spoofed
      window.onNativeLocationGuard({ blocked: true, reason: 'mock_provider', mock: true, mismatch: false, mismatchKm: 0, synthetic: false });
      const blockedStamp = F.stampFlySpot({ name: 'Spoofed Park', kind: 'propstop' }, 'spin');
      window.onNativeLocationGuard({ blocked: false, reason: '', mock: false, mismatch: false, mismatchKm: 0, synthetic: false });

      // Legit stamps (6 spots to test Page 1 claim)
      const names = ['Riverside Park', 'Cedar Creek Trail', 'Millbrook Field', 'Pine Hill Park', 'Oakridge Meadow', 'Sunset Ridge'];
      const kinds = ['propstop', 'propstop', 'battle', 'gym', 'propstop', 'battle'];
      __ws.save.passport = { spots: {}, claimedPages: {}, patches: [] };
      { const tb = document.getElementById('toasts'); if (tb) tb.innerHTML = ''; }
      window.__toastLog = [];
      let okAll = true;
      const perStamp = [];
      for (let i = 0; i < names.length; i++) {
        const before = window.__toastLog.length;
        okAll = okAll && F.stampFlySpot({ name: names[i], kind: kinds[i] }, i % 2 ? 'battle' : 'spin');
        await sleep(3200);   // let any toast (including queued ones) show
        perStamp.push(window.__toastLog.slice(before).filter(t => /Passport/i.test(t)));
      }
      const b0 = __ws.save.bux;
      const pageClaimed = F.claimPassportPage(1);
      const b1 = __ws.save.bux;
      // Keep 4 spots for realistic screenshot matching mockup
      delete __ws.save.passport.spots['oakridge meadow'];
      delete __ws.save.passport.spots['sunset ridge'];
      delete __ws.save.passport.claimedPages[1];
      return { blockedStamp, okAll, pageClaimed, buxGain: b1 - b0, perStamp };
    });
    wrap('Fly Spot Passport: anti-spoof gate blocks spoofed stamps, legit stamps & Page 1 reward (+$H 250)', !rPassport.blockedStamp && rPassport.okAll && rPassport.pageClaimed && rPassport.buxGain === 250, JSON.stringify(rPassport));
    {
      const ps = rPassport.perStamp || [];
      const silent = ps.length === 6 && [0, 1, 2, 3, 4].every(i => ps[i].length === 0);
      const milestone = ps.length === 6 && ps[5].length === 1 && /Page 1 complete/.test(ps[5][0]);
      wrap('Fly Spot Passport: spots #1-#5 stamped silently (no popup)', silent, JSON.stringify(ps));
      wrap('Fly Spot Passport: 6th spot completes Page 1 -> milestone popup shown', milestone, JSON.stringify(ps[5]));
    }

    // ---- 5b. Registered to DroneDex scene for brand-new drones (incl. unowned evolved forms) from reward paths
    const rDex = await p.evaluate(async () => {
      const F = __ws.features;
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const EVO = window.WS_EVOLUTIONS || {};
      const evoNames = new Set(Object.values(EVO).map(e => e.name));
      const waitReveal = async (ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const r = document.getElementById('dex-reveal'); if (r) return r; await sleep(150); } return null; };
      const clearReveal = () => { const r = document.getElementById('dex-reveal'); if (r) r.click(); };
      const shownName = () => { const nm = document.querySelector('.screen-pad .card div[style*="font-size:21px"]'); return nm ? nm.textContent.replace(' ✦', '').trim() : ''; };
      __ws.save.droneBag.owned = true; __ws.save.droneBag.cap = 90;
      __ws.save.settings.anyDistance = true;
      const out = {};
      // Roll rewards until an evolved form appears on the reward dialog, then add it and see if the Dex scene plays.
      const runUntilEvolved = async (open, wantOwned) => {
        for (let t = 0; t < 120; t++) {
          __ws.closeAll(); clearReveal();
          const before = __ws.save.drones.length;
          const dexEvoBefore = Object.assign({}, __ws.save.dexEvo || {});
          open();
          if (!document.getElementById('rew-drone-add')) continue;
          const nm = shownName();
          if (!evoNames.has(nm)) { __ws.closeAll(); continue; }
          const num = Number(Object.keys(EVO).find(k => EVO[k].name === nm));
          const owned = Number(dexEvoBefore[num] || 0) >= 2;
          if (owned !== wantOwned) { __ws.closeAll(); continue; }
          document.getElementById('rew-drone-add').click();
          const r = await waitReveal(wantOwned ? 2500 : 6000);
          const result = { shown: nm, added: __ws.save.drones.length === before + 1, reveal: !!r, title: r ? (r.querySelector('.dd-title') || {}).textContent : null, name: r ? (r.querySelector('.dd-name b') || {}).textContent : null };
          clearReveal();
          return result;
        }
        return { err: 'no matching evolved reward' };
      };
      const beeperOpen = () => {
        __ws.save.beeper.rescuesUsed = 0;
        __ws.save.beeper.active = { id: 'bp-dex', lat: 40.7128, lon: -74.0060, spawnedAt: Date.now(), mon: 1, rarity: 'rare' };
        F.triggerBeeperRescue();
      };
      out.beeperNewEvo = await runUntilEvolved(beeperOpen, false);
      for (let d = 0; d < 20; d++) { const r = document.getElementById('dex-reveal'); if (r) r.click(); await sleep(120); if (!document.getElementById('dex-reveal')) break; }
      { // mark every species & evolved form owned in the Dex so skipped non-evolved rolls don't queue a reveal, then rescue an evolved drone: no scene should play
        const savedEvo = JSON.parse(JSON.stringify(__ws.save.dexEvo || {}));
        const savedDex = JSON.parse(JSON.stringify(__ws.save.dex || {}));
        __ws.save.dexEvo = __ws.save.dexEvo || {};
        __ws.save.dex = __ws.save.dex || {};
        for (const k of Object.keys(EVO)) __ws.save.dexEvo[k] = 2;
        for (const m of (__ws.MON || [])) __ws.save.dex[m.num] = 2;
        out.beeperOwnedEvo = await runUntilEvolved(beeperOpen, true);
        __ws.save.dexEvo = savedEvo;
        __ws.save.dex = savedDex;
      }
      out.crewNewEvo = await runUntilEvolved(() => {
        const ch = F.currentCrewChallenge();
        __ws.save.crew.claimedWeek = '';
        F.recordCrewContrib(ch.id, ch.goal);
        F.claimCrewChallengeCrate();
      }, false);
      out.raidNewEvo = await runUntilEvolved(() => {
        let agg = F.crewAggregateRaid();
        __ws.save.crew.raidClaimedWeek = '';
        if (!agg.contributed) {
          __ws.save.crew.raidRunsUsed = 0;
          F.launchCrewRaidRun();
          if (__ws.fight) { __ws.fight.raidDmgDealt = 5000; F.finishCrewRaidRun(__ws.fight, false); }
          __ws.closeAll();
        }
        __ws.save.crew.raidDmg = F.crewAggregateRaid().boss.hp;
        F.claimCrewRaidReward();
      }, false);
      __ws.closeAll(); clearReveal();
      return out;
    });
    {
      const okNew = x => x && !x.err && x.added && x.reveal && x.title === 'REGISTERED TO DRONEDEX';
      wrap('Dex scene: Lost Model rescue of an unowned evolved drone plays Registered to DroneDex', okNew(rDex.beeperNewEvo), JSON.stringify(rDex.beeperNewEvo));
      wrap('Dex scene: Crew Crate drone that is an unowned evolved form plays Registered to DroneDex', okNew(rDex.crewNewEvo), JSON.stringify(rDex.crewNewEvo));
      wrap('Dex scene: Raid Victory reward drone that is an unowned evolved form plays Registered to DroneDex', okNew(rDex.raidNewEvo), JSON.stringify(rDex.raidNewEvo));
      wrap('Dex scene: reward drone whose evolved form is already owned plays no scene', rDex.beeperOwnedEvo && !rDex.beeperOwnedEvo.err && rDex.beeperOwnedEvo.added && !rDex.beeperOwnedEvo.reveal, JSON.stringify(rDex.beeperOwnedEvo));
    }

    // ---- 5. Functional: Lost Model Beeper Hunt + Anti-Spoof Gate
    const rBeeper = await p.evaluate(() => {
      const F = __ws.features;
      if (__ws.save.beeper) { __ws.save.beeper.rescuesUsed = 0; __ws.save.beeper.active = null; }   // reset daily counter used by the Dex-scene checks above
      const A = __ws.antiSpoof;
      A.resetForTest();
      __ws.save.settings.anyDistance = true;
      __ws.save.droneBag.owned = true;
      __ws.save.droneBag.cap = 45;
      const sp = F.spawnBeeperNear({ lat: 40.7128, lon: -74.0060 });
      F.syncBeeperUi();
      const beforeCount = __ws.save.drones.length;
      const rescued = F.triggerBeeperRescue();
      const btn = document.getElementById('rew-drone-add');
      if (btn) btn.click();
      const afterCount = __ws.save.drones.length;
      const lastDrone = __ws.save.drones[__ws.save.drones.length - 1];
      const minIv = lastDrone && Array.isArray(lastDrone.ivs) ? Math.min(...lastDrone.ivs) : 0;
      __ws.closeAll();
      // Spawn fresh beeper ~38m from current player pos for overworld screenshot
      const center = (__ws.map && __ws.map.getCenter) ? __ws.map.getCenter() : { lat: 40.7128, lng: -74.0060 };
      __ws.save.beeper.active = { id: 'bp-shot', lat: center.lat + 0.00034, lon: center.lng + 0.00005, spawnedAt: Date.now(), mon: 33, rarity: 'rare' };
      F.setBeeperSheetOpen(true);
      const tEl = document.getElementById('toasts'); if (tEl) tEl.innerHTML = '';
      const oEl = document.getElementById('orbs'); if (oEl) oEl.innerHTML = '';
      return { spawned: !!sp, rescued, added: afterCount === beforeCount + 1, minIv, used: __ws.save.beeper.rescuesUsed };
    });
    wrap('Lost Model Beeper Hunt: spawn, rescue high-IV rare drone (IV >= 11 each), daily counter', rBeeper.spawned && rBeeper.rescued && rBeeper.added && rBeeper.minIv >= 11 && rBeeper.used === 1, JSON.stringify(rBeeper));

    // ---- CAPTURE ALL 7 SCREENSHOTS AT 390x844 ----
    await w(350);
    await p.screenshot({ path: path.join(OUT, '01_overworld_beeper.png') });

    // 2. What's New (1.1.3-test2)
    await p.evaluate(() => { __ws.features.setBeeperSheetOpen(false); __ws.openPatchNotes(); });
    await w(350);
    await p.screenshot({ path: path.join(OUT, '02_whats_new.png') });

    // 3. Challenges
    await p.evaluate(() => { __ws.closeAll(); __ws.openChallenges(); });
    await w(350);
    await p.screenshot({ path: path.join(OUT, '03_challenges.png') });

    // 4. Friends -> Crew -> Weekly Crew Challenge
    await p.evaluate(() => { __ws.closeAll(); __ws.openFriendsScreen({ tab: 'crew', crewSub: 'challenge' }); });
    await w(400);
    await p.screenshot({ path: path.join(OUT, '04_crew_challenge.png') });

    // 5. Friends -> Crew -> Async Crew Raid Boss
    await p.evaluate(() => { __ws.closeAll(); __ws.openFriendsScreen({ tab: 'crew', crewSub: 'raid' }); });
    await w(400);
    await p.screenshot({ path: path.join(OUT, '05_crew_raid_boss.png') });

    // 6. Drone Detail -> Drone Mastery + Signature Tune
    await p.evaluate(() => { __ws.closeAll(); __ws.openDroneDetail(__ws.save.drones[0]); });
    await w(400);
    // Scroll down to center Drone Mastery + Signature Tune cleanly
    await p.evaluate(() => {
      const m = document.getElementById('dm-card');
      if (m) m.scrollIntoView({ block: 'start' });
    });
    await w(250);
    await p.screenshot({ path: path.join(OUT, '06_drone_mastery.png') });

    // 7. Fly Spot Passport
    await p.evaluate(() => { __ws.closeAll(); __ws.features.openFlySpotPassport(0); });
    await w(400);
    await p.screenshot({ path: path.join(OUT, '07_fly_spot_passport.png') });

    // ---- 6. Beeper Hunt <-> Xmas snowmen handoff
    {
      const p2 = await L.open('&lvl=35&mockfriends=1&nodemo=0');
      p2.on('pageerror', e => pageErrors.push(String(e)));
      await w(800);
      const rHidden = await p2.evaluate(() => {
        const F = __ws.features;
        __ws.save.settings.anyDistance = true;
        const sp = F.spawnBeeperNear({ lat: 40.7128, lon: -74.0060 });
        F.syncBeeperUi();
        F.setBeeperSheetOpen(true);
        const pill = document.getElementById('hud-beeper-pill');
        const sheet = document.getElementById('beeper-sheet');
        return {
          xmasOn: __ws.xmasOn(), snowmen: (__ws.snowmen || []).length, huntOn: F.beeperHuntOn(), spawned: !!sp,
          pillHidden: !pill || pill.classList.contains('hidden'),
          sheetHidden: !sheet || sheet.classList.contains('hidden'),
          marker: !!document.querySelector('.beeper-marker'),
          rescue: F.triggerBeeperRescue()
        };
      });
      wrap('Beeper Hunt hidden while Xmas snowmen are active (no spawn, pill, marker, signal card or rescue)', rHidden.xmasOn && !rHidden.huntOn && !rHidden.spawned && rHidden.pillHidden && rHidden.sheetHidden && !rHidden.marker && rHidden.rescue === false, JSON.stringify(rHidden));
      const rHandoff = await p2.evaluate(async () => {
        const F = __ws.features;
        const sleep = ms => new Promise(r => setTimeout(r, ms));
        F.setBeeperSheetOpen(false);
        __ws.setXmasRemote('0');   // snowmen turned off while the game is open
        for (let i = 0; i < 20 && !F.beeperHuntOn(); i++) await sleep(250);
        await sleep(1500);
        F.syncBeeperUi();
        const pill = document.getElementById('hud-beeper-pill');
        return { xmasOn: __ws.xmasOn(), huntOn: F.beeperHuntOn(), snowmen: (__ws.computeSnowmen() || []).length, pillVisible: !!pill && !pill.classList.contains('hidden'), marker: !!document.querySelector('.beeper-marker') };
      });
      wrap('Beeper Hunt turns on by itself when the snowmen are turned off (live handoff)', !rHandoff.xmasOn && rHandoff.huntOn && rHandoff.snowmen === 0 && rHandoff.pillVisible && rHandoff.marker, JSON.stringify(rHandoff));
      await p2.close();

      const p3 = await L.open('&lvl=35&mockfriends=1&nodemo=0&xmas=0');
      p3.on('pageerror', e => pageErrors.push(String(e)));
      await w(800);
      const rOff = await p3.evaluate(() => {
        const F = __ws.features;
        F.syncBeeperUi();
        const pill = document.getElementById('hud-beeper-pill');
        return { xmasOn: __ws.xmasOn(), huntOn: F.beeperHuntOn(), pillVisible: !!pill && !pill.classList.contains('hidden'), marker: !!document.querySelector('.beeper-marker') };
      });
      wrap('Beeper Hunt active on launch once snowmen are off (?xmas=0)', !rOff.xmasOn && rOff.huntOn && rOff.pillVisible && rOff.marker, JSON.stringify(rOff));
      await p3.close();
    }

    // ---- CA-212: harder challenges — crew-size scaling (4-pilot floor and an 18-pilot crew) + rebalanced daily/weekly goals
    {
      const EXP = { wild_win: [150, 40, g => `Win ${g.toLocaleString('en-US')} Wild Battles`], rare_catch: [30, 15, g => `Catch ${g.toLocaleString('en-US')} Rare/Evolved Drones`], gym_field_win: [25, 10, g => `Win ${g.toLocaleString('en-US')} Gym or Field Battles`] };
      const crewCheck = async (q, pilots, scale) => q.evaluate((pilots, scale) => {
        const F = __ws.features;
        const ch = F.currentCrewChallenge(), boss = F.currentCrewRaidBoss();
        __ws.save.crew.contrib = 0; __ws.save.crew.claimedWeek = '';
        __ws.closeAll(); __ws.openFriendsScreen({ tab: 'crew', crewSub: 'challenge' });
        const crewTxt = document.body.innerText;
        __ws.closeAll(); __ws.openFriendsScreen({ tab: 'crew', crewSub: 'raid' });
        const raidTxt = document.body.innerText;
        __ws.closeAll();
        // qualify: just under qualifyMin is not qualified, at qualifyMin is
        const c = __ws.save.crew;
        c.contrib = ch.qualifyMin - 1; const qBelow = F.crewAggregateChallenge().qualified;
        c.contrib = ch.qualifyMin; const qAt = F.crewAggregateChallenge().qualified;
        c.contrib = 0;
        const agg = F.crewAggregateRaid();
        return { pilots: F.crewPilotCount(), scale: F.crewScale(), id: ch.id, perPilot: ch.perPilot, goal: ch.goal, title: ch.title, qualifyMin: ch.qualifyMin, qBelow, qAt,
          bossHp: boss.hp, sub: boss.sub, remHp: agg.remHp, uiGoal: crewTxt.includes('/ ' + ch.goal.toLocaleString('en-US') + ' '), uiQual: crewTxt.includes(`Contribute ${ch.qualifyMin}+ to qualify`),
          uiTitle: crewTxt.includes(ch.title), uiHp: raidTxt.includes('/ ' + boss.hp.toLocaleString('en-US') + ' HP'), uiSub: raidTxt.includes(boss.sub) };
      }, pilots, scale);
      const okCrew = (r, scale) => {
        const e = EXP[r.id]; const goal = e[0] * scale, hp = 25000 * scale;
        return r.scale === scale && r.goal === goal && r.title === e[2](goal) && r.qualifyMin === e[1] && !r.qBelow && r.qAt && r.bossHp === hp && r.sub.endsWith(`Your crew vs. ${hp.toLocaleString('en-US')} HP`) && r.uiGoal && r.uiQual && r.uiTitle && r.uiHp && r.uiSub;
      };
      const small = await crewCheck(p, 2, 4);
      wrap('Crew scaling: small crew (you + 1 friend) uses the 4-pilot floor -> goal 4x per-pilot, Raid Boss 100,000 HP, UI shows scaled goal/qualify/HP', small.pilots === 2 && okCrew(small, 4), JSON.stringify(small));
      const ps = await L.open('&lvl=35&mockfriends=1&nodemo=0&slowfriends=600000');
      ps.on('pageerror', e => pageErrors.push(String(e)));
      await w(1200);
      await ps.evaluate(() => { __ws.save.crew.friendsN = 17; });
      const big = await crewCheck(ps, 18, 18);
      wrap('Crew scaling: 18-pilot crew (you + 17 friends, list still loading -> last known count) -> goal 18x per-pilot, Raid Boss 450,000 HP, UI shows scaled goal/qualify/HP', big.pilots === 18 && okCrew(big, 18), JSON.stringify(big));
      await ps.close();

      const dg = await p.evaluate(() => {
        const D = WS_DATA.DAILY_CHALLENGES.pool, W = WS_DATA.WEEKLY_CHALLENGES.pool;
        const pick = (arr, m) => Object.fromEntries(Object.keys(m).map(id => { const c = arr.find(x => x.id === id); return [id, c ? [c.goal, c.text] : null]; }));
        const daily = { perfect5: [10, 'Land 10 PERFECT hits in a row'], streak10: [20, 'Win 20 wild battles in a row'], gymwin: [2, 'Beat 2 Gym Bosses'], gymbattle: [2, 'Battle at a Community Gym 2 times (win or lose)'], field3: [8, 'Win 8 Community Field battles'], walk2: [4828, 'Walk 3 miles'], evolve: [1], gift: [1], trade: [1], catchtype: [8, 'Catch 8 {type} drones (buy them from wild pilots)'], wins15: [45, 'Win 45 wild battles'], spin8: [20, 'Spin 20 Prop-Stops'], beattype: [18, 'Beat 18 {type} drones in the wild'], beatrare: [8, 'Beat 8 Rare-or-better wild drones'], bando2: [6, 'Search 6 Bandos'], catchwild3: [12, 'Catch 12 wild drones'], perfect10: [35, 'Land 35 PERFECT hits in wild battles'], teardown3: [12, 'Tear down 12 drones for Parts'], repair2: [8, 'Repair a drone 8 times'], item3: [10, 'Use 10 items in battle'] };
        const weekly = { w_walk10: [24140, 'Walk 15 miles'], w_wins75: [300, 'Win 300 battles'], w_boss3: [10, 'Beat 10 Gym Bosses'], w_bando10: [30, 'Search 30 Bandos'], w_perfect30: [150, 'Land 150 PERFECT hits in the battle ring'], w_powerhour: [12, 'Catch 12 wild drones during Power Hour'], w_catch15: [60, 'Catch 60 wild drones'], w_spin25: [100, 'Spin 100 Prop-Stops'], w_field10: [40, 'Win 40 Community Field battles'], w_teardown15: [60, 'Tear down 60 drones for Parts'], w_beatrare5: [25, 'Beat 25 Rare-or-better wild drones'], w_items10: [35, 'Use 35 items in battle'], w_repair10: [35, 'Repair drones 35 times'] };
        const cmp = (got, exp) => Object.keys(exp).every(id => got[id] && got[id][0] === exp[id][0] && (exp[id][1] === undefined || got[id][1] === exp[id][1]));
        const gd = pick(D, daily), gw = pick(W, weekly);
        // in-progress save from before the rebalance: unfinished card picks up the new goal; finished card keeps its old goal
        const st = __ws.daily; const day = st.day;
        st.curs = [{ id: 'wins15', day, goal: 15, n: 7, done: 0, claimed: 0, look: 'a' }, { id: 'walk2', day, goal: 3219, n: 1000, done: 0, claimed: 0, look: 'b' }, { id: 'spin8', day, goal: 8, n: 8, done: Date.now(), claimed: 0, look: 'c' }];
        st.cur = st.curs[0];
        __ws.dailyEnsure();
        const after = st.curs.map(e => [e.id, e.goal, e.n]);
        __ws.closeAll(); __ws.openChallenges();
        const cards = [...document.querySelectorAll('.dc-card')].map(c => c.innerText.replace(/\s+/g, ' '));
        __ws.closeAll();
        return { dailyOk: cmp(gd, daily) && D.length === 20, weeklyOk: cmp(gw, weekly) && W.length === 13, gd, gw, after, cards };
      });
      const migOk = JSON.stringify(dg.after) === JSON.stringify([['wins15', 45, 7], ['walk2', 4828, 1000], ['spin8', 8, 8]]);
      const txtOk = dg.cards.some(t => t.includes('Win 45 wild battles')) && dg.cards.some(t => t.includes('Walk 3 miles') && t.includes('/ 3 mi')) && dg.cards.some(t => t.includes('Spin 8 Prop-Stops') && t.includes('8/8'));
      wrap('Daily + Weekly challenge pools rebalanced (goals + text, ids unchanged)', dg.dailyOk && dg.weeklyOk, JSON.stringify({ gd: dg.gd, gw: dg.gw }));
      wrap('Old in-progress cards pick up the new goals (progress kept); finished cards keep the goal they finished with, text matches', migOk && txtOk, JSON.stringify({ after: dg.after, cards: dg.cards }));
    }

    wrap('zero uncaught page errors', pageErrors.length === 0, JSON.stringify(pageErrors));
  } finally {
    await L.close();
  }

  console.log(fails ? `FAILED ${fails} check(s)` : 'ALL NEW FEATURE CHECKS PASS');
  process.exit(fails ? 1 : 0);
})();
