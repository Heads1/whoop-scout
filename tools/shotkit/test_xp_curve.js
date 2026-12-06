// Option B XP curve: 1-30 unchanged, steeper after 30/40; a mid-level
// save keeps its level and leftover XP on load (no demotion, no extra dings).
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const DEX = path.resolve(__dirname, '../../dex');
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
const check = (name, ok, detail = '') => {
  results.push([name, !!ok, detail]);
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? '  — ' + detail : ''));
};

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const PORT = srv.address().port;
  const BASE = `http://127.0.0.1:${PORT}/?mock=40.78,-73.97&mockcloud=1&nooverpass=1&noweather=1&noradio=1&time=day&weather=clear&fresh=1&autologin=1&any=1&starter=1&bag=1`;
  const b = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']
  });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915 });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.save && __ws.xpNeed && __ws.normalizeSave && __ws.gainXp, { timeout: 40000 });
  await w(600);

  const curve = await p.evaluate(() => {
    const need = L => __ws.xpNeed(L);
    const old = L => Math.round(100 + 55 * L + 12.5 * L * L + 0.10 * L * L * L);
    const same = [];
    for (let L = 1; L <= 30; L++) same.push(need(L) === old(L));
    let cum10 = 0, cum20 = 0, cum30 = 0;
    for (let L = 1; L < 10; L++) cum10 += need(L);
    for (let L = 1; L < 20; L++) cum20 += need(L);
    for (let L = 1; L < 30; L++) cum30 += need(L);
    return {
      sameEarly: same.every(Boolean),
      l1: need(1), l5: need(5), l10: need(10), l20: need(20), l30: need(30),
      l40: need(40), l50: need(50), l52: need(52), l60: need(60), l90: need(90),
      cum10, cum20, cum30
    };
  });
  check('1-30 match the original curve', curve.sameEarly && curve.l5 === 700 && curve.l10 === 2000 && curve.l20 === 7000 && curve.l30 === 15700,
    JSON.stringify({ l5: curve.l5, l10: curve.l10, l20: curve.l20, l30: curve.l30, sameEarly: curve.sameEarly }));
  check('early totals unchanged (10:7140, 20:46835, 30:152685)',
    curve.cum10 === 7140 && curve.cum20 === 46835 && curve.cum30 === 152685,
    JSON.stringify({ cum10: curve.cum10, cum20: curve.cum20, cum30: curve.cum30 }));
  check('Option B high levels (40:33700, 50:141600, 52:199101, 60:645000, 90:8134200)',
    curve.l40 === 33700 && curve.l50 === 141600 && curve.l52 === 199101 && curve.l60 === 645000 && curve.l90 === 8134200,
    JSON.stringify({ l40: curve.l40, l50: curve.l50, l52: curve.l52, l60: curve.l60, l90: curve.l90 }));

  const loaded = await p.evaluate(() => {
    const raw = {
      level: 52, xp: 20000, lastRewardedLevel: 52, bux: 800,
      journal: { fights: 200, spins: 180, catches: 40, parkWins: 20, evolves: 3, km: 12 },
      resetEpoch: 1
    };
    const s = __ws.normalizeSave(raw);
    return { level: s.level, xp: s.xp, lastRewardedLevel: s.lastRewardedLevel, need: __ws.xpNeed(s.level) };
  });
  check('level-52 save with leftover XP stays 52 after load, XP and chests unchanged',
    loaded.level === 52 && loaded.xp === 20000 && loaded.lastRewardedLevel === 52 && loaded.xp < loaded.need,
    JSON.stringify(loaded));

  const missingChest = await p.evaluate(() => {
    const s = __ws.normalizeSave({ level: 52, xp: 20000, journal: { fights: 10 }, resetEpoch: 1 });
    return { level: s.level, xp: s.xp, lastRewardedLevel: s.lastRewardedLevel };
  });
  check('level-52 save missing lastRewardedLevel starts chests at 52 (no retroactive flood)',
    missingChest.level === 52 && missingChest.xp === 20000 && missingChest.lastRewardedLevel === 52,
    JSON.stringify(missingChest));

  const almostDinged = await p.evaluate(() => {
    // Old xpNeed(52) was 50821. A pilot 1 XP short of leveling under the old curve
    // must stay 52 under the new, longer bar.
    const raw = { level: 52, xp: 50820, lastRewardedLevel: 52, resetEpoch: 1 };
    const s = __ws.normalizeSave(raw);
    return { level: s.level, xp: s.xp, lastRewardedLevel: s.lastRewardedLevel, need: __ws.xpNeed(52) };
  });
  check('old almost-full level-52 bar does not ding on load',
    almostDinged.level === 52 && almostDinged.xp === 50820 && almostDinged.lastRewardedLevel === 52 && almostDinged.xp < almostDinged.need,
    JSON.stringify(almostDinged));

  const afterGain = await p.evaluate(() => {
    const S = __ws.save;
    S.level = 52;
    S.xp = 20000;
    S.lastRewardedLevel = 52;
    __ws.updateHud();
    __ws.gainXp(50, { raw: true });
    return {
      level: S.level, xp: S.xp, lastRewardedLevel: S.lastRewardedLevel,
      hudLvl: (document.getElementById('hud-lvl-text') || {}).textContent || '',
      hudWidth: (document.getElementById('hud-xp') || {}).style && document.getElementById('hud-xp').style.width
    };
  });
  const expectPct = Math.round(100 * 20050 / 199101);
  check('small XP grant at 52 stays on 52 and does not re-grant chests',
    afterGain.level === 52 && afterGain.xp === 20050 && afterGain.lastRewardedLevel === 52,
    JSON.stringify(afterGain));
  check('HUD level and XP bar use the new level-52 need',
    afterGain.hudLvl.includes('52') && afterGain.hudWidth === expectPct + '%',
    JSON.stringify({ ...afterGain, expectPct }));

  // Pilot screen screenshot at a mid-50s bar so the new need is readable.
  const shot = await p.evaluate(() => {
    const S = __ws.save;
    S.level = 50;
    S.xp = 50000;
    S.lastRewardedLevel = 50;
    __ws.updateHud();
    __ws.closeAll();
    __ws.openPilot();
    return {
      level: S.level, xp: S.xp, need: __ws.xpNeed(50),
      fill: (document.getElementById('pilot-xp-fill') || {}).style && document.getElementById('pilot-xp-fill').style.width,
      txt: (document.getElementById('pilot-xp-txt') || {}).textContent || ''
    };
  });
  await w(700);
  const shotPct = Math.round(100 * 50000 / 141600);
  check('pilot screen XP text uses the new level-50 need (141600)',
    shot.level === 50 && shot.need === 141600 && shot.fill === shotPct + '%' && /50000/.test(shot.txt.replace(/,/g, '')) && /141600/.test(shot.txt.replace(/,/g, '')),
    JSON.stringify(shot));
  const shotPath = path.join(DEX, 'xp_curve_lvl50.png');
  await p.screenshot({ path: shotPath });
  check('wrote dex/xp_curve_lvl50.png', fs.existsSync(shotPath) && fs.statSync(shotPath).size > 1000, shotPath);

  check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));

  const fail = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - fail} passed, ${fail} failed`);
  await b.close();
  srv.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
