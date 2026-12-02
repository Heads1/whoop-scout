const puppeteer = require('puppeteer-core');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = '/workspace/fpv-gps-game/game-web';
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } const ext = path.extname(f); r.writeHead(200, { 'Content-Type': ext === '.js' ? 'text/javascript' : ext === '.css' ? 'text/css' : ext === '.html' ? 'text/html' : 'application/octet-stream' }); r.end(d); }); }).listen(8773);
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); await p.setViewport({ width: 412, height: 915 });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://127.0.0.1:8773/index.html?mock=40.7812,-73.9665&nooverpass=1&fresh=1&autologin=1&slowmo=2');
  await new Promise(r => setTimeout(r, 5000));
  await p.evaluate(() => __ws.gainXp(200));
  await p.waitForFunction(() => document.querySelectorAll('.lu-num.shard').length > 0, { polling: 'raf' });
  console.log(await p.evaluate(() => JSON.stringify(document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.target.classList.contains('shard')).slice(0,3).map(a => { a.pause(); a.currentTime = a.effect.getTiming().duration * 0.34; return [a.playState, a.currentTime, a.effect.getTiming().duration, getComputedStyle(a.effect.target).transform, getComputedStyle(a.effect.target).transformOrigin, getComputedStyle(a.effect.target).fontSize]; }))));
  await p.screenshot({ path: '/tmp/lu-a.png' });
  console.log(await p.evaluate(() => { const s = document.querySelector('.lu-num.shard'); const r = s.getBoundingClientRect(); return JSON.stringify({ r, clip: s.style.clipPath.slice(0, 80), vis: getComputedStyle(s).visibility, col: getComputedStyle(s).color }); }));
  await b.close(); srv.close();
})();
