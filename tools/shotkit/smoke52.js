// Smoke test 52 (t456 / pt456u): v1.0.0 forced character reset + 1.0.0 patch notes on first launch.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const DEX = path.resolve(__dirname, '../../dex');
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

const SAVE_KEY = 'whoopscout.save.v1.mock-uid-123';
const CLOUD_KEY = 'whoopscout.mockcloud.players.mock-uid-123';
const BACKUP_KEY = 'ws_backup_pre_v1';
const AUTH_KEY = 'whoopscout.mockauth';

function oldSave() {
  return {
    schemaVersion: 1,
    playerId: 'old-player',
    createdAt: 1,
    updatedAt: 1700000000000,
    ownerUid: 'mock-uid-123',
    level: 22,
    xp: 500,
    bux: 9999,
    items: { props: 9, lipo: 9, glue: 9, iron: 3, vtx: 3, beacon: 2, karen: 1 },
    drones: [
      { id: 'd-starter', mon: 'Tiny Whoop', name: 'Tiny Whoop', level: 20 },
      { id: 'd-old-1', mon: 'Spark', name: 'Spark', level: 15 }
    ],
    activeDroneId: 'd-starter',
    battleTeam: ['d-starter'],
    droneBag: { owned: true, cap: 40 },
    journal: { fights: 40, wins: 30, losses: 10, flees: 0, streak: 2, bestStreak: 8, spins: 20, parkWins: 4, bossWins: 2, km: 12, rarest: null, pilotsMet: {}, catches: 20, wildBeacons: 0, karenCalls: 0, merchBuys: 0, evolves: 0 },
    lastSeenVersion: '0.9.6',
    welcomed: true,
    beginnerBundleClaimed: true,
    starterPicked: true,
    pilotName: 'Heads',
    friends: {
      code: 'WS-HEADS', handle: 'Heads', handleClaimed: true,
      seenRequestIds: ['old-req'], appliedTradeIds: ['tr-old-1'], confirmedTradeIds: ['tr-old-1'],
      outgoingOffers: { 'tr-open': { id: 'tr-open' } }
    },
    tradeRevision: 7
  };
}

