// NWC-EVENT (REMOVE: event screenshot script)
// Screenshots for the unpublished v88 NWC follow-up.
const fs = require('fs');
const path = require('path');
const { launch, w } = require('./xmas_smoke_lib');
const OUT = path.resolve(__dirname, '../../notes/nwc-test-shots');
fs.mkdirSync(OUT, { recursive: true });

const stFake = () => ({
  id: 'test-shot', start: Date.now() - 40000, end: Date.now() + 200000,
  maxHp: 800, hp: 0,
  pilots: { pilot: { name: 'Heads', dmg: 620 }, p2: { name: 'OG', dmg: 180 } },
  board: [{ uid: 'pilot', name: 'Heads', dmg: 620 }, { uid: 'p2', name: 'OG', dmg: 180 }],
  cleared: true
});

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

    const jumpGym = async () => {
      await q.evaluate(() => {
        if (__ws.map) {
          const v = NWC.venue();
          __ws.map.jumpTo({ center: [v.lon, v.lat], zoom: 16.6, pitch: 55, bearing: 20 });
        }
      });
      await w(900);
    };
    await jumpGym();
    await q.screenshot({ path: path.join(OUT, '01-map-gym.png'), type: 'png' });

    // Grey gym + timer, day then night
    await q.evaluate(() => {
      const win = NWC.currentWindow() || { start: Date.now() - 2000, end: Date.now() + 1000 };
      NWC.setGymCooldown(win);
      if (__ws.refreshSpots) __ws.refreshSpots(true);
    });
    await jumpGym();
    await q.screenshot({ path: path.join(OUT, '04-gym-timer-day.png'), type: 'png' });

    await q.evaluate(() => {
      if (__ws.setNightMode) __ws.setNightMode(true);
      if (__ws.setDemoEnv) __ws.setDemoEnv('night');
    });
    await w(800);
    await jumpGym();
    await q.screenshot({ path: path.join(OUT, '05-gym-timer-night.png'), type: 'png' });
    await q.evaluate(() => {
      if (__ws.setNightMode) __ws.setNightMode(false);
      if (__ws.setDemoEnv) __ws.setDemoEnv('day');
    });
    await w(400);

    // Force a live raid window again and open the fight + timing overlay
    await q.evaluate(() => { NWC.spawnRaidNow(); });
    await w(400);
    await q.evaluate(() => {
      const win = NWC.currentWindow();
      if (win && NWC.openRaid) NWC.openRaid(win);
    });
    await w(1200);
    await q.evaluate(() => {
      window.__nwcShotSt = {
        id: 'test-shot', start: Date.now() - 40000, end: Date.now() + 200000,
        maxHp: 800, hp: 0,
        pilots: { pilot: { name: 'Heads', dmg: 620 }, p2: { name: 'OG', dmg: 180 } },
        board: [{ uid: 'pilot', name: 'Heads', dmg: 620 }, { uid: 'p2', name: 'OG', dmg: 180 }],
        cleared: true
      };
      const toast = document.getElementById('toasts'); if (toast) toast.innerHTML = '';
      const b = document.querySelector('.nwc-move'); if (b) b.click();
    });
    await w(500);
    await q.screenshot({ path: path.join(OUT, '06-raid-timing.png'), type: 'png' });

    // End sequence: KO → totals → drops
    await q.evaluate(() => {
      const layer = document.querySelector('.layer-item') || document.querySelector('#layer .gscreen') || document.body;
      const d = __ws.makeMonDrone(26, { nwcVariant: true, red: true, shiny: true, origin: 'NWC test preview', preview: true, name: 'WeBleed Milliant' });
      if (d) { d.nwcVariant = true; d.red = true; d.preview = true; d.shiny = true; d.name = 'WeBleed Milliant'; }
      window.__nwcShotDrop = d;
      NWC.showKoScene(layer, window.__nwcShotSt, d, { key: 'top:nwc_jersey', name: 'weBLEED Jersey' }, true);
    });
    await w(600);
    await q.screenshot({ path: path.join(OUT, '07-ko.png'), type: 'png' });

    await q.evaluate(() => {
      const layer = document.querySelector('.layer-item') || document.body;
      const d = window.__nwcShotDrop;
      NWC.showTotals(layer, window.__nwcShotSt, d, { key: 'top:nwc_jersey', name: 'weBLEED Jersey' }, true);
    });
    await w(400);
    await q.screenshot({ path: path.join(OUT, '08-totals.png'), type: 'png' });

    await q.evaluate(() => {
      const layer = document.querySelector('.layer-item') || document.body;
      const d = window.__nwcShotDrop;
      NWC.showCleared(layer, window.__nwcShotSt, d, { key: 'top:nwc_jersey', name: 'weBLEED Jersey' }, true);
    });
    await w(400);
    await q.screenshot({ path: path.join(OUT, '09-cleared.png'), type: 'png' });
    await q.evaluate(() => { if (__ws.closeAll) __ws.closeAll(); });

    // Shop storefront logo
    await q.evaluate(() => {
      const shop = (__ws.spots || []).find(s => s.kind === 'nwcshop');
      if (shop) __ws.openShop(shop);
    });
    await w(800);
    await q.screenshot({ path: path.join(OUT, '10-shop-logo.png'), type: 'png' });
    await q.evaluate(() => { if (__ws.closeAll) __ws.closeAll(); });

    // Character wearing the new shop items (front view)
    await q.evaluate(async () => {
      const wrap = document.createElement('div');
      wrap.id = 'nwc-wear-shot';
      wrap.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#E8EEF4;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;';
      const c = document.createElement('canvas');
      c.width = 600; c.height = 800;
      c.style.width = '300px'; c.style.height = '400px';
      c.style.background = '#E8EEF4';
      wrap.appendChild(c);
      const cap = document.createElement('div');
      cap.style.cssText = 'font:800 13px/1.35 system-ui,sans-serif;color:#0F172A;text-align:center;padding:0 16px;';
      cap.innerHTML = 'WeBleed Hoodie $H 220<br>Cap $H 110 · Socks $H 70 · Sweatband $H 55';
      wrap.appendChild(cap);
      document.body.appendChild(wrap);
      const av = Object.assign({}, window.WS_PLAYER.defaultAvatar(), {
        top: 'nwc_hoodie', hat: 'nwc_cap', nwcSocks: true, nwcSweatband: true,
        shoe: 'sneakers', pack: 'none', bottom: 'joggers',
        fpvGoggles: false, headphones: false, neckGoggles: false, eyewear: 'none', foamFinger: false
      });
      await new Promise(res => {
        let n = 0;
        const draw = () => {
          const { canvas: off, allLoaded } = WS_PLAYER.composeOffscreen(av, {}, draw, 'front');
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#E8EEF4';
          ctx.fillRect(0, 0, 600, 800);
          if (off) ctx.drawImage(off, 0, 0);
          if (allLoaded || n++ > 8) res();
        };
        draw();
        setTimeout(res, 1200);
      });
    });
    await w(400);
    await q.screenshot({ path: path.join(OUT, '11-character-items.png'), type: 'png' });

    // Keep a legacy alias for the cleared screen
    fs.copyFileSync(path.join(OUT, '09-cleared.png'), path.join(OUT, '03-raid-cleared.png'));
    console.log('wrote', OUT);
  } finally {
    await L.close();
  }
})();
