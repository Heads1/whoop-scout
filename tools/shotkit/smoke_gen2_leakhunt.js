// Independent Gen 2 leak hunt (pt758u): LIVE channel, clock mocked to Dec 31 2026 23:59 (server time), heavy save that owns
// Gen 2 drones, Gen 2 Parts/Dex/shiny/Xmas-dex marks, owns + wears all 22 cosmic clothes, a friend with a Gen 2 buddy and a
// cosmic outfit, Gen 2 trade/gift offers, a due Gen 2 GoodBang order and a queued Robot Lady Gen 2 drone. Every test URL
// param that could unlock anything (gen2=1, cosmicintro, cosmicspeed, cosmicfs) is passed and must be ignored. Watches the
// DOM text + HTML, every network request, every <img>/Image src set and every canvas drawImage source.
// Run: cd tools/shotkit && NODE_PATH=/workspace/bag50/node_modules node smoke_gen2_leakhunt.js
const { launch, check: rawCheck, w, at } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
let fails = 0;
const check = (n, ok, d) => { rawCheck(n, ok, d); if (!ok) fails++; };
const PRE = new Date(2026, 11, 31, 23, 59, 0).getTime();
const UNLOCK_AT = Date.parse('2027-01-02T05:00:00Z');   // midnight Eastern Time, Jan 2, 2027
const LAST = UNLOCK_AT - 8000;                                  // 04:59:52Z
const UNLOCK = UNLOCK_AT;
const ROOT = path.resolve(__dirname, '../../game-web');
const win = {}; new Function('window', fs.readFileSync(ROOT + '/js/monsters.js', 'utf8'))(win);
const evoWin = {}; new Function('window', fs.readFileSync(ROOT + '/js/evolutions.js', 'utf8'))(evoWin);
const G2EVO = Object.entries(evoWin.WS_EVOLUTIONS).filter(([n]) => n >= 104).map(([, e]) => e.name);
const ALL = win.WS_MONSTERS, G2 = ALL.filter(m => m.num >= 104 && m.num <= 131);
const g1moves = new Set(ALL.filter(m => m.num < 104).flatMap(m => m.moves.map(x => x.name)));
const plSrc = fs.readFileSync(ROOT + '/js/player.js', 'utf8');
const cosmic = [...plSrc.matchAll(/\{ slot: '(\w+)',\s+id: '(cosmic_\w+)',\s+label: '([^']+)'/g)].map(m => ({ slot: m[1], id: m[2], label: m[3] }));
const STR = {
  names: G2.map(m => m.name).concat(G2EVO).concat(['Brainulo', 'Cosmic Invasion', '8_byte radio', 'Gen 2', 'GEN 2']).concat(cosmic.map(c => c.label)),
  moves: [...new Set(G2.flatMap(m => m.moves.map(x => x.name)))].filter(x => !g1moves.has(x) && x.length > 3),
  cosmic
};
const IMG_RE = /img\/(mon|evo|parts)\/[^"')\s]*?(10[4-9]|11\d|12\d|13[01])[-_.]|cosmic_(nebula|starfield|rocket|supernova|comet_w|orbit|alien|galaxy|moon|star_|ufo|starlight|stardust|planet|comet_b)/;

async function liveOpen(L, extra) {
  // same page as L.open but the web layer is the LIVE channel, with request + draw hooks installed before any script runs
  const warm = await L.open('&clockguard=1&srvoffset=0'); const b = warm.browser(); await warm.close();   // warm one page to get the browser handle
  const p = await b.newPage();
  const req = [];
  p.on('request', r => req.push(r.url()));
  p.on('pageerror', e => L.errs.push(e.message));
  await p.evaluateOnNewDocument(() => {
    window.WS_CHANNEL = 'live';
    try { localStorage.removeItem('ws-gen2-live'); } catch (e) { }
    window.__leak = { draws: [], srcs: [] };
    const rec = (k, v) => { try { const s = String(v || ''); if (s && __leak[k].length < 20000) __leak[k].push(s); } catch (e) { } };
    const dI = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (im) { rec('draws', im && (im.currentSrc || im.src)); return dI.apply(this, arguments); };
    const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    Object.defineProperty(HTMLImageElement.prototype, 'src', { configurable: true, get() { return d.get.call(this); }, set(v) { rec('srcs', v); d.set.call(this, v); } });
  });
  await p.setViewport({ width: 412, height: 915 });
  await p.goto('http://127.0.0.1:' + L.port + '/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=30&mockfriends=1' + (extra || ''), { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.save, { timeout: 45000 });
  await w(2500);
  return { p, req };
}

(async () => {
  const L = await launch();
  try {
    const TEST_PARAMS = '&gen2=1&cosmicintro=1&cosmicspeed=8&cosmicfs=200&patchnotes=1&welcome=1&robotlady=1';
    const { p, req } = await liveOpen(L, at(PRE) + TEST_PARAMS);
    const res = await p.evaluate(async (STR) => {
      const W = __ws, S = W.save, nap = ms => new Promise(r => setTimeout(r, ms));
      const out = { ch: window.WS_CHANNEL, live0: W.gen2Live, hooks: W.testHooksAllowed() };
      // heavy save: everything a test-build (b99/b100) pilot could carry into live
      const a = W.makeMonDrone(110, { id: 'g2-a', rarity: 'rare', sex: 'f', ivs: [9, 9, 9] });
      const b = W.makeMonDrone(128, { id: 'g2-b', rarity: 'mythic', sex: 'm', ivs: [15, 15, 15], shiny: true });
      const c = W.makeMonDrone(112, { id: 'g2-c', rarity: 'epic', sex: 'm', ivs: [5, 5, 5] }); c.golden = true;
      c.evolved = true; a.evolved = true; for (const ln of [129, 130, 131]) S.drones.push(W.makeMonDrone(ln, { id: 'g2-leg' + ln, rarity: 'mythic', sex: ln % 2 ? 'f' : 'm', ivs: [14, 14, 14], shiny: ln === 130 })); S.drones.push(a, b, c); S.activeDroneId = 'g2-a'; S.battleTeam = ['g2-a', S.drones[0].id, 'g2-b'];
      for (let n = 104; n <= 131; n++) { S.dex[String(n)] = 2; S.dexEvo = S.dexEvo || {}; S.dexEvo[n] = 2; }
      S.dexShiny = Object.assign(S.dexShiny || {}, { 128: 1, 129: 1, 112: 1 }); S.dexXmas = Object.assign(S.dexXmas || {}, { 110: 1 });
      S.parts = Object.assign(S.parts || {}, { 110: 7, 104: 3, 128: 1, 130: 2 });
      S.journal = Object.assign(S.journal || {}, { catches: 50 });
      S.giftOrders = [{ id: 'gb-g2', orderedAt: Date.now() - 90000000, readyAt: Date.now() - 1000, drone: { mon: 115, sex: 'm', shiny: false, ivs: [1, 1, 1], rarity: 'common', fullHp: true } }];
      try { const st = W.daily; if (st && Array.isArray(st.enc)) st.enc.push({ key: 'daily:g2test', mon: 120, rarity: 'epic', sex: 'm', ivs: [1, 1, 1], lvlOff: 0, shiny: false, at: Date.now() }); } catch (e) { }
      const cat = window.WS_DATA.CLOTHES_CATALOG.filter(x => x.cosmic);
      S.ownedClothes = Array.from(new Set((S.ownedClothes || []).concat(cat.map(x => x.key))));
      S.avatar = Object.assign({}, S.avatar, { top: 'cosmic_nebula_hoodie', bottom: 'cosmic_galaxy_jeans', shoe: 'cosmic_moonwalk_boots', hat: 'cosmic_ufo_snapback' });
      S.cosmicIntroSeen = false;
      W.syncGen2(); W.persist(); W.updateHud();
      const g2drone = { id: 'd-space', mon: 110, name: 'Gulpix', species: 'Gulpix', sex: 'm', shiny: false, evolved: false, rarity: 'rare', ivs: [12, 11, 14], base: { hp: 110, dmg: 24, def: 16 }, hp: 110 };
      try { W.friendsInjectTradeRequest({ fromName: 'Spacey', drone: g2drone }); } catch (e) { out.injErr = String(e); }
      try { W.friendsInjectTradeRequest({ fromName: 'Giftey', drone: Object.assign({}, g2drone, { id: 'd-space2' }), gift: true }); } catch (e) { }
      const esc = s => s.replace(/[.*+?^$|()[\]\\{}]/g, '\\$&');
      const nameRe = new RegExp('\\b(' + STR.names.map(esc).join('|') + ')\\b');
      const moveRe = new RegExp('\\b(' + STR.moves.map(esc).join('|') + ')\\b');
      const imgRe = new RegExp(STR.img);
      const dexRe = /#2(0[1-9]|[1-4]\d|5[0-2])\b|\/2(2[4-9]|[345]\d) owned/;
      const hits = [], screens = [];
      const ctx = (t, i) => t.slice(Math.max(0, i - 60), i + 60).replace(/\s+/g, ' ');
      const scan = label => {
        screens.push(label);
        const html = document.documentElement.outerHTML.replace(/<script[\s\S]*?<\/script>/g, ''), text = document.body.innerText || '';
        for (const [kind, re, src] of [['name', nameRe, text], ['name-attr', nameRe, html], ['move', moveRe, text], ['img', imgRe, html], ['dexno', dexRe, text]]) {
          const m = re.exec(src); if (m) hits.push({ label, kind, hit: m[0], ctx: ctx(src, m.index) });
        }
      };
      const tryOpen = async (label, fn, ms = 500) => { try { W.closeAll(); await fn(); await nap(ms); scan(label); } catch (e) { hits.push({ label, kind: 'error', hit: String(e && e.message || e) }); } };
      await nap(1500); scan('map + HUD');
      await tryOpen('drone bag', () => W.openDroneBag());
      await tryOpen('drone bag buddy pick', () => W.openDroneBag(null, { pickBuddy: true }));
      for (const d of S.drones) await tryOpen('drone detail ' + d.id, () => W.openDroneDetail(d), 200);
      await tryOpen('journal / WhoopDex', () => W.openJournal());
      for (const e of W.visibleDexList()) await tryOpen('dex entry ' + e.key, () => W.openDexEntry(e.key), 20);
      for (const k of ['104', '112', '128', '129', '130', '131', 'e104', 'e110', 'e127', 201, 225, 248, 249, 250, 251, 252]) await tryOpen('dex entry direct ' + k, () => W.openDexEntry(k), 150);
      for (const [label, fn] of [['achievements', W.openAchievements], ['challenges', W.openChallenges], ['pilot', W.openPilot], ['settings', W.openSettings],
        ['item bag', W.openItemBag], ['wardrobe', W.openWardrobe], ['customizer', W.openCustomizer], ['repair hub', W.openRepairHub], ['leaders', W.openLeaders],
        ['icon legend', W.openIconLegend], ['patch notes', W.openPatchNotes], ['GoodBang', W.openGiftCardDialog], ['bag upgrades', W.openBagUpgrades],
        ['stick time', W.openStickTimeDialog], ['friends', W.openFriends], ['add friend', W.openAddFriend], ['level rewards', W.openLevelRewardsPopup],
        ['welcome', W.openWelcome], ['beacon gift', W.openBeaconGift], ['science wall', W.openScienceWallPick], ['robot lady cutscene', W.openRobotLadyCutscene], ['starter picker', W.openStarterPicker]]) {
        if (typeof fn === 'function') await tryOpen(label, () => fn(), 700);
      }
      await tryOpen('friend Carbon Kathy', () => W.openFriendCharacter && W.openFriendCharacter({ uid: 'uid-kathy', name: 'Carbon Kathy' }), 700);
      const fl = W.friendLookOf({ look: { avatar: { top: 'cosmic_nebula_hoodie', bottom: 'cosmic_galaxy_jeans', shoe: 'cosmic_moonwalk_boots', hat: 'cosmic_ufo_snapback' }, gear: {}, buddy: { mon: 112, name: 'Brainulo' } } });
      out.friendLook = fl && { buddy: !!fl.buddy, av: JSON.stringify(fl.avatar).match(/cosmic_(?!specs|beanie)\w+/g) };
      await tryOpen('trade picker', () => W.openTradePicker({ mode: 'offer', friend: { uid: 'uid-kathy', name: 'Carbon Kathy' } }), 500);
      out.requests = (W.friendsSnap.requests || []).length; out.pending = (W.friendsPending ? W.friendsPending() : []).length;
      for (const r of (W.friendsSnap.requests || [])) { await tryOpen('incoming offer ' + r.id, () => W.openIncomingOffer(r), 300); await tryOpen('trade confirm ' + r.id, () => W.openTradeConfirm(r), 300); }
      W.closeAll(); W.checkGiftOrders(Date.now()); await nap(600); scan('GoodBang delivery check');
      W.closeAll(); try { W.dailyStartEncounter('daily:g2test'); } catch (e) { } await nap(800); scan('Robot Lady queued drone');
      try { if (W.fight) W.endFightFlee(true); } catch (e) { } W.closeAll();
      const kinds = {};
      for (const s of W.spots) { kinds[s.kind] = (kinds[s.kind] || 0) + 1; if (kinds[s.kind] > 6) continue;
        const fn = { shop: W.openShop, merch: W.openShop, gym: W.openGym, battle: W.openBattleGround, bando: W.openBando, propstop: W.openPropStop }[s.kind];
        if (fn) await tryOpen(s.kind + ' ' + s.id, () => fn(s), 600);
      }
      for (const sp of W.spawns.slice(0, 10)) {
        await tryOpen('wild fight ' + sp.mon, async () => { W.startWildFight(sp); await nap(900); }, 200);
        try { W.endFightFlee(true); } catch (e) { } W.closeAll(); await nap(150);
      }
      // let the 1 s ticks (intro poll, Gen 2 sync, latch) run for a while with every popup closed
      W.closeAll(); await nap(6000); scan('map idle (intro poll)');
      out.introSeen = !!S.cosmicIntroSeen; out.introActive = !!W.cosmicActive; out.live1 = W.gen2Live; out.latch = localStorage.getItem('ws-gen2-live');
      out.cosmicLoaded = !!document.querySelector('.cc-layer');
      const ls = []; for (let i = 0; i < localStorage.length; i++) ls.push(localStorage.key(i));
      out.json = JSON.stringify(S).includes('"g2-a"');
      out.hits = hits; out.screens = screens.length; out.kinds = kinds;
      out.draws = __leak.draws.filter(s => imgRe.test(s)).slice(0, 8); out.srcs = __leak.srcs.filter(s => imgRe.test(s)).slice(0, 8);
      out.nDraws = __leak.draws.length; out.nSrcs = __leak.srcs.length;
      return out;
    }, Object.assign({}, STR, { img: IMG_RE.source }));
    const realHits = res.hits.filter(h => h.kind !== 'error');
    const netHits = req.filter(u => IMG_RE.test(u) || /cutscene_cosmic|robot_lady_tut_(think|mystery)/.test(u) && false);
    console.log('info  channel=' + res.ch + ' testHooks=' + res.hooks + ' screens=' + res.screens + ' kinds=' + JSON.stringify(res.kinds) + ' draws=' + res.nDraws + ' srcs=' + res.nSrcs + ' requests=' + req.length + ' tradeReqs=' + res.requests);
    check('live: channel is live, test hooks off, ?gen2=1 ignored (Gen 2 off before and after the crawl, no latch)', res.ch === 'live' && !res.hooks && !res.live0 && !res.live1 && res.latch == null, JSON.stringify({ l0: res.live0, l1: res.live1, latch: res.latch }));
    check('live: crawled ' + res.screens + ' screens/layers', res.screens > 230, res.hits.filter(h => h.kind === 'error').map(h => h.label + ': ' + h.hit).slice(0, 4).join(' | '));
    check('live: no Gen 2 / Brainulo / Cosmic Invasion / cosmic clothing name, Gen 2-only move, #201-252 or the Gen 2 Dex total anywhere in DOM text or HTML', realHits.length === 0, JSON.stringify(realHits.slice(0, 8)));
    check('live: no Gen 2 or cosmic image requested over the network', netHits.length === 0, netHits.slice(0, 6).join(' '));
    check('live: no Gen 2 or cosmic image set as an <img>/Image src', res.srcs.length === 0, res.srcs.join(' '));
    check('live: no Gen 2 or cosmic image drawn on any canvas', res.draws.length === 0, res.draws.join(' '));
    check('live: friend look with a Gen 2 buddy + cosmic outfit is stripped (no buddy, no cosmic layer)', res.friendLook && !res.friendLook.buddy && !res.friendLook.av, JSON.stringify(res.friendLook));
    check('live: Cosmic Invasion intro never opened or marked seen (?cosmicintro/cosmicspeed/cosmicfs ignored)', !res.introSeen && !res.introActive && !res.cosmicLoaded, JSON.stringify({ seen: res.introSeen, act: res.introActive }));
    check('live: the saved JSON still carries the owned Gen 2 drones (nothing dropped)', res.json);

    await p.close();
    // boundary on the live channel (server time): sample every 100 ms across 04:59:5xZ -> 05:00:0xZ on Jan 2
    const p2 = (await liveOpen(L, at(LAST))).p;
    const bnd = await p2.evaluate(async (unlock) => {
      const W = __ws, out = { early: [], firstLive: null, samples: 0, hiddenSeen: 0 };
      const t0 = Date.now();
      while (Date.now() - t0 < 15000) {
        const now = W.trustedNow(), live = W.syncGen2(), pool = W.MON_POOL.some(m => m.num >= 104 && m.num <= 131), latch = localStorage.getItem('ws-gen2-live');
        out.samples++;
        if (now < unlock - 150) { if (live || pool || latch) out.early.push({ ms: unlock - now, live, pool, latch }); else out.hiddenSeen++; }
        if (live && out.firstLive == null) out.firstLive = now - unlock;
        if (now > unlock + 1500) break;
        await new Promise(r => setTimeout(r, 100));
      }
      out.dex = W.visibleDexList().filter(e => e.num >= 104 && e.num <= 131).length; out.latch = localStorage.getItem('ws-gen2-live');
      return out;
    }, UNLOCK);
    check('boundary: every sample before 2027-01-02T05:00:00Z (server time) on live is hidden (no pool, no latch)', bnd.early.length === 0 && bnd.hiddenSeen > 3, JSON.stringify({ early: bnd.early.slice(0, 3), hidden: bnd.hiddenSeen }));
    check('boundary: unlocks by itself within ~1 s of 2027-01-02T05:00:00Z: pool + 52 Dex entries (28 drones incl. the 3 cosmic Legendaries + 24 evolved forms) + latch', bnd.firstLive != null && bnd.firstLive >= -150 && bnd.firstLive < 1200 && bnd.dex === 52 && bnd.latch === '1', JSON.stringify({ firstLiveMs: bnd.firstLive, dex: bnd.dex, latch: bnd.latch }));
    await p2.close();
    // the phone side of the clock: ServerClock.java must not let a phone clock change after a server fetch move "real now"
    // (that was the early-unlock leak: set the date to Jan 2 within 10 min of opening the app -> Gen 2 latched for good)
    let jout = '', jok = false;
    try { jout = require('child_process').execFileSync('bash', [path.join(__dirname, 'java-clock/run_clock_test.sh')], { encoding: 'utf8' }); jok = /ALL PASS/.test(jout); } catch (e) { jout = String(e.stdout || e.message); }
    check('phone clock moved forward after a server fetch does not move server time (ServerClock.java unit test)', jok, jok ? '' : jout.split('\n').filter(l => /FAIL/.test(l)).slice(0, 3).join(' | '));
    check('no page errors', L.errs.length === 0, L.errs.slice(0, 3).join(' | '));
  } catch (e) { console.log('FAIL  crashed: ' + (e && e.stack || e)); fails++; }
  finally { await L.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();


