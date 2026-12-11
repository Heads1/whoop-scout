// NWC-EVENT (REMOVE: event screenshot script)
// Closet, shop, cap vs snapback, red crocs + black swatch, and raid timing at 412 / 360.
const fs = require('fs');
const path = require('path');
const { launch, w } = require('./xmas_smoke_lib');
const OUT = path.resolve(__dirname, '../../notes/nwc-test-shots');
fs.mkdirSync(OUT, { recursive: true });

const NWC_KEYS = [
  'hat:nwc_cap', 'hat:nwc_bucket', 'shoe:crocs',
  'top:nwc_hoodie', 'top:nwc_jersey', 'top:nwc_champs_tee',
  'acc:nwcSocks', 'acc:nwcSweatband', 'eyewear:nwc_shades', 'acc:foamFinger'
];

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

    await q.evaluate((keys) => {
      const save = __ws.save;
      save.ownedClothes = save.ownedClothes || [];
      for (const k of keys) if (!save.ownedClothes.includes(k)) save.ownedClothes.push(k);
      save.avatar = Object.assign({}, save.avatar, {
        hat: 'nwc_cap', shoe: 'crocs', shoeColor: '#0F172A',
        nwcSocks: true, nwcSweatband: false,
        top: 'tee', topColor: '#94A3B8',
        fpvGoggles: false, pack: 'none'
      });
      if (__ws.persist) __ws.persist();
    }, NWC_KEYS);

    // Hats grid
    await q.evaluate(() => {
      if (__ws.closeAll) __ws.closeAll();
      __ws.openCustomizer({ tab: 'clothes', clothCat: 'hat' });
    });
    await w(700);
    await q.screenshot({ path: path.join(OUT, '12-closet-hats.png'), type: 'png' });

    // Footwear grid (crocs + socks) with black swatch selected and red crocs on the character
    await q.evaluate(() => {
      if (__ws.closeAll) __ws.closeAll();
      const save = __ws.save;
      save.avatar.shoe = 'crocs';
      save.avatar.shoeColor = '#0F172A';
      save.avatar.nwcSocks = true;
      __ws.openCustomizer({ tab: 'clothes', clothCat: 'shoe' });
    });
    await w(700);
    await q.screenshot({ path: path.join(OUT, '13-closet-footwear-crocs-black.png'), type: 'png' });

    // Hats again with sweatband owned (tile visible); also used as socks+sweatband proof together with 13
    await q.evaluate(() => {
      if (__ws.closeAll) __ws.closeAll();
      const save = __ws.save;
      save.avatar.nwcSweatband = true;
      save.avatar.hat = 'none';
      __ws.openCustomizer({ tab: 'clothes', clothCat: 'hat' });
    });
    await w(700);
    await q.screenshot({ path: path.join(OUT, '14-closet-hats-sweatband.png'), type: 'png' });
    await q.evaluate(() => { if (__ws.closeAll) __ws.closeAll(); });

    // Shop with event items
    await q.evaluate(() => {
      const shop = (__ws.spots || []).find(s => s.kind === 'nwcshop');
      if (shop) __ws.openShop(shop);
    });
    await w(900);
    await q.screenshot({ path: path.join(OUT, '15-shop-event-items.png'), type: 'png' });
    await q.evaluate(() => { if (__ws.closeAll) __ws.closeAll(); });

    // WeBleed Cap vs blue Snapback side by side
    await q.evaluate(async () => {
      const wrap = document.createElement('div');
      wrap.id = 'nwc-cap-cmp';
      wrap.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#E8EEF4;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:12px;';
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:16px;align-items:flex-end;';
      const labels = document.createElement('div');
      labels.style.cssText = 'display:flex;gap:16px;font:800 14px/1.2 system-ui;color:#0F172A;';
      const P = window.WS_PLAYER;
      const mk = async (hat, hatColor) => {
        const av = Object.assign({}, P.defaultAvatar(), {
          fpvGoggles: false, pack: 'none', eyewear: 'none',
          nwcSocks: false, nwcSweatband: false, foamFinger: false,
          hat, hatColor, top: 'tee', topColor: '#94A3B8',
          bottom: 'jeans', bottomColor: '#1E3A8A',
          shoe: 'sneakers', shoeColor: '#F8FAFC'
        });
        const c = document.createElement('canvas');
        c.width = 600; c.height = 800;
        c.style.width = '180px'; c.style.height = '240px';
        c.style.background = '#E8EEF4';
        await new Promise(res => {
          let n = 0;
          const tick = () => {
            const r = P.composeOffscreen(av, {}, tick, 'front');
            const ctx = c.getContext('2d');
            ctx.clearRect(0,0,600,800);
            ctx.drawImage(r.canvas, 0, 0);
            if (r.allLoaded || n++ > 20) res();
          };
          tick();
          setTimeout(res, 2200);
        });
        return c;
      };
      row.appendChild(await mk('cap_fwd', '#0EA5E9'));
      row.appendChild(await mk('nwc_cap', null));
      labels.innerHTML = '<span style="width:180px;text-align:center">Snapback Cap</span><span style="width:180px;text-align:center">WeBleed Cap</span>';
      wrap.appendChild(row);
      wrap.appendChild(labels);
      document.body.appendChild(wrap);
    });
    await w(400);
    await q.screenshot({ path: path.join(OUT, '16-cap-vs-snapback.png'), type: 'png' });
    await q.evaluate(() => { const el = document.getElementById('nwc-cap-cmp'); if (el) el.remove(); });

    const raidShot = async (width, height, file) => {
      await q.setViewport({ width, height });
      await q.evaluate(() => {
        if (__ws.closeAll) __ws.closeAll();
        NWC.spawnRaidNow();
      });
      await w(300);
      await q.evaluate(() => {
        const win = NWC.currentWindow();
        if (win && NWC.openRaid) return NWC.openRaid(win);
      });
      await w(1000);
      await q.evaluate(() => {
        const toast = document.getElementById('toasts'); if (toast) toast.innerHTML = '';
        const b = document.querySelector('.nwc-move'); if (b) b.click();
      });
      await w(500);
      await q.screenshot({ path: path.join(OUT, file), type: 'png' });
      await q.evaluate(() => { if (__ws.closeAll) __ws.closeAll(); });
    };
    await raidShot(412, 915, '17-raid-timing-412.png');
    await raidShot(360, 800, '18-raid-timing-360.png');
    await q.setViewport({ width: 412, height: 915 });

    console.log('shots written to', OUT);
  } finally {
    await L.close();
  }
})();
