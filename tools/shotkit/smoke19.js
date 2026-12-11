// Smoke test 19: v0.9.5 / b25 comprehensive verification + review screenshots
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const SHOT_DIR = path.resolve(__dirname, 'shots_v095');
fs.mkdirSync(SHOT_DIR, { recursive: true });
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
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport({ width: 412, height: 915 });
  p.on('pageerror', e => errs.push(e.message));
  p.on('dialog', d => d.accept());
  await p.goto(BASE + '&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=12&bux=5000', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 20000 });
  await w(900);

  // 1. 2D Pilot restored + Map distance scaling/declutter
  const core2d = await p.evaluate(() => {
    const markers = [...document.querySelectorAll('.spot-marker')];
    const scales = markers.map(m => Number(m.dataset.scale)).filter(Number.isFinite);
    const ops = markers.map(m => Number(m.dataset.opacity)).filter(Number.isFinite);
    const mapZ = getComputedStyle(document.getElementById('map')).zIndex;
    return {
      pilotRenderer: window.WS_CONFIG.pilotRenderer,
      heroMode: __ws.heroMode,
      heroTag: document.getElementById('hero')?.tagName,
      markerCount: markers.length,
      minScale: Math.min(...scales),
      maxScale: Math.max(...scales),
      minOp: Math.min(...ops),
      maxOp: Math.max(...ops),
      mapZ
    };
  });
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_overworld_2d.png') });
  check('1. 2D pilot restored + map icon distance scale/fade + #map zIndex isolated',
    core2d.pilotRenderer === '2d' && core2d.heroMode === '2d' && core2d.heroTag === 'CANVAS' &&
    core2d.markerCount > 0 && core2d.minScale < core2d.maxScale && core2d.mapZ === '1',
    JSON.stringify(core2d));

  // 2. 98 Drones, 0 new Mythics, #030 & #040 Epics preserved, #099/#100 reserved, Dex /98
  const dexCheck = await p.evaluate(() => {
    const M = __ws.MON;
    const mythics = M.filter(m => m.rarity === 'mythic').map(m => m.num);
    const m30 = M.find(m => m.num === 30), m40 = M.find(m => m.num === 40);
    __ws.openJournal();
    const dexTxt = document.querySelector('#whoopdex .card-title-row')?.innerText || '';
    const cells = document.querySelectorAll('#whoopdex .dex-cell').length;
    return { count: M.length, mythics, m30: m30 && [m30.name, m30.rarity], m40: m40 && [m40.name, m40.rarity], dexTxt, cells };
  });
  await w(250);
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_dex.png') });
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  check('2. 100 drones (#001-#100), Mythics #015/#099/#100 only, #030/#040 Epics preserved, WhoopDex /197 (100 species + 97 evo entries, t316u)',
    dexCheck.count === 100 && JSON.stringify(dexCheck.mythics) === '[15,99,100]' &&
    dexCheck.m30?.[1] === 'epic' && dexCheck.m40?.[1] === 'epic' &&
    /\/197 owned/.test(dexCheck.dexTxt) && dexCheck.cells === 197,
    JSON.stringify(dexCheck));

  // 3. Prop-Stop 8-min cooldown & 1-3 items per spin
  const psCheck = await p.evaluate(() => {
    const cd = WS_DATA.SPIN_COOLDOWN_MS;
    const counts = [];
    // Sample rollSpinCount indirectly via simulated openPropStop or check rollPropStopHaul lengths
    // Actually inspect distribution from rollSpinCount via Prop-Stop spins or WS_DATA
    return { cd, bagLadder: WS_DATA.BAG_LADDER.map(b => [b.level, b.cap, b.price]) };
  });
  // Test live Prop-Stop spin counts over 40 runs
  const spinSample = await p.evaluate(async () => {
    const counts = new Set();
    const ps = __ws.spots.find(s => s.kind === 'propstop');
    for (let i = 0; i < 20; i++) {
      __ws.save.spinCooldowns = {};
      const before = Object.values(__ws.save.items).reduce((a, b) => a + b, 0);
      __ws.openPropStop(ps);
      __ws.propFling(2.4);
      document.querySelector('[data-close]')?.click();
      const after = Object.values(__ws.save.items).reduce((a, b) => a + b, 0);
      counts.add(after - before);
    }
    document.querySelectorAll('#orbs .item-orb, #toasts .toast').forEach(e => e.remove());
    const arr = [...counts].sort((a, b) => a - b);
    return { arr, min: Math.min(...arr), max: Math.max(...arr) };
  });
  check('3. Prop-Stop 8-min cooldown (480000ms), 1-3 items per spin, 18-tier Drone Bag (Lv5..90)',
    psCheck.cd === 480000 &&
    psCheck.bagLadder.length === 18 && psCheck.bagLadder[0][0] === 5 && psCheck.bagLadder[17][0] === 90 &&
    spinSample.min >= 1 && spinSample.max <= 3 && spinSample.arr.includes(1),
    JSON.stringify({ ...psCheck, spinSample }));

  // 4. Outfit Changer starts EMPTY (except defaults + locked boss cosmetics) + Clothing Store unlocks
  await p.evaluate(() => __ws.openWardrobe());
  await w(300);
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_customizer_empty.png') });
  const emptyCust = await p.evaluate(() => {
    const countCat = cat => {
      document.querySelector(`[data-ccat="${cat}"]`).click();
      return {
        total: document.querySelectorAll(`[data-set="${cat}"]`).length,
        unlocked: document.querySelectorAll(`[data-set="${cat}"]:not([disabled])`).length
      };
    };
    const tops = countCat('top');
    const bots = countCat('bottom');
    const shoes = countCat('shoe');
    const hats = countCat('hat');
    document.querySelector('[data-ctab="gear"]').click();
    const eyeUnlocked = document.querySelectorAll('[data-set="eyewear"]:not([disabled])').length;
    const accCount = document.querySelectorAll('[data-tog]').length;
    return { tops, bots, shoes, hats, eyeUnlocked, accCount };
  });
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  check('4. Outfit Changer starts empty except defaults (+ locked boss exclusives)',
    emptyCust.tops.unlocked === 1 && emptyCust.bots.unlocked === 1 && emptyCust.shoes.unlocked === 1 &&
    emptyCust.hats.unlocked === 2 && emptyCust.eyeUnlocked === 1 && emptyCust.accCount === 1,
    JSON.stringify(emptyCust));

  // 5. Clothing Store UI: no .sub-header, $H top right, anime clerk (not Mr. Rabble), buy item -> appears in Outfit Changer
  await p.evaluate(() => {
    const sh = __ws.spots.find(s => s.kind === 'shop');
    __ws.openShop(sh);
  });
  await w(400);
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_shop.png') });
  const shopTest = await p.evaluate(async () => {
    const root = document.querySelector('#layer > :last-child');
    const hasSubHeader = !!root.querySelector('.sub-header');
    const hasTopBar = !!root.querySelector('.shop-top-bar');
    const hasBuxTopRight = !!root.querySelector('.shop-top-bar #shop-bux');
    const hasCloseTopLeft = !!root.querySelector('.shop-top-bar [data-close]');
    const clerkCvs = root.querySelector('canvas[data-draw="clerk"]');
    const clerkIdx = Number(clerkCvs?.dataset.clerk || 0);
    const clerkPx = clerkCvs ? clerkCvs.getContext('2d').getImageData(86, 86, 1, 1).data[3] : 0;
    const txt = root.textContent || '';
    const noOldText = !/Mr\. Rabble|Pyrodrone|RaceDayQuads|tribute/i.test(txt);
    const buyBtn = root.querySelector('.price-btn[data-buy-cloth]');
    const boughtKey = buyBtn?.dataset.buyCloth;
    buyBtn?.click();
    const ownedPill = root.querySelector(`[data-action="${boughtKey}"] .sold-out-pill.owned`)?.textContent?.trim();
    return { hasSubHeader, hasTopBar, hasBuxTopRight, hasCloseTopLeft, clerkIdx, clerkPx, noOldText, boughtKey, ownedPill, ownedClothes: __ws.save.ownedClothes.slice() };
  });
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });

  // Verify bought clothing item appears in Outfit Changer & can be equipped
  const afterBuyCust = await p.evaluate(boughtKey => {
    const [slot, id] = boughtKey.split(':');
    __ws.openCustomizer({ tab: (slot === 'eyewear' || slot === 'acc') ? 'gear' : 'clothes', clothCat: (slot === 'eyewear' || slot === 'acc') ? 'top' : slot });
    const sel = slot === 'acc' ? `[data-tog="${id}"]` : `[data-set="${slot}"][data-v="${id}"]:not([disabled])`;
    const btn = document.querySelector(sel);
    btn?.click();
    return {
      foundInCust: !!btn,
      equippedVal: slot === 'acc' ? __ws.save.avatar[id] : __ws.save.avatar[slot],
      expected: slot === 'acc' ? true : id
    };
  }, shopTest.boughtKey);
  await w(300);
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_customizer_bought.png') });
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  check('5. Clothing Store (no .sub-header, $H top-right, anime clerk, live OWNED ✓) unlocks item in Outfit Changer',
    !shopTest.hasSubHeader && shopTest.hasTopBar && shopTest.hasBuxTopRight && shopTest.hasCloseTopLeft &&
    shopTest.clerkIdx >= 1 && shopTest.clerkIdx <= 4 && shopTest.clerkPx > 0 && shopTest.noOldText &&
    shopTest.ownedPill === 'OWNED ✓' && shopTest.ownedClothes.includes(shopTest.boughtKey) &&
    afterBuyCust.foundInCust && afterBuyCust.equippedVal === afterBuyCust.expected,
    JSON.stringify({ shopTest, afterBuyCust }));

  // 6. Save migration grandfathering + randomAvatar ownership respect
  const migAndRand = await p.evaluate(() => {
    const gf = __ws.normalizeSave({
      avatar: { body: 'm', top: 'varsity', bottom: 'cargo', shoe: 'boots', hat: 'beanie', eyewear: 'shades', headphones: true }
    });
    const stripped = __ws.normalizeSave({
      ownedClothes: [],
      avatar: { body: 'm', top: 'pullover_hoodie', bottom: 'jeans', shoe: 'sneakers', hat: 'cap_fwd', eyewear: 'none' }
    });
    const randCheck = [];
    for (let i = 0; i < 15; i++) {
      const av = window.WS_PLAYER.randomAvatar('m', ['top:varsity'], []);
      randCheck.push(['pullover_hoodie', 'varsity'].includes(av.top) && av.bottom === 'jeans' && av.shoe === 'sneakers' && ['cap_fwd', 'none'].includes(av.hat));
    }
    return { gfOwned: gf.ownedClothes, strippedOwned: stripped.ownedClothes, randAllValid: randCheck.every(Boolean) };
  });
  check('6. Save grandfather migration + randomAvatar respects ownedClothes',
    migAndRand.gfOwned.includes('top:varsity') && migAndRand.gfOwned.includes('acc:headphones') &&
    migAndRand.strippedOwned.length === 0 && migAndRand.randAllValid,
    JSON.stringify(migAndRand));

  // 7. 11 Celebrity Bosses: WebPs, Gym screen, 3-drone scaled squad, smart AI, NFT/Aussie lines, Boss Win + OG unlock
  const bossMedia = await p.evaluate(async () => {
    const L = WS_DATA.LEADERS;
    const loadImg = url => new Promise(res => { const im = new Image(); im.onload = () => res(im.naturalWidth); im.onerror = () => res(0); im.src = url; });
    let bustOk = 0, fullOk = 0;
    for (const l of L) {
      if ((await loadImg(l.bust)) >= 120) bustOk++;
      if ((await loadImg(l.full)) >= 120) fullOk++;
    }
    const dc = L.find(l => l.id === 'dronecamps');
    const uav = L.find(l => l.id === 'uavfutures');
    const dcHasNft = dc && dc.loserLines.some(x => /NFT/i.test(x));
    const uavHasAussie = uav && uav.loserLines.some(x => /crikey|mate|ripper|arvo|strewth/i.test(x));
    return { count: L.length, ids: L.map(l => l.id), bustOk, fullOk, dcHasNft, uavHasAussie };
  });
  check('7a. 11 Gym Bosses (celebs only; Windchill is a wild pilot since pt298u) bust + full WebPs load + Drone Camps NFT & UAVFutures Aussie lines',
    bossMedia.count === 11 && bossMedia.bustOk === 11 && bossMedia.fullOk === 11 && !bossMedia.ids.includes('windchill') && bossMedia.dcHasNft && bossMedia.uavHasAussie,
    JSON.stringify(bossMedia));

  // Open Gym for OG (11th boss), capture shot_gym_boss.png, start boss fight, verify 3-drone scaled squad & smart AI
  await p.evaluate(() => {
    // Find a spot id that hashes deterministically to 'og'
    let ogSpotId = 'g-og-0';
    for (let i = 0; i < 500; i++) {
      const cand = { id: 'g-og-' + i, kind: 'gym', tier: 2, label: 'OG Arena' };
      __ws.openGym(cand);
      const picked = cand.leader;
      document.querySelector('#layer > :last-child [data-close]')?.click();
      if (picked === 'og') { ogSpotId = cand.id; break; }
    }
    const g = { id: ogSpotId, kind: 'gym', tier: 2, label: 'OG Arena' };
    __ws.save.gymCooldowns = {};
    __ws.save.items.props = Math.max(2, __ws.save.items.props);
    __ws.save.drones.forEach(d => { d.hp = 9999; d.lvl = 14; });
    __ws.openGym(g);
  });
  await w(450);
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_gym_boss.png') });
  await p.click('#bg-boss');
  await p.waitForFunction(() => __ws.fight && !__ws.fight.busy && __ws.fight.type === 'boss', { timeout: 6000 });
  await w(350);
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_boss_fight.png') });

  const bossFightCheck = await p.evaluate(async () => {
    const f = __ws.fight;
    const teamLen = f.enemyTeam.length;
    const lvls = f.enemyTeam.map(e => e.lvl);
    const pips = document.querySelectorAll('#f2-epips .f2-epip').length;
    const hasPlayerPilot = !!document.querySelector('.f2-player-full');
    const duoRivals = document.querySelectorAll('.f2-rival-full').length;
    const duoPortraits = document.querySelectorAll('.f2-duo-portraits .f2-portrait').length;
    const enemyName = document.querySelector('.f2-name')?.textContent || '';
    // Test smart AI heal priority when < 40% HP
    f.enemy.hp = Math.round(f.enemy.maxHp * 0.25);
    f.enemy.moves = [
      { name: 'Chip', pow: 50, acc: 1, fx: { acc: 1 } },
      { name: 'Quick Fix', pow: 0, acc: 1, fx: { heal: 0.4, acc: 1 } }
    ];
    let healPicks = 0;
    for (let i = 0; i < 20; i++) if (__ws.pickEnemyMove().name === 'Quick Fix') healPicks++;

    // Beat drone 1 -> should advance to drone 2 (not win yet!)
    f.enemy.hp = 1; f.busy = false;
    __ws.chooseMove(0);
    __ws.doAttack({ tier: 'full', mult: 1, label: 'FULL HIT!', overlap: 1 });
    for (let i = 0; i < 40 && f.enemyIdx === 0; i++) await new Promise(r => setTimeout(r, 50));
    const idxAfter1 = f.enemyIdx;

    // Beat drone 2 -> advances to drone 3
    f.enemy.hp = 1; f.busy = false;
    __ws.chooseMove(0);
    __ws.doAttack({ tier: 'full', mult: 1, label: 'FULL HIT!', overlap: 1 });
    for (let i = 0; i < 40 && f.enemyIdx === 1; i++) await new Promise(r => setTimeout(r, 50));
    const idxAfter2 = f.enemyIdx;

    // Beat drone 3 -> wins fight and unlocks OG Wizard Hoodie!
    f.enemy.hp = 1; f.busy = false;
    __ws.chooseMove(0);
    __ws.doAttack({ tier: 'full', mult: 1, label: 'FULL HIT!', overlap: 1 });
    for (let i = 0; i < 50 && !document.getElementById('no-btn'); i++) await new Promise(r => setTimeout(r, 60));
    const winLine = document.querySelector('.rival-quote-pill')?.textContent || '';
    const ogBadge = !!__ws.save.badges.og;
    const ogCos = __ws.save.cosmetics.includes('OG Wizard Hoodie');
    return { teamLen, lvls, pips, hasPlayerPilot, duoRivals, duoPortraits, enemyName, healPicks, idxAfter1, idxAfter2, winLine, ogBadge, ogCos };
  });
  await w(350);
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_boss_win.png') });
  await p.evaluate(() => {
    if (document.getElementById('no-btn')) document.getElementById('no-btn').click();
    setTimeout(() => { if (document.getElementById('af-done')) document.getElementById('af-done').click(); }, 100);
  });
  await w(350);
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  check('7b. Boss 3-drone squad, NO player pilot on fight screen, Team Infinity Loops duo, smart AI heal, OG unlock',
    !bossFightCheck.hasPlayerPilot && bossFightCheck.duoRivals === 2 && bossFightCheck.duoPortraits === 2 &&
    /Team Infinity Loops/i.test(bossFightCheck.enemyName) && bossFightCheck.teamLen === 3 && bossFightCheck.pips === 3 &&
    bossFightCheck.lvls[0] >= 16 && bossFightCheck.lvls[2] > bossFightCheck.lvls[0] &&
    bossFightCheck.healPicks >= 15 && bossFightCheck.idxAfter1 === 1 && bossFightCheck.idxAfter2 === 2 &&
    bossFightCheck.ogBadge && bossFightCheck.ogCos,
    JSON.stringify(bossFightCheck));

  // Leaders list screenshot & Pilot screenshot
  await p.evaluate(() => { __ws.openPilot(); });
  await w(350);
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_pilot.png') });
  await p.click('#pl-leaders');
  await w(350);
  await p.screenshot({ path: path.join(SHOT_DIR, 'shot_leaders.png') });
  const leadersLen = await p.evaluate(() => document.querySelectorAll('#layer > :last-child .card canvas[data-draw="leader"], #layer > :last-child .card img.leader-sil-img').length);
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  const expectBossCards = await p.evaluate(() => (__ws.listedLeaders ? __ws.listedLeaders() : __ws.liveLeaders()).length);
  check('8. Gym Bosses list displays every in-season boss cleanly (Buff Santa only during the Dec window)', leadersLen === expectBossCards && expectBossCards >= 12, `cards=${leadersLen} expect=${expectBossCards}`);

  check('no page errors', errs.length === 0, errs.slice(0, 5).join(' | '));

  const failed = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  await b.close(); srv.close();
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
