const puppeteer = require('puppeteer-core');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = '/workspace/fpv-gps-game/game-web';
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } const ext = path.extname(f); r.writeHead(200, { 'Content-Type': ext === '.js' ? 'text/javascript' : ext === '.css' ? 'text/css' : ext === '.html' ? 'text/html' : 'application/octet-stream' }); r.end(d); }); }).listen(8771);
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); await p.setViewport({ width: 412, height: 915 });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://127.0.0.1:8771/index.html?mock=40.7812,-73.9665&nooverpass=1&fresh=1&autologin=1&slowmo=2');
  await new Promise(r => setTimeout(r, 5000));
  await p.evaluate(() => __ws.gainXp(200));
  for (const t of [4400, 4700, 5100, 5600]) {
    await new Promise(r => setTimeout(r, t - (p._last || 0))); p._last = t;
    const info = await p.evaluate(() => { const sh = [...document.querySelectorAll('.lu-num.shard')]; return { n: sh.length, cls: document.getElementById('levelup').className, first: sh[0] && getComputedStyle(sh[0]).transform.slice(0, 60), op: sh[0] && getComputedStyle(sh[0]).opacity }; });
    console.log(t, JSON.stringify(info));
    await p.screenshot({ path: `/tmp/lu-${t}.png` });
  }
  await b.close(); srv.close();
})();
