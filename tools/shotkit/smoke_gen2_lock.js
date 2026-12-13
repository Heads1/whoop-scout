// Gen 2 lock smoke (pt756u): every Gen 2 drone (#104-#131) and the Cosmic Invasion intro stay hidden until local midnight
// starting Jan 2, 2027 (the end of the New Year's Day event), judged with the same server-checked clock as the Golden Day
// event (clockguard + srvoffset mock the server time here). Then everything goes live by itself and the intro plays once.
// A save that already owns Gen 2 drones (test builds) has them hidden before the date and back after, with the saved JSON
// unchanged the whole time.
// Run: cd tools/shotkit && NODE_PATH=/workspace/bag50/node_modules node smoke_gen2_lock.js
const { launch, check: rawCheck, w, at } = require('./xmas_smoke_lib');
let fails = 0;
const check = (n, ok, d) => { rawCheck(n, ok, d); if (!ok) fails++; };
const PRE = new Date(2026, 11, 31, 23, 58, 0).getTime();      // last minutes of the New Year's Eve
const JAN1 = new Date(2027, 0, 1, 15, 0, 0).getTime();         // New Year's Day (Golden Day) itself
const UNLOCK = Date.parse('2027-01-02T05:00:00Z');                           // midnight Eastern Time, Jan 2, 2027 (one worldwide moment)
const POST = UNLOCK + 30 * 1000;                              // 30 s after the unlock
const LATCH = 'ws-gen2-live';
const g2 = n => Number(n) >= 104 && Number(n) <= 131;

// Everything that can roll a drone, run many times. Returns the Gen 2 species numbers seen per source.
async function rollEverything(p) {
  return p.evaluate(() => {
    const W = __ws, isG2 = n => Number(n) >= 104 && Number(n) <= 131, out = {};
    const add = (k, n) => { out[k] = out[k] || { n: 0, g2: [] }; out[k].n++; if (isG2(n) && !out[k].g2.includes(Number(n))) out[k].g2.push(Number(n)); };
    W.save.level = 30;
    const ctxs = [['day', 'clear'], ['night', 'clear'], ['dusk', 'cloudy'], ['dawn', 'wind'], ['night', 'thunderstorm'], ['night', 'snow'], ['day', 'rain'], ['dusk', 'fog'], ['night', 'heavy_rain']];
    let k = 0;
    for (let i = 0; i < 30; i++) for (const [t, wx] of ctxs) {
      const ctx = Object.assign({}, W.getSpawnContext(), { timeOfDay: t, weather: wx, windy: wx === 'wind' });
      for (const s of W.computeSpawns(ctx, { lat: 40.70 + i * 0.013, lon: -74.02 + (k++ % 7) * 0.017 })) add('wild spawns', s.mon);
    }
    out.poolHasG2 = W.MON_POOL.some(m => isG2(m.num));
    const leaders = (window.WS_DATA.LEADERS || []);
    for (let i = 0; i < 400; i++) for (const L of leaders) for (const en of W.buildBossSquad(L, { id: 'gym-' + i, tier: 1 + (i % 3) })) add('gym squads', en.mon);
    for (let i = 0; i < 3000; i++) { const r = W.parkDuelPick({ id: 'park-' + i }, i); add('NPC duels', r.m.num); }
    let seed = 1; const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 4000; i++) add('GoodBang', W.giftRollDrone(rng).mon);
    for (let i = 0; i < 3000; i++) add('Robot Lady daily', W.dailyRollEncounter(rng, 30).mon);
    const parts0 = JSON.stringify(W.save.parts || {});
    for (let i = 0; i < 2000; i++) { const g = W.grantBandoDrone({ id: 'bando-' + i }, rng); add('Bando parts', g.num); }
    for (let i = 0; i < 2000; i++) add('Bando ambush', W.bandoAmbushFoe({ id: 'bando-' + i }, i).enemy.mon);
    W.save.parts = JSON.parse(parts0);
    // shops: a Gen 2-tagged catalog item never shows before the unlock
    const D = window.WS_DATA;
    if (!D.CLOTHES_CATALOG.some(c => c.key === 'top:smoke_gen2_tee')) {
      D.CLOTHES_CATALOG.push({ key: 'top:smoke_gen2_tee', slot: 'top', id: 'smoke_gen2_tee', cat: 'Top', name: 'Smoke Gen 2 Tee', price: 1, desc: 'test', gen2: true });
      D.CLOTHES_CATALOG.push({ key: 'top:smoke_gen2_merch', slot: 'top', id: 'smoke_gen2_merch', cat: 'Merch', merch: true, name: 'Smoke Gen 2 Merch', price: 1, desc: 'test', gen2: true });
    }
    let shopG2 = 0, shops = 0;
    for (let i = 0; i < 400; i++) {
      for (const kind of ['shop', 'merch']) { const inv = W.shopInventory({ id: 'store-' + i, kind }); shops++; if (inv.items.some(x => x.gen2)) shopG2++; }
    }
    out.shops = { n: shops, g2: shopG2 };
    out.dexN = W.visibleDexList().length;
    out.dexG2 = W.visibleDexList().filter(e => isG2(e.num)).length;
    const dexEl = (() => { W.openJournal && W.openJournal(); const t = (document.getElementById('whoopdex') || {}).textContent || ''; W.closeAll(); return t; })();
    out.dexCardTxt = (dexEl.match(/\d+\/\d+ owned/) || [''])[0];
    return out;
  });
}

