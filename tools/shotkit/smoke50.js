// Smoke test 50 (t404u): Trading — Trade button on a friend, offer picker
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

function seedBag() {
  const s = window.__ws.save;
  const extra = [
    { id: 'd-shiny', mon: 1, name: 'Spark', species: 'Spark', sex: 'f', shiny: true, evolved: false, rarity: 'rare', ivs: [15, 14, 13], base: { hp: 110, dmg: 24, def: 16 }, hp: 110, origin: 'Test', caughtAt: Date.now(), caughtPlace: 'Hangar' },
    { id: 'd-mythic', mon: 99, name: 'Invertix', species: 'Invertix', sex: 'm', shiny: false, evolved: false, rarity: 'mythic', ivs: [15, 15, 15], base: { hp: 140, dmg: 30, def: 20 }, hp: 140, origin: 'Test', caughtAt: Date.now(), caughtPlace: 'Hangar' },
    { id: 'd-bee', mon: 5, name: 'Fuzzy Bee', species: 'Fuzzy Bee', sex: 'm', shiny: false, evolved: false, rarity: 'uncommon', ivs: [8, 9, 7], base: { hp: 100, dmg: 20, def: 14 }, hp: 100, origin: 'Test', caughtAt: Date.now(), caughtPlace: 'Hangar' }
  ];
  extra.forEach(d => { if (!(s.drones || []).some(x => x && x.id === d.id)) s.drones.push(d); });
  return (s.drones || []).map(d => d.id);
}

