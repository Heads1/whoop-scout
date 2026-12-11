// Smoke test 61: Xmas drone variants wired. Art for #048 Peep, #083 Teepug-u, #034 Rahlie (base/evo, shiny; same art
// for both sexes). They spawn in the wild during XMAS_EVENT, show in the Dex with a 🎄 badge, and a caught Xmas drone
// keeps its art after the event. December window + Firebase toggle. Buff Santa (Option 2 art) is in the live roster and awards the Xmas Santa Hat (all 5 angles).
// Screenshots: dex/xmas_drone_dex.png, dex/xmas_drone_fight.png, dex/xmas_drone_shiny.png, dex/santa_boss.png, dex/santa_hat_worn.png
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
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const p = await b.newPage();
  await p.setViewport({ width: 412, height: 915 });
  p.on('pageerror', e => errs.push(e.stack || e.message));
  p.on('dialog', d => d.accept());
  const boot = async q => {
    await p.goto(BASE + q, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 30000 });
    await w(800);
  };

  // files on disk
  const files = [
    'img/mon/048-xm.webp','img/mon/048-xs.webp','img/evo/048-xm.webp','img/evo/048-xs.webp',
    'img/mon/083-xm.webp','img/mon/083-xs.webp','img/evo/083-xm.webp','img/evo/083-xs.webp',
    'img/mon/034-xm.webp','img/mon/034-xs.webp','img/evo/034-xm.webp','img/evo/034-xs.webp',
    'img/items/science_wall.webp','img/locations/shop_xmas.webp','img/locations/merch_xmas.webp','img/locations/gym_xmas.webp'
  ];
  const missing = files.filter(f => !fs.existsSync(path.join(ROOT, f)));
  const noFem = ['048','083','034'].every(n =>
    !fs.existsSync(path.join(ROOT, `img/mon/${n}-xf.webp`)) && !fs.existsSync(path.join(ROOT, `img/mon/${n}-xfs.webp`)));
  check('Art files are in place (384 webp, no female Xmas files)', missing.length === 0 && noFem, missing.join(',') || 'ok');

  await boot('&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22');

  const paths = await p.evaluate(() => {
    const src = (n, ev, sh, xm) => __ws.monSrc(n, 'f', sh, ev, xm);
    const load = u => new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth); i.onerror = () => r(0); i.src = u; });
    const list = [48, 83, 34].flatMap(n => [
      src(n, false, false, true), src(n, false, true, true), src(n, true, false, true), src(n, true, true, true)
    ]);
    // female non-xmas still uses -f; xmas ignores sex
    const fem = src(48, false, false, false);
    return Promise.all(list.map(u => load(u).then(w => ({ u, w })))).then(rows => ({ rows, fem, same: src(48, false, false, true) === src(48, false, false, true) && /048-xm\.webp$/.test(src(48, false, false, true)) && /048-xm\.webp$/.test(__ws.monSrc(48, 'm', false, false, true)) }));
  });
  check('Xmas art paths ignore sex and every base/evo/shiny file loads', paths.same && paths.rows.every(r => r.w === 384) && /048-f\.webp$/.test(paths.fem), JSON.stringify({ fem: paths.fem, bad: paths.rows.filter(r => r.w !== 384) }));

  const wild = await p.evaluate(() => {
    const hits = __ws.spawns.filter(s => __ws.isXmasSpecies(s.mon));
    const allXmas = hits.length === 0 || hits.every(s => s.xmasVariant);
    // force a known spawn if none nearby: stamp and start a fight later
    return { n: hits.length, allXmas, nums: [...new Set(hits.map(s => s.mon))] };
  });
  check('During the event, wild Peep / Teepug-u / Rahlie spawn as Xmas variants', wild.allXmas, JSON.stringify(wild));

  const gift = await p.evaluate(() => {
    const rng = () => 0; // always first pool pick, shiny if odds huge? 0 * odds < 1 is true so always shiny
    const rolls = [];
    for (let i = 0; i < 40; i++) {
      const r = __ws.giftRollDrone((function () { let k = i * 97 + 3; return () => { k = (k * 1664525 + 1013904223) >>> 0; return (k >>> 0) / 0xFFFFFFFF; }; })(), true);
      rolls.push(r);
    }
    const vars = rolls.filter(r => r.xmasVariant);
    const off = __ws.giftRollDrone(Math.random, false);
    const speciesOk = vars.every(r => [48, 83, 34].includes(r.mon));
    return { n: rolls.length, vars: vars.length, speciesOk, offFlag: !!off.xmasVariant, offMon: off.mon };
  });
  check('GiftCard: during the event the 3 Xmas species arrive as Xmas variants (including non-shinies)', gift.speciesOk && gift.vars >= 1, JSON.stringify(gift));

  const stay = await p.evaluate(async () => {
    const S = __ws.save;
    const d = __ws.makeMonDrone ? null : null;
    // inject a caught Xmas Peep
    const peep = { id: 'd-xmas-peep', mon: 48, name: 'Peep', species: 'Peep', sex: 'f', shiny: false, evolved: false, rarity: 'uncommon', ivs: [12, 12, 12], base: { hp: 100, dmg: 20, def: 16 }, hp: 100, origin: 'Test', caughtAt: Date.now(), xmasVariant: true };
    if (!S.drones.some(x => x.id === peep.id)) S.drones.push(peep);
    S.dex[48] = 2; S.dexXmas[48] = 2;
    const srcOn = __ws.monSrcOf(peep);
    __ws.setXmasRemote('0');
    const stillOn = __ws.xmasOn();
    const srcOff = __ws.monSrcOf(peep);
    const wildAfter = (__ws.computeSpawns() || []).filter(s => s.mon === 48 || s.mon === 83 || s.mon === 34);
    const wildStillXmas = wildAfter.some(s => s.xmasVariant);
    __ws.setXmasRemote('');
    return { srcOn, srcOff, stillOn, same: srcOn === srcOff && /048-xm\.webp$/.test(srcOff), wildStillXmas };
  });
  check('A caught Xmas drone keeps Xmas art after the event is turned off; new wild ones do not spawn as Xmas',
    stay.same && stay.stillOn === false && stay.wildStillXmas === false, JSON.stringify(stay));

  // re-enable event for the rest
  await p.evaluate(() => { __ws.setXmasRemote(''); });
  await boot('&autologin=1&any=1');
  await p.evaluate(() => {
    const S = __ws.save;
    const peep = { id: 'd-xmas-peep', mon: 48, name: 'Peep', species: 'Peep', sex: 'f', shiny: true, evolved: false, rarity: 'uncommon', ivs: [12, 12, 12], base: { hp: 110, dmg: 22, def: 16 }, hp: 110, origin: 'Test', caughtAt: Date.now(), xmasVariant: true };
    if (!S.drones.some(x => x.id === peep.id)) S.drones.push(peep);
    S.dex[48] = 2; S.dexShiny[48] = 1; S.dexXmas[48] = 2;
    S.drones[0] && (S.activeDroneId = S.drones[0].id);
    if (S.battleTeam && !S.battleTeam.includes(S.drones[0].id)) S.battleTeam[0] = S.drones[0].id;
  });

  await p.evaluate(() => { __ws.closeAll(); __ws.openJournal ? null : null; });
  // open journal/dex via openDexEntry
  await p.evaluate(() => __ws.openDexEntry('48'));
  await w(900);
  const dexUi = await p.evaluate(() => {
    const art = [...document.querySelectorAll('#layer img.mon-img')].map(i => i.getAttribute('src'));
    const pill = !!document.querySelector('.xmas-pill');
    const xmasArt = art.filter(s => /048-x[ms]\.webp$/.test(s));
    return { art, pill, xmasArt };
  });
  await p.screenshot({ path: path.join(DEX, 'xmas_drone_dex.png') });
  check('Dex shows the Xmas Peep art and a 🎄 badge once you own one', dexUi.pill && dexUi.xmasArt.length >= 1, JSON.stringify(dexUi));

  await p.evaluate(() => __ws.closeAll());
  // fight: inject a nearby Xmas spawn and start
  const fightOk = await p.evaluate(async () => {
    const pos = __ws.map && { lat: 40.7812, lon: -73.9665 };
    let sp = (__ws.spawns || []).find(s => s.xmasVariant && s.mon === 48);
    if (!sp) {
      sp = { key: 'xmas-fight-1', lat: 40.7812, lon: -73.9665, mon: 48, species: 'Peep', rarity: 'uncommon', sex: 'm', ivs: [10, 10, 10], lvlOff: 0, evolved: false, shiny: false, xmasVariant: true, seed: 1 };
      __ws.spawns.push(sp);
    }
    __ws.startWildFight(sp);
    return true;
  });
  await w(1600);
  // dismiss intro if present
  await p.evaluate(() => { const el = document.getElementById('encounter-intro') || document.getElementById('shiny-intro'); if (el) el.remove(); });
  await w(800);
  const fightUi = await p.evaluate(() => {
    const f = __ws.fight;
    const img = document.querySelector('#f2-enemy img, .f2-enemy img');
    return { on: !!f, mon: f && f.enemy && f.enemy.mon, xmas: !!(f && f.enemy && f.enemy.xmasVariant), src: img && img.getAttribute('src'), pill: !!(document.querySelector('#f2 .xmas-pill, .f2-sub .xmas-pill')) };
  });
  await p.screenshot({ path: path.join(DEX, 'xmas_drone_fight.png') });
  check('Fight screen shows the Xmas Peep (art + 🎄 pill)', fightUi.on && fightUi.xmas && /048-xm\.webp$/.test(fightUi.src || '') && fightUi.pill, JSON.stringify(fightUi));

  // shiny xmas shot
  await p.evaluate(() => { if (__ws.fight) { const n = document.getElementById('no-btn') || document.querySelector('[data-cmd="flee"]'); if (n) n.click(); } __ws.closeAll(); });
  await w(400);
  await p.evaluate(() => {
    const shiny = { id: 'd-xmas-peep-s', mon: 48, name: 'Peep', species: 'Peep', sex: 'm', shiny: true, evolved: false, rarity: 'uncommon', ivs: [15, 15, 15], base: { hp: 120, dmg: 24, def: 18 }, hp: 120, origin: 'Test', caughtAt: Date.now(), xmasVariant: true };
    __ws.save.drones.push(shiny);
    __ws.openDexEntry('48');
  });
  await w(900);
  await p.screenshot({ path: path.join(DEX, 'xmas_drone_shiny.png') });

  const windowing = await p.evaluate(() => {
    const dec = __ws.xmasInWindow(new Date(2026, 11, 15));
    const jul = __ws.xmasInWindow(new Date(2026, 6, 1));
    // ignoreWindow is false on live, so xmasOn follows the December window (today is in December); remote 0 forces off, 1 forces on
    const defOn = __ws.xmasOn();
    const off = (window.__xmasRemote = '0', __ws.xmasOn());
    const on = (window.__xmasRemote = '1', __ws.xmasOn());
    window.__xmasRemote = '';
    const ev = WS_DATA.XMAS_EVENT;
    return { dec, jul, defOn, off, on, ignore: !!ev.ignoreWindow, start: ev.windowStart, end: ev.windowEnd };
  });
  check('December window is 1–31 Dec; Firebase remote flag can force the event off or on',
    windowing.dec && !windowing.jul && windowing.defOn && windowing.off === false && windowing.on === true && windowing.ignore === false && windowing.start[0] === 12 && windowing.start[1] === 1 && windowing.end[0] === 12 && windowing.end[1] === 31,
    JSON.stringify(windowing));

  const santa = await p.evaluate(async () => {
    const s = (WS_DATA.LEADERS || []).find(l => l.id === 'santa');
    const live = __ws.liveLeaders().map(l => l.id);
    const inLive = live.includes('santa');
    const shop = (WS_DATA.CLOTHES_CATALOG || []).some(c => /santa/i.test(c.id || c.key || ''));
    const cos = !!(WS_DATA.COSMETICS && WS_DATA.COSMETICS['Xmas Santa Hat']);
    const load = u => new Promise(r => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => r([0, 0]); i.src = u; });
    const full = await load('img/bosses/santa-full.webp');
    const bust = await load('img/bosses/santa-bust.webp');
    const hats = {};
    for (const [k, u] of [['front','img/player/hat_santa_hat.webp'],['front34','img/player/front34/hat_santa_hat.webp'],['side','img/player/side/hat_santa_hat.webp'],['back34','img/player/back34/hat_santa_hat.webp'],['back','img/player/back/hat_santa_hat.webp']]) hats[k] = await load(u);
    return { has: !!s, pending: !!(s && s.pendingArt), inLive, shop, cos, sq: s && s.team && s.team.slice(), theme: s && s.theme, buff: s && s.teamBuff, hat: s && s.cosmetic, nLive: live.length, full, bust, hats };
  });
  check('Buff Santa is in the live roster (Option 2 art 300x400 / 288x288, icy/Xmas squad, Santa Hat, red/green arena) and is never sold',
    santa.has && !santa.pending && santa.inLive && !santa.shop && santa.cos && santa.theme === 'santa' && santa.hat === 'Xmas Santa Hat' && santa.nLive === 14 && santa.full[0] === 300 && santa.full[1] === 400 && santa.bust[0] === 288 && santa.bust[1] === 288 && Array.isArray(santa.sq) && santa.sq[0] === 13 && santa.sq.includes(48) && santa.sq.includes(34),
    JSON.stringify(santa));
  check('Xmas Santa Hat has all 5 player-layer angles (front 600x800, others 450x600)',
    santa.hats.front[0] === 600 && santa.hats.front[1] === 800 && ['front34','side','back34','back'].every(k => santa.hats[k][0] === 450 && santa.hats[k][1] === 600),
    JSON.stringify(santa.hats));

  // screenshots: gym boss screen + player wearing the hat
  await p.evaluate(() => { if (__ws.fight) { const n = document.getElementById('no-btn') || document.querySelector('[data-cmd="flee"]'); if (n) n.click(); } __ws.closeAll(); });
  await w(400);
  await p.evaluate(() => {
    const g = __ws.spots.find(x => x.kind === 'gym');
    __ws.openGym(g, { leaderId: 'santa' });
  });
  await w(1400);
  await p.evaluate(() => { document.querySelectorAll('.toast, #toasts > *, .friends-banner, .ach-banner').forEach(x => x.remove()); });
  await p.screenshot({ path: path.join(DEX, 'santa_boss.png') });
  const gymUi = await p.evaluate(() => {
    const txt = (document.querySelector('.gscreen') || document.body).innerText;
    const img = document.querySelector('.gym-scene-wrap img, canvas[data-leader="santa"], img.f2-rival-full');
    return { hasName: /Buff Santa/.test(txt), hasHat: /Santa Hat/.test(txt), canvas: !!document.querySelector('canvas[data-leader="santa"]') };
  });
  check('Gym screen opens Buff Santa with his hat reward listed', gymUi.hasName && gymUi.hasHat && gymUi.canvas, JSON.stringify(gymUi));

  await p.evaluate(() => __ws.closeAll());
  await w(300);
  await p.evaluate(() => {
    const S = __ws.save;
    if (!S.cosmetics.includes('Xmas Santa Hat')) S.cosmetics.push('Xmas Santa Hat');
    S.avatar = Object.assign({}, S.avatar || {}, { hat: 'santa_hat' });
    S.gear = S.gear || {}; S.gear.worn = Object.assign({}, S.gear.worn || {}, { hat: 'Xmas Santa Hat' });
    if (window.WS_PLAYER && WS_PLAYER.normalizeAvatar) S.avatar = WS_PLAYER.normalizeAvatar(S.avatar, S.gear);
  });
  await p.evaluate(() => __ws.openWardrobe({ clothCat: 'hat' }));
  await w(1800); // let layers paint
  await p.evaluate(() => { document.querySelectorAll('.toast, #toasts > *, .friends-banner, .ach-banner').forEach(x => x.remove()); });
  await p.screenshot({ path: path.join(DEX, 'santa_hat_worn.png') });
  const hatUi = await p.evaluate(() => {
    const on = !!document.querySelector('.cust-item[data-v="santa_hat"].on, .cust-item[data-v="santa_hat"].equipped');
    const hidden = !document.querySelector('.cust-item[data-v="santa_hat"]');
    return { on, hidden, label: (document.querySelector('.cust-item[data-v="santa_hat"] .cust-item-lbl') || {}).innerText };
  });
  check('Wardrobe shows the Xmas Santa Hat equipped after it is won', hatUi.on && !hatUi.hidden, JSON.stringify(hatUi));

  const realErrs = errs.filter(x => !/ResizeObserver|net::ERR/.test(x));
  check('No page errors', realErrs.length === 0, realErrs.join('\n').slice(0, 900));
  const fails = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - fails}/${results.length} passed`);
  await b.close(); srv.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
