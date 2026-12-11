// Smoke test 36 (b46): Robot Lady NPC (2% spawn slot, 3 looks, dialog, XP + Rare items, disappears), CA-23 fixes:
// unmet gym leader silhouettes + migration, Boss gym Prop-Stop logo, buddy picker from Character screen, ghost-tap guard,
// battle buzz spin-down when a drone falls -> dex/t286_*.png
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const DEX = path.resolve(__dirname, '../../dex');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + String(info).slice(0, 600) : ''}`); };
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const Q = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=10`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915 });
  const boot = async q => {
    await p.goto(Q + (q || ''), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 40000 });
    await w(1200);
  };

  // ---------------- 1. spawn rate + looks (no force)
  await boot();
  const rate = await p.evaluate(() => {
    const mk = i => [{ key: 'k' + i + 'a', lat: 40.78, lon: -73.96 }, { key: 'k' + i + 'b', lat: 40.781, lon: -73.961 }, { key: 'k' + i + 'c', lat: 40.782, lon: -73.962 }];
    let hits = 0, slotTaken = true, stable = true; const looks = {};
    for (let i = 0; i < 20000; i++) {
      const list = mk(i), r = __ws.rollRobotLady(list, 'rate|' + i);
      if (r) {
        hits++; looks[r.look] = (looks[r.look] || 0) + 1;
        if (list.length !== 2) slotTaken = false;
        const r2 = __ws.rollRobotLady(mk(i), 'rate|' + i); if (!r2 || r2.look !== r.look || r2.key !== r.key) stable = false;
      }
    }
    return { rate: hits / 20000, looks, slotTaken, stable, normal: __ws.robotLady };
  });
  check('1. ~0.5% per spawn generation, takes one drone slot, 3 looks, look stable per spawn',
    rate.rate > 0.002 && rate.rate < 0.009 && rate.slotTaken && rate.stable && Object.keys(rate.looks).length === 3, JSON.stringify(rate));

  // ---------------- 2. forced spawn on the map (?robotlady=1)
  for (const look of ['a', 'b', 'c']) {
    await boot('&robotlady=1');
    await p.waitForFunction(() => __ws.robotLady && document.querySelector('.robot-lady-marker img'), { timeout: 15000 });
    // repaint with a specific look for the screenshot set (art check for all 3)
    const info = await p.evaluate(async lk => {
      const rl = __ws.robotLady; rl.look = lk;
      const m = document.querySelector('.robot-lady-marker'); m.querySelector('img').src = `img/npc/robot_lady_${lk}.webp`;
      await new Promise(r => setTimeout(r, 500));
      const im = m.querySelector('img'), r = im.getBoundingClientRect(), hero = document.querySelector('#hero');
      return { key: rl.key, inSpawns: __ws.spawns.some(s => 'robotlady:' + s.key === rl.key), w: Math.round(r.width), h: Math.round(r.height), loaded: im.naturalWidth, look: lk };
    }, look);
    await w(1200);
    if (look === 'a') {
      check('2. ?robotlady=1 forces her onto the map in a spawn slot (drone removed); sprite keeps the 64:85 shape (it shrinks with distance); art loads',
        info.key && !info.inSpawns && info.w > 0 && Math.abs(info.h / info.w - 85 / 64) < 0.06 && info.loaded === 600, JSON.stringify(info));
      await p.screenshot({ path: path.join(DEX, 't286_robot_lady_map.png') });
    } else check(`2${look}. look ${look.toUpperCase()} art loads`, info.loaded === 600, JSON.stringify(info));
  }

  // ---------------- 3. tap -> dialog -> claim
  const before = await p.evaluate(() => { const s = __ws.save; return { lvl: s.level, xp: s.xp, need: __ws.robotLadyXp(), items: Object.assign({}, s.items) }; });
  await w(600);
  // her slot follows the 10-minute spawn clock, so she can start off-screen (camera follows the hero): tap if visible, else call the tap handler
  const onScreen = await p.evaluate(() => { const m = document.querySelector('.robot-lady-marker'); if (!m) return false; const r = m.getBoundingClientRect(); return r.x >= 0 && r.y >= 0 && r.x + r.width <= innerWidth && r.y + r.height <= innerHeight; });
  if (onScreen) { const mEl = await p.$('.robot-lady-marker'); await mEl.click(); } else await p.evaluate(() => __ws.interactRobotLady());
  await p.waitForSelector('.rl-dialog', { timeout: 5000 });
  await w(900);
  const dlg = await p.evaluate(() => { const d = document.querySelector('.rl-dialog'); const im = d.querySelector('.rl-portrait'); return { line: d.querySelector('.rl-line').textContent, src: im.getAttribute('src'), loaded: im.naturalWidth, gift: d.querySelector('.rl-gift').textContent }; });
  await p.screenshot({ path: path.join(DEX, 't286_robot_lady_dialog.png') });
  check('3. Tap opens dialog with her portrait and the exact line', dlg.line === '"It\'s dangerous to go alone!! Taka taka take this!"' && /robot_lady_c_portrait/.test(dlg.src) && dlg.loaded === 512, JSON.stringify(dlg));
  await w(500);
  await p.click('#rl-take');
  await w(1500);
  const after = await p.evaluate(() => {
    const s = __ws.save; let xpTotal = 0;
    return { lvl: s.level, xp: s.xp, items: Object.assign({}, s.items), rl: __ws.robotLady, marker: !!document.querySelector('.robot-lady-marker'), cleared: Object.keys(s.cleared).filter(k => k.startsWith('robotlady:')).length, orbs: document.querySelectorAll('.item-orb, .orb, [class*="orb"]').length };
  });
  // XP check: total XP gained across levels == 3 levels' worth at the starting level
  const gained = await p.evaluate((b0) => { let t = 0; for (let L = b0.lvl; L < __ws.save.level; L++) t += __ws.xpNeed(L); return t - b0.xp + __ws.save.xp; }, before);
  const itemsOk = ['beacon', 'iron', 'vtx'].every(k => (after.items[k] || 0) === (before.items[k] || 0) + 1) && (after.items.props || 0) === (before.items.props || 0) + 2;
  check('4. Claim: flat 5,000 XP, +2 Prop Sets, +1 Beacon/Soldering Iron/VTX Interruptor (all Rare), she disappears',
    gained === 5000 && itemsOk && !after.rl && !after.marker && after.cleared === 1, JSON.stringify({ before: { lvl: before.lvl, xp: before.xp, need: before.need }, after: { lvl: after.lvl, xp: after.xp, rl: after.rl, marker: after.marker, orbs: after.orbs }, gained, itemsOk }));
  await w(2500);
  const gone = await p.evaluate(async () => { __ws.map.panBy([5, 5]); await new Promise(r => setTimeout(r, 1500)); return { rl: __ws.robotLady, marker: !!document.querySelector('.robot-lady-marker') }; });
  check('4b. She stays gone after the map re-renders (debug switch is one-shot)', !gone.rl && !gone.marker, JSON.stringify(gone));

  // ---------------- 5. gym leaders: silhouettes + migration + met on encounter
  await boot();
  const lead = await p.evaluate(async () => {
    __ws.closeAll(); __ws.save.leadersMet = {}; __ws.save.badges = {};
    __ws.openLeaders(); await new Promise(r => setTimeout(r, 500));
    const unmet0 = document.querySelectorAll('.leader-unmet').length;
    const txt0 = document.querySelector('.leader-unmet').innerText;
    const fil = getComputedStyle(document.querySelector('.leader-sil')).filter;
    __ws.closeAll();
    // migration: badge holder + gymLastBeaten duo group count as met
    const mig = __ws.normalizeSave({ badges: { steele: 1 }, gymLastBeaten: { g1: { group: 'heads+og', slot: 1 } } });
    // encounter: opening a gym meets its leader
    // (a silhouette boss like Multiprops is only revealed by fighting him, so pick a gym whose leader is a normal boss)
    let gid = 'g-sil-1'; for (let i = 1; i < 200; i++) { const l = __ws.gymLeaderFor({ id: 'g-sil-' + i }); if (!l.silhouette) { gid = 'g-sil-' + i; break; } }
    const g = { id: gid, kind: 'gym', tier: 2, label: 'Test Gym' };
    __ws.openGym(g); await new Promise(r => setTimeout(r, 400)); __ws.closeAll();
    __ws.markLeaderMet('botgrinder');
    __ws.openLeaders(); await new Promise(r => setTimeout(r, 900));
    return { total: __ws.liveLeaders().length, unmet0, txt0, fil, migMet: Object.keys(mig.leadersMet), gymLeader: g.leader, metNow: __ws.leaderMet(g.leader), unmet1: document.querySelectorAll('.leader-unmet').length, wcMet: __ws.leaderMet('botgrinder') };
  });
  await p.screenshot({ path: path.join(DEX, 't286_gym_leader_silhouettes.png') });
  check('5a. Fresh save: all live leaders shown as black silhouette with "?" (no name/title text)', lead.unmet0 === lead.total && !/[A-Za-z]{3}/.test(lead.txt0) && /brightness\(0\)/.test(lead.fil), JSON.stringify(lead));
  check('5b. Migration: badges + already-fought gym groups count as met', ['steele', 'heads', 'og'].every(x => lead.migMet.includes(x)), JSON.stringify(lead.migMet));
  check('5c. Encountering a leader at a gym reveals them in the list', lead.metNow && lead.wcMet && lead.unmet1 <= lead.total - 1, JSON.stringify({ gym: lead.gymLeader, unmet1: lead.unmet1 }));

  // ---------------- 6. Boss gym Prop-Stop logo
  const gymLogo = await p.evaluate(async () => {
    __ws.closeAll(); __ws.save.spinCooldowns = {};
    __ws.openGym({ id: 'g-sil-1', kind: 'gym', tier: 2, label: 'Test Gym' }); await new Promise(r => setTimeout(r, 900));
    const im = document.querySelector('#gym-spin-disc img.gym-ps-logo'); const card = document.querySelector('#gym-propstop'); if (card) card.scrollIntoView({ block: 'center' });
    return { src: im && im.getAttribute('src'), loaded: im && im.naturalWidth, canvas: !!document.querySelector('#gym-spin-disc canvas') };
  });
  await w(500);
  await p.screenshot({ path: path.join(DEX, 't286_boss_gym_propstop_logo.png') });
  check('6. Boss gym Prop-Stop card shows the Prop-Stop logo art (no old prop icon)', /propstop-spin\.webp/.test(gymLogo.src || '') && gymLogo.loaded > 0 && !gymLogo.canvas, JSON.stringify(gymLogo));

  // ---------------- 7. buddy picker from the Character screen
  const ids = await p.evaluate(async () => {
    __ws.closeAll();
    const d = __ws.makeMonDrone(3, { id: 'd-buddy-2', sex: 'f' }); d.name = 'Buddy Two'; __ws.save.drones.push(d);
    __ws.openPilot(); await new Promise(r => setTimeout(r, 900));
    return { active: __ws.save.activeDroneId };
  });
  await w(500);
  await p.click('#pilot-buddy');
  await w(900);
  const pick = await p.evaluate(() => { const top = document.querySelector('#layer > :last-child'); return { title: (top.querySelector('.sub-title, h1, .hdr-title') || top).innerText.slice(0, 60), tiles: top.querySelectorAll('[data-tile]').length, sub: (top.querySelector('.sub-subtitle') || {}).textContent }; });
  await p.screenshot({ path: path.join(DEX, 't286_buddy_picker.png') });
  await p.click('[data-tile="d-buddy-2"]');
  await w(900);
  const picked = await p.evaluate(() => ({ active: __ws.save.activeDroneId, topIsPilot: !!document.querySelector('#layer > :last-child #pilot-buddy'), buddyTxt: (document.querySelector('#pilot-buddy') || {}).textContent }));
  check('7. Tapping the buddy picture opens the buddy picker; picking a whoop makes it the buddy and returns to Character',
    /Pick Buddy/.test(pick.title) && pick.tiles >= 2 && /buddy/.test(pick.sub || '') && picked.active === 'd-buddy-2' && picked.topIsPilot && /Buddy Two/.test(picked.buddyTxt), JSON.stringify({ ids, pick, picked }));

  // ---------------- 8. ghost-tap guard
  const ghost = await p.evaluate(async () => {
    __ws.closeAll(); __ws.openDroneBag(); await new Promise(r => setTimeout(r, 700));
    const t = document.querySelector('[data-tile]'); const r = t.getBoundingClientRect();
    __ws.openDroneDetail(__ws.save.drones.find(x => x.id === t.dataset.tile)); await new Promise(r2 => setTimeout(r2, 700));
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, depth: document.querySelectorAll('#layer > .layer-item').length };
  });
  await p.mouse.move(ghost.x, ghost.y); await p.mouse.down();
  await p.evaluate(() => __ws.closeTop());         // the screen changes while the finger is down (e.g. 'Back to Drone Bag')
  await p.mouse.up();
  await w(600);
  const depthAfter = await p.evaluate(() => document.querySelectorAll('#layer > .layer-item').length);
  await p.mouse.click(ghost.x, ghost.y);           // a fresh tap afterwards still works
  await w(800);
  const depthFresh = await p.evaluate(() => document.querySelectorAll('#layer > .layer-item').length);
  check('8. Ghost tap: the tap that triggered a screen change is swallowed (no detail reopen); a new tap works',
    depthAfter === ghost.depth - 1 && depthFresh === ghost.depth, JSON.stringify({ start: ghost.depth, depthAfter, depthFresh }));

  // ---------------- 9. battle buzz spins down when a drone falls
  const buzz = await p.evaluate(async () => {
    __ws.closeAll();
    __ws.save.settings.sfx = true; if (window.WhoopSfx && WhoopSfx.setEnabled) WhoopSfx.setEnabled(true);
    const sp = Object.assign({}, __ws.spawns[0], { key: 'buzz-test-sp' });
    __ws.startWildFight(sp);
    for (let i = 0; i < 60 && !(__ws.fight && __ws.fight.enemy && document.querySelector('#f2-enemy')); i++) await new Promise(r => setTimeout(r, 200));
    await new Promise(r => setTimeout(r, 2500));
    __ws.fight.enemy.hp = 1; __ws.fight.busy = false; if (__ws.fight.mode !== 'target') { try { __ws.fight.mode = 'target'; } catch (e) { } }
    __ws.doAttack(1);
    for (let i = 0; i < 40 && !document.querySelector('#f2-enemy.down'); i++) await new Promise(r => setTimeout(r, 200));
    await new Promise(r => setTimeout(r, 300));
    const h = WhoopSfx.state().history.map(x => x.name);
    return { down: !!document.querySelector('#f2-enemy.down'), fall: h.includes('buzzFall'), hist: h.slice(-8) };
  });
  check('9. When a drone falls the prop buzz spins down (buzzFall)', buzz.down && buzz.fall, JSON.stringify(buzz));
  check('10. No page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close(); srv.close();
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
