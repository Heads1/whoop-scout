// 1.0.4 (b96, extended for b97 with the NWC hard off switch checks) packaged-build check: serves the www extracted from the signed APK (live channel) and checks NWC dormancy, test controls hidden,
// hidden Xmas Day / New Year / golden still work on their dates, and screenshots the patch notes screen.
// Run: PKG_ROOT=<extracted assets/www> OUT=<dir> NODE_PATH=/workspace/bag50/node_modules node pkg_check.js
const { launch, check, w, at } = require('/workspace/nwc-finale/pkg95/lib_pkg');
const OUT = process.env.OUT || '/tmp/rel104/shots/';
(async () => {
  const L = await launch(); let bad = 0; const C = (n, ok, d) => { check(n, ok, d); if (!ok) bad++; };
  let p = await L.open('', { fresh: true });
  const info = await p.evaluate(() => {
    const N = WS_DATA.PATCH_NOTES, txt = JSON.stringify(N);
    return { ch: window.WS_CHANNEL, ver: N.version, txt, on: !!(window.NWC && NWC.on()), kinds: [...new Set(__ws.spots.map(s => s.kind))] };
  });
  C('packaged www: live channel, patch notes version 1.0.4 (no test label)', info.ch === 'live' && info.ver === '1.0.4' && !/test/i.test(info.ver), JSON.stringify({ ch: info.ch, ver: info.ver }));
  C('patch notes never mention NWC / event / raid / Xmas / New Year / Santa / golden / Multiprops / WeBleed', !/nwc|northeast|champs|raid|webleed|bleed|xmas|christmas|new year|santa|golden|multiprops|test build/i.test(info.txt), '');
  C('NWC dormant: NWC.on() false, no NWC gym/shop pins on the map', !info.on && !info.kinds.some(k => /nwc/i.test(k)), JSON.stringify(info.kinds));
  // Settings: nothing test-ish exposed, even with test flags planted in storage
  const st = await p.evaluate(() => {
    localStorage.setItem('whoopscout.nwcTest', JSON.stringify({ on: true }));
    localStorage.setItem('whoopscout.testEvent', 'xmasday');
    __ws.closeAll(); __ws.openSettings();
    const el = document.getElementById('layer') || document.body;
    const t = document.body.innerText;
    return {
      hooks: __ws.testHooksAllowed(), preview: __ws.testEventPreview(), nwcOn: !!NWC.on(), xmasDay: !!__ws.xmasDayCtx(), odds: __ws.goldenOdds(),
      ids: ['st-test-events-card', 'st-preview-xmas', 'st-preview-nyd', 'st-nwc-start', 'st-nwc-end', 'st-nwc-now'].filter(i => document.getElementById(i)),
      hasTutorial: !!document.getElementById('st-tutorial') && /Replay/i.test(document.getElementById('st-tutorial-card').innerText),
      txtHit: (t.match(/nwc|northeast|whoop champs|test event|webleed|slider|debug|new year|xmas|christmas/ig) || [])
    };
  });
  await p.screenshot({ path: OUT + 'settings.png' });
  C('Settings: no Test events card, no Xmas/New Year toggles, no NWC controls; planted test flags are inert; Tutorial replay is present',
    !st.hooks && st.preview === '' && !st.nwcOn && !st.xmasDay && st.odds === 200 && st.ids.length === 0 && st.hasTutorial && st.txtHit.length === 0, JSON.stringify(st));
  await p.evaluate(() => { localStorage.removeItem('whoopscout.nwcTest'); localStorage.removeItem('whoopscout.testEvent'); });
  // Gym Bosses list: no NWC / Multiprops name
  const gl = await p.evaluate(async () => { __ws.closeAll(); __ws.openLeaders(); await new Promise(r => setTimeout(r, 600)); return document.body.innerText; });
  await p.screenshot({ path: OUT + 'gym-bosses.png' });
  C('Gym Bosses list: Multiprops is not named, WeBleedMan/NWC not shown', !/multiprops|webleed|bleed|northeast/i.test(gl), (gl.match(/multiprops|webleed|bleed/ig) || []).join(','));
  await p.close();
  // Hidden holiday features on their dates (server clock faked, live channel)
  const dates = { xmasDay: Date.parse('2026-12-25T12:00:00-05:00'), nyd: Date.parse('2027-01-01T12:00:00-05:00'), nwcWindow: Date.parse('2027-03-06T12:00:00-05:00'), plain: Date.parse('2026-12-11T22:00:00-05:00') };
  const res = {};
  for (const [k, ts] of Object.entries(dates)) {
    const q = await L.open(at(ts), { fresh: true });
    res[k] = await q.evaluate(() => ({ xmasOn: !!__ws.xmasOn(), xmasDay: !!__ws.xmasDayCtx(), golden: !!__ws.goldenDayCtx(), odds: __ws.goldenOdds(), nwc: !!NWC.on(), santaListed: __ws.listedLeaders().some(l => l.xmasOnly || /santa/i.test(l.name || l.id)) }));
    await q.close();
  }
  console.log(JSON.stringify(res));
  C('Dec 11: Xmas season on (Buff Santa gym boss listed), but Xmas Day surprise not active, NWC off', res.plain.xmasOn && res.plain.santaListed && !res.plain.xmasDay && !res.plain.nwc, JSON.stringify(res.plain));
  C('Dec 25: hidden Xmas Day surprise active', res.xmasDay.xmasDay && res.xmasDay.xmasOn, JSON.stringify(res.xmasDay));
  C('Jan 1: hidden Golden Day active, 1-in-200 odds', res.nyd.golden && res.nyd.odds === 200, JSON.stringify(res.nyd));
  // b97: NWC hard off switch. The packaged data must ship hardOff: true, and inside the Mar 6 2027 window (trusted clock) NWC must stay off and hidden.
  const hq = await L.open(at(dates.nwcWindow), { fresh: true, mock: '43.02852,-76.01872' });
  const ho = await hq.evaluate(() => {
    localStorage.setItem('whoopscout.nwcTest', JSON.stringify({ on: true, lat: 43.02852, lon: -76.01872, intervalMin: 10, forceAt: Date.now() }));
    const r = { flag: WS_DATA.NWC_EVENT.hardOff, hardOff: !!(NWC.hardOff && NWC.hardOff()), on: !!NWC.on(), isTest: !!NWC.isTest(), win: !!NWC.currentWindow(), kinds: [...new Set(__ws.spots.map(s => s.kind))] };
    __ws.closeAll(); __ws.openSettings();
    r.controls = ['st-test-events-card', 'st-nwc-block', 'st-nwc-start', 'st-nwc-end', 'st-nwc-now'].filter(i => document.getElementById(i));
    r.settingsHit = (document.body.innerText.match(/test event|northeast|whoop champs|nwc|webleed/ig) || []);
    localStorage.removeItem('whoopscout.nwcTest');
    return r;
  });
  await hq.close();
  C('packaged build: NWC hard off switch is shipped ON (NWC_EVENT.hardOff === true)', ho.flag === true && ho.hardOff === true, JSON.stringify({ flag: ho.flag }));
  C('Mar 6 2027 (event window, trusted clock, at the inn, test preview planted): NWC stays off and hidden, no gym/shop pins, no NWC/Test events controls', !res.nwcWindow.nwc && !ho.on && !ho.isTest && !ho.win && !ho.kinds.some(k => /nwc/i.test(k)) && ho.controls.length === 0 && ho.settingsHit.length === 0, JSON.stringify(ho));
  console.log('page errors: ' + L.errs.length + (L.errs.length ? ' ' + L.errs.slice(0, 3).join(' | ') : ''));
  console.log(bad ? bad + ' FAIL' : 'ALL PASS');
  await L.close();
})().catch(e => { console.error(e); process.exit(1); });
