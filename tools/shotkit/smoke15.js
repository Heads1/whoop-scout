// Smoke test 15: v0.9.3 — 50-species roster & art, Battle Team (max 3), Attack Timing Mechanic,
// Leveling Nerf (XP curve & payouts), and Win Screen pilot-name removal.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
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
    await w(1200);
    return p;
  };

  const ctx = await b.createBrowserContext();
  const p = await open('&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=12&bux=5000', ctx);

  // ---------------------------------------------------------------- 1. 98-Species Roster, Types, Moves, Art & Battle/Dex Render
  const roster50 = await p.evaluate(async () => {
    const M = __ws.MON;
    const numsOk = M.length === 100 && M.every((m, i) => m.num === i + 1);   // #099 Iso + #100 Invertix
    const typeCounts = {};
    for (const m of M) typeCounts[m.type] = (typeCounts[m.type] || 0) + 1;
    const balancedTypes = typeCounts.LiPo === 21 && typeCounts.Digital === 20 && typeCounts.Brushless === 21 && typeCounts.Carbon === 19 && typeCounts.Analog === 19;
    const movesOk = M.every(m =>
      m.moves.length === 4 &&
      m.moves[0].slot === 'basic' && m.moves[0].pow >= 45 &&
      m.moves[1].slot === 'charged' && m.moves[1].pow >= 70 &&
      m.moves[2].slot === 'special1' &&
      m.moves[3].slot === 'special2' && (m.moves[3].lockedUntilEvo === true || m.num === 99 || m.num === 100)   // Mythics #099 Iso / #100 Invertix never evolve, signature usable
    );
    const loadImg = url => new Promise(res => {
      const im = new Image();
      im.onload = () => res(im.naturalWidth);
      im.onerror = () => res(0);
      im.src = url;
    });
    let imgOk = 0;
    for (const m of M) {
      for (const v of ['m', 'f']) if (await loadImg(__ws.monSrc(m.num, v, false)) >= 256) imgOk++;
      if (await loadImg(__ws.monSrc(m.num, 'm', true)) >= 256) imgOk++;
    }
    // Render new species #26 and #50 in WhoopDex detail and in active wild battle
    __ws.save.dex[26] = 2; __ws.save.dex[50] = 2;
    const waitImg = async sel => {
      for (let i = 0; i < 30; i++) {
        const im = document.querySelector(sel);
        if (im && im.complete && im.naturalWidth > 0) return im.naturalWidth;
        await new Promise(r => setTimeout(r, 40));
      }
      return 0;
    };
    __ws.openDexEntry(26);
    const dex26Img = await waitImg('.dex-detail-hero img.mon-img');
    document.querySelector('#layer > :last-child [data-close]').click();

    __ws.openDexEntry(50);
    const dex50Img = await waitImg('.dex-detail-hero img.mon-img');
    document.querySelector('#layer > :last-child [data-close]').click();

    const fakeSpawn = Object.assign({}, __ws.spawns[0], { mon: 40, rarity: 'legendary', sex: 'f', shiny: false });
    __ws.startWildFight(fakeSpawn);
    for (let i = 0; i < 60 && !__ws.fight; i++) await new Promise(r => setTimeout(r, 50));
    const enemyImgOk = (await waitImg('#f2-enemy img.mon-img')) > 0;
    const enemyName = __ws.fight?.enemy?.name;
    __ws.onCmd('flee');
    await new Promise(r => setTimeout(r, 100));
    while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click();

    return { n: M.length, numsOk, balancedTypes, typeCounts, movesOk, imgOk, dex26Img, dex50Img, enemyImgOk, enemyName };
  });
  check('1. 100 species (#001..#100 incl. Mythics Iso + Invertix), 4-slot moves, 300/300 WebPs & live Dex/Fight render',
    roster50.numsOk && roster50.balancedTypes && roster50.movesOk && roster50.imgOk === 300 &&
    roster50.dex26Img > 0 && roster50.dex50Img > 0 && roster50.enemyImgOk && roster50.enemyName === 'Carbrex',
    JSON.stringify({ n: roster50.n, types: roster50.typeCounts, imgOk: roster50.imgOk, enemyName: roster50.enemyName }));

  // ---------------------------------------------------------------- 2. Battle Team (max 3, UI, fight block, swap filter, teardown & migration)
  const btMig = await p.evaluate(() => {
    const dA = { id: 'd-1', name: 'A', mon: 1, hp: 100, base: { hp: 100, dmg: 20, def: 10 }, ivs: [5, 5, 5] };
    const dB = { id: 'd-2', name: 'B', mon: 2, hp: 100, base: { hp: 100, dmg: 20, def: 10 }, ivs: [5, 5, 5] };
    const dC = { id: 'd-3', name: 'C', mon: 3, hp: 100, base: { hp: 100, dmg: 20, def: 10 }, ivs: [5, 5, 5] };
    const dD = { id: 'd-4', name: 'D', mon: 4, hp: 100, base: { hp: 100, dmg: 20, def: 10 }, ivs: [5, 5, 5] };
    const legacy = __ws.normalizeSave({ drones: [dA, dB], activeDroneId: 'd-2' });
    const emptyPreserved = __ws.normalizeSave({ drones: [dA, dB], activeDroneId: 'd-1', battleTeam: [] });
    const clamped = __ws.normalizeSave({ drones: [dA, dB, dC, dD], battleTeam: ['d-1', 'd-1', 'ghost', 'd-2', 'd-3', 'd-4'] });
    return {
      legacyTeam: legacy.battleTeam,
      emptyTeam: emptyPreserved.battleTeam,
      clampedTeam: clamped.battleTeam
    };
  });
  check('2a. Battle Team save migration seeds legacy activeDrone, preserves empty [], deduplicates & clamps max 3',
    JSON.stringify(btMig.legacyTeam) === '["d-2"]' &&
    JSON.stringify(btMig.emptyTeam) === '[]' &&
    JSON.stringify(btMig.clampedTeam) === '["d-1","d-2","d-3"]',
    JSON.stringify(btMig));

  const btFlow = await p.evaluate(async () => {
    const d26 = __ws.makeMonDrone(26, { id: 'd-bt-26', hp: 100, ivs: [10, 10, 10], caughtAt: 2000 });
    const d30 = __ws.makeMonDrone(30, { id: 'd-bt-30', hp: 100, ivs: [10, 10, 10], caughtAt: 3000 });
    const d40 = __ws.makeMonDrone(40, { id: 'd-bt-40', hp: 100, ivs: [10, 10, 10], caughtAt: 4000 });
    const d45 = __ws.makeMonDrone(45, { id: 'd-bt-45', hp: 100, ivs: [10, 10, 10], caughtAt: 5000 });
    __ws.save.drones.push(d26, d30, d40, d45);

    __ws.openDroneBag();
    await new Promise(r => setTimeout(r, 120));
    const initSlots = document.querySelectorAll('.db-team-slot.filled').length;

    // Toggle Edit Team and add 2 more (total 3), then try adding 4th (blocked!)
    document.getElementById('db-team-edit-btn').click();
    document.querySelector('[data-tile="d-bt-26"]').click();
    document.querySelector('[data-tile="d-bt-30"]').click();
    const lenAt3 = __ws.save.battleTeam.length;
    document.querySelector('[data-tile="d-bt-40"]').click(); // should be blocked
    const lenAfter4th = __ws.save.battleTeam.length;

    // Remove slot via × button, then add via Drone Detail #dd-team
    document.querySelector('[data-team-rm="d-bt-30"]').click();
    const lenAfterRm = __ws.save.battleTeam.length;
    document.getElementById('db-team-edit-btn').click(); // exit edit mode
    document.querySelector('[data-tile="d-bt-40"]').click(); // open Detail for d-bt-40
    await new Promise(r => setTimeout(r, 100));
    document.getElementById('dd-team').click();
    const detailOnTeam = document.getElementById('dd-team').classList.contains('on');
    const finalTeam = __ws.save.battleTeam.slice();
    while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click();

    // Start wild fight & open SWAP -> only Battle Team members appear (d-bt-45 & d-bt-30 excluded!)
    __ws.startWildFight(__ws.spawns[0]);
    for (let i = 0; i < 60 && !__ws.fight; i++) await new Promise(r => setTimeout(r, 50));
    document.querySelector('[data-cmd="swap"]').click();
    await new Promise(r => setTimeout(r, 100));
    const swapTileIds = [...document.querySelectorAll('#db-grid .drone-tile')].map(el => el.dataset.tile);
    document.querySelector('[data-close]').click();
    __ws.onCmd('flee');
    await new Promise(r => setTimeout(r, 100));

    // Teardown d-bt-40 -> removes from battleTeam automatically
    __ws.openDroneDetail(d40);
    await new Promise(r => setTimeout(r, 80));
    document.getElementById('dd-tear').click();
    await new Promise(r => setTimeout(r, 50));
    document.getElementById('ws-modal-confirm').click();
    await new Promise(r => setTimeout(r, 80));
    const teamAfterTear = __ws.save.battleTeam.slice();

    // Empty battleTeam blocks canFight()
    const savedTeam = __ws.save.battleTeam.slice();
    __ws.save.battleTeam = [];
    const emptyBlocked = !__ws.canFight();
    __ws.save.battleTeam = savedTeam;

    return { initSlots, lenAt3, lenAfter4th, lenAfterRm, detailOnTeam, finalTeam, swapTileIds, teamAfterTear, emptyBlocked };
  });
  check('2b. Battle Team UI (Bag slots + Detail toggle), max-3 limit, SWAP restricted to team, teardown cleanup, empty block',
    btFlow.initSlots === 1 && btFlow.lenAt3 === 3 && btFlow.lenAfter4th === 3 && btFlow.lenAfterRm === 2 &&
    btFlow.detailOnTeam && btFlow.finalTeam.length === 3 &&
    btFlow.swapTileIds.length === 3 && btFlow.swapTileIds.includes('d-bt-26') && btFlow.swapTileIds.includes('d-bt-40') &&
    !btFlow.swapTileIds.includes('d-bt-45') && !btFlow.swapTileIds.includes('d-bt-30') &&
    !btFlow.teamAfterTear.includes('d-bt-40') && btFlow.emptyBlocked,
    JSON.stringify(btFlow));

  // ---------------------------------------------------------------- 3. Attack Timing Mechanic (math boundaries, power scaling, live UI tap)
  const timingMath = await p.evaluate(() => {
    const { rT, rM } = __ws.TIMING_CFG;
    // Binary search distance where overlapRatio crosses 0.5
    let lo = 0, hi = rT + rM;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      const ratio = __ws.circleOverlapArea(mid, rT, rM) / (Math.PI * rT * rT);
      if (ratio > 0.5) lo = mid; else hi = mid;
    }
    const bullseye = __ws.evalTimingOverlap(0, rT, rM);
    const near100 = __ws.evalTimingOverlap(2.0, rT, rM);
    const near99 = __ws.evalTimingOverlap(2.5, rT, rM);
    const near96 = __ws.evalTimingOverlap(4.5, rT, rM);
    const justOver50 = __ws.evalTimingOverlap(lo - 0.05, rT, rM);
    const justUnder50 = __ws.evalTimingOverlap(hi + 0.05, rT, rM);
    const grazing = __ws.evalTimingOverlap(rT + rM - 1, rT, rM);
    const missEdge = __ws.evalTimingOverlap(rT + rM, rT, rM);
    const missFar = __ws.evalTimingOverlap(rT + rM + 10, rT, rM);

    const p0 = __ws.timingPatternForMove({ pow: 0 });
    const pLow = __ws.timingPatternForMove({ pow: 55 });
    const pMid = __ws.timingPatternForMove({ pow: 80 });
    const pHi = __ws.timingPatternForMove({ pow: 95 });
    const pSig = __ws.timingPatternForMove({ pow: 120 });

    const minCenterDist = pat => {
      let best = 1e9;
      for (let t = 0; t <= 8; t += 0.01) {
        const pt = __ws.timingPosAt(pat, t);
        const d = Math.hypot(pt.x - __ws.TIMING_CFG.cx, pt.y - __ws.TIMING_CFG.cy);
        if (d < best) best = d;
      }
      return best;
    };
    const allCrossCenter = [pLow, pMid, pHi, pSig].every(pat => minCenterDist(pat) < 5);
    return { bullseye, near100, near99, near96, justOver50, justUnder50, grazing, missEdge, missFar, speeds: [p0.speed, pLow.speed, pMid.speed, pHi.speed, pSig.speed], tiers: [p0.tier, pLow.tier, pMid.tier, pHi.tier, pSig.tier], allCrossCenter };
  });
  check('3a. Attack Timing exact overlap math (>50% Full, 0-50% Half, 0% Miss) & damage-scaled patterns',
    timingMath.bullseye.tier === 'perfect' && timingMath.bullseye.mult === 1.5 && timingMath.near100.tier === 'perfect' && timingMath.near99.tier === 'full' && timingMath.near96.tier === 'full' && timingMath.near96.mult === 1 &&
    timingMath.justOver50.tier === 'full' && timingMath.justOver50.mult === 1 &&
    timingMath.justUnder50.tier === 'half' && timingMath.justUnder50.mult === 0.5 &&
    timingMath.grazing.tier === 'half' && timingMath.grazing.mult === 0.5 &&
    timingMath.missEdge.tier === 'miss' && timingMath.missEdge.mult === 0 &&
    timingMath.missFar.tier === 'miss' && timingMath.missFar.mult === 0 &&
    timingMath.speeds[1] < timingMath.speeds[2] && timingMath.speeds[2] < timingMath.speeds[3] && timingMath.speeds[3] < timingMath.speeds[4] &&
    JSON.stringify(timingMath.tiers) === '["gentle","gentle","arc","figure8","weave"]' && timingMath.allCrossCenter,
    JSON.stringify(timingMath));

  // Live UI timing tap: basic move + status (pow=0) move + MISS deals 0 damage
  await p.evaluate(() => {
    __ws.startWildFight(__ws.spawns[0]);
  });
  await p.waitForFunction(() => __ws.fight && !__ws.fight.busy && !__ws.fight.over && document.getElementById('f2-enemy') && !document.getElementById('enc-intro'), { timeout: 8000 });
  await new Promise(r => setTimeout(r, 350));
  await p.evaluate(() => {
    __ws.fight.enemy.hp = 500; __ws.fight.enemy.maxHp = 500;
    __ws.fight.forceEnemyMove = { name: 'Chip', short: 'Chip', pow: 10, acc: 1, fx: { acc: 1 } };
  });
  // Tap enemy -> #f2-timing opens -> wait until ring overlaps center -> click -> damages enemy
  await p.click('#f2-enemy');
  await p.waitForSelector('#f2-timing', { timeout: 2000 });
  const timingUi = await p.evaluate(() => ({
    hasTarget: !!document.getElementById('f2-timing-target'),
    targetText: document.getElementById('f2-timing-target')?.textContent.trim(),
    hasMover: !!document.getElementById('f2-timing-mover')
  }));
  await p.waitForFunction(() => {
    const m = document.getElementById('f2-timing-mover'), t = document.getElementById('f2-timing-target');
    if (!m || !t) return false;
    const mr = m.getBoundingClientRect(), tr = t.getBoundingClientRect();
    return Math.hypot((mr.left + mr.width / 2) - (tr.left + tr.width / 2), (mr.top + mr.height / 2) - (tr.top + tr.height / 2)) < 16;
  }, { timeout: 4000 });
  await p.click('#f2-timing');
  await p.waitForFunction(() => __ws.fight && !__ws.fight.busy, { timeout: 6000 });
  const hpAfterTimedHit = await p.evaluate(() => __ws.fight.enemy.hp);

  // Status move (pow=0, special1 index 2) ALSO triggers #f2-timing, and a MISS skips its effect
  const statusTest = await p.evaluate(async () => {
    __ws.chooseMove(2);
    document.getElementById('f2-enemy').click();
    await new Promise(r => setTimeout(r, 40));
    const timingShownForStatus = !!document.getElementById('f2-timing');
    // Wait until mover is far from center (guaranteed miss) and click
    for (let i = 0; i < 60; i++) {
      const m = document.getElementById('f2-timing-mover'), t = document.getElementById('f2-timing-target');
      if (!m || !t) break;
      const mr = m.getBoundingClientRect(), tr = t.getBoundingClientRect();
      if (Math.hypot((mr.left + mr.width / 2) - (tr.left + tr.width / 2), (mr.top + mr.height / 2) - (tr.top + tr.height / 2)) > 65) {
        document.getElementById('f2-timing').click();
        break;
      }
      await new Promise(r => setTimeout(r, 25));
    }
    await new Promise(r => setTimeout(r, 1500));
    const hpBeforeMiss = __ws.fight.enemy.hp;
    // Also verify doAttack({ mult: 0 }) deals 0 dmg
    __ws.chooseMove(0);
    __ws.fight.busy = false;
    __ws.doAttack({ tier: 'miss', mult: 0, label: 'MISS!', overlap: 0 });
    await new Promise(r => setTimeout(r, 100));
    const hpAfterMiss = __ws.fight.enemy.hp;
    return { timingShownForStatus, hpBeforeMiss, hpAfterMiss };
  });
  check('3b. Live Attack Timing overlay works for damaging & status moves, Full Hit lands, Miss deals 0 dmg',
    timingUi.hasTarget && timingUi.targetText === 'HIT' && timingUi.hasMover &&
    hpAfterTimedHit < 500 && statusTest.timingShownForStatus && statusTest.hpAfterMiss === statusTest.hpBeforeMiss,
    JSON.stringify({ timingUi, hpAfterTimedHit, statusTest }));

  // ---------------------------------------------------------------- 4. Win Screen (t84u: no pilot name in top header, kept in offer line)
  const winScreenRes = await p.evaluate(async () => {
    __ws.fight.enemy.hp = 1;
    __ws.fight.busy = false;
    __ws.chooseMove(0);
    __ws.doAttack({ tier: 'full', mult: 1, label: 'FULL HIT!', overlap: 1 });
    for (let i = 0; i < 40 && !document.getElementById('no-btn'); i++) await new Promise(r => setTimeout(r, 80));
    const pilot = __ws.fight?.pilot;
    const headerSub = document.querySelector('#layer > :last-child .sub-subtitle')?.textContent.trim() || '';
    const offerText = document.querySelector('#layer > :last-child .rival-quote-pill')?.textContent || '';
    const noBtn = document.getElementById('no-btn');
    if (noBtn) noBtn.click();
    await new Promise(r => setTimeout(r, 120));
    const afDone = document.getElementById('af-done');
    if (afDone) afDone.click();
    return { pilot, headerSub, offerText };
  });
  check('4. Win screen removes pilot name from top header subtitle while keeping it in the offer-to-sell card',
    !!winScreenRes.pilot && /^Lv\.\d+\/90$/.test(winScreenRes.headerSub) &&
    !winScreenRes.headerSub.includes(winScreenRes.pilot) && winScreenRes.offerText.includes(winScreenRes.pilot),
    JSON.stringify(winScreenRes));

  // ---------------------------------------------------------------- 5. Leveling Nerf (XP curve & hours check)
  const xpCheck = await p.evaluate(() => {
    let cum10 = 0, cum20 = 0;
    for (let L = 1; L < 10; L++) cum10 += __ws.xpNeed(L);
    for (let L = 1; L < 20; L++) cum20 += __ws.xpNeed(L);
    const wr = __ws.wildRewards({ rarity: 'common', lvl: 5 }, 5, () => 0.5);
    return { l1: __ws.xpNeed(1), l5: __ws.xpNeed(5), l10: __ws.xpNeed(10), l20: __ws.xpNeed(20), cum10, cum20, wildLv5Xp: wr.xp };
  });
  check('5. Leveling curve steeper for b23 (Lv10 ~7.1k XP, Lv20 ~46.8k XP, trimmed wild XP)',
    xpCheck.l1 === 168 && xpCheck.l5 === 700 && xpCheck.cum10 === 7140 && xpCheck.cum20 === 46835 && xpCheck.wildLv5Xp < 35,
    JSON.stringify(xpCheck));


  // ---------------------------------------------------------------- 6. 77-Pilot Roster (p077 Windchill, pt298u), Bust + Full-Body Art, Zero Legacy Names, Live Screens & Save Migration
  const pilotRosterCheck = await p.evaluate(async () => {
    const EXPECTED = [
      'Kiz', '73FPV', '8BiT_', 'alantoo', 'andAgainFPV', 'apache smoke', 'Asshole', 'Astr0x',
      'Aythix', 'B-rai Pickles', 'bad4life', 'bakedPotatoBrett', 'Bitterroot fpv', 'Blastaa',
      'BlueSky', 'BonerFPV', 'Brundle_Fly', 'Callisto', 'Red Bird', 'ChAoS TheoryFPV',
      'Chaser FPV', 'Chip', 'D4VID4F', 'deleteme.txt', 'Derpy hooves', 'DictateFPV',
      'Drewsin', 'EUCNFPV', 'Exiledscoob', 'G.T.FPV', 'Gankle FPV', 'Geek Bench', 'GOONZ',
      'GR8 SCOTT', 'HemmingsonFPV', 'Heyheykoolaid', 'Hozon Commander FPV', 'HydeFPV',
      'Ironmask', 'JakeFPV', 'Jason_Black', 'Johnny Scars', 'jUnELoKo', 'King.Kieck',
      'MaguN', 'Mape', 'Mars', 'McShakyFPV', 'Metal craft Fpv', 'MotoNfpv', 'Mr. Rabble',
      'Mr_Controllers', 'MrMan', 'Omusubi FPV', 'Professor Biohazard', 'ReedyFPV', 'RyFly',
      'Safezone FPV', 'ScreaminFPV', 'Shodown', 'Shoot FPV', 'Sillybutter', 'Space Mage',
      'Space☆grimlin', 'STOVL', 'tb_tinker', 'tcmore', 'Tek_', 'Jononomicon', 'Trippy',
      'VesselRx', 'VicFPV', 'WonkyFPV', 'SmirkStation', 'Mopenguinzfpv', 'Mrs. Metal Craft', 'Windchill'
    ];
    const pilotsExact = WS_DATA.PILOTS.length === 77 && EXPECTED.every((n, i) => WS_DATA.PILOTS[i] === n);
    const leadersInRoster = WS_DATA.LEADERS.length === 11 && !WS_DATA.LEADERS.some(L => L.id === 'windchill') && WS_DATA.LEADERS.every(L => !!L.bust && !!L.full && !!WS_DATA.COSMETICS[L.cosmetic]);
    const legacyRe = /Lipo Larry|Freestyle Frankie|VTX Vince|Goggle Gary|PIDs Pete|Band-Aid Billy|Props-Off Paula|Whoop Wendy|Throttle Tina|Barrel Roll Brenda|Park Rival|\bSal\b/i;
    const dataClean = !legacyRe.test(JSON.stringify({ P: WS_DATA.PILOTS, L: WS_DATA.LEADERS, C: WS_DATA.COSMETICS, K: WS_DATA.CLERK_LINES }));

    // Load all 77 bust + 77 full WebPs (154 total)
    const loadImg = url => new Promise(res => {
      const im = new Image();
      im.onload = () => res(im.naturalWidth);
      im.onerror = () => res(0);
      im.src = url;
    });
    let bustOk = 0, fullOk = 0;
    for (const pl of WS_PILOTS.LIST) {
      if ((await loadImg(pl.bust)) >= 200) bustOk++;
      if ((await loadImg(pl.full)) >= 150) fullOk++;
    }

    // Verify live UI: Wild Fight full-body + Win Screen bust + Shop (Mr. Rabble) + Gym + Leaders
    __ws.startWildFight(__ws.spawns[0]);
    for (let i = 0; i < 60 && !__ws.fight; i++) await new Promise(r => setTimeout(r, 50));
    await new Promise(r => setTimeout(r, 150));
    const fightRival = document.querySelector('.f2-rival-full');
    const fightRivalOk = !!(fightRival && fightRival.complete && fightRival.naturalWidth > 0);
    const fightPilotName = __ws.fight?.pilot || '';
    __ws.fight.enemy.hp = 1; __ws.fight.busy = false;
    __ws.chooseMove(0);
    __ws.doAttack({ tier: 'full', mult: 1, label: 'FULL HIT!', overlap: 1 });
    for (let i = 0; i < 40 && !document.getElementById('no-btn'); i++) await new Promise(r => setTimeout(r, 80));
    const winBustOk = !!document.querySelector('.rival-quote-pill .win-pilot-bust');
    const winTextClean = !legacyRe.test(document.querySelector('#layer > :last-child')?.textContent || '');
    if (document.getElementById('no-btn')) document.getElementById('no-btn').click();
    await new Promise(r => setTimeout(r, 100));
    if (document.getElementById('af-done')) document.getElementById('af-done').click();
    while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click();

    const shopSpot = __ws.spots.find(s => s.kind === 'shop') || { id: 's-test', kind: 'shop', label: 'Test Shop' };
    __ws.openShop(shopSpot);
    await new Promise(r => setTimeout(r, 120));
    const shopText = document.querySelector('#layer > :last-child')?.textContent || '';
    const shopHasRabble = shopText.includes('CLOTHING CLERK') && !shopText.includes('Mr. Rabble') && !legacyRe.test(shopText);
    while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click();

    const gymSpot = __ws.spots.find(s => s.kind === 'gym') || { id: 'g-test', kind: 'gym', label: 'Test Gym', tier: 1 };
    __ws.openGym(gymSpot);
    await new Promise(r => setTimeout(r, 150));
    const gymText = document.querySelector('#layer > :last-child')?.textContent || '';
    const gymOk = !!document.getElementById('gym-scene-cvs') && !legacyRe.test(gymText);
    while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click();

    WS_DATA.LEADERS.forEach(l => __ws.markLeaderMet(l.id));   // b46: unmet leaders are silhouettes; meet them all for the name check
    __ws.openPilot();
    await new Promise(r => setTimeout(r, 80));
    document.getElementById('pl-leaders').click();
    await new Promise(r => setTimeout(r, 120));
    const leadersText = document.querySelector('#layer > :last-child')?.textContent || '';
    const leadersOk = leadersText.includes('Joshua Bardwell') && leadersText.includes('Botgrinder') && leadersText.includes('OG') && !legacyRe.test(leadersText);
    while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click();

    // Legacy save migration
    const mig = __ws.normalizeSave({
      badges: { heads_og: 1, bardwell: 2, botgrinder: 1 },
      cosmetics: ['90% Frog Hoodie', 'Professor Specs'],
      gear: { worn: { top: '90% Frog Hoodie', eyewear: 'Professor Specs', hat: 'Vlogger Beanie', pack: 'Guerrilla Backpack' } },
      recentPilots: ['Lipo Larry', 'Park Rival', 'Kiz'],
      journal: { pilotsMet: { 'Lipo Larry': 2, 'Barrel Roll Brenda': 1 }, rarest: { species: 'Neon Ripper 75', pilot: 'VTX Vince' } },
      drones: [{ id: 'd-old', mon: 1, hp: 100, origin: 'Lipo Larry', base: { hp: 100, dmg: 20, def: 10 }, ivs: [5, 5, 5] }]
    });
    const migOk = !!mig.badges.heads && !!mig.badges.bardwell && !!mig.badges.botgrinder &&
      !mig.badges.heads_og &&
      mig.cosmetics.includes('90% Frog Hoodie') && mig.cosmetics.includes('Professor Specs') &&
      mig.gear.worn.top === '90% Frog Hoodie' && mig.gear.worn.eyewear === 'Professor Specs' &&
      mig.gear.worn.hat === 'Vlogger Beanie' && mig.gear.worn.pack === 'Guerrilla Backpack' &&
      mig.recentPilots.every(n => EXPECTED.includes(n)) &&
      Object.keys(mig.journal.pilotsMet).every(n => EXPECTED.includes(n)) &&
      EXPECTED.includes(mig.journal.rarest.pilot) &&
      EXPECTED.includes(mig.drones[0].origin);

    return {
      pilotsExact, leadersInRoster, dataClean, bustOk, fullOk,
      fightRivalOk, fightPilotInRoster: EXPECTED.includes(fightPilotName),
      winBustOk, winTextClean, shopHasRabble, gymOk, leadersOk, migOk
    };
  });
  check('6. 77-pilot exact roster, 154/154 WebPs, full-body battle + win bust + shop/gym/leaders UI + save migration',
    pilotRosterCheck.pilotsExact && pilotRosterCheck.leadersInRoster && pilotRosterCheck.dataClean &&
    pilotRosterCheck.bustOk === 77 && pilotRosterCheck.fullOk === 77 &&
    pilotRosterCheck.fightRivalOk && pilotRosterCheck.fightPilotInRoster &&
    pilotRosterCheck.winBustOk && pilotRosterCheck.winTextClean &&
    pilotRosterCheck.shopHasRabble && pilotRosterCheck.gymOk && pilotRosterCheck.leadersOk && pilotRosterCheck.migOk,
    JSON.stringify(pilotRosterCheck));

  await p.close(); await ctx.close();
  check('no page errors', errs.length === 0, errs.slice(0, 5).join(' | '));
  const failed = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  await b.close(); srv.close();
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
