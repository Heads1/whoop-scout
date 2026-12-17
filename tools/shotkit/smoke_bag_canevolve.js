// Smoke test: Drone Bag "Can Evolve" sort. The new chip appears after Evolved; selecting it shows ONLY drones that can
// evolve right now (enough Parts, not evolved yet, has an evolution, Pilot level reached); switching back restores all.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const OUT = process.env.SHOT_DIR || '/workspace/bag-evolve-sort';
fs.mkdirSync(OUT, { recursive: true });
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
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (info ? '  — ' + String(info).slice(0, 900) : '')); };

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = 'http://127.0.0.1:' + port + '/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22';
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const p = await b.newPage();
  p.on('pageerror', e => errs.push(e.stack || e.message));
  p.on('dialog', d => d.accept());
  await p.setViewport({ width: 412, height: 915 });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.save && __ws.openDroneBag && __ws.evolveStatus, { timeout: 40000 });
  await w(1200);

  const seed = await p.evaluate(() => {
    const S = __ws.save;
    S.level = 22; S.xp = 0; S.lastRewardedLevel = 22;
    S.droneBag = { owned: true, cap: 80 };
    const EVO = window.WS_EVOLUTIONS || {};
    const mons = Object.keys(EVO).map(Number).sort((a, b) => a - b).slice(0, 8);
    const mk = (id, mon, evolved, i) => {
      const d = { id, mon, name: (window.WS_MONSTERS.find(m => m.num === mon) || {}).name || 'Whoop', species: '', sex: i % 2 ? 'f' : 'm', shiny: false, evolved: !!evolved,
        rarity: ['common', 'uncommon', 'rare'][i % 3], ivs: [10, 11, 12], base: { hp: 90 + i * 7, dmg: 20, def: 13 },
        hp: 1, origin: 'Test', caughtAt: Date.now() - i * 60000, caughtPlace: 'Hangar' };
      return d;
    };
    // 0,1,2 ready (parts 100/150/120); 3,4 not enough parts (99/20); 5 already evolved (parts 200); 6,7 not enough (0/50)
    const plan = [[100, false], [150, false], [120, false], [99, false], [20, false], [200, true], [0, false], [50, false]];
    S.parts = {};
    S.drones = plan.map(([parts, ev], i) => { const d = mk('ce-' + i, mons[i], ev, i); S.parts[mons[i]] = parts; return d; });
    S.drones.forEach(d => { d.hp = __ws.droneStats(d).maxHp; });
    S.activeDroneId = S.drones[0].id; S.battleTeam = [S.drones[0].id];
    S.settings.droneSort = 'recent';
    const st = S.drones.map(d => ({ id: d.id, mon: d.mon, ok: !!__ws.evolveStatus(d).ok, why: __ws.evolveStatus(d).why || '' }));
    return { mons, st, total: S.drones.length };
  });
  const readyIds = seed.st.filter(x => x.ok).map(x => x.id).sort();
  check('setup: evolveStatus says exactly 3 seeded drones can evolve', readyIds.length === 3, JSON.stringify(seed.st));

  const clear = () => p.evaluate(() => {
    const lu = document.getElementById('levelup'); if (lu) { lu.classList.add('hidden'); lu.innerHTML = ''; }
    const rw = document.getElementById('levelup-rewards'); if (rw) rw.remove();
    document.querySelectorAll('.friends-banner, .ach-banner, .toast, #toasts > *, .evo-anim, #evo-anim').forEach(x => x.remove());
  });
  const openBag = async () => { await p.evaluate(() => { __ws.closeAll(); __ws.openDroneBag(); }); await w(900); await clear(); };
  const tiles = () => p.evaluate(() => [...document.querySelectorAll('#db-grid .drone-tile')].map(t => t.dataset.tile));
  const chips = () => p.evaluate(() => [...document.querySelectorAll('#db-sort-tray .db-sort-opt')].map(o => ({ id: o.dataset.sort, badge: o.textContent.trim(), title: o.title, active: o.classList.contains('active') })));
  const pick = async id => {
    await p.evaluate(() => { const t = document.getElementById('db-sort-tray'); if (!t.classList.contains('open')) document.getElementById('db-sort-btn').click(); });
    await w(450);
    await p.evaluate(id => document.querySelector('#db-sort-tray .db-sort-opt[data-sort="' + id + '"]').click(), id);
    await w(700); await clear();
  };

  await openBag();
  const allRecent = await tiles();
  check('bag starts on Recent and lists every drone', allRecent.length === seed.total, JSON.stringify(allRecent));

  await p.evaluate(() => document.getElementById('db-sort-btn').click()); await w(500);
  const c0 = await chips();
  const ids = c0.map(c => c.id);
  check('new "Can Evolve" sort chip appears in the Drone Bag sort tray, right after Evolved',
    ids.includes('canevolve') && ids.indexOf('canevolve') === ids.indexOf('evolved') + 1, JSON.stringify(c0));
  const ico = await p.evaluate(() => { const c = document.querySelector('#db-sort-tray .db-sort-opt[data-sort="canevolve"]'); const s = c && c.querySelector('svg.db-sort-evo-ico'); return { svg: !!s, rects: s ? s.querySelectorAll('rect').length : 0, paths: s ? s.querySelectorAll('path').length : 0, sparkle: /✨/.test(c ? c.textContent : ''), others: [...document.querySelectorAll('#db-sort-tray .db-sort-opt:not([data-sort="canevolve"])')].map(o => o.textContent.trim()) }; });
  check('Can Evolve chip shows the small-to-big rounded-squares icon (Option C), not the sparkles', ico.svg && ico.rects === 2 && ico.paths === 2 && !ico.sparkle, JSON.stringify(ico));
  check('all existing sort chips are still there (New, A–Z, Dex #, Rarity, HP, Evolved)',
    ['recent', 'az', 'dex', 'rarity', 'hp', 'evolved'].every(x => ids.includes(x)), JSON.stringify(ids));

  await pick('canevolve');
  const ce = await tiles();
  const btnTxt = await p.evaluate(() => document.getElementById('db-sort-btn').textContent.trim());
  const saved = await p.evaluate(() => __ws.save.settings.droneSort);
  check('selecting Can Evolve shows ONLY the drones with enough Parts to evolve',
    ce.length === 3 && JSON.stringify(ce.slice().sort()) === JSON.stringify(readyIds), JSON.stringify({ ce, readyIds }));
  const hidden = seed.st.filter(x => !x.ok).map(x => x.id);
  check('drones without enough Parts and already-evolved drones are hidden', hidden.every(id => !ce.includes(id)), JSON.stringify({ ce, hidden }));
  check('sort button reads "Sort · Can Evolve" and the choice is saved', /Sort · Can Evolve/.test(btnTxt) && saved === 'canevolve', JSON.stringify({ btnTxt, saved }));
  const hpOrder = await p.evaluate(ids => ids.map(id => __ws.droneStats(__ws.save.drones.find(d => d.id === id)).maxHp), ce);
  check('ready drones are ordered by overall HP, highest first', hpOrder.every((h, i) => i === 0 || hpOrder[i - 1] >= h), JSON.stringify(hpOrder));

  // screenshot with the tray open so the selected chip is visible
  await p.evaluate(() => { const t = document.getElementById('db-sort-tray'); if (!t.classList.contains('open')) document.getElementById('db-sort-btn').click(); });
  await w(700); await clear();
  await p.evaluate(() => { const t = document.getElementById('db-sort-tray'); const a = t.querySelector('.db-sort-opt.active'); if (a) t.scrollLeft = Math.max(0, a.offsetLeft - 8); });
  await w(300);
  await p.screenshot({ path: path.join(OUT, 'bag_evolve_sort_tray.png') });
  const lay = await p.evaluate(() => {
    const a = document.querySelector('#db-sort-tray .db-sort-opt[data-sort="canevolve"]');
    const t = document.getElementById('db-sort-tray'), btn = document.getElementById('db-sort-btn');
    const ar = a.getBoundingClientRect(), tr = t.getBoundingClientRect();
    return { chipVisible: ar.left >= tr.left - 1 && ar.right <= tr.right + 1 && ar.width > 20, active: a.classList.contains('active'),
      btn: btn.textContent.trim(), btnFits: btn.scrollWidth <= btn.clientWidth + 1, trayScroll: t.scrollWidth > t.clientWidth };
  });
  check('screenshot: selected Can Evolve chip is visible in the tray and the Sort pill text fits', lay.chipVisible && lay.active && lay.btnFits, JSON.stringify(lay));
  await p.evaluate(() => document.getElementById('db-sort-btn').click()); await w(600); await clear();
  await p.screenshot({ path: path.join(OUT, 'bag_evolve_sort.png') });

  // persistence across reload
  const kept = await p.evaluate(() => { const s = JSON.parse(JSON.stringify(__ws.save)); return __ws.normalizeSave(s).settings.droneSort; });
  check('Can Evolve choice survives a save reload (not reset to Recent)', kept === 'canevolve', 'droneSort=' + kept);

  await pick('recent');
  const back = await tiles();
  check('switching back to Recent restores every drone', back.length === seed.total && JSON.stringify(back.slice().sort()) === JSON.stringify(allRecent.slice().sort()), JSON.stringify(back));
  await pick('evolved');
  const evo = await tiles();
  check('existing Evolved sort still shows only evolved drones', evo.length === 1 && evo[0] === 'ce-5', JSON.stringify(evo));

  // empty state
  await p.evaluate(() => { __ws.save.parts = {}; });
  await pick('canevolve');
  const emp = await p.evaluate(() => { const e = document.getElementById('db-empty'); return { tiles: document.querySelectorAll('#db-grid .drone-tile').length, txt: e ? e.innerText.replace(/\s+/g, ' ').trim() : '' }; });
  check('empty state when no drone is ready to evolve', emp.tiles === 0 && /No drones ready to evolve/.test(emp.txt), JSON.stringify(emp));
  await p.screenshot({ path: path.join(OUT, 'bag_evolve_sort_empty.png') });

  check('no page errors', errs.length === 0, errs.join(' | '));
  await b.close(); srv.close();
  const fails = results.filter(r => !r[1]).length;
  console.log('SUMMARY ' + (results.length - fails) + ' pass, ' + fails + ' fail');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
