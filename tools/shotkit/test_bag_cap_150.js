// Bag capacity +50% (halves rounded up): ladder values, old-save migration, overlap with previous caps, idempotency.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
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
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + String(info).slice(0, 800) : ''}`); };

const OLD_PAID = [95, 105, 120, 135, 150, 165, 180, 195, 210, 225, 240, 255, 270, 285, 300, 315, 330, 350];
const NEW_PAID = [143, 158, 180, 203, 225, 248, 270, 293, 315, 338, 360, 383, 405, 428, 450, 473, 495, 525];
const PRE20 = [25, 35, 50, 65, 80, 95, 110, 125, 140, 155, 170, 185, 200, 215, 230, 245, 260, 280];
const PRE50 = [45, 55, 70, 85, 100, 115, 130, 145, 160, 175, 190, 205, 220, 235, 250, 265, 280, 300];

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const Q = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915 });
  await p.goto(Q, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && window.WS_DATA, { timeout: 40000 });
  await w(800);

  const data = await p.evaluate(() => ({
    beginner: WS_DATA.BEGINNER_BAG.cap,
    caps: WS_DATA.BAG_LADDER.map(x => x.cap),
    prices: WS_DATA.BAG_LADDER.map(x => x.price),
    levels: WS_DATA.BAG_LADDER.map(x => x.level),
    names: WS_DATA.BAG_LADDER.map(x => x.name),
    clerk: (WS_DATA.CLERK_LINES || []).some(l => /one hundred forty-three slots/.test(l))
  }));
  check('Beginner Bag is 105 and paid ladder is 143..525; prices, levels, names unchanged',
    data.beginner === 105 && JSON.stringify(data.caps) === JSON.stringify(NEW_PAID)
      && JSON.stringify(data.prices) === JSON.stringify([180, 300, 460, 650, 880, 1150, 1450, 1800, 2200, 2650, 3150, 3700, 4300, 5000, 5800, 6700, 7700, 9000])
      && JSON.stringify(data.levels) === JSON.stringify([5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90])
      && data.names[0] === 'White Starter Bag' && data.names[17] === 'Rainbow Master Bag' && data.clerk,
    JSON.stringify(data));

  const mig = await p.evaluate(({ OLD_PAID, NEW_PAID, PRE20, PRE50 }) => {
    const drones = [
      { id: 'd-keep-a', mon: 1, name: 'Keep A', ivs: [10, 10, 10] },
      { id: 'd-keep-b', mon: 2, name: 'Keep B', ivs: [8, 9, 10] }
    ];
    const curFlags = { bagPlus20T324: true, bagPlus50: true };
    const midFlags = { bagPlus20T324: true };
    const out = {};

    const beg = __ws.normalizeSave({ level: 4, droneBag: { owned: true, cap: 70 }, drones, ...curFlags });
    out.beginner = { cap: beg.droneBag.cap, tier: __ws.bagTierFor(beg), n: beg.drones.length, ids: beg.drones.map(d => d.id), flag: !!beg.bagCap150Pct };

    out.currentPaid = OLD_PAID.map((cap, i) => {
      const s = __ws.normalizeSave({ level: 90, droneBag: { owned: true, cap }, drones, ...curFlags });
      return { from: cap, cap: s.droneBag.cap, tier: __ws.bagTierFor(s), want: NEW_PAID[i], n: s.drones.length };
    });

    // Overlap: 105 is old Green Field Bag (tier 2) AND new Beginner Bag. Flag, not capacity, decides.
    const oldT2 = __ws.normalizeSave({ level: 10, droneBag: { owned: true, cap: 105 }, drones, ...curFlags });
    const newBeg = __ws.normalizeSave({ level: 4, droneBag: { owned: true, cap: 105 }, drones, bagPlus20T324: true, bagPlus50: true, bagCap150Pct: true });
    out.overlap105 = { oldCap: oldT2.droneBag.cap, oldTier: __ws.bagTierFor(oldT2), newCap: newBeg.droneBag.cap, newTier: __ws.bagTierFor(newBeg) };

    const oldT7 = __ws.normalizeSave({ level: 35, droneBag: { owned: true, cap: 180 }, drones, ...curFlags });
    const newT3 = __ws.normalizeSave({ level: 15, droneBag: { owned: true, cap: 180 }, drones, bagPlus20T324: true, bagPlus50: true, bagCap150Pct: true });
    out.overlap180 = { oldCap: oldT7.droneBag.cap, oldTier: __ws.bagTierFor(oldT7), newCap: newT3.droneBag.cap, newTier: __ws.bagTierFor(newT3) };

    out.pre50Paid = PRE50.map((cap, i) => {
      const s = __ws.normalizeSave({ level: 90, droneBag: { owned: true, cap }, drones, ...midFlags });
      return { from: cap, cap: s.droneBag.cap, tier: __ws.bagTierFor(s), want: NEW_PAID[i] };
    });
    const pre50Beg = __ws.normalizeSave({ level: 3, droneBag: { owned: true, cap: 20 }, drones, ...midFlags });
    out.pre50Beginner = { cap: pre50Beg.droneBag.cap, tier: __ws.bagTierFor(pre50Beg) };

    out.pre20Paid = PRE20.map((cap, i) => {
      const s = __ws.normalizeSave({ level: 90, droneBag: { owned: true, cap }, drones });
      return { from: cap, cap: s.droneBag.cap, tier: __ws.bagTierFor(s), want: NEW_PAID[i] };
    });

    const once = __ws.normalizeSave({ level: 20, droneBag: { owned: true, cap: 135 }, drones, ...curFlags });
    const twice = __ws.normalizeSave(once);
    const thrice = __ws.normalizeSave(twice);
    out.idempotent = { once: once.droneBag.cap, twice: twice.droneBag.cap, thrice: thrice.droneBag.cap, flag: !!thrice.bagCap150Pct, n: thrice.drones.length };

    const freshOwned = __ws.normalizeSave({ level: 5, droneBag: { owned: true, cap: 143 }, drones, bagPlus20T324: true, bagPlus50: true, bagCap150Pct: true });
    out.alreadyNew = { cap: freshOwned.droneBag.cap, tier: __ws.bagTierFor(freshOwned) };

    const none = __ws.normalizeSave({ level: 3, droneBag: { owned: false, cap: 0 } });
    out.unowned = { owned: !!none.droneBag.owned, cap: none.droneBag.cap };

    const maxed = __ws.normalizeSave({ level: 90, droneBag: { owned: true, cap: 350 }, drones, ...curFlags });
    out.max = { cap: maxed.droneBag.cap, tier: __ws.bagTierFor(maxed), n: maxed.drones.length };

    return out;
  }, { OLD_PAID, NEW_PAID, PRE20, PRE50 });

  check('Current Beginner 70 becomes 105, stays tier 0, keeps both drones',
    mig.beginner.cap === 105 && mig.beginner.tier === 0 && mig.beginner.n === 2 && mig.beginner.ids.join() === 'd-keep-a,d-keep-b' && mig.beginner.flag,
    JSON.stringify(mig.beginner));
  check('Each current paid cap 95..350 becomes 143..525 and keeps its tier',
    mig.currentPaid.every((r, i) => r.cap === r.want && r.tier === i + 1 && r.n === 2),
    JSON.stringify(mig.currentPaid));
  check('Overlap 105: old tier-2 bag becomes 158 / tier 2; already-raised Beginner 105 stays 105 / tier 0',
    mig.overlap105.oldCap === 158 && mig.overlap105.oldTier === 2 && mig.overlap105.newCap === 105 && mig.overlap105.newTier === 0,
    JSON.stringify(mig.overlap105));
  check('Overlap 180: old Gold Ace (tier 7) becomes 270; already-raised Blue Sky 180 stays tier 3',
    mig.overlap180.oldCap === 270 && mig.overlap180.oldTier === 7 && mig.overlap180.newCap === 180 && mig.overlap180.newTier === 3,
    JSON.stringify(mig.overlap180));
  check('Pre-+50 paid caps (bagPlus20 only) still land on 143..525 with the same tiers',
    mig.pre50Paid.every((r, i) => r.cap === r.want && r.tier === i + 1) && mig.pre50Beginner.cap === 105 && mig.pre50Beginner.tier === 0,
    JSON.stringify({ paid: mig.pre50Paid, beg: mig.pre50Beginner }));
  check('Very old paid caps with no bag flags still land on 143..525 with the same tiers',
    mig.pre20Paid.every((r, i) => r.cap === r.want && r.tier === i + 1),
    JSON.stringify(mig.pre20Paid));
  check('Migration is idempotent: 135 -> 203 once, then stays 203; drones kept',
    mig.idempotent.once === 203 && mig.idempotent.twice === 203 && mig.idempotent.thrice === 203 && mig.idempotent.flag && mig.idempotent.n === 2,
    JSON.stringify(mig.idempotent));
  check('Already-raised tier 1 stays 143; unowned bag stays empty; Rainbow 350 becomes 525 / tier 18',
    mig.alreadyNew.cap === 143 && mig.alreadyNew.tier === 1 && !mig.unowned.owned && mig.unowned.cap === 0
      && mig.max.cap === 525 && mig.max.tier === 18 && mig.max.n === 2,
    JSON.stringify({ alreadyNew: mig.alreadyNew, unowned: mig.unowned, max: mig.max }));

  const size = await p.evaluate(() => {
    const s = JSON.parse(JSON.stringify(__ws.save));
    const proto = s.drones[0] || { id: 'd0', mon: 1, name: 'Probe', ivs: [8, 8, 8] };
    s.drones = [];
    for (let i = 0; i < 525; i++) {
      const d = JSON.parse(JSON.stringify(proto));
      d.id = 'd-size-' + i;
      d.caughtPlace = 'Central Park Great Lawn';
      d.caughtLat = 40.7812;
      d.caughtLon = -73.9665;
      d.caughtGeo = 'New York, NY';
      d.origin = 'Wild Pilot';
      s.drones.push(d);
    }
    s.droneBag = { owned: true, cap: 525 };
    const json = JSON.stringify(s);
    return { bytes: json.length, drones: s.drones.length, firestoreLimit: 1048576, localHint: 5 * 1024 * 1024 };
  });
  check('A 525-drone save stays under the Firestore 1 MiB document limit',
    size.bytes < size.firestoreLimit,
    JSON.stringify(size));
  console.log('SAVE_SIZE', JSON.stringify(size));

  check('No page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close(); srv.close();
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
