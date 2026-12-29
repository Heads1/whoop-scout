// Smoke test 46 (t342u): first-run Robot Lady welcome + Beginner Bundle.
// Shows once, grants the bundle exactly once (105-slot bag, 1 LiPo, 2 E6000, 1 iron, 1 Beacon),
// existing saves are migrated so they do not receive it, beginner cap is not snapped up to 143.
// Screenshots: dex/t342_welcome.png, dex/t342_bundle.png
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
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + String(info).slice(0, 600) : ''}`); };
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const base = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915 });

  await p.goto(base + '&welcome=1', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && document.getElementById('welcome-screen'), { timeout: 40000 });
  await p.waitForFunction(() => {
    const img = document.querySelector('#welcome-screen .wl-lady, #welcome-screen .rl-portrait');
    return img && img.complete && img.naturalWidth > 0;
  }, { timeout: 15000 });
  await w(400);

  const welcome = await p.evaluate(() => {
    const el = document.getElementById('welcome-screen');
    const btn = document.getElementById('wl-claim');
    const lady = document.querySelector('#welcome-screen .wl-lady, #welcome-screen .rl-portrait');
    const items = { ...(__ws.save.items || {}) };
    return {
      visible: !!(el && el.offsetHeight > 0),
      title: (el.querySelector('.wl-title') || {}).textContent || '',
      lines: [...el.querySelectorAll('.wl-line')].map(x => x.textContent.trim()),
      btn: btn ? btn.textContent.trim() : '',
      lady: lady ? lady.getAttribute('src') : '',
      claimed: !!__ws.save.beginnerBundleClaimed,
      bag: { owned: !!(__ws.save.droneBag && __ws.save.droneBag.owned), cap: (__ws.save.droneBag && __ws.save.droneBag.cap) || 0 },
      items
    };
  });
  await p.screenshot({ path: path.join(DEX, 't342_welcome.png') });
  check('Welcome screen shows once for a new save (Robot Lady, short description, Claim button)',
    welcome.visible && /Welcome to Whoop Scout/i.test(welcome.title) && welcome.lines.length >= 3
      && /Claim Beginner Bundle/i.test(welcome.btn) && /robot_lady/.test(welcome.lady)
      && !welcome.claimed && !welcome.bag.owned,
    JSON.stringify({ title: welcome.title, lines: welcome.lines, btn: welcome.btn, lady: welcome.lady, items: welcome.items }));

  await p.click('#wl-claim');
  await p.waitForFunction(() => document.getElementById('welcome-bundle'), { timeout: 10000 });
  await w(400);

  const bundle = await p.evaluate(() => {
    const el = document.getElementById('welcome-bundle');
    const rows = [...el.querySelectorAll('.wl-loot-row')].map(r => r.textContent.replace(/\s+/g, ' ').trim());
    const go = document.getElementById('wl-continue');
    const second = __ws.grantBeginnerBundle();
    return {
      visible: !!(el && el.offsetHeight > 0),
      rows,
      go: go ? go.textContent.trim() : '',
      claimed: !!__ws.save.beginnerBundleClaimed,
      welcomed: !!__ws.save.welcomed,
      bag: { owned: !!(__ws.save.droneBag && __ws.save.droneBag.owned), cap: (__ws.save.droneBag && __ws.save.droneBag.cap) || 0 },
      items: { ...(__ws.save.items || {}) },
      second,
      itemsAfterSecond: { ...(__ws.save.items || {}) },
      capAfterSecond: (__ws.save.droneBag && __ws.save.droneBag.cap) || 0
    };
  });
  await p.screenshot({ path: path.join(DEX, 't342_bundle.png') });
  const lootText = bundle.rows.join(' | ');
  const countsOk = bundle.items.lipo === (welcome.items.lipo || 0) + 1
    && bundle.items.glue === (welcome.items.glue || 0) + 2
    && bundle.items.iron === (welcome.items.iron || 0) + 1
    && bundle.items.beacon === (welcome.items.beacon || 0) + 1;
  check('Claim grants the bundle exactly once: 105-slot bag, 1 LiPo, 2 E6000, 1 Soldering Iron, 1 Beacon',
    bundle.visible && bundle.claimed && bundle.welcomed && bundle.bag.owned && bundle.bag.cap === 105
      && countsOk && bundle.second === false && bundle.capAfterSecond === 105
      && bundle.itemsAfterSecond.lipo === bundle.items.lipo
      && bundle.itemsAfterSecond.glue === bundle.items.glue
      && bundle.itemsAfterSecond.iron === bundle.items.iron
      && bundle.itemsAfterSecond.beacon === bundle.items.beacon
      && /Beginner Bag/i.test(lootText) && /105 slots/.test(lootText)
      && /LiPo/i.test(lootText) && /E6000/i.test(lootText)
      && /Soldering Iron/i.test(lootText) && /Beacon/i.test(lootText),
    JSON.stringify({ rows: bundle.rows, items: bundle.items, bag: bundle.bag, second: bundle.second }));

  const persist = await p.evaluate(() => {
    const raw = JSON.parse(JSON.stringify(__ws.save));
    const again = __ws.normalizeSave(raw);
    const old = __ws.normalizeSave({
      level: 12, xp: 80, starterPicked: true,
      drones: [{ id: 'd-starter-001', mon: 1, starter: true, name: 'Spark' }],
      journal: { fights: 4, spins: 2, wins: 2 },
      droneBag: { owned: true, cap: 45 },
      items: { props: 1, lipo: 2, glue: 2, iron: 0, vtx: 0, beacon: 0, karen: 0 },
      bagPlus20T324: true
    });
    const fresh = __ws.normalizeSave({});
    return {
      cap: again.droneBag.cap, owned: again.droneBag.owned,
      againFlags: { welcomed: !!again.welcomed, claimed: !!again.beginnerBundleClaimed },
      oldFlags: { welcomed: !!old.welcomed, claimed: !!old.beginnerBundleClaimed },
      oldBag: { owned: !!(old.droneBag && old.droneBag.owned), cap: (old.droneBag && old.droneBag.cap) || 0 },
      oldItems: { ...(old.items || {}) },
      freshFlags: { welcomed: !!fresh.welcomed, claimed: !!fresh.beginnerBundleClaimed },
      freshBagOwned: !!(fresh.droneBag && fresh.droneBag.owned)
    };
  });
  check('Beginner bag stays 105 slots after save normalize (not snapped up to 143)',
    persist.cap === 105 && persist.owned && persist.againFlags.claimed,
    JSON.stringify(persist));
  check('Old save with progress is migrated: skips welcome and does not get the bundle or a smaller bag',
    persist.oldFlags.welcomed && persist.oldFlags.claimed
      && persist.oldBag.owned && persist.oldBag.cap === 143
      && persist.oldItems.iron === 0 && persist.oldItems.beacon === 0
      && persist.freshFlags.welcomed === false && persist.freshFlags.claimed === false
      && persist.freshBagOwned === false,
    JSON.stringify({ oldFlags: persist.oldFlags, oldBag: persist.oldBag, oldItems: persist.oldItems, fresh: persist.freshFlags }));

  // Without ?welcome=1, a fresh autologin boot (the usual smoke pattern) must not show the screen.
  await p.goto(base + '&starter=1&bag=1&lvl=16', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map, { timeout: 40000 });
  await w(800);
  const hidden = await p.evaluate(() => ({
    welcome: !!document.getElementById('welcome-screen'),
    bundle: !!document.getElementById('welcome-bundle'),
    claimed: !!__ws.save.beginnerBundleClaimed
  }));
  check('Usual smoke/autologin boot does not show or auto-grant the welcome bundle',
    !hidden.welcome && !hidden.bundle && !hidden.claimed,
    JSON.stringify(hidden));

  check('No page errors', errs.length === 0, errs.join('|'));
  await b.close(); srv.close();
  const f = results.filter(x => !x[1]).length; console.log(`\n${results.length - f}/${results.length} passed`); process.exit(f ? 1 : 0);
})();
