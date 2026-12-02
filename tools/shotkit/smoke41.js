// Smoke test 41 (t323u): achievement banners are tappable -> Achievements screen. One tap only, queued during battle,
// inert when the achievements flag is off. Screenshot dex/t323_achievement_toast_tap.png (toast | after tap).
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
  const base = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const open = async q => {
    const p = await b.newPage(); p._errs = []; p.on('pageerror', e => p._errs.push(e.message));
    await p.setViewport({ width: 412, height: 915 });
    await p.goto(base + q, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 40000 });
    await w(1500); return p;
  };
  const tapBanner = async p => { const el = await p.waitForSelector('#ach-banners .ach-banner.in', { timeout: 4000 }); const bx = await el.boundingBox(); await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2); return bx; };
  const p = await open('');

  // 1. map: banner -> tap -> Achievements screen
  await p.evaluate(() => { __ws.closeAll(); __ws.achBanner(['Dex-terity']); });
  await w(900);
  const shotA = path.join('/tmp', 't323_a.png'); await p.screenshot({ path: shotA });
  const pe = await p.evaluate(() => getComputedStyle(document.querySelector('#ach-banners .ach-banner')).pointerEvents);
  await tapBanner(p);
  await w(900);
  const after = await p.evaluate(() => ({ pad: document.querySelectorAll('#ach-pad').length, banners: document.querySelectorAll('#ach-banners .ach-banner:not(.out)').length, title: (document.querySelector('#layer > :last-child') || {}).innerText.slice(0, 40) }));
  const shotB = path.join('/tmp', 't323_b.png'); await p.screenshot({ path: shotB });
  check('1. Banner is tappable on the map; tap dismisses it and opens the Achievements screen', pe === 'auto' && after.pad === 1 && after.banners === 0 && /Achievements/.test(after.title), JSON.stringify({ pe, after }));

  // 2. double tap / repeated taps: only one Achievements layer, nothing underneath opened
  await p.evaluate(() => { __ws.closeAll(); __ws.achBanner(['First Flight', 'Gym Rat']); });
  await w(900);
  const bx = await tapBanner(p);
  await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2); await w(120);
  await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2);
  await w(1200);
  const dbl = await p.evaluate(() => ({ pad: document.querySelectorAll('#ach-pad').length, layers: document.querySelectorAll('#layer > *').length, banners: document.querySelectorAll('#ach-banners .ach-banner:not(.out)').length }));
  check('2. Double/triple tap opens exactly one Achievements screen; queued banners are dropped', dbl.pad === 1 && dbl.banners === 0, JSON.stringify(dbl));

  // 3. during battle: queued, fight untouched, opens after the fight closes
  await p.evaluate(async () => {
    __ws.closeAll();
    const s0 = Object.assign({}, __ws.spawns[0], { key: 'ach-tap-fight', evolved: false });
    __ws.startWildFight(s0);
    for (let i = 0; i < 60 && !(__ws.fight && document.querySelector('#f2-enemy')); i++) await new Promise(r => setTimeout(r, 200));
  });
  await w(2000);
  await p.evaluate(() => __ws.achBanner(['Bando Bandit']));
  await w(900);
  await tapBanner(p);
  await w(900);
  const inF = await p.evaluate(() => ({ pad: document.querySelectorAll('#ach-pad').length, fight: !!__ws.fight, enemy: !!document.querySelector('#f2-enemy'), pending: __ws.achOpenPending }));
  await p.evaluate(() => { try { __ws.onCmd('flee'); } catch (e) { } });
  await w(2500);
  await p.evaluate(() => { if (__ws.fight) __ws.closeAll(); });   // leave the fight (flee screen) if it is still up
  await p.evaluate(async () => { for (let i = 0; i < 30 && !document.querySelector('#ach-pad'); i++) await new Promise(r => setTimeout(r, 200)); });
  const postF = await p.evaluate(() => ({ pad: document.querySelectorAll('#ach-pad').length, fight: !!__ws.fight, pending: __ws.achOpenPending }));
  check('3. In battle: tap queues the screen (fight untouched), it opens once the fight is closed', inF.pad === 0 && inF.fight && inF.enemy && inF.pending && postF.pad === 1 && !postF.fight && !postF.pending, JSON.stringify({ inF, postF }));
  check('4. No page errors', p._errs.length === 0, p._errs.slice(0, 3).join(' | '));

  // 5. flag off (live-like): no banners from achievements; a stray banner tap does nothing
  const q = await open('&feat_ach=0');
  const off = await q.evaluate(async () => { __ws.closeAll(); __ws.achBanner(['X']); await new Promise(r => setTimeout(r, 900)); const bn = document.querySelector('#ach-banners .ach-banner'); if (bn) bn.click(); await new Promise(r => setTimeout(r, 700)); return { pad: document.querySelectorAll('#ach-pad').length, flag: !!(window.WS_DATA.FEATURES || {}).achievements }; });
  check('5. Achievements flag OFF: tapping does not open anything', !off.flag && off.pad === 0, JSON.stringify(off));

  // composite screenshot
  const sharp = null; void sharp;
  await p.evaluate(() => 0);
  require('child_process').execSync(`python3 -c "from PIL import Image,ImageDraw;a=Image.open('${shotA}').convert('RGB');b=Image.open('${shotB}').convert('RGB');s=Image.new('RGB',(a.width*2+20,a.height),'white');s.paste(a,(0,0));s.paste(b,(a.width+20,0));d=ImageDraw.Draw(s);d.text((10,a.height-20),'1) banner (tap it)',fill='black');d.text((a.width+30,a.height-20),'2) after tap: Achievements',fill='black');s.save('${path.join(DEX, 't323_achievement_toast_tap.png')}')"`);
  await b.close(); srv.close();
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
