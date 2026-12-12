// Cosmic clothing wired screenshots (phone portrait, ?gen2=1): a Clothing Store with a Cosmic stock row, and the wardrobe with the avatar wearing cosmic items.
// Run: NODE_PATH=/workspace/bag50/node_modules OUT=/path/out node tools/shotkit/shot_cosmic_wired.js
const path = require('path'), fs = require('fs');
const { launch, w } = require('./xmas_smoke_lib');
const OUT = path.resolve(process.env.OUT || path.join(__dirname, '../../notes/gen2/screens')); fs.mkdirSync(OUT, { recursive: true });
const shot = (p, n) => p.screenshot({ path: path.join(OUT, n + '.png') });
(async () => {
  const L = await launch();
  try {
    const p = await L.open('&gen2=1&lvl=30', { mock: '40.7812,-73.9665', settle: 2500 });
    await p.evaluate(() => { __ws.save.bux = 5000; });
    for (const [slot, tag] of [['top', '1_store_cosmic_top'], ['shoe', '2_store_cosmic_shoe']]) {
      const key = await p.evaluate(async (slot) => {
        const W = __ws, nap = ms => new Promise(r => setTimeout(r, ms));
        const base = Object.assign({}, W.spots.find(s => s.kind === 'shop') || {}, { kind: 'shop' });
        for (let i = 0; i < 3000; i++) {
          const s = Object.assign({}, base, { id: 'store-' + i }); const it = W.shopInventory(s).items.find(x => x.cosmic && x.slot === slot);
          if (it) { W.closeAll(); W.openShop(s); await nap(400); const row = document.querySelector('[data-srow="' + it.key + '"]'); if (row) row.scrollIntoView({ block: 'center' }); return it.key; }
        }
        return null;
      }, slot);
      console.log(tag, key); await w(800); await shot(p, tag);
    }
    // avatar wearing cosmic items, shown in the wardrobe
    await p.evaluate(async () => {
      const W = __ws, S = W.save; W.closeAll();
      ['top:cosmic_nebula_hoodie', 'bottom:cosmic_galaxy_jeans', 'shoe:cosmic_stardust_sneakers', 'hat:cosmic_ufo_snapback'].forEach(k => { if (!S.ownedClothes.includes(k)) S.ownedClothes.push(k); });
      S.avatar = Object.assign({ body: "m" }, S.avatar || {}, { top: 'cosmic_nebula_hoodie', bottom: 'cosmic_galaxy_jeans', shoe: 'cosmic_stardust_sneakers', hat: 'cosmic_ufo_snapback' });
      W.openWardrobe({ clothCat: 'top' }); await new Promise(r => setTimeout(r, 1800));
    });
    await w(1200); await shot(p, '3_wardrobe_wearing_cosmic');
    await p.evaluate(async () => { const S = __ws.save; S.avatar = Object.assign({ body: "m" }, S.avatar || {}, { top: 'cosmic_comet_windbreaker', bottom: 'cosmic_moon_cargo', shoe: 'cosmic_moonwalk_boots', hat: 'cosmic_comet_beanie' }); ['top:cosmic_comet_windbreaker', 'bottom:cosmic_moon_cargo', 'shoe:cosmic_moonwalk_boots', 'hat:cosmic_comet_beanie'].forEach(k => { if (!S.ownedClothes.includes(k)) S.ownedClothes.push(k); }); __ws.closeAll(); __ws.openWardrobe({ clothCat: 'shoe' }); await new Promise(r => setTimeout(r, 1800)); });
    await w(1200); await shot(p, '4_wardrobe_wearing_cosmic_2');
    console.log('errs', L.errs.length, L.errs.slice(0, 3));
  } finally { await L.close(); }
})();
