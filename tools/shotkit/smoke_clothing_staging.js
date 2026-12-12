// Clothing smoke (pt731u): (1) shorts hem fix, (2) staged clothing stays OFF by default, (3) staged items are complete and render when the flag is on.
// Run: NODE_PATH=/workspace/bag50/node_modules node tools/shotkit/smoke_clothing_staging.js   (GW=<game-web dir> to point at another tree)
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = process.env.GW ? path.resolve(process.env.GW) : path.resolve(__dirname, '../../game-web');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const w = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? '  — ' + String(detail).slice(0, 600) : '')); };
(async () => {
  const srv = http.createServer((q, s) => {
    const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
    s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const open = async (stage) => {
    const p = await b.newPage(); p.on('pageerror', e => errs.push(e.message));
    if (stage) await p.evaluateOnNewDocument(() => { window.WS_CLOTHING_STAGING = true; });
    await p.setViewport({ width: 412, height: 915 });
    await p.goto('http://127.0.0.1:' + port + '/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.save && window.WS_PLAYER, { timeout: 60000 });
    await w(800);
    return p;
  };

  // ---- 1. staging OFF (the shipped default)
  if (!process.env.ONLY_SHORTS) {
  const off = await open(false);
  const o = await off.evaluate(() => {
    const P = WS_PLAYER, D = WS_DATA;
    const staged = P.STAGED_CLOTHING.map(s => s.slot + ':' + s.id);
    const lists = { top: P.TOPS, bottom: P.BOTTOMS, shoe: P.SHOES, hat: P.HATS };
    const leak = []; for (const [slot, list] of Object.entries(lists)) for (const it of list) if (it.staged || staged.includes(slot + ':' + it.id)) leak.push(slot + ':' + it.id);
    const catLeak = D.CLOTHES_CATALOG.filter(c => c.staged || staged.includes(c.key)).map(c => c.key);
    // every store, many days: never stocked
    const keys = new Set(); const days = ['2026-12-12', '2027-01-05', '2027-03-01', '2027-06-20', '2027-09-09'];
    let storeChecks = 0;
    for (const d of days) {
      for (let i = 0; i < 40; i++) {
        const s = { id: 'store-' + i, kind: i % 9 === 0 ? 'merch' : 'clothing' };
        const inv = __ws.shopInventory(s, new Date(d + 'T12:00:00').getTime()); storeChecks++;
        for (const it of inv.items) keys.add(it.key);
      }
    }
    const stagedSold = [...keys].filter(k => staged.includes(k));
    // a save carrying a staged item id falls back to the default (nothing renders it)
    const av = P.normalizeAvatar({ top: 'toxic_hex_hoodie', hat: 'zeon_beanie', bottom: 'zeon_joggers', shoe: 'toxic_hightops' });
    return { on: P.STAGING_ON, n: staged.length, leak, catLeak, storeChecks, stagedSold, av: [av.top, av.hat, av.bottom, av.shoe], tops: P.TOPS.length, cat: D.CLOTHES_CATALOG.length };
  });
  check('flag OFF by default: WS_PLAYER.STAGING_ON is false', o.on === false);
  check('flag OFF: no staged item in TOPS/BOTTOMS/SHOES/HATS', o.leak.length === 0, o.leak.join(','));
  check('flag OFF: no staged item in CLOTHES_CATALOG (' + o.cat + ' entries)', o.catLeak.length === 0, o.catLeak.join(','));
  check('flag OFF: no store (' + o.storeChecks + ' store/day inventories) ever stocks a staged item', o.stagedSold.length === 0, o.stagedSold.join(','));
  check('flag OFF: a save naming a staged item id falls back to the normal defaults', o.av.join() === 'pullover_hoodie,cap_fwd,jeans,sneakers', o.av.join());
  check('flag OFF: wardrobe lists unchanged (' + o.tops + ' tops)', o.tops === 24, o.tops);
  await off.close();

  // ---- 2. staging ON (test/contact-sheet only)
  const on = await open(true);
  const n = await on.evaluate(async () => {
    const P = WS_PLAYER, D = WS_DATA, out = { items: [] };
    const rar = D.RARITY.map(r => r.id);
    const loadImg = src => new Promise(r => { const i = new Image(); i.onload = () => r({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => r(null); i.src = src; });
    const existing = new Set(); // ids that existed before staging
    for (const s of P.STAGED_CLOTHING) {
      const lists = { top: P.TOPS, bottom: P.BOTTOMS, shoe: P.SHOES, hat: P.HATS };
      const dup = lists[s.slot].filter(x => x.id === s.id).length;
      const cat = D.CLOTHES_CATALOG.find(c => c.key === s.slot + ':' + s.id);
      const files = s.slot === 'hat' ? ['hat_' + s.id] : ['m', 'f'].map(g => ({ top: 'top_', bottom: 'bot_', shoe: 'shoe_' }[s.slot]) + g + '_' + s.id);
      const art = []; for (const f of files) art.push(await loadImg('img/player/' + f + '.webp'));
      const icon = await loadImg('img/items/clothing/' + s.slot + '_' + s.id + '.webp');
      const baseFiles = s.slot === 'hat' ? ['hat_' + s.base] : ['m', 'f'].map(g => ({ top: 'top_', bottom: 'bot_', shoe: 'shoe_' }[s.slot]) + g + '_' + s.base);
      const base = []; for (const f of baseFiles) base.push(await loadImg('img/player/' + f + '.webp'));
      // layers: front uses the staged art, other angles use the base template (front-only art)
      const av = P.normalizeAvatar({ [s.slot]: s.id, bottomColor: '#123456' });
      const lf = P.listLayers(av, {}, 'front').map(l => l.key), lb = P.listLayers(av, {}, 'back').map(l => l.key), l34 = P.listLayers(av, {}, 'front34').map(l => l.key);
      const stagedKey = s.slot === 'hat' ? 'hat_' + s.id : ({ top: 'top_', bottom: 'bot_', shoe: 'shoe_' }[s.slot]) + 'm_' + s.id;
      const baseKey = s.slot === 'hat' ? 'hat_' + s.base : ({ top: 'top_', bottom: 'bot_', shoe: 'shoe_' }[s.slot]) + 'm_' + s.base;
      out.items.push({ key: s.slot + ':' + s.id, dup, cat: !!cat, catPrice: cat && cat.price, price: s.price, rarityOk: rar.includes(s.rarity), sold: s.sold, merch: cat && !!cat.merch,
        artOk: art.every(a => a && a.w === 600 && a.h === 800), iconOk: !!icon && icon.w === 160 && icon.h === 160, baseOk: base.every(Boolean),
        frontUsesStaged: lf.includes(stagedKey), backNoStaged: !lb.some(k => k.includes(s.id)), back34UsesBase: l34.includes('front34/' + baseKey) , backUsesBase: lb.includes('back/' + baseKey) });
    }
    // renders without error
    const c = document.createElement('canvas'); c.width = 300; c.height = 400; const ctx = c.getContext('2d');
    out.render = P.STAGED_CLOTHING.every(s => { try { P.composeFull(ctx, 0, 0, 300, 400, P.normalizeAvatar({ [s.slot]: s.id }), {}, null, { angle: 'front' }); P.composeFull(ctx, 0, 0, 300, 400, P.normalizeAvatar({ [s.slot]: s.id }), {}, null, { angle: 'back' }); return true; } catch (e) { return false; } });
    out.n = P.STAGED_CLOTHING.length; out.on = P.STAGING_ON;
    out.ids = P.STAGED_CLOTHING.map(s => s.id);
    return out;
  });
  check('flag ON (test only): STAGING_ON true, ' + n.n + ' staged items', n.on === true && n.n >= 10 && n.n <= 14, n.n);
  check('staged ids are unique', new Set(n.ids).size === n.ids.length);
  for (const it of n.items) {
    const bad = [];
    if (it.dup !== 1) bad.push('dup=' + it.dup); if (!it.cat) bad.push('no catalog'); if (!(it.price > 0 && it.catPrice === it.price)) bad.push('price'); if (!it.rarityOk) bad.push('rarity');
    if (!it.artOk) bad.push('front art 600x800'); if (!it.iconOk) bad.push('icon 160x160'); if (!it.baseOk) bad.push('base template'); if (!it.frontUsesStaged) bad.push('front layer');
    if (!it.backNoStaged) bad.push('back view shows staged art'); if (!(it.back34UsesBase && it.backUsesBase)) bad.push('angle fallback to base template');
    if ((it.sold === 'merch') !== !!it.merch) bad.push('merch flag');
    check('staged item ' + it.key + ': art+icon+catalog+front-only fallback', bad.length === 0, bad.join('; '));
  }
  check('every staged item composes on the avatar (front + back) without error', n.render === true);
  await on.close();
  }

  // ---- 3. shorts hem: fabric reaches the body's hem line (no skin band) for every shorts layer
  const pg = await b.newPage();
  await pg.goto('http://127.0.0.1:' + port + '/img/player/body_m.webp');
  const res = await pg.evaluate(async () => {
    const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
    const px = img => { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
    const out = [];
    for (const g of ['m', 'f']) for (const a of ['', 'front34/', 'side/', 'back34/', 'back/']) {
      const S = await load('/img/player/' + a + 'bot_' + g + '_shorts.webp'), B = await load('/img/player/' + a + 'body_' + g + '.webp');
      if (!S || !B) { out.push({ g, a, err: 'missing' }); continue; }
      const s = px(S), bd = px(B), W = s.width, H = s.height, k = H / 800, maxgap = Math.round(46 * k);
      let bad = 0, worst = 0;
      for (let x = 0; x < W; x++) {
        let ys = -1; for (let y = H - 1; y >= 0; y--) if (s.data[(y * W + x) * 4 + 3] >= 250) { ys = y; break; }
        if (ys < 0) continue;
        let yh = -1;
        for (let y = ys - 2; y < Math.min(H, ys + maxgap + 2); y++) { const i = (y * W + x) * 4; const L = 0.299 * bd.data[i] + 0.587 * bd.data[i + 1] + 0.114 * bd.data[i + 2]; if (bd.data[i + 3] >= 240 && L < 105) { yh = y; break; } }
        if (yh < 0) continue;
        const gap = yh - ys; if (gap > 3 * k) { bad++; worst = Math.max(worst, gap); }   // >3px at 600x800: a real band, not an anti-aliased edge
      }
      out.push({ g, a: a || 'front', bad, worst });
    }
    return out;
  });
  for (const r of res) check('shorts hem covers skin band: ' + r.g + ' ' + r.a, !r.err && r.bad <= 1, r.err || ('uncovered columns=' + r.bad + ' worst gap=' + r.worst + 'px'));
  check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log(fails ? ('FAILED ' + fails) : 'ALL PASS');
  await b.close(); srv.close();
  process.exit(fails ? 1 : 0);
})();
