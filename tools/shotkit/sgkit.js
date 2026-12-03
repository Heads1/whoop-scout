// Shared helpers for the save-guard smokes (hotfix 1.0.2b). Everything runs against the mock cloud in game-web (no network, no Firebase).
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const UID = 'mock-uid-123';
const SAVE_KEY = 'whoopscout.save.v1.' + UID;
const CLOUD_KEY = 'whoopscout.mockcloud.players.' + UID;
const BAK = i => 'ws_bak_' + UID + '_' + i;
const CONFLICT_KEY = 'ws_conflict_' + UID, CORRUPT_KEY = 'ws_corrupt_' + UID, PRERESET_KEY = 'ws_prereset_' + UID;
const w = ms => new Promise(r => setTimeout(r, ms));

// A realistic save fixture. Only the fields the tests look at are set; the game fills the rest on load.
function mkSave(o = {}) {
  const drones = [];
  for (let i = 0; i < (o.drones == null ? 3 : o.drones); i++) drones.push({ id: 'd-fx-' + i, mon: (i % 20) + 1, species: 'Sparky', name: 'Fx ' + i, rarity: 'common' });
  return Object.assign({
    schemaVersion: 1, playerId: 'p-fx', createdAt: 1700000000000, updatedAt: o.updatedAt || Date.now(), ownerUid: UID,
    level: o.level || 1, xp: o.xp || 0, bux: o.bux == null ? 300 : o.bux,
    items: { props: 3, lipo: 3, glue: 3, iron: 0, vtx: 0, beacon: 0, karen: 0 },
    drones, activeDroneId: drones[0] ? drones[0].id : 'd-starter', battleTeam: drones[0] ? [drones[0].id] : [],
    droneBag: { owned: (o.drones || 3) > 1, cap: 40 },
    journal: { fights: o.fights || 0, wins: 0, losses: 0, flees: 0, streak: 0, bestStreak: 0, spins: o.spins || 0, parkWins: 0, bossWins: 0, km: 0, rarest: null, pilotsMet: {}, catches: o.catches || 0, wildBeacons: 0, karenCalls: 0, merchBuys: 0, evolves: 0 },
    lastSeenVersion: '1.0.2b', welcomed: true, beginnerBundleClaimed: true, starterPicked: true, resetEpoch: 1,
    pilotName: o.name || 'Fixture', friends: { code: 'WS-FIX', handle: o.name || 'Fixture', handleClaimed: true, seenRequestIds: [], appliedTradeIds: [], confirmedTradeIds: [], outgoingOffers: {} },
    tradeRevision: o.tradeRevision || 0
  }, o.extra || {});
}
const wrapBackup = (save, t, score) => JSON.stringify({ t, s: score, save });

async function start() {
  const srv = http.createServer((q, s) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    const f = path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
    s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(s);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const results = [], errs = [];
  const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&autologin=1&any=1&mockfriends=1`;
  // plant: { save (object), saveRaw (string), cloud: {state, updatedAtMs}, backups: [string|null x3], mode, junk (bytes of cache junk), quota (chars) }
  async function open(plant = {}, extraQuery = '', ctx = null) {
    ctx = ctx || await b.createBrowserContext();
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.setViewport({ width: 412, height: 915 });
    await p.evaluateOnNewDocument((pl) => {
      try {
        if (localStorage.getItem('__planted')) return;     // plant once; reloads keep whatever the game wrote
        localStorage.setItem('__planted', '1');
        localStorage.setItem('whoopscout.mockauth', '1');
        if (pl.mode) localStorage.setItem('ws_mockmode', pl.mode);
        if (pl.saveRaw != null) localStorage.setItem('whoopscout.save.v1.mock-uid-123', pl.saveRaw);
        else if (pl.save) localStorage.setItem('whoopscout.save.v1.mock-uid-123', JSON.stringify(pl.save));
        if (pl.cloud) localStorage.setItem('whoopscout.mockcloud.players.mock-uid-123', JSON.stringify(pl.cloud));
        (pl.backups || []).forEach((raw, i) => { if (raw) localStorage.setItem('ws_bak_mock-uid-123_' + i, raw); });
        if (pl.junk) { const chunk = 'x'.repeat(10000); for (let i = 0; i < pl.junk / 10000; i++) localStorage.setItem('whoopscout.tilecache.v4.junk' + i, chunk); }
        if (pl.extra) for (const [k, v] of Object.entries(pl.extra)) localStorage.setItem(k, v);
      } catch (e) { }
      if (pl.quota) {   // a pretend phone whose storage holds at most `quota` characters
        const orig = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
          if (/^(whoopscout\.mock|ws_mockmode|__planted)/.test(k)) return orig.call(this, k, v);   // the fake cloud's own storage is not the phone's
          let total = 0; for (let i = 0; i < localStorage.length; i++) { const kk = localStorage.key(i); if (/^(whoopscout\.mock|ws_mockmode|__planted)/.test(kk)) continue; total += kk.length + (localStorage.getItem(kk) || '').length; }
          const prev = (localStorage.getItem(k) || '').length;
          if (total - prev + String(k).length + String(v).length > pl.quota) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; }
          return orig.call(this, k, v);
        };
      }
    }, plant);
    await p.goto(BASE + extraQuery, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws, { timeout: 30000 });
    return p;
  }
  const booted = (p, t = 30000) => p.waitForFunction(() => window.__ws && __ws.gameBooted && __ws.saveLoaded, { timeout: t });
  const ls = (p, k) => p.evaluate(key => localStorage.getItem(key), k);
  const lsJson = async (p, k) => { const r = await ls(p, k); try { return r ? JSON.parse(r) : null; } catch (e) { return { __unparseable: r }; } };
  const cloudDoc = p => lsJson(p, CLOUD_KEY);
  const setMode = (p, m) => p.evaluate(mode => { if (mode) localStorage.setItem('ws_mockmode', mode); else localStorage.removeItem('ws_mockmode'); }, m);
  const setCloud = (p, state, ts) => p.evaluate((k, st, t) => { const prev = JSON.parse(localStorage.getItem(k) || '{}'); localStorage.setItem(k, JSON.stringify({ state: st, updatedAtMs: t, writes: (prev.writes || 0) })); }, CLOUD_KEY, state, ts);
  const finish = async () => {
    const real = errs.filter(e => !/ResizeObserver|Failed to fetch|NetworkError|Load failed/.test(e));
    check('no uncaught page errors', real.length === 0, real.slice(0, 3).join(' | '));
    await b.close(); srv.close();
    const bad = results.filter(r => !r[1]);
    console.log(`\n${results.length - bad.length}/${results.length} passed`);
    process.exit(bad.length ? 1 : 0);
  };
  return { b, check, open, booted, ls, lsJson, cloudDoc, setMode, setCloud, finish, errs, w };
}
module.exports = { start, mkSave, wrapBackup, w, UID, SAVE_KEY, CLOUD_KEY, BAK, CONFLICT_KEY, CORRUPT_KEY, PRERESET_KEY };