(async () => {
  if (!fs.existsSync(DEX)) fs.mkdirSync(DEX, { recursive: true });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const Q = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=16&mockfriends=1`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915 });

  await p.goto(Q, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots && __ws.spots.length > 0, { timeout: 40000 });
  await p.waitForFunction(() => __ws.friendsApi && __ws.friendsSnap && __ws.friendsSnap.status === 'ready', { timeout: 15000 });
  await p.evaluate(seedBag);
  await p.evaluate(() => { document.querySelectorAll('.friends-banner, .ach-banner, .toast').forEach(x => x.remove()); });
  await w(200);

  const rules = await p.evaluate(() => {
    const cfg = __ws.tradingConfig();
    const shiny = { id: 'd-shiny', name: 'Spark', mon: 1, shiny: true, rarity: 'rare' };
    const mythic = { id: 'd-mythic', name: 'Invertix', mon: 99, rarity: 'mythic' };
    const bag = __ws.save.drones;
    return {
      blockShiny: cfg.blockShiny, blockMythic: cfg.blockMythic, blockLastDrone: cfg.blockLastDrone,
      serverless: cfg.serverless, expireDays: cfg.expireDays,
      canShiny: __ws.canTradeDrone(shiny, bag), canMythic: __ws.canTradeDrone(mythic, bag),
      noteShiny: __ws.tradeBlockNote(shiny, bag), noteMythic: __ws.tradeBlockNote(mythic, bag),
      last: __ws.tradeBlockReason(bag[0], [bag[0]])
    };
  });
  check('TRADING flags: shiny and Mythic tradable, last drone blocked, serverless, 7-day expiry',
    rules.blockShiny === false && rules.blockMythic === false && rules.blockLastDrone === true
      && rules.serverless === true && rules.expireDays === 7
      && rules.canShiny && rules.canMythic && rules.noteShiny === '' && rules.noteMythic === ''
      && rules.last && rules.last.code === 'last',
    JSON.stringify(rules));

  await p.evaluate(() => { try { __ws.closeAll(); } catch (e) {} __ws.openPilot(); });
  await p.waitForFunction(() => document.getElementById('pl-friends'), { timeout: 8000 });
  await p.evaluate(() => { const b = document.getElementById('pl-friends'); if (b) b.click(); });
  await p.waitForFunction(() => document.getElementById('friends-pad'), { timeout: 8000 });
  await w(300);

  const list = await p.evaluate(() => {
    const kathy = [...document.querySelectorAll('.friends-row')].find(el => /Carbon Kathy/i.test(el.textContent));
    const trade = kathy && kathy.querySelector('[data-trade]');
    return { hasKathy: !!kathy, hasTrade: !!(trade && /Trade/i.test(trade.textContent) && !trade.disabled) };
  });
  await p.screenshot({ path: path.join(DEX, 't404_trade_button.png') });
  check('Friends list shows a Trade button on Carbon Kathy', list.hasKathy && list.hasTrade, JSON.stringify(list));

  await p.evaluate(() => {
    const kathy = [...document.querySelectorAll('.friends-row')].find(el => /Carbon Kathy/i.test(el.textContent));
    const trade = kathy && kathy.querySelector('[data-trade]');
    if (trade) trade.click();
  });
  await p.waitForFunction(() => document.getElementById('db-grid'), { timeout: 8000 });
  await w(300);
  const picker = await p.evaluate(() => {
    const cards = [...document.querySelectorAll('#db-grid .drone-tile')].map(el => ({
      text: el.textContent.replace(/\s+/g, ' ').trim(),
      disabled: !!el.disabled,
      shiny: !!el.querySelector('.shiny-corner-logo'),
      mythic: false
    }));
    return { title: (document.querySelector('#layer h2, #layer .hdr-title, .screen-title') || {}).textContent || document.body.innerText.slice(0, 80), cards };
  });
  await p.screenshot({ path: path.join(DEX, 't404_trade_picker.png') });
  const shinyCard = picker.cards.find(c => c.shiny) || picker.cards.find(c => /Spark/i.test(c.text));   // t477u: the starter Spark is on the Battle Team (blocked)
  const mythicCard = picker.cards.find(c => c.mythic || /Invertix/i.test(c.text));
  check('Offer picker lists the bag and lets you pick a Shiny or a Mythic',
    picker.cards.length >= 3 && shinyCard && !shinyCard.disabled && mythicCard && !mythicCard.disabled,
    JSON.stringify(picker.cards));

  // Last-drone: only one whoop, the card is disabled with the last-drone note.
  await p.evaluate(() => {
    const keep = (__ws.save.drones || []).slice();
    window.__wsTradeBagBackup = keep;
    __ws.save.drones = [keep[0]];
    try { __ws.closeTop(); } catch (e) {}
    __ws.openTradePicker({ mode: 'offer', friend: { uid: 'uid-kathy', name: 'Carbon Kathy' } });
  });
  await p.waitForFunction(() => {
    const grids = [...document.querySelectorAll('#db-grid')];
    const grid = grids[grids.length - 1];
    if (!grid) return false;
    const cards = [...grid.querySelectorAll('.drone-tile')];
    return cards.length === 1 && cards[0].disabled && /last drone/i.test(cards[0].textContent);
  }, { timeout: 8000 });
  await w(200);
  await p.screenshot({ path: path.join(DEX, 't404_trade_last.png') });
  const lastUi = await p.evaluate(() => {
    const c = document.querySelector('#db-grid .drone-tile');
    return c ? { disabled: !!c.disabled, text: c.textContent.replace(/\s+/g, ' ').trim() } : null;
  });
  check('Picker blocks your last remaining drone and shows why',
    lastUi && lastUi.disabled && /last drone/i.test(lastUi.text),
    JSON.stringify(lastUi));
  await p.evaluate(() => {
    if (window.__wsTradeBagBackup) __ws.save.drones = window.__wsTradeBagBackup;
    try { __ws.closeAll(); } catch (e) {}
    __ws.openFriends();
  });
  await p.waitForFunction(() => document.getElementById('friends-pad'), { timeout: 8000 });

  const injected = await p.evaluate(() => {
    const req = __ws.friendsInjectTradeRequest({ fromUid: 'uid-loop' });
    const pad = document.getElementById('friends-pad');
    if (pad && pad._paint) pad._paint();
    return req && req.payload && req.payload.drone ? { id: req.id, name: req.payload.drone.name, shiny: !!req.payload.drone.shiny } : req;
  });
  await p.waitForFunction(() => [...document.querySelectorAll('.friends-req.trade')].some(el => /Loop Gremlin/i.test(el.textContent) && /Accept/i.test(el.textContent)), { timeout: 8000 });
  await p.evaluate(() => { document.querySelectorAll('.friends-banner, .ach-banner, .toast').forEach(x => x.remove()); });
  await w(200);
  await p.screenshot({ path: path.join(DEX, 't404_trade_request.png') });
  const incoming = await p.evaluate(() => {
    const el = [...document.querySelectorAll('.friends-req.trade')].find(e => /Loop Gremlin/i.test(e.textContent));
    return el ? { text: el.textContent.replace(/\s+/g, ' ').trim(), accept: !!el.querySelector('[data-trade-accept]') } : null;
  });
  check('Incoming trade request from Loop Gremlin is shown with a working Accept',
    incoming && incoming.accept && /Trade request/i.test(incoming.text) && /Spark|Shiny/i.test(incoming.text),
    JSON.stringify({ injected, incoming }));

  await p.evaluate(() => {
    const el = [...document.querySelectorAll('.friends-req.trade')].find(e => /Loop Gremlin/i.test(e.textContent));
    const btn = el && el.querySelector('[data-trade-accept]');
    if (btn) btn.click();
  });
  await p.waitForFunction(() => document.getElementById('db-grid') && document.getElementById('trade-their-offer'), { timeout: 8000 });
  await w(200);
  await p.evaluate(() => {
    const bee = [...document.querySelectorAll('#db-grid .drone-tile')].find(el => /Fuzzy Bee/i.test(el.textContent) && !el.disabled);
    if (bee) bee.click();
  });
  await p.waitForFunction(() => document.getElementById('ws-confirm-modal'), { timeout: 8000 });
  await w(200);
  await p.screenshot({ path: path.join(DEX, 't404_trade_confirm.png') });
  const confirm = await p.evaluate(() => {
    const m = document.getElementById('ws-confirm-modal');
    return m ? m.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  check('Reply modal names both whoops and says the offerer confirms first (1.0.3)',
    /Send your reply/i.test(confirm) && /Fuzzy Bee/i.test(confirm) && /Spark/i.test(confirm) && /confirm first/i.test(confirm),
    confirm);

  const before = await p.evaluate(() => ({ ids: (__ws.save.drones || []).map(d => d.id), n: (__ws.save.drones || []).length, rev: __ws.save.tradeRevision }));
  await p.evaluate(() => { const c = document.getElementById('ws-modal-confirm'); if (c) c.click(); });
  // 1.0.3: replying only proposes the swap. Nothing changes in the bag until the offerer (Loop Gremlin) confirms.
  await p.waitForFunction(() => (__ws.friendsSnap.outgoingTrades || []).some(r => r.payload && r.payload.counter), { timeout: 8000 });
  await w(300);
  const waiting = await p.evaluate(() => ({ n: (__ws.save.drones || []).length, hasBee: (__ws.save.drones || []).some(d => d.id === 'd-bee'), done: !!document.getElementById('trade-complete-modal') }));
  check('Replying does NOT swap yet: Fuzzy Bee still in the bag, no Trade complete, waiting for the offerer',
    waiting.hasBee && !waiting.done && waiting.n === before.n, JSON.stringify(waiting));
  await p.evaluate(async () => {
    const c = (__ws.friendsSnap.outgoingTrades || []).find(r => r.payload && r.payload.counter);
    await __ws.friendsApi.simulateOffererConfirm(c.payload.tradeId, true, (__ws.save.drones || []).slice());
  });
  await p.waitForFunction(() => document.getElementById('trade-complete-modal'), { timeout: 8000 });
  await w(250);
  await p.screenshot({ path: path.join(DEX, 't404_trade_done.png') });
  const done = await p.evaluate(() => {
    const m = document.getElementById('trade-complete-modal');
    const bag = (__ws.save.drones || []).map(d => ({ id: d.id, name: d.name, shiny: !!d.shiny }));
    return {
      text: m ? m.textContent.replace(/\s+/g, ' ').trim() : '',
      bag,
      n: bag.length,
      hasSpark: bag.some(d => d.name === 'Spark' && d.shiny),
      hasBee: bag.some(d => d.id === 'd-bee'),
      rev: __ws.save.tradeRevision,
      applied: ((__ws.save.friends && __ws.save.friends.appliedTradeIds) || []).slice()
    };
  });
  check('Trade complete screen shows the swap and the bag actually changes (Spark in, Fuzzy Bee out)',
    /Trade complete/i.test(done.text) && done.hasSpark && !done.hasBee && done.n === before.n && done.rev > before.rev && done.applied.length >= 1,
    JSON.stringify({ before, done }));

  const idem = await p.evaluate(async () => {
    const snap = __ws.friendsSnap || {};
    // Request already accepted; calling acceptTrade again should not duplicate.
    const reqId = (injectedId => injectedId)(null);
    const tradeReq = (snap.requests || []).find(r => r.type === 'trade') || null;
    // Use the last applied id via acceptTrade on a stale id — finishTrade returns already if completed.
    const idsBefore = (__ws.save.drones || []).map(d => d.id).sort().join(',');
    const nBefore = (__ws.save.drones || []).length;
    // Re-apply the same result
    const lastId = (__ws.save.friends.appliedTradeIds || []).slice(-1)[0];
    const again = __ws.applyCompletedTrade({
      ok: true, already: true, tradeId: lastId,
      givenId: 'd-bee', received: { id: 'd-loop-shiny', mon: 1, name: 'Spark', shiny: true, rarity: 'rare', ivs: [15, 14, 13] }
    });
    const nAfter = (__ws.save.drones || []).length;
    const idsAfter = (__ws.save.drones || []).map(d => d.id).sort().join(',');
    return { again, nBefore, nAfter, same: idsBefore === idsAfter };
  });
  check('Applying the same completed trade again does not duplicate drones',
    idem.again && idem.again.ok && idem.again.already && idem.same && idem.nBefore === idem.nAfter,
    JSON.stringify(idem));

  // Offerer path: send a whoop to Kathy, mock friend replies with hers.
  await p.evaluate(() => {
    try { const m = document.getElementById('trade-complete-modal'); if (m) m.remove(); } catch (e) {}
    try { __ws.closeAll(); } catch (e) {}
    __ws.openFriends();
  });
  await p.waitForFunction(() => document.getElementById('friends-pad') && document.querySelector('[data-trade="uid-kathy"]'), { timeout: 8000 });
  const offer = await p.evaluate(async () => {
    const mine = (__ws.save.drones || []).find(d => d.id === 'd-starter') || (__ws.save.drones || []).find(d => !d.shiny);
    const r = await __ws.friendsApi.offerTrade('uid-kathy', JSON.parse(JSON.stringify(mine)), (__ws.save.drones || []).slice());
    const pad = document.getElementById('friends-pad');
    if (pad && pad._paint) pad._paint();
    return { ok: !!(r && r.ok), tradeId: r && r.tradeId, offered: mine && mine.id, n: (__ws.save.drones || []).length };
  });
  check('You can send a trade offer to a friend', offer.ok && !!offer.tradeId, JSON.stringify(offer));

  const lastOffer = await p.evaluate(async () => {
    const only = [(__ws.save.drones || [])[0]];
    const r = await __ws.friendsApi.offerTrade('uid-kathy', only[0], only);
    return { ok: !!(r && r.ok), reason: r && r.reason, message: r && r.message };
  });
  check('Offering your last remaining drone is rejected',
    lastOffer.ok === false && lastOffer.reason === 'last' && /last drone/i.test(lastOffer.message || ''),
    JSON.stringify(lastOffer));

  const peer = await p.evaluate(async (tradeId) => {
    const beforeIds = (__ws.save.drones || []).map(d => d.id);
    const offeredId = beforeIds.includes('d-starter') ? 'd-starter' : beforeIds[0];
    const c = await __ws.simulatePeerAccept(tradeId);          // 1.0.3: the friend REPLIES; we (the offerer) must confirm
    const creq = (__ws.friendsApi.snapshot().requests || []).find(x => x.payload && x.payload.counter && x.payload.tradeId === tradeId);
    const mid = (__ws.save.drones || []).map(d => d.id);
    const r = creq ? await __ws.friendsApi.acceptTrade(creq.id, null, (__ws.save.drones || []).slice()) : c;
    const applied = r && r.ok ? __ws.applyCompletedTrade(r) : r;
    const after = (__ws.save.drones || []).map(d => ({ id: d.id, name: d.name }));
    return { r, c: !!(c && c.countered), swappedEarly: mid.join() !== beforeIds.join(), applied, beforeIds, after, gotKathy: after.some(d => /Fuzzy Bee|Kathy/i.test(d.name) || d.id === 'd-kathy-1'), lostOffered: !after.some(d => d.id === offeredId) };
  }, offer.tradeId);
  check('When the friend replies and you confirm, your bag swaps (their whoop in, yours out); nothing swapped before you confirmed',
    peer && peer.c && !peer.swappedEarly && peer.r && peer.r.ok && peer.applied && peer.applied.ok && peer.gotKathy && peer.lostOffered,
    JSON.stringify(peer));

  // Gift: receiver just Accepts, no whoop picked, bag gains one and loses none.
  await p.evaluate(() => {
    try { const m = document.getElementById('trade-complete-modal'); if (m) m.remove(); } catch (e) {}
    try { __ws.closeAll(); } catch (e) {}
    __ws.openFriends();
  });
  await p.waitForFunction(() => document.getElementById('friends-pad'), { timeout: 8000 });
  const giftInj = await p.evaluate(() => {
    const drone = { id: 'd-gift-1', mon: 30, name: 'Thundermane', species: 'Thundermane', sex: 'm', shiny: false, evolved: false, rarity: 'epic', ivs: [10, 12, 11], base: { hp: 120, dmg: 26, def: 18 }, hp: 120, origin: 'Gift', caughtAt: Date.now(), caughtPlace: 'Hangar' };
    const req = __ws.friendsInjectTradeRequest({ fromUid: 'uid-steele', gift: true, drone, id: 'req-gift-1', tradeId: 'tr-gift-1' });
    const pad = document.getElementById('friends-pad');
    if (pad && pad._paint) pad._paint();
    return { id: req && req.id, gift: !!(req && req.payload && req.payload.gift), textReady: true };
  });
  await p.waitForFunction(() => [...document.querySelectorAll('.friends-req.gift')].some(el => /gifting you a drone/i.test(el.textContent) && /Accept/i.test(el.textContent)), { timeout: 8000 });
  await p.evaluate(() => { document.querySelectorAll('.friends-banner, .ach-banner, .toast').forEach(x => x.remove()); });
  await w(200);
  await p.screenshot({ path: path.join(DEX, 't404_trade_gift.png') });
  const giftUi = await p.evaluate(() => {
    const el = [...document.querySelectorAll('.friends-req.gift')].find(e => /Mr Steele|gifting you a drone/i.test(e.textContent));
    return el ? { text: el.textContent.replace(/\s+/g, ' ').trim(), accept: !!el.querySelector('[data-gift-accept]') } : null;
  });
  check('Incoming gift shows “is gifting you a drone” with Accept (no whoop to pick back)',
    giftInj.gift && giftUi && giftUi.accept && /gifting you a drone/i.test(giftUi.text),
    JSON.stringify({ giftInj, giftUi }));

  const giftBefore = await p.evaluate(() => ({ n: (__ws.save.drones || []).length, ids: (__ws.save.drones || []).map(d => d.id) }));
  await p.evaluate(() => {
    const btn = document.querySelector('[data-gift-accept="req-gift-1"]') || document.querySelector('[data-gift-accept]');
    if (btn) btn.click();
  });
  await p.waitForFunction(() => document.getElementById('ws-confirm-modal') && /gift/i.test(document.getElementById('ws-confirm-modal').textContent), { timeout: 8000 });
  await p.evaluate(() => { const c = document.getElementById('ws-modal-confirm'); if (c) c.click(); });
  await p.waitForFunction(() => document.getElementById('trade-complete-modal') && /gift/i.test(document.getElementById('trade-complete-modal').textContent), { timeout: 8000 });
  const giftDone = await p.evaluate(() => {
    const m = document.getElementById('trade-complete-modal');
    const bag = (__ws.save.drones || []).map(d => ({ id: d.id, name: d.name }));
    return {
      text: m ? m.textContent.replace(/\s+/g, ' ').trim() : '',
      n: bag.length,
      got: bag.some(d => d.id === 'd-gift-1'),
      applied: ((__ws.save.friends && __ws.save.friends.appliedTradeIds) || []).includes('tr-gift-1')
    };
  });
  check('Accepting a gift adds that whoop and does not take one of yours',
    /gift/i.test(giftDone.text) && giftDone.got && giftDone.n === giftBefore.n + 1 && giftDone.applied,
    JSON.stringify({ giftBefore, giftDone }));

  const giftIdem = await p.evaluate(async () => {
    const idsBefore = (__ws.save.drones || []).map(d => d.id).sort().join(',');
    const nBefore = (__ws.save.drones || []).length;
    const r = await __ws.friendsApi.acceptTrade('req-gift-1', null, (__ws.save.drones || []).slice());
    const applied = r && r.ok ? __ws.applyCompletedTrade(r) : r;
    const nAfter = (__ws.save.drones || []).length;
    const same = idsBefore === (__ws.save.drones || []).map(d => d.id).sort().join(',');
    return { already: !!(r && r.ok && r.already), appliedAlready: !!(applied && applied.already), same, nBefore, nAfter };
  });
  check('Accepting the same gift again is idempotent (no second whoop)',
    giftIdem.already && giftIdem.appliedAlready && giftIdem.same && giftIdem.nBefore === giftIdem.nAfter,
    JSON.stringify(giftIdem));

  // Expired offer (8 days old) is hidden and swept away.
  const expired = await p.evaluate(async () => {
    const drone = { id: 'd-exp', mon: 1, name: 'Spark', species: 'Spark', shiny: true, rarity: 'rare', ivs: [15, 14, 13] };
    const req = __ws.friendsInjectTradeRequest({
      fromUid: 'uid-loop', id: 'req-expired-1', tradeId: 'tr-expired-1',
      createdAtMs: Date.now() - 8 * 24 * 60 * 60 * 1000, drone
    });
    if (__ws.friendsApi.sweepExpired) await __ws.friendsApi.sweepExpired();
    const pad = document.getElementById('friends-pad');
    if (pad && pad._paint) pad._paint();
    const snap = __ws.friendsApi.snapshot();
    const shown = [...document.querySelectorAll('.friends-req')].some(el => (el.getAttribute('data-req') === 'req-expired-1') || /d-exp/.test(el.textContent));
    const inSnap = (snap.requests || []).some(r => r.id === 'req-expired-1') || (snap.outgoingTrades || []).some(r => r.id === 'req-expired-1');
    const accept = await __ws.friendsApi.acceptTrade('req-expired-1', (__ws.save.drones || [])[1] || (__ws.save.drones || [])[0], (__ws.save.drones || []).slice());
    return { injected: !!(req && req.id), shown, inSnap, acceptOk: !!(accept && accept.ok), acceptReason: accept && accept.reason };
  });
  check('Offers older than 7 days are removed and cannot be accepted',
    expired.injected && !expired.shown && !expired.inSnap && expired.acceptOk === false && /expired|missing/i.test(String(expired.acceptReason || '')),
    JSON.stringify(expired));

  check('No page errors', errs.length === 0, errs.join(' | '));

  await b.close(); srv.close();
  const f = results.filter(x => !x[1]).length;
  console.log(`\n${results.length - f}/${results.length} passed`);
  process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
