// NWC-EVENT (KEEP: live-copy guard, its nwc|webleed regex makes sure no event wording leaks into live release notes)
// Smoke test 53 (t477u): team/lock gating, gym spin cooldown button, Beacon waves, Beacon drop nerf,
// (Shinies and Mythics tradable; only last drone blocked), incoming trade
// request, confirm, completion, mock peer accept, idempotent complete,
// serverless default, 7-day expiry, and gifts.
// Uses ?mockfriends=1. Screenshots: dex/t404_*.png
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
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + String(info).slice(0, 800) : ''}`); };
// pinned batch-teardown button, friend headshots + read-only Character screen, bag tile names, Lock toggle.
// Uses ?mockfriends=1. Screenshots: dex/t477_*.png

function seedBag() {
  const s = window.__ws.save;
  const mk = (id, mon, name, extra) => Object.assign({ id, mon, name, species: name, sex: 'm', shiny: false, evolved: false, rarity: 'uncommon', ivs: [8, 9, 7], base: { hp: 100, dmg: 20, def: 14 }, hp: 100, origin: 'Test', caughtAt: Date.now() - 1000, caughtPlace: 'Hangar' }, extra || {});
  const extra = [
    mk('d-team', 5, 'Fuzzy Bee'),
    mk('d-lock', 6, 'Loop Gremlin'),
    mk('d-free', 7, 'A Really Long Whoop Name For Testing'),
    mk('d-free2', 8, 'Spare Two'),
  ];
  for (let i = 0; i < 24; i++) extra.push(mk('d-fill-' + i, 9 + (i % 20), 'Filler ' + i));
  extra.forEach(d => { if (!(s.drones || []).some(x => x && x.id === d.id)) s.drones.push(d); });
  if (s.droneBag) s.droneBag.cap = Math.max(s.droneBag.cap || 0, 100);
  s.battleTeam = [s.activeDroneId, 'd-team'].filter(Boolean);
  return (s.drones || []).length;
}

(async () => {
  if (!fs.existsSync(DEX)) fs.mkdirSync(DEX, { recursive: true });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const Q = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22&mockfriends=1`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915 });
  await p.goto(Q, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots && __ws.spots.length > 0, { timeout: 40000 });
  await p.waitForFunction(() => __ws.friendsApi && __ws.friendsSnap && __ws.friendsSnap.status === 'ready', { timeout: 15000 });
  await p.evaluate(seedBag);
  const clean = () => p.evaluate(() => { document.querySelectorAll('.friends-banner, .ach-banner, .toast, #toasts > *').forEach(x => x.remove()); });
  await clean();
  await w(200);

  // ---------- 1 + 8: gating rules (team, lock) for teardown + trade
  const gate = await p.evaluate(() => {
    const S = __ws.save, find = id => S.drones.find(d => d.id === id);
    __ws.setDroneLocked(find('d-lock'), true);
    return {
      teamTear: __ws.tearDownBlockReason(find('d-team')), teamCan: __ws.canTearDownDrone(find('d-team')),
      teamTrade: __ws.tradeBlockReason(find('d-team')), lockTear: __ws.tearDownBlockReason(find('d-lock')),
      lockTrade: __ws.tradeBlockReason(find('d-lock')), freeTear: __ws.canTearDownDrone(find('d-free')),
      freeTrade: __ws.canTradeDrone(find('d-free')), lockedFlag: find('d-lock').locked === true
    };
  });
  check('1. Battle Team drone blocked from teardown + trade/gift with "Remove from your Battle Team first"',
    !gate.teamCan && /Battle Team/.test(gate.teamTear) && gate.teamTrade && gate.teamTrade.code === 'team' && /Remove from your Battle Team first/.test(gate.teamTrade.message), JSON.stringify(gate));
  check('8a. Locked drone blocked from teardown + trade/gift; free drone allowed',
    /Locked/.test(gate.lockTear) && gate.lockTrade && gate.lockTrade.code === 'locked' && gate.freeTear && gate.freeTrade && gate.lockedFlag, JSON.stringify(gate));

  // Lock persists through normalizeSave and JSON (cloud) round-trip
  const persistLock = await p.evaluate(() => {
    const round = __ws.normalizeSave(JSON.parse(JSON.stringify(__ws.save)));
    const d = round.drones.find(x => x.id === 'd-lock');
    let inLs = false;
    for (const k of Object.keys(localStorage)) {
      try { const o = JSON.parse(localStorage.getItem(k)); const x = o && Array.isArray(o.drones) && o.drones.find(q => q && q.id === 'd-lock'); if (x && x.locked === true) inLs = true; } catch (e) { /* not JSON */ }
    }
    return { afterNormalize: !!(d && d.locked === true), inLocalStorage: inLs };
  });
  check('8b. Lock survives normalizeSave + local save JSON', persistLock.afterNormalize && persistLock.inLocalStorage, JSON.stringify(persistLock));

  // ---------- Detail page: team-blocked teardown + lock toggle
  await p.evaluate(() => { __ws.closeAll(); __ws.openDroneDetail(__ws.save.drones.find(d => d.id === 'd-team')); });
  await p.waitForSelector('#dd-tear', { timeout: 8000 }); await w(500); await clean();
  const ddTeam = await p.evaluate(() => ({ tearDisabled: document.getElementById('dd-tear').disabled, note: (document.getElementById('dd-block-note') || {}).textContent || '', noteShown: !document.getElementById('dd-block-note').classList.contains('hidden') }));
  await p.evaluate(() => { const n = document.getElementById('dd-block-note'); if (n) n.scrollIntoView({ block: 'center' }); });
  await w(250);
  await p.screenshot({ path: path.join(DEX, 't477_team_blocked_teardown.png') });
  check('1b. Detail page: Teardown disabled for team drone with team reason shown', ddTeam.tearDisabled && ddTeam.noteShown && /Battle Team/.test(ddTeam.note), JSON.stringify(ddTeam));

  await p.evaluate(() => { __ws.closeAll(); __ws.openDroneDetail(__ws.save.drones.find(d => d.id === 'd-free2')); });
  await p.waitForSelector('#dd-lock', { timeout: 8000 }); await w(300);
  const lk1 = await p.evaluate(() => ({ txt: document.getElementById('dd-lock').textContent, nameLock: !!document.getElementById('dd-name-lock'), tearDisabled: document.getElementById('dd-tear').disabled }));
  await p.click('#dd-lock'); await w(350); await clean();
  const lk2 = await p.evaluate(() => ({ txt: document.getElementById('dd-lock').textContent, on: document.getElementById('dd-lock').classList.contains('on'), nameLock: !!document.getElementById('dd-name-lock'), tearDisabled: document.getElementById('dd-tear').disabled, locked: __ws.save.drones.find(d => d.id === 'd-free2').locked === true }));
  await p.evaluate(() => { const n = document.getElementById('dd-lock'); if (n) n.scrollIntoView({ block: 'center' }); });
  await w(250);
  await p.screenshot({ path: path.join(DEX, 't477_details_lock_toggle.png') });
  await p.evaluate(() => { const pad = document.getElementById('dd-pad'); if (pad) pad.scrollTop = 0; });
  await w(200);
  await p.screenshot({ path: path.join(DEX, 't477_details_lock_name.png') });
  await p.click('#dd-lock'); await w(300);
  const lk3 = await p.evaluate(() => ({ locked: __ws.save.drones.find(d => d.id === 'd-free2').locked === true, nameLock: !!document.getElementById('dd-name-lock') }));
  check('8c. Lock toggle on details page: locks (icon by name, teardown disabled) and unlocks',
    /Lock/.test(lk1.txt) && !lk1.nameLock && !lk1.tearDisabled && lk2.on && lk2.nameLock && lk2.tearDisabled && lk2.locked && /Locked/.test(lk2.txt) && !lk3.locked && !lk3.nameLock,
    JSON.stringify({ lk1, lk2, lk3 }));

  // ---------- Bag tiles: name above art + lock icon; batch select + pinned button
  await p.evaluate(() => { __ws.closeAll(); __ws.save.settings.droneSort = 'az'; __ws.openDroneBag(); });
  await p.waitForSelector('#db-grid .drone-tile', { timeout: 8000 }); await w(500); await clean();
  const tiles = await p.evaluate(() => {
    const t = id => document.querySelector(`[data-tile="${id}"]`);
    const lockT = t('d-lock'), longT = t('d-free');
    const nameEl = lockT.querySelector('.dt-name'), artEl = lockT.querySelector('.dt-art');
    const longTx = longT.querySelector('.dt-name-tx');
    return {
      nameAbove: nameEl && artEl && nameEl.getBoundingClientRect().bottom <= artEl.getBoundingClientRect().top + 2,
      lockIcon: !!lockT.querySelector('.dt-lock'), noLockOnFree: !longT.querySelector('.dt-lock'),
      nameText: nameEl && nameEl.textContent.trim(),
      ellipsis: longTx && getComputedStyle(longTx).textOverflow === 'ellipsis' && longTx.scrollWidth > longTx.clientWidth,
      allTilesHaveName: [...document.querySelectorAll('#db-grid .drone-tile')].every(x => x.querySelector('.dt-name'))
    };
  });
  await p.evaluate(() => { const el = document.querySelector('[data-tile="d-lock"]'); if (el) el.scrollIntoView({ block: 'center' }); });
  await w(250);
  await p.screenshot({ path: path.join(DEX, 't477_bag_tile_name_lock.png') });
  check('7. Bag tile shows drone name above the art (ellipsis on long names) + lock icon on locked drone',
    tiles.nameAbove && tiles.lockIcon && tiles.noLockOnFree && /Loop Gremlin/.test(tiles.nameText) && tiles.ellipsis && tiles.allTilesHaveName, JSON.stringify(tiles));

  // Start batch select with a long-press on a free tile
  const fabBefore = await p.evaluate(() => { const f = document.getElementById('db-sel-tear'); return { exists: !!f, hidden: f && f.classList.contains('hidden') }; });
  const freeBox = await p.evaluate(() => { const el = document.querySelector('[data-tile="d-free"]'); el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await w(150);
  await p.mouse.move(freeBox.x, freeBox.y); await p.mouse.down(); await w(650); await p.mouse.up(); await w(300);
  await clean();
  const sel = await p.evaluate(() => {
    const team = document.querySelector('[data-tile="d-team"]'), lock = document.querySelector('[data-tile="d-lock"]');
    return {
      selected: [...document.querySelectorAll('.drone-tile.selected')].map(x => x.dataset.tile),
      teamUnsel: team.classList.contains('unselectable'), teamWhy: (team.querySelector('.dt-why') || {}).textContent || '',
      lockUnsel: lock.classList.contains('unselectable'), lockWhy: (lock.querySelector('.dt-why') || {}).textContent || ''
    };
  });
  // Tap the team drone in select mode -> reason toast, not selected
  await p.evaluate(() => { document.querySelector('[data-tile="d-team"]').click(); });
  await w(200);
  const toastTxt = await p.evaluate(() => [...document.querySelectorAll('#toasts *')].map(x => x.textContent).join(' | '));
  await p.evaluate(() => { const ids = ['d-free2', 'd-fill-3', 'd-fill-7']; ids.forEach(id => document.querySelector(`[data-tile="${id}"]`).click()); });
  await w(200);
  const selAll = await p.evaluate(() => { document.getElementById('db-sel-all').click(); return [...document.querySelectorAll('.drone-tile.selected')].map(x => x.dataset.tile); });
  await w(150);
  check('1c. Batch select: team + locked drones unselectable (On Team / Locked labels), Select All skips them, tap shows reason',
    sel.selected.includes('d-free') && sel.teamUnsel && sel.lockUnsel && /Team/.test(sel.teamWhy) && /Locked/.test(sel.lockWhy)
      && !selAll.includes('d-team') && !selAll.includes('d-lock') && selAll.length > 5 && /Battle Team/.test(toastTxt),
    JSON.stringify({ sel, selAllN: selAll.length, toastTxt }));
  await clean();

  // Pinned teardown button: scroll the bag; button stays fixed at bottom-right and doesn't cover the last row
  const pin = await p.evaluate(async () => {
    const fab = document.getElementById('db-sel-tear');
    const pad = fab.closest('.gscreen').querySelector('.screen-pad');
    const r0 = fab.getBoundingClientRect();
    pad.scrollTop = Math.round((pad.scrollHeight - pad.clientHeight) / 2);
    await new Promise(r => setTimeout(r, 200));
    const r1 = fab.getBoundingClientRect();
    const mid = pad.scrollTop;
    pad.scrollTop = pad.scrollHeight;
    await new Promise(r => setTimeout(r, 200));
    const r2 = fab.getBoundingClientRect();
    const tilesEls = [...document.querySelectorAll('#db-grid .drone-tile')];
    const lastBottom = Math.max(...tilesEls.map(t => t.getBoundingClientRect().bottom));
    const backBtn = pad.querySelector('[data-close]').getBoundingClientRect();
    pad.scrollTop = mid;
    await new Promise(r => setTimeout(r, 150));
    return {
      visible: !fab.classList.contains('hidden') && r0.width > 0, txt: fab.textContent.trim(), enabled: !fab.disabled,
      same: Math.abs(r0.top - r1.top) < 1 && Math.abs(r0.top - r2.top) < 1 && Math.abs(r0.left - r2.left) < 1,
      bottomRight: r0.right > innerWidth - 40 && r0.bottom > innerHeight - 60 && r0.bottom <= innerHeight,
      lastRowClear: lastBottom <= r2.top - 2, backClear: backBtn.bottom <= r2.top + 1, scrolled: mid > 0,
      pos: getComputedStyle(fab).position
    };
  });
  await p.screenshot({ path: path.join(DEX, 't477_pinned_teardown_midscroll.png') });
  check('4. Batch Teardown button pinned bottom-right, stays still while scrolling, last row + Back stay clear',
    pin.visible && pin.enabled && /Teardown \(\d+\)/.test(pin.txt) && pin.same && pin.bottomRight && pin.lastRowClear && pin.backClear && pin.scrolled, JSON.stringify(pin));
  // Cancel hides the button
  const cancelHide = await p.evaluate(() => { document.getElementById('db-sel-cancel').click(); return document.getElementById('db-sel-tear').classList.contains('hidden'); });
  check('4b. Cancel leaves batch mode and hides the pinned button', cancelHide);

  // Trade picker: team + locked drones disabled with reason
  await p.evaluate(() => { __ws.closeAll(); const f = __ws.friendsSnap.friends.find(x => /Kathy/.test(x.name)); __ws.openTradePicker({ mode: 'offer', friend: f }); });
  await p.waitForSelector('#db-grid', { timeout: 8000 }); await w(300);
  const picker = await p.evaluate(() => {
    const card = id => document.querySelector(`#db-grid [data-tile="${id}"]`);
    const t = card('d-team'), l = card('d-lock'), f = card('d-free');
    return { teamDis: t.disabled, teamNote: (t.getAttribute('title') || '') || '', lockDis: l.disabled, lockNote: (l.getAttribute('title') || '') || '', freeOk: !f.disabled };
  });
  check('1d/8d. Trade/gift picker: team drone and locked drone disabled with reasons; free drone selectable',
    picker.teamDis && /Remove from your Battle Team first/.test(picker.teamNote) && picker.lockDis && /Locked/.test(picker.lockNote) && picker.freeOk, JSON.stringify(picker));

  // ---------- 2: Gym Prop-Stop spin cooldown button
  const gymRes = await p.evaluate(async () => {
    __ws.closeAll();
    const g = __ws.spots.find(s => s.kind === 'gym');
    if (!g) return { noGym: true };
    __ws.save.spinCooldowns[g.id + ':spin'] = 0;
    __ws.openGym(g);
    await new Promise(r => setTimeout(r, 400));
    const btn = document.getElementById('gym-spin-btn');
    const before = { txt: btn.textContent.trim(), dis: btn.disabled, cool: btn.classList.contains('cooling') };
    btn.click();
    await new Promise(r => setTimeout(r, 1200));
    const b2 = document.getElementById('gym-spin-btn');
    const img = b2.querySelector('img.gym-spin-btn-logo');
    const after = { dis: b2.disabled, cool: b2.classList.contains('cooling'), logo: !!img && /propstop-spin/.test(img.getAttribute('src')), bg: getComputedStyle(b2).backgroundColor, txt: b2.textContent.trim() };
    // Expire cooldown -> timer flips the button back to Spin
    __ws.save.spinCooldowns[g.id + ':spin'] = Date.now() - 1;
    await new Promise(r => setTimeout(r, 1300));
    const b3 = document.getElementById('gym-spin-btn');
    const back = { dis: b3.disabled, txt: b3.textContent.trim() };
    __ws.save.spinCooldowns[g.id + ':spin'] = Date.now() + 5 * 60000;
    __ws.closeAll(); __ws.openGym(g);
    await new Promise(r => setTimeout(r, 400));
    const b4 = document.getElementById('gym-spin-btn');
    const reopen = { cool: b4.classList.contains('cooling'), logo: !!b4.querySelector('img.gym-spin-btn-logo') };
    const card = document.getElementById('gym-propstop'); if (card) card.scrollIntoView({ block: 'center' });
    return { before, after, back, reopen };
  });
  await w(500); await clean();
  await p.screenshot({ path: path.join(DEX, 't477_gym_spin_cooldown.png') });
  const grey = c => { const m = String(c).match(/\d+/g); return m && Math.abs(m[0] - m[1]) < 16 && Math.abs(m[1] - m[2]) < 30; };
  check('2. Gym Prop-Stop Spin button: Spin -> grey with Prop-Stop logo on cooldown -> back to Spin when ready; cooling state on reopen',
    gymRes.before && gymRes.before.txt === 'Spin' && !gymRes.before.dis && gymRes.after.dis && gymRes.after.cool && gymRes.after.logo && grey(gymRes.after.bg)
      && !gymRes.back.dis && gymRes.back.txt === 'Spin' && gymRes.reopen.cool && gymRes.reopen.logo, JSON.stringify(gymRes));

  // ---------- 3: Beacon waves
  const beacon = await p.evaluate(() => {
    __ws.closeAll();
    const W = __ws.BEACON_WAVES_PER_CYCLE(), WMS = __ws.BEACON_WAVE_MS;
    const ctx = __ws.getSpawnContext();
    const envTag = `${ctx.timeOfDay}|${ctx.weather}${ctx.windy ? '|wind' : ''}`;
    const c = { lat: 40.7812, lon: -73.9665 };
    const baseCount = 12; // -> old single batch = clamp(round(12*2), 8, 28) = 24
    const oldBatch = Math.min(28, Math.max(8, Math.round(Math.max(4, baseCount) * 2)));
    const w0 = __ws.beaconWaveNow();
    const start = w0 - (w0 % W);
    const per = [];
    let total30 = 0;
    const idxSeen = new Set();
    for (let k = 0; k < 15; k++) {
      const wv = start + k;
      const list = __ws.computeBeaconSpawns(c, ctx, baseCount, envTag, 22, [], [], 28, 24, wv);
      per.push(list.length);
      total30 += list.length;
      if (k < W) list.forEach(e => idxSeen.add(e.key.split(':').pop()));
      if (list.some(e => !(e.expiresAt === wv * WMS + 10 * 60000))) return { badExpiry: true };
    }
    const det1 = JSON.stringify(__ws.computeBeaconSpawns(c, ctx, baseCount, envTag, 22, [], [], 28, 24, start).map(e => e.key + e.mon));
    const det2 = JSON.stringify(__ws.computeBeaconSpawns(c, ctx, baseCount, envTag, 22, [], [], 28, 24, start).map(e => e.key + e.mon));
    return { W, waveMin: WMS / 60000, oldBatch, per, maxPerWave: Math.max(...per), total30, oldTotal30: oldBatch * 3, firstCycleUnique: idxSeen.size, deterministic: det1 === det2 };
  });
  check('3. Beacon drones arrive in small waves every 2 min; 30-min total equals the old 3 big batches; deterministic',
    beacon.W === 5 && beacon.waveMin === 2 && beacon.maxPerWave <= Math.ceil(beacon.oldBatch / 5) + 0 && beacon.total30 >= beacon.oldTotal30 - 3 && beacon.total30 <= beacon.oldTotal30
      && beacon.firstCycleUnique >= beacon.oldBatch - 1 && beacon.deterministic, JSON.stringify(beacon));

  // Live: activate a Beacon -> only one small wave now; a later wave adds more without dropping the first
  const live = await p.evaluate(async () => {
    __ws.save.items.beacon = 1; __ws.save.beaconUntil = 0;
    const realNow = Date.now;
    __ws.activateBeacon();
    __ws.renderSpawns();
    const first = __ws.spawns.filter(s => s.isBeacon);
    const firstKeys = first.map(s => s.key);
    const base = __ws.spawns.length - first.length;
    let later = [];
    try {
      const off = 4 * 60 * 1000 + 5000;
      Date.now = () => realNow() + off;
      __ws.renderSpawns();
      later = __ws.spawns.filter(s => s.isBeacon);
    } finally { Date.now = realNow; }
    return { base, first: first.length, later: later.length, keptFirst: firstKeys.every(k => later.some(s => s.key === k)), waves: new Set(later.map(s => s.beaconWave)).size };
  });
  check('3b. Live Beacon: first wave is small, later waves add more and earlier drones stay',
    live.first > 0 && live.first <= 6 && live.later > live.first && live.keptFirst && live.waves >= 2, JSON.stringify(live));

  // ---------- 6: Beacon drop nerf
  const nerf = await p.evaluate(() => {
    const D = window.WS_DATA;
    const bandoW = D.BANDO.pool.find(x => x.k === 'beacon').w;
    const tot = D.BANDO.pool.reduce((a, x) => a + x.w, 0);
    const lipoW = D.BANDO.pool.find(x => x.k === 'lipo').w;
    let lipo = 0, n = 0;
    for (let i = 0; i < 4000; i++) { const h = __ws.rollPropStopHaul(1); n++; if (h[0] === 'lipo') lipo++; }
    return { park: D.BEACON_DROP_RATE, bandoW, bandoPct: +(100 * bandoW / tot).toFixed(2), lipoW, bandoLipoPct: +(100 * lipoW / tot).toFixed(2), psLipoPct: +(100 * lipo / n).toFixed(1),
      hit: __ws.rollParkBeaconDrop(() => 0.0187), miss: __ws.rollParkBeaconDrop(() => 0.019), robot: D.ROBOT_LADY.items.beacon, bundle: D.BEGINNER_BUNDLE.items.beacon,
      achLipo: D.ACHIEVEMENTS.find(a => a.id === 'spin25').reward.items.lipo, lvlLipo: D.levelRewardFor(10).lipo };
  });
  check('6. Beacon drop rate -25%: Community Field 2.5% -> 1.875%, Bando 4.08% -> 3.06%; guaranteed rewards unchanged',
    nerf.park === 0.01875 && Math.abs(nerf.bandoPct - 2.90) < 0.03 /* 3.06% before Stick Time (w1.5), GoodBang GiftCard (w1.5) and Science Wall (w1.5, Xmas update L) joined the Bando pool: 2.49 of 85.99 = 2.90% */ && nerf.hit === 'beacon' && nerf.miss === null && nerf.robot === 1 && nerf.bundle === 1, JSON.stringify(nerf));
  check('6b. LiPo drop weight halved: Prop-Stop 42 -> 21 (~26.6% per item), Bando 30 -> 15; achievement/level rewards unchanged',
    nerf.lipoW === 15 && nerf.psLipoPct > 23.5 && nerf.psLipoPct < 29.5 && nerf.achLipo === 2 && nerf.lvlLipo === 2, JSON.stringify(nerf));

  // ---------- 5: Friends list headshot + friend Character screen
  await p.evaluate(() => { __ws.closeAll(); __ws.openPilot(); });
  await p.waitForFunction(() => document.getElementById('pl-friends'), { timeout: 8000 });
  await p.evaluate(() => document.getElementById('pl-friends').click());
  await p.waitForFunction(() => document.getElementById('friends-list'), { timeout: 8000 });
  await w(900); await clean();
  const fl = await p.evaluate(() => {
    const row = [...document.querySelectorAll('.friends-row')].find(el => /Carbon Kathy/.test(el.textContent));
    const cv = row && row.querySelector('canvas[data-draw="friendhero"]');
    let painted = 0;
    if (cv) { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) painted++; }
    return {
      row: !!row, headshot: !!cv, painted, noLevel: row && !/Lv\./.test(row.textContent), noBlock: row && !row.querySelector('[data-block]'),
      trade: !!(row && row.querySelector('[data-trade]')), remove: !!(row && row.querySelector('[data-remove]')),
      nameBtn: !!(row && row.querySelector('[data-friend-view]'))
    };
  });
  await p.evaluate(() => { const el = document.getElementById('friends-list'); if (el) el.scrollIntoView({ block: 'center' }); });
  await w(300);
  await p.screenshot({ path: path.join(DEX, 't477_friends_row_headshot.png') });
  check('5. Friends row: headshot of current look (painted), name, Trade + Remove only (no Block, no level)',
    fl.row && fl.headshot && fl.painted > 500 && fl.noLevel && fl.noBlock && fl.trade && fl.remove && fl.nameBtn, JSON.stringify(fl));

  // Fallback to letter when a friend has no look; own look is published via syncProfile
  const fb = await p.evaluate(async () => {
    await __ws.friendsApi.sendRequest('LoopGremlin', 'friend').catch(() => null);
    const snap = __ws.friendsApi.snapshot();
    const fake = { uid: 'x', name: 'Zed' };
    await new Promise(r => setTimeout(r, 200));
    const mine = snap.profile && snap.profile.look;
    return { letterFallback: !__ws.friendLookOf(fake), myLookPublished: !!(mine && mine.avatar && mine.gear && mine.v === 1), myBuddy: !!(mine && mine.buddy && mine.buddy.mon) };
  });
  check('5b. No look -> first-letter fallback; my own look (avatar, gear, buddy) is published to my profile', fb.letterFallback && fb.myLookPublished && fb.myBuddy, JSON.stringify(fb));

  await p.evaluate(() => { const row = [...document.querySelectorAll('.friends-row')].find(el => /Carbon Kathy/.test(el.textContent)); row.querySelector('[data-friend-view]').click(); });
  await p.waitForSelector('#friend-herofull', { timeout: 8000 });
  await w(1200); await clean();
  const fc = await p.evaluate(() => {
    const cv = document.getElementById('friend-herofull');
    let painted = 0; const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) painted++;
    const top = document.querySelector('#layer > :last-child');
    return { title: (top.querySelector('.sub-title') || {}).textContent, sub: (top.querySelector('.sub-subtitle') || {}).textContent, painted, buddy: !!top.querySelector('.friend-buddy'), noEdit: !top.querySelector('#pl-outfit') && !top.querySelector('#pl-friends'), tradeBtn: !!document.getElementById('fc-trade') };
  });
  await p.screenshot({ path: path.join(DEX, 't477_friend_character_view.png') });
  check('5c. Tap friend name -> read-only Character screen with their look, name, buddy and badges',
    /Carbon Kathy/.test(fc.title) && /badges/.test(fc.sub) && fc.painted > 5000 && fc.buddy && fc.noEdit && fc.tradeBtn, JSON.stringify(fc));

  // t481u: friend Character screen shows the live profile level ("Level N"), refreshed on open; not on list rows
  const lvl = await p.evaluate(async () => {
    const top = () => document.querySelector('#layer > :last-child');
    const lv1 = (document.getElementById('fc-level') || {}).textContent || '';
    const shown1 = !!document.getElementById('fc-level') && !document.getElementById('fc-level').classList.contains('hidden');
    // Kathy's friend-list copy says 12; her live profile now says 14 -> reopening must show 14
    __ws.friendsApi.setPeerLevel('uid-kathy', 14);
    __ws.closeTop();
    await new Promise(r => setTimeout(r, 200));
    __ws.openFriendCharacter('uid-kathy');
    await new Promise(r => setTimeout(r, 400));
    const el = document.getElementById('fc-level');
    const lv2 = el.textContent, shown2 = !el.classList.contains('hidden');
    const nearName = top().querySelector('.sub-header').contains(el);
    const rowsNoLevel = ![...document.querySelectorAll('#friends-list .friends-row')].some(r => /Lv\.|Level \d/.test(r.textContent));
    // Unknown level -> hidden
    const orig = __ws.friendsApi.getProfile;
    __ws.friendsApi.getProfile = () => Promise.resolve({ ok: true, exists: true });
    const f = __ws.friendsSnap.friends.find(x => x.uid === 'uid-kathy'); const keep = f.profileLevel; delete f.profileLevel;
    __ws.closeTop(); await new Promise(r => setTimeout(r, 150));
    __ws.openFriendCharacter('uid-kathy'); await new Promise(r => setTimeout(r, 300));
    const hiddenUnknown = document.getElementById('fc-level').classList.contains('hidden');
    const subUnknown = top().querySelector('.sub-subtitle').textContent.trim();
    __ws.friendsApi.getProfile = orig; f.profileLevel = keep;
    __ws.closeTop(); await new Promise(r => setTimeout(r, 150));
    __ws.openFriendCharacter('uid-kathy'); await new Promise(r => setTimeout(r, 1200));
    return { lv1, shown1, lv2, shown2, nearName, rowsNoLevel, hiddenUnknown, subUnknown };
  });
  await clean();
  await p.screenshot({ path: path.join(DEX, 't481_friend_character_level.png') });
  check('5d. Friend Character screen shows "Level N" from the live profile (fresh read on open), hidden when unknown, never on list rows',
    lvl.shown1 && /^Level 12$/.test(lvl.lv1) && lvl.shown2 && /^Level 14$/.test(lvl.lv2) && lvl.nearName && lvl.rowsNoLevel && lvl.hiddenUnknown && /^Friend/.test(lvl.subUnknown), JSON.stringify(lvl));

  // Patch notes draft present, not live
  const pn = await p.evaluate(() => {
    // 1.0.5: PATCH_NOTES is the live 1.0.5 notes; 1.0.4 is kept as PATCH_NOTES_1_0_4; 1.0.3d (just "Hotfix") is kept as PATCH_NOTES_1_0_3D.
    const N = WS_DATA.PATCH_NOTES;
    const D3 = WS_DATA.PATCH_NOTES_1_0_3D;
    const live = JSON.stringify(N);
    return {
      live: N.version,
      old: WS_DATA.PATCH_NOTES_1_0_0 && WS_DATA.PATCH_NOTES_1_0_0.version,
      prev: WS_DATA.PATCH_NOTES_1_0_1 && WS_DATA.PATCH_NOTES_1_0_1.version,
      v103: WS_DATA.PATCH_NOTES_1_0_3 && WS_DATA.PATCH_NOTES_1_0_3.version,
      v103a: WS_DATA.PATCH_NOTES_1_0_3A && WS_DATA.PATCH_NOTES_1_0_3A.version,
      v103b: WS_DATA.PATCH_NOTES_1_0_3B && WS_DATA.PATCH_NOTES_1_0_3B.version,
      v103c: WS_DATA.PATCH_NOTES_1_0_3C && WS_DATA.PATCH_NOTES_1_0_3C.version,
      bagsC: /50 more slots/.test(JSON.stringify(WS_DATA.PATCH_NOTES_1_0_3C || '')) && /already own/.test(JSON.stringify(WS_DATA.PATCH_NOTES_1_0_3C || '')),
      friendsC: /friends list/i.test(JSON.stringify(WS_DATA.PATCH_NOTES_1_0_3C || '')) && /bare outfits/.test(JSON.stringify(WS_DATA.PATCH_NOTES_1_0_3C || '')),
      v103d: D3 && D3.version,
      hotfixOnly: (() => { const secs = (D3 && D3.sections) || []; return secs.length === 1 && secs[0].title === 'Hotfix' && !(secs[0].bullets || []).length; })(),
      has105: /Pilot Board/.test(live) && /mysterious new boss/.test(live) && /Gen 1 drones got a cleanup/.test(live) && /Toxic Hex Hoodie/.test(live),
      noHidden: !/skittles|gen ?2|cosmic|legend|dark matter|red giant|disasteroid/i.test(live),
      v104: WS_DATA.PATCH_NOTES_1_0_4 && WS_DATA.PATCH_NOTES_1_0_4.version,
      has104: /Robot Lady/.test(JSON.stringify(WS_DATA.PATCH_NOTES_1_0_4 || '')) && /Streak Heat/.test(JSON.stringify(WS_DATA.PATCH_NOTES_1_0_4 || '')) && /Bando Ambush/.test(JSON.stringify(WS_DATA.PATCH_NOTES_1_0_4 || '')) && /Stick Time/.test(JSON.stringify(WS_DATA.PATCH_NOTES_1_0_4 || '')),
      lipo: /LiPo/.test(JSON.stringify(WS_DATA.PATCH_NOTES_1_0_1)),
      xmas: /Christmas Update/.test(JSON.stringify(WS_DATA.PATCH_NOTES_1_0_3)) && /Buff Santa/.test(JSON.stringify(WS_DATA.PATCH_NOTES_1_0_3)),
      winter: /festive designs/.test(JSON.stringify(WS_DATA.PATCH_NOTES_1_0_3A)) && /Evolved sort/.test(JSON.stringify(WS_DATA.PATCH_NOTES_1_0_3A)),
      zoomKept: /zoom the overworld/.test(JSON.stringify(WS_DATA.PATCH_NOTES_1_0_3B)) && /silhouettes/.test(JSON.stringify(WS_DATA.PATCH_NOTES_1_0_3B)),
      noHoliday: !/xmas|christmas|new year|golden|spirit|gift|champs|whoop champ|nwc|webleed|raid|multiprops|test/i.test(live),
      noBug: !/bug fix/i.test(live),
      app: __ws.APP_VERSION
    };
  });
  check('t511: live notes are 1.0.5 (fun features only, no holiday/NWC/test words); 1.0.3d (just "Hotfix") kept as PATCH_NOTES_1_0_3D; 1.0.3c kept as PATCH_NOTES_1_0_3C (bags +50, friends list smoother), 1.0.3b kept as PATCH_NOTES_1_0_3B, 1.0.3a as PATCH_NOTES_1_0_3A, 1.0.3 as PATCH_NOTES_1_0_3, 1.0.1 as PATCH_NOTES_1_0_1 (LiPo), 1.0.0 as PATCH_NOTES_1_0_0', pn.live === '1.0.5' && pn.has105 && pn.noHidden && pn.v104 === '1.0.4' && pn.has104 && pn.v103d === '1.0.3d' && pn.v103c === '1.0.3c' && pn.bagsC && pn.friendsC && pn.hotfixOnly && pn.v103b === '1.0.3b' && pn.v103a === '1.0.3a' && pn.v103 === '1.0.3' && pn.prev === '1.0.1' && pn.old === '1.0.0' && pn.lipo && pn.xmas && pn.winter && pn.zoomKept && pn.noHoliday && pn.noBug && (pn.app === '1.0.5' || /^1\.0\.3d-test-/.test(pn.app)), JSON.stringify(pn));

  check('No page errors', errs.length === 0, errs.join(' | '));
  await b.close(); srv.close();
  const f = results.filter(x => !x[1]).length;
  console.log(`\n${results.length - f}/${results.length} passed`);
  process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
