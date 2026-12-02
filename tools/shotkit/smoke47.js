// Smoke test 47 (t344u): Friends list — button in the character menu, orange request
// dot, brief request banner (like achievements), requests pinned at the top of the
// Friends screen, accept / decline, add-friend dialog. Uses ?mockfriends=1.
// Screenshots: dex/t344_friends_*.png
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
  await p.waitForFunction(() => document.querySelector('#friends-banner.in, .friends-banner.in'), { timeout: 15000 });
  await w(400);
  await p.screenshot({ path: path.join(DEX, 't344_friends_toast.png') });
  const toast = await p.evaluate(() => {
    const b = document.querySelector('#friends-banner, .friends-banner');
    return { shown: !!(b && b.classList.contains('in')), text: b ? b.textContent.trim() : '', count: document.querySelectorAll('.friends-banner').length };
  });
  check('Request toast shows then can be captured (Loop Gremlin friend request)',
    toast.shown && /Loop Gremlin/i.test(toast.text) && /friend request/i.test(toast.text),
    JSON.stringify(toast));

  await p.evaluate(() => { try { __ws.closeAll(); } catch (e) {} __ws.openPilot(); });
  await p.waitForFunction(() => document.getElementById('pl-friends'), { timeout: 8000 });
  await w(300);
  const menu = await p.evaluate(() => {
    const btn = document.getElementById('pl-friends');
    const dot = document.getElementById('pl-friends-dot');
    const sub = btn ? (btn.querySelector('small') || {}).textContent : '';
    const r = btn ? btn.getBoundingClientRect() : {};
    return {
      label: btn ? (btn.querySelector('b') || {}).textContent : '',
      sub,
      dotOn: !!(dot && !dot.hidden && dot.offsetWidth > 0),
      y: Math.round(r.y || 0)
    };
  });
  await p.screenshot({ path: path.join(DEX, 't344_friends_button.png') });
  check('Friends button in the character menu shows an orange dot when a request exists',
    menu.label === 'Friends' && menu.dotOn && /request/i.test(menu.sub),
    JSON.stringify(menu));

  await w(3600);
  const toastGone = await p.evaluate(() => {
    const b = document.querySelector('#friends-banner, .friends-banner');
    return !b || b.classList.contains('out') || b.offsetHeight === 0 || !document.body.contains(b);
  });
  check('Request toast disappears on its own (like the achievement popup)', toastGone);

  await p.evaluate(() => { const b = document.getElementById('pl-friends'); if (b) b.click(); });
  await p.waitForFunction(() => document.getElementById('friends-pad'), { timeout: 8000 });
  await w(300);
  const screen = await p.evaluate(() => {
    const pad = document.getElementById('friends-pad');
    const reqBox = document.getElementById('friends-requests');
    const reqs = [...document.querySelectorAll('.friends-req')].map(el => el.textContent.replace(/\s+/g, ' ').trim());
    const rows = [...document.querySelectorAll('.friends-row')].map(el => el.textContent.replace(/\s+/g, ' ').trim());
    const kids = [...pad.children].map(el => el.id || el.className);
    const reqIdx = kids.findIndex(c => c === 'friends-requests' || String(c).includes('friends-req'));
    const listIdx = kids.findIndex(c => c === 'friends-list' || String(c).includes('friends-row') || c === 'friends-empty');
    const titleIdx = kids.indexOf('friends-requests-title');
    const myCode = (document.getElementById('fr-my-code') || {}).textContent || '';
    return { reqs, rows, kids, reqIdx, listIdx, titleIdx, myCode, hasAdd: !!document.getElementById('fr-add') };
  });
  await p.screenshot({ path: path.join(DEX, 't344_friends_requests.png') });
  const reqPinned = screen.titleIdx >= 0 && (screen.listIdx < 0 || screen.titleIdx < screen.listIdx);
  check('Friends screen pins the request at the top (above the friends list)',
    screen.reqs.length >= 1 && /Loop Gremlin/i.test(screen.reqs.join(' ')) && /Accept/i.test(screen.reqs.join(' '))
      && screen.rows.some(r => /Carbon Kathy/i.test(r)) && reqPinned && /^WS-/.test(screen.myCode),
    JSON.stringify(screen));

  await p.evaluate(async () => {
    const btn = document.querySelector('[data-accept]');
    if (btn) btn.click();
  });
  await p.waitForFunction(() => {
    const reqs = document.querySelectorAll('.friends-req');
    const rows = [...document.querySelectorAll('.friends-row')].map(el => el.textContent);
    return reqs.length === 0 && rows.some(t => /Loop Gremlin/i.test(t));
  }, { timeout: 8000 });
  const afterAccept = await p.evaluate(() => ({
    reqs: document.querySelectorAll('.friends-req').length,
    rows: [...document.querySelectorAll('.friends-row')].map(el => el.textContent.replace(/\s+/g, ' ').trim()),
    dotOn: !!(document.getElementById('pl-friends-dot') && !document.getElementById('pl-friends-dot').hidden)
  }));
  check('Accept moves the request into the friends list and clears it',
    afterAccept.reqs === 0 && afterAccept.rows.some(r => /Loop Gremlin/i.test(r)) && afterAccept.rows.some(r => /Carbon Kathy/i.test(r)),
    JSON.stringify(afterAccept));

  await p.evaluate(() => {
    const req = __ws.friendsInjectRequest({ fromUid: 'uid-steele', type: 'friend' });
    const pad = document.getElementById('friends-pad');
    if (pad && pad._paint) pad._paint();
    return req && req.id;
  });
  await p.waitForFunction(() => [...document.querySelectorAll('.friends-req')].some(el => /Mr Steele/i.test(el.textContent)), { timeout: 8000 });
  await p.evaluate(() => {
    const btn = [...document.querySelectorAll('[data-decline]')].find(b => /Mr Steele/i.test(b.closest('.friends-req').textContent));
    if (btn) btn.click();
  });
  await p.waitForFunction(() => ![...document.querySelectorAll('.friends-req')].some(el => /Mr Steele/i.test(el.textContent)), { timeout: 8000 });
  const afterDecline = await p.evaluate(() => ({
    reqs: [...document.querySelectorAll('.friends-req')].map(el => el.textContent.replace(/\s+/g, ' ').trim()),
    rows: [...document.querySelectorAll('.friends-row')].map(el => el.textContent.replace(/\s+/g, ' ').trim())
  }));
  check('Decline removes the request and does not add them as a friend',
    !afterDecline.reqs.some(r => /Mr Steele/i.test(r)) && !afterDecline.rows.some(r => /Mr Steele/i.test(r)),
    JSON.stringify(afterDecline));

  await p.evaluate(() => { document.querySelectorAll('.friends-banner, .ach-banner, .toast').forEach(x => x.remove()); });
  await w(200);
  await p.evaluate(() => { const b = document.getElementById('fr-add'); if (b) b.click(); });
  await p.waitForFunction(() => document.getElementById('friends-add-modal'), { timeout: 8000 });
  await w(250);
  const add = await p.evaluate(() => {
    const m = document.getElementById('friends-add-modal');
    return { shown: !!(m && m.offsetHeight > 0), title: (m.querySelector('.ws-modal-title') || {}).textContent || '', hasInput: !!document.getElementById('fr-add-q') };
  });
  await p.screenshot({ path: path.join(DEX, 't344_friends_add.png') });
  check('Add Friend dialog opens (name or friend code)',
    add.shown && /Add Friend/i.test(add.title) && add.hasInput,
    JSON.stringify(add));

  await p.evaluate(() => { const c = document.getElementById('fr-add-cancel'); if (c) c.click(); });
  await w(200);

  const tradeRules = await p.evaluate(() => {
    const cfg = __ws.tradingConfig();
    const shiny = { id: 'd-shiny', name: 'Spark', mon: 1, shiny: true, rarity: 'rare' };
    const mythic = { id: 'd-mythic', name: 'Invertix', mon: 99, shiny: false, rarity: 'mythic' };
    const normal = { id: 'd-norm', name: 'Fuzzy Bee', mon: 5, shiny: false, rarity: 'common' };
    const pair = [shiny, mythic];
    return {
      blockShiny: cfg.blockShiny,
      blockMythic: cfg.blockMythic,
      blockLastDrone: cfg.blockLastDrone,
      canShiny: __ws.canTradeDrone(shiny, pair),
      canMythic: __ws.canTradeDrone(mythic, pair),
      reasonShiny: __ws.tradeBlockReason(shiny, pair),
      reasonMythic: __ws.tradeBlockReason(mythic, pair),
      noteShiny: __ws.tradeBlockNote(shiny, pair),
      noteMythic: __ws.tradeBlockNote(mythic, pair),
      canLast: __ws.canTradeDrone(normal, [normal]),
      reasonLast: __ws.tradeBlockReason(normal, [normal]),
      noteLast: __ws.tradeBlockNote(normal, [normal])
    };
  });
  check('TRADING config keeps blockShiny and blockMythic false (shinies and Mythics are tradable)',
    tradeRules.blockShiny === false && tradeRules.blockMythic === false && tradeRules.blockLastDrone === true,
    JSON.stringify(tradeRules));
  check('Shiny and Mythic drones are tradable and have no “can\'t be traded” note when you have more than one whoop',
    tradeRules.canShiny && tradeRules.canMythic && !tradeRules.reasonShiny && !tradeRules.reasonMythic
      && tradeRules.noteShiny === '' && tradeRules.noteMythic === '',
    JSON.stringify({ canShiny: tradeRules.canShiny, canMythic: tradeRules.canMythic, noteShiny: tradeRules.noteShiny, noteMythic: tradeRules.noteMythic }));
  check('Only the last-drone rule blocks a trade',
    tradeRules.canLast === false && tradeRules.reasonLast && tradeRules.reasonLast.code === 'last'
      && /last drone/i.test(tradeRules.noteLast),
    JSON.stringify({ canLast: tradeRules.canLast, reasonLast: tradeRules.reasonLast, noteLast: tradeRules.noteLast }));

  // Graceful fallback: no mock / no native backend — screen explains, no throw
  const Q2 = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=16`;
  await p.goto(Q2, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map, { timeout: 40000 });
  await w(800);
  const fallback = await p.evaluate(() => {
    try {
      __ws.openPilot();
      const btn = document.getElementById('pl-friends');
      if (!btn) return { ok: false, reason: 'no button' };
      __ws.openFriends();
      const offline = document.getElementById('friends-unavailable');
      return {
        ok: true,
        hasBtn: true,
        unavailable: !!(offline && offline.offsetHeight > 0),
        text: offline ? offline.textContent.trim() : '',
        noBanner: !document.querySelector('.friends-banner'),
        status: (__ws.friendsSnap && __ws.friendsSnap.status) || ''
      };
    } catch (e) { return { ok: false, reason: String(e && e.message || e) }; }
  });
  check('Without a backend, Friends opens with an unavailable message and does not crash',
    fallback.ok && fallback.hasBtn && fallback.unavailable && /not available|connection|update/i.test(fallback.text) && fallback.status === 'unavailable',
    JSON.stringify(fallback));

  check('No page errors', errs.length === 0, errs.join(' | '));

  await b.close(); srv.close();
  const f = results.filter(x => !x[1]).length;
  console.log(`\n${results.length - f}/${results.length} passed`);
  process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
