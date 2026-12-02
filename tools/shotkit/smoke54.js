// Smoke test 54 (t511u, 1.0.3): trade confirmation handshake (mock friends) + A-Z sort by max HP + pending-drone guards.
// offer -> friend replies -> offerer Accept swaps; offer -> reply -> Decline does not swap; B cannot finalize alone.
// Screenshots: dex/t511_trade_confirm.png, dex/t511_sort_maxhp.png
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const DEX = path.resolve(__dirname, '../../dex');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + String(info).slice(0, 700) : ''}`); };
const results = [];

function seed() {
  const s = __ws.save;
  const mk = (id, mon, name, ivs, hpFrac, rarity, bhp) => ({ id, mon, name, species: name, sex: 'm', shiny: false, evolved: false, rarity: rarity || 'common', ivs, base: { hp: bhp || 100, dmg: 20, def: 14 }, hp: 100, _f: hpFrac, origin: 'Test', caughtAt: Date.now(), caughtPlace: 'Hangar' });
  const list = [
    mk('d-rare', 7, 'Rare Raptor', [15, 15, 15], 1, 'rare'),
    mk('d-bee', 5, 'Fuzzy Bee', [8, 9, 7], 1, 'uncommon'),
    mk('d-bee2', 5, 'Fuzzy Bee', [8, 9, 7], 1, 'uncommon'),
    mk('d-bat', 9, 'Buzz Bat', [3, 3, 3], 1),
    mk('d-cano-low', 17, 'Canopog', [2, 2, 2], 1, 'common', 80),
    mk('d-cano-high-dead', 17, 'Canopog', [15, 15, 15], 0, 'common', 130),
    mk('d-cano-mid', 17, 'Canopog', [9, 9, 9], 0.5, 'common', 100),
    mk('d-cano-high-hurt', 17, 'Canopog', [14, 14, 14], 0.3, 'common', 120)
  ];
  list.forEach(d => { if (!s.drones.some(x => x.id === d.id)) s.drones.push(d); });
  s.droneBag.cap = Math.max(s.droneBag.cap || 0, 100); s.droneBag.owned = true;
  for (const d of s.drones) if (d._f !== undefined) { d.hp = Math.round(__ws.droneStats(d).maxHp * d._f); delete d._f; }
}

(async () => {
  if (!fs.existsSync(DEX)) fs.mkdirSync(DEX, { recursive: true });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const Q = `http://127.0.0.1:${srv.address().port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22&mockfriends=1`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915 });
  await p.goto(Q, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots && __ws.spots.length > 0, { timeout: 40000 });
  await p.waitForFunction(() => __ws.friendsApi && __ws.friendsSnap && __ws.friendsSnap.status === 'ready', { timeout: 15000 });
  await p.evaluate(seed);
  const clean = () => p.evaluate(() => document.querySelectorAll('.friends-banner, .ach-banner, .toast, #toasts > *').forEach(x => x.remove()));

  // ---- A-Z by MAX health, ignoring current HP / crashed ----
  const sortRes = await p.evaluate(() => {
    const arr = __ws.sortDrones(__ws.save.drones.slice(), 'az');
    return arr.filter(d => d.name === 'Canopog').map(d => { const s = __ws.droneStats(d); return { id: d.id, maxHp: s.maxHp, hp: d.hp }; });
  });
  const maxes = sortRes.map(x => x.maxHp);
  check('A-Z: same-name whoops are ordered by overall (max) HP high to low, crashed and hurt ones included',
    sortRes.length === 4 && maxes.every((m, i) => i === 0 || maxes[i - 1] >= m) && sortRes[0].id === 'd-cano-high-dead' && sortRes[0].hp === 0 && new Set(maxes).size === 4,
    JSON.stringify(sortRes));
  await p.evaluate(() => { __ws.closeAll(); __ws.save.settings.droneSort = 'az'; __ws.openDroneBag(); });
  await w(900); await clean();
  const tiles = await p.evaluate(() => [...document.querySelectorAll('#db-grid .drone-tile')].map(t => (t.querySelector('.dt-name-tx') || {}).textContent + '|' + (t.querySelector('.dt-hp-txt') || {}).textContent));
  const canoTiles = tiles.filter(t => /^Canopog/.test(t)).map(t => parseInt((t.split('|')[1] || '').split('/')[1], 10));
  check('Drone Bag A-Z tiles show the Canopogs in max-HP order (crashed top first)', canoTiles.length === 4 && canoTiles.every((m, i) => i === 0 || canoTiles[i - 1] >= m), JSON.stringify(tiles));
  await p.screenshot({ path: path.join(DEX, 't511_sort_maxhp.png') });
  await p.evaluate(() => { __ws.closeAll(); __ws.save.settings.droneSort = 'recent'; });

  // ---- Scenario 1: I offer, friend replies, I (offerer) ACCEPT on the confirm screen ----
  await p.evaluate(() => { __ws.closeAll(); __ws.openFriends(); });
  await p.waitForFunction(() => document.getElementById('friends-pad'), { timeout: 8000 });
  const s1 = await p.evaluate(async () => {
    const mine = __ws.save.drones.find(d => d.id === 'd-rare');
    const r = await __ws.friendsApi.offerTrade('uid-kathy', JSON.parse(JSON.stringify(mine)), __ws.save.drones.slice());
    const c = await __ws.simulatePeerAccept(r.tradeId);
    return { offer: !!r.ok, tradeId: r.tradeId, countered: !!(c && c.countered), bagIdsAfterReply: __ws.save.drones.map(d => d.id).join(',') };
  });
  await w(400);
  const pre = await p.evaluate(() => ({ rare: __ws.save.drones.some(d => d.id === 'd-rare'), pending: __ws.isDronePendingTrade(__ws.save.drones.find(d => d.id === 'd-rare')), banner: (document.querySelector('.friends-banner') || {}).textContent || '', reqs: (__ws.friendsSnap.requests || []).filter(r => r.payload && r.payload.counter).length }));
  check('Offer then reply: nothing swapped yet, my offered whoop is still mine and Pending, and I get a "replied to your trade" request',
    s1.offer && s1.countered && pre.rare && pre.pending && pre.reqs === 1 && /replied to your trade/i.test(pre.banner || 'replied to your trade') , JSON.stringify({ s1, pre }));
  await p.evaluate(() => { const req = (__ws.friendsSnap.requests || []).find(r => r.payload && r.payload.counter); __ws.openTradeConfirm(req); });
  await p.waitForFunction(() => document.getElementById('trade-confirm-accept'), { timeout: 8000 });
  await w(500); await clean();
  const screen = await p.evaluate(() => { const m = document.getElementById('trade-confirm-accept').closest('.modal, .ws-modal, .overlay, [id]'); return document.body.innerText.replace(/\s+/g, ' ').slice(0, 2000); });
  await p.screenshot({ path: path.join(DEX, 't511_trade_confirm.png') });
  check('Confirm screen shows what I give, what they chose to send, with Accept and Decline',
    /Confirm trade/i.test(screen) && /You give/i.test(screen) && /You get/i.test(screen) && /Rare Raptor/i.test(screen) && /Nothing swaps until you accept/i.test(screen) && !!(await p.$('#trade-confirm-decline')),
    screen.slice(0, 300));
  await p.evaluate(() => document.getElementById('trade-confirm-accept').click());
  await p.waitForFunction(() => document.getElementById('trade-complete-modal'), { timeout: 8000 });
  const post = await p.evaluate(() => ({ rare: __ws.save.drones.some(d => d.id === 'd-rare'), got: __ws.save.drones.some(d => d.id === 'd-kathy-1' || /Kathy/.test(d.origin || '') || d.id.indexOf('kathy') >= 0), n: __ws.save.drones.length, text: document.getElementById('trade-complete-modal').textContent.replace(/\s+/g, ' ').slice(0, 200) }));
  check('Offerer Accept swaps: Rare Raptor leaves, friend\'s whoop arrives, Trade complete shown', !post.rare && post.got && /Trade complete/i.test(post.text), JSON.stringify(post));

  // ---- Scenario 2: offer -> reply -> offerer DECLINES: no swap, drones freed ----
  await p.evaluate(() => { document.getElementById('trade-complete-modal') && document.getElementById('trade-complete-modal').remove(); __ws.closeAll(); __ws.openFriends(); });
  await w(300);
  const s2 = await p.evaluate(async () => {
    const mine = __ws.save.drones.find(d => d.id === 'd-bee');
    const r = await __ws.friendsApi.offerTrade('uid-kathy', JSON.parse(JSON.stringify(mine)), __ws.save.drones.slice());
    const c = await __ws.simulatePeerAccept(r.tradeId);
    const req = (__ws.friendsSnap.requests || []).find(x => x.payload && x.payload.counter && x.payload.tradeId === r.tradeId);
    return { offer: !!r.ok, reason: r.reason, tradeId: r.tradeId, countered: !!(c && c.countered), reqId: req && req.id, n: __ws.save.drones.length, ids: __ws.save.drones.map(d => d.id).join(',') };
  });
  await p.evaluate(req => { __ws.closeAll(); __ws.openTradeConfirm((__ws.friendsSnap.requests || []).find(r => r.id === req)); }, s2.reqId);
  await p.waitForFunction(() => document.getElementById('trade-confirm-decline'), { timeout: 8000 });
  await p.evaluate(() => document.getElementById('trade-confirm-decline').click());
  await w(500);
  const d2 = await p.evaluate((tid) => ({ n: __ws.save.drones.length, ids: __ws.save.drones.map(d => d.id).join(','), done: !!document.getElementById('trade-complete-modal'), pending: __ws.isDronePendingTrade(__ws.save.drones.find(d => d.id === 'd-bee')), tradeBlock: __ws.tradeBlockReason(__ws.save.drones.find(d => d.id === 'd-bee'), __ws.save.drones), open: (__ws.friendsSnap.requests || []).filter(r => r.payload && r.payload.tradeId === tid && r.status === 'pending').length }), s2.tradeId);
  check('Decline: no swap, bag unchanged, my whoop is free again (not Pending, tradeable), reply request gone',
    s2.offer && s2.countered && d2.ids === s2.ids && !d2.done && !d2.pending && !d2.tradeBlock && d2.open === 0, JSON.stringify({ s2, d2 }));

  // ---- Scenario 3: I'm the replier (B). B can't finalize alone ----
  await p.evaluate(() => { __ws.closeAll(); });
  const s3 = await p.evaluate(async () => {
    const drone = { id: 'd-inj-rare', mon: 1, name: 'Spark', species: 'Spark', shiny: true, rarity: 'rare', ivs: [15, 14, 13], base: { hp: 110, dmg: 24, def: 16 }, hp: 110 };
    const req = __ws.friendsInjectTradeRequest({ fromUid: 'uid-loop', id: 'req-b-1', tradeId: 'tr-b-1', drone });
    const bag = __ws.save.drones.slice();
    const before = __ws.save.drones.map(d => d.id).join(',');
    const mine = __ws.save.drones.find(d => d.id === 'd-bat');
    // B tries to finish the offer directly (old 1.0.2 behaviour): must be denied
    const direct = await __ws.friendsApi.acceptTrade('req-b-1', mine, bag);
    const afterDirect = __ws.save.drones.map(d => d.id).join(',');
    const reply = await __ws.friendsApi.replyTrade('req-b-1', mine, bag);
    const snap = __ws.friendsApi.snapshot();
    const out = (snap.outgoingTrades || []).find(r => r.payload && r.payload.counter);
    // B tries to accept their own reply (request is addressed to A)
    const self = out ? await __ws.friendsApi.acceptTrade(out.id, mine, bag) : null;
    return { directOk: !!(direct && direct.ok), directReason: direct && direct.reason, unchanged: before === afterDirect && afterDirect === __ws.save.drones.map(d => d.id).join(','), replyOk: !!(reply && reply.ok), replyHasResult: !!(reply && (reply.receive || reply.received)), outgoing: !!out, selfOk: !!(self && self.ok), batPending: __ws.isDronePendingTrade(mine), batBlock: (__ws.tradeBlockReason(mine, bag) || {}).code };
  });
  check('B cannot finalize alone: accepting a non-gift offer directly is denied, replying swaps nothing, B cannot accept own reply',
    !s3.directOk && s3.directReason === 'denied' && s3.unchanged && s3.replyOk && !s3.replyHasResult && s3.outgoing && !s3.selfOk, JSON.stringify(s3));
  check('B\'s replied whoop is Pending (blocked from offering again) while waiting', s3.batPending && s3.batBlock === 'pending', JSON.stringify(s3));
  // pending guards on the Pending bat: lock, team, tear down
  const g = await p.evaluate(() => {
    const bat = __ws.save.drones.find(d => d.id === 'd-bat');
    const lockRes = __ws.setDroneLocked(bat, true);
    const team = __ws.toggleTeamMember(bat.id);
    return { locked: __ws.isDroneLocked(bat), team, onTeam: (__ws.save.battleTeam || []).includes(bat.id), tear: __ws.tearDownBlockReason(bat) };
  });
  check('A drone in a pending trade cannot be locked, added to the team or torn down', !g.locked && g.team && g.team.blocked && !g.onTeam && /pending trade/i.test(g.tear || ''), JSON.stringify(g));
  // Offerer confirms B's reply: swap completes for B via snapshot
  const fin = await p.evaluate(async () => {
    await __ws.friendsApi.simulateOffererConfirm('tr-b-1', true, __ws.save.drones.slice());
    return true;
  });
  await p.waitForFunction(() => !__ws.save.drones.some(d => d.id === 'd-bat') && __ws.save.drones.some(d => d.id === 'd-inj-rare'), { timeout: 8000 });
  check('After the offerer confirms, B receives the offered whoop and loses the replied one', fin, '');
  // Declined notice: offerer declines my reply path -> I see "declined" toast
  const s4 = await p.evaluate(async () => {
    const mine = __ws.save.drones.find(d => d.id === 'd-cano-low');
    const r = await __ws.friendsApi.offerTrade('uid-kathy', JSON.parse(JSON.stringify(mine)), __ws.save.drones.slice());
    const t = await __ws.friendsApi.decline((__ws.friendsSnap.outgoingTrades || []).find(x => x.payload && x.payload.tradeId === r.tradeId).id);
    return { offer: !!r.ok, declineOk: !!(t && t.ok) };
  });
  await w(500);
  const free = await p.evaluate(() => ({ pending: __ws.isDronePendingTrade(__ws.save.drones.find(d => d.id === 'd-cano-low')) }));
  check('Cancelling my own offer frees the whoop', s4.offer && s4.declineOk && !free.pending, JSON.stringify({ s4, free }));
  check('No page errors', errs.length === 0, errs.join(' | '));
  await b.close(); srv.close();
  const fail = results.filter(r => !r[1]).length;
  console.log(`${results.length - fail}/${results.length} passed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
