// Smoke test 26: t213u model-worn zoomed clothing/gear/boss icons across shop, wardrobe, and gym rewards
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const DEX_DIR = path.resolve(__dirname, '../../dex');
fs.mkdirSync(DEX_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.mp3': 'audio/mpeg', '.json': 'application/json'
};
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, info = '') => {
  results.push([name, !!ok]);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
};

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1`;
  const b = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const errs = [];
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport({ width: 412, height: 915 });
  p.on('pageerror', e => errs.push(e.message));
  p.on('dialog', d => d.accept());

  await p.goto(BASE + '&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=25&bux=25000&time=day&weather=clear', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => {
    return window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0 &&
      __ws.map.isStyleLoaded && __ws.map.isStyleLoaded();
  }, { timeout: 30000 });
  await w(1200);

  // 1. Open Clothing Store (find a rotating shop that displays Field Hat, Pilot Shades, Nose Ring, Square Glasses if available, else default shop)
  const shopDiag = await p.evaluate(async () => {
    const baseShop = __ws.spots.find(s => s.kind === 'shop') || __ws.spots[0];
    let chosen = baseShop;
    for (let k = 0; k < 250; k++) {
      const cand = k === 0 ? baseShop : Object.assign({}, baseShop, { id: 'shop_probe_' + k });
      __ws.openShop(cand);
      const txt = document.body.innerText;
      const score = ['Field Hat', 'Pilot Shades', 'Nose Ring', 'Square Glasses'].filter(n => txt.includes(n)).length;
      if (score >= 4) { chosen = cand; break; }
      if (score >= 3 && chosen === baseShop) chosen = cand;
      while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click();
    }
    if (!document.querySelector('.cloth-icon-img')) __ws.openShop(chosen);
    await new Promise(r => setTimeout(r, 350));
    const imgs = [...document.querySelectorAll('.cloth-icon-img')];
    return {
      count: imgs.length,
      loaded: imgs.every(im => im.complete && im.naturalWidth === 160 && im.naturalHeight === 160),
      srcs: imgs.map(im => im.getAttribute('src')),
      names: [...document.querySelectorAll('.shop-row')].map(r => r.innerText.split('\n')[1] || '').slice(0, 8)
    };
  });
  await w(400);
  await p.screenshot({ path: path.join(DEX_DIR, 't213_shop_icons.png') });
  await p.screenshot({ path: path.join(DEX_DIR, 't214_shop.png') });
  check('1. Shop renders model-worn 160x160 clothing icons cleanly',
    shopDiag.count >= 6 && shopDiag.loaded,
    `count=${shopDiag.count} names=${JSON.stringify(shopDiag.names)}`);

  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await w(150);

  // 2. Wardrobe / Customizer across gear + all 5 clothing sub-tabs (unlocking all clothes & boss cosmetics)
  const wardDiag = await p.evaluate(async () => {
    const P = window.WS_PLAYER;
    __ws.save.ownedClothes = [];
    for (const t of P.TOPS) if (!t.cosmetic) __ws.save.ownedClothes.push('top:' + t.id);
    for (const bt of P.BOTTOMS) __ws.save.ownedClothes.push('bottom:' + bt.id);
    for (const sh of P.SHOES) __ws.save.ownedClothes.push('shoe:' + sh.id);
    for (const h of P.HATS) if (h.id !== 'none' && !h.cosmetic) __ws.save.ownedClothes.push('hat:' + h.id);
    for (const e of P.EYEWEAR) if (e.id !== 'none' && !e.cosmetic) __ws.save.ownedClothes.push('eyewear:' + e.id);
    for (const a of P.TOGGLE_ACCESSORIES) __ws.save.ownedClothes.push('acc:' + a.key);
    __ws.save.cosmetics = Object.keys(P.COSMETIC_TO_LAYER || {});

    const results = [];
    __ws.openCustomizer({ tab: 'gear' });
    await new Promise(r => setTimeout(r, 300));
    const checkImgs = (label) => {
      const imgs = [...document.querySelectorAll('img.cust-thumb, .cust-toggle img')];
      results.push({
        tab: label,
        count: imgs.length,
        ok: imgs.length > 0 && imgs.every(im => im.complete && im.naturalWidth === 160 && im.naturalHeight === 160),
        bad: imgs.filter(im => !im.complete || im.naturalWidth !== 160).map(im => im.getAttribute('src'))
      });
    };
    checkImgs('gear');

    const clothesTab = document.querySelector('[data-ctab="clothes"]');
    if (clothesTab) clothesTab.click();
    await new Promise(r => setTimeout(r, 200));
    for (const ccat of ['top', 'bottom', 'shoe', 'hat', 'pack']) {
      const btn = document.querySelector(`[data-ccat="${ccat}"]`);
      if (btn) btn.click();
      await new Promise(r => setTimeout(r, 250));
      checkImgs('clothes:' + ccat);
    }
    return results;
  });
  check('2. Wardrobe / Customizer loads 160x160 icons for all regular & boss items',
    wardDiag.length === 6 && wardDiag.every(x => x.ok),
    JSON.stringify(wardDiag));

  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await w(150);

  // 3. Gym Boss reward icon loads cleanly
  const gymDiag = await p.evaluate(async () => {
    const gym = __ws.spots.find(s => s.kind === 'gym');
    if (!gym) return { found: false };
    __ws.openGym(gym);
    await new Promise(r => setTimeout(r, 300));
    const im = document.querySelector('#layer img[src*="img/items/clothing/"]');
    return {
      found: true,
      hasImg: !!im,
      src: im ? im.getAttribute('src') : null,
      ok: !!(im && im.complete && im.naturalWidth === 160 && im.naturalHeight === 160)
    };
  });
  check('3. Gym Boss reward line renders crisp cosmetic icon',
    !gymDiag.found || (gymDiag.hasImg && gymDiag.ok),
    JSON.stringify(gymDiag));

  await p.evaluate(() => {
    while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click();
    __ws.save.ownedClothes.push('eyewear:shades', 'eyewear:square_glasses', 'eyewear:round_glasses');
    __ws.save.avatar.eyewear = 'shades';
    __ws.save.avatar.fpvGoggles = false;
    __ws.save.avatar.hat = 'none';
    __ws.openPilot();
  });
  await w(700);
  await p.screenshot({ path: path.join(DEX_DIR, 't214_pilot_shades.png') });

  check('4. Zero page errors', errs.length === 0, JSON.stringify(errs));

  await b.close();
  srv.close();
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})();
