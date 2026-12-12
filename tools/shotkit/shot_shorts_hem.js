// Shorts-hem screenshots: Pilot, Wardrobe, friend profile and map hero, day + night, for a given game-web root.
// usage: ROOT=/path/to/game-web OUT=/path/out PREFIX=before node tools/shotkit/shot_shorts_hem.js
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '../../game-web'));
const OUT = process.env.OUT || '/tmp/shorts'; const PREFIX = process.env.PREFIX || 'shot';
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const w = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const srv = http.createServer((q, s) => {
    const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
    s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const LOOKS = { m: { body: 'm', top: 'zip_hoodie', topColor: '#14B8A6', bottom: 'shorts', bottomColor: '#15803D', shoe: 'boots', shoeColor: '#F59E0B', hat: 'cap_fwd', hatColor: '#0EA5E9' },
                  f: { body: 'f', top: 'tee', topColor: '#E11D48', bottom: 'shorts', bottomColor: '#3B82F6', shoe: 'sneakers', hat: 'none' } };
  for (const night of [0, 1]) {
    const tag = night ? 'night' : 'day';
    const p = await b.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
    await p.goto('http://127.0.0.1:' + port + '/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22&mockfriends=1&night=' + night, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.save && __ws.friendsApi && __ws.friendsSnap && __ws.friendsSnap.status === 'ready', { timeout: 60000 });
    await w(1500);
    for (const g of ['m', 'f']) {
      await p.evaluate((look) => { __ws.save.avatar = WS_PLAYER.normalizeAvatar(Object.assign({}, __ws.save.avatar || {}, look)); __ws.closeAll && __ws.closeAll(); document.querySelectorAll('.toast,.friends-banner,.ach-banner').forEach(x => x.remove()); }, LOOKS[g]);
      const clipOf = async sel => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }, sel);
      // Pilot
      await p.evaluate(() => __ws.openPilot()); await w(1200);
      await p.screenshot({ path: OUT + '/' + PREFIX + '_pilot_' + g + '_' + tag + '.png' });
      let c = await clipOf('#pilot-herofull'); if (c) await p.screenshot({ path: OUT + '/' + PREFIX + '_pilot_zoom_' + g + '_' + tag + '.png', clip: { x: c.x + 30, y: c.y + c.height * 0.42, width: c.width - 60, height: c.height * 0.30 } });
      await p.evaluate(() => __ws.closeAll()); await w(300);
      // Wardrobe (bottoms tab)
      await p.evaluate(() => __ws.openWardrobe({ clothCat: 'bottom' })); await w(1400);
      await p.screenshot({ path: OUT + '/' + PREFIX + '_wardrobe_' + g + '_' + tag + '.png' });
      await p.evaluate(() => __ws.closeAll()); await w(300);
      // Friend profile
      await p.evaluate((look) => { try { __ws.friendsApi.getProfile = () => Promise.resolve({ ok: false }); } catch (e) {} const f = __ws.friendsSnap.friends.find(x => x.uid === 'uid-kathy'); f.look = { avatar: Object.assign({}, look), gear: {}, badges: 13 }; __ws.openFriendCharacter('uid-kathy'); }, LOOKS[g]);
      await w(1500);
      await p.screenshot({ path: OUT + '/' + PREFIX + '_friend_' + g + '_' + tag + '.png' });
      c = await clipOf('#friend-herofull'); if (c) await p.screenshot({ path: OUT + '/' + PREFIX + '_friend_zoom_' + g + '_' + tag + '.png', clip: { x: c.x + 30, y: c.y + c.height * 0.42, width: c.width - 60, height: c.height * 0.30 } });
      await p.evaluate(() => __ws.closeAll()); await w(600);
      // Map hero
      await w(1200);
      await p.screenshot({ path: OUT + '/' + PREFIX + '_map_' + g + '_' + tag + '.png' });
    }
    await p.close();
  }
  console.log('errors:', JSON.stringify(errs.slice(0, 5)));
  await b.close(); srv.close();
})();
