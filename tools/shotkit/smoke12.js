const puppeteer = require('puppeteer-core');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../game-web');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const fp = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!fs.existsSync(fp)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => { results.push([name, !!ok, detail]); console.log(ok ? 'PASS' : 'FAIL', '-', name, detail ? '· ' + detail : ''); };

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.78,-73.97&mockcloud=ok&nooverpass=1&noweather=1&noradio=1&time=day&weather=clear`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const open = async (q, ctx) => {
    const p = await ctx.newPage();
    await p.setViewport({ width: 412, height: 915 });
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE + q);
    await p.waitForFunction(() => window.__ws && __ws.spots && __ws.spots.length > 0 && __ws.map, { timeout: 20000 });
    await w(1500);
    return p;
  };

  // ---------------------------------------------------------------- 1 & 11. Gym 2h cooldown + pill countdown + daily rotating leaders + outfit award
  let ctx = await b.createBrowserContext();
  let p = await open('&fresh=1&autologin=1&any=1&noradio=1&starter=1&lvl=15&slowmo=0.25', ctx);

  // Check daily rotation across dates
  const rot = await p.evaluate(() => {
    const g = __ws.spots.find(s => s.kind === 'gym');
    const seen = new Set();
    for (let i = 0; i < 14; i++) {
      const d = new Date(Date.UTC(2026, 10, 26) + i * 2 * 3600 * 1000); // t229u: 2-hour slots
      seen.add(__ws.gymLeaderFor(g, d).id);
    }
    const todayLead = __ws.gymLeaderFor(g, new Date());
    return { id: g.id, uniqueLeadersOver14Days: seen.size, todayLead };
  });
  check('11. Gym leader rotates every 2h by gym id + slot', rot.uniqueLeadersOver14Days >= 3, JSON.stringify(rot));

  // Beat the gym leader and check 2h cooldown, pill timer, disabled #bg-boss, outfit unlocked, and reload persistence
  const gymRes = await p.evaluate(async () => {
    const g = __ws.spots.find(s => s.kind === 'gym');
    const lead = __ws.gymLeaderFor(g, new Date());
    __ws.save.items.props = 3;
    __ws.openGym(g);
    await new Promise(r => setTimeout(r, 150));
    const shownLead = document.querySelector('.sub-pad, #layer').textContent;
    document.getElementById('bg-boss').click();
    await new Promise(r => setTimeout(r, 250));
    __ws.fight.enemy.hp = 1;
    __ws.fight.move = Object.assign({}, __ws.fight.move, { acc: 1, pow: 90 });
    __ws.doAttack();
    await new Promise(r => setTimeout(r, 900));
    // Close win screen
    const noBtn = document.getElementById('no-btn');
    if (noBtn) noBtn.click();
    await new Promise(r => setTimeout(r, 200));
    const afDone = document.getElementById('af-done');
    if (afDone) afDone.click();
    await new Promise(r => setTimeout(r, 200));

    const cdMs = __ws.gymCooldownLeftMs(g);
    const pillText = Array.from(document.querySelectorAll('.spot-marker.kind-gym .gym-cd-pill')).map(el => ({ hidden: el.classList.contains('hidden'), txt: el.textContent }));
    __ws.openGym(g);
    await new Promise(r => setTimeout(r, 120));
    const bossDisabled = !document.getElementById('bg-boss'); // CA-17: boss info replaced while respawning
    const bossBtnTxt = document.body.innerText.includes('New Boss Approaching In:') ? 'Gym Closed (respawn countdown)' : '';
    document.querySelector('[data-close]').click();
    return {
      cdMs,
      pillText,
      bossDisabled,
      bossBtnTxt,
      hasCosmetic: __ws.save.cosmetics.includes(lead.cosmetic),
      hasBadge: !!__ws.save.badges[lead.id],
      leadCos: lead.cosmetic
    };
  });
  check('1 & 11. Beating gym leader sets 2h cooldown, shows overworld pill countdown, locks boss button & awards rotated leader outfit',
    gymRes.cdMs >= 45 * 60000 - 5000 && gymRes.cdMs <= 165 * 60000 &&
    gymRes.pillText.some(x => !x.hidden && /^\dh \d\dm|^\d+m \d\ds/.test(x.txt)) &&
    gymRes.bossDisabled && /Gym Closed/.test(gymRes.bossBtnTxt) &&
    gymRes.hasCosmetic && gymRes.hasBadge,
    JSON.stringify(gymRes));

  // Verify cooldown persists across page reload
  await p.goto(BASE + '&autologin=1&any=1&noradio=1&starter=1&slowmo=0.25');
  await p.waitForFunction(() => window.__ws && __ws.spots && __ws.spots.length > 0 && document.querySelector('.spot-marker.kind-gym'), { timeout: 20000 });
  await w(1000);
  const cdPersist = await p.evaluate(() => {
    const g = __ws.spots.find(s => s.kind === 'gym');
    const pill = document.querySelector('.spot-marker.kind-gym .gym-cd-pill');
    return { cdMs: __ws.gymCooldownLeftMs(g), pillVisible: !!(pill && !pill.classList.contains('hidden') && pill.textContent) };
  });
  check('1b. Gym cooldown & pill countdown persist in save across reload', cdPersist.cdMs > 40 * 60000 && cdPersist.pillVisible, JSON.stringify(cdPersist));

  // ---------------------------------------------------------------- 2 & 3. Drone detail redesign + swipe (bag & dex) + shiny corner logo
  await p.evaluate(() => {
    __ws.save.droneBag = { owned: true, cap: 25 };
    __ws.save.settings.droneSort = 'az';
    const d1 = __ws.makeMonDrone(4, { id: 'd-test-a', rarity: 'rare', sex: 'f', shiny: true, caughtAt: 1700000000000, caughtPlace: 'Pyrodrone' });
    const d2 = __ws.makeMonDrone(9, { id: 'd-test-b', rarity: 'epic', sex: 'm', shiny: false, caughtAt: 1700100000000, caughtPlace: 'RaceDayQuads' });
    __ws.save.drones.push(d1, d2);
    __ws.addSpeciesParts(4, 3);
    __ws.save.dex[4] = 2; __ws.save.dex[9] = 2; __ws.save.dex[1] = 2;
    __ws.openDroneBag();
  });
  await w(250);

  const bagAndDetail = await p.evaluate(async () => {
    const bagShinyCorners = document.querySelectorAll('.drone-tile .shiny-corner-logo').length;
    const bagPartsCount = document.querySelectorAll('.drone-tile .parts-chip').length;
    const sortedNames = __ws.sortDrones(__ws.save.drones, 'az').map(d => d.name);

    // Click first tile in A-Z sorted bag
    document.querySelector('.drone-tile').click();
    await new Promise(r => setTimeout(r, 150));

    const heroRect = document.getElementById('dd-hero-box').getBoundingClientRect();
    const rarLbl = document.getElementById('dd-rarity-lbl');
    const rarRect = rarLbl ? rarLbl.getBoundingClientRect() : null;
    const rarFontSize = rarLbl ? getComputedStyle(rarLbl).fontSize : 'none';
    const rarColor = rarLbl ? getComputedStyle(rarLbl).color : 'none';
    const partsEl = document.getElementById('dd-parts-chip');
    const partsRect = partsEl ? partsEl.getBoundingClientRect() : null;
    const detTxt = document.querySelector('.dd-details').textContent;
    const firstTitle = document.querySelector('#layer > :last-child .sub-title').textContent;
    const firstHasShinyCorner = !!document.querySelector('#dd-hero-box .shiny-corner-logo');

    // Simulate horizontal swipe LEFT on #dd-pad -> next drone in A-Z sort WITHOUT remounting/flashing layer
    const detailLayerBefore = document.querySelector('#layer > :last-child');
    const pad = document.getElementById('dd-pad');
    pad.dispatchEvent(new PointerEvent('pointerdown', { clientX: 320, clientY: 300, bubbles: true }));
    pad.dispatchEvent(new PointerEvent('pointerup', { clientX: 120, clientY: 305, bubbles: true }));
    const immediateOpacity = getComputedStyle(detailLayerBefore.querySelector('.gscreen')).opacity;
    const detailLayerAfter = document.querySelector('#layer > :last-child');
    const sameDetailLayer = detailLayerBefore === detailLayerAfter;
    await new Promise(r => setTimeout(r, 120));
    const secondTitle = document.querySelector('#layer > :last-child .sub-title').textContent;
    const secondHasShinyCorner = !!document.querySelector('#dd-hero-box .shiny-corner-logo');

    // Swipe RIGHT -> back to first drone
    const pad2 = document.getElementById('dd-pad');
    pad2.dispatchEvent(new PointerEvent('pointerdown', { clientX: 100, clientY: 300, bubbles: true }));
    pad2.dispatchEvent(new PointerEvent('pointerup', { clientX: 310, clientY: 302, bubbles: true }));
    await new Promise(r => setTimeout(r, 120));
    const backTitle = document.querySelector('#layer > :last-child .sub-title').textContent;

    // Jump to Dex detail from bag detail (follows bag A-Z order!)
    const jump = document.getElementById('dd-dex-jump');
    if (jump) jump.click();
    await new Promise(r => setTimeout(r, 120));
    const dex1 = document.querySelector('#layer > :last-child .sub-title').textContent;
    const dexLayerBefore = document.querySelector('#layer > :last-child');
    const dpad = document.getElementById('dex-pad');
    dpad.dispatchEvent(new PointerEvent('pointerdown', { clientX: 320, clientY: 300, bubbles: true }));
    dpad.dispatchEvent(new PointerEvent('pointerup', { clientX: 110, clientY: 302, bubbles: true }));
    const dexImmediateOpacity = getComputedStyle(dexLayerBefore.querySelector('.gscreen')).opacity;
    const sameDexLayer = dexLayerBefore === document.querySelector('#layer > :last-child');
    await new Promise(r => setTimeout(r, 120));
    const dex2 = document.querySelector('#layer > :last-child .sub-title').textContent;

    return {
      bagShinyCorners, bagPartsCount, sortedNames,
      heroRatio: heroRect.height / window.innerHeight,
      rarTopLeft: !!(rarRect && rarRect.left < heroRect.left + 80 && rarRect.top < heroRect.top + 80),
      partsTopLeft: !!(partsRect && partsRect.left < heroRect.left + 80 && partsRect.top < heroRect.top + 110),
      rarFontSize, rarColor,
      hasGenderLabel: /Gender:/i.test(detTxt),
      hasShinyLabel: /Shiny:/i.test(detTxt),
      hasSexWord: /(Male|Female)/.test(detTxt),
      hasBoughtAt: /Bought at:/.test(detTxt),
      firstTitle, secondTitle, backTitle, firstHasShinyCorner, secondHasShinyCorner,
      dex1, dex2, sameDetailLayer, immediateOpacity, sameDexLayer, dexImmediateOpacity
    };
  });
  check('3. Detail page redesign: top-half art, large colored rarity top-left, Parts top-left on detail only, shiny corner logo on bag & detail, clean DETAILS (sex word + Bought at + date)',
    bagAndDetail.bagShinyCorners === 1 && bagAndDetail.bagPartsCount === 0 &&
    bagAndDetail.heroRatio >= 0.43 && bagAndDetail.rarTopLeft && bagAndDetail.partsTopLeft &&
    parseFloat(bagAndDetail.rarFontSize) >= 17 && !bagAndDetail.hasGenderLabel && !bagAndDetail.hasShinyLabel &&
    bagAndDetail.hasSexWord && bagAndDetail.hasBoughtAt,
    JSON.stringify(bagAndDetail));
  check('2. Swipe left/right navigates bag detail AND dex detail in opened list order',
    bagAndDetail.firstTitle === bagAndDetail.sortedNames[0] && bagAndDetail.secondHasShinyCorner &&
    bagAndDetail.secondTitle === bagAndDetail.sortedNames[1] &&
    bagAndDetail.backTitle === bagAndDetail.sortedNames[0] &&
    bagAndDetail.dex1 !== bagAndDetail.dex2 && bagAndDetail.sameDetailLayer && bagAndDetail.immediateOpacity === '1' && bagAndDetail.sameDexLayer && bagAndDetail.dexImmediateOpacity === '1',
    `${bagAndDetail.firstTitle} -> ${bagAndDetail.secondTitle} -> ${bagAndDetail.backTitle} | Dex: ${bagAndDetail.dex1} -> ${bagAndDetail.dex2}`);

  // Also check Dex swipe directly from WhoopDex (#001 -> #002 -> #001)
  const dexOrderSwipe = await p.evaluate(async () => {
    while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click();
    __ws.openJournal();
    await new Promise(r => setTimeout(r, 120));
    const journalText = document.body.innerText;
    document.querySelector('[data-dex="1"]').click();
    await new Promise(r => setTimeout(r, 120));
    const t1 = document.querySelector('#layer > :last-child .sub-title').textContent;
    const dpad = document.getElementById('dex-pad');
    dpad.dispatchEvent(new PointerEvent('pointerdown', { clientX: 320, clientY: 300, bubbles: true }));
    dpad.dispatchEvent(new PointerEvent('pointerup', { clientX: 110, clientY: 300, bubbles: true }));
    await new Promise(r => setTimeout(r, 120));
    const t2 = document.querySelector('#layer > :last-child .sub-title').textContent;
    while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click();
    return { t1, t2, hasPilotsMet: /Pilots Met/i.test(journalText) };
  });
  check('2b & 9. WhoopDex detail swipes in Dex order (#001 -> #002) and Encounter Journal removes Pilots Met',
    /#001|Spark/.test(dexOrderSwipe.t1) && /#002|Lipozilla/.test(dexOrderSwipe.t2) && !dexOrderSwipe.hasPilotsMet,
    JSON.stringify(dexOrderSwipe));

  // ---------------------------------------------------------------- 4. In-game confirm modal (teardown + settings)
  const modalRes = await p.evaluate(async () => {
    const d = __ws.save.drones.find(x => x.id === 'd-test-a');
    __ws.openDroneDetail(d);
    await new Promise(r => setTimeout(r, 120));
    document.getElementById('dd-tear').click();
    await new Promise(r => setTimeout(r, 60));
    const title = document.querySelector('#ws-confirm-modal .ws-modal-title')?.textContent || '';
    const cancelTxt = document.getElementById('ws-modal-cancel')?.textContent || '';
    const confirmTxt = document.getElementById('ws-modal-confirm')?.textContent || '';
    document.getElementById('ws-modal-cancel').click();
    await new Promise(r => setTimeout(r, 80));
    const stillThere = __ws.save.drones.some(x => x.id === 'd-test-a');
    document.getElementById('dd-tear').click();
    await new Promise(r => setTimeout(r, 60));
    document.getElementById('ws-modal-confirm').click();
    await new Promise(r => setTimeout(r, 120));
    const removed = !__ws.save.drones.some(x => x.id === 'd-test-a');
    while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click();
    return { title, cancelTxt, confirmTxt, stillThere, removed };
  });
  check('4. In-game Teardown modal ("Teardown for ... Parts?") with Cancel & Teardown replaces native confirm()',
    /Teardown for .* Parts\?/.test(modalRes.title) && modalRes.cancelTxt === 'Cancel' && modalRes.confirmTxt === 'Teardown' &&
    modalRes.stillThere && modalRes.removed,
    JSON.stringify(modalRes));

  // ---------------------------------------------------------------- 5. New DroneDex species reveal on purchase
  const dexRevealRes = await p.evaluate(async () => {
    __ws.save.bux = 9999;
    __ws.save.dex[18] = 1; // spotted only, NOT yet owned
    const sp = Object.assign({}, __ws.spawns[0], { mon: 18, species: 'Ghost 65', key: 'w:test-18' });
    __ws.startWildFight(sp);
    for (let i = 0; i < 40 && !__ws.fight; i++) await new Promise(r => setTimeout(r, 60));
    __ws.fight.enemy.hp = 1;
    __ws.fight.move = Object.assign({}, __ws.fight.move, { acc: 1, pow: 90 });
    __ws.doAttack();
    await new Promise(r => setTimeout(r, 900));
    document.getElementById('buy-btn').click();
    await new Promise(r => setTimeout(r, 80));
    const initialSil = document.getElementById('dr-mon')?.classList.contains('silhouette');
    await new Promise(r => setTimeout(r, 450));
    const revealed = document.getElementById('dr-mon')?.classList.contains('revealed');
    const bannerTxt = document.getElementById('dr-banner')?.textContent || '';
    document.getElementById('dex-reveal').click();
    await new Promise(r => setTimeout(r, 120));
    const afterFightOpen = !!document.getElementById('af-done');
    if (document.getElementById('af-done')) document.getElementById('af-done').click();
    return { initialSil, revealed, bannerTxt, afterFightOpen };
  });
  check('5. Buying unowned species opens DroneDex silhouette -> reveal ("added to DroneDex") before After Fight',
    dexRevealRes.initialSil && dexRevealRes.revealed && /added to DroneDex/.test(dexRevealRes.bannerTxt) && dexRevealRes.afterFightOpen,
    JSON.stringify(dexRevealRes));

  // ---------------------------------------------------------------- 6. Prop-Stop close early while spinning -> bubbles still float + rewards granted
  const psEarly = await p.evaluate(async () => {
    document.querySelectorAll('#orbs .item-orb').forEach(o => o.remove());
    const s = __ws.spots.find(x => x.kind === 'propstop');
    const beforeItems = Object.assign({}, __ws.save.items);
    const beforeXp = __ws.save.xp;
    __ws.openPropStop(s);
    await new Promise(r => setTimeout(r, 100));
    __ws.propFling(2.4);
    await new Promise(r => setTimeout(r, 80));
    document.querySelector('[data-close]').click();
    await new Promise(r => setTimeout(r, 40));
    const xpBubblesFlying = document.querySelectorAll('#flyer .ps-xp-bubble').length;
    const itemBubblesFlying = document.querySelectorAll('#flyer .ps-bubble').length;
    await new Promise(r => setTimeout(r, 380));
    const afterItems = __ws.save.items;
    const gained = Object.keys(afterItems).reduce((a, k) => a + (afterItems[k] - (beforeItems[k] || 0)), 0);
    return { xpBubblesFlying, itemBubblesFlying, gained, xpGain: __ws.save.xp - beforeXp, orbs: document.querySelectorAll('#orbs .item-orb').length };
  });
  check('6. Prop-Stop closed mid-spin still floats item & XP bubbles and grants all rewards',
    psEarly.xpBubblesFlying >= 1 && psEarly.itemBubblesFlying >= 2 && psEarly.gained >= 2 && psEarly.xpGain >= 20 && psEarly.orbs === psEarly.gained,
    JSON.stringify(psEarly));

  // ---------------------------------------------------------------- 7 & 8. Pilot floating buddy + live outfit sync on Pilot Profile
  const pilotRes = await p.evaluate(async () => {
    __ws.openPilot();
    await new Promise(r => setTimeout(r, 150));
    const buddy1 = document.querySelector('#pilot-buddy .pilot-buddy-lbl')?.textContent || '';
    const cvs = document.getElementById('pilot-herofull');
    const beforeSnap = cvs.toDataURL();

    // Open Wardrobe directly on top of Pilot Profile and switch Hoodie color
    __ws.openWardrobe();
    await new Promise(r => setTimeout(r, 120));
    const diffSwatch = Array.from(document.querySelectorAll('.swatch[data-g="hoodieColor"]')).find(s => !s.classList.contains('on'));
    diffSwatch.click();
    await new Promise(r => setTimeout(r, 100));
    const afterOutfitSnap = document.getElementById('pilot-herofull').toDataURL();
    document.querySelector('#layer > :last-child [data-close]').click(); // back to Pilot

    // Now switch active drone and check #pilot-buddy updates
    const other = __ws.save.drones.find(d => d.id !== __ws.save.activeDroneId);
    __ws.save.activeDroneId = other.id;
    __ws.refreshDroneViews();
    await new Promise(r => setTimeout(r, 80));
    const buddy2 = document.querySelector('#pilot-buddy .pilot-buddy-lbl')?.textContent || '';
    while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click();
    return { buddy1, buddy2, otherName: other.name, outfitUpdatedImmediately: beforeSnap !== afterOutfitSnap };
  });
  check('7 & 8. Pilot Profile floats active buddy drone top-left (updates on switch) & outfit changes update Pilot image immediately',
    pilotRes.buddy1.length > 0 && pilotRes.buddy2 === pilotRes.otherName && pilotRes.buddy1 !== pilotRes.buddy2 && pilotRes.outfitUpdatedImmediately,
    JSON.stringify(pilotRes));

  // ---------------------------------------------------------------- 10. Drone Bag long-press multi-select & batch teardown
  const batchRes = await p.evaluate(async () => {
    // Ensure starter is active, add 2 sacrificial drones
    __ws.save.activeDroneId = 'd-starter';
    __ws.save.drones.push(
      __ws.makeMonDrone(5, { id: 'd-batch-1', ivs: [8, 8, 8] }),
      __ws.makeMonDrone(6, { id: 'd-batch-2', ivs: [9, 9, 9] })
    );
    const p5Before = __ws.partsCount(5), p6Before = __ws.partsCount(6);
    __ws.openDroneBag();
    await new Promise(r => setTimeout(r, 120));

    // Long-press d-batch-1 for 500ms
    const tile1 = document.querySelector('[data-tile="d-batch-1"]');
    tile1.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: 50, clientY: 50, bubbles: true }));
    await new Promise(r => setTimeout(r, 520));
    tile1.dispatchEvent(new PointerEvent('pointerup', { button: 0, clientX: 50, clientY: 50, bubbles: true }));
    await new Promise(r => setTimeout(r, 80));

    const selectBarShown = !document.getElementById('db-select-bar').classList.contains('hidden');
    // Try clicking starter (must stay blocked!) and then click d-batch-2
    document.querySelector('[data-tile="d-starter"]').click();
    document.querySelector('[data-tile="d-batch-2"]').click();
    await new Promise(r => setTimeout(r, 80));
    const selCountTxt = document.getElementById('db-sel-count').textContent;
    const starterSelected = document.querySelector('[data-tile="d-starter"]').classList.contains('selected');

    document.getElementById('db-sel-tear').click();
    await new Promise(r => setTimeout(r, 60));
    const modalTitle = document.querySelector('#ws-confirm-modal .ws-modal-title')?.textContent || '';
    document.getElementById('ws-modal-confirm').click();
    await new Promise(r => setTimeout(r, 120));

    const p5After = __ws.partsCount(5), p6After = __ws.partsCount(6);
    const remainingIds = __ws.save.drones.map(d => d.id);
    while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click();
    return { selectBarShown, selCountTxt, starterSelected, modalTitle, p5Delta: p5After - p5Before, p6Delta: p6After - p6Before, remainingIds };
  });
  check('10. Drone Bag long-press enters multi-select, blocks starter/active, and batch teardown grants 1 Parts box per species',
    batchRes.selectBarShown && batchRes.selCountTxt === '2 selected' && !batchRes.starterSelected &&
    /Teardown 2 drones for Parts\?/.test(batchRes.modalTitle) &&
    batchRes.p5Delta === 1 && batchRes.p6Delta === 1 &&
    !batchRes.remainingIds.includes('d-batch-1') && !batchRes.remainingIds.includes('d-batch-2') &&
    batchRes.remainingIds.includes('d-starter'),
    JSON.stringify(batchRes));

  await p.close(); await ctx.close();
  check('no page errors', errs.length === 0, errs.slice(0, 5).join(' | '));
  const failed = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  await b.close(); srv.close();
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
