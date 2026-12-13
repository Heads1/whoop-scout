// Smoke test 35 (CA-24): evolutions — art for 97 species x m/f/s, evolve rule (Pilot Lv + Parts), one-way evolve keeps
// nickname/team, stats x1.3, MAX signature move, dex tracking, grounded (no bob) vs flying in battle, evolved enemy/boss
// spawns, save migration (no backfill), animation stages (shake / light / silhouette / reveal) -> dex/t286_*.png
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
  const Q = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=16`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915 });
  const boot = async q => {
    await p.goto(Q + (q || ''), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 40000 });
    await w(1200);
  };
  // add a Spark (#001, grounded evo Sparkolt) as the active drone
  const setup = () => p.evaluate(() => {
    const d = __ws.makeMonDrone(1, { id: 'd-evo-test', sex: 'm' });
    d.name = 'Spark';
    __ws.save.drones.push(d); __ws.save.activeDroneId = d.id; __ws.save.battleTeam = [d.id];
    __ws.save.level = 16; __ws.save.parts = __ws.save.parts || {}; __ws.save.parts[1] = 0;
    return d.id;
  });

  // 1. art
  await boot();
  const art = await p.evaluate(async () => {
    const E = window.WS_EVOLUTIONS, nums = Object.keys(E).map(Number).filter(n => n < 104);   // Gen 2 evolutions: smoke_gen2_evolutions.js
    const load = u => new Promise(res => { const im = new Image(); im.onload = () => res(im.naturalWidth); im.onerror = () => res(0); im.src = u; });
    let ok = 0, bad = [];
    for (const n of nums) for (const v of ['m', 'f', 's']) { const wv = await load(`img/evo/${String(n).padStart(3, '0')}-${v}.webp`); if (wv >= 300) ok++; else bad.push(n + v); }
    return { species: nums.length, ok, bad: bad.slice(0, 5), has15: !!E[15], has99: !!E[99], grounded: nums.filter(n => E[n].grounded).length,
      evoStrings: WS_MONSTERS.filter(m => m.num <= 100 && !/^Evolves into |^Legendary/.test(m.evo || '')).length,
      evoStringMatch: WS_MONSTERS.every(m => m.num >= 104 || !E[m.num] || m.evo === 'Evolves into ' + E[m.num].name) };
  });
  check('1. 97 evolved species x m/f/s (291) load; none for #015/#099/#100; dex evo strings match the new names',
    art.species === 97 && art.ok === 291 && !art.has15 && !art.has99 && art.evoStrings === 0 && art.evoStringMatch, JSON.stringify(art));

  // 2. rule + button
  await setup();
  // t319u: 100 Parts of that species. Grey/disabled button with "37/100 Parts" until then, active at 100.
  const grey = await p.evaluate(async () => {
    const d = __ws.save.drones.find(x => x.id === 'd-evo-test');
    __ws.save.level = 16; __ws.save.parts[1] = 37;
    __ws.closeAll(); __ws.openDroneDetail(d); await new Promise(r => setTimeout(r, 600));
    const btn = document.querySelector('#dd-evolve'); if (btn) btn.scrollIntoView({ block: 'center' });
    return btn ? { dis: btn.disabled, txt: btn.textContent, bg: getComputedStyle(btn).backgroundImage + '|' + getComputedStyle(btn).backgroundColor } : null;
  });
  await w(300);
  await p.screenshot({ path: path.join(DEX, 't319_evolve_button_grey.png') });
  check('2a. 37/100 Parts: Evolve button is grey + disabled and shows "37/100 Parts"', grey && grey.dis && /37\/100 Parts/.test(grey.txt) && /none/.test(grey.bg), JSON.stringify(grey));
  const rule = await p.evaluate(async () => {
    const d = __ws.save.drones.find(x => x.id === 'd-evo-test');
    __ws.save.parts[1] = 0; const noParts = __ws.evolveStatus(d);
    __ws.save.parts[1] = 99; const p99 = __ws.evolveStatus(d);
    __ws.save.level = 10; __ws.save.parts[1] = 150; const lowLvl = __ws.evolveStatus(d);
    __ws.save.level = 16; __ws.save.parts[1] = 100; const ready = __ws.evolveStatus(d);
    __ws.closeAll(); __ws.openDroneDetail(d); await new Promise(r => setTimeout(r, 600));
    const btn = document.querySelector('#dd-evolve');
    if (btn) btn.scrollIntoView({ block: 'center' });
    return { noParts, p99, lowLvl, ready, need: window.WS_DATA.EVOLUTION.parts, btn: btn ? { dis: btn.disabled, txt: btn.textContent } : null };
  });
  await w(300);
  await p.screenshot({ path: path.join(DEX, 't319_evolve_button_active.png') });
  check('2. Evolve rule: Pilot Lv.15 and exactly 100 species Parts (99 not enough); active button just says "Evolve"',
    rule.need === 100 && !rule.noParts.ok && !rule.p99.ok && /Walk with it/.test(rule.p99.why) && !/you have/.test(rule.p99.why) && !rule.lowLvl.ok && /Lv\.15/.test(rule.lowLvl.why) && rule.ready.ok && rule.btn && !rule.btn.dis && /Evolve/.test(rule.btn.txt) && !/Sparkolt|Parts/.test(rule.btn.txt), JSON.stringify(rule));

  // 3. animation stages (each held with ?evofreeze=<stage>)
  const stages = [['shake', 900], ['light', 900], ['sil', 1700], ['reveal', 450]];
  const stageInfo = {};
  for (const [st, hold] of stages) {
    await boot('&evofreeze=' + st); await setup();
    await p.evaluate(() => { __ws.save.parts[1] = 100; __ws.closeAll(); __ws.evolveDrone(__ws.save.drones.find(x => x.id === 'd-evo-test')); });
    await p.waitForFunction(s => { const e = document.getElementById('evo-anim'); return e && e.dataset.stage === s; }, { timeout: 15000 }, st);
    await w(hold);
    stageInfo[st] = await p.evaluate(() => { const e = document.getElementById('evo-anim'), im = e.querySelector('.evo-img'); return { src: im.getAttribute('src'), sil: im.classList.contains('sil'), ball: getComputedStyle(e.querySelector('.evo-ball')).opacity, filter: getComputedStyle(im).filter.slice(0, 40) }; });
    await p.screenshot({ path: path.join(DEX, `t286_evo_${stages.findIndex(x => x[0] === st) + 1}_${st}.png`) });
  }
  check('3. Animation: base art shakes, white light covers, art swaps under the light, silhouette, then real art fills in',
    /img\/mon\/001/.test(stageInfo.shake.src) && Number(stageInfo.light.ball) > 0.8 && /img\/evo\/001/.test(stageInfo.sil.src) && stageInfo.sil.sil && /brightness\(0\)/.test(stageInfo.sil.filter) && !stageInfo.reveal.sil,
    JSON.stringify(stageInfo));

  // 4. full evolve (no freeze)
  await boot(); await setup();
  const before = await p.evaluate(() => { const d = __ws.save.drones.find(x => x.id === 'd-evo-test'); const s = __ws.droneStats(d); const mv = __ws.movesFor(d)[3]; return { s, mv: { name: mv.name, pow: mv.pow, locked: mv.locked } }; });
  const ev = await p.evaluate(async () => {
    const d = __ws.save.drones.find(x => x.id === 'd-evo-test');
    __ws.save.parts[1] = 101; d.name = 'Zappy';
    const evBefore = __ws.save.journal.evolves || 0;
    __ws.closeAll(); __ws.evolveDrone(d);
    for (let i = 0; i < 80 && document.getElementById('evo-anim'); i++) await new Promise(r => setTimeout(r, 150));
    const s = __ws.droneStats(d), mv = __ws.movesFor(d)[3];
    const again = __ws.evolveStatus(d);
    return { evolved: d.evolved, name: d.name, label: __ws.speciesLabel(d), parts: __ws.save.parts[1], dexEvo: !!__ws.save.dexEvo[1], evolves: (__ws.save.journal.evolves || 0) - evBefore,
      s, mv: { name: mv.name, pow: mv.pow, locked: mv.locked, first: mv.fx.first, text: mv.text }, again: again.ok, team: __ws.save.battleTeam.includes(d.id), active: __ws.save.activeDroneId === d.id, animGone: !document.getElementById('evo-anim') };
  });
  check('4a. Evolve is one-way, keeps nickname + team + active, spends 100 Parts, counts for dex + All Grown Up',
    ev.evolved && ev.name === 'Zappy' && ev.label === 'Sparkolt' && ev.parts === 1 && ev.dexEvo && ev.evolves === 1 && !ev.again && ev.team && ev.active && ev.animGone, JSON.stringify(ev));
  const r = k => ev.s[k] / before.s[k];
  check('4b. Evolved stats x1.3 (HP/DMG/DEF) and Special 2 unlocks as a MAX move (pow x1.25 + type bonus)',
    r('maxHp') > 1.27 && r('maxHp') < 1.33 && r('dmg') > 1.25 && r('def') > 1.2 && before.mv.locked && !ev.mv.locked && /MAX$/.test(ev.mv.name) && ev.mv.pow === Math.min(135, Math.round(before.mv.pow * 1.25)),
    JSON.stringify({ before, after: ev }));

  // 5. evolved sprite everywhere: bag, buddy, dex
  const where = await p.evaluate(async () => {
    __ws.closeAll(); __ws.openDroneBag(); await new Promise(r => setTimeout(r, 700));
    const bag = [...document.querySelectorAll('#layer img.mon-img')].map(i => i.getAttribute('src')).filter(s => /001-/.test(s));
    __ws.closeAll(); __ws.openPilot(); await new Promise(r => setTimeout(r, 500));
    const buddy = (document.querySelector('#pilot-buddy img') || {}).getAttribute ? document.querySelector('#pilot-buddy img').getAttribute('src') : '';
    const buddyAnim = document.querySelector('#pilot-buddy img') ? getComputedStyle(document.querySelector('#pilot-buddy img')).animationName : '';
    __ws.closeAll(); __ws.openDexEntry(1); await new Promise(r => setTimeout(r, 500));
    const dexRow = document.querySelector('.dex-evo-row'); const dexTxt = dexRow ? dexRow.innerText : '';
    __ws.closeAll();
    return { bag, buddy, buddyAnim, dexTxt };
  });
  check('5. Evolved art in Drone Bag + Character buddy; Dex shows "Evolves into Sparkolt · ✓ Registered" (t316u)',
    where.bag.some(s => /img\/evo\/001-m/.test(s)) && /img\/evo\/001-m/.test(where.buddy) && /Sparkolt/.test(where.dexTxt) && /Registered/.test(where.dexTxt), JSON.stringify(where));

  // 6. battle: grounded mine (Sparkolt) vs flying evolved enemy (Cinebulk #003)
  await p.evaluate(async () => {
    const sp = Object.assign({}, __ws.spawns[0], { mon: 3, evolved: true, shiny: false, rarity: 'rare', lvlOff: 0, key: 'evo-test-sp' });
    __ws.startWildFight(sp);
    for (let i = 0; i < 60 && !(__ws.fight && __ws.fight.enemy && document.querySelector('#f2-enemy')); i++) await new Promise(r => setTimeout(r, 200));
  });
  await w(1500);
  const bat = await p.evaluate(() => {
    const me = document.querySelector('#f2-mine .f2-bob'), en = document.querySelector('#f2-enemy .f2-bob');
    return { mineSrc: me.querySelector('img').getAttribute('src'), mineGrounded: me.classList.contains('grounded'), mineAnim: getComputedStyle(me).animationName,
      enSrc: en.querySelector('img').getAttribute('src'), enGrounded: en.classList.contains('grounded'), enAnim: getComputedStyle(en).animationName, enName: __ws.fight.enemy.name, enEvolved: __ws.fight.enemy.evolved };
  });
  await p.screenshot({ path: path.join(DEX, 't286_evo_battle_grounded_vs_flying.png') });
  check('6. Battle: grounded evolved drone has no bob; flying evolved enemy (Cinebulk) keeps its bob; evolved art both sides',
    /img\/evo\/001/.test(bat.mineSrc) && bat.mineGrounded && bat.mineAnim === 'none' && /img\/evo\/003/.test(bat.enSrc) && !bat.enGrounded && bat.enAnim !== 'none' && bat.enEvolved && bat.enName === 'Cinebulk', JSON.stringify(bat));
  await p.evaluate(() => { if (__ws.fight) { __ws.fight.enemy.hp = 0; __ws.winFight(); } });
  await w(600);

  // 7. boss ace + persistence + migration
  const misc = await p.evaluate(() => {
    const L = WS_DATA.LEADERS.find(l => l.id === 'bardwell');
    const sq = __ws.buildBossSquad(L, { id: 'g1', tier: 2 });
    const ace = sq[2];
    const legacy = __ws.normalizeSave({ level: 20, drones: [{ id: 'x1', mon: 5, name: 'Bumblebutt', hp: 50, base: { hp: 100, dmg: 20, def: 14 }, sex: 'm' }], dex: { 5: 2 } });
    return { aceEvolved: ace.evolved, aceName: ace.name, aceImg: __ws.monSrc(ace.mon, ace.sex, false, ace.evolved), legacyDexEvo: JSON.stringify(legacy.dexEvo), legacyEvolved: !!legacy.drones[0].evolved };
  });
  await p.evaluate(() => __ws.persist && __ws.persist());
  await w(500);
  await p.goto(Q.replace('&fresh=1', '').replace('&starter=1', ''), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.save && __ws.spots.length > 0, { timeout: 40000 });
  await w(1000);
  const persisted = await p.evaluate(() => { const d = __ws.save.drones.find(x => x.id === 'd-evo-test'); return d ? { evolved: d.evolved, name: d.name } : null; });
  check('7a. Gym boss ace (flagged evolved) uses the evolved form + name', misc.aceEvolved && /img\/evo\//.test(misc.aceImg) && !/undefined/.test(misc.aceName), JSON.stringify(misc));
  check('7b. Old saves migrate with empty dexEvo and drones stay base (no backfill)', misc.legacyDexEvo === '{}' && !misc.legacyEvolved, JSON.stringify(misc));
  check('7c. Evolution persists across reload', !!persisted && persisted.evolved === true && persisted.name === 'Zappy', JSON.stringify(persisted));
  check('8. No page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close(); srv.close();
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });

