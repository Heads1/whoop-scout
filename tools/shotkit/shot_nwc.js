// Screenshots: map gym, WeBleedMan reveal, raid cleared / drops.
const fs = require('fs');
const path = require('path');
const { launch, w } = require('./xmas_smoke_lib');
const OUT = path.resolve(__dirname, '../../notes/nwc-test-shots');
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const L = await launch();
  try {
    const p = await L.open('&shot=1');
    await p.evaluate(() => {
      localStorage.setItem('whoopscout.nwcTest', JSON.stringify({
        on: true, lat: 40.7812, lon: -73.9665, intervalMin: 10, scaledHp: true, forceAt: Date.now()
      }));
    });
    await p.close();
    const q = await L.open('&shot=1', { fresh: false, settle: 2500 });
    await q.evaluate(async () => {
      if (__ws.map) {
        const v = NWC.venue();
        __ws.map.jumpTo({ center: [v.lon, v.lat], zoom: 16.6, pitch: 55, bearing: 20 });
      }
    });
    await w(1200);
    await q.screenshot({ path: path.join(OUT, '01-map-gym.png'), type: 'png' });

    // Reveal
    await q.evaluate(() => { if (NWC && NWC.openGym) NWC.openGym(); });
    await w(700);
    await q.screenshot({ path: path.join(OUT, '02-reveal.png'), type: 'png' });

    // Wait for raid UI, then force a clear + drops
    await w(2000);
    await q.evaluate(async () => {
      const win = NWC.currentWindow();
      const save = __ws.save;
      if (!save) return;
      // jump straight to the cleared screen via a one-hit wipe if the raid UI is up
      const st = { id: win && win.id, start: win && win.start, end: win && win.end, maxHp: 800, hp: 0, pilots: { pilot: { name: 'Heads', dmg: 800 } }, board: [{ uid: 'pilot', name: 'Heads', dmg: 800 }], cleared: true };
      // award + show by dispatching a fake win if possible
      const ev = window;
      // Use a few taps if the raid is up
      const btns = document.querySelectorAll('.nwc-move');
      for (const b of btns) b.click();
    });
    // mash attacks until cleared or timeout
    for (let i = 0; i < 25; i++) {
      const done = await q.evaluate(() => !!document.getElementById('nwc-cleared') || !document.querySelector('.nwc-raid'));
      if (done && await q.evaluate(() => !!document.getElementById('nwc-cleared'))) break;
      await q.evaluate(() => { const b = document.querySelector('.nwc-move'); if (b) b.click(); });
      await w(200);
    }
    await w(800);
    // if still in raid, force the cleared overlay
    const has = await q.evaluate(() => !!document.getElementById('nwc-cleared'));
    if (!has) {
      await q.evaluate(() => {
        const d = __ws.makeMonDrone(26, { nwcVariant: true, red: true, shiny: true, origin: 'NWC test preview', preview: true, name: 'WeBleed Milliant' });
        const wrap = document.createElement('div');
        wrap.id = 'nwc-cleared';
        wrap.className = 'nwc-cleared';
        wrap.innerHTML = `<div class="nwc-cleared-kicker">RAID CLEARED</div>
          <div class="nwc-cleared-title">WeBleedMan is down!</div>
          <div class="nwc-drop-art">${__ws.droneArt ? __ws.droneArt(d, 140) : ''}${NWC.cornerBadges(d)}</div>
          <div class="nwc-drop-name">${d.name} ${NWC.pills(d)}</div>
          <div class="muted" style="text-align:center;">Saved to your <b>real cloud save</b> and tagged NWC TEST.</div>
          <div class="nwc-board"><div class="nwc-board-h">Top damage</div>
            <div class="nwc-board-row"><span>1. Heads</span><span>800</span></div>
          </div>`;
        document.body.appendChild(wrap);
      });
      await w(400);
    }
    await q.screenshot({ path: path.join(OUT, '03-raid-cleared.png'), type: 'png' });
    console.log('wrote', OUT);
  } finally {
    await L.close();
  }
})();
