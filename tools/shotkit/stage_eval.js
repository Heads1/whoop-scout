// Evaluate an expression in the game page (with WS_CLOTHING_STAGING on unless STAGE=0) and print the JSON result.
// usage: node stage_eval.js '<js expression returning JSON-able>'
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
});
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage();
  if (process.env.STAGE !== '0') await p.evaluateOnNewDocument(() => { window.WS_CLOTHING_STAGING = true; });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html?nomap=1&noradio=1&noweather=1&nooverpass=1', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.WS_PLAYER && window.WS_DATA, { timeout: 20000 });
  const out = await p.evaluate(process.argv[2]);
  console.log(JSON.stringify(out));
  await b.close(); srv.close();
})();
