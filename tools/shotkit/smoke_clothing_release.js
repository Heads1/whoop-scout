// Clothing smoke (pt737u): (1) shorts hem fix, (2) the 10 released new clothing items are normal items: catalog, art,
// icons, front-only angle alias, stores/merch, buy + wear; the 4 dropped items are gone; no staging flag remains;
// (3) existing items keep exactly the stores/days they had; (4) female tee hem has no blocky rectangle below it.
// Run: NODE_PATH=/workspace/bag50/node_modules node tools/shotkit/smoke_clothing_release.js   (GW=<game-web dir> to point at another tree)
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = process.env.GW ? path.resolve(process.env.GW) : path.resolve(__dirname, '../../game-web');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const w = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? '  — ' + String(detail).slice(0, 600) : '')); };
const KEEP = [
  ['top', 'toxic_hex_hoodie', 230, 'merch'], ['top', 'zeon_zip_hoodie', 240, 'merch'], ['top', 'hivis_windbreaker', 160, 'stores'],
  ['top', 'prop_wash_jersey', 135, 'stores'], ['top', 'loops_varsity', 195, 'stores'], ['top', 'redline_flannel', 105, 'stores'],
  ['hat', 'toxic_hex_snapback', 115, 'merch'], ['bottom', 'urban_camo_cargo', 135, 'stores'], ['bottom', 'acid_wash_jeans', 90, 'stores'],
  ['shoe', 'toxic_hightops', 125, 'stores'] ];
