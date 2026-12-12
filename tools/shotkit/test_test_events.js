// NWC-EVENT (REMOVE-CLAUSE: the st-nwc-start/end/now assertions are about the NWC test controls; keep the Xmas/New Year checks)
// Settings → Test events: test/pre-release only (never live). Toggles are local, mutually exclusive,
// and drive the Xmas Day / New Year's Day previews (light stays out; golden odds 1 in 3).
const { launch, check, w, at } = require('./xmas_smoke_lib');
// NWC-EVENT hard off switch: this smoke tests the event itself, so it unlocks the kill flag in-test (shipped default stays locked).
(async () => {
  const L = await launch({ nwcUnlock: true });
  try {
    let p = await L.open('');
    await p.evaluate(() => { try { localStorage.removeItem('whoopscout.testEvent'); } catch (e) {} __ws.setTestEventPreview(''); });
    const off = await p.evaluate(() => {
      __ws.openSettings();
      return {
        allowed: __ws.testHooksAllowed(),
        channel: window.WS_CHANNEL,
        card: !!document.getElementById('st-test-events-card'),
        xmas: !!document.getElementById('st-preview-xmas'),
        nyd: !!document.getElementById('st-preview-nyd'),
        night: !!document.getElementById('st-night'),
        any: !!document.getElementById('st-any'),
        preview: __ws.testEventPreview(),
        odds: __ws.goldenOdds(),
        xmasOn: __ws.xmasOn(),
        xmasDay: !!__ws.xmasDayCtx(),
        goldenDay: !!__ws.goldenDayCtx(),
        nwcStart: !!document.getElementById('st-nwc-start'),
        nwcEnd: !!document.getElementById('st-nwc-end'),
        nwcNow: !!document.getElementById('st-nwc-now')
      };
    });
    check('dev/test channel: Test events section is present with both toggles; existing settings remain',
      off.allowed && off.card && off.xmas && off.nyd && off.night && off.any && off.preview === '' && off.channel !== 'live',
      JSON.stringify(off));
    check('dev/test channel: Northeast Whoop Champs test controls are added without hiding Xmas/NYD toggles',
      off.nwcStart && off.nwcEnd && off.nwcNow && off.xmas && off.nyd && off.any,
      JSON.stringify({ nwcStart: off.nwcStart, nwcEnd: off.nwcEnd, nwcNow: off.nwcNow, xmas: off.xmas, nyd: off.nyd }));
    check('toggles off: golden odds stay 1 in 200 and date gates follow the real calendar',
      off.odds === 200 && off.goldenDay === false, JSON.stringify({ odds: off.odds, goldenDay: off.goldenDay, xmasDay: off.xmasDay }));

    // Live channel: section hidden and previews inert even if localStorage is set
    const live = await p.evaluate(() => {
      localStorage.setItem('whoopscout.testEvent', 'xmasday');
      const prev = window.WS_CHANNEL;
      window.WS_CHANNEL = 'live';
      __ws.closeAll();
      __ws.openSettings();
      const out = {
        allowed: __ws.testHooksAllowed(),
        preview: __ws.testEventPreview(),
        card: !!document.getElementById('st-test-events-card'),
        night: !!document.getElementById('st-night'),
        ctx: !!__ws.xmasDayCtx(),
        odds: __ws.goldenOdds(),
        nwcStart: !!document.getElementById('st-nwc-start'),
        nwcOn: !!(window.NWC && NWC.on())
      };
      window.WS_CHANNEL = prev;
      localStorage.removeItem('whoopscout.testEvent');
      return out;
    });
    check('Test events section is absent in live builds, and a stored preview is ignored (odds stay 200)',
      live.allowed === false && live.preview === '' && live.card === false && live.night === true && live.odds === 200 && live.nwcStart === false && live.nwcOn === false,
      JSON.stringify(live));

    // URL test hooks must also be inert on the live channel (mid-year, so calendar gates are off)
    const JUN = new Date(2027, 5, 15, 12).getTime();
    const q = await L.open(at(JUN) + '&xmasday=1&forcegolden=1&xmas=1');
    const liveOv = await q.evaluate(() => {
      window.WS_CHANNEL = 'live';
      __ws.closeAll();
      __ws.openSettings();
      return {
        hooks: __ws.testHooksAllowed(),
        preview: __ws.testEventPreview(),
        xmasDay: !!__ws.xmasDayCtx(),
        goldenDay: !!__ws.goldenDayCtx(),
        xmasOn: __ws.xmasOn(),
        card: !!document.getElementById('st-test-events-card'),
        odds: __ws.goldenOdds()
      };
    });
    await q.close();
    check('live: ?xmasday/?forcegolden/?xmas are inert, Test events is hidden, odds stay 200',
      liveOv.hooks === false && liveOv.preview === '' && liveOv.xmasDay === false && liveOv.goldenDay === false && liveOv.xmasOn === false && liveOv.card === false && liveOv.odds === 200,
      JSON.stringify(liveOv));

    // Fresh page so the in-page live-channel flip above cannot leave Settings / tick state around.
    await p.close();
    p = await L.open('');
    await p.evaluate(() => { try { localStorage.removeItem('whoopscout.testEvent'); } catch (e) {} __ws.setTestEventPreview(''); });

    // Preview Xmas Day: local only, mutually exclusive, light stays out immediately
    await p.evaluate(() => { __ws.closeAll(); __ws.setTestEventPreview('xmasday'); });
    const xm = await p.evaluate(() => {
      const stored = localStorage.getItem('whoopscout.testEvent');
      const inSave = !!(__ws.save && __ws.save.testEvent);
      const win = __ws.xmasDayWindow();
      return {
        stored, inSave, preview: __ws.testEventPreview(), on: __ws.xmasOn(),
        ctx: !!__ws.xmasDayCtx(), winActive: !!(win && win.active),
        odds: __ws.goldenOdds(), golden: !!__ws.goldenDayCtx()
      };
    });
    const lightOn = await p.evaluate(() => {
      __ws.closeAll();          // a just-opened gift box hides the light until it is dismissed
      __ws.xmasDayTick();
      return __ws.xmasDayLightOn;
    });
    check('Preview Xmas Day: localStorage only (not cloud save), Xmas Day on, light window is immediately active, golden preview off',
      xm.stored === 'xmasday' && xm.inSave === false && xm.preview === 'xmasday' && xm.on && xm.ctx && xm.winActive && xm.odds === 200 && xm.golden === false,
      JSON.stringify(xm) + ' light=' + lightOn);
    check('Preview Xmas Day: the golden light comes out right away (no hourly wait)', lightOn === true);

    // Switching to New Year's Day turns Xmas preview off
    const ny = await p.evaluate(() => {
      __ws.setTestEventPreview('golden');
      const stored = localStorage.getItem('whoopscout.testEvent');
      __ws.syncXmasClass && null;
      // apply the same side effects a reload would: class + tick
      document.documentElement.classList.toggle('ws-xmas', __ws.xmasOn());
      __ws.xmasDayTick();
      return {
        stored, preview: __ws.testEventPreview(), xmasOn: __ws.xmasOn(), xmasDay: !!__ws.xmasDayCtx(),
        light: __ws.xmasDayLightOn, odds: __ws.goldenOdds(), golden: !!__ws.goldenDayCtx(),
        cls: document.documentElement.classList.contains('ws-xmas')
      };
    });
    check("Preview New Year's Day: mutually exclusive, Xmas event off, golden day on, odds raised to 1 in 3",
      ny.stored === 'golden' && ny.preview === 'golden' && ny.xmasOn === false && ny.xmasDay === false && ny.odds === 3 && ny.golden === true && ny.cls === false,
      JSON.stringify(ny));

    // Turning off restores normal odds
    const back = await p.evaluate(() => { __ws.setTestEventPreview(''); return { preview: __ws.testEventPreview(), odds: __ws.goldenOdds(), stored: localStorage.getItem('whoopscout.testEvent') || '' }; });
    check('preview off: odds back to 1 in 200 and no stored preview', back.preview === '' && back.odds === 200 && back.stored === '', JSON.stringify(back));

    check('no page errors', L.errs.length === 0, L.errs.slice(0, 3).join(' | '));
  } finally { await L.close(); }
})().catch(e => { console.log('FAIL  crashed: ' + e.message); process.exit(1); });