(async () => {
  if (!fs.existsSync(DEX)) fs.mkdirSync(DEX, { recursive: true });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const URL = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&autologin=1&any=1&mockfriends=1&welcome=1`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];

  async function openPlanted(ctx, plant) {
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.setViewport({ width: 412, height: 915 });
    await p.evaluateOnNewDocument((payload) => {
      try {
        localStorage.setItem('whoopscout.mockauth', '1');
        if (payload.save) localStorage.setItem('whoopscout.save.v1.mock-uid-123', JSON.stringify(payload.save));
        if (payload.cloud) localStorage.setItem('whoopscout.mockcloud.players.mock-uid-123', JSON.stringify(payload.cloud));
        if (payload.backup) localStorage.setItem('ws_backup_pre_v1', payload.backup);
      } catch (e) { }
    }, plant);
    await p.goto(URL, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.save, { timeout: 30000 });
    await w(800);
    return p;
  }

  async function openBare(ctx) {
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.setViewport({ width: 412, height: 915 });
    await p.goto(URL, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.save, { timeout: 30000 });
    await w(800);
    return p;
  }

  // ---------- (a) old save (no epoch) is wiped once; name+friends kept; backup; notice then 1.0 notes then welcome
  const ctxA = await b.createBrowserContext();
  const p1 = await openPlanted(ctxA, { save: oldSave() });
  await p1.waitForFunction(() => document.getElementById('reset-notice') || (window.__ws && __ws.save && __ws.save.resetEpoch >= 1), { timeout: 30000 });
  await w(400);
  await p1.screenshot({ path: path.join(DEX, 't456_reset_notice.png') });

  const a = await p1.evaluate((backupKey) => {
    const s = __ws.save;
    let backup = null;
    try { backup = JSON.parse(localStorage.getItem(backupKey) || 'null'); } catch (e) { backup = null; }
    const notice = document.getElementById('reset-notice');
    const text = notice ? notice.textContent : '';
    return {
      epoch: s.resetEpoch,
      current: typeof __ws.currentResetEpoch === 'function' ? __ws.currentResetEpoch() : null,
      level: s.level,
      bux: s.bux,
      drones: (s.drones || []).length,
      bagOwned: !!(s.droneBag && s.droneBag.owned),
      welcomed: !!s.welcomed,
      bundle: !!s.beginnerBundleClaimed,
      name: s.pilotName,
      handle: s.friends && s.friends.handle,
      code: s.friends && s.friends.code,
      claimed: !!(s.friends && s.friends.handleClaimed),
      applied: (s.friends && s.friends.appliedTradeIds) || [],
      offers: s.friends && s.friends.outgoingOffers,
      ignoredFriends: (s.friends && s.friends.ignoredFriendUids) || [],
      visibleFriends: (typeof __ws.visibleFriends === 'function' ? __ws.visibleFriends() : []).map(f => f && (f.name || f.handle)),
      snapFriends: ((window.__ws.friendsApi && __ws.friendsApi.snapshot && (__ws.friendsApi.snapshot() || {}).friends) || []).map(f => f && (f.name || f.handle)),
      tradeRevision: s.tradeRevision,
      lastSeen: s.lastSeenVersion,
      notice: !!notice,
      noticeText: text.replace(/\s+/g, ' ').trim(),
      backupLevel: backup && backup.level,
      backupBux: backup && backup.bux,
      backupName: backup && backup.pilotName,
      appVer: __ws.APP_VERSION,
      notesVersion: (window.WS_DATA && WS_DATA.PATCH_NOTES && WS_DATA.PATCH_NOTES.version) || null
    };
  }, BACKUP_KEY);

  check('a1. Old save (no resetEpoch) is wiped to a fresh character on first 1.0 launch',
    a.epoch === 1 && a.current === 1 && a.level === 1 && a.bux === 300 && a.drones === 1 && !a.bagOwned && !a.welcomed && !a.bundle,
    JSON.stringify(a));
  check('a2. Pilot name and handle are kept; old trade state is cleared',
    a.name === 'Heads' && a.handle === 'Heads' && a.claimed && a.applied.length === 0 && a.tradeRevision === 0 && (!a.offers || !Object.keys(a.offers).length),
    JSON.stringify({ name: a.name, handle: a.handle, code: a.code, claimed: a.claimed, applied: a.applied, offers: a.offers, tradeRevision: a.tradeRevision }));
  check('a3. Pre-wipe save is backed up once under ws_backup_pre_v1',
    a.backupLevel === 22 && a.backupBux === 9999 && a.backupName === 'Heads',
    JSON.stringify({ backupLevel: a.backupLevel, backupBux: a.backupBux, backupName: a.backupName }));
  check('a4. One-time reset notice is shown and does not mention pilot name or friends',
    a.notice && /Welcome to Whoop Scout 1\.0/.test(a.noticeText) && /reset for the new version/.test(a.noticeText)
      && !/friend/i.test(a.noticeText) && !/pilot name/i.test(a.noticeText) && !/like a new player/.test(a.noticeText),
    a.noticeText);

  if (await p1.$('#rn-ok')) { await p1.click('#rn-ok'); await w(700); }
  const notes = await p1.evaluate(() => {
    const el = document.getElementById('patch-notes');
    const title = (document.querySelector('#patch-notes .pn-title') || {}).textContent || '';
    const body = el ? el.textContent : '';
    return { shown: !!el, title, hasFresh: /fresh character/i.test(body), ver: title, body };
  });
  // 1.0.1: a 0.9.x player wiped on first 1.0.x launch sees the current notes followed by "Also new in 1.0.0".
  check('a5. Patch notes show right after the reset notice (current + 1.0.0 notes; Friends and Trading included)',
    notes.shown && new RegExp(a.notesVersion.replace(/\./g, '\\.')).test(notes.title) && a.appVer === a.notesVersion
      && (a.notesVersion === '1.0.0' || /Also new in 1\.0\.0/.test(notes.body || ''))
      && notes.hasFresh && /Friends/i.test(notes.body || '') && /Trading/i.test(notes.body || ''),
    JSON.stringify({ shown: notes.shown, title: notes.title, hasFresh: notes.hasFresh, bodyHead: (notes.body || '').slice(0, 180) }));

  if (await p1.$('#pn-close')) { await p1.click('#pn-close'); await w(800); }
  const welcome = await p1.evaluate(() => ({
    shown: !!document.getElementById('welcome-screen'),
    needs: typeof __ws.needsWelcome === 'function' && __ws.needsWelcome()
  }));
  check('a6. New-player welcome flow runs after the notes (Beginner Bundle still available)',
    welcome.shown && welcome.needs, JSON.stringify(welcome));

  const friendsKept = await p1.evaluate(() => {
    try { __ws.closeAll(); __ws.openFriends(); } catch (e) {}
    const pad = document.getElementById('friends-pad');
    const text = pad ? pad.textContent : '';
    const snap = (__ws.friendsApi && __ws.friendsApi.snapshot && __ws.friendsApi.snapshot()) || {};
    const names = (snap.friends || []).map(f => f && (f.name || f.handle));
    return { hasPad: !!pad, hasKathy: /Carbon Kathy/i.test(text), names, handle: __ws.save.friends && __ws.save.friends.handle, claimed: !!(__ws.save.friends && __ws.save.friends.handleClaimed) };
  });
  check('a7. Friends list still shows existing friends after the wipe',
    friendsKept.hasPad && friendsKept.hasKathy && friendsKept.handle === 'Heads' && friendsKept.claimed,
    JSON.stringify(friendsKept));

  // ---------- (d) pending / completed pre-reset trade does not apply
  const trade = await p1.evaluate(() => {
    const before = (__ws.save.drones || []).map(d => d && d.id);
    const resetAt = Number(__ws.save.resetAtMs) || 0;
    let applied = null, threw = false;
    try {
      applied = __ws.applyCompletedTrade({
        ok: true,
        tradeId: 'tr-old-pre-reset',
        received: { id: 'd-sneaky', mon: 'Stecko', name: 'Stecko', level: 8 },
        createdAtMs: Math.max(1, resetAt - 60000),
        gift: true,
        friendName: 'OGdrLove'
      });
    } catch (e) { threw = String(e && e.message || e); }
    const afterIds = (__ws.save.drones || []).map(d => d && d.id);
    let inj = null, pendingHas = false, injThrew = false;
    try {
      inj = __ws.friendsInjectCompletedResult && __ws.friendsInjectCompletedResult({
        tradeId: 'tr-old-snap',
        received: { id: 'd-sneaky-2', mon: 'Spark', name: 'Spark', level: 9 },
        createdAtMs: Math.max(1, resetAt - 120000),
        gift: true,
        friendName: 'Loop'
      });
      const req = __ws.friendsInjectTradeRequest && __ws.friendsInjectTradeRequest({
        fromUid: 'uid-loop', fromName: 'Loop', id: 'req-old-trade', tradeId: 'tr-old-pending',
        gift: true, createdAtMs: Math.max(1, resetAt - 90000)
      });
      const padOpen = false;
      pendingHas = !!(req && ((window.__ws.friendsApi && (__ws.friendsApi.snapshot() || {}).requests) || []).some(r => r && r.id === 'req-old-trade' && r.status === 'pending'))
        && !!(typeof __ws.friendsPending === 'function' ? false : true);
    } catch (e) { injThrew = String(e && e.message || e); }
    // hidden from the friends pending list (isPreResetOffer)
    let visibleOld = false;
    try {
      __ws.openFriends && __ws.openFriends();
    } catch (e) { }
    const pad = document.getElementById('friends-pad');
    visibleOld = !!(pad && /tr-old-pending|req-old-trade/.test(pad.innerHTML || ''));
    const stillNoSneaky = !afterIds.includes('d-sneaky') && !(__ws.save.drones || []).some(d => d && (d.id === 'd-sneaky' || d.id === 'd-sneaky-2'));
    return {
      threw, injThrew, ignored: !!(applied && applied.ignored), already: !!(applied && applied.already),
      before, afterIds, stillNoSneaky, droneCount: (__ws.save.drones || []).length, visibleOld,
      resetAt, applied
    };
  });
  check('d. Pre-reset completed trade is ignored (no crash, bag stays fresh)',
    !trade.threw && !trade.injThrew && trade.ignored && trade.stillNoSneaky && trade.droneCount === 1,
    JSON.stringify(trade));

  // ---------- (b) reload does not wipe again or re-show the notice
  const p2 = await openBare(ctxA);
  const bReload = await p2.evaluate((backupKey) => {
    const s = __ws.save;
    let backup = null;
    try { backup = JSON.parse(localStorage.getItem(backupKey) || 'null'); } catch (e) { }
    return {
      epoch: s.resetEpoch,
      level: s.level,
      name: s.pilotName,
      handle: s.friends && s.friends.handle,
      notice: !!document.getElementById('reset-notice'),
      notes: !!document.getElementById('patch-notes'),
      backupLevel: backup && backup.level,
      lastSeen: s.lastSeenVersion
    };
  }, BACKUP_KEY);
  check('b. Reload does not wipe again, does not re-show the reset notice, and keeps the backup',
    bReload.epoch === 1 && bReload.level === 1 && bReload.name === 'Heads' && bReload.handle === 'Heads' && !bReload.notice && bReload.backupLevel === 22,
    JSON.stringify(bReload));

  await p1.close();
  await p2.close();
  await ctxA.close();

  // ---------- (c) stale-epoch cloud must not restore over a current-epoch local save
  const ctxC = await b.createBrowserContext();
  const currentLocal = oldSave();
  currentLocal.resetEpoch = 1;
  currentLocal.resetAtMs = Date.now();
  currentLocal.resetNoticePending = false;
  currentLocal.resetIgnoreTrades = false;
  currentLocal.lastSeenVersion = '1.0.0';
  currentLocal.level = 1;
  currentLocal.xp = 0;
  currentLocal.bux = 300;
  currentLocal.drones = [{ id: 'd-starter', mon: 'Tiny Whoop', name: 'Tiny Whoop', level: 5 }];
  currentLocal.droneBag = { owned: false, cap: 0 };
  currentLocal.welcomed = true;
  currentLocal.beginnerBundleClaimed = true;
  currentLocal.tradeRevision = 0;
  currentLocal.updatedAt = Date.now() - 1000;
  currentLocal.friends = { code: 'WS-HEADS', handle: 'Heads', handleClaimed: true, seenRequestIds: [], appliedTradeIds: [], confirmedTradeIds: [], outgoingOffers: {} };
  const staleCloudState = oldSave();
  staleCloudState.level = 40;
  staleCloudState.bux = 88888;
  staleCloudState.pilotName = 'CloudGhost';
  staleCloudState.updatedAt = Date.now() + 9e12;
  const p3 = await openPlanted(ctxC, {
    save: currentLocal,
    cloud: { state: staleCloudState, updatedAtMs: Date.now() + 9e12 }
  });
  const c = await p3.evaluate(() => {
    const s = __ws.save;
    return {
      epoch: s.resetEpoch,
      level: s.level,
      bux: s.bux,
      name: s.pilotName,
      drones: (s.drones || []).length,
      notice: !!document.getElementById('reset-notice')
    };
  });
  check('c. Old-epoch cloud save is not restored over a current-epoch local character',
    c.epoch === 1 && c.level === 1 && c.bux === 300 && c.name === 'Heads' && c.drones === 1 && !c.notice,
    JSON.stringify(c));

  await p3.close();
  await ctxC.close();
  await b.close();
  srv.close();

  const failed = results.filter(r => !r[1]);
  if (errs.length) console.log('page errors:', errs.slice(0, 8));
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
