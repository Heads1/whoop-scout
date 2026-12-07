// Northeast Whoop Champs: test-event controls, live inertness, drop math, gym pin, raid path.
const { launch, check, w, at } = require('./xmas_smoke_lib');
(async () => {
  const L = await launch();
  let fails = 0;
  const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
  try {
    const p = await L.open('');
    const mid = await p.evaluate(() => {
      __ws.openSettings();
      return {
        allowed: __ws.testHooksAllowed(),
        card: !!document.getElementById('st-test-events-card'),
        xmas: !!document.getElementById('st-preview-xmas'),
        nyd: !!document.getElementById('st-preview-nyd'),
        any: !!document.getElementById('st-any'),
        nwcStart: !!document.getElementById('st-nwc-start'),
        nwcEnd: !!document.getElementById('st-nwc-end'),
        nwcNow: !!document.getElementById('st-nwc-now'),
        nwcHp: !!document.getElementById('st-nwc-hp'),
        on: !!(window.NWC && NWC.on()),
        wRed: window.NWC ? NWC.dropWeights.red : 0,
        wSh: window.NWC ? NWC.dropWeights.shiny : 0,
        wRs: window.NWC ? NWC.dropWeights.redshiny : 0
      };
    });
    wrap('Test events still has Xmas + NYD + any-distance, plus NWC start/end/now/HP',
      mid.allowed && mid.card && mid.xmas && mid.nyd && mid.any && mid.nwcStart && mid.nwcEnd && mid.nwcNow && mid.nwcHp,
      JSON.stringify(mid));
    wrap('Raid drop weights are Common/Uncommon/Rare spawn tiers: 76.45% / 17.58% / 5.97%',
      Math.abs(mid.wRed - 10 / 13.08) < 1e-4 && Math.abs(mid.wSh - 2.3 / 13.08) < 1e-4 && Math.abs(mid.wRs - 0.78 / 13.08) < 1e-4,
      JSON.stringify(mid));

    // Live mid-year: even with a stored test event, everything is inert
    const live = await p.evaluate(() => {
      localStorage.setItem('whoopscout.nwcTest', JSON.stringify({ on: true, lat: 40.7812, lon: -73.9665, intervalMin: 10, scaledHp: true }));
      const prev = window.WS_CHANNEL;
      window.WS_CHANNEL = 'live';
      __ws.closeAll();
      __ws.openSettings();
      const out = {
        allowed: __ws.testHooksAllowed(),
        card: !!document.getElementById('st-test-events-card'),
        nwcStart: !!document.getElementById('st-nwc-start'),
        on: !!(window.NWC && NWC.on()),
        isTest: !!(window.NWC && NWC.isTest()),
        any: !!document.getElementById('st-any')
      };
      window.WS_CHANNEL = prev;
      localStorage.removeItem('whoopscout.nwcTest');
      return out;
    });
    wrap('live channel: NWC test is inert, Test events hidden, existing settings remain',
      live.allowed === false && live.card === false && live.nwcStart === false && live.on === false && live.isTest === false && live.any === true,
      JSON.stringify(live));

    // Start test event at the mock GPS (Central Park) and reload without wiping storage
    await p.evaluate(() => {
      localStorage.setItem('whoopscout.nwcTest', JSON.stringify({
        on: true, lat: 40.7812, lon: -73.9665, intervalMin: 10, scaledHp: true, forceAt: Date.now()
      }));
    });
    await p.close();
    const q = await L.open('', { fresh: false });
    const ev = await q.evaluate(() => {
      const v = NWC.venue();
      const spots = __ws.spots || [];
      const gym = spots.find(s => s.kind === 'nwcgym');
      const shop = spots.find(s => s.kind === 'nwcshop');
      const win = NWC.currentWindow && NWC.currentWindow();
      const srcRed = NWC.monSrc(26, 'm', false, false, false, { nwcVariant: true, red: true });
      const srcSh = NWC.monSrc(16, 'f', true, false, false, { nwcVariant: true });
      const srcRs = NWC.monSrc(101, 'm', true, false, false, { nwcVariant: true, red: true });
      const regular = __ws.monSrc(1, 'm', false, false, false);
      return {
        on: NWC.on(),
        isTest: NWC.isTest(),
        vLat: v && +v.lat.toFixed(4),
        vLon: v && +v.lon.toFixed(4),
        gym: !!(gym && Math.abs(gym.lat - 40.7812) < 1e-6),
        shop: !!shop,
        gymLabel: gym && gym.label,
        raidUp: !!(win && win.test),
        path: win ? NWC.dbPath(win.id) : '',
        hp: NWC.raidMaxHp(1),
        quorum: NWC.quorumNeeded(),
        srcRed, srcSh, srcRs, regular,
        inZone: NWC.inRaidZone(),
        any: !!(__ws.save && __ws.save.settings && __ws.save.settings.anyDistance)
      };
    });
    wrap('Start test event here anchors gym+shop at the current GPS and turns the event on',
      ev.on && ev.isTest && ev.vLat === 40.7812 && ev.vLon === -73.9665 && ev.gym && ev.shop && ev.gymLabel === '???',
      JSON.stringify(ev));
    wrap('Spawn-now test raid is up, uses nwc/test/... path, scaled HP and quorum 1',
      ev.raidUp && ev.path.indexOf('nwc/test/raids/') === 0 && ev.hp < 2000 && ev.quorum === 1,
      JSON.stringify({ path: ev.path, hp: ev.hp, quorum: ev.quorum, raidUp: ev.raidUp }));
    wrap('WeBleed art uses -wb/-wbs/-wbr/-wbrs; regular drones keep their normal path',
      ev.srcRed === 'img/mon/026-wbr.webp' && ev.srcSh === 'img/mon/016-wbs.webp' && ev.srcRs === 'img/mon/101-wbrs.webp' && /001-m\.webp$/.test(ev.regular),
      JSON.stringify({ ev, }));
    wrap('Player is already in the 300 m raid zone (Start here); any-distance remains available as a setting',
      ev.inZone && ev.any, JSON.stringify({ inZone: ev.inZone, any: ev.any }));

    // Live calendar window only works on trusted time at the inn, never from the test path
    const MAR = new Date('2027-03-06T14:00:00-05:00').getTime();
    const liveEv = await L.open(at(MAR), { fresh: false });
    const cal = await liveEv.evaluate(() => {
      const prev = window.WS_CHANNEL;
      window.WS_CHANNEL = 'live';
      // clear test so only the real calendar applies
      localStorage.removeItem('whoopscout.nwcTest');
      const midOn = NWC.on(); // still live channel, mid-event date via srv offset, but venue is still last test GPS unless we also check inn
      window.WS_CHANNEL = prev;
      return { midOn, hooks: __ws.testHooksAllowed(), channelFlipAllowed: false };
    });
    await liveEv.close();
    // Note: NWC.on() for live uses clockTrusted + date, not channel. Live channel only gates *test* hooks.
    // Real event on Mar 6 2027 should be on if clock is trusted (smokes pass srvoffset).
    const liveOn = await (await L.open(at(MAR))).evaluate(() => {
      localStorage.removeItem('whoopscout.nwcTest');
      window.WS_CHANNEL = 'live';
      return { on: NWC.on(), isTest: NWC.isTest(), start: NWC.LIVE_START, end: NWC.LIVE_END };
    });
    wrap('live build on Mar 6 2027: real event is on, test mode is off',
      liveOn.on === true && liveOn.isTest === false,
      JSON.stringify(liveOn));

    const jun = new Date(2027, 5, 15, 12).getTime();
    const offCal = await (await L.open(at(jun))).evaluate(() => {
      localStorage.removeItem('whoopscout.nwcTest');
      window.WS_CHANNEL = 'live';
      return { on: NWC.on(), isTest: NWC.isTest() };
    });
    wrap('live build in June 2027: real event is off',
      offCal.on === false && offCal.isTest === false, JSON.stringify(offCal));

    // Badge CSS / helper
    const badges = await q.evaluate(() => {
      const html = NWC.cornerBadges({ red: true, shiny: true });
      return { hasDrop: html.indexOf('badge-blood') >= 0, hasShiny: html.indexOf('shiny-corner-logo') >= 0, hasWithRed: html.indexOf('with-red') >= 0, hasGold: html.indexOf('golden-corner-logo') >= 0 };
    });
    wrap('Red + shiny uses the blood-drop badge in the gold corner, shiny stacked under it, no gold star',
      badges.hasDrop && badges.hasShiny && badges.hasWithRed && !badges.hasGold, JSON.stringify(badges));

    if (L.errs.length) wrap('no page errors', L.errs.length === 0, L.errs.slice(0, 3).join(' | '));
  } catch (e) {
    wrap('test_nwc ran without throwing', false, String(e && e.stack || e));
  } finally {
    await L.close();
  }
  process.exit(fails ? 1 : 0);
})();
