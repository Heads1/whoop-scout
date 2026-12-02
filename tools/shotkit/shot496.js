// t496: trade picker before/after, A-Z sort by letter+HP, heal picker. BEFORE=1 serves the pre-change game.js.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web'), DEX = path.resolve(__dirname, '../../dex');
const BEFORE = !!process.env.BEFORE;
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  let f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (BEFORE && u === '/js/game.js') f = '/tmp/game.js.pre496';
  if (!f.startsWith(ROOT) && f !== '/tmp/game.js.pre496') { s.writeHead(404); s.end(); return; }
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
function seed() {
  const s = __ws.save;
  const mk = (id, mon, name, hpFrac, extra) => { const d = Object.assign({ id, mon, name, species: name, sex: 'm', shiny: false, evolved: false, rarity: 'uncommon', ivs: [8, 9, 7], base: { hp: 100, dmg: 20, def: 14 }, hp: 1, origin: 'Test', caughtAt: Date.now() - 1000, caughtPlace: 'Hangar' }, extra || {}); d._f = hpFrac; return d; };
  const list = [
    mk('a-lo', 5, 'Axle Pup', 0.2), mk('b-1', 6, 'Bolt Bee', 0.9), mk('a-hi', 7, 'Alloy Ape', 1), mk('a-mid', 8, 'Arc Ant', 0.6),
    mk('b-2', 9, 'Buzz Bat', 0.4), mk('a-zero', 10, 'Atom Asp', 0), mk('c-1', 11, 'Coil Cat', 0.75), mk('a-mid2', 12, 'Aero Auk', 0.6),
    mk('b-3', 13, 'Beep Boa', 1), mk('c-2', 14, 'Chip Crab', 0.5), mk('cano-hi', 17, 'Canopog', 0.97), mk('cine', 18, 'Cinepuff', 1), mk('cano-lo', 19, 'Canopog', 0), mk('cano-mid', 20, 'Canopog', 0.5), mk('d-team', 15, 'Drift Dog', 1), mk('d-lock', 16, 'Dive Duck', 0.8)
  ];
  list.forEach(d => { if (!s.drones.some(x => x.id === d.id)) s.drones.push(d); });
  s.droneBag.cap = Math.max(s.droneBag.cap || 0, 100);
  s.battleTeam = [s.activeDroneId, 'd-team'].filter(Boolean);
  s.droneBag.owned = true;
  return list.length;
}
function fixHp() { for (const d of __ws.save.drones) if (d._f !== undefined) { const m = __ws.droneStats(d).maxHp; d.hp = Math.round(m * d._f); delete d._f; } __ws.setDroneLocked(__ws.save.drones.find(d => d.id === 'd-lock'), true); }
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const Q = `http://127.0.0.1:${srv.address().port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22&mockfriends=1`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.setViewport({ width: 412, height: 915 });
  await p.goto(Q, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots && __ws.spots.length > 0, { timeout: 40000 });
  await p.waitForFunction(() => __ws.friendsApi && __ws.friendsSnap && __ws.friendsSnap.status === 'ready', { timeout: 15000 });
  await p.evaluate(seed); await p.evaluate(fixHp);
  const clean = () => p.evaluate(() => document.querySelectorAll('.friends-banner, .ach-banner, .toast, #toasts > *').forEach(x => x.remove()));
  const tag = BEFORE ? 'before' : 'after';
  // trade reply picker
  await p.evaluate(() => { __ws.closeAll(); const req = __ws.friendsInjectTradeRequest({ fromUid: 'uid-loop' }); const f = __ws.friendsSnap.friends.find(x => /Loop/.test(x.name)) || __ws.friendsSnap.friends[0]; __ws.openTradePicker({ mode: 'accept', friend: f, request: req, incoming: req.payload.drone }); });
  await w(900); await clean();
  await p.screenshot({ path: path.join(DEX, `t496_trade_picker_${tag}.png`) });
  // offer picker
  await p.evaluate(() => { __ws.closeAll(); const f = __ws.friendsSnap.friends.find(x => /Kathy/.test(x.name)); __ws.openTradePicker({ mode: 'offer', friend: f }); });
  await w(900); await clean();
  await p.screenshot({ path: path.join(DEX, `t496_trade_offer_${tag}.png`) });
  if (!BEFORE) {
    // sorted bag
    await p.evaluate(() => { __ws.closeAll(); __ws.save.settings.droneSort = 'az'; __ws.openDroneBag(); });
    await w(900); await clean();
    console.log('AZ order:', JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('#db-grid .drone-tile')].map(t => (t.querySelector('.dt-name-tx') || {}).textContent + ' ' + (t.querySelector('.dt-hp-txt') || {}).textContent))));
    await p.screenshot({ path: path.join(DEX, 't496_sorted_bag_az.png') });
    // heal picker (iron) with some hurt drones
    await p.evaluate(() => { __ws.closeAll(); __ws.save.items.iron = 3; __ws.save.items.glue = 3; __ws.openDroneBag('iron'); });
    await w(900); await clean();
    console.log('HEAL list:', JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('#db-grid .drone-tile')].map(t => (t.querySelector('.dt-name-tx') || {}).textContent + ' ' + (t.querySelector('.dt-hp-txt') || {}).textContent))));
    await p.screenshot({ path: path.join(DEX, 't496_heal_picker.png') });
    // all healed -> empty state
    await p.evaluate(() => { for (const d of __ws.save.drones) __ws.save.drones.forEach(x => { x.hp = __ws.droneStats(x).maxHp; }); __ws.closeAll(); __ws.save.items.iron = 3; __ws.openDroneBag('iron'); });
    await w(700);
    await p.screenshot({ path: path.join(DEX, 't496_heal_picker_empty.png') });
    const e = await p.evaluate(() => { const before = __ws.save.items.iron; __ws.closeAll(); __ws.openItemBag && __ws.openItemBag(); return { iron: before }; });
    console.log('iron kept', e);
  }
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
