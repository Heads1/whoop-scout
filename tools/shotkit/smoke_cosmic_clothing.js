// Cosmic clothing smoke (pt759u): the 22 Gen 2 cosmic items stay completely hidden until Jan 2, 2027 (no store stock, wardrobe,
// Randomize, friend looks, preload list, DOM text or image request), then show up in the Clothing Stores, can be bought and worn
// (front view, male + female); the original Field Boots carry the fixed (tucked-collar) art. Dates are mocked like smoke_gen2_lock.js
// (clockguard + srvoffset fake the server clock; ?gen2=1/0 force it on/off on this test harness).
// Run: cd tools/shotkit && NODE_PATH=/workspace/bag50/node_modules node smoke_cosmic_clothing.js
const { launch, check: rawCheck, w, at } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
let fails = 0;
const check = (n, ok, d) => { rawCheck(n, ok, d); if (!ok) fails++; };
const PRE = new Date(2026, 11, 31, 23, 58, 0).getTime();
const POST = Date.parse('2027-01-02T05:00:00Z') + 30 * 1000;   // 30 s after the worldwide unlock (midnight Eastern)
const ITEMS = [
  ['top', 'cosmic_nebula_hoodie', 'Nebula Drift Hoodie', 220], ['top', 'cosmic_starfield_zip', 'Constellation Zip Hoodie', 200],
  ['top', 'cosmic_rocket_varsity', 'Rocket Club Varsity', 210], ['top', 'cosmic_supernova_flannel', 'Supernova Flannel', 115],
  ['top', 'cosmic_comet_windbreaker', 'Comet Trail Windbreaker', 170], ['top', 'cosmic_orbit_jersey', 'Ringed Planet Jersey', 150],
  ['top', 'cosmic_alien_tee', 'Little Green Visitor Tee', 95],
  ['bottom', 'cosmic_galaxy_jeans', 'Galaxy Wash Jeans', 110], ['bottom', 'cosmic_moon_cargo', 'Moon Crater Cargo Pants', 135],
  ['bottom', 'cosmic_star_joggers', 'Shooting Star Joggers', 105], ['bottom', 'cosmic_ufo_shorts', 'UFO Sighting Shorts', 85],
  ['bottom', 'cosmic_starlight_skirt', 'Starlight Skirt Leggings', 120],
  ['shoe', 'cosmic_stardust_sneakers', 'Stardust Sneakers', 95], ['shoe', 'cosmic_nebula_hightops', 'Nebula High-Tops', 130],
  ['shoe', 'cosmic_moonwalk_boots', 'Moonwalk Boots', 150], ['shoe', 'cosmic_alien_slipons', 'Area Checker Slip-Ons', 80],
  ['shoe', 'cosmic_alien_clogs', 'Glow Alien Clogs', 120],
  ['hat', 'cosmic_ufo_snapback', 'UFO Snapback', 115], ['hat', 'cosmic_planet_backcap', 'Saturn Backwards Cap', 95],
  ['hat', 'cosmic_comet_beanie', 'Shooting Star Beanie', 100], ['hat', 'cosmic_galaxy_fieldhat', 'Galaxy Field Hat', 140],
  ['hat', 'cosmic_moon_bucket', 'Crescent Moon Bucket Hat', 120] ];
const IDS = ITEMS.map(i => i[1]), NAMES = ITEMS.map(i => i[2]), KEYS = ITEMS.map(i => i[0] + ':' + i[1]);
const GW = path.resolve(__dirname, '../../game-web');
const sha = f => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex');

// stock of many stores over many days at the page's own mocked clock. Returns { 'i|d': [keys] }
function stockProbe(p, nStores, days, startMs) {
  return p.evaluate((nStores, days, startMs) => {
    const out = {}, profiles = {};
    for (let d = 0; d < days; d++) {
      const t = startMs + d * 86400000 + 12 * 3600000;
      for (let i = 0; i < nStores; i++) {
        const s = { id: 'store-' + i, kind: 'shop' };
        const inv = __ws.shopInventory(s, t);
        out[i + '|' + d] = inv.items.map(x => x.key);
        profiles[i] = __ws.storeProfile(s).mix;
      }
      for (let i = 0; i < 20; i++) out['m' + i + '|' + d] = __ws.shopInventory({ id: 'merch-' + i, kind: 'merch' }, t).items.map(x => x.key);
    }
    return { out, profiles };
  }, nStores, days, startMs);
}

