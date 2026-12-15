// Smoke test 33 (t258u): Achievements — Character screen button + icons, unlock/payout, non-blocking slide-down banner queue, no unlock mid-battle, save migration + backfill (paid once), screenshots dex/t258_*.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const SHOT_DIR = path.resolve(__dirname, 'shots_v095');
fs.mkdirSync(SHOT_DIR, { recursive: true });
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
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };
const DEX = path.resolve(__dirname, '../../dex');
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const ROOTQ = `http://127.0.0.1:${port}/index.html?feat_ach=1&mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915 });
  const boot = async q => {
    await p.goto(ROOTQ + q, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 30000 });
    await w(1500);
  };
  await boot('&fresh=1&autologin=1&any=1&starter=1&ach=1&bag=1');
  // 1. Character screen
  const c1 = await p.evaluate(async () => {
    __ws.openPilot(); await new Promise(r => setTimeout(r, 600));
    const ids = [...document.querySelectorAll('.pilot-grid .pilot-btn')].map(x => x.id);
    const ach = document.querySelector('#pl-ach'), lead = document.querySelector('#pl-leaders');
    return { ids, achLabel: ach && ach.innerText.replace(/\s+/g, ' '), achSvg: !!(ach && ach.querySelector('.pilot-btn-ic svg')), leadSvg: !!(lead && lead.querySelector('.pilot-btn-ic svg')), leadEmoji: lead ? lead.querySelector('.pilot-btn-ic').textContent.trim() : '?', overworldBag: !!document.getElementById('btn-dronebag') };
  });
  await p.screenshot({ path: path.join(DEX, 't258_character.png') });
  const grid = await p.$('.pilot-grid'); if (grid) await grid.screenshot({ path: path.join(DEX, 't258_character_buttons.png') });
  check('1. Character screen: Drone Bag replaced by Achievements (trophy SVG); Gym Leaders uses arm-curl SVG; overworld Drone Bag button still exists',
    c1.ids.join(',') === 'pl-outfit,pl-friends,pl-journal,pl-leaders,pl-ach' && c1.achSvg && c1.leadSvg && c1.leadEmoji === '' && c1.overworldBag && /Achievements/.test(c1.achLabel), JSON.stringify(c1));
  const c2 = await p.evaluate(async () => {
    document.querySelector('#pl-ach').click(); await new Promise(r => setTimeout(r, 500));
    const rows = document.querySelectorAll('.ach-row').length, locked = document.querySelectorAll('.ach-row.locked').length;
    const r = await new Promise(res => { __ws.closeAll(); setTimeout(res, 200); });
    return { rows, locked, unlocked: Object.keys(__ws.save.achievements.unlocked).length };
  });
  check('2. Fresh save: Achievements screen lists all 57 (incl. Xmas Major Award + Science Waller), all locked, nothing unlocked', c2.rows === 57 && c2.locked === 57 && c2.unlocked === 0, JSON.stringify(c2));
  // 3-5. unlock + payout + banner
  const u = await p.evaluate(async () => {
    const s = __ws.save; const xp0 = s.xp, lvl0 = s.level, glue0 = s.items.glue, lipo0 = s.items.lipo;
    const orbs0 = document.querySelectorAll('#orbs .item-orb').length;
    s.journal.km = 1.3; __ws.updateHud(); __ws.gainXp(0);
    window.__wsPersistProbe = true;
    __ws.save.updatedAt = 0; __ws.achCheck(); // same path persist() schedules
    await new Promise(r => setTimeout(r, 700));
    const banner = document.querySelector('#ach-banners .ach-banner');
    const cs = banner ? getComputedStyle(banner) : null, hcs = getComputedStyle(document.getElementById('ach-banners'));
    const rect = banner ? banner.getBoundingClientRect() : null;
    const hit = rect ? document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2) : null;
    return { unlocked: !!s.achievements.unlocked.walk1, backfilled: !!s.achievements.backfilled.walk1,
      xpGained: (s.level > lvl0) ? 'levelled' : s.xp - xp0, glue: s.items.glue - glue0, lipo: s.items.lipo - lipo0,
      orbs: document.querySelectorAll('#orbs .item-orb').length - orbs0,
      bannerText: banner ? banner.innerText.trim() : null, bannerLines: banner ? banner.querySelectorAll('b, small, div, p').length : -1, bannerSvg: !!(banner && banner.querySelector('svg')),
      pe: cs && cs.pointerEvents, hostPe: hcs.pointerEvents, top: rect && Math.round(rect.top), hitIsBanner: !!(hit && hit.closest && hit.closest('#ach-banners')), layers: document.querySelectorAll('#layer .layer-item').length,
      font: cs && cs.fontFamily };
  });
  await p.screenshot({ path: path.join(DEX, 't258_banner.png') });
  await p.screenshot({ path: path.join(DEX, 't258_banner_zoom.png'), clip: { x: 0, y: 0, width: 412, height: 120 } });
  check('3. Walking 1 km unlocks "Hop, Skip and a Jump" (not backfilled) and pays +40 XP, +1 Glue, +1 LiPo with side item bubbles',
    u.unlocked && !u.backfilled && (u.xpGained === 40 || u.xpGained === 'levelled') && u.glue === 1 && u.lipo === 1 && u.orbs >= 2, JSON.stringify(u));
  check('4. Banner = trophy icon + bold name (+ › tap hint, t323u), game font, slides from top', u.bannerSvg && u.bannerText.replace(/\s*›\s*$/, '') === 'Hop, Skip and a Jump' && u.bannerLines === 1 && u.top >= 0 && u.top < 60 && /Nunito/.test(u.font || ''), JSON.stringify({ t: u.bannerText, lines: u.bannerLines, top: u.top, font: u.font }));
  check('5. Banner opens nothing by itself; only the pill is tappable (t323u: tap -> Achievements), the strip around it passes taps through', u.pe === 'auto' && u.hostPe === 'none' && u.layers === 0, JSON.stringify({ pe: u.pe, hostPe: u.hostPe, hitIsBanner: u.hitIsBanner, layers: u.layers }));
  // tap-through: a click at the banner's spot reaches the HUD/map element underneath
  const tap = await p.evaluate(async () => {
    __ws.achCheck();
    const s = __ws.save; s.journal.spins = 25; s.journal.bossWins = 1; s.journal.karenCalls = 1;
    __ws.achCheck();
    await new Promise(r => setTimeout(r, 400));
    const seen = new Set(); let maxVisible = 0;
    const t0 = Date.now();
    while (Date.now() - t0 < 12500) {
      const vis = [...document.querySelectorAll('#ach-banners .ach-banner')];
      maxVisible = Math.max(maxVisible, vis.length);
      vis.forEach(v => seen.add((v.querySelector('.ach-banner-name') || v).innerText.trim()));
      await new Promise(r => setTimeout(r, 150));
    }
    return { seen: [...seen], maxVisible, log: __ws.achBanners.log.map(x => x.name) };
  });
  check('6. Several unlocks at once queue one banner at a time and all show', tap.seen.length >= 3 && tap.maxVisible <= 2 && ['Spin Doctor', 'Gym Rat', 'Let Me Speak To Your Manager'].every(n => tap.log.includes(n)), JSON.stringify(tap));
  // 7. nothing unlocks mid-battle; unlocks right after
  const fb = await p.evaluate(async () => {
    __ws.startWildFight(__ws.spawns[0]);
    for (let i = 0; i < 40 && !(__ws.fight && __ws.fight.enemy); i++) await new Promise(r => setTimeout(r, 200));
    __ws.save.journal.parkWins = 10;
    __ws.achCheck(); await new Promise(r => setTimeout(r, 300));
    const during = !!__ws.save.achievements.unlocked.field10;
    const bannersDuring = document.querySelectorAll('#ach-banners .ach-banner').length;
    __ws.fight.enemy.hp = 0; __ws.winFight(); await new Promise(r => setTimeout(r, 400));
    __ws.achCheck(); await new Promise(r => setTimeout(r, 300));
    const after = !!__ws.save.achievements.unlocked.field10;
    __ws.closeAll();
    return { during, bannersDuring, after };
  });
  check('7. No unlock/banner/payout during a battle; it unlocks once the battle ends', !fb.during && fb.bannersDuring === 0 && fb.after, JSON.stringify(fb));
  // screenshot the Achievements screen with mixed states + progress
  await p.evaluate(async () => {
    for (let i = 0; i < 80 && (__ws.achBanners.showing || document.querySelector('#levelup:not(.hidden)') || document.getElementById('levelup-rewards')); i++) {
      const lv = document.getElementById('levelup'); if (lv && !lv.classList.contains('hidden')) lv.click();
      const claim = document.getElementById('lu-rewards-claim'); if (claim) claim.click();
      await new Promise(r => setTimeout(r, 250));
    }
    for (let i = 0; i < 40 && document.querySelector('#orbs .item-orb'); i++) await new Promise(r => setTimeout(r, 250));
    __ws.save.journal.km = 3.4; __ws.save.journal.bandoSearches = 6; __ws.openAchievements(); await new Promise(r => setTimeout(r, 600));
  });
  await p.screenshot({ path: path.join(DEX, 't258_achievements_screen.png') });
  await p.evaluate(() => { const pad = document.querySelector('#ach-pad'); pad.scrollTop = 520; });
  await w(300);
  await p.screenshot({ path: path.join(DEX, 't258_achievements_screen_2.png') });
  const prog = await p.evaluate(() => { const r = document.querySelector('[data-ach="walk5"]'); return r ? r.innerText.replace(/\s+/g, ' ') : null; });
  check('8. Locked multi-step achievements show progress (e.g. walk 5 km)', /2\.11 \/ 3\.1 mi|3\.40 \/ 5 km/.test(prog || ''), prog);
  await p.evaluate(() => __ws.closeAll());
  // icon close-ups for review
  await p.evaluate(() => {
    const d = document.createElement('div'); d.id = 'icon-sheet';
    d.style.cssText = 'position:fixed;left:0;top:0;width:412px;height:240px;background:#F0F9FF;z-index:999;display:flex;align-items:center;justify-content:space-around;font:900 14px Nunito,sans-serif;color:#0F172A';
    const big = h => h.replace(/width="\d+" height="\d+"/, 'width="150" height="150"');
    d.innerHTML = `<div style="text-align:center">${big(document.querySelector('#pl-leaders .pilot-btn-ic') ? '' : '')}</div>`;
    document.body.appendChild(d);
  });
  await p.evaluate(() => {
    __ws.closeAll(); __ws.openPilot();
    const arm = document.querySelector('#pl-leaders .pilot-btn-ic').innerHTML, tro = document.querySelector('#pl-ach .pilot-btn-ic').innerHTML;
    const big = h => h.replace(/width="\d+" height="\d+"/, 'width="150" height="150"');
    document.getElementById('icon-sheet').innerHTML = `<div style="text-align:center">${big(arm)}<div>Gym Leaders</div></div><div style="text-align:center">${big(tro)}<div>Achievements</div></div>`;
  });
  await w(300);
  await p.screenshot({ path: path.join(DEX, 't258_icons.png'), clip: { x: 0, y: 0, width: 412, height: 240 } });
  await p.evaluate(() => { document.getElementById('icon-sheet').remove(); __ws.closeAll(); });
  // 9-11. migration of a pre-achievements save + backfill paid once
  const legacy = await p.evaluate(() => {
    const s = JSON.parse(JSON.stringify(__ws.save));
    delete s.achievements; ['catches', 'wildBeacons', 'karenCalls', 'merchBuys', 'evolves'].forEach(k => delete s.journal[k]);
    Object.assign(s.journal, { km: 6.2, bossWins: 1, spins: 30, pilotsMet: { HemmingsonFPV: 2 }, wins: 12, parkWins: 2, bandoSearches: 1 });
    s.level = 10; s.xp = 0; s.lastRewardedLevel = 10;
    const d0 = s.drones[0];
    s.drones.push(Object.assign({}, d0, { id: 'd-legacy-buy', starter: false, origin: 'RyFly' }));
    s.ownedClothes = ['top:merch_il_tee'];
    s.items = { props: 0, lipo: 0, glue: 0, iron: 0, vtx: 0, beacon: 0, karen: 0 };
    s.dexShiny = {}; s.badges = s.badges || {};
    s.updatedAt = Date.now() - 5000;
    const key = 'whoopscout.save.v1.mock-uid-123';
    localStorage.setItem(key, JSON.stringify(s));
    localStorage.setItem('whoopscout.mockcloud.players.mock-uid-123', JSON.stringify({ state: s, updatedAtMs: s.updatedAt, writes: 1 }));
    return true;
  });
  await boot('&autologin=1&any=1&ach=1');
  await w(1500);
  const mig = await p.evaluate(() => {
    const s = __ws.save, A = s.achievements;
    return { hasAch: !!A, needsBackfill: A.needsBackfill, unlocked: Object.keys(A.unlocked).sort(), backfilled: Object.keys(A.backfilled).sort(),
      catches: s.journal.catches, merchBuys: s.journal.merchBuys, level: s.level, items: s.items, km: s.journal.km, drones: s.drones.length,
      banners: __ws.achBanners.log.map(x => x.name).concat(__ws.achBanners.queue) };
  });
  const expectB = ['catch1', 'gym1', 'hemmingson', 'merch', 'spin25', 'walk1', 'walk5'];
  check('9. Old save migrates without reset (level/km/drones kept) and new counters are rebuilt (catches, merch buys)',
    mig.hasAch && mig.km === 6.2 && mig.drones >= 2 && mig.catches >= 1 && mig.merchBuys === 1 && mig.level >= 10, JSON.stringify({ km: mig.km, drones: mig.drones, catches: mig.catches, merch: mig.merchBuys, level: mig.level }));
  check('10. Backfill unlocks earned ones, marks them backfilled, pays them (items) and shows a compact banner set',
    JSON.stringify(mig.backfilled) === JSON.stringify(expectB) && JSON.stringify(mig.unlocked) === JSON.stringify(expectB) && mig.items.glue >= 5 && mig.items.vtx === 1 && mig.items.props === 1 && mig.banners.some(n => /^\+5 more achievements$/.test(n)),
    JSON.stringify({ backfilled: mig.backfilled, items: mig.items, banners: mig.banners }));
  const items1 = mig.items;
  await boot('&autologin=1&any=1&ach=1');
  await w(1500);
  const again = await p.evaluate(() => ({ dbg: JSON.stringify(__ws.save.achievements) + ' km=' + __ws.save.journal.km + ' xp=' + __ws.save.xp + ' L=' + __ws.save.level, unlocked: Object.keys(__ws.save.achievements.unlocked).length, items: __ws.save.items, log: __ws.achBanners.log.map(x => x.name), needsBackfill: __ws.save.achievements.needsBackfill }));
  check('11. Unlocked state persists across reload and nothing pays out twice', again.unlocked === 7 && again.log.length === 0 && !again.needsBackfill && JSON.stringify(again.items) === JSON.stringify(items1), JSON.stringify(again));
  // 12. older automated boots keep achievements off (no surprise XP in other smokes)
  await boot('&fresh=1&autologin=1&any=1&starter=1&lvl=30');
  await w(800);
  const off = await p.evaluate(() => ({ un: Object.keys(__ws.save.achievements.unlocked).length, ids: __ws.achCheck() }));
  check('12. Test boots without ?ach=1 never unlock (protects other smoke tests)', off.un === 0 && off.ids.length === 0, JSON.stringify(off));
  check('13. No page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  await b.close(); srv.close();
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
