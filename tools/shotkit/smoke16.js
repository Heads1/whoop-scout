// NWC-EVENT (KEEP: resolves deduped event clothing layers through the loader alias, needed while the event clothes stay in the game)
// Smoke test 16: v0.9.3 — Anime Player Character Customizer (all layers load & compose,
// customizer UI tabs/thumbnails/live preview, legacy migration, save round-trip, prompt,
// and rendering across overworld, profile, battle player side, and win screen).
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const SHOT_DIR = path.resolve(__dirname, '../player');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const open = async (q, ctx) => {
    const p = await ctx.newPage();
    await p.setViewport({ width: 412, height: 915 });
    p.on('pageerror', e => errs.push(e.message));
    p.on('dialog', d => d.accept());
    await p.goto(BASE + q, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 20000 });
    await w(1000);
    return p;
  };

  const ctx = await b.createBrowserContext();
  const p = await open('&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=12&bux=5000', ctx);

  // 1. All 101 WebP layers exist, decode cleanly, and compose without missing assets
  const layerCheck = await p.evaluate(async () => {
    const P = window.WS_PLAYER;
    const files = P.allExpectedLayerFiles();
    const failed = [];
    await Promise.all(files.map(k => new Promise(res => {
      const img = new Image();
      img.onload = () => { if (img.naturalWidth !== 600 || img.naturalHeight !== 800) failed.push(k + ':bad-dim:' + img.naturalWidth + 'x' + img.naturalHeight); res(); };
      img.onerror = () => { failed.push(k + ':err'); res(); };
      img.src = P.layerFile ? P.layerFile(k) : 'img/player/' + k + '.webp';   // dedupe: identical NWC clothing copies resolve to the one shipped file
    })));
    // Wait for WS_PLAYER internal cache to decode diverse sample combos
    const combos = [
      { body: 'm', skin: '#FDE2CD', face: 0, hair: 'spiky', hairColor: '#1C1917', beard: 'stubble', eyewear: 'round_glasses', fpvGoggles: true, top: 'pullover_hoodie', topColor: '#E11D48', bottom: 'jeans', bottomColor: '#1E3A8A', shoe: 'sneakers', shoeColor: '#F8FAFC', hat: 'cap_fwd', hatColor: '#0EA5E9', pack: 'default', packColor: '#14B8A6' },
      { body: 'f', skin: '#8D5524', face: 3, hair: 'ponytail', hairColor: '#EC4899', beard: 'none', eyewear: 'cosmic_specs', headphones: true, noseRing: true, top: 'leader_frog', bottom: 'skirt_leggings', bottomColor: '#0F172A', shoe: 'hightops', shoeColor: '#22C55E', hat: 'none', pack: 'prism' },
      { body: 'm', skin: '#C68642', face: 6, hair: 'bald', hairColor: '#3F2A1D', beard: 'long', eyewear: 'shades', neckGoggles: true, top: 'leader_gold', bottom: 'cargo', bottomColor: '#78716C', shoe: 'boots', shoeColor: '#78350F', hat: 'beanie', hatColor: '#1E293B', pack: 'none' },
      { body: 'f', skin: '#F5CBA7', face: 5, hair: 'wolf', hairColor: '#06B6D4', top: 'windbreaker', topColor: '#0EA5E9', bottom: 'shorts', bottomColor: '#3B82F6', shoe: 'slipons', shoeColor: '#F8FAFC', hat: 'camo_hat', pack: 'default', packColor: '#F59E0B' }
    ];
    let composedOk = 0;
    for (const c of combos) {
      await new Promise(res => {
        const layers = P.listLayers(c, {});
        let left = layers.length;
        const done = () => { if (--left <= 0) res(); };
        for (const l of layers) {
          const rec = P.loadLayer(l.key, done);
          if (rec.loaded) done();
        }
      });
      const cf = document.createElement('canvas'); cf.width = 150; cf.height = 200;
      const cb = document.createElement('canvas'); cb.width = 100; cb.height = 100;
      const xf = cf.getContext('2d'), xb = cb.getContext('2d');
      const okF = P.composeFull(xf, 0, 0, 150, 200, c, {});
      const okB = P.composeBust(xb, 50, 50, 48, c, {});
      const pxF = xf.getImageData(75, 100, 1, 1).data[3];
      const pxB = xb.getImageData(50, 50, 1, 1).data[3];
      if (okF && okB && pxF > 0 && pxB > 0) composedOk++;
    }
    return { total: files.length, failed, composedOk, comboTotal: combos.length };
  });
  check('1. All 103 player WebP layers load cleanly and compose both full-body & bust',
    layerCheck.total === 103 && layerCheck.failed.length === 0 && layerCheck.composedOk === layerCheck.comboTotal,
    JSON.stringify(layerCheck));

  // 2. Customizer UI opens from Pilot Profile, renders all 5 tabs + 5 clothes subtabs + live preview updates
  await p.evaluate(() => { __ws.save.ownedClothes = WS_DATA.CLOTHES_CATALOG.map(c => c.key); __ws.openPilot(); });
  await w(350);
  await p.evaluate(() => document.getElementById('pl-outfit').click());
  await w(450);

  const custTabsInfo = await p.evaluate(async () => {
    const P = window.WS_PLAYER;
    const beforeFull = document.getElementById('cust-full').toDataURL();
    const beforeBust = document.getElementById('cust-bust').toDataURL();

    // Body tab checks
    const bodyBtns = document.querySelectorAll('[data-set="body"]').length;
    const skinSwatches = document.querySelectorAll('[data-sw="skin"]').length;
    const bgSwatches = document.querySelectorAll('[data-sw="bg"]').length;

    // Face tab (Male: 8 faces + 6 facial hair)
    document.querySelector('[data-ctab="face"]').click();
    await new Promise(r => setTimeout(r, 120));
    const faceCount = document.querySelectorAll('[data-set="face"]').length;
    const beardCountM = document.querySelectorAll('[data-set="beard"]').length;

    // Switch to Female -> beard section hides!
    document.querySelector('[data-ctab="body"]').click();
    await new Promise(r => setTimeout(r, 80));
    document.querySelector('[data-set="body"][data-v="f"]').click();
    await new Promise(r => setTimeout(r, 250));
    document.querySelector('[data-sw="skin"]:nth-child(4)').click();
    document.querySelector('[data-ctab="face"]').click();
    await new Promise(r => setTimeout(r, 120));
    const beardCountF = document.querySelectorAll('[data-set="beard"]').length;
    document.querySelector('[data-set="face"][data-v="2"]').click();

    // Hair tab
    document.querySelector('[data-ctab="hair"]').click();
    await new Promise(r => setTimeout(r, 150));
    const hairCount = document.querySelectorAll('[data-set="hair"]').length;
    const hairColors = document.querySelectorAll('[data-sw="hairColor"]').length;
    document.querySelector('[data-set="hair"][data-v="ponytail"]').click();
    document.querySelector('[data-sw="hairColor"][data-c="#EC4899"]').click();

    // Gear tab
    document.querySelector('[data-ctab="gear"]').click();
    await new Promise(r => setTimeout(r, 120));
    const eyewearCount = document.querySelectorAll('[data-set="eyewear"]').length;
    const toggleCount = document.querySelectorAll('[data-tog]').length;
    document.querySelector('[data-set="eyewear"][data-v="round_glasses"]').click();
    document.querySelector('[data-tog="headphones"]').click();
    document.querySelector('[data-tog="noseRing"]').click();

    // Clothes tab -> unlock a Leader item first, check all 5 subtabs
    __ws.save.cosmetics.push('90% Frog Hoodie', 'Guerrilla Backpack', 'OG Wizard Hoodie');
    document.querySelector('[data-ctab="clothes"]').click();
    await new Promise(r => setTimeout(r, 150));
    const topCount = document.querySelectorAll('[data-set="top"]').length;
    document.querySelector('[data-set="top"][data-v="zip_hoodie"]').click();
    document.querySelector('[data-ccat="bottom"]').click();
    await new Promise(r => setTimeout(r, 100));
    const botCountF = document.querySelectorAll('[data-set="bottom"]').length;
    document.querySelector('[data-set="bottom"][data-v="skirt_leggings"]').click();
    document.querySelector('[data-ccat="shoe"]').click();
    await new Promise(r => setTimeout(r, 100));
    const shoeCount = document.querySelectorAll('[data-set="shoe"]').length;
    document.querySelector('[data-ccat="hat"]').click();
    await new Promise(r => setTimeout(r, 100));
    const hatCount = document.querySelectorAll('[data-set="hat"]').length;
    document.querySelector('[data-set="hat"][data-v="none"]').click();
    document.querySelector('[data-ccat="pack"]').click();
    await new Promise(r => setTimeout(r, 100));
    const packCount = document.querySelectorAll('[data-set="pack"]').length;
    document.querySelector('[data-set="pack"][data-v="prism"]').click();
    document.querySelector('[data-ccat="top"]').click();
    await new Promise(r => setTimeout(r, 350));

    const afterFull = document.getElementById('cust-full').toDataURL();
    const afterBust = document.getElementById('cust-bust').toDataURL();
    return {
      bodyBtns, skinSwatches, bgSwatches,
      faceCount, beardCountM, beardCountF,
      hairCount, hairColors, eyewearCount, toggleCount,
      topCount, botCountF, shoeCount, hatCount, packCount,
      fullUpdated: beforeFull !== afterFull,
      bustUpdated: beforeBust !== afterBust,
      avatar: __ws.save.avatar
    };
  });
  check('2. Customizer menus, options, thumbnails & live full/bust preview work across all tabs',
    custTabsInfo.bodyBtns === 2 && custTabsInfo.skinSwatches === 6 && custTabsInfo.bgSwatches === 8 &&
    custTabsInfo.faceCount === 8 && custTabsInfo.beardCountM === 6 && custTabsInfo.beardCountF === 0 &&
    custTabsInfo.hairCount === 15 && custTabsInfo.hairColors === 10 &&
    custTabsInfo.eyewearCount === 6 && custTabsInfo.toggleCount === 4 &&
    custTabsInfo.topCount === 13 && custTabsInfo.botCountF === 5 && custTabsInfo.shoeCount === 4 &&
    custTabsInfo.hatCount === 7 && custTabsInfo.packCount === 3 &&
    custTabsInfo.fullUpdated && custTabsInfo.bustUpdated &&
    custTabsInfo.avatar.body === 'f' && custTabsInfo.avatar.hair === 'ponytail',
    JSON.stringify({ ...custTabsInfo, avatar: custTabsInfo.avatar.body + '/' + custTabsInfo.avatar.hair }));

  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_customizer.png') });

  // Save Look & verify Pilot screen + Overworld + Save round-trip
  await p.evaluate(() => document.getElementById('cust-done').click());
  await w(400);
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_pilot.png') });

  const pilotAndRoundTrip = await p.evaluate(() => {
    const heroFull = document.getElementById('pilot-herofull');
    const hudPort = document.getElementById('hud-portrait');
    const heroMap = document.getElementById('hero');
    const hasPixels = c => {
      if (!c) return false;
      const cx2d = c.getContext('2d');
      if (!cx2d) return c.width > 0 && c.height > 0 && __ws.heroMode === '3d';
      const d = cx2d.getImageData(0, 0, c.width, c.height).data;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 10) return true;
      return false;
    };
    const snap = JSON.parse(JSON.stringify(__ws.save));
    const rt = __ws.normalizeSave(snap);
    const mig = __ws.normalizeSave({
      level: 8, starterPicked: true,
      cosmetics: ['90% Frog Hoodie'],
      gear: { hoodieColor: '#6366F1', hatColor: '#22C55E', worn: { top: '90% Frog Hoodie' } }
    });
    return {
      avatarSet: __ws.save.avatarSet,
      pilotHasPx: hasPixels(heroFull),
      hudHasPx: hasPixels(hudPort),
      mapHasPx: hasPixels(heroMap),
      rtOk: rt.avatarSet === true && rt.avatar.body === 'f' && rt.avatar.hair === 'ponytail' && rt.avatar.pack === 'prism',
      migOk: mig.avatarSet === false && mig.avatar.top === 'leader_frog' && mig.avatar.topColor === '#6366F1' && mig.avatar.hatColor === '#22C55E'
    };
  });
  check('3. Pilot Profile, HUD bust, Overworld marker render & save/legacy migration round-trips cleanly',
    pilotAndRoundTrip.avatarSet && pilotAndRoundTrip.pilotHasPx && pilotAndRoundTrip.hudHasPx &&
    pilotAndRoundTrip.mapHasPx && pilotAndRoundTrip.rtOk && pilotAndRoundTrip.migOk,
    JSON.stringify(pilotAndRoundTrip));

  // Close Pilot & check promptAvatarSetup sheet
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await w(200);
  const promptOk = await p.evaluate(() => {
    __ws.save.avatarSet = false;
    const el = __ws.promptAvatarSetup();
    const hasGo = !!el.querySelector('#ap-go');
    const hasKeep = !!el.querySelector('#ap-keep');
    el.querySelector('#ap-keep').click();
    return { hasGo, hasKeep, setAfterKeep: __ws.save.avatarSet === true };
  });
  check('4. Existing-player setup prompt opens and Keep Current Look marks avatarSet=true',
    promptOk.hasGo && promptOk.hasKeep && promptOk.setAfterKeep,
    JSON.stringify(promptOk));

  // 5. Battle Scene (player side full character) & Win Screen (player bust + clean header)
  await p.evaluate(() => {
    const sp = __ws.spawns[0];
    __ws.startWildFight(sp);
  });
  await p.waitForSelector('#f2 .f2-rival-full', { timeout: 8000 });
  await w(700);
  const battleInfo = await p.evaluate(() => ({
    hasPlayerFull: !!document.querySelector('.f2-player-full'),
    hasRivalFull: !!document.querySelector('.f2-rival-full'),
    hasMyDrone: !!document.getElementById('f2-mine')
  }));
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_battle.png') });
  check('5. Battle scene omits player pilot image and shows rival + both drones',
    !battleInfo.hasPlayerFull && battleInfo.hasRivalFull && battleInfo.hasMyDrone,
    JSON.stringify(battleInfo));

  // Win the battle & inspect Win Screen
  await p.evaluate(() => {
    __ws.fight.enemy.hp = 1;
    __ws.fight.move = Object.assign({}, __ws.fight.move, { acc: 1, pow: 99 });
    __ws.doAttack();
  });
  await w(1500);
  const winInfo = await p.evaluate(() => {
    const wb = document.querySelector('.win-player-badge, .win-player-bust');
    const stage = document.querySelector('.outcome-stage.win-stage-big');
    const sceneCv = stage ? stage.querySelector('canvas[data-draw="scene"]') : null;
    const sub = document.querySelector('.sub-subtitle')?.textContent?.trim() || '';
    return { hasWinBadge: !!wb, hasBigStage: !!stage, sceneH: sceneCv ? Math.round(sceneCv.getBoundingClientRect().height) : 0, headerSub: sub };
  });
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_win.png') });
  check('6. Win screen removes Victory player pill, enlarges enemy stage, and keeps header subtitle clean',
    !winInfo.hasWinBadge && winInfo.hasBigStage && winInfo.sceneH >= 230 && /^Lv\.\d+\/90$/.test(winInfo.headerSub),
    JSON.stringify(winInfo));


  // 8. Overworld #hero DPR 2.75 & 3.0 crispness + solid cel-shaded beards check
  const dprPage = await ctx.newPage();
  await dprPage.setViewport({ width: 412, height: 915, deviceScaleFactor: 3 });
  dprPage.on('pageerror', e => errs.push(e.message));
  dprPage.on('dialog', d => d.accept());
  await dprPage.goto(BASE + '&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=12&bux=5000', { waitUntil: 'domcontentloaded' });
  await dprPage.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 20000 });
  await w(1000);
  const dpr3Res = await dprPage.evaluate(async () => {
    const P = window.WS_PLAYER;
    __ws.save.avatar = P.normalizeAvatar({ body: 'm', face: 1, hair: 'crop', hairColor: '#B45309', beard: 'long', top: 'pullover_hoodie', topColor: '#0EA5E9' }, __ws.save.gear);
    await new Promise(res => {
      const layers = P.listLayers(__ws.save.avatar, __ws.save.gear);
      let left = layers.length;
      const done = () => { if (--left <= 0) res(); };
      for (const l of layers) { const r = P.loadLayer(l.key, done); if (r.loaded) done(); }
    });
    // Check long beard alpha density in chest/chin area
    const cLong = document.createElement('canvas'); cLong.width = 600; cLong.height = 800;
    const xLong = cLong.getContext('2d');
    P.renderThumbnail(cLong, 'beard_long', '#B45309', [0, 0, 600, 800]);
    const data = xLong.getImageData(290, 150, 20, 20).data; // solid center of long beard below mouth
    let opaqueCount = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 200) opaqueCount++;
    return {
      dpr: window.devicePixelRatio,
      heroW: document.getElementById('hero').width,
      heroH: document.getElementById('hero').height,
      heroCssW: parseFloat(getComputedStyle(document.getElementById('hero')).width),
      heroCssH: parseFloat(getComputedStyle(document.getElementById('hero')).height),
      longBeardOpaque: opaqueCount
    };
  });
  await dprPage.screenshot({ path: path.join(SHOT_DIR, 'shot_overworld_dpr3.png') });
  await dprPage.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.75 });
  await w(900);
  const dpr275Res = await dprPage.evaluate(() => ({
    dpr: window.devicePixelRatio,
    heroW: document.getElementById('hero').width,
    heroH: document.getElementById('hero').height
  }));
  await dprPage.close();
  check('8. Overworld #hero renders 3D WebGL capped <=2x DPR (192x192, 96 CSS px) & Long Beard has solid opaque fill',
    dpr3Res.heroW === 192 && dpr3Res.heroH === 192 && dpr3Res.heroCssW === 96 &&
    dpr275Res.heroW === 192 && dpr275Res.heroH === 192 && dpr3Res.longBeardOpaque === 400,
    JSON.stringify({ dpr3Res, dpr275Res }));

  check('7. Zero uncaught page errors', errs.length === 0, errs.join(' | '));

  await b.close();
  srv.close();
  const failed = results.filter(r => !r[1]);
  console.log(`\nSUMMARY: ${results.length - failed.length}/${results.length} passed`);
  process.exit(failed.length ? 1 : 0);
})();