(async () => {
  const L = await launch();
  const requested = [];
  try {
    // ================= BEFORE Jan 2 (real date gate, no override)
    let p = await L.open(at(PRE) + '&mockfriends=1&lvl=30', { settle: 2500 });
    const pre = await p.evaluate((IDS, NAMES, KEYS) => {
      const P = WS_PLAYER, D = WS_DATA, out = {};
      out.live = __ws.gen2Live;
      const lists = [].concat(P.TOPS, P.BOTTOMS, P.SHOES, P.HATS).map(x => x.id);
      out.inLists = IDS.filter(i => lists.includes(i));
      out.preload = P.allExpectedLayerFiles().filter(f => IDS.some(i => f.includes(i)));
      out.alias = Object.keys(window.WS_PLAYER).length && IDS.filter(i => false);
      out.catalog = KEYS.every(k => D.CLOTHES_CATALOG.some(c => c.key === k && c.gen2 === true && c.cosmic === true));
      out.locked = D.CLOTHES_CATALOG.filter(c => c.cosmic).every(c => __ws.gen2ItemLocked(c));
      // saved outfit that wears a cosmic item (test build / future save): normalises to the default look, never a cosmic layer
      const av = { body: 'f', top: 'cosmic_nebula_hoodie', bottom: 'cosmic_starlight_skirt', shoe: 'cosmic_alien_clogs', hat: 'cosmic_moon_bucket' };
      const n = P.normalizeAvatar(av);
      out.norm = [n.top, n.bottom, n.shoe, n.hat];
      const keys = []; for (const ang of P.ANGLES) for (const l of P.listLayers(av, {}, ang)) keys.push(l.key);
      out.layerHit = keys.filter(k => /cosmic_(nebula|starlight|alien|moon)/.test(k));
      // friend fallback
      const fl = __ws.friendLookOf({ look: { avatar: av, gear: {}, buddy: null } });
      out.friendAv = fl && [fl.avatar.top, fl.avatar.bottom, fl.avatar.shoe, fl.avatar.hat];
      // Randomize (everything "owned")
      const seen = new Set();
      for (let i = 0; i < 1500; i++) { const a = P.randomAvatar(i % 2 ? 'f' : 'm', KEYS, []); [a.top, a.bottom, a.shoe, a.hat].forEach(x => seen.add(x)); }
      out.randHit = IDS.filter(i => seen.has(i));
      return out;
    }, IDS, NAMES, KEYS);
    check('before: Gen 2 is off', pre.live === false);
    check('before: none of the 22 items is in the wardrobe lists (Tops/Bottoms/Shoes/Hats) or the preload list', pre.inLists.length === 0 && pre.preload.length === 0, pre.inLists.concat(pre.preload).join(','));
    check('before: all 22 catalog entries exist, tagged gen2 + locked', pre.catalog && pre.locked);
    check('before: a saved/friend outfit wearing cosmic items falls back to the defaults and draws no cosmic layer in any angle', pre.norm.every(x => !/cosmic_(nebula|starlight|alien|moon)/.test(x)) && pre.layerHit.length === 0 && pre.friendAv.every(x => !/cosmic_(nebula|starlight|alien|moon)/.test(x)), JSON.stringify([pre.norm, pre.friendAv, pre.layerHit]));
    check('before: Randomize (even when every cosmic key is "owned") never picks one (1500 rolls)', pre.randHit.length === 0, pre.randHit.join(','));
    const preStock = await stockProbe(p, 500, 10, new Date(2026, 11, 20).getTime());
    let preHit = 0, preN = 0;
    for (const k of Object.keys(preStock.out)) { preN++; if (preStock.out[k].some(x => /:cosmic_/.test(x))) preHit++; }
    check('before: no store or merch store stocks a cosmic item (' + preN + ' store-days, 500 stores x 10 rotations)', preHit === 0 && preN > 5000, preHit + ' hits');
    // crawl: own everything cosmic (test build), open every clothing screen + stores, scan the DOM + requests
    const crawl = await p.evaluate(async (IDS, NAMES, KEYS) => {
      const W = __ws, S = W.save, nap = ms => new Promise(r => setTimeout(r, ms)), hits = [], screens = [];
      S.ownedClothes = (S.ownedClothes || []).concat(KEYS); S.bux = 99999; W.persist();
      const esc = s => s.replace(/[.*+?^$|()[\]\\{}]/g, '\\$&');
      const re = new RegExp('(' + IDS.concat(NAMES).map(esc).join('|') + ')');
      const reGen2Cat = />\s*Cosmic\s*·/;
      const scan = label => { screens.push(label); const html = document.documentElement.outerHTML; const m = re.exec(html) || reGen2Cat.exec(html); if (m) hits.push({ label, hit: m[0] }); };
      const tryOpen = async (label, fn, ms = 500) => { try { W.closeAll(); await fn(); await nap(ms); scan(label); } catch (e) { hits.push({ label, hit: 'ERR ' + (e && e.message) }); } };
      await nap(800); scan('map');
      for (const tab of ['top', 'bottom', 'shoe', 'hat']) await tryOpen('wardrobe ' + tab, () => W.openWardrobe({ clothCat: tab }), 500);
      for (const [label, fn] of [['achievements', W.openAchievements], ['pilot', W.openPilot], ['settings', W.openSettings], ['journal', W.openJournal], ['item bag', W.openItemBag], ['friends', W.openFriends], ['patch notes', W.openPatchNotes]])
        if (typeof fn === 'function') await tryOpen(label, () => fn(), 500);
      await tryOpen('friend character', () => W.openFriendCharacter && W.openFriendCharacter({ uid: 'uid-kathy', name: 'Carbon Kathy' }), 600);
      let shops = 0;
      for (const sp of W.spots) { if ((sp.kind === 'shop' || sp.kind === 'merch') && shops < 6) { shops++; await tryOpen(sp.kind + ' ' + sp.id, () => W.openShop(sp), 500); } }
      const fake = Object.assign({}, W.spots.find(s => s.kind === 'shop') || {}, { id: 'store-777', kind: 'shop' });
      for (let i = 0; i < 40; i++) { fake.id = 'store-' + (700 + i); await tryOpen('fake store ' + i, () => W.openShop(fake), 120); }
      W.closeAll(); await nap(400); scan('map end');
      const imgs = performance.getEntriesByType('resource').map(e => e.name).filter(n => IDS.some(i => n.includes(i)));
      return { hits, screens: screens.length, imgs, shops };
    }, IDS, NAMES, KEYS);
    check('before: crawl of ' + crawl.screens + ' screens (wardrobe x4, achievements, pilot, journal, friends, ' + crawl.shops + ' real + 40 more stores...) shows no cosmic name, id, image path or Cosmic label', crawl.hits.length === 0 && crawl.screens > 50, JSON.stringify(crawl.hits.slice(0, 4)));
    check('before: no cosmic image (worn art or store icon) was ever requested', crawl.imgs.length === 0, crawl.imgs.slice(0, 4).join(' '));
    // the clock reaches Jan 2 while the app is open: items join the lists
    const flip = await p.evaluate(async (jump, IDS) => {
      const W = __ws, P = WS_PLAYER, real = Date.now.bind(Date);
      Date.now = () => real() + jump; W.syncGen2();
      const lists = [].concat(P.TOPS, P.BOTTOMS, P.SHOES, P.HATS).map(x => x.id);
      const r = { live: W.gen2Live, inLists: IDS.filter(i => lists.includes(i)).length, preload: P.allExpectedLayerFiles().filter(f => IDS.some(i => f.includes(i))).length };
      Date.now = real; return r;
    }, POST - PRE, IDS);
    check('at Jan 2 (app left open): the 22 items join the wardrobe lists and preload list by themselves', flip.live && flip.inLists === 22 && flip.preload === 38, JSON.stringify(flip));
    await p.close();

    // ================= the original Field Boots carry the fixed art (not gen2-locked, so also before Jan 2)
    p = await L.open(at(PRE));
    const fixedDir = '/workspace/cosmic-clothes/fixed-originals/';
    if (fs.existsSync(fixedDir)) check('original boots: shoe_m_boots / shoe_f_boots are byte-identical to the approved fixed-originals', sha(GW + '/img/player/shoe_m_boots.webp') === sha(fixedDir + 'shoe_m_boots.webp') && sha(GW + '/img/player/shoe_f_boots.webp') === sha(fixedDir + 'shoe_f_boots.webp'));
    const boots = await p.evaluate(async () => {
      const ld = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
      const px = img => { const c = document.createElement('canvas'); c.width = 600; c.height = 800; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, 600, 800).data; };
      const ext = (d, y) => { let a = -1, b = -1; for (let x = 0; x < 600; x++) if (d[(y * 600 + x) * 4 + 3] > 40) { if (a < 0) a = x; b = x; } return [a, b]; };
      const out = {};
      for (const g of ['m', 'f']) {
        const boot = await ld('img/player/shoe_' + g + '_boots.webp'); const jog = await ld('img/player/bot_' + g + '_joggers.webp'); const jea = await ld('img/player/bot_' + g + '_jeans.webp');
        const moon = await ld('img/player/shoe_' + g + '_cosmic_moonwalk_boots.webp');
        if (!boot || !jog || !jea || !moon) { out[g] = null; continue; }
        const b = px(boot), j = px(jog), e = px(jea), m = px(moon);
        let worst = 0, worstMoon = 0;
        for (let y = 641; y < 655; y++) {
          const [bl, br] = ext(b, y), [ml, mr] = ext(m, y), [jl, jr] = ext(j, y), [el, er] = ext(e, y);
          worst = Math.max(worst, Math.max(jl, el) - bl, br - Math.min(jr, er));   // how far the collar sticks out past the narrowest long pant
          worstMoon = Math.max(worstMoon, Math.max(jl, el) - ml, mr - Math.min(jr, er));
        }
        out[g] = { worst, worstMoon, size: [boot.naturalWidth, boot.naturalHeight] };
      }
      return out;
    });
    check('original boots: male + female collars sit inside the long pant legs (<= 3px past jeans/joggers, was ~12px); Moonwalks match', ['m', 'f'].every(g => boots[g] && boots[g].worst <= 3 && boots[g].worstMoon <= 3 && boots[g].size[0] === 600 && boots[g].size[1] === 800), JSON.stringify(boots));
    await p.close();

    // ================= STORE STOCK after: gen2=0 (locked) vs gen2=1 (live) at the same mocked date
    const D0 = new Date(2027, 0, 2).getTime();
    const pLock = await L.open(at(POST) + '&gen2=0'); const lockStock = await stockProbe(pLock, 600, 14, D0); await pLock.close();
    const pLive = await L.open(at(POST)); const liveStock = await stockProbe(pLive, 600, 14, D0);
    const liveFlag = await pLive.evaluate(() => __ws.gen2Live);
    check('after: Gen 2 is live by the real date gate on Jan 2', liveFlag === true);
    let same = true, multi = 0, wrongSlot = 0, merchHit = 0, total = 0; const seen = new Set(); const perStoreDayMax = {};
    for (const k of Object.keys(liveStock.out)) {
      const live = liveStock.out[k], lock = lockStock.out[k];
      const cos = live.filter(x => /:cosmic_/.test(x)), rest = live.filter(x => !/:cosmic_/.test(x));
      if (JSON.stringify(rest.slice().sort()) !== JSON.stringify(lock.slice().sort())) same = false;
      if (cos.length > 1) multi++;
      if (k[0] === 'm' && cos.length) merchHit++;
      if (k[0] !== 'm') { total++; for (const c of cos) { seen.add(c); const slot = c.split(':')[0]; const mix = liveStock.profiles[k.split('|')[0]]; if (!(mix[slot] > 0)) wrongSlot++; } }
    }
    check('after: every non-cosmic item keeps exactly the stores and days it had (locked vs live stock identical apart from cosmic)', same);
    check('after: all 22 cosmic items turn up in the Clothing Stores (' + seen.size + '/22 over ' + total + ' store-days)', seen.size === 22, KEYS.filter(k => !seen.has(k)).join(','));
    check('after: at most 1 cosmic item per store per day, only in slots that store sells, never in Merch stores', multi === 0 && wrongSlot === 0 && merchHit === 0, JSON.stringify({ multi, wrongSlot, merchHit }));
    await pLive.close();

    // ================= BUY + WEAR after (live date)
    p = await L.open(at(POST) + '&mockfriends=1&lvl=30', { settle: 2500 });
    await p.evaluate(() => localStorage.setItem('ws-gen2-live', '1'));
    const buy = await p.evaluate(async (ITEMS) => {
      const W = __ws, P = WS_PLAYER, S = W.save, D = WS_DATA, nap = ms => new Promise(r => setTimeout(r, ms));
      const ld = src => new Promise(r => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => r(null); i.src = src; });
      const base = Object.assign({}, W.spots.find(s => s.kind === 'shop') || {}, { kind: 'shop' });
      const res = [];
      S.bux = 100000;
      for (const [slot, id, name, price] of ITEMS) {
        const key = slot + ':' + id; const r = { key, name };
        let found = null;
        for (let i = 0; i < 3000 && !found; i++) { const s = Object.assign({}, base, { id: 'store-' + i }); if (W.shopInventory(s).items.some(x => x.key === key)) found = s; }
        r.found = !!found; if (!found) { res.push(r); continue; }
        W.closeAll(); W.openShop(found); await nap(150);
        const row = document.querySelector('[data-srow="' + key + '"]');
        r.rowText = row ? row.textContent : '';
        const iconImg = row && row.querySelector('img.cloth-icon-img'); r.icon = iconImg ? await ld(iconImg.src) : null;
        const btn = document.querySelector('[data-buy-cloth="' + key + '"]');
        const bux0 = S.bux; if (btn) btn.click(); await nap(120);
        r.paid = bux0 - S.bux; r.owned = S.ownedClothes.includes(key); r.price = price;
        W.closeAll();
        // wear it, front view, on each body it exists for
        r.wear = {};
        const bodies = id === 'cosmic_starlight_skirt' ? ['f'] : ['m', 'f'];
        for (const g of bodies) {
          const av = P.normalizeAvatar(Object.assign({ body: g }, { [slot]: id }), {});
          const lay = P.listLayers(av, {}, 'front'); const pre = { top: 'top_', bottom: 'bot_', shoe: 'shoe_' }[slot];
          const lk = slot === 'hat' ? 'hat_' + id : pre + g + '_' + id;
          const layer = lay.find(l => l.key === lk);
          const dims = layer ? await ld(P.layerFile(lk)) : null;
          const ang = {}; for (const a of ['front34', 'side', 'back34', 'back']) { const l2 = P.listLayers(av, {}, a).find(l => l.key.endsWith(lk)); ang[a] = l2 ? await ld(P.layerFile(l2.key)) : null; }
          r.wear[g] = { kept: av[slot] === id, drawn: !!layer, dims, angOk: Object.values(ang).every(d => d && d[0] === 600 && d[1] === 800) };
        }
        if (id === 'cosmic_starlight_skirt') { const m = P.normalizeAvatar({ body: 'm', bottom: id }, {}); r.maleSkirtFallsBack = m.bottom !== id; }
        res.push(r);
      }
      // wardrobe lists them (owned) + Randomize can pick them + preload has the files
      const rand = new Set(); for (let i = 0; i < 4000; i++) { const a = P.randomAvatar(i % 2 ? 'f' : 'm', S.ownedClothes, S.cosmetics); [a.top, a.bottom, a.shoe, a.hat].forEach(x => rand.add(x)); }
      W.closeAll(); W.openWardrobe({ clothCat: 'top' }); await nap(500); const wardTop = document.documentElement.outerHTML; W.closeAll();
      return { res, randSeen: ITEMS.map(i => i[1]).filter(i => rand.has(i)).length, wardHasCosmic: /Nebula Drift Hoodie/.test(wardTop), preload: P.allExpectedLayerFiles().filter(f => /cosmic_/.test(f) && !/cosmic_(beanie|specs)/.test(f)).length };
    }, ITEMS);
    const bad = buy.res.filter(r => !r.found || !r.owned || r.paid !== r.price || !r.icon || r.icon[0] !== 160 || r.icon[1] !== 160 || !Object.values(r.wear).every(x => x.kept && x.drawn && x.dims && x.dims[0] === 600 && x.dims[1] === 800 && x.angOk));
    check('after: all 22 items found in stores, bought at the proposed price, 160px store icon loads (' + (22 - bad.length) + '/22 ok)', bad.length === 0, JSON.stringify(bad.slice(0, 3)));
    check('after: each can be worn on male and female (Skirt Leggings female only), front view art 600x800, other angles alias to it', bad.length === 0 && buy.res.find(r => r.key === 'bottom:cosmic_starlight_skirt').maleSkirtFallsBack === true);
    check('after: shop rows show the Cosmic label and names', buy.res.every(r => r.rowText && /Cosmic/.test(r.rowText) && r.rowText.includes(r.name)));
    check('after: the wardrobe shows them, Randomize can pick all 22, preload list has 38 cosmic layer keys', buy.wardHasCosmic && buy.randSeen === 22 && buy.preload === 38, JSON.stringify({ w: buy.wardHasCosmic, r: buy.randSeen, p: buy.preload }));
    // clogs on a female avatar use the male file
    const clogs = await p.evaluate(() => { const P = WS_PLAYER; const a = P.normalizeAvatar({ body: 'f', shoe: 'cosmic_alien_clogs' }, {}); return P.listLayers(a, {}, 'front').filter(l => /clogs/.test(l.key)).map(l => P.layerFile(l.key)); });
    check('after: Glow Alien Clogs on the female avatar use the shared male art', clogs.length === 1 && /shoe_m_cosmic_alien_clogs\.webp$/.test(clogs[0]), JSON.stringify(clogs));
    check('after: no page errors', L.errs.length === 0, L.errs.slice(0, 3).join(' | '));
    await p.close();
  } catch (e) { console.log('FAIL  crashed: ' + (e && e.stack || e)); fails++; }
  finally { await L.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
