// t246u: win/reward screen text contrast audit + before/after screenshots. Usage: node t246_contrast.js <before|after>
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const DEX_DIR = path.resolve(__dirname, '../../dex');
fs.mkdirSync(DEX_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.mp3': 'audio/mpeg', '.json': 'application/json'
};
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const { auditFn } = require('./contrast_lib');
const TAG = process.argv[2] || 'after';
const check = (name, ok, info = '') => {
  results.push([name, !!ok]);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
};

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport({ width: 412, height: 915 });
  p.on('pageerror', e => errs.push(e.message));
  p.on('dialog', d => d.accept());
  const boot = async (extra) => {
    await p.goto(BASE + extra, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0, { timeout: 30000 });
    await w(1200);
  };
  await boot('&fresh=1&autologin=1&any=1&starter=1&lvl=24&bag=1&bux=2000');
  const audit = async (sel) => p.evaluate(`(${auditFn.toString()})(${JSON.stringify(sel)})`);
  const report = {};
  // 1. gym boss win with the GYM BOSS GEAR UNLOCKED card
  await p.evaluate(async () => {
    __ws.save.items.props = 3;
    const g = __ws.spots.find(s => s.kind === 'gym');
    __ws.save.gymCooldowns[g.id] = 0;
    __ws.openGym(g); await new Promise(r => setTimeout(r, 400));
    document.getElementById('bg-boss').click();
    for (let i = 0; i < 40 && !(__ws.fight && __ws.fight.enemy); i++) await new Promise(r => setTimeout(r, 200));
    await new Promise(r => setTimeout(r, 600));
    const f = __ws.fight;
    if (f.enemyTeam) { f.enemyIdx = f.enemyTeam.length - 1; }
    f.enemy.hp = 0;
    __ws.winFight();
  });
  await w(1500);
  const banner = await p.$('.boss-cosmetic-banner');
  report.gym = await audit('#layer .layer-item:last-child');
  await p.screenshot({ path: path.join(DEX_DIR, `t246_gym_win_${TAG}.png`) });
  if (banner) await banner.screenshot({ path: path.join(DEX_DIR, `t246_gear_card_${TAG}.png`) });
  report.card = banner ? await audit('.boss-cosmetic-banner') : null;
  await p.evaluate(() => __ws.closeAll()); await w(400);
  // 2. wild win
  await p.evaluate(async () => {
    __ws.startWildFight(__ws.spawns[0]);
    for (let i = 0; i < 40 && !(__ws.fight && __ws.fight.enemy); i++) await new Promise(r => setTimeout(r, 200));
    await new Promise(r => setTimeout(r, 600));
    __ws.fight.enemy.hp = 0; __ws.winFight();
  });
  await w(1500);
  report.wild = await audit('#layer .layer-item:last-child');
  await p.screenshot({ path: path.join(DEX_DIR, `t246_wild_win_${TAG}.png`) });
  await p.evaluate(() => __ws.closeAll()); await w(300);
  // 3. level-up rewards popup
  await p.evaluate(async () => { try { __ws.openLevelRewardsPopup({ from: 24, to: 25, reward: { glue: 1, lipo: 1, beacon: 1 } }); } catch (e) { __ws.gainXp(__ws.xpNeed(__ws.save.level) + 5); } });
  await w(1200);
  report.levelup = await audit('body');
  await p.screenshot({ path: path.join(DEX_DIR, `t246_levelup_${TAG}.png`) });
  const low = {};
  for (const [k, v] of Object.entries(report)) if (v) low[k] = v.filter(x => x.ratio < 4.5);
  console.log(JSON.stringify({ card: report.card, low }, null, 1));
  fs.writeFileSync(`/tmp/t246_${TAG}.json`, JSON.stringify(report, null, 1));
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(2); });
