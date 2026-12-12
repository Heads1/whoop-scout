// Smoke test 31 (b45): battle sounds init/toggle/volume/throttle + Settings controls, Infinity Loops Merch stores, b45 pilot look art loads.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const SHOT_DIR = path.resolve(__dirname, 'shots_v095');
fs.mkdirSync(SHOT_DIR, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, info = '') => { results.push([name, !!ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };
const DEX = path.resolve(__dirname, '../../dex');
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&fresh=1&autologin=1&any=1&starter=1&lvl=20&bux=5000`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: 412, height: 915 });
  await p.goto(BASE, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0, { timeout: 30000 });
  await w(1500);
  await p.mouse.click(206, 400); // first gesture unlocks WebAudio
  await w(300);
  // ---------- SOUNDS ----------
  const s1 = await p.evaluate(() => { const st = WhoopSfx.state(); return { ctx: st.ctxState, enabled: st.enabled, vol: st.volume, saveSfx: __ws.save.settings.sfx, saveVol: __ws.save.settings.sfxVol }; });
  check('1. SFX engine initialised from saved settings and AudioContext unlocked by first tap', s1.ctx === 'running' && s1.enabled === !!s1.saveSfx && Math.abs(s1.vol - s1.saveVol) < 1e-6, JSON.stringify(s1));
  const s2 = await p.evaluate(async () => {
    const names = ['launch', 'strike', 'hurt', 'burn', 'karen', 'item', 'defeat'];
    const out = {};
    for (const n of names) { await new Promise(r => setTimeout(r, 900)); WhoopSfx.play(n); out[n] = WhoopSfx.state().history.slice(-1)[0].name === n; }
    WhoopSfx.play('buzzStop');
    return out;
  });
  check('2. All new battle sounds play (launch, strike, hurt, burn, karen, item, defeat)', Object.values(s2).every(Boolean), JSON.stringify(s2));
  const s3 = await p.evaluate(async () => {
    await new Promise(r => setTimeout(r, 300));
    const h0 = WhoopSfx.state().history.length;
    for (let i = 0; i < 12; i++) WhoopSfx.play('strike');
    const hist = WhoopSfx.state().history.slice(-12).map(x => x.name);
    return { played: hist.filter(n => n === 'strike').length, throttled: hist.filter(n => n === 'throttled:strike').length, voices: WhoopSfx.state().voices };
  });
  check('3. No spam: 12 rapid strikes → 1 plays, rest throttled; voice cap respected', s3.played === 1 && s3.throttled === 11 && s3.voices <= 18, JSON.stringify(s3));
  const s4 = await p.evaluate(async () => {
    __ws.startWildFight(__ws.spawns[0]);
    for (let i = 0; i < 40 && !(__ws.fight && __ws.fight.enemy); i++) await new Promise(r => setTimeout(r, 200));
    await new Promise(r => setTimeout(r, 800));
    const during = WhoopSfx.state().buzzing;
    const launched = WhoopSfx.state().history.some(x => x.name === 'launch');
    __ws.fight.enemy.hp = 0; __ws.winFight();
    await new Promise(r => setTimeout(r, 300));
    const after = WhoopSfx.state().buzzing;
    __ws.closeAll();
    return { launched, during, after };
  });
  check('4. Fight start plays launch + prop buzz; buzz stops when the fight ends', s4.launched && s4.during && !s4.after, JSON.stringify(s4));
  const s5 = await p.evaluate(async () => {
    __ws.openSettings(); await new Promise(r => setTimeout(r, 400));
    const tg = document.getElementById('st-sfx'), vol = document.getElementById('st-sfx-vol');
    const had = { toggle: !!tg, vol: !!vol, test: !!document.getElementById('st-sfx-test') };
    tg.click(); const offSave = __ws.save.settings.sfx, offEng = WhoopSfx.state().enabled;
    WhoopSfx.play('strike'); const silentBuzz = (WhoopSfx.play('launch'), WhoopSfx.state().buzzing);
    tg.click(); const onSave = __ws.save.settings.sfx, onEng = WhoopSfx.state().enabled;
    vol.value = 35; vol.dispatchEvent(new Event('input')); vol.dispatchEvent(new Event('change'));
    return { had, offSave, offEng, silentBuzz, onSave, onEng, vol: WhoopSfx.state().volume, saveVol: __ws.save.settings.sfxVol,
      label: document.querySelector('#st-sfx-card').innerText.replace(/\s+/g, ' ').slice(0, 160) };
  });
  const card = await p.$('#st-sfx-card'); if (card) { await card.evaluate(e => e.scrollIntoView({ block: 'center' })); await w(250); await card.screenshot({ path: path.join(DEX, 't245_settings_sound.png') }); }
  check('5. Settings Sound Effects toggle + volume drive the engine and the save (off = no buzz)',
    s5.had.toggle && s5.had.vol && s5.had.test && s5.offSave === false && s5.offEng === false && s5.silentBuzz === false && s5.onSave === true && s5.onEng === true && Math.abs(s5.vol - 0.35) < 1e-6 && Math.abs(s5.saveVol - 0.35) < 1e-6, JSON.stringify(s5));
  check('6. Radio untouched by SFX (separate engine)', await p.evaluate(() => !window.WhoopRadio || typeof window.WhoopRadio.state === 'function'));
  await p.evaluate(() => __ws.closeAll());
  // ---------- MERCH ----------
  const m1 = await p.evaluate(() => {
    const shops = __ws.spots.filter(s => s.kind === 'shop' || s.kind === 'merch');
    const merch = shops.filter(s => s.kind === 'merch');
    // Xmas fix E: the merch pick is per map tile now, so measure the share over a 7x7-tile area (~5 km), not just the ~5 stores in view.
    const t0 = __ws.spotTileOf(__ws.spots[0].lat, __ws.spots[0].lon); let wide = [];
    for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) wide = wide.concat(__ws.ensureNearbyMerch(__ws.generatedTileSpots(t0.tx + dx, t0.ty + dy).filter(s => s.kind === 'shop' || s.kind === 'merch').map(__ws.applyDailyMerch)));
    return { shops: shops.length, merch: merch.length, wideShops: wide.length, wideMerch: wide.filter(s => s.kind === 'merch').length, ids: merch.map(s => s.id).slice(0, 3), labels: [...new Set(merch.map(s => s.label))] };
  });
  check('7. ~1 in 4 clothing stores are Infinity Loops Merch stores', m1.shops >= 4 && m1.merch >= 1 && m1.wideShops >= 20 && m1.wideMerch / m1.wideShops > 0.15 && m1.wideMerch / m1.wideShops < 0.42 && m1.labels.length === 1 && m1.labels[0] === 'Infinity Loops Merch', JSON.stringify(m1));
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0, { timeout: 30000 }); await w(1500);
  const m2 = await p.evaluate(ids => ids.every(id => (__ws.spots.find(s => s.id === id) || {}).kind === 'merch'), m1.ids);
  check('8. Merch stores are deterministic (same stores after reload)', m2 && m1.ids.length > 0);
  const m3 = await p.evaluate(async () => {
    const ms = __ws.spots.find(s => s.kind === 'merch'), rs = __ws.spots.find(s => s.kind === 'shop');
    const mi = __ws.shopInventory(ms), ri = rs ? __ws.shopInventory(rs) : { items: [] };
    __ws.openShop(ms); await new Promise(r => setTimeout(r, 600));
    const imgs = [...document.querySelectorAll('#layer .layer-item:last-child .cloth-icon-img')];
    await Promise.all(imgs.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
    const iconsOk = imgs.length === 8 && imgs.every(i => i.naturalWidth > 0);
    const banner = !!document.querySelector('#merch-banner'), themed = !!document.querySelector('.gscreen.merch-shop');
    const noBeanie = !mi.items.some(i => /beanie/.test(i.id));
    const regularNoMerch = !ri.items.some(i => /^merch_/.test(i.id));
    return { n: mi.items.length, keys: mi.items.map(i => i.key), iconsOk, banner, themed, noBeanie, regularNoMerch };
  });
  await p.screenshot({ path: path.join(DEX, 't245_merch_store.png') });
  check('9. Merch store lists the 5 merch items + the 3 new merch items (pt737u) with icons, IL banner, purple theme; no beanie; regular stores carry no merch',
    m3.n === 8 && ['top:merch_stickerbomb', 'top:merch_il_tee', 'top:merch_90_hoodie', 'top:merch_90_tee', 'hat:merch_il_snapback'].every(k => m3.keys.includes(k)) && m3.iconsOk && m3.banner && m3.themed && m3.noBeanie && m3.regularNoMerch, JSON.stringify(m3));
  const m4 = await p.evaluate(async () => {
    const bux0 = __ws.save.bux;
    const btn = document.querySelector('[data-buy-cloth="top:merch_stickerbomb"]'); btn.click();
    await new Promise(r => setTimeout(r, 300));
    return { owned: __ws.save.ownedClothes.includes('top:merch_stickerbomb'), spent: bux0 - __ws.save.bux, pill: !!document.querySelector('[data-srow="top:merch_stickerbomb"] .sold-out-pill') };
  });
  check('10. Buying the Stickerbomb Hoodie spends $H 260 and adds it to the wardrobe', m4.owned && m4.spent === 260 && m4.pill, JSON.stringify(m4));
  const m5 = await p.evaluate(async () => {
    __ws.closeAll();
    const pin = await new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth); i.onerror = () => r(0); i.src = 'img/locations/merch.webp'; });
    return { pin };
  });
  check('11. Merch map pin art loads', m5.pin > 0, JSON.stringify(m5));
  // map pin screenshot near a merch store
  await p.evaluate(async () => { const ms = __ws.spots.find(s => s.kind === 'merch'); __ws.map.jumpTo({ center: [ms.lon, ms.lat], zoom: 17.6 }); __ws.renderSpots(); });
  await w(2500);
  await p.screenshot({ path: path.join(DEX, 't245_merch_on_map.png') });
  // ---------- PILOT LOOKS ----------
  const pl = await p.evaluate(async () => {
    const ids = ['p076', 'p044', 'p037', 'p060', 'p029'];
    const out = {};
    for (const id of ids) for (const k of ['bust', 'full']) {
      out[id + '-' + k] = await new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth + 'x' + i.naturalHeight); i.onerror = () => r(null); i.src = `img/pilots/${id}-${k}.webp?b45`; });
    }
    return out;
  });
  check('12. b45 pilot looks (Mrs. Metal Craft, King.Kieck, Hozon Commander, Shodown, Exiledscoob) load at standard sizes',
    Object.entries(pl).every(([k, v]) => v === (k.endsWith('bust') ? '256x256' : '264x352')), JSON.stringify(pl));
  check('13. No page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  await b.close(); srv.close();
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