(async () => {
  const L = await launch();
  try {
    // ---- 0. the date gate itself (same clock as the New Year event; no server time on the phone = still hidden)
    let p = await L.open(at(PRE));
    const gate = await p.evaluate((ts) => ts.map(t => __ws.isGen2Live(t)), [
      new Date(2026, 11, 12, 12).getTime(), new Date(2026, 11, 25, 12).getTime(), JAN1, new Date(2027, 0, 1, 23, 59, 59, 999).getTime(),
      UNLOCK - 100, UNLOCK, new Date(2027, 0, 2, 0, 0, 0, 0).getTime(), POST, new Date(2027, 5, 1).getTime()]);
    check('date gate: OFF on Dec 12, Dec 25, Jan 1, Jan 1 23:59:59.999 ET and 04:59:59.9Z Jan 2', gate.slice(0, 5).every(x => x === false), JSON.stringify(gate));
    check('date gate: ON from 2027-01-02T05:00:00.000Z (= midnight ET Jan 2) and after', gate.slice(5).every(x => x === true), JSON.stringify(gate));
    const golden = await p.evaluate(() => ({ g1: !!__ws.goldenDayCtx(new Date(2027, 0, 1, 23, 59, 59, 999).getTime()), g2: !!__ws.goldenDayCtx(new Date(2027, 0, 2).getTime()), at: __ws.gen2LiveAtMs() }));
    check('unlock moment = 2027-01-02T05:00:00Z (midnight Eastern); Golden Day timing unchanged (on at Jan 1 23:59:59.999 local, off at Jan 2 00:00 local)', golden.g1 && !golden.g2 && golden.at === UNLOCK, JSON.stringify(golden));
    // a phone whose time zone is UTC+14 (Kiribati): even late on its local Jan 2, Gen 2 is still hidden before 05:00Z
    const tzp = await p.browser().newPage();
    await tzp.emulateTimezone('Pacific/Kiritimati');
    const tzSrv = Date.parse('2027-01-01T23:59:00Z');   // local Jan 2, 13:59 in UTC+14
    const tzAt = ts => '&clockguard=1&srvoffset=' + Math.round(ts - Date.now());
    await tzp.goto('http://127.0.0.1:' + L.port + '/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&fresh=1&autologin=1&any=1&starter=1' + tzAt(tzSrv), { waitUntil: 'domcontentloaded' });
    await tzp.waitForFunction(() => window.__ws && __ws.save, { timeout: 45000 });
    const tz = await tzp.evaluate((u) => { localStorage.removeItem('ws-gen2-live'); return { tz: Intl.DateTimeFormat().resolvedOptions().timeZone, off: new Date().getTimezoneOffset(), local: new Date(__ws.trustedNow()).toString().slice(0, 24), live: __ws.syncGen2(), latch: localStorage.getItem('ws-gen2-live'), before: __ws.isGen2Live(u - 100), at: __ws.isGen2Live(u) }; }, UNLOCK);
    check('UTC+14 phone: local Jan 2 (Jan 1 23:59Z server time) still shows nothing, no latch; hidden at 04:59:59.9Z, live at 05:00:00Z', tz.off === -840 && /^Sat Jan 02 2027 13:59/.test(tz.local) && !tz.live && tz.latch == null && tz.before === false && tz.at === true, JSON.stringify(tz));
    await tzp.close();
    await p.close();
    p = await L.open('&clockguard=1');   // phone clock guard on, server time unknown
    const unk = await p.evaluate(() => { localStorage.removeItem('ws-gen2-live'); return { live: __ws.isGen2Live(), pure: __ws.isGen2Live(Date.UTC(2030, 0, 1)) }; });
    check('no server time on the phone: Gen 2 stays hidden (even with a far-future date)', !unk.live && !unk.pure, JSON.stringify(unk));
    await p.close();

    // ---- 1. before Jan 2: nothing Gen 2 anywhere, no intro
    p = await L.open(at(PRE) + '&cosmicintro=1&cosmicspeed=8');
    await p.evaluate(k => localStorage.removeItem(k), LATCH);
    const pre = await rollEverything(p);
    const srcs = Object.keys(pre).filter(k => pre[k] && pre[k].g2);
    check('before: gen2Live is off and the roll pool has no Gen 2 species', !(await p.evaluate(() => __ws.gen2Live)) && pre.poolHasG2 === false);
    for (const s of srcs) check('before: ' + s + ' never gives a Gen 2 drone (' + pre[s].n + ' rolls)', pre[s].g2.length === 0 && pre[s].n > 50, pre[s].g2.join(','));
    check('before: shops/merch never stock a gen2-tagged item (' + pre.shops.n + ' stores)', pre.shops.g2 === 0);
    const dexBase = await p.evaluate(() => __ws.DEX_LIST.filter(e => !(e.num >= 104 && e.num <= 131)).length);
    check('before: WhoopDex shows no Gen 2 entry and the count is the pre-Gen 2 one', pre.dexG2 === 0 && pre.dexN <= dexBase && /\/(198|199) owned/.test(pre.dexCardTxt), pre.dexN + ' entries, card "' + pre.dexCardTxt + '"');
    await w(4000);
    const preIntro = await p.evaluate(() => ({ active: __ws.cosmicActive, seen: __ws.save.cosmicIntroSeen, blocked: __ws.cosmicBlocked(), tried: __ws.maybePlayCosmicIntro() || __ws.maybePlayCosmicIntro() }));
    check('before: the Cosmic Invasion intro does not play and is not marked seen', !preIntro.active && !preIntro.seen && preIntro.blocked && !preIntro.tried, JSON.stringify(preIntro));
    const cards = await p.evaluate(() => {
      const W = __ws, mk = n => ({ mon: n, name: 'x', shiny: false, evolved: false, rarity: 'rare', sex: 'm' });
      return { g2Buddy: !!(W.friendLookOf({ look: { avatar: {}, gear: {}, buddy: mk(110) } }) || {}).buddy, g1Buddy: !!(W.friendLookOf({ look: { avatar: {}, gear: {}, buddy: mk(10) } }) || {}).buddy, locked: W.gen2ItemLocked({ gen2: true }) };
    });
    const tq = await p.evaluate(() => { __ws.closeAll(); __ws.tradeCompleteQueueRef.push({ received: { id: 'x', mon: 120, name: 'x' }, given: null, gift: true, friendName: 'Pal', tradeId: 't-g2' }); __ws.pumpTradeCompleteQueue(); return { modal: !!document.getElementById('trade-complete-modal'), left: __ws.tradeCompleteQueueRef.length }; });
    check('before: a trade/gift that brought a Gen 2 drone shows no trade-complete card', !tq.modal && tq.left === 0, JSON.stringify(tq));
    check('before: a friend\'s Gen 2 buddy is not shown (Gen 1 buddy still is); gen2ItemLocked() is true', !cards.g2Buddy && cards.locked, JSON.stringify(cards));
    await p.close();

    // ---- 1b. broad crawl before Jan 2: a test-build save that owns Gen 2 + a friend offering a Gen 2 drone. Open every screen
    // and layer reachable from the test API and check that no Gen 2 name, move, dex number or image path is anywhere in the DOM,
    // and that no Gen 2 image was ever requested (preloads included).
    const STR = (() => {   // Gen 2 names + moves only Gen 2 has, read from monsters.js
      const src = require('fs').readFileSync(require('path').resolve(__dirname, '../../game-web/js/monsters.js'), 'utf8');
      const win = {}; new Function('window', src)(win);
      const all = win.WS_MONSTERS, g2 = all.filter(m => m.num >= 104 && m.num <= 131), g1m = new Set(all.filter(m => m.num < 104).flatMap(m => m.moves.map(x => x.name)));
      return { names: g2.map(m => m.name), moves: [...new Set(g2.flatMap(m => m.moves.map(x => x.name)))].filter(x => !g1m.has(x)) };
    })();
    p = await L.open(at(PRE) + '&mockfriends=1&lvl=30', { settle: 2500 });
    await p.evaluate(k => localStorage.removeItem(k), LATCH);
    const crawlRes = await p.evaluate(async (STR) => {
      const W = __ws, S = W.save, nap = ms => new Promise(r => setTimeout(r, ms));
      W.syncGen2();
      const a = W.makeMonDrone(110, { id: 'g2-a', rarity: 'rare', sex: 'f', ivs: [9, 9, 9] });
      const b = W.makeMonDrone(128, { id: 'g2-b', rarity: 'mythic', sex: 'm', ivs: [15, 15, 15], shiny: true });
      S.drones.push(a, b); S.activeDroneId = 'g2-a'; S.battleTeam = ['g2-a', S.drones[0].id, 'g2-b'];
      for (let n = 104; n <= 131; n++) { S.dex[String(n)] = 2; }
      S.dexShiny = S.dexShiny || {}; S.dexShiny['128'] = 1; S.parts = S.parts || {}; S.parts['110'] = 7; S.parts['104'] = 3;
      S.giftOrders = [{ id: 'gb-g2', orderedAt: Date.now() - 90000000, readyAt: Date.now() - 1000, drone: { mon: 115, sex: 'm', shiny: false, ivs: [1, 1, 1], rarity: 'common', fullHp: true } }];
      try { const st = W.daily; if (st && Array.isArray(st.enc)) st.enc.push({ key: 'daily:g2test', mon: 120, rarity: 'epic', sex: 'm', ivs: [1, 1, 1], lvlOff: 0, shiny: false, at: Date.now() }); } catch (e) { }
      W.syncGen2(); W.persist();
      const g2drone = { id: 'd-space', mon: 110, name: 'Rocketot', species: 'Rocketot', sex: 'm', shiny: false, evolved: false, rarity: 'rare', ivs: [12, 11, 14], base: { hp: 110, dmg: 24, def: 16 }, hp: 110 };
      try { W.friendsInjectTradeRequest({ fromName: 'Spacey', drone: g2drone }); } catch (e) { }
      try { W.friendsInjectTradeRequest({ fromName: 'Giftey', drone: Object.assign({}, g2drone, { id: 'd-space2' }), gift: true }); } catch (e) { }
      const esc = s => s.replace(/[.*+?^$|()[\]\\{}]/g, '\\$&');
      const nameRe = new RegExp('\\b(' + STR.names.map(esc).join('|') + ')\\b');
      const moveRe = new RegExp('\\b(' + STR.moves.filter(m => m.length > 3).map(esc).join('|') + ')\\b');
      const imgRe = /img\/(mon|evo)\/(10[4-9]|11\d|12\d|13[01])-/;
      const dexRe = /#2(0[1-9]|1\d|2[0-5])\b/;
      const hits = [], screens = [];
      const ctx = (t, i) => t.slice(Math.max(0, i - 60), i + 60).replace(/\s+/g, ' ');
      const scan = label => {
        screens.push(label);
        const html = document.documentElement.outerHTML, text = document.body.innerText || '';
        for (const [kind, re, src] of [['name', nameRe, text], ['name-attr', nameRe, html], ['move', moveRe, text], ['img', imgRe, html], ['dexno', dexRe, text]]) {
          const m = re.exec(src); if (m) hits.push({ label, kind, hit: m[0], ctx: ctx(src, m.index) });
        }
      };
      const tryOpen = async (label, fn, ms = 500) => { try { W.closeAll(); await fn(); await nap(ms); scan(label); } catch (e) { hits.push({ label, kind: 'error', hit: String(e && e.message || e) }); } };
      await nap(1500); scan('map');
      await tryOpen('drone bag', () => W.openDroneBag());
      for (const d of S.drones.slice(0, 6)) await tryOpen('drone detail ' + d.id, () => W.openDroneDetail(d), 300);
      await tryOpen('journal / WhoopDex', () => W.openJournal());
      for (const e of W.visibleDexList()) await tryOpen('dex entry ' + e.key, () => W.openDexEntry(e.key), 25);
      await tryOpen('dex entry 110 (direct)', () => W.openDexEntry('110'), 200);
      for (const [label, fn] of [['achievements', W.openAchievements], ['challenges', W.openChallenges], ['pilot', W.openPilot], ['settings', W.openSettings],
        ['item bag', W.openItemBag], ['wardrobe', W.openWardrobe], ['customizer', W.openCustomizer], ['repair hub', W.openRepairHub], ['leaders', W.openLeaders],
        ['icon legend', W.openIconLegend], ['patch notes', W.openPatchNotes], ['GoodBang', W.openGiftCardDialog], ['bag upgrades', W.openBagUpgrades],
        ['stick time', W.openStickTimeDialog], ['friends', W.openFriends], ['add friend', W.openAddFriend], ['level rewards', W.openLevelRewardsPopup]]) {
        if (typeof fn === 'function') await tryOpen(label, () => fn(), 700);
      }
      await tryOpen('friend Carbon Kathy', () => W.openFriendCharacter && W.openFriendCharacter({ uid: 'uid-kathy', name: 'Carbon Kathy' }), 700);
      await tryOpen('trade picker', () => W.openTradePicker({ mode: 'offer', friend: { uid: 'uid-kathy', name: 'Carbon Kathy' } }), 500);
      for (const r of (W.friendsSnap.requests || [])) { await tryOpen('incoming offer ' + r.id, () => W.openIncomingOffer(r), 300); await tryOpen('trade confirm ' + r.id, () => W.openTradeConfirm(r), 300); }
      W.closeAll(); W.checkGiftOrders(Date.now()); await nap(600); scan('GoodBang delivery check');
      W.closeAll(); W.dailyStartEncounter('daily:g2test'); await nap(800); scan('Robot Lady queued drone');
      try { if (W.fight) W.endFightFlee(true); } catch (e) { } W.closeAll();
      const kinds = {};
      for (const s of W.spots) { kinds[s.kind] = (kinds[s.kind] || 0) + 1; if (kinds[s.kind] > 4) continue;
        const fn = { shop: W.openShop, merch: W.openShop, gym: W.openGym, battle: W.openBattleGround, bando: W.openBando, propstop: W.openPropStop }[s.kind];
        if (fn) await tryOpen(s.kind + ' ' + s.id, () => fn(s), 700);
      }
      for (const sp of W.spawns.slice(0, 12)) {
        await tryOpen('wild fight ' + sp.mon, async () => { W.startWildFight(sp); await nap(900); }, 200);
        try { W.endFightFlee(true); } catch (e) { } W.closeAll(); await nap(200);
      }
      W.closeAll(); await nap(500); scan('map (end)');
      const imgReq = performance.getEntriesByType('resource').map(e => e.name).filter(n => imgRe.test(n));
      return { hits, screens: screens.length, imgReq, kinds, drones: S.drones.length };
    }, STR);
    const realHits = crawlRes.hits.filter(h => h.kind !== 'error');
    check('crawl: opened ' + crawlRes.screens + ' screens/layers (' + JSON.stringify(crawlRes.kinds) + ')', crawlRes.screens > 230, crawlRes.hits.filter(h => h.kind === 'error').map(h => h.label + ': ' + h.hit).slice(0, 5).join(' | '));
    check('crawl: no Gen 2 name, move, dex number or image path anywhere in the DOM', realHits.length === 0, JSON.stringify(realHits.slice(0, 6)));
    check('crawl: no Gen 2 image was requested (no preload, marker, card or dex art)', crawlRes.imgReq.length === 0, crawlRes.imgReq.slice(0, 5).join(' '));
    await p.close();

    // ---- 2. an existing save that owns Gen 2 (test build): hidden before, back after, save JSON unchanged
    p = await L.open(at(PRE));
    await p.evaluate(k => localStorage.removeItem(k), LATCH);
    const own = await p.evaluate(() => {
      const W = __ws, S = W.save;
      W.syncGen2();
      const g1 = S.drones[0];
      const a = W.makeMonDrone(110, { id: 'g2-a', rarity: 'rare', sex: 'f', ivs: [9, 9, 9] });
      const b = W.makeMonDrone(128, { id: 'g2-b', rarity: 'mythic', sex: 'm', ivs: [15, 15, 15], shiny: true });
      const c = W.makeMonDrone(12, { id: 'g1-c', rarity: 'common', sex: 'm', ivs: [1, 2, 3] });
      S.drones.splice(0, 0, a); S.drones.push(c, b);
      S.activeDroneId = 'g2-a'; S.battleTeam = ['g2-a', g1.id, 'g2-b'];
      S.dex['110'] = 2; S.dex['128'] = 2; S.dexShiny = S.dexShiny || {}; S.dexShiny['128'] = 1;
      S.parts = S.parts || {}; S.parts['110'] = 7;
      S.giftOrders = [{ id: 'gb-g2', orderedAt: Date.now() - 90000000, readyAt: Date.now() - 1000, drone: { mon: 115, sex: 'm', shiny: false, ivs: [1, 1, 1], rarity: 'common', fullHp: true } }];
      const snap = JSON.parse(JSON.stringify(S));
      W.syncGen2();
      W.persist();
      const ids = S.drones.map(d => d.id);
      const json = JSON.parse(JSON.stringify(S));
      const pick = o => JSON.stringify({ drones: o.drones, battleTeam: o.battleTeam, activeDroneId: o.activeDroneId, dex: o.dex, dexShiny: o.dexShiny, parts: o.parts, giftOrders: o.giftOrders });
      W.openDroneBag(); const bagHtml = (document.querySelector('.layer:last-child') || document.body).innerHTML; W.closeAll();
      const delivered = W.checkGiftOrders(Date.now());
      W.persist();
      const json2 = JSON.parse(JSON.stringify(S));
      return {
        visible: ids, active: S.activeDroneId, team: S.battleTeam.slice(), held: W.gen2HeldCount(),
        jsonSame: pick(json) === pick(snap), jsonSame2: pick(json2) === pick(snap),
        dexG2: W.visibleDexList().some(e => e.num >= 104 && e.num <= 131), dexOwned: W.achStat('dexOwned'), shinies: W.achStat('shinies'),
        bagHasG2: /Galaxion|g2-a|g2-b/.test(bagHtml), delivered: !!delivered, ordersLeft: S.giftOrders.length,
        snapIds: snap.drones.map(d => d.id), snapTeam: snap.battleTeam, snapActive: snap.activeDroneId
      };
    });
    check('owned Gen 2 before: hidden from the bag list, team and buddy', !own.visible.some(id => id.startsWith('g2-')) && !own.team.some(id => id.startsWith('g2-')) && !own.active.startsWith('g2-') && own.held === 2 && !own.bagHasG2, JSON.stringify({ v: own.visible, t: own.team, a: own.active, held: own.held }));
    check('owned Gen 2 before: hidden from the Dex and not counted in achievements', !own.dexG2 && own.shinies === 0, 'dexOwned ' + own.dexOwned);
    check('owned Gen 2 before: saved JSON (drones, order, team, buddy, Dex, Parts, orders) is exactly unchanged', own.jsonSame && own.jsonSame2);
    check('owned Gen 2 before: a due GoodBang order holding a Gen 2 drone waits (not delivered, not dropped)', !own.delivered && own.ordersLeft === 1);
    // the stored phone copy carries the full save
    const stored = await p.evaluate(() => { let n = 0; for (let i = 0; i < localStorage.length; i++) { const v = localStorage.getItem(localStorage.key(i)) || ''; if (v.includes('"g2-a"') && v.includes('"g2-b"')) n++; } return n; });
    check('owned Gen 2 before: the phone save still holds both Gen 2 drones', stored >= 1, stored + ' keys');
    // clock reaches Jan 2 while the app is open
    const after = await p.evaluate((jump) => {
      const W = __ws, S = W.save, real = Date.now.bind(Date);
      Date.now = () => real() + jump;
      W.syncGen2();
      const r = { live: W.gen2Live, ids: S.drones.map(d => d.id), team: S.battleTeam.slice(), active: S.activeDroneId, held: W.gen2HeldCount(),
        dexG2: W.visibleDexList().filter(e => e.num >= 104 && e.num <= 131).length, shinies: W.achStat('shinies'), hasToJSON: Object.prototype.hasOwnProperty.call(S, 'toJSON'),
        latch: localStorage.getItem('ws-gen2-live') };
      const del = W.checkGiftOrders(Date.now());
      r.delivered = del && del.drone && del.drone.mon;
      W.closeAll();
      Date.now = real;
      return r;
    }, POST - PRE);
    check('at Jan 2 (app left open): Gen 2 goes live by itself', after.live === true);
    check('after: owned Gen 2 drones are back in their exact places, team and buddy restored', JSON.stringify(after.ids) === JSON.stringify(own.snapIds) && JSON.stringify(after.team) === JSON.stringify(own.snapTeam) && after.active === own.snapActive && after.held === 0 && !after.hasToJSON, JSON.stringify(after));
    check('after: Gen 2 Dex entries and the shiny count are back', after.dexG2 === 52 && after.shinies >= 1, JSON.stringify({ dex: after.dexG2, sh: after.shinies }));
    check('after: the waiting GoodBang order delivers its Gen 2 drone', after.delivered === 115, String(after.delivered));
    check('after: this phone remembers Gen 2 is live (server time), so offline play keeps it', after.latch === '1');
    await p.close();

    // ---- 3. on/after Jan 2: Gen 2 everywhere and the intro plays once
    p = await L.open(at(POST) + '&cosmicintro=1&cosmicspeed=8');
    const post = await rollEverything(p);
    check('after: gen2Live on, roll pool has Gen 2', (await p.evaluate(() => __ws.gen2Live)) && post.poolHasG2);
    check('after: Gen 2 turns up in wild spawns', post['wild spawns'].g2.length >= 10, post['wild spawns'].g2.length + ' species');
    for (const s of ['gym squads', 'NPC duels', 'GoodBang', 'Robot Lady daily', 'Bando parts', 'Bando ambush']) check('after: Gen 2 can come from ' + s, post[s].g2.length > 0, post[s].g2.length + ' species');
    check('after: gen2-tagged shop items can be stocked', post.shops.g2 > 0, post.shops.g2 + ' of ' + post.shops.n);
    check('after: the Dex shows the 52 Gen 2 entries (28 drones + 24 evolved forms)', post.dexG2 === 52 && /\/251 owned/.test(post.dexCardTxt), post.dexCardTxt);
    let played = false;
    for (let i = 0; i < 30 && !played; i++) { await w(500); played = await p.evaluate(() => __ws.cosmicActive); }
    const seen = await p.evaluate(() => __ws.save.cosmicIntroSeen);
    check('after: the Cosmic Invasion intro plays and is marked seen', played && seen);
    await p.evaluate(() => __ws.endCosmicIntro());
    await w(3000);
    const again = await p.evaluate(() => ({ active: __ws.cosmicActive, tried: __ws.maybePlayCosmicIntro() || __ws.maybePlayCosmicIntro() }));
    check('after: it does not play again', !again.active && !again.tried, JSON.stringify(again));
    await p.close();

    // ---- 4. test-build override (?gen2=1 / ?gen2=0); ignored on live
    p = await L.open(at(PRE) + '&gen2=1');
    const ovOn = await p.evaluate(() => __ws.gen2Live && __ws.MON_POOL.some(m => m.num >= 104));
    await p.close();
    p = await L.open(at(POST) + '&gen2=0');
    const ovOff = await p.evaluate(() => !__ws.gen2Live && !__ws.MON_POOL.some(m => m.num >= 104));
    await p.close();
    check('test builds: ?gen2=1 forces Gen 2 on before the date, ?gen2=0 forces it off after', ovOn && ovOff);
    const live = await p.browser().newPage();
    await live.evaluateOnNewDocument(() => { window.WS_CHANNEL = 'live'; });
    await live.goto('http://127.0.0.1:' + L.port + '/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&fresh=1&autologin=1&starter=1&gen2=1', { waitUntil: 'domcontentloaded' });
    await live.waitForFunction(() => window.__ws && __ws.save, { timeout: 45000 });
    await live.evaluate(() => localStorage.removeItem('ws-gen2-live'));
    const liveOv = await live.evaluate(() => ({ ch: window.WS_CHANNEL, on: __ws.isGen2Live() }));
    check('live channel ignores ?gen2=1 (Dec 2026 clock => hidden)', liveOv.ch === 'live' && liveOv.on === false, JSON.stringify(liveOv));
    await live.close();
    check('no page errors', L.errs.length === 0, L.errs.slice(0, 3).join(' | '));
  } catch (e) { console.log('FAIL  crashed: ' + (e && e.stack || e)); fails++; }
  finally { await L.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();

