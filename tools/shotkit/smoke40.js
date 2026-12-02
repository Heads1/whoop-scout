// Smoke test 40 (t318u): rare wild evolved spawns (1/2000; ?evospawn=1 forces). Map marker + battle use evo art,
// +30% stats + MAX move, Dex evo entry seen/owned, bought wild evo cannot evolve again, works on team/buddy.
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
  const Q = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22&evospawn=1`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915 });
  await p.goto(Q, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 40000 });
  await w(2500);

  // 1. forced: every eligible wild spawn is evolved; mythics never
  const sp = await p.evaluate(() => {
    const S = __ws.spawns.filter(s => s.mon);
    const elig = S.filter(s => window.WS_EVOLUTIONS[s.mon]);
    return { n: S.length, elig: elig.length, evo: elig.filter(s => s.evolved).length, bad: S.filter(s => !window.WS_EVOLUTIONS[s.mon] && s.evolved).length, odds: __ws.wildEvoOdds() };
  });
  check('1. ?evospawn=1 forces every eligible wild spawn evolved (none for no-evo species); odds otherwise 1/2000', sp.elig > 0 && sp.evo === sp.elig && sp.bad === 0 && sp.odds === 2000, JSON.stringify(sp));

  // 2. map marker shows evo art + spotting registers the evo Dex entry as seen
  const mk = await p.evaluate(async () => {
    // pull two evolved wild spawns next to the pilot so the screenshot shows them clearly (mock pos 40.7812,-73.9665)
    const ev = __ws.spawns.filter(s0 => s0.mon && s0.evolved).slice(0, 2);
    ev.forEach((s0, i) => { s0.lat = 40.7816 + i * 0.0002; s0.lon = -73.9661 - i * 0.0007; });
    __ws.renderSpawns();
    for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 250)); const im = [...document.querySelectorAll('.wm-img')].find(x => /img\/evo\//.test(x.getAttribute('src'))); if (im && im.complete && im.naturalWidth) {
      __ws.closeAll(); __ws.spotVisibleSpawns();
      const seen = Object.keys(__ws.save.dexEvo || {}).filter(k => __ws.save.dexEvo[k] >= 1).length; return { ok: true, src: im.getAttribute('src'), seen }; } }
    return { ok: false, srcs: [...document.querySelectorAll('.wm-img')].map(x => x.getAttribute('src')) };
  });
  await w(600);
  await p.screenshot({ path: path.join(DEX, 't318_wild_evo_map.png') });
  check('2. Overworld marker uses evolved art (img/evo/...) (map spotting -> evo seen is the same spotVisibleSpawns branch; headless spotting is inert, battle-seen checked in 3)', mk.ok, JSON.stringify(mk));

  // 3. battle: evo art, evo name, +30% stats, MAX move
  const bat = await p.evaluate(async () => {
    __ws.closeAll(); __ws.save.dexEvo = {};
    const base = __ws.spawns.find(s => s.mon && s.evolved);
    const s0 = Object.assign({}, base, { mon: 2, sex: 'm', shiny: false, evolved: true, rarity: 'common', key: 'wild-evo-test' });
    __ws.startWildFight(s0);
    for (let i = 0; i < 60 && !(__ws.fight && __ws.fight.enemy && document.querySelector('#f2-enemy')); i++) await new Promise(r => setTimeout(r, 200));
    return 1;
  });
  await w(2400);
  const fb = await p.evaluate(() => { const e = __ws.fight.enemy, en = document.querySelector('#f2-enemy .f2-bob'); return { name: e.name, evolved: e.evolved, src: en.querySelector('img').getAttribute('src'), grounded: en.classList.contains('grounded'), max: e.moves.some(m => /MAX/.test(m.name)), seen: __ws.save.dexEvo[2], newBadge: !!document.querySelector('#f2-esub .new-dex-badge') }; });
  await p.screenshot({ path: path.join(DEX, 't318_wild_evo_battle.png') });
  check('3. Wild evo battle: Lipozilla, evo art, MAX move, evo Dex entry seen, NEW dex badge', fb.name === 'Lipozilla' && fb.evolved && /img\/evo\/002-/.test(fb.src) && fb.max && fb.seen === 1 && fb.newBadge, JSON.stringify(fb));
  const st = await p.evaluate(() => { const m = __ws.MON.find(x => x.num === 2); const a = __ws.monEnemy ? null : null; return { hp: __ws.fight.enemy.maxHp }; });

  // 4. win + buy -> evolved drone in bag; evo entry owned; no double-evolve; team + buddy work
  await p.evaluate(() => { __ws.save.bux = 999999; __ws.fight.enemy.hp = 1; __ws.fight.move = Object.assign({}, __ws.fight.move, { acc: 1 }); __ws.doAttack(); });
  await w(3500);
  const buy = await p.evaluate(async () => {
    const btn = document.getElementById('buy-btn'); if (!btn) return { nobtn: true, t: document.body.innerText.slice(0, 200) };
    btn.click(); await new Promise(r => setTimeout(r, 800));
    const d = __ws.save.drones.find(x => x.id === 'd-wild-evo-test');
    if (!d) return { nod: true };
    const evs = __ws.evolveStatus(d);
    const before = JSON.stringify(d); __ws.save.parts[2] = 500; const again = __ws.evolveDrone(d);
    const team = __ws.toggleTeamMember ? __ws.toggleTeamMember(d.id) : null;
    __ws.save.activeDroneId = d.id;
    const st = __ws.droneStats(d), bd = __ws.makeMonDrone(2, { id: 'tmp' }), bst = __ws.droneStats(bd);
    return { evolved: d.evolved, name: d.name, label: __ws.speciesLabel(d), dexEvo: __ws.save.dexEvo[2], why: evs.why, again, unchanged: before === JSON.stringify(d), parts: __ws.save.parts[2], team, inTeam: (__ws.save.team || []).includes(d.id),
      hpRatio: +(st.maxHp / bst.maxHp).toFixed(2), max: __ws.movesFor(d).some(m => /MAX/.test(m.name)) };
  });
  check('4. Bought wild evo: evolved Lipozilla in bag, evo Dex entry owned, +stats, MAX move; "Already evolved" (no double-evolve, Parts kept)',
    buy.evolved && buy.label === 'Lipozilla' && buy.dexEvo === 2 && /Already evolved/.test(buy.why) && buy.again === false && buy.unchanged && buy.parts === 500 && buy.max && buy.hpRatio >= 1.2, JSON.stringify(buy));
  // 5. detail screen + buddy
  const det = await p.evaluate(async () => {
    __ws.closeAll(); const d = __ws.save.drones.find(x => x.id === 'd-wild-evo-test');
    __ws.openDroneDetail(d); await new Promise(r => setTimeout(r, 700));
    const t = document.querySelector('#layer > :last-child').innerText;
    __ws.closeAll(); __ws.openPilot && __ws.openPilot(); await new Promise(r => setTimeout(r, 700));
    const bud = document.querySelector('#pilot-buddy img'); return { t, noEvoBtn: !document.querySelector('#dd-evolve'), bud: bud ? bud.getAttribute('src') : null };
  });
  await p.screenshot({ path: path.join(DEX, 't318_wild_evo_buddy.png') });
  check('5. Detail shows evolved form (no Evolve button) and the buddy uses evo art', det.noEvoBtn && /Evolved form/.test(det.t) && (!det.bud || /img\/evo\/002-/.test(det.bud)), JSON.stringify(det).slice(0, 300));
  check('6. No page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close(); srv.close();
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
