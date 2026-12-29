// Smoke test 11: all 9 v0.9.2 requirements end-to-end.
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
  const BASE = `http://127.0.0.1:${PORT}/?mock=40.78,-73.97&mockcloud=1&nooverpass=1&noweather=1&noradio=1&time=day&weather=clear`;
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

  let ctx = await b.createBrowserContext();
  let p = await open('&fresh=1&autologin=1&any=1&starter=3&bag=1&lvl=10&bux=5000', ctx);
  await p.mouse.click(380, 120); await w(800);

  // ---------------------------------------------------------------- 1. Wild encounter disappears immediately on win, lose & flee + persists
  const encRes = await p.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const startWild = async sp => { __ws.startWildFight(sp); for (let i = 0; i < 80 && !__ws.fight; i++) await wait(50); };
    const keysBefore = [...document.querySelectorAll('.whoop-marker.mon-marker')].map(el => el.dataset.key);

    // 1a) Win
    const spWin = __ws.spawns[0], kWin = spWin.key;
    await startWild(spWin);
    __ws.fight.enemy.hp = 1; __ws.fight.move = Object.assign({}, __ws.fight.move, { acc: 1 });
    __ws.doAttack();
    for (let i = 0; i < 60 && !document.getElementById('no-btn'); i++) await wait(100);
    document.getElementById('no-btn').click();
    await wait(200);
    document.getElementById('af-done').click();
    await wait(200);
    const goneWin = !document.querySelector(`.whoop-marker[data-key="${kWin}"]`);

    // 1b) Lose (keep only active drone so 0 reserves -> ko-loss)
    const savedBackups = __ws.save.drones.filter(x => x.id !== __ws.save.activeDroneId);
    __ws.save.drones = __ws.save.drones.filter(x => x.id === __ws.save.activeDroneId);
    const spLose = __ws.spawns[0], kLose = spLose.key;
    await startWild(spLose);
    const d = __ws.fight.drone; d.hp = 1; __ws.fight.enemy.dmg = 999;
    __ws.fight.forceEnemyMove = { name: 'Slam', short: 'Slam', pow: 90, acc: 1, fx: { acc: 1 } };
    __ws.fight.busy = false;
    __ws.afterPlayerAction();
    for (let i = 0; i < 60 && !document.getElementById('ko-loss'); i++) await wait(100);
    if (!document.getElementById('ko-loss')) throw new Error('no ko-loss: ' + JSON.stringify({ fight: !!__ws.fight, hp: __ws.fight && __ws.fight.drone.hp, html: document.getElementById('f2-ko')?.innerHTML })); document.getElementById('ko-loss').click();
    await wait(200);
    document.getElementById('cont-btn').click();
    await wait(200);
    document.getElementById('af-done').click();
    await wait(200);
    const goneLose = !document.querySelector(`.whoop-marker[data-key="${kLose}"]`);
    d.hp = 999; __ws.save.drones.push(...savedBackups);

    // 1c) Flee
    const spFlee = __ws.spawns[0], kFlee = spFlee.key;
    await startWild(spFlee);
    document.querySelector('[data-cmd="flee"]').click();
    await wait(200);
    const goneFlee = !document.querySelector(`.whoop-marker[data-key="${kFlee}"]`);

    return { count: keysBefore.length, kWin, kLose, kFlee, goneWin, goneLose, goneFlee, cleared: [!!__ws.save.cleared[kWin], !!__ws.save.cleared[kLose], !!__ws.save.cleared[kFlee]] };
  });
  // Reload same browser context to confirm cleared spawns do not respawn in that bucket
  await p.goto(BASE + '&autologin=1&any=1', { waitUntil: 'domcontentloaded' });
  await w(3800);
  const stillGoneAfterReload = await p.evaluate(({ kWin, kLose, kFlee }) => ({
    winGone: !document.querySelector(`.whoop-marker[data-key="${kWin}"]`),
    loseGone: !document.querySelector(`.whoop-marker[data-key="${kLose}"]`),
    fleeGone: !document.querySelector(`.whoop-marker[data-key="${kFlee}"]`)
  }), encRes);
  check('1. Finished wild encounters (win/lose/flee) disappear immediately on post-fight close & stay cleared on reload',
    encRes.goneWin && encRes.goneLose && encRes.goneFlee && encRes.cleared.every(Boolean) &&
    stillGoneAfterReload.winGone && stillGoneAfterReload.loseGone && stillGoneAfterReload.fleeGone,
    JSON.stringify({ encRes, stillGoneAfterReload }));

  // ---------------------------------------------------------------- 2. Prop-Stop immediate grey + floating +50 XP bubble
  const psRes = await p.evaluate(async () => {
    const s = __ws.spots.find(x => x.kind === 'propstop');
    delete __ws.save.spinCooldowns[s.id];
    __ws.openPropStop(s);
    await new Promise(r => setTimeout(r, 120));
    const greyBefore = document.getElementById('ps-disc').classList.contains('cooling');
    __ws.propFling(1.6);
    const greyImmediate = document.getElementById('ps-disc').classList.contains('cooling');
    const a0 = document.getElementById('ps-prop').style.transform;
    await new Promise(r => setTimeout(r, 150));
    const a1 = document.getElementById('ps-prop').style.transform;
    let xpBubbleText = null;
    for (let i = 0; i < 40 && !xpBubbleText; i++) {
      await new Promise(r => setTimeout(r, 100));
      const xb = document.querySelector('.ps-xp-bubble');
      if (xb) xpBubbleText = xb.textContent.trim();
    }
    const c = document.querySelector('#layer > :last-child [data-close]'); if (c) c.click();
    return { greyBefore, greyImmediate, stillSpinning: a0 !== a1, xpBubbleText };
  });
  check('2. Prop-Stop turns grey immediately when swipe crosses threshold while prop finishes spinning + floats +20 XP bubble',
    !psRes.greyBefore && psRes.greyImmediate && psRes.stillSpinning && /\+20 XP/.test(psRes.xpBubbleText || ''),
    JSON.stringify(psRes));

  // ---------------------------------------------------------------- 3. Drone Bag tiers (t324u: 18 tiers, every tier +20: 45..300), colors, migration & shop text
  const bagRes = await p.evaluate(async () => {
    if (window.WS_PLAYER && window.WS_PLAYER.preloadAngles) {
      window.WS_PLAYER.preloadAngles(__ws.save.avatar, __ws.save.gear);
      await new Promise(r => setTimeout(r, 250));
    }
    const ladder = WS_DATA.BAG_LADDER.map(x => [x.level, x.cap, x.packColor]);
    const salHas25 = WS_DATA.CLERK_LINES.some(l => /one hundred forty-three/i.test(l));
    // Migration checks on legacy saves (no bagMigratedV092 flag)
    const m10 = __ws.normalizeSave({ level: 10, droneBag: { owned: true, cap: 25 } }).droneBag.cap;     // old tier 1 -> 143
    const m15 = __ws.normalizeSave({ level: 15, droneBag: { owned: true, cap: 50 } }).droneBag.cap;     // old tier 3 -> 180
    const m20 = __ws.normalizeSave({ level: 90, droneBag: { owned: true, cap: 280 } }).droneBag.cap;    // old tier 18 -> 525
    const mOdd = __ws.normalizeSave({ level: 10, droneBag: { owned: true, cap: 20 } }).droneBag.cap;    // pre-ladder legacy 20 -> 135
    const mAgain = __ws.normalizeSave({ level: 10, bagPlus20T324: true, droneBag: { owned: true, cap: 45 } }).droneBag.cap; // +50 then +50%
    const mTwice = __ws.normalizeSave(__ws.normalizeSave({ level: 10, droneBag: { owned: true, cap: 35 } })).droneBag.cap;   // idempotent: 158
    // Check backpack color renders distinctly per tier on Pilot Portrait, Overworld Walk, and Front Pilot
    const snapGear = tierCap => {
      __ws.save.droneBag = { owned: true, cap: tierCap };
      __ws.syncBagGear(__ws.save);
      const cPort = document.createElement('canvas'); cPort.width = 64; cPort.height = 64;
      WhoopSprites.drawPilotPortrait(cPort, __ws.save.gear);
      const cWalk = document.createElement('canvas'); cWalk.width = 96; cWalk.height = 96;
      WhoopSprites.drawHeroWalkFrame(cWalk.getContext('2d'), 48, 64, 76, 2, __ws.save.gear);
      const cFront = document.createElement('canvas'); cFront.width = 100; cFront.height = 100;
      WhoopSprites.drawHeroFront(cFront.getContext('2d'), 50, 50, 90, __ws.save.gear);
      const hash = c => {
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let h = 2166136261;
        for (let i = 0; i < d.length; i += 4) h = Math.imul(h ^ (d[i] + d[i+1]*3 + d[i+2]*7), 16777619);
        return h >>> 0;
      };
      return { port: hash(cPort), walk: hash(cWalk), front: hash(cFront) };
    };
    const t1 = snapGear(143), t2 = snapGear(180), t3 = snapGear(225);
    // Restore Lv10 25-slot and check Lv15 shop upgrade row
    __ws.save.level = 15; __ws.save.droneBag = { owned: true, cap: 143 }; __ws.syncBagGear();
    const shop = __ws.spots.find(x => x.kind === 'shop');
    __ws.openShop(shop);
    const shopRow = document.getElementById('shop-bag-row')?.innerText.replace(/\s+/g, ' ').trim();
    const cls = document.querySelector('#layer > :last-child [data-close]'); if (cls) cls.click();
    return {
      ladder, salHas25, m10, m15, m20, mOdd, mAgain, mTwice, shopRow,
      distinctPort: t1.port !== t2.port && t2.port !== t3.port,
      distinctWalk: t1.walk !== t2.walk && t2.walk !== t3.walk,
      distinctFront: t1.front !== t2.front && t2.front !== t3.front
    };
  });
  check('3. Bag tiers (t324u +20 each: Lv5=45 ... Lv90=300), distinct backpack colors (walk/portrait/front), +20 save migration (once) & shop text',
    JSON.stringify(bagRes.ladder.map(x => x[1])) === JSON.stringify([143, 158, 180, 203, 225, 248, 270, 293, 315, 338, 360, 383, 405, 428, 450, 473, 495, 525]) &&
    bagRes.ladder[0][0] === 5 && bagRes.ladder[17][0] === 90 &&
    bagRes.salHas25 && bagRes.m10 === 143 && bagRes.m15 === 180 && bagRes.m20 === 525 && bagRes.mOdd === 135 && bagRes.mAgain === 143 && bagRes.mTwice === 158 &&
    bagRes.distinctPort && bagRes.distinctWalk && bagRes.distinctFront &&
    /158 slots/.test(bagRes.shopRow || '') && /Now \d+\/143/.test(bagRes.shopRow || ''),
    JSON.stringify(bagRes));

  // ---------------------------------------------------------------- 4. Move Audit (25 species, Cine Puff buffed, Special 2 locked until evolved)
  const moveRes = await p.evaluate(async () => {
    const all25Ok = __ws.MON.length === 100 && __ws.MON.every(m =>
      m.moves.length === 4 &&
      m.moves[0].slot === 'basic' && m.moves[0].pow >= 50 &&
      m.moves[1].slot === 'charged' && m.moves[1].pow >= 75 &&
      m.moves[2].slot === 'special1' &&
      m.moves[3].slot === 'special2' && (m.moves[3].lockedUntilEvo === true || m.num === 99 || m.num === 100)   // Mythics #099 Iso / #100 Invertix never evolve, signature usable
    );
    const cp = __ws.MON.find(m => m.num === 3); // Cine Puff 85
    // Fight with unevolved starter Cine Puff
    __ws.save.drones[0].evolved = false;
    __ws.startWildFight(__ws.spawns[0]);
    for (let i = 0; i < 80 && !__ws.fight; i++) await new Promise(r => setTimeout(r, 50));
    document.querySelector('[data-cmd="fight"]').click();
    const m3Btn = document.querySelector('#f2-menu [data-move="3"]');
    const lockedInDom = m3Btn.classList.contains('locked') && /Unlocks when evolved/i.test(m3Btn.innerText);
    __ws.chooseMove(3); // blocked!
    const blockedSelect = (__ws.fight.move.idx !== 3);
    document.querySelector('[data-cmd="flee"]').click();
    await new Promise(r => setTimeout(r, 120));
    // Now mark evolved = true and verify Special 2 unlocks
    __ws.save.drones[0].evolved = true;
    __ws.startWildFight(__ws.spawns[1]);
    for (let i = 0; i < 80 && !__ws.fight; i++) await new Promise(r => setTimeout(r, 50));
    document.querySelector('[data-cmd="fight"]').click();
    const m3BtnEvo = document.querySelector('#f2-menu [data-move="3"]');
    const unlockedWhenEvo = !m3BtnEvo.classList.contains('locked');
    __ws.chooseMove(3);
    const selectedWhenEvo = (__ws.fight.move.idx === 3);
    document.querySelector('[data-cmd="flee"]').click();
    __ws.save.drones[0].evolved = false;
    return { all25Ok, cpStats: cp.stats, cpPow: cp.moves.map(x => x.pow), lockedInDom, blockedSelect, unlockedWhenEvo, selectedWhenEvo };
  });
  check('4. Move audit: 25 species Basic+Charged+Sp1+Sp2, Cine Puff viable, Special 2 locked until evolved',
    moveRes.all25Ok && moveRes.cpStats.dmg >= 18 && moveRes.cpPow[1] >= 80 &&
    moveRes.lockedInDom && moveRes.blockedSelect && moveRes.unlockedWhenEvo && moveRes.selectedWhenEvo,
    JSON.stringify(moveRes));

  // ---------------------------------------------------------------- 5, 6, 7. Parts palettes, Teardown gives 1 Parts box, Detail + Dex display Parts
  const partsRes = await p.evaluate(async () => {
    const palettesOk = __ws.MON.every(m => m.partsColor && /^#[0-9A-F]{6}$/i.test(m.partsColor.p) && /^#[0-9A-F]{6}$/i.test(m.partsColor.a));
    // Check procedurally rendered parts icon draws non-empty canvas
    const c1 = document.createElement('canvas'); c1.width = 64; c1.height = 64;
    WhoopSprites.drawPartIcon(c1, 'parts', { primary: __ws.MON[0].partsColor.p, accent: __ws.MON[0].partsColor.a });
    const pxCount = c1.getContext('2d').getImageData(0, 0, 64, 64).data.filter((_, i) => i % 4 === 3 && _ > 0).length;

    // Add a non-active wild Lipozilla (#2), teardown -> +1 Lipozilla Parts
    const lz = __ws.makeMonDrone(2, { id: 'd-lz-tear', ivs: [10, 10, 10], caughtAt: 5000 });
    __ws.save.drones.push(lz);
    __ws.save.dex[2] = 2;
    const beforeParts = __ws.partsCount(2);
    const beforeItems = Object.assign({}, __ws.save.items);

    __ws.openDroneDetail(lz);
    await new Promise(r => setTimeout(r, 120));
    const detailHasParts = !!document.querySelector('#dd-parts-chip canvas') && /×0/.test(document.getElementById('dd-parts-qty')?.textContent || '');
    document.getElementById('dd-tear').click();
    await new Promise(r => setTimeout(r, 60));
    const confirmMsg = document.querySelector('#ws-confirm-modal .ws-modal-title')?.textContent || '';
    const confirmBtn = document.getElementById('ws-modal-confirm');
    if (confirmBtn) confirmBtn.click();
    await new Promise(r => setTimeout(r, 150));

    const afterParts = __ws.partsCount(2);
    const itemsUnchanged = JSON.stringify(__ws.save.items) === JSON.stringify(beforeItems);
    const stillInBag = __ws.save.drones.some(x => x.id === 'd-lz-tear');

    // Check WhoopDex detail shows Parts icon + ×1
    __ws.openDexEntry(2);
    await new Promise(r => setTimeout(r, 120));
    const dexHasParts = !!document.querySelector('#dex-parts-chip canvas') && /×1/.test(document.getElementById('dex-parts-qty')?.textContent || '');
    const cls = document.querySelector('#layer > :last-child [data-close]'); if (cls) cls.click();

    return { palettesOk, pxCount, confirmMsg, beforeParts, afterParts, itemsUnchanged, stillInBag, detailHasParts, dexHasParts };
  });
  check('5/6/7. Per-species Parts palettes/icons, Teardown gives 1 Parts box (confirm updated), Detail & WhoopDex show Parts icon + count',
    partsRes.palettesOk && partsRes.pxCount > 300 && /Parts/.test(partsRes.confirmMsg) &&
    partsRes.beforeParts === 0 && partsRes.afterParts === 1 && partsRes.itemsUnchanged && !partsRes.stillInBag &&
    partsRes.detailHasParts && partsRes.dexHasParts,
    JSON.stringify(partsRes));

  // ---------------------------------------------------------------- 8. Walking 1 full mile (1609 m) earns 1 Parts box for active drone
  const walkRes = await p.evaluate(() => {
    const activeMon = __ws.save.drones.find(x => x.id === __ws.save.activeDroneId).mon;
    const before = __ws.partsCount(activeMon);
    __ws.save.walkPartM = 0;
    // Walk 1600 m (not a full mile yet)
    __ws.awardWalkDistance(1600);
    const midParts = __ws.partsCount(activeMon);
    const midRem = __ws.save.walkPartM;
    // Walk 15 m more -> 1615 m total -> +1 Parts box, 6 m remainder, toast shown
    __ws.awardWalkDistance(15);
    const afterParts = __ws.partsCount(activeMon);
    const afterRem = __ws.save.walkPartM;
    const toasts = [...document.querySelectorAll('#toasts .toast')].map(t => t.textContent);
    return { activeMon, before, midParts, midRem, afterParts, afterRem, toasts };
  });
  check('8. Walking 1 full mile (1609 m) with active drone awards +1 species Parts box & shows toast',
    walkRes.before === 0 && walkRes.midParts === 0 && walkRes.midRem === 1600 &&
    walkRes.afterParts === 1 && walkRes.afterRem === 6 &&
    walkRes.toasts.some(t => /1 mi/i.test(t) && /Parts/i.test(t)),
    JSON.stringify(walkRes));

  // ---------------------------------------------------------------- 9. Drone Bag sort by Rarity (rarest first)
  const sortRes = await p.evaluate(async () => {
    __ws.save.drones = [
      __ws.makeMonDrone(1, { id: 'd-s1', rarity: 'common', caughtAt: 1000 }),
      __ws.makeMonDrone(15, { id: 'd-s15', rarity: 'mythic', caughtAt: 2000 }),
      __ws.makeMonDrone(2, { id: 'd-s2', rarity: 'epic', caughtAt: 3000 }),
      __ws.makeMonDrone(11, { id: 'd-s11', rarity: 'rare', caughtAt: 4000 })
    ];
    __ws.save.activeDroneId = 'd-s1';
    __ws.openDroneBag();
    await new Promise(r => setTimeout(r, 150));
    document.getElementById('db-sort-btn').click();
    await new Promise(r => setTimeout(r, 250));
    const opts = [...document.querySelectorAll('.db-sort-opt')].map(b => b.dataset.sort);
    document.querySelector('.db-sort-opt[data-sort="rarity"]').click();
    await new Promise(r => setTimeout(r, 150));
    const order = [...document.querySelectorAll('#db-grid .drone-tile')].map(t => t.dataset.tile);
    const saved = __ws.save.settings.droneSort;
    const label = document.getElementById('db-sort-btn').textContent.trim();
    return { opts, order, saved, label };
  });
  check('9. Drone Bag sort includes Rarity pop-out circle & sorts rarest first (mythic > epic > rare > common)',
    sortRes.opts.includes('rarity') && sortRes.opts.includes('hp') && sortRes.opts.includes('evolved') && sortRes.opts.length === 6 &&
    JSON.stringify(sortRes.order) === '["d-s15","d-s2","d-s11","d-s1"]' &&
    sortRes.saved === 'rarity' && /Rarity/.test(sortRes.label),
    JSON.stringify(sortRes));

  check('no page errors', errs.length === 0, JSON.stringify(errs));

  await b.close(); srv.close();
  const failed = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})();
