// Hidden Xmas Day surprise: date gate (server-time strict), hourly Spirit windows, claim flags, gift box items,
// Spirit drone (species pool, IV range, shiny, full HP), light visibility, unknown server offset = off.
const { launch, check, w, at } = require('./xmas_smoke_lib');
const D25 = (h = 12, m = 0, s = 0, ms = 0) => new Date(2026, 11, 25, h, m, s, ms).getTime();
const ITEMS = ['props', 'lipo', 'glue', 'iron', 'vtx', 'beacon', 'sciencewall', 'stick', 'giftcard', 'karen'];
(async () => {
  const L = await launch();
  try {
    // ---- 1. unknown server offset (clock guard on, no server time) => hard off, even on Dec 25
    let p = await L.open('&clockguard=1');
    const unk = await p.evaluate(t => ({ ctx: __ws.xmasDayCtx(t), win: __ws.xmasDayWindow(t) }), D25());
    check('unknown server offset: Dec 25 is OFF (no ctx, no window)', unk.ctx === null && unk.win === null);
    await p.close();

    // ---- 2. known offset: date gate on/off at the edges
    p = await L.open(at(D25()));
    const g = await p.evaluate(ts => ts.map(t => !!__ws.xmasDayCtx(t)), [
      D25(12), D25(0, 0, 0, 0), D25(23, 59, 59, 999),
      new Date(2026, 11, 24, 23, 59, 59, 999).getTime(), new Date(2026, 11, 26, 0, 0, 0, 0).getTime(),
      new Date(2026, 5, 15, 12).getTime(), new Date(2026, 11, 1, 12).getTime(), new Date(2026, 11, 31, 12).getTime()]);
    check('known offset: ON all day Dec 25 (00:00:00 .. 23:59:59.999)', g[0] && g[1] && g[2], JSON.stringify(g.slice(0, 3)));
    check('OFF on Dec 24 23:59:59.999 and Dec 26 00:00:00', !g[3] && !g[4], JSON.stringify(g.slice(3, 5)));
    check('OFF on other dates (Jun 15, Dec 1, Dec 31)', !g[5] && !g[6] && !g[7]);
    const year = await p.evaluate(t => __ws.xmasDayCtx(t).year, D25());
    check('ctx year key is "2026"', year === '2026');

    // ---- 3. hourly windows
    const wins = await p.evaluate(base => {
      const out = [];
      for (let h = 0; h < 24; h++) { const t = new Date(2026, 11, 25, h, 30).getTime(); const c = __ws.xmasDayCtx(t); out.push({ h, a: __ws.xmasDayWindow(t, c, 'uidA'), a2: __ws.xmasDayWindow(t, c, 'uidA'), b: __ws.xmasDayWindow(t, c, 'uidB'), dayEnd: c.dayEnd }); }
      return out;
    }, 0);
    let fit = true, len = true, det = true, clamp = true;
    for (const x of wins) {
      const hs = new Date(2026, 11, 25, x.h).getTime(), he = new Date(2026, 11, 25, x.h + 1).getTime();
      if (!(x.a.start >= hs && x.a.end <= he)) fit = false;
      if (x.a.end - x.a.start !== 15 * 60 * 1000) len = false;
      if (x.a.start !== x.a2.start || x.a.end !== x.a2.end) det = false;
      if (x.a.end > x.dayEnd) clamp = false;
    }
    check('every hour: 15-min window fits inside its clock hour', fit && len);
    check('window is deterministic (same uid+hour => same start)', det);
    check('11 PM window never runs past local midnight', clamp && wins[23].a.end <= new Date(2026, 11, 26).getTime(), new Date(wins[23].a.end).toString().slice(16, 24));
    const startsA = wins.map(x => x.a.start - new Date(2026, 11, 25, x.h).getTime()), startsB = wins.map(x => x.b.start - new Date(2026, 11, 25, x.h).getTime());
    check('start varies by hour and by player', new Set(startsA).size > 12 && startsA.join() !== startsB.join(), `${new Set(startsA).size} distinct offsets`);
    const act = await p.evaluate(() => { const t = new Date(2026, 11, 25, 15, 30).getTime(), c = __ws.xmasDayCtx(t), x = __ws.xmasDayWindow(t, c, 'uidA'); const f = tt => __ws.xmasDayWindow(tt, __ws.xmasDayCtx(tt), 'uidA'); return { s: x.start, e: x.end, inS: f(x.start).active, beforeS: f(x.start - 1000).active, inE: f(x.end - 1).active, atE: f(x.end).active }; });
    check('active flag: on at start and until end-1 ms, off before start / at end', act.inS && !act.beforeS && act.inE && !act.atE, JSON.stringify(act));
    await p.close();

    // ---- 4. restart does not reroll the window
    const starts = [];
    for (let i = 0; i < 2; i++) { const q = await L.open(at(D25(12))); starts.push(await q.evaluate(t => __ws.xmasDayWindow(t).start, D25(12))); await q.close(); }
    check('app restart keeps the same window start', starts[0] === starts[1], new Date(starts[0]).toString().slice(16, 24));

    // ---- 5. save defaults / normalisation
    p = await L.open(at(D25()));
    const nz = await p.evaluate(() => {
      const a = __ws.normalizeSave({}), b = __ws.normalizeSave({ xmasDay: { '2026': { gift: 1 } } }), c = __ws.normalizeSave({ xmasDay: 'junk' }), d = __ws.normalizeSave({ xmasDay: { '2025': null } });
      return { a: a.xmasDay, b: b.xmasDay, c: c.xmasDay, d: d.xmasDay };
    });
    check('save.xmasDay defaults to {} and sanitises entries', JSON.stringify(nz.a) === '{}' && JSON.stringify(nz.b) === '{"2026":{"gift":true,"spirit":false}}' && JSON.stringify(nz.c) === '{}' && JSON.stringify(nz.d) === '{"2025":{"gift":false,"spirit":false}}', JSON.stringify(nz));

    // ---- 6. species pool + IV range + shiny/full-HP flags
    const rolls = await p.evaluate(() => { const r = []; for (let i = 0; i < 900; i++) r.push(__ws.xmasDayRollDrone()); return r; });
    const sp = new Set(rolls.map(r => r.mon)), ivs = rolls.flatMap(r => r.ivs);
    check('Spirit species pool is exactly Peep(48) / Teepug-u(83) / Rahlie(34), all appear', [...sp].sort().join() === '34,48,83', [...sp].join());
    check('IVs are integers 12..15 (and 12 and 15 both occur)', ivs.every(v => Number.isInteger(v) && v >= 12 && v <= 15) && Math.min(...ivs) === 12 && Math.max(...ivs) === 15);
    check('every roll is a shiny Xmas variant at full HP; both sexes occur', rolls.every(r => r.shiny && r.xmasVariant && r.fullHp) && new Set(rolls.map(r => r.sex)).size === 2);

    // ---- 7. gift box: 10 items x1, claim flag, once only
    const before = await p.evaluate(() => Object.assign({}, __ws.save.items));
    const opened = await p.evaluate(() => { const el = __ws.openXmasGift(); return !!el && document.querySelectorAll('#xmasday-gift .xg-tile').length; });
    check('gift box lists 10 items', opened === 10, String(opened));
    await p.evaluate(() => document.getElementById('xg-claim').click());
    await w(500);
    const after = await p.evaluate(() => ({ items: Object.assign({}, __ws.save.items), flags: __ws.save.xmasDay, again: __ws.maybePromptXmasGift() }));
    check('claim grants exactly +1 of each of the 10 items', ITEMS.every(k => (after.items[k] || 0) === (before[k] || 0) + 1), JSON.stringify(ITEMS.map(k => (after.items[k] || 0) - (before[k] || 0))));
    check('claim sets save.xmasDay["2026"].gift and the offer is not shown again', after.flags['2026'] && after.flags['2026'].gift === true && after.again === false);
    await p.evaluate(() => { __ws.closeAll(); __ws.openXmasGift(); const b = document.getElementById('xg-claim'); if (b) b.click(); });
    await w(400);
    const twice = await p.evaluate(() => Object.assign({}, __ws.save.items));
    check('second claim attempt grants nothing', ITEMS.every(k => (twice[k] || 0) === (after.items[k] || 0)));
    await p.close();

    // gift offer is gated by the same date/server check
    p = await L.open('&clockguard=1');
    const noGift = await p.evaluate(() => ({ open: __ws.openXmasGift(), prompt: __ws.maybePromptXmasGift() }));
    check('gift box cannot open with an unknown server offset', noGift.open === null && noGift.prompt === false);
    await p.close();

    // ---- 8. Spirit light + tap: needs a time inside this player's window
    const probe = await L.open(at(D25(12)));
    const win = await probe.evaluate(t => __ws.xmasDayWindow(t), D25(12));
    await probe.close();
    const inside = at(win.start + 60 * 1000), outside = at(win.end + 120 * 1000 > D25(13) ? win.start - 5 * 60 * 1000 : win.end + 120 * 1000);
    p = await L.open(inside, { settle: 2800 });
    check('light is shown inside the window', await p.evaluate(() => __ws.xmasDayLightOn));
    await p.evaluate(() => __ws.openJournal());
    await w(1800);
    check('light hides while a popup/screen is open', !(await p.evaluate(() => __ws.xmasDayLightOn)));
    await p.evaluate(() => __ws.closeAll());
    await w(1800);
    check('light returns when the popup closes', await p.evaluate(() => __ws.xmasDayLightOn));
    // bag full: toast, nothing consumed
    const full = await p.evaluate(() => { __ws.save.droneBag = { owned: true, cap: __ws.save.drones.length }; return { r: __ws.xmasDayTap(), n: __ws.save.drones.length, f: __ws.save.xmasDay['2026'] || null }; });
    check('bag full: tap waits (no drone, no claim flag) and shows a toast', full.r === false && !(full.f && full.f.spirit) && await p.evaluate(() => /Drone Bag is full/.test(document.getElementById('toasts').textContent)));
    const n0 = await p.evaluate(() => { __ws.save.droneBag = { owned: true, cap: 45 }; return __ws.save.drones.length; });
    const tapped = await p.evaluate(() => __ws.xmasDayTap());
    await w(2200);
    const res = await p.evaluate(() => { const s = __ws.save, d = s.drones[s.drones.length - 1]; return { n: s.drones.length, d, max: __ws.droneStats(d).maxHp, flag: s.xmasDay['2026'], light: __ws.xmasDayLightOn, arr: !!document.querySelector('#gb-arrival.spirit'), tw: document.querySelectorAll('#gb-arrival .shiny-twinkle-layer').length, dexX: !!(s.dexXmas && s.dexXmas[d.mon]), dexS: !!(s.dexShiny && s.dexShiny[d.mon]) }; });
    check('tap delivers exactly 1 drone and sets the spirit flag', tapped === true && res.n === n0 + 1 && res.flag && res.flag.spirit === true);
    check('delivered drone: shiny Xmas variant, species in pool, IVs 12..15, full HP', res.d.shiny && res.d.xmasVariant && [34, 48, 83].includes(res.d.mon) && res.d.ivs.every(v => v >= 12 && v <= 15) && res.d.hp === res.max, JSON.stringify({ mon: res.d.mon, ivs: res.d.ivs, hp: res.d.hp, max: res.max }));
    check('Xmas + shiny dex entries registered', res.dexX && res.dexS);
    check('reveal uses the game shiny presentation (spirit arrival + shiny twinkle layer)', res.arr && res.tw === 1, JSON.stringify({ arr: res.arr, tw: res.tw }));
    check('light is gone for good once claimed', res.light === false);
    await p.evaluate(() => { document.getElementById('gb-arrival') && document.getElementById('gb-arrival').click(); });
    await w(300);
    const again = await p.evaluate(() => { const n = __ws.save.drones.length; return { r: __ws.xmasDayTap(), n0: n, n1: __ws.save.drones.length }; });
    await w(1500);
    check('a second tap/claim is refused', again.r === false && (await p.evaluate(() => __ws.save.drones.length)) === again.n0);
    await p.close();

    // no Drone Bag at all: deliver anyway
    p = await L.open(inside, { settle: 2800 });
    await p.evaluate(() => { __ws.save.droneBag = { owned: false, cap: 0 }; });
    const nb = await p.evaluate(() => __ws.save.drones.length);
    await p.evaluate(() => __ws.xmasDayTap());
    await w(2000);
    check('no Drone Bag: the Spirit drone is delivered anyway', (await p.evaluate(() => __ws.save.drones.length)) === nb + 1);
    await p.close();

    // outside the window (same hour) the light is not shown
    p = await L.open(outside, { settle: 2800 });
    const o = await p.evaluate(() => { const t = Date.now() + (window.__srvOff || 0); return { on: __ws.xmasDayLightOn }; });
    check('light is not shown outside the 15-min window', o.on === false);
    await p.close();

    // ---- 9. ?xmasday=1 override (browser/test builds)
    p = await L.open('&xmasday=1');
    const ov = await p.evaluate(() => ({ now: !!__ws.xmasDayCtx(), jun: !!__ws.xmasDayCtx(new Date(2026, 5, 15).getTime()) }));
    check('?xmasday=1 forces the day on in browser/test builds', ov.now && ov.jun);
    await p.close();
    p = await L.open('');
    check('without the override a normal day is OFF', !(await p.evaluate(() => !!__ws.xmasDayCtx())) || new Date().getMonth() === 11 && new Date().getDate() === 25);
    await p.close();

    check('no page errors', L.errs.length === 0, L.errs.slice(0, 3).join(' | '));
  } finally { await L.close(); }
})().catch(e => { console.log('FAIL  crashed: ' + e.message); process.exit(1); });
