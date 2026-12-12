// Render real in-game WS_PLAYER composites for several avatars × angles into one PNG.
// usage: node render_avatar_grid.js out.png '<json array of avatar overrides>' [angles csv] [cropTopFrac,cropBotFrac]
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = process.env.GW ? path.resolve(process.env.GW) : path.resolve(__dirname, '../../game-web');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.svg': 'image/svg+xml' };
const SC = Number(process.env.SC || 1);
const out = process.argv[2], avatars = JSON.parse(process.argv[3] || '[{}]');
const angles = (process.argv[4] || 'front,front34,side,back34,back').split(',');
const crop = (process.argv[5] || '0,1').split(',').map(Number);
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
});
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); if (process.env.STAGE) await p.evaluateOnNewDocument(() => { window.WS_CLOTHING_STAGING = true; });
  await p.goto(`http://127.0.0.1:${srv.address().port}/index.html?nomap=1&noradio=1&noweather=1&nooverpass=1`, { waitUntil: 'domcontentloaded' });
  await p.evaluate((s, bg) => { window.__SC = s; if (bg) window.__BG = bg; }, SC, process.env.BG || ''); await p.waitForFunction(() => window.WS_PLAYER, { timeout: 20000 });
  const data = await p.evaluate(async (avatars, angles, crop) => {
    const P = window.WS_PLAYER, CW = 300 * (window.__SC||1), CH = 400 * (window.__SC||1);
    const ch = Math.round(CH * (crop[1] - crop[0]));
    const c = document.createElement('canvas'); c.width = CW * angles.length; c.height = ch * avatars.length;
    const ctx = c.getContext('2d'); ctx.fillStyle = (window.__BG||'#9ccfa6'); ctx.fillRect(0, 0, c.width, c.height);
    const draw = () => {
      let all = true;
      avatars.forEach((ov, r) => angles.forEach((ang, i) => {
        const av = P.normalizeAvatar(Object.assign(P.defaultAvatar(ov.body || 'm'), ov));
        const tmp = document.createElement('canvas'); tmp.width = CW; tmp.height = CH;
        const ok = P.composeFull(tmp.getContext('2d'), 0, 0, CW, CH, av, ov.__gear || {}, null, { angle: ang });
        const res = P.composeOffscreen(av, ov.__gear || {}, null, ang); if (!res.allLoaded) all = false;
        ctx.drawImage(tmp, 0, CH * crop[0], CW, ch, i * CW, r * ch, CW, ch);
      }));
      return all;
    };
    for (let k = 0; k < 60; k++) { ctx.fillRect(0, 0, c.width, c.height); if (draw()) break; await new Promise(r => setTimeout(r, 150)); }
    ctx.fillStyle = (window.__BG||'#9ccfa6'); ctx.fillRect(0, 0, c.width, c.height); draw();
    return c.toDataURL('image/png');
  }, avatars, angles, crop);
  fs.writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'));
  await b.close(); srv.close();
})();
