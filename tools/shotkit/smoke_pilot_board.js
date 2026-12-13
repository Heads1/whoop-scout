// Smoke (t766u): Pilot Board — button on the Friends screen, cork board of cards (profile pic, name, level, Add),
// friends skipped, expired (7+ days) cards never listed, refresh, Pin my card, and the fell-off trail:
// dot on the HUD profile pic -> Friends row in the Pilot menu -> Pilot Board button -> re-pin popup.
// Uses ?mockfriends=1 (&mockboardfell=1 = my card was pinned 8 days ago). Screenshots: SHOTS dir (default /tmp/pilot-board).
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const SHOTS = process.env.SHOTS || '/tmp/pilot-board';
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
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (info ? '  — ' + String(info).slice(0, 600) : '')); };
const pinBtn = p => p.evaluate(() => { const b = document.getElementById('board-pin'); if (!b) return null; const cs = getComputedStyle(b); return { text: b.textContent.trim(), disabled: b.disabled, grey: cs.backgroundImage === 'none' && cs.backgroundColor === 'rgb(203, 213, 225)' }; });
const POPUP = 'Oops! Your card fell off after 7 days, would you like to re-pin it?';

async function boot(b, port, extra) {
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
  const Q = 'http://127.0.0.1:' + port + '/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=16&mockfriends=1&nofriendseed=1' + extra;
  await p.goto(Q, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots && __ws.spots.length > 0, { timeout: 40000 });
  await w(1500);
  return { p, errs };
}
const dots = p => p.evaluate(() => {
  const on = id => { const d = document.getElementById(id); return !!(d && !d.hidden && d.offsetWidth > 0); };
  return { hud: on('hud-friends-dot'), pilot: on('pl-friends-dot'), board: on('fr-board-dot') };
});
async function openFriendsScreen(p) {
  await p.evaluate(() => { try { __ws.closeAll(); } catch (e) {} __ws.openFriends(); });
  await p.waitForFunction(() => document.getElementById('fr-board'), { timeout: 8000 });
  await w(400);
}
const cardsOf = p => p.evaluate(() => Array.from(document.querySelectorAll('#board-grid .pb-card')).map(c => ({
  name: (c.querySelector('.friends-name') || {}).textContent || '',
  text: c.textContent.replace(/\s+/g, ' ').trim(),
  pic: !!c.querySelector('.friends-av'),
  btns: Array.from(c.querySelectorAll('button')).map(b => b.textContent.trim())
})));

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

  // ---- A: my card fell off
  let { p, errs } = await boot(b, port, '&mockboardfell=1');
  await p.evaluate(() => { try { __ws.closeAll(); } catch (e) {} });
  await w(600);
  let d = await dots(p);
  check('Fell off: dot on the HUD profile pic', d.hud, JSON.stringify(d));
  await p.screenshot({ path: path.join(SHOTS, '04a_dot_on_profile_pic.png') });
  await p.evaluate(() => __ws.openPilot());
  await p.waitForFunction(() => document.getElementById('pl-friends'), { timeout: 8000 });
  await w(500);
  await p.evaluate(() => document.getElementById('pl-friends').scrollIntoView({ block: 'center' }));
  await w(300);
  d = await dots(p);
  check('Fell off: dot on Friends in the Pilot menu', d.pilot, JSON.stringify(d));
  const sub = await p.evaluate(() => (document.querySelector('#pl-friends small') || {}).textContent);
  check('Friends row text unchanged (no new label)', /friend/i.test(sub) && !/board|card/i.test(sub), sub);
  await p.screenshot({ path: path.join(SHOTS, '04b_dot_on_friends_list.png') });
  await openFriendsScreen(p);
  d = await dots(p);
  const btn = await p.evaluate(() => { const x = document.getElementById('fr-board'); const add = document.getElementById('fr-add'); return { label: x.firstChild.textContent.trim(), beforeAdd: !!(add && x.nextElementSibling === add) }; });
  check('Friends screen has a "Pilot Board" button above Add Friend', btn.label === 'Pilot Board' && btn.beforeAdd, JSON.stringify(btn));
  check('Fell off: dot on the Pilot Board button', d.board, JSON.stringify(d));
  await p.screenshot({ path: path.join(SHOTS, '01_friends_screen_board_button.png') });
  await p.click('#fr-board');
  await p.waitForFunction(() => document.getElementById('board-repin-modal'), { timeout: 5000 }).catch(() => {});
  const pop = await p.evaluate(() => { const m = document.getElementById('board-repin-modal'); return m ? { title: m.querySelector('.ws-modal-title').textContent.trim(), btns: Array.from(m.querySelectorAll('button')).map(x => x.textContent.trim()) } : null; });
  check('Opening the board shows the exact re-pin popup with Not now / Re-pin', pop && pop.title === POPUP && pop.btns.join('|') === 'Not now|Re-pin', JSON.stringify(pop));
  await p.waitForFunction(() => document.querySelectorAll('#board-grid .pb-card').length > 0, { timeout: 8000 }).catch(() => {});
  await w(2500);
  await p.screenshot({ path: path.join(SHOTS, '03_repin_popup.png') });
  await p.click('#board-repin-no');
  await w(400);
  d = await dots(p);
  const ack = await p.evaluate(() => !!document.getElementById('board-repin-modal'));
  check('Not now closes the popup and clears all the dots', !ack && !d.hud && !d.pilot && !d.board, JSON.stringify(d));
  await w(800);
  await p.screenshot({ path: path.join(SHOTS, '02_pilot_board.png') });
  let cards = await cardsOf(p);
  const names = cards.map(c => c.name);
  check('Board shows a batch of 6 cards', cards.length === 6, names.join(', '));
  check('Each card is only profile pic, name, level and an Add button',
    cards.every(c => c.pic && c.btns.join('|') === 'Add' && new RegExp('^' + c.name.replace(/[^A-Za-z0-9]/g, '') + 'Lv\\.\\d+Add$').test(c.text.replace(/[^A-Za-z0-9.]/g, ''))), JSON.stringify(cards[0]));
  check('Existing friend (Carbon Kathy), my own card and the 9-day-old card are never shown',
    !names.includes('Carbon Kathy') && !names.includes('Test Pilot') && !names.includes('Old News'), names.join(', '));
  const painted = await p.evaluate(() => Array.from(document.querySelectorAll('#board-grid canvas[data-draw="boardhero"]')).map(c => {
    const x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < x.length; i += 4) if (x[i] > 0) n++; return n; }));
  check('Profile pics are drawn on the cards (look-based headshots)', painted.length >= 5 && painted.every(n => n > 500), JSON.stringify(painted));
  const bar = await p.evaluate(() => ({ pin: (document.getElementById('board-pin') || {}).textContent, ref: !!document.getElementById('board-refresh'),
    extras: document.querySelectorAll('#board-pad [data-report],[data-hide],.pb-tag').length, header: (document.querySelector('#board-pad') && document.querySelector('#board-pad').parentElement.querySelector('.sub-title') || {}).textContent }));
  check('Pin my card + refresh button; no hide/report/tags', bar.pin === 'Pin my card' && bar.ref && bar.extras === 0 && bar.header === 'Pilot Board', JSON.stringify(bar));
  // refresh: new random batch, same rules
  let changed = false;
  for (let i = 0; i < 6 && !changed; i++) {
    await p.click('#board-refresh'); await w(250);
    const n2 = (await cardsOf(p)).map(c => c.name);
    if (n2.join() !== names.join()) changed = true;
    if (n2.includes('Carbon Kathy') || n2.includes('Old News')) { changed = false; break; }
  }
  check('Refresh shows a new random batch (still skipping friends/expired)', changed);
  // Add -> normal friend request
  cards = await cardsOf(p);
  const target = cards[0].name;
  await p.evaluate(() => document.querySelector('#board-grid [data-board-add]').click());
  await w(600);
  const after = await p.evaluate(() => { const b = document.querySelector('#board-grid [data-board-add]'); return { t: b.textContent, dis: b.disabled }; });
  const toastTxt = await p.evaluate(() => Array.from(document.querySelectorAll('.toast, #toast, .ws-toast')).map(t => t.textContent).join(' | '));
  check('Add sends a normal friend request (button -> Pending)', after.t === 'Pending' && after.dis, target + ' ' + JSON.stringify(after) + ' ' + toastTxt);
  check('No page errors (fell-off run)', errs.length === 0, errs.join(' | '));
  await p.close();

  // ---- B: Re-pin from the popup
  ({ p, errs } = await boot(b, port, '&mockboardfell=1'));
  await openFriendsScreen(p);
  await p.click('#fr-board');
  await p.waitForFunction(() => document.getElementById('board-repin-modal'), { timeout: 5000 }).catch(() => {});
  await p.click('#board-repin-yes');
  await w(600);
  d = await dots(p);
  check('Re-pin pins the card again and clears the dots', !d.hud && !d.pilot && !(await p.evaluate(() => !!document.getElementById('board-repin-modal'))), JSON.stringify(d));
  await p.evaluate(() => { try { __ws.closeAll(); } catch (e) {} });
  await openFriendsScreen(p);
  await p.click('#fr-board');
  await w(500);
  await w(400);
  let pb = await pinBtn(p);
  check('pt791u: Re-pin from the fell-off popup greys out and disables Pin my card', pb && pb.disabled && pb.grey && pb.text === 'Pin my card', JSON.stringify(pb));
  check('After re-pin, opening the board shows no popup', !(await p.evaluate(() => !!document.getElementById('board-repin-modal'))));
  check('No page errors (re-pin run)', errs.length === 0, errs.join(' | '));
  await p.close();

  // ---- C: never pinned (or pilot never comes back): nothing happens
  ({ p, errs } = await boot(b, port, ''));
  await p.evaluate(() => { try { __ws.closeAll(); } catch (e) {} });
  await w(500);
  d = await dots(p);
  check('Never pinned: no dot on the HUD', !d.hud, JSON.stringify(d));
  await openFriendsScreen(p);
  d = await dots(p);
  check('Never pinned: no dot on the board button', !d.board, JSON.stringify(d));
  await p.click('#fr-board');
  await w(800);
  check('Never pinned: no popup', !(await p.evaluate(() => !!document.getElementById('board-repin-modal'))));
  pb = await pinBtn(p);
  check('pt791u: Never pinned: Pin my card is green and enabled', pb && !pb.disabled && !pb.grey, JSON.stringify(pb));
  await p.click('#board-pin');
  await w(500);
  const t2 = await p.evaluate(() => document.body.textContent.includes('Card pinned'));
  check('Pin my card pins (toast "Card pinned")', t2);
  pb = await pinBtn(p);
  check('pt791u: Right after pinning, Pin my card is grey and disabled (no re-open)', pb && pb.disabled && pb.grey && pb.text === 'Pin my card', JSON.stringify(pb));
  await p.evaluate(() => { document.querySelectorAll('.toast, #toast, .ws-toast').forEach(t => t.remove()); });
  await p.evaluate(() => document.getElementById('board-pin').click());
  await w(400);
  check('pt791u: Clicking the grey button again does nothing (no Card pinned toast)', !(await p.evaluate(() => document.body.textContent.includes('Card pinned'))));
  await p.evaluate(() => { try { __ws.closeAll(); } catch (e) {} });
  await openFriendsScreen(p);
  await p.click('#fr-board');
  await w(1200);
  pb = await pinBtn(p);
  check('pt791u: Re-opening the board with an active card shows Pin my card grey and disabled', pb && pb.disabled && pb.grey, JSON.stringify(pb));
  check('No page errors (never-pinned run)', errs.length === 0, errs.join(' | '));
  await p.close();

  // ---- D: card pinned yesterday: no dot, no popup
  ({ p, errs } = await boot(b, port, '&mockboardpinned=1'));
  await openFriendsScreen(p);
  d = await dots(p);
  await p.click('#fr-board');
  await w(600);
  pb = await pinBtn(p);
  check('pt791u: Card pinned 1 day ago: Pin my card grey and disabled on open', pb && pb.disabled && pb.grey, JSON.stringify(pb));
  check('Card still up (pinned 1 day ago): no dots, no popup', !d.hud && !d.board && !(await p.evaluate(() => !!document.getElementById('board-repin-modal'))), JSON.stringify(d));
  await p.close();

  // ---- E: pt791u card fell off: Pin my card is green again; Not now keeps it green
  ({ p, errs } = await boot(b, port, '&mockboardfell=1'));
  await openFriendsScreen(p);
  await p.click('#fr-board');
  await p.waitForFunction(() => document.getElementById('board-repin-modal'), { timeout: 5000 }).catch(() => {});
  await w(800);
  pb = await pinBtn(p);
  check('pt791u: Card fell off (8 days): Pin my card is green and enabled', pb && !pb.disabled && !pb.grey, JSON.stringify(pb));
  await p.click('#board-repin-no');
  await w(400);
  pb = await pinBtn(p);
  check('pt791u: After Not now, Pin my card stays green and enabled', pb && !pb.disabled && !pb.grey, JSON.stringify(pb));
  await p.click('#board-pin');
  await w(600);
  pb = await pinBtn(p);
  check('pt791u: Re-pinning from the button greys it out right away', pb && pb.disabled && pb.grey, JSON.stringify(pb));
  check('No page errors (fell-off button run)', errs.length === 0, errs.join(' | '));
  await p.close();

  await b.close(); srv.close();
  const failed = results.filter(r => !r[1]).length;
  console.log('\n' + (results.length - failed) + '/' + results.length + ' passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.log('FAIL  crashed', e); process.exit(1); });
