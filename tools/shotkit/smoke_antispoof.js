// Multi-layer anti-spoofing verification:
// 1) Normal walking & driving/flying (zero false positives)
// 2) Native mock_provider callback -> blocks actions, shows banner, clears on real GPS resume
// 3) Native gps_network_mismatch callback -> blocks when GPS & network diverge > 80 km
// 4) Teleport jump (NYC -> Toronto in 30s) -> triggers persistent cooldown, survives reload, blocks actions, allows Bag/Settings/Wardrobe
// 5) Real flights (NYC -> Toronto in 2.5h, Toronto -> LAX in 2.1h) -> zero cooldown
// 6) Native APK ?mock= lockdown check
const { launch, check, w } = require('./xmas_smoke_lib');

(async () => {
  const L = await launch();
  let fails = 0;
  const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };

  try {
    const p = await L.open('&lvl=20');

    // ---- 1. Normal walking & driving (zero false positives)
    const r1 = await p.evaluate(() => {
      const A = __ws.antiSpoof;
      A.resetForTest();
      const t0 = Date.now();
      const j0 = A.checkTravelCooldown(40.7128, -74.0060, 10, t0);
      const j1 = A.checkTravelCooldown(40.7138, -74.0060, 10, t0 + 90_000);
      const j2 = A.checkTravelCooldown(41.0725, -74.0060, 12, t0 + 30 * 60_000);
      const kmBefore = __ws.save.journal.km;
      A.awardWalkDistance(250);
      const kmAfter = __ws.save.journal.km;
      const st = A.status(t0 + 30 * 60_000);
      return { j0, j1, j2, blocked: st.blocked, kmDelta: +(kmAfter - kmBefore).toFixed(3) };
    });
    wrap('normal walking & driving: zero false positives and walk credit works', !r1.j0 && !r1.j1 && !r1.j2 && !r1.blocked && r1.kmDelta > 0.2, JSON.stringify(r1));

    // ---- 2. Native mock_provider callback -> blocks actions, shows banner, clears on real GPS
    const r2 = await p.evaluate(() => {
      const A = __ws.antiSpoof;
      A.resetForTest();
      window.onNativeLocationGuard({ blocked: true, reason: 'mock_provider', mock: true, mismatch: false, mismatchKm: 0, synthetic: false });
      const stBlocked = A.status();
      const bannerEl = document.getElementById('spoof-banner');
      const bannerVisible = !!bannerEl && !bannerEl.classList.contains('hidden');
      const bannerText = bannerEl ? bannerEl.textContent : '';

      const km0 = __ws.save.journal.km;
      A.awardWalkDistance(500);
      const km1 = __ws.save.journal.km;
      const dummySpot = { id: 'test-ps', kind: 'propstop', label: 'Test Stop', lat: 40.7128, lon: -74.0060, tier: 1 };
      const dummyBando = { id: 'test-bn', kind: 'bando', label: 'Test Bando', lat: 40.7128, lon: -74.0060, tier: 1 };
      const dummyGym = { id: 'test-gm', kind: 'gym', label: 'Test Gym', lat: 40.7128, lon: -74.0060, tier: 1 };
      const psBlocked = A.openPropStop(dummySpot) === null;
      const bnBlocked = A.openBando(dummyBando) === null;
      const gmBlocked = A.openGym(dummyGym) === null;
      const bgBlocked = A.openBattleGround(dummySpot) === null;
      const spBlocked = __ws.computeSpawns({ timeOfDay: 'day', weather: 'clear', windy: false, weatherTags: ['clear'], ignoreBeacon: true }, { lat: 40.7128, lon: -74.0060 }).length === 0;

      window.onNativeLocationGuard({ blocked: false, reason: '', mock: false, mismatch: false, mismatchKm: 0, synthetic: false });
      const stClear = A.status();
      const bannerHiddenAfter = !!bannerEl && bannerEl.classList.contains('hidden');
      const spAfter = __ws.computeSpawns({ timeOfDay: 'day', weather: 'clear', windy: false, weatherTags: ['clear'], ignoreBeacon: true }, { lat: 40.7128, lon: -74.0060 }).length > 0;

      return { stBlocked, bannerVisible, bannerText, walkBlocked: km0 === km1, psBlocked, bnBlocked, gmBlocked, bgBlocked, spBlocked, stClear, bannerHiddenAfter, spAfter };
    });
    wrap('native mock_provider: blocks all actions + spawns + walk, shows banner', r2.stBlocked.blocked && r2.stBlocked.reason === 'mock_provider' && r2.bannerVisible && /Mock GPS/i.test(r2.bannerText) && r2.walkBlocked && r2.psBlocked && r2.bnBlocked && r2.gmBlocked && r2.bgBlocked && r2.spBlocked, JSON.stringify(r2));
    wrap('native mock_provider: clears cleanly when real GPS resumes', !r2.stClear.blocked && r2.bannerHiddenAfter && r2.spAfter, JSON.stringify({ stClear: r2.stClear, bannerHiddenAfter: r2.bannerHiddenAfter, spAfter: r2.spAfter }));

    // ---- 3. Native gps_network_mismatch callback
    const r3 = await p.evaluate(() => {
      const A = __ws.antiSpoof;
      A.resetForTest();
      window.onNativeLocationGuard({ blocked: true, reason: 'gps_network_mismatch', mock: false, mismatch: true, mismatchKm: 420.5, synthetic: false });
      const st = A.status();
      const bannerEl = document.getElementById('spoof-banner');
      const bannerText = bannerEl ? bannerEl.textContent : '';
      const psBlocked = A.openPropStop({ id: 't1', kind: 'propstop', label: 'T', lat: 40.7, lon: -74.0 }) === null;
      window.onNativeLocationGuard({ blocked: false, reason: '', mock: false, mismatch: false, mismatchKm: 0, synthetic: false });
      const st2 = A.status();
      return { blocked: st.blocked, reason: st.reason, bannerText, psBlocked, cleared: !st2.blocked };
    });
    wrap('native gps_network_mismatch: blocks on >80km divergence and clears when agreeing', r3.blocked && r3.reason === 'gps_network_mismatch' && /mismatch/i.test(r3.bannerText) && r3.psBlocked && r3.cleared, JSON.stringify(r3));

    // ---- 4. Real flights: NYC -> Toronto (2.5h) and Toronto -> LAX (2.1h) -> ZERO cooldown
    const r4 = await p.evaluate(() => {
      const A = __ws.antiSpoof;
      A.resetForTest();
      const t0 = Date.now();
      A.checkTravelCooldown(40.7128, -74.0060, 10, t0);
      const toronto = A.checkTravelCooldown(43.6532, -79.3832, 10, t0 + 2.5 * 3600_000);
      const st1 = A.status(t0 + 2.5 * 3600_000);
      const lax = A.checkTravelCooldown(34.0522, -118.2437, 10, t0 + 4.6 * 3600_000);
      const st2 = A.status(t0 + 4.6 * 3600_000);
      return { toronto, b1: st1.blocked, lax, b2: st2.blocked };
    });
    wrap('real flights (NYC->Toronto 2.5h & Toronto->LAX 2.1h): zero cooldown', !r4.toronto && !r4.b1 && !r4.lax && !r4.b2, JSON.stringify(r4));

    // ---- 5. Teleport jump (NYC -> Toronto in 30s) -> triggers cooldown, survives reload, Bag/Settings/Wardrobe still open!
    const r5 = await p.evaluate(() => {
      const A = __ws.antiSpoof;
      A.resetForTest();
      const t0 = Date.now();
      A.checkTravelCooldown(40.7128, -74.0060, 10, t0);
      const jumped = A.checkTravelCooldown(43.6532, -79.3832, 10, t0 + 30_000);
      const st = A.status(t0 + 30_000);
      const bannerEl = document.getElementById('spoof-banner');
      const bannerText = bannerEl ? bannerEl.textContent : '';
      const psBlocked = A.openPropStop({ id: 't2', kind: 'propstop', label: 'T', lat: 43.65, lon: -79.38 }) === null;

      __ws.openDroneBag();
      const bagOpened = !!document.querySelector('.layer-item');
      __ws.closeAll();
      __ws.openWardrobe();
      const wardrobeOpened = !!document.querySelector('.layer-item');
      __ws.closeAll();
      __ws.openSettings();
      const settingsOpened = !!document.querySelector('.layer-item');
      __ws.closeAll();

      return { jumped, blocked: st.blocked, reason: st.reason, remainingMin: Math.round(st.remainingMs / 60000), bannerText, psBlocked, bagOpened, wardrobeOpened, settingsOpened };
    });
    wrap('teleport NYC->Toronto in 30s: triggers travel_cooldown, blocks actions, allows Bag/Wardrobe/Settings', r5.jumped && r5.blocked && r5.reason === 'travel_cooldown' && r5.remainingMin >= 55 && r5.remainingMin <= 75 && /GPS Cooldown/i.test(r5.bannerText) && r5.psBlocked && r5.bagOpened && r5.wardrobeOpened && r5.settingsOpened, JSON.stringify(r5));

    // Reload WITHOUT &fresh=1 (simulating force-close & reopen) and verify cooldown persisted!
    const reopenUrl = p.url().replace('&fresh=1', '');
    await p.goto(reopenUrl, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => !!(window.__ws && window.__ws.antiSpoof && window.__ws.save), { timeout: 20000 });
    await w(800);
    const r5Reload = await p.evaluate(() => {
      const A = __ws.antiSpoof;
      A.syncSpoofBanner();
      const st = A.status();
      const bannerEl = document.getElementById('spoof-banner');
      const bannerVisible = !!bannerEl && !bannerEl.classList.contains('hidden');
      const psBlocked = A.openPropStop({ id: 't3', kind: 'propstop', label: 'T', lat: 43.65, lon: -79.38 }) === null;
      return { blocked: st.blocked, reason: st.reason, remainingMin: Math.round(st.remainingMs / 60000), bannerVisible, psBlocked };
    });
    wrap('teleport cooldown survives app reopen (cannot reset by closing app)', r5Reload.blocked && r5Reload.reason === 'travel_cooldown' && r5Reload.remainingMin >= 55 && r5Reload.bannerVisible && r5Reload.psBlocked, JSON.stringify(r5Reload));

    // ---- 6. Native APK ?mock= lockdown check
    const pNative = await L.open('&lvl=20', {
      init: () => {
        window.__nativeStartCalls = 0;
        window.Android = {
          isNative: () => true,
          hasLocationPermission: () => true,
          startLocation: () => {
            window.__nativeStartCalls++;
            setTimeout(() => window.onNativeLocation && window.onNativeLocation(40.7128, -74.0060, 10, 0, null, Date.now()), 50);
          },
          getLocationGuardState: () => JSON.stringify({ blocked: false, reason: '', mock: false, mismatch: false, mismatchKm: 0, synthetic: false }),
          serverTimeOffsetMs: () => '0',
          isOnline: () => true,
          appVersion: () => '1.1.2',
          getAuthUser: () => ''
        };
      }
    });
    const r6 = await pNative.evaluate(() => ({
      devMockAllowed: __ws.antiSpoof.devMockAllowed(),
      nativeStartCalls: window.__nativeStartCalls
    }));
    wrap('native APK lockdown: devMockAllowed() is false and ?mock= bypassed in native mode', r6.devMockAllowed === false && r6.nativeStartCalls >= 1, JSON.stringify(r6));

  } finally {
    await L.close();
  }
  console.log(fails ? `FAIL (${fails})` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