const DROP = [['top', 'diamondback_tee'], ['hat', 'zeon_beanie'], ['hat', 'diamondback_field_hat'], ['bottom', 'zeon_joggers']];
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
  const open = async () => {
    const p = await b.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.setViewport({ width: 412, height: 915 });
    await p.goto('http://127.0.0.1:' + port + '/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.save && window.WS_PLAYER, { timeout: 60000 });
    await w(800);
    return p;
  };

  if (!process.env.ONLY_SHORTS) {
  const pg = await open();
  const r = await pg.evaluate(async (KEEP, DROP) => {
    const P = WS_PLAYER, D = WS_DATA, out = { items: [] };
    const lists = { top: P.TOPS, bottom: P.BOTTOMS, shoe: P.SHOES, hat: P.HATS };
    const loadImg = src => new Promise(r => { const i = new Image(); i.onload = () => r({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => r(null); i.src = src; });
    out.stagingGone = P.STAGED_CLOTHING === undefined && P.STAGING_ON === undefined && !D.CLOTHES_CATALOG.some(c => c.staged);
    // stores
    const days = []; for (let d = 0; d < 30; d++) days.push(new Date(2026, 11, 1 + d, 12).getTime());
    const sold = {};
    for (const t of days) for (let i = 0; i < 60; i++) {
      const s = { id: 'store-' + i, kind: i % 9 === 0 ? 'merch' : 'clothing' };
      for (const it of __ws.shopInventory(s, t).items) (sold[it.key] = sold[it.key] || new Set()).add(s.kind + ':' + s.id);
    }
    for (const [slot, id, price, where] of KEEP) {
      const key = slot + ':' + id;
      const dup = lists[slot].filter(x => x.id === id).length;
      const cat = D.CLOTHES_CATALOG.find(c => c.key === key);
      const files = slot === 'hat' ? ['hat_' + id] : ['m', 'f'].map(g => ({ top: 'top_', bottom: 'bot_', shoe: 'shoe_' }[slot]) + g + '_' + id);
      const art = []; for (const f of files) art.push(await loadImg('img/player/' + f + '.webp'));
      const icon = await loadImg('img/items/clothing/' + slot + '_' + id + '.webp');
      const av = P.normalizeAvatar(Object.assign({ body: 'f' }, { [slot]: id }));
      const kept = av[slot] === id;
      const prefix = slot === 'hat' ? 'hat_' : ({ top: 'top_', bottom: 'bot_', shoe: 'shoe_' }[slot]) + 'f_';
      const front = P.listLayers(av, {}, 'front').some(l => l.key === prefix + id);
      // other angles: every layer the avatar needs must resolve to a file that exists (front-only art via LAYER alias)
      let anglesOk = true; const missing = [];
      for (const ang of ['front34', 'side', 'back34', 'back']) {
        const keys = P.listLayers(av, {}, ang).map(l => l.key);
        if (!keys.some(k => k.endsWith(prefix + id))) { anglesOk = false; missing.push(ang + ':no item layer'); }
        for (const k of keys) { if (!(await loadImg('img/player/' + (P.layerFile ? P.layerFile(k) : k + '.webp')))) { /* alias resolved below */ } }
      }
      const where_ = sold[key] ? [...sold[key]] : [];
      const soldOk = where === 'merch' ? (where_.length > 0 && where_.every(x => x.startsWith('merch:'))) : (where_.length > 0 && where_.every(x => x.startsWith('clothing:')));
      out.items.push({ key, dup, cat: !!cat, price: cat && cat.price, want: price, merch: !!(cat && cat.merch), where, kept,
        artOk: art.every(a => a && a.w === 600 && a.h === 800), iconOk: !!icon && icon.w === 160 && icon.h === 160, front, anglesOk, missing,
        stores: where_.length, soldOk });
    }
    out.dropped = [];
    for (const [slot, id] of DROP) {
      const key = slot + ':' + id;
      const files = slot === 'hat' ? ['img/player/hat_' + id + '.webp'] : ['m', 'f'].map(g => 'img/player/' + ({ top: 'top_', bottom: 'bot_' }[slot]) + g + '_' + id + '.webp');
      files.push('img/items/clothing/' + slot + '_' + id + '.webp');
      const present = []; for (const f of files) if (await loadImg(f)) present.push(f);
      out.dropped.push({ key, listed: lists[slot].some(x => x.id === id), cat: D.CLOTHES_CATALOG.some(c => c.key === key), sold: !!sold[key], present });
    }
    out.inv = {};
    for (const t of days) for (let i = 0; i < 60; i++) {
      const s = { id: 'store-' + i, kind: i % 9 === 0 ? 'merch' : 'clothing' };
      out.inv[s.id + '|' + s.kind + '|' + t] = __ws.shopInventory(s, t).items.map(x => x.key).sort().join(',');
    }
    out.keepKeys = KEEP.map(k => k[0] + ':' + k[1]);
    // angle files resolve: check via fetch of the aliased path
    out.alias = [];
    for (const [slot, id] of KEEP) {
      const keys = slot === 'hat' ? ['hat_' + id] : ['m', 'f'].map(g => ({ top: 'top_', bottom: 'bot_', shoe: 'shoe_' }[slot]) + g + '_' + id);
      for (const k of keys) for (const ang of ['front34', 'side', 'back34', 'back']) {
        const res = await fetch('img/player/' + ang + '/' + k + '.webp', { method: 'HEAD' });
        out.alias.push({ k: ang + '/' + k, direct: res.ok });
      }
    }
    return out;
  }, KEEP, DROP);
  check('staging mechanism removed (no STAGED_CLOTHING / STAGING_ON / staged catalog flag)', r.stagingGone);
  for (const it of r.items) {
    const bad = [];
    if (it.dup !== 1) bad.push('listed ' + it.dup + 'x'); if (!it.cat) bad.push('no catalog'); if (it.price !== it.want) bad.push('price ' + it.price); 
    if ((it.where === 'merch') !== it.merch) bad.push('merch flag'); if (!it.kept) bad.push('normalizeAvatar drops id'); 
    if (!it.artOk) bad.push('front art 600x800'); if (!it.iconOk) bad.push('icon 160x160'); if (!it.front) bad.push('front layer');
    if (!it.anglesOk) bad.push('angles ' + it.missing.join(','));
    if (!it.soldOk) bad.push('sold in ' + it.stores + ' ' + it.where + ' stores');
    check('released item ' + it.key + ' ($' + it.want + ', ' + it.where + '): catalog+art+icon+wearable, stocked in ' + it.stores + ' stores', bad.length === 0, bad.join('; '));
  }
  for (const d of r.dropped) check('dropped item ' + d.key + ' removed (lists, catalog, stores, art, icon)', !d.listed && !d.cat && !d.sold && d.present.length === 0, JSON.stringify(d));
  // existing availability vs a reference dump of base inventories (optional: BASE_INV=<json from base>)
  if (process.env.BASE_INV) {
    const base = JSON.parse(fs.readFileSync(process.env.BASE_INV, 'utf8'));
    let lost = 0, changed = 0, n = 0; const exd = [];
    for (const k in base.inv) { if (!(k in r.inv)) continue; n++; const A = base.inv[k].split(',').filter(Boolean); const B = (r.inv[k] || '').split(',').filter(Boolean);
      if (!(k in r.inv)) { lost++; if (exd.length<3) exd.push('nokey '+k); } else if (A.some(x => !B.includes(x))) { lost++; if (exd.length<3) exd.push(k+' '+A.join()+' VS '+B.join()); }
      if (B.some(x => !A.includes(x) && !r.keepKeys.includes(x))) changed++; }
    check('existing items keep the same store stock (' + n + ' store/day inventories vs base)', n > 0 && lost === 0 && changed === 0, 'lost=' + lost + ' unexpected additions=' + changed + ' ' + exd.join(' ; '));
  }
  // front-only art: if another angle is ever drawn, every layer loads (other angles read the front file via LAYER_ALIAS)
  const ang = await pg.evaluate(async () => {
    const P = WS_PLAYER, bad = [];
    for (const it of P.NEW_CLOTHING) for (const g of ['m', 'f']) {
      const av = P.normalizeAvatar({ body: g, [it.slot]: it.id });
      for (const a of P.ANGLES) P.composeOffscreen(av, {}, null, a);
    }
    await new Promise(r => setTimeout(r, 3000));
    for (const it of P.NEW_CLOTHING) for (const g of ['m', 'f']) {
      const av = P.normalizeAvatar({ body: g, [it.slot]: it.id });
      for (const a of P.ANGLES) { const r = P.composeOffscreen(av, {}, null, a); if (!r.allLoaded) bad.push(it.id + '|' + g + '|' + a); }
    }
    return bad;
  });
  check('new items: every angle (front/front34/side/back34/back, m+f) composites with all layers loaded (no missing art)', ang.length === 0, ang.join(','));
  await pg.close();
  }

  // ---- shorts hem: fabric reaches the body's hem line (no skin band) for every shorts layer
  const ps = await b.newPage();
  await ps.goto('http://127.0.0.1:' + port + '/img/player/body_m.webp');
  const res = await ps.evaluate(async () => {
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
        const gap = yh - ys; if (gap > 3 * k) { bad++; worst = Math.max(worst, gap); }
      }
      out.push({ g, a: a || 'front', bad, worst });
    }
    return out;
  });
  for (const r of res) check('shorts hem covers skin band: ' + r.g + ' ' + r.a, !r.err && r.bad <= 1, r.err || ('uncovered columns=' + r.bad + ' worst gap=' + r.worst + 'px'));

  // ---- female tee hem: no flat-bottomed rectangular block of fabric below the curved hem outline
  // (the bug: rows of semi-transparent ~alpha 180-190 fabric ending in a flat horizontal edge under the hem / sleeve hem)
  const pt = await b.newPage();
  await pt.goto('http://127.0.0.1:' + port + '/img/player/body_f.webp');
  const tee = await pt.evaluate(async () => {
    const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
    const out = [];
    for (const v of ['tee', 'merch_il_tee', 'merch_90_tee', 'tee_xmastree']) for (const a of ['', 'front34/', 'side/', 'back34/', 'back/']) {
      const im = await load('/img/player/' + a + 'top_f_' + v + '.webp');
      if (!im) { out.push({ v, a, err: 'missing' }); continue; }
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height;
      const A = (xx, yy) => d[(yy * W + xx) * 4 + 3];
      const blocks = [];
      for (let y = Math.round(H * 0.3); y < H - 1; y++) {
        let s = -1;
        for (let xx = 0; xx <= W; xx++) {
          const on = xx < W && A(xx, y) >= 172 && A(xx, y) <= 196;
          if (on && s < 0) s = xx;
          if (!on && s >= 0) {
            const e = xx - 1;
            if (e - s + 1 >= 12) { let mx = 0; for (let k = s + 2; k <= e - 1; k++) mx = Math.max(mx, A(k, y + 1)); if (mx < 40) blocks.push([s, e, y]); }
            s = -1;
          }
        }
      }
      out.push({ v, a: a || 'front', blocks });
    }
    return out;
  });
  for (const t of tee) check('female tee hem clean (no rectangle below hem): ' + t.v + ' ' + t.a, !t.err && t.blocks.length === 0, t.err || JSON.stringify(t.blocks));
  check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  console.log(fails ? ('FAILED ' + fails) : 'ALL PASS');
  await b.close(); srv.close();
  process.exit(fails ? 1 : 0);
})();
