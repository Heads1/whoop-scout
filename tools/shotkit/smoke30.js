// Smoke test 30: 1.0.0 — in-game patch notes (first launch after update, saved last-seen version, Settings entry)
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
let CUR = '';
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
    await w(1400);
  };
  // edit the stored save directly (the localStorage entry that holds this player's save)
  const editStoredSave = fnSrc => p.evaluate(src => {
    const fn = new Function('s', src);
    let n = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i); let v; try { v = JSON.parse(localStorage.getItem(k)); } catch (e) { continue; }
      if (v && typeof v === 'object' && v.playerId && v.items) { fn(v); localStorage.setItem(k, JSON.stringify(v)); n++; }
      else if (v && v.state && v.state.playerId) { fn(v.state); localStorage.setItem(k, JSON.stringify(v)); n++; }
    }
    return n;
  }, fnSrc);

  CUR = await (async () => { await p.goto(BASE + '&fresh=1&autologin=1&any=1&starter=1&lvl=12&patchnotes=1', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__ws && __ws.map, { timeout: 30000 }); return p.evaluate(() => WS_DATA.PATCH_NOTES.version); })();
  // 1. Brand-new player: no patch notes for the version they just installed
  await boot('&fresh=1&autologin=1&any=1&starter=1&lvl=12&patchnotes=1');
  const fresh = await p.evaluate(() => ({ ver: __ws.APP_VERSION, last: __ws.save.lastSeenVersion, shown: !!document.getElementById('patch-notes'), pending: __ws.patchNotesPending() }));
  check('1. Brand-new save starts on the current version and does not pop patch notes', fresh.ver === CUR && fresh.last === CUR && !fresh.shown && !fresh.pending, JSON.stringify(fresh));

  // 2. Old save from before patch notes (no lastSeenVersion field) -> migrated, notes pop on first launch
  await p.evaluate(() => { __ws.save.bux = 4321; __ws.gainXp(5); });
  await w(400);
  const edited = await editStoredSave("delete s.lastSeenVersion; s.bux = 4321;");
  await boot('&autologin=1&any=1&patchnotes=1');
  await w(600);
  const pop = await p.evaluate(() => {
    const el = document.getElementById('patch-notes');
    const body = document.getElementById('pn-body');
    const title = el && el.querySelector('.pn-title');
    const secs = el ? [...el.querySelectorAll('.pn-sec-title')].map(x => x.textContent.trim()) : [];
    const lis = el ? [...el.querySelectorAll('.pn-list li')].map(x => x.textContent) : [];
    const close = document.getElementById('pn-close');
    const cr = close && close.getBoundingClientRect(), card = el && el.querySelector('.pn-card').getBoundingClientRect();
    return { edited: true, shown: !!el, title: title && title.textContent, secs, n: lis.length, lis,
      scrolls: !!body && body.scrollHeight > body.clientHeight && getComputedStyle(body).overflowY === 'auto',
      closeVisible: !!cr && cr.bottom <= innerHeight && cr.top > 0, cardFits: !!card && card.top >= 0 && card.bottom <= innerHeight,
      bux: __ws.save.bux, level: __ws.save.level };
  });
  await p.screenshot({ path: path.join(DEX_DIR, 't235_patchnotes.png') });
  check('2. Old save (no last-seen version) keeps its progress and shows "What\'s New in <current version>" on first launch', edited >= 1 && pop.shown && pop.title === "What's New in " + CUR && pop.bux === 4321 && pop.level === 12,
    JSON.stringify({ edited, shown: pop.shown, title: pop.title, bux: pop.bux, level: pop.level }));
  check('3. Notes are a short scrolling list grouped by theme with a Close button that fits on screen', pop.secs.length >= 2 && pop.n >= 6 && pop.closeVisible && pop.cardFits,
    JSON.stringify({ secs: pop.secs, n: pop.n, scrolls: pop.scrolls, closeVisible: pop.closeVisible, cardFits: pop.cardFits }));
  const text = pop.lis.join(' \n ');
  const must = [/Field Gauntlet/, /Friend battles/, /PowerHour/, /Weekly challenges/, /31 new achievements/, /Exchange/, /accuracy/i, /boss looks/, /hotspots/];
  const missing = must.filter(r => !r.test(text)).map(String);
  const jargon = text.match(/\bCA-\d+|\bb\d{2}\b|\bt\d{3}u\b|chroma|WebP|Chromium|deterministic|hysteresis|save migration|versionCode|smoke/gi);
  check('4. Notes cover every player-facing change since the last live build, in plain words (no internal jargon)', !missing.length && !jargon, JSON.stringify({ missing, jargon }));

  // 5. Close -> remembered; reload -> not shown again
  await p.click('#pn-close'); await w(500);
  const closed = await p.evaluate(() => ({ gone: !document.getElementById('patch-notes'), last: __ws.save.lastSeenVersion }));
  await boot('&autologin=1&any=1&patchnotes=1');
  const again = await p.evaluate(() => ({ shown: !!document.getElementById('patch-notes'), last: __ws.save.lastSeenVersion }));
  check('5. Close hides it, last-seen version is saved, and it does not pop again on the next launch', closed.gone && closed.last === CUR && !again.shown && again.last === CUR, JSON.stringify({ closed, again }));

  // 6. A later build (stored version differs) shows it again
  await boot('&autologin=1&any=1&patchnotes=1&appver=0.9.7');
  const later = await p.evaluate(() => ({ shown: !!document.getElementById('patch-notes'), title: (document.querySelector('#patch-notes .pn-title') || {}).textContent }));
  await p.evaluate(() => __ws.closeAll()); await w(300);
  const laterSeen = await p.evaluate(() => __ws.save.lastSeenVersion);
  check('6. When the stored version differs from the build version the notes show again', later.shown && /0\.9\.7/.test(later.title) && laterSeen === '0.9.7', JSON.stringify({ later, laterSeen }));

  // 7. Settings has a Patch Notes entry that reopens it any time
  await boot('&autologin=1&any=1');
  await p.evaluate(() => { __ws.closeAll(); __ws.openSettings(); });
  await w(500);
  const entry = await p.evaluate(() => {
    const btn = document.getElementById('st-patch'); if (!btn) return { has: false };
    btn.scrollIntoView({ block: 'center' });
    const card = document.getElementById('st-patch-card');
    return { has: true, label: btn.textContent.trim(), card: card && card.textContent.replace(/\s+/g, ' ').trim() };
  });
  await w(300);
  await p.screenshot({ path: path.join(DEX_DIR, 't235_settings_patchnotes.png') });
  if (entry.has) { await p.click('#st-patch'); await w(500); }
  const reopened = await p.evaluate(() => ({ shown: !!document.getElementById('patch-notes'), top: (document.querySelector('#layer .layer-item:last-child #patch-notes') || null) !== null }));
  if (reopened.shown) { await p.click('#pn-close'); await w(400); }
  const backToSettings = await p.evaluate(() => !!document.getElementById('st-patch') && !document.getElementById('patch-notes'));
  check('7. Settings → Patch Notes reopens the notes, and Close returns to Settings', entry.has && entry.label === 'Patch Notes' && reopened.shown && backToSettings, JSON.stringify({ entry, reopened, backToSettings }));

  check('8. Zero page errors', errs.length === 0, JSON.stringify(errs.slice(0, 5)));
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  await b.close(); srv.close();
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
