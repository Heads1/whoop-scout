// Smoke test 60: Xmas weekend update, part 3. C Night mode (toggle, saved on the phone, default off, art untouched) with
// before/after screenshots dex/nightmode_<screen>_{off,on}.png; A daily friend presents; F duplicate friend requests;
// K Evolved sort; #16 any-distance stays in Settings for everyone and the saved value is kept; XP save fix.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const DEX = path.resolve(__dirname, '../../dex');
fs.mkdirSync(DEX, { recursive: true });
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
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + String(info).slice(0, 900) : ''}`); };

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&mockfriends=1`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const ctx = await b.createBrowserContext();
  let p = await ctx.newPage();
  await p.setViewport({ width: 412, height: 915 });
  p.on('pageerror', e => errs.push(e.stack || e.message));
  p.on('dialog', d => d.accept());
  const boot = async q => {
    await p.goto(BASE + q, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 30000 });
    await w(1200);
  };
  const clean = () => p.evaluate(() => { document.querySelectorAll('.toast, #toasts > *, .friends-banner, .ach-banner').forEach(x => x.remove()); });
  await boot('&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22');
  await p.evaluate(() => {
    document.querySelectorAll('.layer-item').forEach(x => x.remove()); __ws.closeAll();
    const S = __ws.save; S.bux = 5000; S.items.glue = 3; S.items.giftcard = 2; S.items.sciencewall = 1;
    for (let i = 0; i < 4; i++) S.drones.push(Object.assign({}, S.drones[0], { id: 'd-n' + i, mon: [5, 9, 12, 20][i], name: 'N' + i, starter: false, origin: 'Test', evolved: i === 1, hp: 30 + i * 20 }));
  });

  // ---------------------------------------------------------------- C. night mode
  const c0 = await p.evaluate(() => ({ on: __ws.nightModeOn(), cls: document.documentElement.classList.contains('ws-night') }));
  check('C0. Night mode is off by default', !c0.on && !c0.cls, JSON.stringify(c0));
  const screens = {
    map: async () => {},
    settings: async () => { await p.evaluate(() => __ws.openSettings()); },
    itembag: async () => { await p.evaluate(() => __ws.openItemBag('map')); },
    dronebag: async () => { await p.evaluate(() => __ws.openDroneBag()); },
    shop: async () => { await p.evaluate(() => { const s = __ws.spots.find(x => x.kind === 'shop' || x.kind === 'merch'); __ws.openShop(s); }); },
    friends: async () => { await p.evaluate(() => __ws.openFriends && __ws.openFriends()); },
    fight: async () => { await p.evaluate(() => { __ws.save.recentPilots = []; const sp = Object.assign({}, __ws.spawns[0], { key: 'nm-' + Math.random(), seed: 'nm-1' }); __ws.startWildFight(sp); }); await w(1200); },
    win: async () => { await p.evaluate(() => { __ws.save.recentPilots = []; const sp = Object.assign({}, __ws.spawns[0], { key: 'nw-' + Math.random(), seed: 'nw-1' }); __ws.startWildFight(sp); }); await w(1200); await p.evaluate(() => { if (__ws.fight) { __ws.fight.enemy.hp = 0; __ws.winFight(); } }); await w(1400); }
  };
  const shoot = async (mode) => {
    for (const [name, open] of Object.entries(screens)) {
      await p.evaluate(() => { __ws.closeAll(); }); await w(300);
      if (name === 'win' || name === 'fight') await p.evaluate(() => { if (__ws.fight) { __ws.fight.over = true; } __ws.closeAll(); });
      await open(); await w(900); await clean();
      await p.screenshot({ path: path.join(DEX, `nightmode_${name}_${mode}.png`) });
    }
    await p.evaluate(() => { if (__ws.fight) { const n = document.getElementById('no-btn'); if (n) n.click(); } }); await w(500);
    await p.evaluate(() => { const n = document.getElementById('af-done'); if (n) n.click(); __ws.closeAll(); }); await w(300);
  };
  await shoot('off');
  // turn it on from Settings
  await p.evaluate(() => __ws.openSettings()); await w(700);
  const hasRow = await p.evaluate(() => !!document.getElementById('st-night'));
  await p.evaluate(() => document.getElementById('st-night').click()); await w(300);
  const c1 = await p.evaluate(() => ({ on: __ws.nightModeOn(), cls: document.documentElement.classList.contains('ws-night'), stored: localStorage.getItem('whoopscout.nightMode'), btnOn: document.getElementById('st-night').classList.contains('on') }));
  check('C1. Settings has a Night mode toggle; tapping it turns night mode on and saves it on the phone', hasRow && c1.on && c1.cls && c1.stored === '1' && c1.btnOn, JSON.stringify(c1));
  await p.evaluate(() => __ws.closeAll());
  await shoot('on');
  const c2 = await p.evaluate(async () => {
    __ws.openDroneBag(); await new Promise(r => setTimeout(r, 700));
    const layer = getComputedStyle(document.getElementById('layer')).filter;
    const img = document.querySelector('#layer .mon-img');
    const imgF = img ? getComputedStyle(img).filter : '';
    const hud = getComputedStyle(document.getElementById('hud')).filter;
    const map = getComputedStyle(document.getElementById('map')).filter;
    const card = document.querySelector('#layer .sub-header, #layer .card');
    __ws.closeAll();
    return { layer, imgF, hud, map };
  });
  check('C2. Screens/HUD are inverted to a dark palette, drone art inside is inverted back (untouched), the map is left alone',
    /invert/.test(c2.layer) && /invert/.test(c2.hud) && /drop-shadow.*invert|invert/.test(c2.imgF) && (c2.map === 'none' || !/invert/.test(c2.map)), JSON.stringify(c2));
  await boot('&autologin=1&any=1');
  const c3 = await p.evaluate(() => ({ on: __ws.nightModeOn(), cls: document.documentElement.classList.contains('ws-night') }));
  check('C3. Night mode stays on after a restart', c3.on && c3.cls, JSON.stringify(c3));
  await p.evaluate(() => __ws.setNightMode(false));
  const c4 = await p.evaluate(() => document.documentElement.classList.contains('ws-night'));
  check('C4. Turning it off restores the normal look', !c4);

  // ---------------------------------------------------------------- XP save fix
  const xp = await p.evaluate(() => { const before = JSON.parse(localStorage.getItem('whoopscout.save.v1.mock-uid-123')).xp; __ws.gainXp(7); const after = JSON.parse(localStorage.getItem('whoopscout.save.v1.mock-uid-123')); return { before, after: after.xp, lvl: after.level, mem: __ws.save.xp }; });
  check('XP. gainXp saves right away (phone copy has the new XP)', xp.after === xp.mem && xp.after !== xp.before, JSON.stringify(xp));

  // ---------------------------------------------------------------- #16 any-distance stays in Settings for everyone; saved value is kept
  await p.evaluateOnNewDocument(() => { window.WS_CHANNEL = 'prod'; });   // player build channel
  // Earlier boots used ?any=1, so the save already has anyDistance=true. Reload without ?any=1 and it must stay on.
  await boot('&autologin=1');
  const t16 = await p.evaluate(async () => {
    __ws.openSettings();
    await new Promise(r => setTimeout(r, 600));
    const btn = document.getElementById('st-any');
    const r = {
      row: !!document.getElementById('st-any-row'),
      desc: !!(document.getElementById('st-any-desc')),
      any: !!__ws.save.settings.anyDistance,
      on: !!(btn && btn.classList.contains('on')),
      channel: window.WS_CHANNEL
    };
    __ws.closeAll();
    return r;
  });
  check('#16. Tap anything at any distance is in Settings on a player build, and the saved on-value is kept after a reload without ?any=1', t16.row && t16.desc && t16.any && t16.on, JSON.stringify(t16));

  // ---------------------------------------------------------------- K. Evolved sort
  await p.close(); p = await ctx.newPage(); await p.setViewport({ width: 412, height: 915 });
  p.on('pageerror', e => errs.push(e.stack || e.message)); p.on('dialog', d => d.accept());
  await boot('&autologin=1&any=1');
  const k = await p.evaluate(() => {
    const S = __ws.save;
    const list = __ws.sortDrones(S.drones.slice(), 'evolved');
    const modes = !!document; S.settings.droneSort = 'evolved'; __ws.persist && __ws.persist();
    return { n: list.length, allEvo: list.every(d => d.evolved), evoCount: S.drones.filter(d => d.evolved).length };
  });
  check('K. "Evolved" sort shows only evolved drones', k.n === k.evoCount && k.allEvo && k.n >= 1, JSON.stringify(k));

  // ---------------------------------------------------------------- A. daily presents
  await p.waitForFunction(() => __ws.friendsSnap && __ws.friendsSnap.status === 'ready', { timeout: 15000 });
  await p.evaluate(() => __ws.openFriends()); await w(900); await clean();
  const a0 = await p.evaluate(() => { const b = document.querySelector('.friend-present-btn'); const row = b && b.closest('.friends-row'); return { has: !!b, txt: b && b.innerText, before: !!(b && row && row.querySelector('.friends-actions') && (b.compareDocumentPosition(row.querySelector('.friends-actions')) & Node.DOCUMENT_POSITION_FOLLOWING)) }; });
  await p.evaluate(() => document.querySelector('.friend-present-btn').click()); await w(1200);
  const a1 = await p.evaluate(() => { const b = document.querySelector('.friend-present-btn'); return { txt: b && b.innerText, cooling: b && b.classList.contains('cooling') }; });
  await p.screenshot({ path: path.join(DEX, 'friend_present_btn.png') });
  check('A1. Each friend has a 🎁 present button left of Trade/Remove; sending one starts its 24 h cooldown', a0.has && a0.before && a1.cooling && /\d/.test(a1.txt || ''), JSON.stringify({ a0, a1 }));
  await p.evaluate(() => __ws.closeAll());
  const a2 = await p.evaluate(async () => {
    const bux0 = __ws.save.bux;
    __ws.friendsApi.injectPresent('uid-kathy', 'pr-test-1');
    await new Promise(r => setTimeout(r, 1500));
    const bux1 = __ws.save.bux;
    __ws.friendsApi.injectPresent('uid-kathy', 'pr-test-1');   // same id again: never paid twice
    await new Promise(r => setTimeout(r, 1200));
    return { gain: bux1 - bux0, again: __ws.save.bux - bux1, got: __ws.save.journal.presentsReceived || 0 };
  });
  const cfg = await p.evaluate(() => WS_DATA.FRIEND_PRESENT.bux);
  check('A2. A present from a friend pays $H in range plus items, once per present', a2.gain >= cfg[0] && a2.gain <= cfg[1] && a2.again === 0 && a2.got === 1, JSON.stringify({ a2, cfg }));

  // ---------------------------------------------------------------- F. duplicate friend requests
  const f = await p.evaluate(async () => {
    __ws.friendsApi.injectRequest({ fromUid: 'uid-loop', id: 'req-loop-1' });
    const r = await __ws.friendsApi.sendRequest('LoopGremlin');
    const r2 = await __ws.friendsApi.sendRequest('MrSteele');
    const r3 = await __ws.friendsApi.sendRequest('MrSteele');
    return { accepted: !!r.accepted, friends: (__ws.friendsApi.snapshot().friends || []).some(x => x.uid === 'uid-loop'), r2: r2.ok, r3: r3.ok, msg: r3.message };
  });
  check('F. Asking a pilot who already asked you makes you friends; a second request to the same pilot is refused', f.accepted && f.friends && f.r2 && !f.r3 && /already sent/.test(f.msg || ''), JSON.stringify(f));

  // ---------------------------------------------------------------- H. Santa Hat cosmetic (boss-only, hidden until won)
  const h = await p.evaluate(async () => {
    const P = WS_PLAYER, S = __ws.save;
    const hat = P.HATS.find(x => x.id === 'santa_hat');
    const inShop = WS_DATA.CLOTHES_CATALOG.some(c => /santa/i.test(c.id || ''));
    const grid = async () => { __ws.openWardrobe({ clothCat: 'hat' }); await new Promise(r => setTimeout(r, 700)); const has = !!document.querySelector('.cust-item[data-v="santa_hat"]'); __ws.closeAll(); return has; };
    const hiddenBefore = !(await grid());
    S.cosmetics.push('Xmas Santa Hat');
    const shownAfter = await grid();
    const layers = P.listLayers(Object.assign(P.defaultAvatar(S.gear), { hat: 'santa_hat' }), { worn: { hat: 'Xmas Santa Hat' } }, 'front34').map(l => l.key);
    S.cosmetics = S.cosmetics.filter(c => c !== 'Xmas Santa Hat');
    const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth); i.onerror = () => r(0); i.src = 'img/player/front34/hat_santa_hat.webp'; });
    const icon = await new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth); i.onerror = () => r(0); i.src = 'img/items/clothing/hat_santa_hat.webp'; });
    return { hat: !!hat && hat.cosmetic, inShop, hiddenBefore, shownAfter, layer: layers.find(k => /santa/.test(k)), img, icon };
  });
  check('H. Xmas Santa Hat cosmetic exists, never in shops, hidden in the wardrobe until won, front-3/4 art and icon load',
    h.hat === 'Xmas Santa Hat' && !h.inShop && h.hiddenBefore && h.shownAfter && h.layer === 'front34/hat_santa_hat' && h.img > 0 && h.icon > 0, JSON.stringify(h));

  const realErrs = errs.filter(x => !/ResizeObserver|net::ERR/.test(x));
  check('No page errors', realErrs.length === 0, realErrs.join('\n').slice(0, 900));
  const fails = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - fails}/${results.length} passed`);
  await b.close(); srv.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
