// Smoke test 51 (t442u): tapping a trade notification must open that offer,
// never a blank Friends screen. Also: applying a completed gift (sender has
// givenId, no incoming drone) must not throw and blank Friends on reopen;
// incoming shiny Stecko from OGdrLove must render; expired offers toast;
// a slow friends list shows loading, never "0 friends".
// Screenshot: dex/t442_trade_notif.png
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

const STECKO = {
  id: 'd-stecko-shiny', mon: 41, name: 'Stecko', species: 'Stecko', sex: 'm',
  shiny: true, evolved: false, rarity: 'common', ivs: [8, 9, 3],
  base: { hp: 90, dmg: 18, def: 13 }, hp: 90, origin: 'Trade partner', caughtAt: Date.now(), caughtPlace: 'Trade'
};

function bootUrl(port, extra) {
  return `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22&mockfriends=1${extra || ''}`;
}

async function bootPage(browser, url) {
  const p = await browser.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915 });
  await p.goto(url, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots && __ws.spots.length > 0, { timeout: 40000 });
  return { p, errs };
}

async function seedBagAndStecko(p) {
  await p.evaluate(() => {
    const s = window.__ws.save;
    const own = { id: 'd-my-stecko', mon: 41, name: 'Stecko', species: 'Stecko', sex: 'f', shiny: false, evolved: false, rarity: 'common', ivs: [7, 6, 5], base: { hp: 88, dmg: 17, def: 12 }, hp: 88, origin: 'Wild', caughtAt: Date.now(), caughtPlace: 'Park' };
    const extra = [
      own,
      { id: 'd-gifted-out', mon: 5, name: 'Fuzzy Bee', species: 'Fuzzy Bee', sex: 'm', shiny: false, evolved: false, rarity: 'uncommon', ivs: [8, 9, 7], base: { hp: 100, dmg: 20, def: 14 }, hp: 100, origin: 'Test', caughtAt: Date.now(), caughtPlace: 'Hangar' }
    ];
    extra.forEach(d => { if (!(s.drones || []).some(x => x && x.id === d.id)) s.drones.push(d); });
  });
}

