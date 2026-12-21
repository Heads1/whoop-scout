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
    const p = await L.open('&lvl=35&mockfriends=1&nodemo=0');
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

    // ---- 4. Functional: Fly Spot Passport + Anti-Spoof Gate
    const rPassport = await p.evaluate(() => {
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
      let okAll = true;
      for (let i = 0; i < names.length; i++) okAll = okAll && F.stampFlySpot({ name: names[i], kind: kinds[i] }, i % 2 ? 'battle' : 'spin');
      const b0 = __ws.save.bux;
      const pageClaimed = F.claimPassportPage(1);
      const b1 = __ws.save.bux;
      // Keep 4 spots for realistic screenshot matching mockup
      delete __ws.save.passport.spots['oakridge meadow'];
      delete __ws.save.passport.spots['sunset ridge'];
      delete __ws.save.passport.claimedPages[1];
      return { blockedStamp, okAll, pageClaimed, buxGain: b1 - b0 };
    });
    wrap('Fly Spot Passport: anti-spoof gate blocks spoofed stamps, legit stamps & Page 1 reward (+$H 250)', !rPassport.blockedStamp && rPassport.okAll && rPassport.pageClaimed && rPassport.buxGain === 250, JSON.stringify(rPassport));

    // ---- 5. Functional: Lost Model Beeper Hunt + Anti-Spoof Gate
    const rBeeper = await p.evaluate(() => {
      const F = __ws.features;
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

    wrap('zero uncaught page errors', pageErrors.length === 0, JSON.stringify(pageErrors));
  } finally {
    await L.close();
  }

  console.log(fails ? `FAILED ${fails} check(s)` : 'ALL NEW FEATURE CHECKS PASS');
  process.exit(fails ? 1 : 0);
})();
