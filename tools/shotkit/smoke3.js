// v0.3 cloud-save smoke test against the mock auth/cloud bridge (browser build; native bridge untestable here).
const puppeteer = require('puppeteer-core');
const BASE = 'http://127.0.0.1:8768/index.html?mock=40.7812,-73.9665&nooverpass=1&starter=1&noradio=1';
const w = ms => new Promise(r => setTimeout(r, ms));
const DOC = 'whoopscout.mockcloud.players.mock-uid-123';
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const open = async (ctx, q) => { const p = await ctx.newPage(); await p.setViewport({ width: 412, height: 915 }); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); await p.goto(BASE + q); return p; };
  const doc = p => p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), DOC);
  const ok = (name, cond, extra = '') => console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : ''));

  // A. first sign-in migrates the pre-0.3 local save
  let ctx = await b.createBrowserContext();
  let p = await open(ctx, '&fresh=1&seedlegacy=7');
  await w(1500);
  ok('title shown, HUD hidden', await p.evaluate(() => !!document.querySelector('.title-screen') && document.getElementById('hud').classList.contains('hidden')));
  await p.click('#login-btn'); await w(2500);
  const A = await p.evaluate(() => ({ lvl: __ws.save.level, bux: __ws.save.bux, owner: __ws.save.ownerUid, legacy: localStorage.getItem('whoopscout.save.v1'), title: !!document.querySelector('.title-screen') }));
  let d = await doc(p);
  ok('legacy save migrated into account', A.lvl === 7 && A.bux === 777 && A.owner === 'mock-uid-123' && A.legacy === null && !A.title, JSON.stringify(A));
  ok('migrated save pushed to players/{uid}', d && d.state.level === 7 && d.state.ownerUid === 'mock-uid-123', 'writes=' + (d && d.writes));

  // B. debounced save (~5 s)
  const before = (await doc(p)).writes;
  await p.evaluate(() => __ws.awardItems({ glue: 3 }));
  await w(2000);
  const mid = (await doc(p)).writes;
  await w(4500);
  d = await doc(p);
  ok('debounce: no write within 2 s', mid === before, `writes ${before} -> ${mid}`);
  ok('debounce: written after ~5 s', d.writes === before + 1 && d.state.items.glue === 5, `writes=${d.writes} glue=${d.state.items.glue}`);
  const cs = await p.evaluate(() => document.getElementById('cloud-badge').className);
  ok('badge hidden when synced', cs.includes('hidden'), cs);

  // D. pause flush
  await p.evaluate(() => { __ws.save.bux += 1; __ws.awardItems({ props: 1 }); window.onNativePause(); });
  await w(600);
  d = await doc(p);
  ok('pause flushes immediately', d.state.items.props >= 2 && d.writes === before + 2, `writes=${d.writes}`);

  // C. relaunch: stays signed in; last-write-wins picks the newer cloud doc
  await p.evaluate(k => { const d = JSON.parse(localStorage.getItem(k)); d.state.level = 20; d.updatedAtMs = Date.now() + 60000; localStorage.setItem(k, JSON.stringify(d)); }, DOC);
  await p.close();
  p = await open(ctx, '');
  await w(2500);
  const C = await p.evaluate(() => ({ title: !!document.querySelector('.title-screen'), lvl: __ws.save.level, hud: !document.getElementById('hud').classList.contains('hidden') }));
  ok('relaunch: auto signed in, newer cloud doc wins', !C.title && C.hud && C.lvl === 20, JSON.stringify(C));
  // ...and a newer LOCAL copy wins over an older cloud doc
  await p.evaluate(() => { __ws.save.level = 21; __ws.save.updatedAt = Date.now() + 120000; localStorage.setItem('whoopscout.save.v1.mock-uid-123', JSON.stringify(__ws.save)); });
  await p.close();
  p = await open(ctx, '');
  await w(2500);
  d = await doc(p);
  ok('newer local copy wins and is pushed', (await p.evaluate(() => __ws.save.level)) === 21 && d.state.level === 21);

  // F. sign out from Settings -> back to title
  await p.evaluate(() => __ws.openSettings()); await w(300);
  const acct = await p.evaluate(() => document.querySelector('.account-card').innerText.replace(/\s+/g, ' '));
  ok('settings shows name/email + status', acct.includes('Test Pilot') && acct.includes('test.pilot@example.com'), acct.slice(0, 110));
  await p.click('#st-signout');
  await w(150);
  await p.click('#ws-modal-confirm');
  await w(2500);
  ok('signed out -> title screen', await p.evaluate(() => !!document.querySelector('.title-screen') && localStorage.getItem('whoopscout.mockauth') === null));
  await ctx.close();

  // E. Firestore rules not deployed (permission-denied): play locally, tiny badge, then sync once allowed
  ctx = await b.createBrowserContext();
  p = await open(ctx, '&fresh=1&autologin=1&mockcloud=denied');
  await w(3000);
  const E = await p.evaluate(() => ({ hud: !document.getElementById('hud').classList.contains('hidden'), badge: document.getElementById('cloud-badge').className, toasts: document.querySelectorAll('.toast').length, local: !!localStorage.getItem('whoopscout.save.v1.mock-uid-123') }));
  ok('denied: game playable, small badge only, local save kept', E.hud && E.badge.includes('denied') && !E.badge.includes('hidden') && E.toasts === 0 && E.local, JSON.stringify(E));
  await p.evaluate(() => __ws.awardItems({ iron: 1 }));
  await w(800);
  await p.close();
  p = await open(ctx, '&mockcloud=ok');
  await w(2500);
  d = await doc(p);
  ok('after rules fixed: local progress uploaded', d && d.state.items.iron === 1, d ? 'iron=' + d.state.items.iron : 'no doc');
  await ctx.close();

  // G. offline at launch: plays from local, shows offline badge
  ctx = await b.createBrowserContext();
  p = await open(ctx, '&fresh=1&autologin=1&mockcloud=offline');
  await w(3000);
  ok('offline: playable with offline badge', await p.evaluate(() => !document.getElementById('hud').classList.contains('hidden') && document.getElementById('cloud-badge').className.includes('offline')), await p.evaluate(() => document.getElementById('cloud-badge').className));
  await ctx.close();

  console.log('page errors:', JSON.stringify(errs));
  await b.close();
})();
