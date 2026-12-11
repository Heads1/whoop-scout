// Smoke test 8: v0.8 features — WebAudio battle/UI SFX + Settings, economy rebalance & tough-enemy scaling,
// 20-25% lower spawn density/variety, distance/zoom marker scaling, hidden overworld shinies, no radio toast,
// snow frosty map ground tint, Drone Bag stacked above Items, win-screen balance, Lv.10+ SWAP & red FLEE layout,
// KO Pick-another/Flee choice, and 3-state WhoopDex (Unknown ? / Spotted silhouette / Owned detail + migration).
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => { results.push([name, !!ok, detail]); console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? '  — ' + detail : '')); };

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const PORT = srv.address().port;
  const BASE = `http://127.0.0.1:${PORT}/?mock=40.78,-73.97&mockcloud=1&nooverpass=1&noweather=1&time=day&weather=clear`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  const open = async (q, ctx) => {
    const p = await (ctx || b).newPage();
    await p.setViewport({ width: 412, height: 915 });
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + q, { waitUntil: 'domcontentloaded' });
    await w(3800);
    return p;
  };

  // ---------------------------------------------------------------- 1. Overworld: bag layout, spawn density/variety, distance/zoom scaling, hidden shiny, no radio toast
  let ctx = await b.createBrowserContext();
  let p = await open('&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=12&bux=650', ctx);
  await p.mouse.click(380, 120); await w(1200);

  // Item 6: no radio popup on overworld, track shown in Settings
  const noRadioToast = await p.evaluate(() => !document.getElementById('radio-toast'));
  check('no radio now-playing popup on overworld', noRadioToast);

  // Item 8: Drone Bag sits directly above Items button on overworld
  const bagPos = await p.evaluate(() => {
    const d = document.getElementById('btn-dronebag').getBoundingClientRect();
    const it = document.getElementById('btn-itembag').getBoundingClientRect();
    return { db: d.bottom, itTop: it.top, dx: Math.abs(d.left - it.left), dH: d.height, iH: it.height };
  });
  check('overworld Drone Bag icon sits above Items button', bagPos.db <= bagPos.itTop - 4 && bagPos.dx < 6 && bagPos.dH > 40, JSON.stringify(bagPos));

  // Item 3: Spawn density & variety (~20-25% lower than old 36.75 / 22)
  const spStats = await p.evaluate(() => {
    const counts = [], specs = new Set();
    for (let i = 0; i < 12; i++) {
      const lat = 40.78 + i * 0.02, lon = -73.97 + i * 0.02;
      const prev = __ws.spawns;
      void prev;
      const list = __ws.computeSpawns({ timeOfDay: 'day', weather: 'clear', windy: false, weatherTags: ['clear'] }, { lat, lon });
      counts.push(list.length);
      list.forEach(s => specs.add(s.mon));
    }
    const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
    return { avg, variety: specs.size, curLen: __ws.spawns.length };
  });
  check('spawn density & variety lowered (b23 ~6.9 visible)', spStats.avg >= 4 && spStats.avg <= 12 && spStats.variety <= 44, JSON.stringify(spStats));

  // Item 4: Distance & zoom scaling on overworld markers
  const scaleTest = await p.evaluate(async () => {
    // Ensure one spawn is near the player (<90m) regardless of current 30-min bucket RNG
    if (__ws.spawns.length) {
      const c = __ws.map.getCenter();
      __ws.spawns[0].lat = c.lat + 0.0006;
      __ws.spawns[0].lon = c.lng + 0.0006;
      __ws.renderSpawns();
    }
    const list = __ws.spawns.slice();
    const sorted = list.slice().sort((a, b) => Number(document.querySelector(`[data-mon="${a.mon}"]`)?.dataset.dist || 999) - Number(document.querySelector(`[data-mon="${b.mon}"]`)?.dataset.dist || 999));
    const entries = [...document.querySelectorAll('.whoop-marker.mon-marker')].map(el => ({
      dist: Number(el.dataset.dist), scale: Number(el.dataset.scale), tr: el.querySelector('.wm-dist').style.transform
    })).sort((a, b) => a.dist - b.dist);
    const near = entries[0], far = entries[entries.length - 1];
    const z0 = __ws.map.getZoom();
    __ws.map.setZoom(19.0);
    await new Promise(r => setTimeout(r, 150));
    const nearZoomIn = Number(document.querySelectorAll('.whoop-marker.mon-marker')[0].dataset.scale);
    __ws.map.setZoom(16.2);
    await new Promise(r => setTimeout(r, 150));
    const nearZoomOut = Number(document.querySelectorAll('.whoop-marker.mon-marker')[0].dataset.scale);
    __ws.map.setZoom(z0);
    return { near, far, nearZoomIn, nearZoomOut };
  });
  check('overworld monsters scale with distance (closer > farther) & zoom', scaleTest.near && scaleTest.far && scaleTest.near.scale > scaleTest.far.scale && scaleTest.nearZoomIn > scaleTest.nearZoomOut, JSON.stringify(scaleTest));

  // Item 5: Shinies NEVER visible on overworld (shown as normal male until engaged)
  const overworldShiny = await p.evaluate(() => {
    __ws.forceShiny(true);
    __ws.renderSpawns();
    const imgs = [...document.querySelectorAll('.whoop-marker.mon-marker .wm-img')].map(i => i.getAttribute('src'));
    const allMaleNormal = imgs.length > 0 && imgs.every(s => /-m\.webp$/.test(s) && !/-s\.webp$/.test(s));
    return { count: imgs.length, allMaleNormal, sample: imgs.slice(0, 3) };
  });
  check('shinies never visible on overworld (shown as normal male)', overworldShiny.allMaleNormal, JSON.stringify(overworldShiny));
  await p.evaluate(() => __ws.forceShiny(false));

  // Item 7: Snow weather frosty ground tint
  const snowRes = await p.evaluate(async () => {
    const clearBg = __ws.map.getPaintProperty('background', 'background-color');
    const clearGrass = __ws.map.getPaintProperty('landcover_grass', 'fill-color');
    __ws.setDemoEnv('day', 'snow');
    await new Promise(r => setTimeout(r, 250));
    const snowBg = __ws.map.getPaintProperty('background', 'background-color');
    const snowGrass = __ws.map.getPaintProperty('landcover_grass', 'fill-color');
    const hasCls = document.getElementById('app').classList.contains('env-snow');
    __ws.setDemoEnv('day', 'clear');
    return { clearBg, snowBg, clearGrass, snowGrass, hasCls };
  });
  check('snow weather adds frosty white ground tint', snowRes.hasCls && snowRes.snowBg !== snowRes.clearBg && snowRes.snowGrass !== snowRes.clearGrass, JSON.stringify(snowRes));

  // Item 12: WhoopDex 3-state (Unknown ? / Spotted silhouette / Owned full color + detail)
  const dexCheck = await p.evaluate(() => {
    const unknown = [...document.querySelectorAll('#whoopdex .dex-cell.unseen')];
    return unknown;
  });
  void dexCheck;
  await p.evaluate(async () => {
    // ensure one species is strictly offscreen/unknown by resetting dex to starter only + spotting visible
    const zPrev = __ws.map.getZoom();
    __ws.map.setZoom(16.0);
    await new Promise(r => setTimeout(r, 120));
    if (__ws.spawns.length && __ws.spawns[0].mon === 1) { __ws.spawns[0].mon = 2; __ws.renderSpawns(); }
    __ws.save.dex = { 1: 2 }; __ws.save.dexShiny = {};
    __ws.spotVisibleSpawns();
    __ws.map.setZoom(zPrev);
    __ws.openJournal();
  });
  await w(350);
  const dexDom = await p.evaluate(() => {
    const cells = [...document.querySelectorAll('#whoopdex .dex-cell')];
    const unk = cells.filter(c => c.classList.contains('unseen'));
    const seen = cells.filter(c => c.classList.contains('seen'));
    const owned = cells.filter(c => c.classList.contains('owned'));
    const unkNoImg = unk.every(c => !c.querySelector('img') && c.textContent.includes('?') && /Unknown/.test(c.title));
    const seenSil = seen.every(c => !!c.querySelector('img') && getComputedStyle(c.querySelector('img')).filter.includes('brightness(0)') && /Spotted/.test(c.title));
    return { total: cells.length, unk: unk.length, seen: seen.length, owned: owned.length, unkNoImg, seenSil };
  });
  check('WhoopDex: Unknown = ? without art/name, Spotted = black silhouette, Owned = full color', dexDom.total === 199 && dexDom.unk > 0 && dexDom.seen > 0 && dexDom.owned === 1 && dexDom.unkNoImg && dexDom.seenSil, JSON.stringify(dexDom));

  // Tap an owned cell -> opens detail with name, lore, moves
  await p.click('#whoopdex .dex-cell.owned'); await w(250);
  const ownedDetail = await p.evaluate(() => ({
    txt: document.querySelector('#layer > :last-child').innerText.slice(0, 200),
    moves: document.querySelectorAll('.dex-move-row').length
  }));
  check('WhoopDex owned entry shows name, lore and 4 moves', ownedDetail.moves === 4 && /#001 Spark/.test(ownedDetail.txt), JSON.stringify(ownedDetail));
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });

  // ---------------------------------------------------------------- 2. Settings: separate Sound Effects toggle + volume, Radio track title only in Settings
  await p.evaluate(() => __ws.openSettings()); await w(300);
  const sfxUi = await p.evaluate(() => ({
    sfxToggle: !!document.getElementById('st-sfx'),
    sfxVol: !!document.getElementById('st-sfx-vol'),
    radioTitle: document.getElementById('st-radio-title').textContent
  }));
  await p.evaluate(() => {
    const v = document.getElementById('st-sfx-vol'); v.value = 40; v.dispatchEvent(new Event('input')); v.dispatchEvent(new Event('change'));
  });
  await p.click('#st-sfx-test');
  await p.click('#st-sfx'); // turn OFF
  const sfxOff = await p.evaluate(() => ({ en: __ws.sfx.state().enabled, vol: __ws.sfx.state().volume, savedEn: __ws.save.settings.sfx, savedVol: __ws.save.settings.sfxVol }));
  await p.click('#st-sfx'); // turn back ON
  check('Settings has separate SFX toggle & volume slider + radio track line', sfxUi.sfxToggle && sfxUi.sfxVol && !sfxOff.en && sfxOff.savedEn === false && Math.abs(sfxOff.vol - 0.4) < 0.01 && sfxUi.radioTitle.length > 2, JSON.stringify({ sfxUi, sfxOff }));
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });

  // ---------------------------------------------------------------- 3. Economy math + Tough enemy + Win screen balance & rewards + SFX during fight
  const econ = await p.evaluate(() => {
    const c1 = __ws.wildRewards({ rarity: 'common', lvl: 10 }, 10, () => 0.5);
    const cTough = __ws.wildRewards({ rarity: 'common', lvl: 13 }, 10, () => 0.5);
    const rare = __ws.wildRewards({ rarity: 'rare', lvl: 10 }, 10, () => 0.5);
    const epicTough = __ws.wildRewards({ rarity: 'epic', lvl: 12 }, 10, () => 0.5);
    return { c1, cTough, rare, epicTough };
  });
  check('economy: common pays ~2-3x old (~29-37), tough gap & higher rarity pay more $H and XP', econ.c1.bux >= 24 && econ.cTough.bux > econ.c1.bux && econ.cTough.xp > econ.c1.xp && econ.epicTough.bux > econ.rare.bux && econ.epicTough.xp > econ.rare.xp, JSON.stringify(econ));

  // Item 10 (with bag & Lv.12): SWAP layout + red FLEE moved up + SWAP action + Win screen balance
  await p.evaluate(() => {
    const d2 = __ws.makeMonDrone(4, { id: 'd-bak-004', origin: 'Test', sex: 'm', ivs: [10, 10, 10] });
    d2.hp = 1e6;
    __ws.save.drones.push(d2);
    if (!__ws.save.battleTeam.includes(d2.id)) __ws.save.battleTeam.push(d2.id);
    __ws.save.items.vtx = 2;
    __ws.save.items.glue = 2;
    __ws.startWildFight(__ws.spawns[0]);
  });
  await p.waitForSelector('#f2 [data-cmd="flee"]', { timeout: 4000 });
  const swapLayout = await p.evaluate(() => {
    const f = document.querySelector('[data-cmd="fight"]').getBoundingClientRect();
    const it = document.querySelector('[data-cmd="items"]').getBoundingClientRect();
    const sw = document.querySelector('[data-cmd="swap"]').getBoundingClientRect();
    const fl = document.querySelector('[data-cmd="flee"]').getBoundingClientRect();
    const panel = document.querySelector('.f2-panel').getBoundingClientRect();
    const bg = getComputedStyle(document.querySelector('[data-cmd="flee"]')).backgroundImage;
    return {
      hasSwap: true, fleeRed: /220, 38, 38|f87171/i.test(bg),
      fleeAboveSwap: fl.bottom <= sw.top,
      swapNextToItems: Math.abs(sw.top - it.top) < 6 && sw.left > it.left,
      fitsPanel: f.bottom <= panel.bottom && sw.bottom <= panel.bottom && fl.right <= panel.right,
      fightLeftOfItems: f.right <= it.left + 2
    };
  });
  check('Lv.10+ with Drone Bag: FLEE is red & moved up, SWAP below FLEE next to ITEMS, all fit neatly', swapLayout.fleeRed && swapLayout.fleeAboveSwap && swapLayout.swapNextToItems && swapLayout.fitsPanel && swapLayout.fightLeftOfItems, JSON.stringify(swapLayout));

  // Test SWAP opens bag, swaps drone, consumes turn, plays swap SFX
  await p.click('[data-cmd="swap"]'); await w(250);
  const swapCount = await p.evaluate(() => document.querySelectorAll('[data-swap]').length);
  await p.click('[data-swap="d-bak-004"]'); await w(1500);
  const afterSwap = await p.evaluate(() => ({ active: __ws.fight.drone.id, turn: __ws.fight.turn, sfx: __ws.sfx.state().history.map(h => h.name) }));
  check('SWAP switches to healthy drone, consumes turn, plays swap + attack SFX', swapCount >= 1 && afterSwap.active === 'd-bak-004' && afterSwap.turn >= 2 && afterSwap.sfx.includes('swap') && afterSwap.sfx.some(x => x.startsWith('attack:')), JSON.stringify(afterSwap));

  // Trigger KO with healthy reserve -> Pick another whoop / Flee choice -> Pick another continues fight
  await p.evaluate(() => {
    __ws.fight.enemy.hp = 9999;
    const d = __ws.fight.drone; d.hp = 1;
    __ws.fight.forceEnemyMove = { name: 'Slam', short: 'Slam', pow: 90, acc: 1, fx: { acc: 1 } };
    __ws.afterPlayerAction();
  });
  await w(2600);
  const koWithBackup = await p.evaluate(() => ({
    vis: !document.getElementById('f2-ko').classList.contains('hidden'),
    pick: !!document.getElementById('ko-pick'),
    flee: !!document.getElementById('ko-flee'),
    sfx: __ws.sfx.state().history.map(h => h.name)
  }));
  check('KO with healthy backup shows Pick another whoop & Flee + plays faint SFX', koWithBackup.vis && koWithBackup.pick && koWithBackup.flee && koWithBackup.sfx.includes('faint'), JSON.stringify(koWithBackup));
  await p.click('#ko-pick'); await w(250);
  await p.click('[data-swap="d-starter-001"]'); await w(300);
  const resumed = await p.evaluate(() => ({ active: __ws.fight.drone.id, over: __ws.fight.over, koHidden: document.getElementById('f2-ko').classList.contains('hidden') }));
  check('picking another whoop from KO bag resumes battle with that whoop', resumed.active === 'd-starter-001' && !resumed.over && resumed.koHidden, JSON.stringify(resumed));

  // Win wild fight (bump enemy lvl for tough bonus) -> check rewards + balance on win screen + buy unlocks Owned in Dex + buy SFX
  await p.evaluate(() => {
    __ws.fight.enemy.lvl = __ws.save.level + 2;
    __ws.fight.enemy.rarity = 'rare';
    __ws.fight.enemy.hp = 1;
    __ws.fight.move = Object.assign({}, __ws.fight.move, { acc: 1 });
    __ws.doAttack();
  });
  await w(2800);
  const winScreen = await p.evaluate(() => ({
    bal: (document.getElementById('win-bal') || {}).textContent || '',
    rewards: (document.getElementById('win-rewards') || {}).textContent || '',
    bux: __ws.save.bux,
    sfx: __ws.sfx.state().history.map(h => h.name)
  }));
  check('win screen displays rewards, tough bonus, current $H balance & offer price', winScreen.bal.includes('$H') && winScreen.bal.includes('Offer:') && winScreen.rewards.includes('Tough Bonus') && winScreen.sfx.includes('win'), JSON.stringify(winScreen));

  const boughtMon = await p.evaluate(() => { const m = __ws.fight.enemy.mon; document.getElementById('buy-btn').click(); return m; });
  await w(400);
  const boughtCheck = await p.evaluate(m => ({ dex: __ws.save.dex[m], sfx: __ws.sfx.state().history.map(h => h.name) }), boughtMon);
  check('buying defeated drone promotes WhoopDex state to Owned (2) & plays buy SFX', boughtCheck.dex === 2 && boughtCheck.sfx.includes('buy'), JSON.stringify(boughtCheck));
  await p.close(); await ctx.close();

  // ---------------------------------------------------------------- 4. Fight without Drone Bag (clean 3-pill layout, no SWAP) + KO with 0 healthy reserves + existing save migration
  ctx = await b.createBrowserContext();
  p = await open('&fresh=1&autologin=1&any=1&starter=2', ctx);
  await p.evaluate(() => { __ws.save.level = 5; });
  await p.evaluate(() => { __ws.startWildFight(__ws.spawns[0]); });
  await p.waitForSelector('#f2 [data-cmd="flee"]', { timeout: 4000 });
  const noBagLayout = await p.evaluate(() => ({
    swapBtn: !!document.querySelector('[data-cmd="swap"]'),
    pills: document.querySelectorAll('.f2-pills .f2-pill').length,
    fleeRed: /220, 38, 38|f87171/i.test(getComputedStyle(document.querySelector('[data-cmd="flee"]')).backgroundImage)
  }));
  check('without Drone Bag: no SWAP button, clean 3-button layout with red FLEE', !noBagLayout.swapBtn && noBagLayout.pills === 3 && noBagLayout.fleeRed, JSON.stringify(noBagLayout));

  // KO with 0 healthy drones -> NO Pick-another button, only Continue(Loss) / Flee
  await p.evaluate(() => {
    __ws.fight.enemy.hp = 9999;
    __ws.fight.drone.hp = 1;
    __ws.fight.forceEnemyMove = { name: 'Slam', short: 'Slam', pow: 90, acc: 1, fx: { acc: 1 } };
    __ws.afterPlayerAction();
  });
  await w(2600);
  const koNoBackup = await p.evaluate(() => ({
    vis: !document.getElementById('f2-ko').classList.contains('hidden'),
    pick: !!document.getElementById('ko-pick'),
    loss: !!document.getElementById('ko-loss'),
    flee: !!document.getElementById('ko-flee')
  }));
  check('KO with 0 healthy drones offers only Flee or Loss (no Pick another)', koNoBackup.vis && !koNoBackup.pick && koNoBackup.loss && koNoBackup.flee, JSON.stringify(koNoBackup));
  await p.click('#ko-loss'); await w(300);
  check('clicking Continue on KO Loss opens You Lost screen & plays lose SFX', await p.evaluate(() => !!document.getElementById('cont-btn') && __ws.sfx.state().history.some(h => h.name === 'lose')));
  await p.close(); await ctx.close();

  // Existing save migration: seed local save with owned monster in drones & empty dex -> owned restored
  ctx = await b.createBrowserContext();
  p = await open('&fresh=1&autologin=1&any=1&starter=1', ctx);
  await p.evaluate(() => {
    const key = Object.keys(localStorage).find(k => k.startsWith('whoopscout.save.v1.'));
    const raw = JSON.parse(localStorage.getItem(key));
    raw.dex = {};
    raw.drones.push({ id: 'd-old-11', mon: 11, name: 'Test 11', rarity: 'rare', sex: 'f', shiny: true, ivs: [5,5,5], hp: 100 });
    localStorage.setItem(key, JSON.stringify(raw));
  });
  await p.goto(BASE + '&autologin=1&any=1', { waitUntil: 'domcontentloaded' });
  await w(3500);
  const mig = await p.evaluate(() => ({ dex1: __ws.save.dex[1], dex11: __ws.save.dex[11], sh11: __ws.save.dexShiny[11] }));

  // Verify full SFX palette (all 5 attack types, miss, crit, super, heal, throw, levelup, shiny)
  const sfxFull = await p.evaluate(() => {
    ['LiPo', 'Brushless', 'Carbon', 'Analog', 'Digital'].forEach(t => __ws.sfx.play('attack', t));
    ['miss', 'crit', 'super', 'heal', 'throw', 'levelup', 'shiny'].forEach(ev => __ws.sfx.play(ev));
    return __ws.sfx.state().history.map(h => h.name);
  });
  check('all SFX types play cleanly (5 attack types, miss, crit, super, heal, throw, levelup, shiny)', ['attack:LiPo','attack:Brushless','attack:Carbon','attack:Analog','attack:Digital','miss','crit','super','heal','throw','levelup','shiny'].every(k => sfxFull.includes(k)), String(sfxFull.slice(-12)));
  check('existing save migration keeps Owned status for already-owned drones', mig.dex1 === 2 && mig.dex11 === 2 && mig.sh11 === 1, JSON.stringify(mig));
  await p.close(); await ctx.close();

  check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  const failed = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  await b.close(); srv.close();
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
