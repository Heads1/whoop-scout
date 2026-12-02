// v0.7 smoke: monsters visible in every weather/time state (no stray corner marker), wind = streaks only (no leaves),
// starter picker (fresh + existing save, once), 25-monster art + moves + spawn rules, forced shiny encounter animation,
// 8-bit radio (archive.org list, play, next, toggle/volume persist, duck, background pause), Prop-Stop early close.
const puppeteer = require('puppeteer-core');
const { start } = require('../v07/serve');
const results = [];
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };
const w = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const srv = await start();
  const BASE = `http://127.0.0.1:${srv.port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  const open = async (q, ctx) => {
    const p = await (ctx || b).newPage(); await p.setViewport({ width: 412, height: 915 });
    p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto(BASE + q);
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.map.loaded && __ws.map.loaded(), { timeout: 30000 }).catch(() => {});
    await w(2200);
    return p;
  };

  // ---------------------------------------------------------------- 1. starter picker (fresh save)
  let ctx = await b.createBrowserContext();
  let p = await open('&fresh=1&autologin=1&any=1&noradio=1', ctx);
  let st = await p.evaluate(() => ({ picker: !!document.getElementById('starter-picker'), cards: [...document.querySelectorAll('#starter-picker [data-pick]')].map(c => ({ n: +c.dataset.pick, name: c.querySelector('.sp-name').textContent.trim(), img: c.querySelector('img.mon-img').src.split('/').pop(), moves: c.querySelectorAll('.sp-moves span').length })), go: document.getElementById('sp-go').disabled }));
  check('fresh save shows the starter picker after sign-in', st.picker && st.go, JSON.stringify(st.cards.map(c => c.name)));
  check('picker offers #001 Spark, #002 Lipozilla, #003 Cine Puff with art, type and 4 moves each',
    st.cards.length === 3 && st.cards.map(c => c.n).join() === '1,2,3' && /Spark Nugget/.test(st.cards[0].name) && /Lipozilla/.test(st.cards[1].name) && /Cine Puff/.test(st.cards[2].name) && st.cards.every(c => c.moves === 4 && /^00[123]-m\.webp$/.test(c.img)) && st.cards.every(c => /LiPo|Digital/.test(c.name)));
  check('Android back cannot dismiss the picker (a choice is required)', await p.evaluate(() => { const r = window.onNativeBack(); return r === true && !!document.getElementById('starter-picker'); }));
  await p.click('[data-pick="3"]'); await w(150);
  check('selecting a card enables "I choose…"', await p.evaluate(() => { const g = document.getElementById('sp-go'); return !g.disabled && /Cine Puff/.test(g.textContent); }));
  await p.click('#sp-go'); await w(400);
  st = await p.evaluate(() => ({ picker: !!document.getElementById('starter-picker'), drones: __ws.save.drones.map(d => ({ id: d.id, mon: d.mon, starter: d.starter, sex: d.sex })), active: __ws.save.activeDroneId, picked: __ws.save.starterPicked, dex: __ws.save.dex }));
  check('pick goes into the party as the active (only) drone', !st.picker && st.picked && st.drones.length === 1 && st.drones[0].mon === 3 && st.drones[0].starter && st.active === st.drones[0].id && st.dex[3] === 2, JSON.stringify(st));
  await p.goto(BASE + '&autologin=1&any=1&noradio=1'); await w(3500);
  check('picker does not come back after reload', await p.evaluate(() => !document.getElementById('starter-picker') && __ws.save.drones[0].mon === 3));
  await p.close(); await ctx.close();

  // existing pre-0.7 save without a starter: picker once, old drones kept
  ctx = await b.createBrowserContext();
  p = await open('&fresh=1&seedlegacy=6&autologin=1&any=1&noradio=1', ctx);
  st = await p.evaluate(() => ({ picker: !!document.getElementById('starter-picker'), lvl: __ws.save.level, drones: __ws.save.drones.map(d => d.name) }));
  check('existing save without a starter gets the picker', st.picker && st.lvl === 6 && st.drones.includes('Loop-75 Custom'), JSON.stringify(st));
  await p.click('[data-pick="1"]'); await p.click('#sp-go'); await w(300);
  st = await p.evaluate(() => ({ drones: __ws.save.drones.map(d => d.name), active: (__ws.save.drones.find(d => d.id === __ws.save.activeDroneId) || {}).name }));
  check('existing save keeps its old drones and flies the new starter', st.drones.includes('Loop-75 Custom') && st.drones.includes('Spark Nugget 65') && st.active === 'Spark Nugget 65', JSON.stringify(st));
  await p.goto(BASE + '&autologin=1&any=1&noradio=1'); await w(3500);
  check('…and only once (no picker on the next launch)', await p.evaluate(() => !document.getElementById('starter-picker')));
  await p.close(); await ctx.close();

  // ---------------------------------------------------------------- 2. monsters in every weather / time state; no corner marker
  ctx = await b.createBrowserContext();
  p = await open('&fresh=1&autologin=1&any=1&noradio=1&starter=1&lvl=12', ctx);
  await p.evaluate(() => __ws.map && __ws.map.setZoom(15.6));
  const states = [];
  for (const t of ['day', 'night']) for (const wx of ['auto', 'clear', 'cloudy', 'fog', 'drizzle', 'rain', 'heavy_rain', 'thunderstorm', 'snow', 'wind']) states.push([t, wx]);
  states.push(['dawn', 'rain'], ['dusk', 'wind']);
  const bad = [];
  let worst = null;
  for (const [t, wx] of states) {
    await p.evaluate((t, wx) => __ws.setDemoEnv(t, wx), t, wx);
    await w(700);
    const r = await p.evaluate(() => {
      const mapR = document.getElementById('map').getBoundingClientRect();
      const ms = [...document.querySelectorAll('.whoop-marker')];
      let on = 0, corner = 0, imgs = 0;
      for (const m of ms) {
        const rr = m.getBoundingClientRect();
        if (rr.right > 0 && rr.left < innerWidth && rr.bottom > 0 && rr.top < innerHeight) on++;
        if (rr.left - mapR.left < 30 && rr.top - mapR.top < 30 && rr.left - mapR.left > -80 && rr.top - mapR.top > -80) corner++;
        const im = m.querySelector('img.wm-img'); if (im && im.complete && im.naturalWidth > 0) imgs++;
        if (!/translate/.test(m.style.transform)) corner += 1000;
      }
      return { n: ms.length, spawns: __ws.spawns.length, on, corner, imgs, windy: document.getElementById('app').classList.contains('env-windy') };
    });
    if (!(r.n > 0 && r.n === r.spawns && r.on > 0 && r.corner === 0 && r.imgs === r.n)) bad.push([t, wx, r]);
    if (wx === 'wind') worst = r;
  }
  check(`monsters show (real art, on screen) in all ${states.length} time × weather states`, bad.length === 0, bad.length ? JSON.stringify(bad.slice(0, 3)) : `${states.length} states OK`);
  check('no stray marker in the top-left corner (wind sways an inner wrapper, MapLibre keeps its translate)', !bad.some(x => x[2].corner > 0) && worst && worst.windy, JSON.stringify(worst));
  const fx = await p.evaluate(async () => { __ws.setDemoEnv('day', 'wind'); await new Promise(r => setTimeout(r, 300)); return __ws.getOverlaySnapshot(); });
  check('wind overlay = streak lines only (no leaves)', fx && fx.leaves === 0 && fx.gusts > 0 && fx.windy, JSON.stringify(fx));
  const demoWind = await p.evaluate(() => ['rain', 'snow', 'fog', 'cloudy'].map(wx => { __ws.setDemoEnv('day', wx); return __ws.env.windy; }));
  check('demo weather overrides decide wind themselves (no inherited live gusts)', demoWind.every(x => x === false), JSON.stringify(demoWind));

  // ---------------------------------------------------------------- 3. roster data, art, moves, spawn rules
  const roster = await p.evaluate(async () => {
    const M = __ws.MON;
    const load = src => new Promise(r => { const im = new Image(); im.onload = () => r(im.naturalWidth); im.onerror = () => r(0); im.src = src; });
    let ok = 0; for (const m of M) for (const v of ['m', 'f']) if (await load(__ws.monSrc(m.num, v, false)) >= 256) ok++;
    for (const m of M) if (await load(__ws.monSrc(m.num, 'm', true)) >= 256) ok++;
    return { n: M.length, ok, moves: M.every(m => m.moves.length === 4), starters: M.filter(m => m.starter).map(m => m.num + ':' + m.name), nums: M.map(m => m.num).join(',') };
  });
  check('50 species, each with male/female/shiny WebP art that loads', roster.n === 50 && roster.ok === 150, `${roster.ok}/150`);
  check('every species has its own 4 themed moves', roster.moves);
  check('roster swap: #001/#002/#003 are the starters', roster.starters.join('|') === '1:Spark Nugget 65|2:Lipozilla|3:Cine Puff 85', roster.starters.join('|'));
  const rules = await p.evaluate(() => {
    const ctx = (t, wx) => ({ timeOfDay: t, weather: wx, windy: wx === 'wind', weatherTags: [wx] });
    const W = (name, t, wx, lvl) => { const m = __ws.MON.find(x => x.name === name); const e = m.spawn; if (lvl < (e.minLvl || 1)) return 0; return __ws.spawnWeight(e, ctx(t, wx)) * (e.starterFactor || 1); };
    const night = ['Howlrotor', 'Propula', 'Lumoth'];
    return {
      nightOnlyDay: night.map(n => W(n, 'day', 'clear', 20)), nightOnlyDusk: night.map(n => W(n, 'dusk', 'clear', 20)), nightOnlyNight: night.map(n => W(n, 'night', 'clear', 20)),
      starterLow: ['Spark Nugget 65', 'Lipozilla', 'Cine Puff 85'].map(n => W(n, 'day', 'clear', 5)), starterHigh: ['Spark Nugget 65', 'Cine Puff 85'].map(n => W(n, 'day', 'clear', 12)),
      yetiSnow: W('Yaw Yeti 85', 'day', 'snow', 20) / W('Yaw Yeti 85', 'day', 'clear', 20), legLow: W('Infinity-90', 'dawn', 'clear', 5), legHigh: W('Infinity-90', 'dawn', 'clear', 9)
    };
  });
  check('Howlrotor, Propula, Lumoth spawn only at night', rules.nightOnlyDay.every(x => x === 0) && rules.nightOnlyDusk.every(x => x === 0) && rules.nightOnlyNight.every(x => x > 0), JSON.stringify(rules.nightOnlyNight));
  check('starters: no wild spawns before Pilot Lv.10, then rare (×0.25)', rules.starterLow.every(x => x === 0) && rules.starterHigh.every(x => x > 0 && x <= 2.5), JSON.stringify(rules.starterHigh));
  check('weather boosts apply (Yaw Yeti ×3.5 in snow) and Legendary needs Lv.8+', Math.abs(rules.yetiSnow - 3.5) < 1e-6 && rules.legLow === 0 && rules.legHigh > 0);
  const sexes = await p.evaluate(() => { let m = 0, f = 0; for (let k = 0; k < 30; k++) { __ws.setDemoEnv(['day', 'night', 'dawn', 'dusk'][k % 4], ['clear', 'rain', 'fog', 'snow', 'cloudy', 'wind', 'drizzle', 'thunderstorm'][k % 8]); for (const s of __ws.spawns) s.sex === 'f' ? f++ : m++; } return { m, f }; });
  const fr = sexes.f / (sexes.m + sexes.f);
  check('sex split ≈ 50/50 across spawns', fr > 0.44 && fr < 0.56, JSON.stringify(sexes));
  const odds = await p.evaluate(() => { const j = __ws.save.journal; const s0 = j.streak; j.streak = 3; const a = __ws.shinyOdds(); j.streak = 10; const b = __ws.shinyOdds(); j.streak = s0; return [a, b]; });
  check('shiny odds 1/4096, 1/2048 after a 10-win streak', odds[0] === 4096 && odds[1] === 2048, JSON.stringify(odds));
  await p.close(); await ctx.close();

  // ---------------------------------------------------------------- 4. forced shiny encounter + animation
  ctx = await b.createBrowserContext();
  p = await open('&fresh=1&autologin=1&any=1&noradio=1&starter=1&lvl=12&time=day&weather=clear&forceshiny=1', ctx);
  await p.evaluate(() => { __ws.setDemoEnv('day', 'clear'); const sp = __ws.spawns[0]; __ws.startWildFight(sp); });
  await w(250);
  const s1 = await p.evaluate(() => { const el = document.getElementById('shiny-intro'); return el ? { img: el.querySelector('.si-mon').src.split('/').pop(), sc: el.querySelector('.si-stage').style.transform, fight: !!document.getElementById('f2') } : null; });
  await w(380);
  const s2 = await p.evaluate(() => { const el = document.getElementById('shiny-intro'); return el ? { img: el.querySelector('.si-mon').src.split('/').pop(), white: +el.querySelector('.si-white').style.opacity } : null; });
  let s3 = null;
  for (let i = 0; i < 60 && !s3; i++) { s3 = await p.evaluate(() => { const el = document.getElementById('shiny-intro'); const pl = el && el.querySelector('.si-pill').style.transform; return pl && /scale\((0\.[1-9]|1)/.test(pl) ? { pill: pl, text: el.querySelector('.si-text').textContent, opacity: el.querySelector('.si-text').style.opacity } : null; }); if (!s3) await w(40); }
  await w(900);
  const s4 = await p.evaluate(() => ({ intro: !!document.getElementById('shiny-intro'), fight: !!document.getElementById('f2'), shiny: __ws.fight && __ws.fight.enemy.shiny, pill: !!document.querySelector('#enemy-card .shiny-pill'), img: (document.querySelector('#f2-enemy img.mon-img') || {}).src }));
  check('debug hook forces a shiny: intro overlay starts zoomed on the normal art', s1 && /-[mf]\.webp$/.test(s1.img) && /scale\((1\.[0-9]|2)/.test(s1.sc) && !s1.fight, JSON.stringify(s1));
  check('white flash, then the sprite swaps to the shiny palette', s2 && /-s\.webp$/.test(s2.img), JSON.stringify(s2));
  check('SHINY pill pops with "A wild ✦ shiny … swooped in!"', s3 && /scale/.test(s3.pill) && /shiny/.test(s3.text), JSON.stringify(s3));
  check('battle starts after the intro with the ✦ SHINY pill and shiny art', !s4.intro && s4.fight && s4.shiny && s4.pill && /-s\.webp/.test(s4.img), JSON.stringify(s4));
  // win + buy -> shiny in bag
  await p.evaluate(() => { __ws.save.droneBag = { owned: true, cap: 20 }; __ws.save.bux = 5000; __ws.fight.enemy.hp = 1; __ws.fight.move = Object.assign({}, __ws.fight.move, { acc: 1 }); __ws.doAttack(); });
  await w(3200);
  await p.evaluate(() => { const b = document.getElementById('buy-btn'); if (b) b.click(); });
  await w(600);
  const bag = await p.evaluate(() => __ws.save.drones.map(d => ({ n: d.name, s: d.shiny, mon: d.mon, sex: d.sex })));
  check('bought shiny keeps species, sex and shiny flag in the Drone Bag', bag.some(d => d.s && d.mon && /^[mf]$/.test(d.sex)), JSON.stringify(bag));
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); const d = document.getElementById('af-done'); if (d) d.click(); });
  await w(300);
  await p.evaluate(() => __ws.openDroneBag()); await w(300);
  const bagArt = await p.evaluate(() => document.querySelectorAll('.drone-tile img.mon-img').length >= 2);
  await p.evaluate(() => { const tiles = Array.from(document.querySelectorAll('.drone-tile')); const sh = tiles.find(t => __ws.save.drones.find(d => d.id === t.dataset.tile && d.shiny)); if (sh) sh.click(); });
  await w(250);
  check('Drone Bag shows monster art with ♂/♀ and ✦ shiny corner badge on detail page', bagArt && await p.evaluate(() => !!document.querySelector('.dd-hero .shiny-corner-logo') && !!document.querySelector('.dd-details .sexg')));
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); __ws.openJournal(); }); await w(300);
  check('WhoopDex in the journal: 50 cells, owned/seen tracked, ✦ counted', await p.evaluate(() => document.querySelectorAll('#whoopdex .dex-cell').length === 50 && document.querySelectorAll('#whoopdex .dex-cell.owned').length >= 2 && /✦ 1/.test(document.querySelector('#whoopdex .card-title-row').textContent)));
  await p.close(); await ctx.close();

  // ---------------------------------------------------------------- 5. Prop-Stop: close early -> items still granted + shown in the left list
  ctx = await b.createBrowserContext();
  p = await open('&fresh=1&autologin=1&any=1&noradio=1&starter=1&lvl=30', ctx);   // high level: the +50 XP can't trigger level-up rewards
  const ps = await p.evaluate(async () => {
    const s = __ws.spots.find(x => x.kind === 'propstop');
    const before = Object.assign({}, __ws.save.items), spins = __ws.save.journal.spins;
    __ws.openPropStop(s);
    await new Promise(r => setTimeout(r, 150));
    __ws.propFling(2.4);                         // big swipe: 2-4 items will bubble out over several seconds
    await new Promise(r => setTimeout(r, 350));
    const popped = document.querySelectorAll('.ps-bubble').length;
    document.querySelector('[data-close]').click();   // close before the bubbles are done
    await new Promise(r => setTimeout(r, 400));
    const after = __ws.save.items;
    const gained = Object.keys(after).reduce((a, k) => a + (after[k] - (before[k] || 0)), 0);
    return { popped, gained, orbs: document.querySelectorAll('#orbs .item-orb').length, spins: __ws.save.journal.spins - spins, cooling: (__ws.save.spinCooldowns[s.id] || 0) > Date.now(), bubblesLeft: document.querySelectorAll('.ps-bubble').length };
  });
  check('Prop-Stop closed early: every planned item is still granted', ps.gained >= 2 && ps.spins === 1 && ps.cooling, JSON.stringify(ps));
  check('…and every granted item appears in the left-side collected list', ps.orbs === ps.gained && ps.bubblesLeft === 0, JSON.stringify(ps));
  await p.evaluate(() => { document.querySelectorAll('#orbs .item-orb').forEach(o => o.remove()); });
  const ps2 = await p.evaluate(async () => {
    const s = __ws.spots.filter(x => x.kind === 'propstop')[1];
    const before = Object.assign({}, __ws.save.items);
    __ws.openPropStop(s);
    await new Promise(r => setTimeout(r, 150));
    __ws.propFling(2.6);
    for (let i = 0; i < 100 && !document.querySelector('.ps-bubble'); i++) await new Promise(r => setTimeout(r, 50));
    const popped = document.querySelectorAll('.ps-bubble').length;
    document.querySelector('[data-close]').click();
    await new Promise(r => setTimeout(r, 400));
    const after = __ws.save.items;
    const gained = Object.keys(after).reduce((a, k) => a + (after[k] - (before[k] || 0)), 0);
    return { popped, gained, orbs: document.querySelectorAll('#orbs .item-orb').length, bubblesLeft: document.querySelectorAll('.ps-bubble').length };
  });
  check('Prop-Stop closed mid-bubbling (some items already out): all items granted and listed', ps2.popped >= 1 && ps2.gained >= 2 && ps2.orbs === ps2.gained && ps2.bubblesLeft === 0, JSON.stringify(ps2));
  await p.close(); await ctx.close();

  // ---------------------------------------------------------------- 6. 8-bit radio
  ctx = await b.createBrowserContext();
  p = await open('&fresh=1&autologin=1&any=1&starter=1', ctx);
  await p.waitForFunction(() => window.WhoopRadio && WhoopRadio.state().listSource === 'archive.org', { timeout: 30000 }).catch(() => {});
  let r = await p.evaluate(() => WhoopRadio.state());
  check('radio is on by default and loads the Infinity Loops track list from archive.org at runtime', r.enabled && r.listSource === 'archive.org' && r.trackCount > 2000, `${r.listSource} · ${r.trackCount} tracks`);
  check('track list cached in localStorage', await p.evaluate(() => { const c = JSON.parse(localStorage.getItem('whoopscout.radio.v1') || 'null'); return !!(c && c.f.length > 2000 && c.t); }));
  await p.waitForFunction(() => WhoopRadio.state().status === 'playing' && WhoopRadio.state().time > 0.3, { timeout: 30000 }).catch(() => {});
  r = await p.evaluate(() => WhoopRadio.state());
  check('streams an archive.org MP3 through HTML5 Audio (currentTime advances)', /^https:\/\/archive\.org\/download\/infinityloops-free-to-use-music-[123]\//.test(r.current && r.current.url) && r.time > 0.3 && !r.paused, JSON.stringify({ url: r.current && r.current.url.slice(0, 90), t: r.time, st: r.status }));
  check('no overworld now-playing popup (v0.8 moves track info to Settings only)', await p.evaluate(() => !document.getElementById('radio-toast')));
  await p.evaluate(() => __ws.openSettings()); await w(300);
  const t1 = await p.evaluate(() => document.getElementById('st-radio-title').textContent);
  await p.click('#st-radio-next'); await w(600);
  const t2 = await p.evaluate(() => ({ line: document.getElementById('st-radio-title').textContent, url: WhoopRadio.state().current.url }));
  check('Settings shows now playing; ⏭ Next skips to another track', t1.length > 3 && t2.line !== t1 && /archive\.org/.test(t2.url), `${t1} → ${t2.line}`);
  await p.evaluate(() => { const v = document.getElementById('st-radio-vol'); v.value = 30; v.dispatchEvent(new Event('input')); v.dispatchEvent(new Event('change')); });
  check('volume slider sets and persists volume', await p.evaluate(() => Math.abs(WhoopRadio.audio.volume - 0.3) < 0.01 && __ws.save.settings.radioVol === 0.3));
  await p.evaluate(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); __ws.startWildFight(__ws.spawns[0]); });
  await p.waitForSelector('#f2', { timeout: 4000 }); await w(200);
  const duck = await p.evaluate(() => WhoopRadio.audio.volume);
  await p.evaluate(() => __ws.onCmd('flee')); await w(200);
  const unduck = await p.evaluate(() => WhoopRadio.audio.volume);
  check('radio ducks during battles and comes back after', Math.abs(duck - 0.3 * 0.35) < 0.01 && Math.abs(unduck - 0.3) < 0.01, `${duck.toFixed(3)} → ${unduck.toFixed(3)}`);
  await p.evaluate(() => window.onNativePause()); await w(200);
  const paused = await p.evaluate(() => WhoopRadio.audio.paused);
  await p.evaluate(() => window.onNativeResume()); await w(1500);
  const resumed = await p.evaluate(() => !WhoopRadio.audio.paused);
  check('pauses when the app goes to the background, resumes on return', paused && resumed, `${paused} ${resumed}`);
  await p.evaluate(() => __ws.openSettings()); await w(300);
  await p.click('#st-radio'); await w(300);
  check('Settings toggle turns the radio off (audio stopped, setting persisted)', await p.evaluate(() => !WhoopRadio.state().enabled && WhoopRadio.audio.paused && __ws.save.settings.radio === false));
  await p.goto(BASE + '&autologin=1&any=1&starter=1'); await w(3500);
  check('radio stays off after relaunch', await p.evaluate(() => !WhoopRadio.state().enabled && __ws.save.settings.radio === false));
  await p.close(); await ctx.close();

  // first-tap fallback when autoplay is blocked
  const b2 = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=document-user-activation-required'] });
  const p2 = await b2.newPage(); await p2.setViewport({ width: 412, height: 915 });
  await p2.goto(BASE + '&fresh=1&autologin=1&any=1&starter=1&noradionet=1'); await w(4000);
  const blocked = await p2.evaluate(() => WhoopRadio.state());
  await p2.mouse.click(200, 400); await w(2500);
  const tapped = await p2.evaluate(() => WhoopRadio.state());
  check('if autoplay is blocked, the radio starts on the first tap (bundled fallback list)', (blocked.status === 'tap' || blocked.waitingGesture) && !tapped.paused && tapped.listSource === 'fallback', `${blocked.status} → ${tapped.status} (${tapped.listSource}, ${tapped.trackCount})`);
  await b2.close();

  check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  const failed = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  await b.close(); srv.close();
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
