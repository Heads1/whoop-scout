// Smoke (achievements2): the 31 new achievements (Dex, Shinies, Evolutions, Bosses, Bandos and walking, Casino, Weather and time,
// Region, FPV jokes). Covers: data + rewards + no hidden boss names, the Achievements screen (progress, dynamic goals), live backfill from
// existing save data (veterans get credit at once, paid once, grouped banner), old-save loading (missing / bad counters -> 0), and every
// trigger through the real game paths (casino pulls, wild catches in each weather + the 3 AM hour, region drones, teardowns in one day,
// repairs, flee, full-HP loss, ring misses in a row, duo boss win, Bando Ambush win, walking Parts).
// Run: NODE_PATH=/workspace/bag50/node_modules node tools/shotkit/smoke_achievements2.js   (SHOTS=dir for screenshots; default /workspace/achievements2)
const { launch, w, check, at } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const SHOTS = process.env.SHOTS || '/workspace/achievements2';
fs.mkdirSync(SHOTS, { recursive: true });
const shot = (p, n) => p.screenshot({ path: path.join(SHOTS, n + '.png') });
const SP = (key, mon = 11) => ({ key, lat: 40.7812, lon: -73.9665, mon, species: 'Spark', rarity: 'common', sex: 'm', ivs: [10, 10, 10], lvlOff: 0, evolved: false, shiny: false, seed: 1 });
let fk = 0;
const NEW = ['dex30', 'dex65', 'dex100', 'dexall', 'shiny5', 'shiny25', 'shinyf', 'evolve10', 'evotypes', 'evoshiny', 'allbosses', 'gym50', 'duodown', 'bando100', 'ambush25', 'walk500', 'walkparts100', 'cherry', 'jackpot', 'house100', 'storm', 'fog', 'nightowl', 'snowday', 'patriot', 'hoser', 'turtle50', 'yardsale', 'zip500', 'blackbox', 'propstrike'];
const OLD = ['walk1', 'walk5', 'walk25', 'walk100', 'walk250', 'hemmingson', 'blinker', 'evolve', 'catch1', 'dex15', 'gym1', 'gym10', 'spin25', 'bando10', 'karen', 'merch', 'field10', 'wins50', 'streak10', 'shiny', 'lvl25', 'majoraward', 'multiprops', 'skittles', 'sciencewaller', 'bigspender'];
const TOTAL = OLD.length + NEW.length;
const clean = p => p.evaluate(() => { document.querySelectorAll('.toast, #toasts > *').forEach(x => x.remove()); document.querySelectorAll('#ach-banners .ach-banner').forEach(x => x.remove()); });
const jr = (p, k) => p.evaluate(k => __ws.save.journal[k], k);
const intro = p => p.evaluate(() => document.querySelectorAll('#encounter-intro, #shiny-intro').forEach(e => e.remove()));
async function startFight(p, mon) {
  await p.evaluate((sp) => { __ws.closeAll(); __ws.spawns.push(sp); __ws.startWildFight(sp); }, SP('a2-' + (++fk), mon));
  await p.waitForFunction(() => !!(window.__ws && __ws.fight), { timeout: 45000 });
  await w(400); await intro(p); await w(300);
}
// win a wild fight and buy the drone from the win screen (the real "catch" path)
async function catchWild(p, mon) {
  await p.evaluate(() => { const S = __ws.save; S.bux = Math.max(S.bux, 500000); S.droneBag.cap = 999; });
  await startFight(p, mon);
  await p.evaluate(() => { __ws.fight.enemy.hp = 0; __ws.winFight(); });
  await p.waitForSelector('#buy-btn', { timeout: 30000 });
  await p.evaluate(() => document.getElementById('buy-btn').click());
  await w(500);
  await p.evaluate(() => __ws.closeAll());
  await w(200);
}
const has = (list, ids) => ids.every(i => list.includes(i));
const none = (list, ids) => ids.every(i => !list.includes(i));
(async () => {
  const L = await launch();
  try {
    // a fresh page for each section (the old one is closed); a slow machine gets a few retries
    let cur = null;
    const openP = async (q) => {
      if (cur) { await cur.close().catch(() => {}); cur = null; }
      for (let i = 0; i < 4; i++) { try { cur = await L.open(q); return cur; } catch (e) { console.log('  (open retry ' + (i + 1) + ': ' + String(e && e.message).slice(0, 60) + ')'); await w(4000); } }
      throw new Error('could not open the game');
    };
    // ============================================================ 1. data
    let p = await openP('&ach=1');
    const d = await p.evaluate(() => {
      const A = WS_DATA.ACHIEVEMENTS, ids = A.map(a => a.id), items = WS_DATA.ITEMS;
      const badItem = []; A.forEach(a => Object.keys(a.reward.items || {}).forEach(k => { if (!items[k]) badItem.push(a.id + ':' + k); }));
      const hidden = WS_DATA.LEADERS.filter(l => l.silhouette || l.xmasOnly || l.pendingArt).map(l => l.name.toLowerCase());
      const newTxt = A.slice(26).map(a => (a.name + ' ' + a.text).toLowerCase());
      const leak = hidden.filter(n => newTxt.some(t => t.includes(n)));
      const R = id => { const a = A.find(x => x.id === id); return a && { stat: a.stat, goal: a.goal, xp: a.reward.xp, items: a.reward.items }; };
      return { n: A.length, ids, uniq: new Set(ids).size, badItem, leak, names: A.slice(26).map(a => a.name), gotta: R('dexall'), dex: [R('dex30').goal, R('dex65').goal, R('dex100').goal], shinyG: [R('shiny5').goal, R('shiny25').goal],
        misc: { evolve10: R('evolve10').goal, gym50: R('gym50').goal, bando100: R('bando100').goal, ambush25: R('ambush25').goal, walk500: R('walk500').goal, walkparts100: R('walkparts100').goal, house100: R('house100').goal, turtle50: R('turtle50').goal, yardsale: R('yardsale').goal, zip500: R('zip500').goal, propstrike: R('propstrike').goal },
        iceId: { sciencewall: items.sciencewall && items.sciencewall.name, stick: items.stick && items.stick.name, karen: items.karen && items.karen.name } };
    });
    check('1a. ' + OLD.length + ' existing achievements untouched + ' + NEW.length + ' new ones, ids unique', d.n === TOTAL && d.uniq === d.n && JSON.stringify(d.ids.slice(0, 26)) === JSON.stringify(OLD) && JSON.stringify(d.ids.slice(26)) === JSON.stringify(NEW), JSON.stringify({ n: d.n, tail: d.ids.slice(26) }));
    check('1b. names are exactly the requested ones', JSON.stringify(d.names) === JSON.stringify(['Pocket Full of Props', 'Halfway to Whoopville', 'Dexterity', "Gotta Fly 'Em All", 'Glint in the Eye', 'Chrome Dome', 'Shiny Female Bingo', 'Glow Up', 'Full Send Family', 'Evolved Shiny', 'Badge Collector', 'Gym Membership', 'Duo Down', 'Urban Explorer', 'Ambush Survivor', 'Battery Sag', 'Buddy Walker', 'Cherry Picker', 'Jackpot Jockey', 'House Always Wins', 'Storm Chaser', 'Fog of War', 'Night Owl', 'Snow Day', 'Patriot', 'Hoser', 'Turtle Mode', 'Yard Sale', 'Zip-Tie Engineer', 'Blackbox Says Otherwise', 'Prop Strike']), JSON.stringify(d.names));
    check('1c. goals match the request (30/65/100, 5/25, 10, 50, 100, 25, 500 km, 100 Parts, 100 pulls, 50 flees, 100 teardowns/day, 500 repairs, 3 misses)',
      JSON.stringify(d.dex) === '[30,65,100]' && JSON.stringify(d.shinyG) === '[5,25]' && d.misc.evolve10 === 10 && d.misc.gym50 === 50 && d.misc.bando100 === 100 && d.misc.ambush25 === 25 && d.misc.walk500 === 500 && d.misc.walkparts100 === 100 && d.misc.house100 === 100 && d.misc.turtle50 === 50 && d.misc.yardsale === 100 && d.misc.zip500 === 500 && d.misc.propstrike === 3, JSON.stringify(d.misc));
    check("1d. Gotta Fly 'Em All pays a Science Wall + Stick Time + Karen (real item ids)", d.gotta && d.gotta.items.sciencewall === 1 && d.gotta.items.stick === 1 && d.gotta.items.karen === 1 && d.iceId.sciencewall === 'Science Wall' && d.iceId.stick === 'Stick Time' && d.iceId.karen === 'Karen', JSON.stringify([d.gotta, d.iceId]));
    check('1e. every reward item exists; new texts never name a silhouette / seasonal / pending boss', d.badItem.length === 0 && d.leak.length === 0, JSON.stringify({ bad: d.badItem, leak: d.leak }));

    // ============================================================ 2. fresh save + screen
    const f0 = await p.evaluate((NEWIDS) => { __ws.openAchievements(); return new Promise(r => setTimeout(() => {
      const rows = [...document.querySelectorAll('.ach-row')]; const goalOf = id => { const x = document.querySelector('.ach-row[data-ach="' + id + '"] .ach-bar span'); return x ? x.textContent : null; };
      const dexAll = __ws.DEX_LIST.filter(e => !e.evo && !__ws.gen2Hidden(e.num) && e.num !== 101).length, boss = WS_DATA.LEADERS.filter(l => !l.pendingArt && !l.xmasOnly).length;
      r({ rows: rows.length, newLocked: NEWIDS.every(i => document.querySelector('.ach-row.locked[data-ach="' + i + '"]')), dexall: goalOf('dexall'), allbosses: goalOf('allbosses'), evotypes: goalOf('evotypes'), dexAll, boss, walk500: goalOf('walk500'), dex30: goalOf('dex30') }); }, 500)); }, NEW);
    check('2a. Achievements screen lists all ' + TOTAL + ' (fresh save: new ones locked with progress bars)', f0.rows === TOTAL && f0.newLocked, JSON.stringify(f0));
    check('2b. dynamic goals follow the game: every species / every boss / every evolving type', f0.dexall && f0.dexall.endsWith('/ ' + f0.dexAll) && f0.allbosses && f0.allbosses.endsWith('/ ' + f0.boss) && /\/ \d+$/.test(f0.evotypes), JSON.stringify(f0));
    check('2c. walk goal shows in the unit setting (500 km = 311 mi)', /311|500/.test(f0.walk500 || ''), f0.walk500);
    await p.evaluate(() => __ws.closeAll());

    // ============================================================ 3. veteran backfill from existing save data
    const vet = await p.evaluate(async () => {
      const S = __ws.save, A = S.achievements;
      __ws.closeAll(); S.level = WS_DATA.MAX_LEVEL || 90; S.xp = 0;   // max level: no level-up item rewards mixed into the item check
      WS_DATA.ACHIEVEMENTS.slice(0, 26).forEach(a => { A.unlocked[a.id] = Date.now(); });   // older achievements already paid
      const base = __ws.DEX_LIST.filter(e => !e.evo && !__ws.gen2Hidden(e.num));
      base.forEach(e => { S.dex[e.num] = 2; });
      base.slice(0, 26).forEach(e => { S.dexShiny[e.num] = 1; });
      __ws.DEX_LIST.filter(e => e.evo && !__ws.gen2Hidden(e.num)).forEach(e => { S.dexEvo[e.num] = 2; });
      const evoE = __ws.DEX_LIST.find(e => e.evo && !__ws.gen2Hidden(e.num)); S.dexEvoShiny[evoE.num] = 1;
      S.drones[0].shiny = true; S.drones[0].sex = 'f';
      S.journal.evolves = 12; S.journal.bossWins = 50; S.journal.km = 520; S.journal.bandoSearches = 100; S.journal.flees = 50;
      WS_DATA.LEADERS.filter(l => !l.pendingArt && !l.xmasOnly).forEach(l => { S.badges[l.id] = Date.now(); });
      const items0 = Object.assign({}, S.items);
      const ids = __ws.achCheck();
      const items1 = Object.assign({}, S.items);
      await new Promise(r => setTimeout(r, 400));
      const again = __ws.achCheck();
      const want = {}; ids.forEach(id => { const a = WS_DATA.ACHIEVEMENTS.find(x => x.id === id); Object.entries(a.reward.items).forEach(([k, q]) => { want[k] = (want[k] || 0) + q; }); });
      const got = {}; Object.keys(items1).forEach(k => { const dlt = (items1[k] || 0) - (items0[k] || 0); if (dlt) got[k] = dlt; });
      return { ids, again, want, got, log: __ws.achBanners.log.map(x => x.name).concat(__ws.achBanners.queue) };
    });
    const EXPECT_VET = ['dex30', 'dex65', 'dex100', 'dexall', 'shiny5', 'shiny25', 'shinyf', 'evolve10', 'evotypes', 'evoshiny', 'allbosses', 'gym50', 'duodown', 'bando100', 'walk500', 'patriot', 'hoser', 'turtle50'];
    const COUNTER_ONLY = ['ambush25', 'walkparts100', 'cherry', 'jackpot', 'house100', 'storm', 'fog', 'nightowl', 'snowday', 'yardsale', 'zip500', 'blackbox', 'propstrike'];
    check('3a. veteran save: everything already in the save (dex, shinies, evolutions, boss wins, km, Bando searches, flees, badges) unlocks at once', has(vet.ids, EXPECT_VET), JSON.stringify(vet.ids));
    check('3b. counter-only achievements do NOT unlock from nothing (ambush, walk Parts, casino, weather, teardown day, repairs, full-HP loss, ring misses)', none(vet.ids, COUNTER_ONLY) && vet.ids.length === EXPECT_VET.length, JSON.stringify(vet.ids));
    check('3c. paid once: items match the rewards and a second check unlocks nothing', JSON.stringify(Object.keys(vet.want).sort().map(k => [k, vet.got[k] || 0])) === JSON.stringify(Object.keys(vet.want).sort().map(k => [k, vet.want[k]])) && vet.again.length === 0, JSON.stringify({ got: vet.got, want: vet.want, again: vet.again }));
    check('3d. a big unlock shows two names + a "+N more" banner (no 18-banner pile-up)', vet.log.length === 3 && /^\+16 more achievements$/.test(vet.log[2]), JSON.stringify(vet.log));
    await clean(p);

    // ============================================================ 4. old saves load, missing / bad counters = 0
    const old = await p.evaluate(() => {
      const raw = JSON.parse(JSON.stringify(__ws.save));
      const KEYS = ['ambushWins', 'walkParts', 'casinoCherries', 'casinoJackpots', 'casinoNoDrone', 'stormCatches', 'fogCatches', 'nightCatches', 'snowCatches', 'repairs', 'duoWins', 'fullHpLosses', 'ringMissRun', 'bestRingMiss', 'teardownDayN', 'bestTeardownDay', 'shinyFemale'];
      KEYS.forEach(k => delete raw.journal[k]); delete raw.journal.teardownDayKey;
      const a = __ws.normalizeSave(JSON.parse(JSON.stringify(raw)));
      const bad = JSON.parse(JSON.stringify(raw)); bad.journal.repairs = 'abc'; bad.journal.casinoNoDrone = -5; bad.journal.walkParts = null; bad.journal.bestRingMiss = NaN; bad.journal.teardownDayKey = 5; bad.journal.ambushWins = 3.9;
      const b = __ws.normalizeSave(bad);
      const legacy = { level: 5, xp: 10, bux: 100, journal: { fights: 3, wins: 2 } };
      const c = __ws.normalizeSave(legacy);
      return { a: KEYS.map(k => a.journal[k]), dayKey: a.journal.teardownDayKey, b: KEYS.map(k => b.journal[k]), bDay: b.journal.teardownDayKey, c: KEYS.map(k => c.journal[k]), cOk: c.journal.fights === 3 && c.journal.wins === 2 };
    });
    check('4a. an old save without the new counters loads with every one at 0', old.a.every(v => v === 0) && old.dayKey === '', JSON.stringify(old));
    check('4b. bad values (text, negative, null, NaN, decimals) load as 0 / whole numbers', old.b.filter((v, i) => i !== 0).every(v => v === 0) && old.b[0] === 3 && old.bDay === '', JSON.stringify(old.b));
    check('4c. a very old save (no achievements, tiny journal) still loads and keeps its own journal', old.c.every(v => v === 0) && old.cOk, JSON.stringify(old.c));

    // ============================================================ 5. casino triggers
    p = await openP('&ach=1&bux=900000&lvl=30');
    const cas = await p.evaluate(() => {
      const S = __ws.save; S.droneBag.cap = 99999;
      const B = 1 / 8 + 1 / 60, R = Math.random;
      const spin = v => { S.bux = 900000; S.casino.sinceEpic = 0; Math.random = () => v; let r; try { r = __ws.casinoSpin(); } finally { Math.random = R; } __ws.casinoReveal(r, true); return r.kind; };
      const j = () => ({ c: S.journal.casinoCherries || 0, k: S.journal.casinoJackpots || 0, n: S.journal.casinoNoDrone || 0 });
      const out = {};
      out.drone = [spin(0.01), j()];
      out.card = [spin(1 / 8 + 0.001), j()];
      out.small = [spin(0.99), j()];
      out.xp3 = [spin(B + 0.003), j()];
      out.stack = [spin(B + 1 / 100 + 0.008), j()];
      out.coin = [spin(B + 1 / 100 + 1 / 40 + 0.002), j()];
      out.cherry = [spin(B + 1 / 100 + 1 / 40 + 1 / 100 + 0.005), j()];
      out.ids1 = __ws.achCheck();
      S.journal.casinoNoDrone = 99; S.bux = 900000; S.casino.sinceEpic = 0; Math.random = () => 0.99; try { __ws.casinoSpin(); } finally { Math.random = R; }
      out.ids2 = __ws.achCheck(); out.nd = S.journal.casinoNoDrone;
      return out;
    });
    check('5a. a drone pull is not a "no drone" pull; card / small payout / XP / coin stack / coins / cherries each are', cas.drone[0] === 'drone' && cas.drone[1].n === 0 && cas.card[0] === 'card' && cas.card[1].n === 1 && cas.small[0] === 'h' && cas.small[1].n === 2 && cas.xp3[0] === 'xp3' && cas.stack[0] === 'stack3' && cas.stack[1].n === 4, JSON.stringify(cas));
    check('5b. 3 large coins = Jackpot Jockey, 3 cherries = Cherry Picker (counted once each)', cas.coin[0] === 'coin3' && cas.coin[1].k === 1 && cas.cherry[0] === 'cherry3' && cas.cherry[1].c === 1 && has(cas.ids1, ['cherry', 'jackpot']) && none(cas.ids1, ['house100']), JSON.stringify(cas.ids1));
    check('5c. House Always Wins unlocks on the 100th pull without a drone', cas.nd === 100 && cas.ids2.includes('house100'), JSON.stringify({ nd: cas.nd, ids2: cas.ids2 }));

    // ============================================================ 6. wild catches: weather, 3 AM hour, region drones
    p = await openP('&ach=1&bux=900000&lvl=30');
    const weatherCatch = async (wx) => { await p.evaluate(wx => { __ws.setDemoEnv(null, wx); }, wx); await w(300); await catchWild(p, 11); return p.evaluate(() => ({ s: __ws.save.journal.stormCatches || 0, f: __ws.save.journal.fogCatches || 0, n: __ws.save.journal.snowCatches || 0, h: __ws.save.journal.nightCatches || 0 })); };
    const W = {};
    W.clear = await weatherCatch('clear');
    W.cloudy = await weatherCatch('cloudy');
    W.rain = await weatherCatch('rain');
    W.storm = await weatherCatch('thunderstorm');
    W.fog = await weatherCatch('fog');
    W.snow = await weatherCatch('snow');
    const wids = await p.evaluate(() => (__ws.achCheck(), Object.keys(__ws.save.achievements.unlocked)));
    check('6a. clear / cloudy catches count for no weather achievement', W.clear.s === 0 && W.clear.f === 0 && W.clear.n === 0 && W.cloudy.s === 0 && W.cloudy.f === 0 && W.cloudy.n === 0, JSON.stringify([W.clear, W.cloudy]));
    check('6b. rain and thunderstorm count as Storm Chaser (2), fog as Fog of War, snow as Snow Day', W.rain.s === 1 && W.storm.s === 2 && W.fog.f === 1 && W.fog.s === 2 && W.snow.n === 1 && has(wids, ['storm', 'fog', 'snowday']), JSON.stringify({ W, wids }));
    const nowH = new Date().getHours();
    check('6c. catches at ' + nowH + ':xx local (not 3 AM) do not count as Night Owl', nowH === 3 || (W.snow.h === 0 && !wids.includes('nightowl')), JSON.stringify(W.snow));
    const day = new Date(); day.setHours(3, 30, 0, 0);
    p = await openP('&ach=1&bux=900000&lvl=30' + at(day.getTime()));
    await catchWild(p, 11);
    const n3 = await p.evaluate(() => ({ h: __ws.save.journal.nightCatches || 0, ids: (__ws.achCheck(), Object.keys(__ws.save.achievements.unlocked)) }));
    check('6d. a catch at 3:30 AM unlocks Night Owl', n3.h === 1 && n3.ids.includes('nightowl'), JSON.stringify(n3));
    const day2 = new Date(); day2.setHours(4, 0, 0, 0);
    p = await openP('&ach=1&bux=900000&lvl=30' + at(day2.getTime()));
    await catchWild(p, 11);
    const n4 = await p.evaluate(() => ({ h: __ws.save.journal.nightCatches || 0, ids: (__ws.achCheck(), Object.keys(__ws.save.achievements.unlocked)) }));
    check('6e. a catch at 4:00 AM does not', n4.h === 0 && !n4.ids.includes('nightowl'), JSON.stringify(n4));
    p = await openP('&ach=1&bux=900000&lvl=30');
    await catchWild(p, 102);
    const r1 = await p.evaluate(() => (__ws.achCheck(), Object.keys(__ws.save.achievements.unlocked)));
    check('6f. catching Screagle unlocks Patriot (and not Hoser)', r1.includes('patriot') && !r1.includes('hoser'), JSON.stringify(r1));
    await catchWild(p, 103);
    const r2 = await p.evaluate(() => (__ws.achCheck(), Object.keys(__ws.save.achievements.unlocked)));
    check('6g. catching Flannelbeaver unlocks Hoser', r2.includes('hoser'), JSON.stringify(r2));

    // ============================================================ 7. FPV jokes
    p = await openP('&ach=1&lvl=30');
    const yard = await p.evaluate(async () => {
      const S = __ws.save, mk = n => { const o = JSON.parse(JSON.stringify(S.drones[0])); o.id = 'yd-' + n + '-' + Math.random().toString(36).slice(2); o.starter = false; o.origin = 'Wild'; o.name = 'Spare ' + n; return o; };
      S.droneBag.cap = 999; S.items.sciencewall = 999;
      const td = n => { for (let i = 0; i < n; i++) { const dr = mk(i); S.drones.push(dr); __ws.scienceWallTearDown(dr); } };
      const J = () => ({ n: S.journal.teardownDayN, best: S.journal.bestTeardownDay, total: S.journal.teardowns });
      td(60); const a = J(); const ids1 = (__ws.achCheck(), Object.keys(__ws.save.achievements.unlocked));
      S.journal.teardownDayKey = '2001-01-01';   // pretend those 60 happened on an earlier day
      td(60); const b = J(); const ids2 = (__ws.achCheck(), Object.keys(__ws.save.achievements.unlocked));
      td(40); const c = J(); const ids3 = (__ws.achCheck(), Object.keys(__ws.save.achievements.unlocked));
      return { a, b, c, ids1, ids2, ids3 };
    });
    check('7a. Yard Sale counts teardowns per day: 60 today, day changes, 60 more is still 60 (no unlock), 100 in the same day unlocks', yard.a.n === 60 && yard.b.n === 60 && yard.b.best === 60 && yard.c.n === 100 && yard.c.best === 100 && !yard.ids1.includes('yardsale') && !yard.ids2.includes('yardsale') && yard.ids3.includes('yardsale') && yard.c.total === 160, JSON.stringify(yard));
    const rep = await p.evaluate(() => {
      const S = __ws.save, dr = S.drones[0]; S.items.glue = 600;
      const maxHp = __ws.droneStats(dr).maxHp, out = [];
      for (let i = 0; i < 500; i++) { dr.hp = Math.max(1, maxHp - 5); __ws.applyRepair(dr, 'glue'); if (i === 498) out.push([S.journal.repairs, (__ws.achCheck(), Object.keys(__ws.save.achievements.unlocked)).includes('zip500')]); }
      __ws.applyRepair(dr, 'glue');   // already full HP: not a repair
      out.push([S.journal.repairs, (__ws.achCheck(), Object.keys(__ws.save.achievements.unlocked)).includes('zip500')]);
      return out;
    });
    check('7b. Zip-Tie Engineer: 499 repairs no, the 500th unlocks (a repair on a full-HP drone does not count)', rep[0][0] === 499 && rep[0][1] === false && rep[1][0] === 500 && rep[1][1] === true, JSON.stringify(rep));
    const fl = await p.evaluate(() => { __ws.save.journal.flees = 49; return __ws.save.journal.flees; });
    await startFight(p, 11);
    await p.evaluate(() => __ws.endFightFlee(false)); await w(400); await p.evaluate(() => __ws.closeAll());
    const fl2 = await p.evaluate(() => ({ flees: __ws.save.journal.flees, ids: (__ws.achCheck(), Object.keys(__ws.save.achievements.unlocked)) }));
    check('7c. Turtle Mode: the 50th flee unlocks it (counts fleeing already in the save)', fl === 49 && fl2.flees === 50 && fl2.ids.includes('turtle50'), JSON.stringify(fl2));
    await p.evaluate(() => { __ws.save.drones.forEach(x => { x.hp = __ws.droneStats(x).maxHp; }); });
    await startFight(p, 11);
    const full1 = await p.evaluate(() => __ws.fight.fullHpStart);
    await p.evaluate(() => { __ws.fight.drone.hp = 0; __ws.loseFight(); }); await w(500); await p.evaluate(() => __ws.closeAll());
    const bb1 = await p.evaluate(() => ({ n: __ws.save.journal.fullHpLosses, ids: (__ws.achCheck(), Object.keys(__ws.save.achievements.unlocked)) }));
    check('7d. Blackbox Says Otherwise: losing a fight that started with a full-HP team counts and unlocks', full1 === true && bb1.n === 1 && bb1.ids.includes('blackbox'), JSON.stringify([full1, bb1]));
    await p.evaluate(() => { __ws.save.drones[0].hp = 1; });
    await startFight(p, 11);
    const full2 = await p.evaluate(() => __ws.fight.fullHpStart);
    await p.evaluate(() => { __ws.fight.drone.hp = 0; __ws.loseFight(); }); await w(500); await p.evaluate(() => __ws.closeAll());
    const bb2 = await p.evaluate(() => __ws.save.journal.fullHpLosses);
    check('7e. a loss that started with a hurt team does not count', full2 === false && bb2 === 1, JSON.stringify([full2, bb2]));
    await p.evaluate(() => { __ws.save.drones.forEach(x => { x.hp = __ws.droneStats(x).maxHp; }); });
    await startFight(p, 11);
    const tap = async (miss) => {
      await p.waitForFunction(() => !!(__ws.fight && !__ws.fight.over && !__ws.fight.busy), { timeout: 30000 });
      await p.evaluate(() => { const f = __ws.fight; f.enemy.maxHp = 9999; f.enemy.hp = 9999; f.enemy.dmg = 1; f.drone.hp = __ws.droneStats(f.drone).maxHp; });
      const clicked = await p.evaluate(() => { const el = document.getElementById('f2-enemy'); if (!el || !__ws.fight || __ws.fight.over || __ws.fight.busy) return false; el.click(); return true; });
      if (!clicked) return false;
      await p.waitForSelector('#f2-timing', { timeout: 2500 });
      if (!miss) await p.evaluate(() => new Promise(res => { const tick = () => { const m = document.getElementById('f2-timing-mover'), t = document.getElementById('f2-timing-target'); if (!m || !t) return res(); const mr = m.getBoundingClientRect(), tr = t.getBoundingClientRect(); if (Math.hypot((mr.left + mr.width / 2) - (tr.left + tr.width / 2), (mr.top + mr.height / 2) - (tr.top + tr.height / 2)) < 8) { document.getElementById('f2-timing').click(); return res(); } requestAnimationFrame(tick); }; requestAnimationFrame(tick); }));   // click inside the same frame as the check, so a slow machine cannot turn the hit into a miss
      else await p.evaluate(() => document.getElementById('f2-timing').click());
      await w(500);
      for (let i = 0; i < 40 && await p.evaluate(() => !!(__ws.fight && __ws.fight.busy)); i++) await w(150);
      return true;
    };
    const runs = [];
    for (const m of [true, true, false, true, true]) { await tap(m); runs.push(await p.evaluate(() => [__ws.save.journal.ringMissRun, __ws.save.journal.bestRingMiss])); }
    check('7f. Prop Strike: miss, miss = run of 2; a hit resets the run to 0 (best stays 2)', JSON.stringify(runs) === '[[1,1],[2,2],[0,2],[1,2],[2,2]]', JSON.stringify(runs));
    await tap(true);
    const run6 = await p.evaluate(() => [__ws.save.journal.ringMissRun, __ws.save.journal.bestRingMiss]);
    await p.evaluate(() => { __ws.endFightFlee(false); }); await w(300); await p.evaluate(() => __ws.closeAll());
    const ps = await p.evaluate(() => (__ws.achCheck(), Object.keys(__ws.save.achievements.unlocked)));
    check('7g. Prop Strike: 3 misses in a row unlock it', run6[1] === 3 && ps.includes('propstrike'), JSON.stringify({ run6, ps }));

    // ============================================================ 8. Bando ambush win, walking Parts, duo boss, normal boss
    p = await openP('&ach=1&lvl=30');
    await p.evaluate(() => { __ws.save.items.props = 30; const s = __ws.spots.find(x => x.kind === 'bando'); __ws.setBandoAmbush('on'); __ws.save.journal.ambushWins = 24; __ws.closeAll(); __ws.openBando(Object.assign({}, s, { id: 'a2-bando-1' })); });
    await w(500);
    await p.click('#bando-search'); await p.waitForFunction(() => !!(window.__ws && __ws.fight), { timeout: 45000 }); await w(400); await intro(p);
    const amb0 = await p.evaluate(() => ({ type: __ws.fight && __ws.fight.type, n: __ws.save.journal.ambushWins }));
    await p.evaluate(() => { __ws.fight.enemy.hp = 0; __ws.winFight(); }); await w(900);
    const amb1 = await p.evaluate(() => ({ n: __ws.save.journal.ambushWins, ids: (__ws.achCheck(), Object.keys(__ws.save.achievements.unlocked)) }));
    check('8a. Bando Ambush win counts (24 -> 25 unlocks Ambush Survivor); starting it does not', amb0.type === 'bando' && amb0.n === 24 && amb1.n === 25 && amb1.ids.includes('ambush25'), JSON.stringify([amb0, amb1]));
    await p.evaluate(() => { __ws.setBandoAmbush(null); __ws.closeAll(); });
    await startFight(p, 11);
    await p.evaluate(() => { __ws.save.journal.ambushWins = 0; __ws.fight.enemy.hp = 0; __ws.winFight(); }); await w(600); await p.evaluate(() => __ws.closeAll());
    check('8b. an ordinary wild win is not an ambush win', await jr(p, 'ambushWins') === 0);
    const wp = await p.evaluate(() => {
      const S = __ws.save; S.walkPartM = 0; S.journal.walkParts = 99; S.journal.km = 0;
      __ws.awardWalkDistance(1610); const a = S.journal.walkParts; __ws.awardWalkDistance(15); __ws.awardWalkDistance(1609 * 3);
      return { a, b: S.journal.walkParts, ids: (__ws.achCheck(), Object.keys(__ws.save.achievements.unlocked)) };
    });
    check('8c. Buddy Walker counts the Parts earned from walking (99 + 1 mile = 100 unlocks; 3 more miles = 3 more Parts)', wp.a === 100 && wp.b === 103 && wp.ids.includes('walkparts100'), JSON.stringify(wp));
    const bossWin = async (leaderId, gid) => {
      await p.evaluate(({ leaderId, gid }) => { __ws.closeAll(); __ws.save.gymCooldowns = {}; __ws.save.items.props = Math.max(3, __ws.save.items.props || 0); const c = __ws.map.getCenter(); __ws.openGym({ id: gid, kind: 'gym', lat: c.lat, lon: c.lng, label: 'Test Gym', tier: 2 }, { leaderId }); }, { leaderId, gid });
      await w(1400);
      await p.click('#bg-boss'); await p.waitForFunction(() => !!(window.__ws && __ws.fight), { timeout: 45000 }); await w(600); await intro(p);
      await p.evaluate(async () => { for (let k = 0; k < 6 && __ws.fight && !__ws.fight.over; k++) { __ws.fight.enemy.hp = 0; __ws.winFight(); await new Promise(r => setTimeout(r, 1500)); } await new Promise(r => setTimeout(r, 700)); });
      await p.evaluate(() => __ws.closeAll());
    };
    await bossWin('bardwell', 'a2-gym-1');
    const b1 = await p.evaluate(() => ({ duo: __ws.save.journal.duoWins || 0, bw: __ws.save.journal.bossWins, ids: (__ws.achCheck(), Object.keys(__ws.save.achievements.unlocked)), badge: !!__ws.save.badges.bardwell }));
    check('8d. beating a normal boss does not count as Duo Down', b1.badge && b1.duo === 0 && !b1.ids.includes('duodown') && b1.bw === 1, JSON.stringify(b1));
    await bossWin('heads', 'a2-gym-2');
    const b2 = await p.evaluate(() => ({ duo: __ws.save.journal.duoWins, ids: (__ws.achCheck(), Object.keys(__ws.save.achievements.unlocked)), badges: Object.keys(__ws.save.badges) }));
    check('8e. beating Team Infinity Loops unlocks Duo Down', b2.duo === 1 && b2.ids.includes('duodown'), JSON.stringify(b2));

    // ============================================================ 9. screenshots: veteran save on the Achievements screen
    p = await openP('&ach=1&lvl=40');
    await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
    await p.evaluate(async () => {
      const S = __ws.save, A = S.achievements;
      WS_DATA.ACHIEVEMENTS.slice(0, 26).forEach(a => { A.unlocked[a.id] = Date.now() - 86400000 * 3; });
      const base = __ws.DEX_LIST.filter(e => !e.evo && !__ws.gen2Hidden(e.num));
      base.slice(0, 72).forEach(e => { S.dex[e.num] = 2; });
      base.slice(0, 8).forEach(e => { S.dexShiny[e.num] = 1; });
      const evo = __ws.DEX_LIST.filter(e => e.evo && !__ws.gen2Hidden(e.num)); evo.slice(0, 4).forEach(e => { S.dexEvo[e.num] = 2; });
      S.journal.evolves = 6; S.journal.bossWins = 17; S.journal.km = 312; S.journal.bandoSearches = 64; S.journal.flees = 21;
      S.journal.casinoNoDrone = 37; S.journal.repairs = 212; S.journal.walkParts = 41; S.journal.ambushWins = 9; S.journal.bestTeardownDay = 38;
      ['heads', 'bardwell', 'steele', 'ledrib'].forEach(id => { S.badges[id] = Date.now(); });
      S.journal.stormCatches = 1; S.journal.bestRingMiss = 3;
      (__ws.achCheck(), Object.keys(__ws.save.achievements.unlocked));
      await new Promise(r => setTimeout(r, 4500));
      document.querySelectorAll('#ach-banners .ach-banner').forEach(x => x.remove());
      __ws.openAchievements();
    });
    await w(800); await clean(p);
    const scrollTo = id => p.evaluate(id => { const r = document.querySelector('.ach-row[data-ach="' + id + '"]'); if (r) r.scrollIntoView({ block: 'start' }); return !!r; }, id);
    await scrollTo('dex30'); await w(400); await shot(p, '1-achievements-dex-shinies-evolutions-bosses');
    await scrollTo('bando100'); await w(400); await shot(p, '2-achievements-bandos-casino-weather');
    await scrollTo('patriot'); await w(400); await shot(p, '3-achievements-region-fpv-jokes');
    const sc = await p.evaluate(() => ({ rows: document.querySelectorAll('.ach-row').length, on: document.querySelectorAll('.ach-row.on').length, count: document.getElementById('ach-count').textContent, dex65: (document.querySelector('.ach-row[data-ach="dex65"] .ach-bar span') || {}).textContent }));
    check('9. screenshots: Achievements screen shows the new ones with progress (veteran save)', sc.rows === TOTAL && sc.on >= 29 && new RegExp('/' + TOTAL + '$').test(sc.count), JSON.stringify(sc));
    check('no page errors', L.errs.length === 0, JSON.stringify(L.errs.slice(0, 3)));
  } finally { await L.close(); }
})().catch(e => { console.log('FAIL  smoke crashed  — ' + (e && e.stack || e)); process.exit(1); });
