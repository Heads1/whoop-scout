// Smoke test 34 (channel flag + pt298u): Windchill as a regular wild pilot (roster p077, not a gym boss, wild encounter,
// first-win Windchill Cap drop, Community Field signature species, wardrobe, b46-save migration) and the achievements feature flag
// following the build channel (achievements ON for live, test, and source/dev as of v1.0; ?feat_ach override still works).
// Usage: node smoke34.js   (stages /tmp/ws34_live and /tmp/ws34_test with tools/web/stage_www.sh first)
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process'), puppeteer = require('puppeteer-core');
const SRC = path.resolve(__dirname, '../../game-web');
const DEX = path.resolve(__dirname, '../../dex');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const serve = root => http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(root, u === '/' ? 'index.html' : u);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };
const Q = '/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13';
(async () => {
  for (const c of ['live', 'test']) cp.execSync(`bash ${path.resolve(__dirname, '../web/stage_www.sh')} /tmp/ws34_${c} ${c}`, { stdio: 'ignore' });
  const roots = { src: SRC, live: '/tmp/ws34_live', test: '/tmp/ws34_test' };
  const ports = {};
  const servers = [];
  for (const [k, r] of Object.entries(roots)) { const s = serve(r); await new Promise(res => s.listen(0, '127.0.0.1', res)); ports[k] = s.address().port; servers.push(s); }
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915 });
  const boot = async (root, q) => {
    await p.goto(`http://127.0.0.1:${ports[root]}${Q}${q}`, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0, { timeout: 40000 });
    await w(1200);
  };
  const charScreen = () => p.evaluate(async () => {
    __ws.openPilot(); await new Promise(r => setTimeout(r, 500));
    const ids = [...document.querySelectorAll('.pilot-grid .pilot-btn')].map(x => x.id);
    const leadSvg = !!document.querySelector('#pl-leaders .pilot-btn-ic svg');
    document.querySelector('#layer > :last-child [data-close]') && document.querySelector('#layer > :last-child [data-close]').click();
    return { ids, leadSvg };
  });

  // ---------------- 1. LIVE staged assets: achievements on as of v1.0
  await boot('live', '&fresh=1&autologin=1&any=1&starter=1&ach=1&bag=1');
  const live = await p.evaluate(async () => {
    const legacy = __ws.normalizeSave({ level: 12, xp: 10, journal: { km: 30, bossWins: 2, wins: 20 }, badges: { bardwell: 1 }, resetEpoch: 1 });
    __ws.save.journal.km = 300; __ws.save.journal.wins = 80; __ws.save.level = 30;
    const got = __ws.achCheck();
    await new Promise(r => setTimeout(r, 400));
    return { channel: WS_DATA.CHANNEL, flag: WS_DATA.FEATURES.achievements, hasAchKey: 'achievements' in __ws.save, legacyHasAch: 'achievements' in legacy,
      unlocked: got.length, banners: document.querySelectorAll('#ach-banners .ach-banner').length, log: __ws.achBanners.log.length,
      draftHasAch: JSON.stringify(WS_DATA.PATCH_NOTES_DRAFT || {}).includes('Achievement'), liveNotesHasAch: JSON.stringify(WS_DATA.PATCH_NOTES || {}).includes('Achievement') };
  });
  const liveChar = await charScreen();
  check('1a. Live build: channel=live, FEATURES.achievements=true', live.channel === 'live' && live.flag === true, JSON.stringify(live));
  check('1b. Live build: achievements save field is present (new and migrated)', live.hasAchKey && live.legacyHasAch, JSON.stringify(live));
  check('1c. Live build Character screen: Achievements button replaces Drone Bag, arm-curl Gym Leaders kept',
    liveChar.ids.includes('pl-ach') && !liveChar.ids.includes('pl-bag') && liveChar.leadSvg, JSON.stringify(liveChar));
  check('1d. Achievements are in the live 1.0.0 patch notes', live.liveNotesHasAch && !live.draftHasAch, JSON.stringify(live));

  // ---------------- 2. TEST staged assets: achievements on
  await boot('test', '&fresh=1&autologin=1&any=1&starter=1&ach=1&bag=1');
  const tst = await p.evaluate(() => ({ channel: WS_DATA.CHANNEL, flag: WS_DATA.FEATURES.achievements, hasAch: !!__ws.save.achievements }));
  const tstChar = await charScreen();
  check('2. Test build: channel=test, achievements ON, Achievements button replaces Drone Bag',
    tst.channel === 'test' && tst.flag === true && tst.hasAch && tstChar.ids.includes('pl-ach') && !tstChar.ids.includes('pl-bag'), JSON.stringify({ tst, tstChar }));

  // ---------------- 3. Source (local/dev) on; ?feat_ach=0 override off
  await boot('src', '&fresh=1&autologin=1&any=1&starter=1&ach=1&bag=1&feat_ach=0');
  const ov = await p.evaluate(() => ({ channel: WS_DATA.CHANNEL, flag: WS_DATA.FEATURES.achievements }));
  check('3. Dev source: channel=dev; ?feat_ach=0 turns achievements off', ov.channel === 'dev' && ov.flag === false, JSON.stringify(ov));

  await boot('src', '&fresh=1&autologin=1&any=1&starter=1&bag=1');
  // ---------------- 4. Windchill = regular wild pilot (pt298u), not a gym boss
  const wc = await p.evaluate(async () => {
    const load = u => new Promise(res => { const im = new Image(); im.onload = () => res([im.naturalWidth, im.naturalHeight]); im.onerror = () => res([0, 0]); im.src = u; });
    const P = WS_PILOTS.get('Windchill');
    const cos = WS_DATA.COSMETICS['Windchill Cap'];
    const layer = WS_PLAYER.COSMETIC_TO_LAYER['Windchill Cap'];
    const icon = await load(`img/items/clothing/hat_${layer && layer.id}.webp`);
    const views = await Promise.all(['', 'front34/', 'side/', 'back34/', 'back/'].map(v => load(`img/player/${v}hat_windchill_cap.webp`)));
    const s0 = __ws.gymSlotOf(Date.UTC(2026, 10, 28)); let wcGym = 0;
    for (const id of ['g-a', 'g-b', 'g-c', 'g-d']) for (let k = s0; k < s0 + 600; k++) if (__ws.gymNaturalLeader(id, k).id === 'windchill') wcGym++;
    return { leaders: WS_DATA.LEADERS.length, inLeaders: WS_DATA.LEADERS.some(l => l.id === 'windchill'), wcGym, inPilots: WS_DATA.PILOTS.includes('Windchill'), id: P.id, name: P.name,
      bust: await load(P.bust), full: await load(P.full), cosSlot: cos && cos.slot, cosPilot: cos && cos.pilot, cosLeader: cos && cos.leaderId, layer, icon, views,
      sig: __ws.pilotSignature('Windchill'), arena: false };
  });
  check('4a. Windchill is NOT a gym boss: 11 bosses, never in the 2h gym rotation (2400 slots)', wc.leaders === 11 && !wc.inLeaders && wc.wcGym === 0, JSON.stringify({ leaders: wc.leaders, wcGym: wc.wcGym }));
  check('4b. Windchill is in the wild pilot roster like the other pilots (p077, bust 256 + full 264x352 load)',
    wc.inPilots && wc.id === 'p077' && wc.name === 'Windchill' && wc.bust[0] === 256 && wc.full[0] === 264 && wc.full[1] === 352, JSON.stringify(wc));
  check('4c. Windchill Cap still a hat cosmetic (from Windchill, no gym leader), icon + all 5 view layers load',
    wc.cosSlot === 'hat' && wc.cosPilot === 'Windchill' && !wc.cosLeader && wc.layer && wc.icon[0] > 0 && wc.views.every(v => v[0] > 0) && wc.sig && wc.sig.drop === 'Windchill Cap', JSON.stringify(wc));

  // ---------------- 5. wild encounter vs Windchill -> win -> cap drop (first win only), no boss win counted
  const before = await p.evaluate(async () => {
    __ws.save.cosmetics = __ws.save.cosmetics.filter(c => c !== 'Windchill Cap');
    __ws.save.drones.forEach(d => { d.hp = 9999; });
    const sp = Object.assign({}, __ws.spawns[0], { mon: 13, sex: 'm', shiny: false, evolved: false, key: 'wc-wild-1', pilot: 'Windchill' });
    __ws.startWildFight(sp);
    for (let i = 0; i < 60 && !(__ws.fight && document.querySelector('#f2-enemy')); i++) await new Promise(r => setTimeout(r, 200));
    return { bossWins: __ws.save.journal.bossWins, pilot: __ws.fight && __ws.fight.pilot };
  });
  await w(2200);
  const fightUi = await p.evaluate(() => { const t = document.querySelector('#layer > :last-child').innerText; const pics = [...document.querySelectorAll('#layer > :last-child img, #layer > :last-child canvas')].length; return { hasName: /Windchill/.test(t), pics }; });
  await p.screenshot({ path: path.join(DEX, 't298_windchill_pilot_encounter.png') });
  await p.screenshot({ path: path.join(DEX, 't321_windchill_encounter.png') });   // t321u: redrawn regular-pilot art
  check('5a. Wild encounter: Windchill is the pilot on the fight screen', before.pilot === 'Windchill' && fightUi.hasName, JSON.stringify({ before, fightUi }));
  await p.evaluate(() => { __ws.fight.enemy.hp = 0; __ws.winFight(); });
  await w(3500);
  const win = await p.evaluate(() => ({ cap: __ws.save.cosmetics.includes('Windchill Cap'), bossWins: __ws.save.journal.bossWins, badges: Object.keys(__ws.save.badges),
    txt: (document.querySelector('#layer > :last-child') || {}).innerText || '', toast: [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | ') }));
  await p.screenshot({ path: path.join(DEX, 't298_windchill_pilot_win.png') });
  check('5b. Beating him in the wild drops the Windchill Cap (shown on the win screen); no badge, no boss win',
    win.cap && win.bossWins === before.bossWins && !win.badges.includes('windchill') && /Windchill Cap/.test(win.txt), JSON.stringify({ cap: win.cap, bossWins: win.bossWins, badges: win.badges, txt: win.txt.slice(0, 200), toast: win.toast }));
  const again = await p.evaluate(async () => {
    __ws.closeAll(); const n0 = __ws.save.cosmetics.length;
    const sp = Object.assign({}, __ws.spawns[0], { mon: 33, sex: 'f', shiny: false, key: 'wc-wild-2', pilot: 'Windchill' });
    __ws.startWildFight(sp); for (let i = 0; i < 60 && !(__ws.fight && document.querySelector('#f2-enemy')); i++) await new Promise(r => setTimeout(r, 200));
    await new Promise(r => setTimeout(r, 1500)); __ws.fight.enemy.hp = 0; __ws.winFight(); await new Promise(r => setTimeout(r, 1500));
    return { dup: __ws.save.cosmetics.filter(c => c === 'Windchill Cap').length, drop: __ws.fight && __ws.fight.pilotDrop };
  });
  check('5c. Only the first win drops the cap (no duplicates)', again.dup === 1 && !again.drop, JSON.stringify(again));

  // ---------------- 6. Community Field duel: Windchill fields his own species (Galeforce / Yawti / Voltpup)
  const park = await p.evaluate(() => {
    const hits = []; let n = 0;
    for (let i = 0; i < 20000 && hits.length < 40; i++) { const pk = __ws.parkDuelPick({ id: 'field-' + i }, 4242); n++; if (pk.parkPilot === 'Windchill') hits.push(pk.m.num); }
    return { hits: hits.length, nums: [...new Set(hits)].sort((a, b) => a - b), n };
  });
  check('6. Community Field duels with Windchill use his signature species (Galeforce #033 / Yawti #013 / Voltpup #060)',
    park.hits > 0 && park.nums.every(x => [13, 33, 60].includes(x)), JSON.stringify(park));

  // ---------------- 7. Cap works in the wardrobe
  const ward = await p.evaluate(async () => {
    __ws.closeAll(); __ws.openWardrobe && __ws.openWardrobe(); await new Promise(r => setTimeout(r, 700));
    const hatTab = [...document.querySelectorAll('[data-cat], .cust-tab, button')].find(b => /hat/i.test(b.dataset.cat || '') || /^Hats?$/i.test((b.textContent || '').trim()));
    if (hatTab) hatTab.click(); await new Promise(r => setTimeout(r, 600));
    const btn = document.querySelector('[data-cos="Windchill Cap"]');
    if (btn) { btn.scrollIntoView({ block: 'center' }); btn.click(); }
    await new Promise(r => setTimeout(r, 900));
    return { btn: !!btn, unlocked: btn ? btn.classList.contains('unlocked') : false, worn: __ws.save.avatar.hat };
  });
  await p.screenshot({ path: path.join(DEX, 't298_windchill_pilot_cap.png') });
  check('7. Windchill Cap shows unlocked in the wardrobe and can be worn', ward.btn && ward.unlocked && ward.worn === 'windchill_cap', JSON.stringify(ward));

  // ---------------- 8. save migration from b46 test saves where he was a gym boss
  const mig = await p.evaluate(() => {
    const raw = { level: 18, journal: { bossWins: 3, wins: 30 }, badges: { windchill: 1764000000000, steele: 1764000000000 }, cosmetics: ['Carbon Freestyle Jacket'],
      leadersMet: { windchill: 1, steele: 1 }, gymLastBeaten: { g1: { group: 'windchill', slot: 5 }, g2: { group: 'steele', slot: 5 } }, gymCooldowns: { g1: Date.now() + 1000 } };
    const a = __ws.normalizeSave(JSON.parse(JSON.stringify(raw)));
    const b2 = __ws.normalizeSave(JSON.parse(JSON.stringify(a)));
    const onlyWc = __ws.normalizeSave({ level: 12, journal: { bossWins: 1 }, badges: { windchill: 1 } });
    return { badges: Object.keys(a.badges), bossWins: a.journal.bossWins, cap: a.cosmetics.includes('Windchill Cap'), jacket: a.cosmetics.includes('Carbon Freestyle Jacket'),
      met: Object.keys(a.leadersMet), glb: Object.keys(a.gymLastBeaten), again: b2.journal.bossWins, onlyWcWins: onlyWc.journal.bossWins, onlyWcBadges: Object.keys(onlyWc.badges).length, level: a.level };
  });
  check('8. b46 test saves migrate: Windchill badge/gym records dropped, his boss win removed from Gym Rat count (once), cap kept, nothing reset',
    !mig.badges.includes('windchill') && mig.badges.includes('steele') && mig.bossWins === 2 && mig.again === 2 && mig.cap && mig.jacket &&
    !mig.met.includes('windchill') && mig.glb.join() === 'g2' && mig.onlyWcWins === 0 && mig.onlyWcBadges === 0 && mig.level === 18, JSON.stringify(mig));

  // ---------------- 9. patch-note draft
  const notes = await p.evaluate(() => JSON.stringify(WS_DATA.PATCH_NOTES_DRAFT));
  check('9. Patch-notes draft: "New Wild Pilot: Windchill", no gym-boss wording for him', /New Wild Pilot: Windchill/.test(notes) && !/Windchill has joined the gym rotation|New Gym Boss/.test(notes), '');
  check('10. No page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close(); servers.forEach(s => s.close());
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