(async () => {
  if (!fs.existsSync(DEX)) fs.mkdirSync(DEX, { recursive: true });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

  // ---- Main page: completed gift apply + incoming shiny Stecko + banner tap ----
  const { p, errs } = await bootPage(b, bootUrl(port));
  await p.waitForFunction(() => __ws.friendsApi && __ws.friendsListsLoaded && __ws.friendsListsLoaded(), { timeout: 15000 });
  await seedBagAndStecko(p);
  await p.evaluate(() => { document.querySelectorAll('.friends-banner, .ach-banner, .toast').forEach(x => x.remove()); });

  const giftApply = await p.evaluate(() => {
    const before = (__ws.save.drones || []).map(d => d && d.id);
    let threw = false, msg = '', r = null;
    try {
      r = __ws.applyCompletedTrade({ ok: true, tradeId: 'tr-gift-out-1', givenId: 'd-gifted-out', gift: true });
    } catch (e) { threw = true; msg = String(e && e.message || e); }
    const after = (__ws.save.drones || []).map(d => d && d.id);
    return {
      threw, msg, ok: !!(r && r.ok), already: !!(r && r.already),
      removed: before.includes('d-gifted-out') && !after.includes('d-gifted-out'),
      noNull: after.every(id => !!id),
      hasStecko: after.includes('d-my-stecko')
    };
  });
  check('Applying a completed gift as the sender (give only, no incoming) does not throw',
    !giftApply.threw && giftApply.ok && giftApply.removed && giftApply.noNull && giftApply.hasStecko,
    JSON.stringify(giftApply));

  // Re-apply via completedTrades snapshot (the path that blanked Friends on every reopen)
  const reopen = await p.evaluate((stecko) => {
    __ws.friendsInjectCompletedResult({ tradeId: 'tr-gift-out-2', give: 'd-not-in-bag', gift: true });
    const req = __ws.friendsInjectTradeRequest({
      fromUid: 'uid-ogdrlove', fromName: 'OGdrLove', fromLevel: 10,
      id: 'req-ogdr-trade', tradeId: 'tr-ogdr-trade',
      gift: false, drone: stecko, createdAtMs: Date.now(),
      payloadExtras: true
    });
    try { __ws.closeAll(); } catch (e) {}
    __ws.openFriends();
    const pad = document.getElementById('friends-pad');
    const count = (document.getElementById('friends-count') || {}).textContent;
    const html = pad ? pad.innerHTML : '';
    const emptyBlank = !pad || (!pad.children.length && !html);
    return {
      injected: !!(req && req.id),
      hasPad: !!pad,
      blank: emptyBlank,
      hasAdd: !!document.getElementById('fr-add'),
      hasBack: !!(pad && pad.querySelector('[data-close]')),
      count,
      countIsZero: count === '0',
      hasEmptyMsg: !!document.getElementById('friends-empty'),
      hasKathy: !!(pad && /Carbon Kathy/i.test(pad.textContent)),
      hasOg: !!(pad && /OGdrLove/i.test(pad.textContent)),
      hasStecko: !!(pad && /Stecko/i.test(pad.textContent)),
      hasShiny: !!(pad && /SHINY|Shiny/i.test(pad.textContent)),
      hasAccept: !!(pad && pad.querySelector('[data-trade-accept="req-ogdr-trade"]')),
      loading: !!document.getElementById('friends-loading')
    };
  }, STECKO);
  check('Friends screen still renders after a completed gift result + incoming shiny Stecko (not blank, not 0)',
    reopen.injected && reopen.hasPad && !reopen.blank && reopen.hasAdd && reopen.hasBack
      && !reopen.hasEmptyMsg && !reopen.loading && reopen.hasKathy && reopen.hasOg
      && reopen.hasStecko && reopen.hasShiny && reopen.hasAccept && reopen.count !== '0' && reopen.count !== '…',
    JSON.stringify(reopen));

  // Gift variant of the same incoming offer
  const giftIn = await p.evaluate((stecko) => {
    const req = __ws.friendsInjectTradeRequest({
      fromUid: 'uid-ogdrlove', fromName: 'OGdrLove', fromLevel: 10,
      id: 'req-ogdr-gift', tradeId: 'tr-ogdr-gift',
      gift: true, drone: Object.assign({}, stecko, { id: 'd-stecko-gift' }), createdAtMs: Date.now()
    });
    const pad = document.getElementById('friends-pad');
    if (pad && pad._paint) pad._paint();
    const row = document.querySelector('[data-req="req-ogdr-gift"]');
    return {
      injected: !!(req && req.id),
      shown: !!row,
      giftLabel: !!(row && /gifting you a drone/i.test(row.textContent)),
      accept: !!(row && row.querySelector('[data-gift-accept="req-ogdr-gift"]')),
      stillHasList: !!document.getElementById('friends-list'),
      hasAdd: !!document.getElementById('fr-add')
    };
  }, STECKO);
  check('Incoming gift of a shiny Stecko from OGdrLove renders with Accept (no blank screen)',
    giftIn.injected && giftIn.shown && giftIn.giftLabel && giftIn.accept && giftIn.stillHasList && giftIn.hasAdd,
    JSON.stringify(giftIn));

  // Banner tap opens the trade offer view
  await p.evaluate(() => {
    try { __ws.closeAll(); } catch (e) {}
    document.querySelectorAll('.friends-banner, .ach-banner, .toast, #ws-confirm-modal, #trade-complete-modal').forEach(x => x.remove());
    __ws.enableFriendsBanners();
  });
  const bannerReq = await p.evaluate((stecko) => {
    return __ws.friendsInjectTradeRequest({
      fromUid: 'uid-ogdrlove', fromName: 'OGdrLove', fromLevel: 10,
      id: 'req-ogdr-banner', tradeId: 'tr-ogdr-banner',
      gift: false, drone: Object.assign({}, stecko, { id: 'd-stecko-banner' }), createdAtMs: Date.now()
    });
  }, STECKO);
  await p.waitForFunction(() => {
    const b = document.querySelector('#friends-banner.in, .friends-banner.in');
    return !!(b && /OGdrLove|trade request|Stecko/i.test(b.textContent || ''));
  }, { timeout: 8000 });
  await w(200);
  await p.evaluate(() => {
    const b = document.querySelector('#friends-banner, .friends-banner');
    if (b) b.click();
  });
  await p.waitForFunction(() => {
    return !!(document.getElementById('trade-pad') || document.getElementById('trade-their-offer') || document.querySelector('.trade-offer-card'));
  }, { timeout: 8000 });
  await w(300);
  await p.screenshot({ path: path.join(DEX, 't442_trade_notif.png') });
  const opened = await p.evaluate(() => {
    const pad = document.getElementById('trade-pad') || document.getElementById('db-grid');
    const offer = document.getElementById('trade-their-offer') || (pad && pad.querySelector('.trade-offer-card'));
    const text = ((pad && pad.textContent) || '') + ' ' + ((offer && offer.textContent) || '');
    return {
      hasPicker: !!pad,
      hasOffer: !!offer,
      stecko: /Stecko/i.test(text),
      shiny: /SHINY|Shiny/i.test(text),
      ivs: /8\s*\/\s*9\s*\/\s*3/.test(text),
      friendsBlank: (() => {
        const fp = document.getElementById('friends-pad');
        return fp && !fp.children.length && !document.getElementById('fr-add');
      })()
    };
  });
  check('Tapping the trade notification opens the incoming offer (shiny Stecko), not a blank Friends screen',
    bannerReq && bannerReq.id && opened.hasPicker && opened.hasOffer && opened.stecko && opened.shiny && !opened.friendsBlank,
    JSON.stringify(opened) + ' ivs=' + opened.ivs);

  // Expired offer: opening from the notification shows a friendly message, not a blank screen
  const expired = await p.evaluate(() => {
    try { __ws.closeAll(); } catch (e) {}
    document.querySelectorAll('.toast, .friends-banner, #ws-confirm-modal').forEach(x => x.remove());
    const req = __ws.friendsInjectTradeRequest({
      fromUid: 'uid-ogdrlove', fromName: 'OGdrLove',
      id: 'req-ogdr-exp', tradeId: 'tr-ogdr-exp',
      createdAtMs: Date.now() - 8 * 24 * 60 * 60 * 1000,
      drone: { id: 'd-exp-stecko', mon: 41, name: 'Stecko', shiny: true, rarity: 'common', ivs: [8, 9, 3] }
    });
    if (__ws.friendsApi.sweepExpired) __ws.friendsApi.sweepExpired();
    __ws.openFriends({ openRequest: req });
    const pad = document.getElementById('friends-pad');
    const toast = [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | ');
    return {
      injected: !!(req && req.id),
      hasPad: !!pad,
      hasAdd: !!document.getElementById('fr-add'),
      blank: !pad || (!pad.children.length && !document.getElementById('fr-add')),
      toast,
      expiredMsg: /expired|no longer available/i.test(toast),
      noPicker: !document.getElementById('trade-pad')
    };
  });
  await w(200);
  const expired2 = await p.evaluate(() => {
    const toast = [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | ');
    return { toast, expiredMsg: /expired|no longer available/i.test(toast), hasAdd: !!document.getElementById('fr-add'), blank: !document.getElementById('friends-pad') || (!document.getElementById('fr-add') && !document.getElementById('friends-pad').children.length) };
  });
  check('Tapping an expired offer shows a friendly message and does not blank Friends',
    expired.injected && expired.hasPad && (expired.expiredMsg || expired2.expiredMsg) && (expired.hasAdd || expired2.hasAdd) && !expired.blank && !expired2.blank,
    JSON.stringify({ expired, expired2 }));

  check('No page errors on main page', errs.length === 0, errs.join(' | '));

  // ---- Slow friends list: banner tap during load must not show 0 friends ----
  const slow = await bootPage(b, bootUrl(port, '&nofriendseed=1'));
  await slow.p.waitForFunction(() => window.__ws && __ws.friendsApi, { timeout: 15000 });
  await seedBagAndStecko(slow.p);
  await slow.p.evaluate((stecko) => {
    document.querySelectorAll('.friends-banner, .ach-banner, .toast').forEach(x => x.remove());
    if (__ws.friendsApi.deferFriendsList) __ws.friendsApi.deferFriendsList(2000);
    __ws.friendsInjectCompletedResult({ tradeId: 'tr-slow-gift', give: 'd-gifted-out', gift: true });
    __ws.enableFriendsBanners();
    __ws.friendsInjectTradeRequest({
      fromUid: 'uid-ogdrlove', fromName: 'OGdrLove', fromLevel: 10,
      id: 'req-slow-trade', tradeId: 'tr-slow-trade',
      gift: false, drone: stecko, createdAtMs: Date.now()
    });
  }, STECKO);
  await slow.p.waitForFunction(() => {
    const b = document.querySelector('#friends-banner.in, .friends-banner.in');
    return !!(b && /OGdrLove|trade request/i.test(b.textContent || ''));
  }, { timeout: 8000 });
  await slow.p.evaluate(() => {
    const b = document.querySelector('#friends-banner, .friends-banner');
    if (b) b.click();
  });
  await w(250);
  const mid = await slow.p.evaluate(() => {
    const pad = document.getElementById('friends-pad');
    const count = (document.getElementById('friends-count') || {}).textContent;
    const loading = !!document.getElementById('friends-loading');
    const empty = !!document.getElementById('friends-empty');
    return {
      hasPad: !!pad,
      loading,
      empty,
      count,
      countIsZero: count === '0',
      hasAdd: !!document.getElementById('fr-add'),
      text: pad ? pad.textContent.replace(/\s+/g, ' ').trim().slice(0, 200) : ''
    };
  });
  check('During a slow friends load, tapping the notification shows loading — not 0 friends or an empty list',
    mid.hasPad && mid.loading && !mid.empty && !mid.countIsZero && mid.hasAdd,
    JSON.stringify(mid));

  await slow.p.waitForFunction(() => {
    return !!(document.getElementById('trade-pad') || document.getElementById('trade-their-offer')
      || (__ws.friendsListsLoaded && __ws.friendsListsLoaded() && document.getElementById('friends-list')));
  }, { timeout: 8000 });
  await w(400);
  const after = await slow.p.evaluate(() => {
    const pad = document.getElementById('trade-pad') || document.getElementById('db-grid');
    const offer = document.getElementById('trade-their-offer') || (pad && pad.querySelector('.trade-offer-card'));
    const friends = document.getElementById('friends-pad');
    const count = (document.getElementById('friends-count') || {}).textContent;
    const listText = ((friends && friends.textContent) || '') + ' ' + ((pad && pad.textContent) || '');
    return {
      hasPicker: !!pad,
      hasOffer: !!offer,
      stecko: /Stecko/i.test(listText),
      og: /OGdrLove/i.test(listText),
      hasList: !!document.getElementById('friends-list') || /OGdrLove|Carbon Kathy/i.test((friends && friends.textContent) || ''),
      empty: !!document.getElementById('friends-empty'),
      count,
      countIsZero: count === '0',
      loaded: !!(__ws.friendsListsLoaded && __ws.friendsListsLoaded())
    };
  });
  check('After the delayed list loads, the incoming Stecko offer is shown and the friend is still there',
    after.loaded && (after.hasPicker || after.hasOffer || after.stecko) && after.og && !after.empty && !after.countIsZero,
    JSON.stringify(after));
  check('No page errors on slow-load page', slow.errs.length === 0, slow.errs.join(' | '));

  // ---- t451u: Trade complete confirmation for both sides ----
  const { p: p2, errs: errs2 } = await bootPage(b, bootUrl(port));
  await p2.waitForFunction(() => __ws.friendsApi && __ws.friendsListsLoaded && __ws.friendsListsLoaded(), { timeout: 15000 });
  await seedBagAndStecko(p2);
  await p2.evaluate(() => {
    document.querySelectorAll('.friends-banner, .ach-banner, .toast, #trade-complete-modal').forEach(x => x.remove());
    try { __ws.closeAll(); } catch (e) {}
  });

  // Accepter-side 1-for-1 popup
  const acceptPop = await p2.evaluate((stecko) => {
    const req = __ws.friendsInjectTradeRequest({
      fromUid: 'uid-ogdrlove', fromName: 'OGdrLove', fromLevel: 10,
      id: 'req-t451-accept', tradeId: 'tr-t451-accept',
      gift: false, drone: Object.assign({}, stecko, { id: 'd-stecko-t451' }), createdAtMs: Date.now()
    });
    const mine = (__ws.save.drones || []).find(d => d && d.id === 'd-my-stecko') || (__ws.save.drones || [])[1];
    return { injected: !!(req && req.id), mineId: mine && mine.id, mineName: mine && mine.name };
  }, STECKO);
  await p2.evaluate(async () => {
    const mine = (__ws.save.drones || []).find(d => d && d.id === 'd-my-stecko') || (__ws.save.drones || [])[1];
    // 1.0.3: B only REPLIES; the offerer (mock OGdrLove) confirms, then the completed trade reaches us via the snapshot
    const bag = (__ws.save.drones || []).slice();
    const rr = await __ws.friendsApi.replyTrade('req-t451-accept', mine, bag);
    await __ws.friendsApi.simulateOffererConfirm('tr-t451-accept', true, bag);
    return rr;
  });
  await p2.waitForFunction(() => document.getElementById('trade-complete-modal'), { timeout: 8000 });
  await w(850);
  await p2.screenshot({ path: path.join(DEX, 't451_trade_complete_accept_mid.png') });
  const midAccept = await p2.evaluate(() => {
    const m = document.getElementById('trade-complete-modal');
    return {
      shown: !!m,
      phase: m && m.getAttribute('data-phase'),
      title: m && (document.getElementById('trade-done-title') || {}).textContent,
      anim: !!(m && m.classList.contains('is-anim')),
      hasStage: !!document.getElementById('trade-done-stage')
    };
  });
  await p2.evaluate(() => {
    const m = document.getElementById('trade-complete-modal');
    if (m) m.click();
  });
  await p2.waitForFunction(() => {
    const m = document.getElementById('trade-complete-modal');
    return m && m.getAttribute('data-phase') === 'done';
  }, { timeout: 5000 });
  await w(200);
  await p2.screenshot({ path: path.join(DEX, 't451_trade_complete_accept_final.png') });
  const finalAccept = await p2.evaluate(() => {
    const m = document.getElementById('trade-complete-modal');
    const t = m ? m.textContent.replace(/\s+/g, ' ').trim() : '';
    return {
      phase: m && m.getAttribute('data-phase'),
      text: t,
      title: /Trade complete/i.test(t),
      received: /You received/i.test(t) && /Stecko/i.test(t),
      gave: /You gave/i.test(t),
      friend: /OGdrLove/i.test(t)
    };
  });
  check('Accepter sees Trade complete! with You received / You gave and the friend name',
    acceptPop.injected && midAccept.shown && finalAccept.title && finalAccept.received && finalAccept.gave && finalAccept.friend,
    JSON.stringify({ midAccept, finalAccept }));

  await p2.evaluate(() => {
    const ok = document.getElementById('trade-done-ok');
    if (ok) ok.click();
    else { const m = document.getElementById('trade-complete-modal'); if (m) m.remove(); }
  });
  await w(200);

  // Sender-side popup when tradeResults are applied on load
  const senderPop = await p2.evaluate(() => {
    const giveId = 'd-gifted-out';
    const rec = {
      id: 'd-kathy-spark', mon: 1, name: 'Spark', species: 'Spark', sex: 'f',
      shiny: true, evolved: false, rarity: 'rare', ivs: [15, 14, 13],
      base: { hp: 110, dmg: 24, def: 16 }, hp: 110, origin: 'Trade partner', caughtAt: Date.now(), caughtPlace: 'Trade'
    };
    __ws.rememberOutgoingOffer('tr-t451-sender', { uid: 'uid-kathy', name: 'Carbon Kathy' },
      (__ws.save.drones || []).find(d => d && d.id === giveId), false);
    __ws.friendsInjectCompletedResult({
      tradeId: 'tr-t451-sender', give: giveId, receive: rec, gift: false, friendName: 'Carbon Kathy'
    });
    try { __ws.closeAll(); } catch (e) {}
    // applyFriendsSnapshot runs via onChange from inject
    return {
      applied: !!(__ws.save.friends && (__ws.save.friends.appliedTradeIds || []).includes('tr-t451-sender')),
      shown: !!document.getElementById('trade-complete-modal')
    };
  });
  await p2.waitForFunction(() => {
    const m = document.getElementById('trade-complete-modal');
    return m && /tr-t451-sender/.test(m.getAttribute('data-trade-id') || '');
  }, { timeout: 8000 });
  await p2.evaluate(() => { const m = document.getElementById('trade-complete-modal'); if (m) m.click(); });
  await p2.waitForFunction(() => {
    const m = document.getElementById('trade-complete-modal');
    return m && m.getAttribute('data-phase') === 'done';
  }, { timeout: 5000 });
  await w(200);
  await p2.screenshot({ path: path.join(DEX, 't451_trade_complete_sender_final.png') });
  const senderFinal = await p2.evaluate(() => {
    const m = document.getElementById('trade-complete-modal');
    const t = m ? m.textContent.replace(/\s+/g, ' ').trim() : '';
    return { text: t, title: /Trade complete/i.test(t), received: /You received/i.test(t) && /Spark/i.test(t), gave: /You gave/i.test(t) && /Fuzzy Bee/i.test(t), friend: /Carbon Kathy/i.test(t) };
  });
  check('Sender sees Trade complete! when the result is applied on load (You received / You gave, friend name)',
    senderPop.applied || senderFinal.title,
    JSON.stringify({ senderPop, senderFinal }));
  check('Sender confirmation names the received whoop, the one they gave, and the friend',
    senderFinal.title && senderFinal.received && senderFinal.gave && senderFinal.friend,
    JSON.stringify(senderFinal));

  await p2.evaluate(() => { const ok = document.getElementById('trade-done-ok'); if (ok) ok.click(); });
  await w(200);

  // Gift — receiver
  await p2.evaluate((stecko) => {
    document.querySelectorAll('#trade-complete-modal').forEach(x => x.remove());
    const req = __ws.friendsInjectTradeRequest({
      fromUid: 'uid-ogdrlove', fromName: 'OGdrLove', fromLevel: 10,
      id: 'req-t451-gift', tradeId: 'tr-t451-gift',
      gift: true, drone: Object.assign({}, stecko, { id: 'd-stecko-gift-t451', shiny: true }), createdAtMs: Date.now()
    });
    return req && req.id;
  }, STECKO);
  await p2.evaluate(async () => {
    const r = await __ws.friendsApi.acceptTrade('req-t451-gift', null, (__ws.save.drones || []).slice());
    if (r && r.ok) {
      const applied = __ws.applyCompletedTrade(r);
      if (applied && applied.ok) {
        __ws.confirmCompletedTrade({
          ok: true, tradeId: applied.tradeId || r.tradeId,
          received: applied.received || r.received || r.receive, given: null, gift: true,
          friendName: applied.friendName || 'OGdrLove'
        });
      }
    }
  });
  await p2.waitForFunction(() => document.getElementById('trade-complete-modal'), { timeout: 8000 });
  await w(700);
  await p2.screenshot({ path: path.join(DEX, 't451_trade_complete_gift_recv_mid.png') });
  await p2.evaluate(() => { const m = document.getElementById('trade-complete-modal'); if (m) m.click(); });
  await p2.waitForFunction(() => {
    const m = document.getElementById('trade-complete-modal');
    return m && m.getAttribute('data-phase') === 'done';
  }, { timeout: 5000 });
  await w(200);
  await p2.screenshot({ path: path.join(DEX, 't451_trade_complete_gift_recv_final.png') });
  const giftRecv = await p2.evaluate(() => {
    const t = (document.getElementById('trade-complete-modal') || {}).textContent || '';
    return { text: t.replace(/\s+/g, ' ').trim(), gift: /gifted you/i.test(t), friend: /OGdrLove/i.test(t), stecko: /Stecko/i.test(t) };
  });
  check('Gift receiver sees “<friend> gifted you <drone>”',
    giftRecv.gift && giftRecv.friend && giftRecv.stecko, JSON.stringify(giftRecv));

  await p2.evaluate(() => { const ok = document.getElementById('trade-done-ok'); if (ok) ok.click(); });
  await w(200);

  // Gift — sender (applied from tradeResults)
  const giftSend = await p2.evaluate(() => {
    document.querySelectorAll('#trade-complete-modal').forEach(x => x.remove());
    const give = (__ws.save.drones || []).find(d => d && d.id === 'd-my-stecko') || (__ws.save.drones || [])[0];
    if (!give) return { ok: false, reason: 'no drone' };
    __ws.rememberOutgoingOffer('tr-t451-giftsend', { uid: 'uid-ogdrlove', name: 'OGdrLove' }, give, true);
    __ws.friendsInjectCompletedResult({ tradeId: 'tr-t451-giftsend', give: give.id, gift: true, friendName: 'OGdrLove' });
    return { ok: true, name: give.name };
  });
  await p2.waitForFunction(() => {
    const m = document.getElementById('trade-complete-modal');
    return m && /tr-t451-giftsend/.test(m.getAttribute('data-trade-id') || '');
  }, { timeout: 8000 });
  await w(700);
  await p2.screenshot({ path: path.join(DEX, 't451_trade_complete_gift_send_mid.png') });
  await p2.evaluate(() => { const m = document.getElementById('trade-complete-modal'); if (m) m.click(); });
  await p2.waitForFunction(() => {
    const m = document.getElementById('trade-complete-modal');
    return m && m.getAttribute('data-phase') === 'done';
  }, { timeout: 5000 });
  await w(200);
  await p2.screenshot({ path: path.join(DEX, 't451_trade_complete_gift_send_final.png') });
  const giftSendFinal = await p2.evaluate(() => {
    const t = (document.getElementById('trade-complete-modal') || {}).textContent || '';
    return { text: t.replace(/\s+/g, ' ').trim(), gifted: /You gifted/i.test(t), friend: /OGdrLove/i.test(t) };
  });
  check('Gift sender sees “You gifted <drone> to <friend>” when the result is applied',
    giftSend.ok && giftSendFinal.gifted && giftSendFinal.friend, JSON.stringify({ giftSend, giftSendFinal }));

  await p2.evaluate(() => { const ok = document.getElementById('trade-done-ok'); if (ok) ok.click(); });
  await w(200);

  // Two trades back to back queue, then no repeat on “reload”
  const queued = await p2.evaluate(() => {
    document.querySelectorAll('#trade-complete-modal').forEach(x => x.remove());
    const a = { id: 'd-q1', mon: 1, name: 'Spark', shiny: true, rarity: 'rare', ivs: [15, 14, 13] };
    const b = { id: 'd-q2', mon: 5, name: 'Fuzzy Bee', shiny: false, rarity: 'uncommon', ivs: [8, 9, 7] };
    const c = { id: 'd-q3', mon: 41, name: 'Stecko', shiny: false, rarity: 'common', ivs: [6, 6, 6] };
    __ws.confirmCompletedTrade({ ok: true, tradeId: 'tr-t451-q1', received: a, given: b, gift: false, friendName: 'Carbon Kathy' });
    __ws.confirmCompletedTrade({ ok: true, tradeId: 'tr-t451-q2', received: c, given: null, gift: true, friendName: 'OGdrLove' });
    const m = document.getElementById('trade-complete-modal');
    return {
      firstId: m && m.getAttribute('data-trade-id'),
      queueLen: (__ws.tradeCompleteQueue || []).length,
      showing: !!__ws.tradeCompleteShowing
    };
  });
  check('Two completed trades queue: first is shown, second waits',
    queued.firstId === 'tr-t451-q1' && queued.queueLen === 1 && queued.showing,
    JSON.stringify(queued));
  await p2.evaluate(() => {
    const m = document.getElementById('trade-complete-modal');
    if (m && m.getAttribute('data-phase') !== 'done') m.click();
  });
  await w(100);
  await p2.evaluate(() => { const ok = document.getElementById('trade-done-ok'); if (ok) ok.click(); });
  await p2.waitForFunction(() => {
    const m = document.getElementById('trade-complete-modal');
    return m && m.getAttribute('data-trade-id') === 'tr-t451-q2';
  }, { timeout: 5000 });
  const second = await p2.evaluate(() => {
    const m = document.getElementById('trade-complete-modal');
    return { id: m && m.getAttribute('data-trade-id'), gift: /gift/i.test((m && m.textContent) || '') };
  });
  check('Dismissing the first confirmation shows the next queued trade',
    second.id === 'tr-t451-q2' && second.gift, JSON.stringify(second));
  await p2.evaluate(() => {
    const m = document.getElementById('trade-complete-modal');
    if (m && m.getAttribute('data-phase') !== 'done') m.click();
  });
  await w(100);
  await p2.evaluate(() => { const ok = document.getElementById('trade-done-ok'); if (ok) ok.click(); });
  await w(200);

  const noRepeat = await p2.evaluate(() => {
    document.querySelectorAll('#trade-complete-modal').forEach(x => x.remove());
    __ws.confirmCompletedTrade({ ok: true, tradeId: 'tr-t451-q1', received: { id: 'd-q1', mon: 1, name: 'Spark', shiny: true }, given: { id: 'd-q2', mon: 5, name: 'Fuzzy Bee' }, gift: false, friendName: 'Carbon Kathy' });
    __ws.friendsInjectCompletedResult({
      tradeId: 'tr-t451-sender', give: 'd-nope', receive: { id: 'd-x', mon: 5, name: 'Fuzzy Bee' }, gift: false, friendName: 'Carbon Kathy'
    });
    return {
      modal: !!document.getElementById('trade-complete-modal'),
      confirmed: (__ws.save.friends.confirmedTradeIds || []).includes('tr-t451-q1')
        && (__ws.save.friends.confirmedTradeIds || []).includes('tr-t451-sender')
    };
  });
  check('A completed trade confirmation does not repeat on reload or a second confirm',
    !noRepeat.modal && noRepeat.confirmed, JSON.stringify(noRepeat));

  check('No page errors on confirmation page', errs2.length === 0, errs2.join(' | '));

  await b.close(); srv.close();
  const f = results.filter(x => !x[1]).length;
  console.log(`\n${results.length - f}/${results.length} passed`);
  process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
