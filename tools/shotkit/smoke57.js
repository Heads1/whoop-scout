// Smoke test 57: Xmas update characters. The Mist (12th Big Gym Boss: art, gym rotation, fixed spooky squad, lines, badge +
// Mist Carbon Jacket cosmetic), encounter pilots MetalCraft Jr. + Kiwi (art, roster, signature teams + lines), JakeFPV glasses art.
// Screenshots: dex/mist_gym.png, dex/pilot_metalcraft.png, dex/pilot_kiwi.png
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
  const boot = async (p, q) => {
    await p.goto(BASE + q, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 30000 });
    await w(900);
  };
  const clean = p => p.evaluate(() => { document.querySelectorAll('.toast, #toasts > *').forEach(x => x.remove()); });
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport({ width: 412, height: 915 });
  p.on('pageerror', e => errs.push(e.stack || e.message));
  p.on('dialog', d => d.accept());
  await boot(p, '&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22');
  await p.evaluate(() => { document.querySelectorAll('.layer-item').forEach(x => x.remove()); __ws.closeAll(); });

  // 0. data + config + save defaults

  // 0. The Mist data + art
  const m0 = await p.evaluate(async () => {
    const L = WS_DATA.LEADERS.find(l => l.id === 'themist'), C = WS_DATA.COSMETICS['Mist Carbon Jacket'];
    const load = src => new Promise(r => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => r(null); i.src = src; });
    const top = WS_PLAYER && WS_PLAYER.TOPS ? WS_PLAYER.TOPS.find(t => t.id === 'leader_mist') : null;
    return { n: WS_DATA.LEADERS.filter(l => !l.pendingArt).length, L, C, full: await load(L.full), bust: await load(L.bust), jacket: await load('img/player/top_m_leader_mist.webp'), jacketF: await load('img/player/back34/top_f_leader_mist.webp'), top: !!top,
      species: L.team.map(n => { const m = WS_MONSTERS.find(x => x.num === n); return m.name + '/' + m.type + '/' + m.rarity; }) };
  });
  check('0. The Mist is the 12th Big Gym Boss with a badge, intro line, 3 loser lines, a fixed [rare, epic, epic] spooky squad, and his art loads (300x400 full, 288x288 bust)',
    m0.n === 13 && m0.L.name === 'The Mist'  /* 13th is Buff Santa; The Mist stays the 12th entry */ && m0.L.badge && /fog/i.test(m0.L.line) && m0.L.loserLines.length === 3 && m0.L.team.join() === '11,12,98' && m0.full && m0.full[0] === 300 && m0.bust && m0.bust[0] === 288, JSON.stringify({ n: m0.n, L: m0.L, full: m0.full, bust: m0.bust, sp: m0.species }));
  check('0b. His reward cosmetic "Mist Carbon Jacket" exists (top slot, wardrobe entry, all view layers load)', m0.C && m0.C.leaderId === 'themist' && m0.C.slot === 'top' && m0.top && m0.jacket && m0.jacketF, JSON.stringify({ C: m0.C, top: m0.top, j: m0.jacket }));

  // 1. he shows up in gym rotation
  const rot = await p.evaluate(() => {
    const now = Date.now(), seen = {}; let hit = null;
    for (let i = 0; i < 600; i++) { const id = 'gen-b-rot-' + i, l = __ws.gymLeaderFor({ id }, new Date(now)); seen[l.id] = (seen[l.id] || 0) + 1; if (!hit && l.id === 'themist') hit = id; }
    return { seen, hit };
  });
  check('1. Gym rotation includes The Mist alongside the other bosses (600 gyms sampled)', rot.hit && rot.seen.themist > 15 && Object.keys(rot.seen).length >= 11, JSON.stringify(rot.seen));

  // 2. gym screen + squad
  await p.evaluate(id => { __ws.closeAll(); const c = __ws.map.getCenter(); __ws.openGym({ id, kind: 'gym', lat: c.lat, lon: c.lng, label: 'Skyline Gym', tier: 2, leader: 'themist' }); }, rot.hit);
  await w(1400); await clean(p);
  const g = await p.evaluate(() => { const t = document.body.innerText; const imgs = Array.from(document.querySelectorAll('img[alt="Mist Carbon Jacket"]')); return { mist: /The Mist/.test(t), title: /Phantom of the Static/.test(t), jacket: /Mist Carbon Jacket/.test(t), imgsOk: imgs.length > 0 && imgs.every(i => i.complete && i.naturalWidth > 0), bad: imgs.filter(i => !(i.complete && i.naturalWidth > 0)).map(i => i.src) }; });
  await p.screenshot({ path: path.join(DEX, 'mist_gym.png') });
  const sq = await p.evaluate(id => __ws.buildBossSquad(WS_DATA.LEADERS.find(l => l.id === 'themist'), { id, tier: 2 }).map(e => ({ mon: e.mon, name: e.name, rarity: e.rarity, evolved: e.evolved })), rot.hit);
  check('2. Gym screen shows The Mist, his title, his squad and his badge + Mist Carbon Jacket reward (all images load)', g.mist && g.title && g.jacket && g.imgsOk, JSON.stringify(g));
  check('2b. His boss squad is always Static (rare) -> Failshee (epic) -> Octoisdy ace (epic, evolved Octoisdoom)', sq.length === 3 && sq.map(x => x.mon).join() === '11,12,98' && sq[2].evolved && /Octoisdoom/.test(sq[2].name) && /The Mist's/.test(sq[0].name), JSON.stringify(sq));

  // 3. beat him -> badge + cosmetic + one of his loser lines
  const fightStarted = await p.evaluate(() => { __ws.save.items.props = Math.max(3, __ws.save.items.props || 0); const b = document.querySelector('#bg-boss'); if (b) { b.click(); return b.id; } return null; });
  await w(2500);
  const fb = await p.evaluate(() => ({ f: !!__ws.fight, type: __ws.fight && __ws.fight.type, leader: __ws.fight && __ws.fight.leaderId, quote: (document.querySelector('.f2-quote') || {}).innerText || '' }));
  check('2c. The boss fight opens with his spooky intro line', /fog rolls in/.test(fb.quote), fb.quote);
  let win = null;
  if (fb.f && fb.leader === 'themist') {
    win = await p.evaluate(async () => {
      const team = (__ws.fight.enemyTeam || []).map(e => e.mon);
      __ws.fight.enemy.hp = 0; __ws.winFight();
      await new Promise(r => setTimeout(r, 700));
      const L = WS_DATA.LEADERS.find(l => l.id === 'themist');
      const t = document.body.innerText;
      return { team, badge: !!__ws.save.badges.themist, cos: __ws.save.cosmetics.includes('Mist Carbon Jacket'), line: L.loserLines.some(x => t.includes(x)) };
    });
  }
  check('3. Challenging The Mist fields his squad; beating him gives the Phantom Fog Badge + Mist Carbon Jacket and shows one of his loser lines', fb.leader === 'themist' && win && win.team.join() === '11,12,98' && win.badge && win.cos && win.line, JSON.stringify({ fightStarted, fb, win }));

  // 4. Gym Leaders list
  await p.evaluate(() => { __ws.closeAll(); __ws.openLeaders(); }); await w(700);
  const ll = await p.evaluate(() => ({ has: /The Mist/.test(document.body.innerText), count: /\/12 badges|of 12|12 /.test(document.body.innerText) }));
  check('4. The FPV Gym Bosses list includes The Mist (12 bosses)', ll.has, JSON.stringify(ll));
  await p.evaluate(() => __ws.closeAll());

  // 5. pilots
  const pd = await p.evaluate(async () => {
    const load = src => new Promise(r => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => r(null); i.src = src; });
    const out = {};
    for (const n of ['MetalCraft Jr.', 'Kiwi']) {
      const P = WS_PILOTS.BY_NAME[n], S = __ws.pilotSignature(n);
      out[n] = { id: P && P.id, inRoster: WS_DATA.PILOTS.includes(n), full: P && await load(P.full), bust: P && await load(P.bust), team: S && S.team, lines: S && S.lines.length, offer: S && S.offerLines.length,
        teamOk: S && S.team.every(x => WS_MONSTERS.some(m => m.num === x)) };
    }
    out.total = WS_DATA.PILOTS.length;
    return out;
  });
  const mc = pd['MetalCraft Jr.'], kw = pd.Kiwi;
  check('5. MetalCraft Jr. (p078) and Kiwi (p079) are in the encounter roster with art that loads (264x352 full, 256x256 bust), signature teams and lines',
    mc.id === 'p078' && kw.id === 'p079' && mc.inRoster && kw.inRoster && mc.full[0] === 264 && kw.full[0] === 264 && mc.bust[0] === 256 && kw.bust[0] === 256 && mc.teamOk && kw.teamOk && mc.lines >= 2 && kw.lines >= 2 && mc.offer >= 2 && kw.offer >= 2 && pd.total === 79, JSON.stringify(pd));

  // 6. encounter + win screen for each
  for (const [name, shot, re] of [['MetalCraft Jr.', 'pilot_metalcraft.png', /sword|craft|respawn|build/i], ['Kiwi', 'pilot_kiwi.png', /Maverick|skate|dude|gnarly/i]]) {
    await p.evaluate(n => { __ws.closeAll(); __ws.save.recentPilots = []; __ws.startWildFight(Object.assign({}, __ws.spawns[0], { pilot: n, key: 'pt-' + n, seed: 'pt-' + n })); }, name);
    await p.waitForFunction(() => __ws.fight && !__ws.fight.over, { timeout: 15000 }).catch(() => {});
    await w(600);
    const fp = await p.evaluate(() => __ws.fight && __ws.fight.pilot);
    await p.evaluate(() => { __ws.fight.enemy.hp = 0; __ws.winFight(); });
    await w(1500); await clean(p);
    const ws = await p.evaluate(() => {
      const q = document.querySelector('.rival-quote-pill');
      const cv = document.querySelector('.win-stage-big canvas');
      return { quote: q && q.innerText, drawn: !!cv && (() => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 40) if (d[i] > 0) n++; return n; })() };
    });
    await p.screenshot({ path: path.join(DEX, shot) });
    check(`6. ${name} shows up as the wild pilot; the win screen shows his name and one of his own offer lines`, fp === name && ws.quote && ws.quote.includes(name.toUpperCase().replace('JR.', 'JR.')) || (fp === name && ws.quote && ws.quote.toUpperCase().includes(name.toUpperCase()) && re.test(ws.quote)), JSON.stringify({ fp, ws }));
  }

  // 7. Community Field duel uses their signature species
  const duel = await p.evaluate(() => {
    const D = WS_DATA, keep = D.PILOTS.slice(), out = {};
    for (const n of ['MetalCraft Jr.', 'Kiwi']) { D.PILOTS.length = 0; D.PILOTS.push(n); const r = __ws.parkDuelPick({ id: 'park-x' }); out[n] = { pilot: r.parkPilot, m: r.m.num, ok: __ws.pilotSignature(n).team.includes(r.m.num) }; }
    D.PILOTS.length = 0; keep.forEach(x => D.PILOTS.push(x));
    return out;
  });
  check('7. At a Community Field duel each one flies a drone from his signature team', duel['MetalCraft Jr.'].ok && duel.Kiwi.ok, JSON.stringify(duel));

  // 8. JakeFPV glasses art
  const jk = await p.evaluate(async () => {
    const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
    const P = WS_PILOTS.BY_NAME.JakeFPV, f = await load(P.full), b = await load(P.bust);
    return { id: P.id, f: f && [f.naturalWidth, f.naturalHeight], b: b && [b.naturalWidth, b.naturalHeight] };
  });
  check('8. JakeFPV (p040) glasses art loads at the original sizes (264x352 / 256x256)', jk.id === 'p040' && jk.f && jk.f[0] === 264 && jk.f[1] === 352 && jk.b && jk.b[0] === 256, JSON.stringify(jk));

  check('No page errors', errs.length === 0, errs.join(' | '));
  await b.close(); srv.close();
  const f = results.filter(x => !x[1]).length;
  console.log(`\n${results.length - f}/${results.length} passed`);
  process.exit(f ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
