// NWC-EVENT (REMOVE: event screenshot script)
// Sweatband-on-every-hairstyle contact sheet + Hats closet with the new tile.
const fs = require('fs');
const path = require('path');
const { launch, w } = require('./xmas_smoke_lib');
const OUT = path.resolve(__dirname, '../../notes/nwc-test-shots');
const CLO = path.resolve(__dirname, '../../game-web/img/items/clothing');
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const L = await launch();
  try {
    const p = await L.open('&shot=1', { settle: 2000 });
    const baked = await p.evaluate(async () => {
      const P = window.WS_PLAYER;
      const loadAll = (av) => new Promise((res) => {
        let n = 0;
        const tick = () => {
          const r = P.composeOffscreen(av, {}, tick, 'front');
          if (r.allLoaded || n++ > 24) res(r);
        };
        tick();
        setTimeout(() => res(P.composeOffscreen(av, {}, () => {}, 'front')), 2500);
      });
      const base = (extra) => Object.assign({}, P.defaultAvatar(), {
        fpvGoggles: false, headphones: false, neckGoggles: false, noseRing: false,
        foamFinger: false, nwcSocks: false, eyewear: 'none', pack: 'none',
        hat: 'none', nwcSweatband: true,
        hair: 'spiky', hairColor: '#1C1917', skin: '#F5CBA7', face: 0, body: 'm',
        top: 'tee', topColor: '#94A3B8',
        bottom: 'jeans', bottomColor: '#1E3A8A',
        shoe: 'sneakers', shoeColor: '#F8FAFC', beard: 'none'
      }, extra || {});
      const cropPng = (canvas, sx, sy, sw, sh, dw, dh) => {
        const c = document.createElement('canvas');
        c.width = dw; c.height = dh;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, dw, dh);
        return c.toDataURL('image/png');
      };
      // Closet tile: same tight head crop as the other hat icons.
      const hatIcon = await loadAll(base({}));
      const icon = cropPng(hatIcon.canvas, 218, 8, 164, 164, 160, 160);

      const styles = P.HAIRSTYLES;
      const portraits = {};
      for (const body of ['m', 'f']) {
        for (const h of styles) {
          const r = await loadAll(base({ body, hair: h.id }));
          portraits[body + ':' + h.id] = {
            label: h.label + (h.id === 'hoodup' ? ' (hidden)' : ''),
            data: cropPng(r.canvas, 180, 0, 240, 264, 200, 220)
          };
        }
      }
      return { icon, styles: styles.map(h => h.id), portraits };
    });

    // Write closet icon
    fs.writeFileSync('/tmp/acc_nwcSweatband.png', Buffer.from(baked.icon.split(',')[1], 'base64'));

    // Write portraits for the Python sheet
    const tmp = '/tmp/sweat_official';
    fs.mkdirSync(tmp, { recursive: true });
    const meta = [];
    for (const [k, v] of Object.entries(baked.portraits)) {
      const file = tmp + '/' + k.replace(':', '_') + '.png';
      fs.writeFileSync(file, Buffer.from(v.data.split(',')[1], 'base64'));
      meta.push({ key: k, label: v.label, file });
    }
    fs.writeFileSync(tmp + '/meta.json', JSON.stringify(meta));
    console.log('baked portraits', meta.length);
  } finally { await L.close(); }
})();
