// Smoke test 63 (pt724u): Robot Lady's new-player tutorial.
// Auto-starts once for a brand-new pilot after the welcome + Beginner Bundle (and starter pick), has Skip on every step,
// moves on with a tap, saves done/skipped (and a still-pending tour restarts next launch), replays from Settings,
// never auto-starts for existing saves, and never mentions the NWC event, Xmas/New Year or Multiprops by name.
// Screenshots: notes/tutorial/*.png (phone size)
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const SHOTS = path.resolve(__dirname, '../../notes/tutorial');
fs.mkdirSync(SHOTS, { recursive: true });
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
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (info ? '  — ' + String(info).slice(0, 700) : '')); };

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const base = 'http://127.0.0.1:' + port + '/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&autologin=1&any=1&ach=1';
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const shot = n => p.screenshot({ path: path.join(SHOTS, n) });
  const ready = () => p.waitForFunction(() => window.__ws && __ws.save && __ws.map, { timeout: 45000 });
  const st = () => p.evaluate(() => ({
    active: __ws.tutorialActive, step: __ws.tutorialStep, saved: __ws.save.tutorial,
    local: (() => { try { return JSON.parse(localStorage.getItem('whoopscout.save.v1.mock-uid-123') || '{}').tutorial; } catch (e) { return 'err'; } })(),
    tut: !!document.getElementById('tut'), stack: document.querySelectorAll('#layer .layer-item').length
  }));
  const ui = () => p.evaluate(() => {
    const t = document.getElementById('tut'); if (!t) return null;
    const vis = el => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 10 && r.height > 10 && r.bottom > 0 && r.top < innerHeight; };
    const sp = t.querySelector('.tut-spot');
    return {
      skip: vis(t.querySelector('#tut-skip')), skipTxt: (t.querySelector('#tut-skip') || {}).textContent,
      next: (t.querySelector('#tut-next') || {}).textContent, line: t.querySelector('.tut-line').textContent,
      pose: t.dataset.pose, step: t.dataset.step, atTop: t.classList.contains('at-top'),
      spot: sp && !sp.hidden ? Object.assign({}, sp.getBoundingClientRect().toJSON()) : null,
      lady: (t.querySelector('.tut-lady').getAttribute('src') || ''), ladyOk: t.querySelector('.tut-lady').complete && t.querySelector('.tut-lady').naturalWidth > 0,
      pilotOpen: !!document.getElementById('pl-journal')
    };
  });
  const click = sel => p.evaluate(s => { const e = document.querySelector(s); if (e) e.click(); return !!e; }, sel);

  // ---- 1. brand-new pilot: welcome -> claim -> continue -> starter -> tutorial auto-starts
  await p.goto(base + '&fresh=1&welcome=1&starter=1', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && document.getElementById('welcome-screen'), { timeout: 45000 });
  await w(500);
  check('Existing welcome screen still comes first and no tutorial is on top of it', !!(await p.evaluate(() => document.getElementById('welcome-screen'))) && !(await st()).tut);
  await click('#wl-claim');
  await p.waitForFunction(() => document.getElementById('welcome-bundle'), { timeout: 10000 });
  let s0 = await st();
  check('Claiming the Beginner Bundle marks the tutorial pending (not started yet, receipt still showing)', s0.saved === 'pending' && !s0.tut && !!(await p.evaluate(() => document.getElementById('welcome-bundle'))), JSON.stringify(s0));
  const bundle = await p.evaluate(() => ({ owned: __ws.save.droneBag.owned, cap: __ws.save.droneBag.cap, beacon: __ws.save.items.beacon, claimed: __ws.save.beginnerBundleClaimed }));
  check('Beginner Bundle still granted exactly as before', bundle.owned && bundle.cap === 105 && bundle.claimed && bundle.beacon >= 1, JSON.stringify(bundle));
  await click('#wl-continue');
  await p.waitForFunction(() => document.getElementById('tut'), { timeout: 20000 });
  await w(900);
  let u = await ui();
  check('Tutorial auto-starts after the welcome flow, step 1 with Robot Lady greeting + Skip + Next', u && u.step === '0' && u.pose === 'greet' && u.skip && /skip/i.test(u.skipTxt) && u.next === 'Next' && u.ladyOk && /tutorial\/robot_lady_tut_greet\.webp$/.test(u.lady), JSON.stringify(u));
  await shot('1-tutorial-welcome.png');
  const steps = await p.evaluate(() => __ws.tutorialSteps);
  check('Script has 17 steps and the last one is the send-off', steps.length === 17 && steps[16].last && /Settings/.test(steps[16].text), 'n=' + steps.length);
  const allText = steps.map(x => x.text).join(' | ');
  check('No NWC / Xmas / New Year / Multiprops names in the tour', !/NWC|Northeast|WeBleed|Whoop Champs|Xmas|Christmas|New Year|Santa|Multiprops|Juicy Flick/i.test(allText));
  check('Covers the required topics', ['wild whoops', 'PERFECT', 'Streak Heat', 'Buy', 'dex', 'Battle Team', 'SWAP', 'Community Fields', 'Gym Bosses', 'silhouette', 'Bando', 'Item Bag', 'Stick Time', 'doubles all XP', 'Challenges', 'Achievements', 'Settings'].every(k => allText.includes(k)));
  const perDay = await p.evaluate(() => (__ws.tutorialSteps.find(t => /Challenges/.test(t.text)) || {}).text);
  console.log('INFO  challenge step text: ' + perDay);
  check('Challenges step says 3 new ones a day (the 3-per-day change is in this build)', /3 new ones every day/.test(perDay || ''), perDay);

  // ---- 2. walk every step: Skip on each, a tap moves on, spotlight lands on the real UI
  const seen = [], shots = { 1: '2-tutorial-map-spotlight.png', 5: '3-tutorial-dex-pilot-screen.png' };
  let skipEverywhere = true, ladyEverywhere = true, tapAdvanced = true;
  for (let i = 0; i < 17; i++) {
    await w(i === 5 || i === 9 || i === 15 ? 1100 : 450);
    u = await ui();
    if (!u || !u.skip) skipEverywhere = false;
    if (!u || !u.ladyOk) ladyEverywhere = false;
    seen.push({ i, pose: u && u.pose, spot: !!(u && u.spot), top: u && u.atTop, pilot: u && u.pilotOpen });
    if (shots[i]) await shot(shots[i]);
    if (i < 16) {
      // tap the dim (not the Next button) on some steps, the Next button on others
      if (i % 2) await p.mouse.click(195, 120); else await click('#tut-next');
      await w(350);
      const nx = await st();
      if (nx.step !== i + 1) tapAdvanced = false;
    }
  }
  check('Skip button visible on all 17 steps', skipEverywhere);
  check('Robot Lady art loads on every step', ladyEverywhere);
  check('A tap (Next or anywhere on the screen) moves forward one step each time', tapAdvanced);
  const spotAt = i => seen[i].spot;
  check('Map step spotlights the hero; HUD-button steps spotlight their button (drone bag, item bag, Stick Time/item bag, challenges, settings)', spotAt(1) && spotAt(6) && spotAt(12) && spotAt(13) && spotAt(14) && spotAt(16), JSON.stringify(seen.map(x => x.spot ? 1 : 0)));
  check('Pilot-screen steps (dex, gyms, achievements) open the real Pilot screen and spotlight its button; others close it', seen[5].pilot && seen[5].spot && seen[9].pilot && seen[9].spot && seen[15].pilot && seen[15].spot && !seen[6].pilot && !seen[10].pilot && !seen[16].pilot, JSON.stringify(seen.map(x => (x.pilot ? 'P' : '-') + (x.spot ? 's' : '-'))));
  check('Uses all six poses', new Set(seen.map(x => x.pose)).size === 6, [...new Set(seen.map(x => x.pose))].join(','));
  u = await ui();
  check('Last step reads "Let\'s go!" and points at the Settings gear', u.next === "Let's go!" && u.step === '16' && u.spot);
  await click('#tut-next');
  await w(500);
  let s1 = await st();
  check('Finishing saves done, removes the overlay and leaves no screens open', !s1.tut && !s1.active && s1.saved === 'done' && s1.local === 'done' && s1.stack === 0, JSON.stringify(s1));

  // ---- 3. persistence: reload keeps done and does not start again
  await p.goto(base, { waitUntil: 'domcontentloaded' }); await ready(); await w(3500);
  let s2 = await st();
  check('After a reload the completed tour does not start again and stays done', !s2.tut && s2.saved === 'done', JSON.stringify(s2));

  // ---- 4. replay from Settings (+ skip)
  await p.evaluate(() => __ws.openSettings());
  await w(600);
  const rep = await p.evaluate(() => { const c = document.getElementById('st-tutorial-card'); const bt = document.getElementById('st-tutorial'); if (!c || !bt) return null; c.scrollIntoView({ block: 'center' }); const r = bt.getBoundingClientRect(); return { txt: bt.textContent, visible: r.top > 0 && r.bottom < innerHeight, title: c.querySelector('.card-title').textContent }; });
  check('Settings has a Tutorial card with a Replay button', rep && /replay/i.test(rep.txt) && /tutorial/i.test(rep.title), JSON.stringify(rep));
  await w(300);
  await shot('4-settings-replay-tutorial.png');
  await click('#st-tutorial');
  await p.waitForFunction(() => document.getElementById('tut'), { timeout: 5000 });
  await w(700);
  u = await ui(); s2 = await st();
  check('Replay closes Settings and starts the tour from step 1 (greeting, Skip showing)', u && u.step === '0' && u.skip && u.pose === 'greet' && s2.stack === 0, JSON.stringify(Object.assign({}, s2, { step: u && u.step })));
  await click('#tut-next'); await w(400); await click('#tut-next'); await w(400);
  await click('#tut-skip'); await w(500);
  s2 = await st();
  check('Skip mid-tour ends it at once and saves skipped', !s2.tut && s2.saved === 'skipped' && s2.local === 'skipped' && s2.stack === 0, JSON.stringify(s2));
  await p.goto(base, { waitUntil: 'domcontentloaded' }); await ready(); await w(3000);
  s2 = await st();
  check('Skipped state persists across a reload and does not auto-start', !s2.tut && s2.saved === 'skipped', JSON.stringify(s2));

  // ---- 5. Skip while a Pilot-screen step is up closes that screen too; Android Back also skips
  await p.evaluate(() => __ws.startTutorial());
  await w(500);
  for (let i = 0; i < 5; i++) { await click('#tut-next'); await w(330); }
  await w(900);
  u = await ui();
  check('Step 6 opens the Pilot screen', u && u.step === '5' && u.pilotOpen);
  await click('#tut-skip'); await w(500);
  s2 = await st();
  check('Skipping from a Pilot-screen step closes the Pilot screen', !s2.tut && s2.stack === 0 && s2.saved === 'skipped', JSON.stringify(s2));
  await p.evaluate(() => __ws.startTutorial()); await w(500);
  const backHandled = await p.evaluate(() => window.onNativeBack());
  await w(300);
  s2 = await st();
  check('Android Back skips the tour', backHandled === true && !s2.tut && s2.saved === 'skipped', JSON.stringify(s2));

  // ---- 6. a tour that was never finished (still pending) starts again on the next launch
  await p.evaluate(() => { __ws.save.tutorial = 'pending'; __ws.persistLocal && __ws.persistLocal(); try { const k = 'whoopscout.save.v1.mock-uid-123'; const j = JSON.parse(localStorage.getItem(k)); j.tutorial = 'pending'; localStorage.setItem(k, JSON.stringify(j)); } catch (e) { } });
  await p.goto(base, { waitUntil: 'domcontentloaded' }); await ready();
  await p.waitForFunction(() => document.getElementById('tut'), { timeout: 20000 }).catch(() => { });
  s2 = await st();
  check('A still-pending tour restarts on the next launch', s2.tut && s2.saved === 'pending', JSON.stringify(s2));
  await click('#tut-skip'); await w(300);

  // ---- 7. existing pilots (no tutorial flag) are not interrupted; the flag normalises
  await p.goto(base + '&fresh=1&starter=1&bag=1&lvl=16', { waitUntil: 'domcontentloaded' }); await ready(); await w(3500);
  s2 = await st();
  check('Existing / test saves with no tutorial flag are never auto-started', !s2.tut && s2.saved === '', JSON.stringify(s2));
  const norm = await p.evaluate(() => __ws.normalizeSave({ tutorial: 'bogus', level: 5 }).tutorial + '|' + __ws.normalizeSave({ tutorial: 'done' }).tutorial);
  check('Bad saved values normalise to empty, valid ones are kept', norm === '|done', norm);

  // ---- 8. new pilot who skips right away: onboarding is intact, state skipped
  await p.goto(base + '&fresh=1&welcome=1&starter=1', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && document.getElementById('welcome-screen'), { timeout: 45000 });
  await click('#wl-claim'); await p.waitForFunction(() => document.getElementById('welcome-bundle'), { timeout: 10000 });
  await click('#wl-continue');
  await p.waitForFunction(() => document.getElementById('tut'), { timeout: 20000 });
  await click('#tut-skip'); await w(500);
  s2 = await st();
  const kept = await p.evaluate(() => ({ starter: __ws.save.starterPicked, bag: __ws.save.droneBag.cap, bundle: __ws.save.beginnerBundleClaimed }));
  check('New pilot skipping on step 1: state skipped, starter + bundle intact, no screens left open', !s2.tut && s2.saved === 'skipped' && kept.starter && kept.bag === 105 && kept.bundle && s2.stack === 0, JSON.stringify({ s2, kept }));

  check('No page errors', errs.length === 0, errs.join(' | '));
  await b.close(); srv.close();
  const f = results.filter(x => !x[1]).length; console.log('\n' + (results.length - f) + '/' + results.length + ' passed'); process.exit(f ? 1 : 0);
})();
