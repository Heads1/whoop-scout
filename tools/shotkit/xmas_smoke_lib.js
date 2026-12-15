// Shared helpers for the Xmas Day / Xmas end smokes: static server + headless Chrome + PASS/FAIL printer.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json' };
exports.w = ms => new Promise(r => setTimeout(r, ms));
exports.check = (name, ok, detail = '') => console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? '  — ' + detail : ''));
// libOpts.nwcUnlock: NWC smokes only. The shipped NWC hard off switch (WS_DATA.NWC_EVENT.hardOff = true) is flipped off
// in-test before any page script runs, so the event itself can still be exercised.
exports.launch = async function (libOpts = {}) {
  const srv = http.createServer((q, s) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    const f = path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
    s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(s);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  // extra: query string pieces. offsetTo(ts): pretend the server clock reads ts (needs clockguard=1&srvoffset=)
  async function open(extra, opts = {}) {
    const p = await b.newPage();
    p.on('pageerror', e => errs.push(e.message));
    if (libOpts.nwcUnlock) await p.evaluateOnNewDocument(() => {
      let d;
      Object.defineProperty(window, 'WS_DATA', { configurable: true, enumerable: true, get() { return d; }, set(v) { d = v; try { if (v && v.NWC_EVENT) v.NWC_EVENT.hardOff = false; } catch (e) {} } });
    });
    if (opts.init) await p.evaluateOnNewDocument(opts.init, opts.initArg);   // smoke_powerhour: freeze the phone clock before any page script runs
    await p.setViewport({ width: 412, height: 915 });
    const fresh = opts.fresh === false ? '' : '&fresh=1';
    await p.goto(`http://127.0.0.1:${port}/index.html?mock=${opts.mock || '40.7812,-73.9665'}&nooverpass=1&noweather=1&noradio=1&hour=13${fresh}&autologin=1&any=1&starter=1&bag=1&lvl=22${extra || ''}`, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.xmasDayCtx && __ws.save, { timeout: 45000 });
    await exports.w(opts.settle == null ? 1500 : opts.settle);
    return p;
  }
  return { open, errs, port, close: async () => { await b.close(); srv.close(); } };
};
// pretend "now" (server time) is `ts`: returns the &clockguard=1&srvoffset= query piece
exports.at = ts => `&clockguard=1&srvoffset=${Math.round(ts - Date.now())}`;
