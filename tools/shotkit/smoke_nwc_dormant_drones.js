// NWC-EVENT (KEEP-TRIM: guards that Bleedwing #101 and the event stay dormant outside the window; after the event keep the "stays out of regular pools / hidden in the Dex unless owned" checks and delete the event-window checks)
// Bleedwing (#101, the WeBleed drone) must stay out of every regular pool while Northeast Whoop Champs is dormant:
// gym squads, NPC duels, wild spawns, GiftCards, Bando / snowman parts, and the WhoopDex.
// It may show in the Dex once the event is on, or if this pilot already spotted/owns it. Squads/duels that never
// landed on #101 must be unchanged.
const { launch, check, at } = require('./xmas_smoke_lib');
(async () => {
  const L = await launch();
  let fails = 0;
  const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
  try {
    const p = await L.open('');
    const r = await p.evaluate(() => {
      window.WS_CHANNEL = 'live';
      const D = WS_DATA;
      let gym101 = 0, gymN = 0;
      for (const l of D.LEADERS) for (let i = 0; i < 300; i++) {
        gymN++;
        if (__ws.buildBossSquad(l, { id: 'gym-' + i, tier: 2 }).some(e => e.mon === 101)) gym101++;
      }
      let duel101 = 0, duelN = 0;
      for (let i = 0; i < 1500; i++) for (let b = 0; b < 4; b++) {
        duelN++;
        const { m } = __ws.parkDuelPick({ id: 'battle-' + i }, b);
        if (m && m.num === 101) duel101++;
      }
      let wild = 0, wildN = 0;
      for (const [t, we] of [['day', 'clear'], ['night', 'clear'], ['dusk', 'cloudy'], ['dawn', 'wind']]) for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) {
        const list = __ws.computeSpawns({ timeOfDay: t, weather: we, windy: we === 'wind', weatherTags: [we], ignoreBeacon: true }, { lat: 40.6 + i * 0.05, lon: -74.1 + j * 0.05 });
        wildN += list.length; wild += list.filter(s => s.mon === 101).length;
      }
      let gift101 = 0;
      for (let i = 0; i < 6000; i++) if (__ws.giftRollDrone(Math.random, i % 2 === 0).mon === 101) gift101++;
      let snow101 = 0, snowN = 0;
      for (let i = 0; i < 300; i++) {
        const rw = __ws.snowmanReward({ id: 'smoke-snow-' + i });
        if (rw && rw.parts) { snowN++; if (rw.parts.num === 101) snow101++; }
      }
      __ws.openJournal && __ws.openJournal();
      const cells = [...document.querySelectorAll('.dex-cell')].map(b => b.dataset.dex);
      const w101 = __ws.monWorldWeight(__ws.MON.find(m => m.num === 101), { timeOfDay: 'day', weather: 'clear', weatherTags: ['clear'] });
      return { nwcOn: NWC.on(), gym101, gymN, duel101, duelN, wild, wildN, gift101, snow101, snowN, dexHas101: cells.includes('101'), dexCells: cells.length, w101 };
    });
    wrap('live, event dormant: no Bleedwing in gym squads', r.nwcOn === false && r.gym101 === 0, JSON.stringify({ gym101: r.gym101, gymN: r.gymN }));
    wrap('live, event dormant: no Bleedwing in NPC duels (Community Field)', r.duel101 === 0, JSON.stringify({ duel101: r.duel101, duelN: r.duelN }));
    wrap('live, event dormant: no Bleedwing in regular wild spawns', r.wild === 0 && r.wildN > 500, JSON.stringify({ wild: r.wild, wildN: r.wildN, w101: r.w101 }));
    wrap('live, event dormant: no Bleedwing from GoodBang GiftCards', r.gift101 === 0, JSON.stringify({ gift101: r.gift101 }));
    wrap('live, event dormant: no Bleedwing parts from snowmen', r.snow101 === 0, JSON.stringify({ snow101: r.snow101, snowN: r.snowN }));
    wrap('live, event dormant: Bleedwing hidden in the WhoopDex for pilots who never saw it', r.dexHas101 === false, JSON.stringify({ dexHas101: r.dexHas101, dexCells: r.dexCells }));

    // HARD OFF SWITCH shipped locked (WS_DATA.NWC_EVENT.hardOff = true): even inside the Mar 6 2027 window with a trusted clock,
    // on the live channel and with a planted test preview, NWC stays off and hidden (no gym/shop pins, no Bleedwing in the Dex, no test controls).
    const MAR = new Date('2027-03-06T14:00:00-05:00').getTime();
    const INN = 'mock=43.02852,-76.01872';
    for (const [label, extra, plant] of [['live channel', '', false], ['test preview planted', '', true]]) {
      const h = await L.open(at(MAR), { mock: '43.02852,-76.01872' });
      if (plant) {
        await h.evaluate(() => localStorage.setItem('whoopscout.nwcTest', JSON.stringify({ on: true, lat: 43.02852, lon: -76.01872, intervalMin: 10, scaledHp: true, forceAt: Date.now() })));
        await h.reload({ waitUntil: 'domcontentloaded' });
        await h.waitForFunction(() => window.__ws && __ws.map && __ws.save, { timeout: 45000 });
        await new Promise(r => setTimeout(r, 1500));
      }
      const ho = await h.evaluate(() => {
        window.WS_CHANNEL = 'live';
        try { __ws.refreshSpots(true); } catch (e) {}
        __ws.openJournal && __ws.openJournal();
        const cells = [...document.querySelectorAll('.dex-cell')].map(b => b.dataset.dex);
        __ws.closeAll && __ws.closeAll();
        __ws.openSettings();
        const kinds = [...new Set((__ws.spots || []).map(s => s.kind))];
        const out = {
          flag: WS_DATA.NWC_EVENT.hardOff, hardOff: NWC.hardOff(), on: NWC.on(), isTest: NWC.isTest(),
          win: !!NWC.currentWindow(), pins: kinds.filter(k => /nwc/i.test(k)), dexHas101: cells.includes('101'),
          controls: ['st-nwc-block', 'st-nwc-start', 'st-nwc-end', 'st-nwc-now'].filter(i => document.getElementById(i)),
          dom: document.querySelectorAll('[id^="nwc-"], .nwc-banner, .nwc-badge').length
        };
        return out;
      });
      await h.screenshot({ path: require('path').resolve(__dirname, '../../notes/release-1.0.4/shots/hardoff-' + (plant ? 'test-preview' : 'live') + '-mar6-2027.png') }).catch(() => {});
      wrap('HARD OFF: ' + label + ', Mar 6 2027 trusted clock at the inn: NWC stays off and hidden', ho.flag === true && ho.hardOff === true && ho.on === false && ho.isTest === false && !ho.win && ho.pins.length === 0 && ho.dexHas101 === false && ho.controls.length === 0 && ho.dom === 0, JSON.stringify(ho));
      await h.close();
    }

    // Event on (Mar 6 2027, live channel, trusted clock): Dex shows Bleedwing again.
    // NWC-EVENT hard off switch: unlock the kill flag in-test on this page so the event itself is still tested.
    const q = await L.open(at(MAR));
    await q.evaluate(() => { WS_DATA.NWC_EVENT.hardOff = false; });
    const ev = await q.evaluate(() => {
      __ws.openJournal && __ws.openJournal();
      const cells = [...document.querySelectorAll('.dex-cell')].map(b => b.dataset.dex);
      return { on: NWC.on(), dexHas101: cells.includes('101'), dexCells: cells.length };
    });
    wrap('Mar 6 2027 event window: Bleedwing is back in the WhoopDex', ev.on === true && ev.dexHas101 === true && ev.dexCells === r.dexCells + 1, JSON.stringify(ev));

    // Pilot who already spotted Bleedwing keeps it in the Dex while dormant
    const s = await L.open('');
    const seen = await s.evaluate(() => {
      __ws.save.dex = __ws.save.dex || {};
      __ws.save.dex[101] = 1;
      __ws.openJournal && __ws.openJournal();
      const cells = [...document.querySelectorAll('.dex-cell')].map(b => b.dataset.dex);
      return { on: NWC.on(), dexHas101: cells.includes('101') };
    });
    wrap('pilot who already spotted Bleedwing still sees it in the WhoopDex', seen.on === false && seen.dexHas101 === true, JSON.stringify(seen));
    wrap('no page errors', L.errs.length === 0, L.errs.join(' | '));
  } catch (e) {
    fails++; console.log('FAIL  exception ' + (e && e.stack || e));
  }
  await L.close();
  console.log(fails ? `DONE with ${fails} failure(s)` : 'DONE all pass');
  process.exit(fails ? 1 : 0);
})();
