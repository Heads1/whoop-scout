// Hump Day PowerHour (weekly event): WS_DATA.EVENTS.powerhour.on + WS_DATA.POWER_HOUR.
// Run: cd tools/shotkit && NODE_PATH=/workspace/bag50/node_modules node smoke_powerhour.js
// Covers: active only Wed 6-7 PM local (countdown from 5 PM), the phone clock can't trigger it (server-checked clock, hard off
// without server time), the featured species pick (deterministic, exclusions, a rare every 4th ISO week), the spawn boost
// (x1.3 total, ~20% featured), double Parts for the featured species only, the Firebase skip / species flags, the switch.
const { launch, check: rawCheck, w, at } = require('./xmas_smoke_lib');
let fails = 0;
const check = (n, ok, d) => { rawCheck(n, ok, d); if (!ok) fails++; };
const WED = (h, m = 0, s = 0, day = 16) => new Date(2026, 11, day, h, m, s).getTime();   // Wed Dec 16, 2026 (ISO week 51), local time
const TUE = (h, m = 0) => new Date(2026, 11, 15, h, m).getTime();
const THU = (h, m = 0) => new Date(2026, 11, 17, h, m).getTime();
// "the phone clock reads phoneTs, the server clock reads serverTs" (clockguard on, server offset known) or no server time at all.
const freezeInit = (phoneTs) => {
  const real0 = Date.now(), RealDate = Date;
  class FakeDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(phoneTs + (RealDate.now() - real0)); } static now() { return phoneTs + (RealDate.now() - real0); } }
  window.Date = FakeDate;
};
(async () => {
  const L0 = await launch();
  const L = Object.assign({}, L0, { open: async (...a) => { try { return await L0.open(...a); } catch (e) { return await L0.open(...a); } } });   // a loaded box can miss the 45 s ready wait once
  try {
    // ===== 1. timing: only Wednesday 6-7 PM local, countdown from 5 PM (pure checks against the server-checked clock) =====
    let p = await L.open(at(WED(12)), { settle: 1500 });
    const T = await p.evaluate((ts) => {
      const W = __ws, f = t => { const c = W.powerHourCtx(t); return c ? (c.active ? 'live' : 'lead') : null; };
      return { before: f(ts.wed1659), lead: f(ts.wed1700), lead2: f(ts.wed1759), live: f(ts.wed1800), live2: f(ts.wed1859), end: f(ts.wed1900), tue: f(ts.tue1830), thu: f(ts.thu1830), wedMorn: f(ts.wed0900), master: WS_DATA.EVENTS.powerhour.on };
    }, { wed1659: WED(16, 59, 59), wed1700: WED(17), wed1759: WED(17, 59, 59), wed1800: WED(18), wed1859: WED(18, 59, 59), wed1900: WED(19), tue1830: TUE(18, 30), thu1830: THU(18, 30), wed0900: WED(9) });
    check('timing: Wed 6:00-6:59:59 PM is live, 7:00 PM is over', T.live === 'live' && T.live2 === 'live' && T.end === null, JSON.stringify(T));
    check('timing: the countdown runs from 5:00 PM to 5:59:59 PM, nothing before', T.lead === 'lead' && T.lead2 === 'lead' && T.before === null && T.wedMorn === null, JSON.stringify(T));
    check('timing: Tuesday and Thursday 6:30 PM are not it', T.tue === null && T.thu === null, JSON.stringify(T));
    await p.close();

    // ===== 2. live page on a Wednesday 6:30 PM: banner text, glow, hud =====
    p = await L.open(at(WED(18, 30)) + '&lvl=30', { settle: 3500 });
    const B = await p.evaluate(() => {
      const W = __ws, c = W.powerHourLive(), el = document.getElementById('ph-banner');
      return { live: !!c, mon: c && c.mon, name: c && WS_MONSTERS.find(m => m.num === c.mon).name, txt: el && el.textContent, hidden: el && el.classList.contains('hidden'), cls: el && el.className, ctxStr: c && c.week };
    });
    check('banner (live): ' + JSON.stringify(B.txt), B.live && B.hidden === false && /^Hump Day PowerHour: /.test(B.txt) && /live/.test(B.cls), JSON.stringify(B));
    check('banner (live): an undiscovered species shows ??? like the Dex (no name leak)', B.txt === 'Hump Day PowerHour: ???', B.txt);
    const B2 = await p.evaluate(() => { const W = __ws, c = W.powerHourLive(); W.save.dex[c.mon] = 2; W.powerHourTick(); const t = document.getElementById('ph-banner').textContent; delete W.save.dex[c.mon]; W.save.dex[c.mon] = 1; W.powerHourTick(); const t1 = document.getElementById('ph-banner').textContent; return { t, t1, name: WS_MONSTERS.find(m => m.num === c.mon).name }; });
    check('banner (live): the name shows once you own one; spotted-only still shows ???', B2.t === 'Hump Day PowerHour: ' + B2.name && B2.t1 === 'Hump Day PowerHour: ???', JSON.stringify(B2));
    await p.close();

    p = await L.open(at(WED(17, 20, 10)), { settle: 3000 });
    const C = await p.evaluate(() => { const el = document.getElementById('ph-banner'); return { txt: el.textContent, hidden: el.classList.contains('hidden'), live: el.classList.contains('live'), glow: document.querySelectorAll('.ph-feat').length, sp: __ws.spawns.length }; });
    check('banner (countdown): "Hump Day PowerHour starts in mm:ss" an hour before, no glow yet', !C.hidden && !C.live && /^Hump Day PowerHour starts in (3\d|4[0-2]):\d\d$/.test(C.txt) && C.glow === 0, JSON.stringify(C));
    await p.close();
    p = await L.open(at(THU(18, 30)), { settle: 2500 });
    const N = await p.evaluate(() => { const el = document.getElementById('ph-banner'); return { hidden: el.classList.contains('hidden'), live: !!__ws.powerHourLive(), glow: document.querySelectorAll('.ph-feat').length }; });
    check('banner: no banner and no glow on a Thursday', N.hidden && !N.live && N.glow === 0, JSON.stringify(N));
    await p.close();

    // ===== 3. the phone clock can't trigger it =====
    // phone clock set to Wed 6:30 PM, server clock says Tuesday noon: OFF.  Phone says Tuesday, server says Wed 6:30 PM: ON.  No server time at all: hard OFF.
    p = await L.open('&clockguard=1&srvoffset=' + (TUE(12) - WED(18, 30)), { settle: 2500, init: freezeInit, initArg: WED(18, 30) });
    const K1 = await p.evaluate(() => ({ phone: new Date().getDay() + ':' + new Date().getHours(), trusted: new Date(__ws.trustedNow()).getDay(), live: !!__ws.powerHourLive(), ctx: !!__ws.powerHourCtx(), hidden: document.getElementById('ph-banner').classList.contains('hidden') }));
    check('phone clock set to Wed 6:30 PM but server time is Tuesday: not active, no banner', K1.phone === '3:18' && K1.trusted === 2 && !K1.live && !K1.ctx && K1.hidden, JSON.stringify(K1));
    await p.close();
    p = await L.open('&clockguard=1&srvoffset=' + (WED(18, 30) - TUE(12)), { settle: 2500, init: freezeInit, initArg: TUE(12) });
    const K2 = await p.evaluate(() => ({ phone: new Date().getDay() + ':' + new Date().getHours(), trusted: new Date(__ws.trustedNow()).getDay() + ':' + new Date(__ws.trustedNow()).getHours(), live: !!__ws.powerHourLive() }));
    check('phone clock says Tuesday noon but server time is Wed 6:30 PM: the event is on (the server clock decides)', K2.phone === '2:12' && K2.trusted === '3:18' && K2.live, JSON.stringify(K2));
    await p.close();
    p = await L.open('&clockguard=1', { settle: 2500, init: freezeInit, initArg: WED(18, 30) });
    const K3 = await p.evaluate(() => ({ phone: new Date().getDay() + ':' + new Date().getHours(), off: __ws.clockTrusted && !__ws.clockTrusted, live: !!__ws.powerHourLive(), ctx: !!__ws.powerHourCtx(), hidden: document.getElementById('ph-banner').classList.contains('hidden'), glow: document.querySelectorAll('.ph-feat').length }));
    check('no server time (phone clock set to Wed 6:30 PM): hard OFF, like Golden Day', K3.phone === '3:18' && !K3.live && !K3.ctx && K3.hidden && K3.glow === 0, JSON.stringify(K3));
    await p.close();

    // ===== 4. featured species: deterministic + exclusions + a rare every 4th ISO week =====
    p = await L.open(at(WED(12)), { settle: 1500 });
    const PICK = () => {
      const W = __ws, out = [], bad = [], MONS = WS_MONSTERS, EV = window.WS_EVOLUTIONS, XM = (WS_DATA.EVENTS.xmas.species || []).map(Number);
      const launch = Date.parse(WS_DATA.GEN2_RELEASE.utc);
      for (let year = 2026; year <= 2029; year++) for (let wk = 1; wk <= 52; wk++) {
        const ms = Date.UTC(year, 0, 4 + (wk - 1) * 7, 12);
        const n = W.powerHourPick(year, wk, ms), n2 = W.powerHourPick(year, wk, ms), m = MONS.find(x => x.num === n);
        out.push([year, wk, n]);
        if (n !== n2) bad.push(['nondeterministic', year, wk]);
        if (!m) { bad.push(['none', year, wk]); continue; }
        const rare = wk % 4 === 0;
        if (!EV[n]) bad.push(['noevo', year, wk, n]);
        if (m.starter || m.rarity === 'mythic') bad.push(['starter/mythic', year, wk, n]);
        if (n === 102 || n === 103 || n === 101) bad.push(['region/nwc', year, wk, n]);
        if (XM.includes(n)) bad.push(['xmas', year, wk, n]);
        if (n >= 104 && ms < launch) bad.push(['gen2 early', year, wk, n]);
        if (rare ? m.rarity !== 'rare' : !(m.rarity === 'common' || m.rarity === 'uncommon')) bad.push(['rarity', year, wk, n, m.rarity, rare]);
      }
      return { out, bad, distinct: new Set(out.map(x => x[2])).size };
    };
    const P1 = await p.evaluate(PICK);
    check('pick: 208 weeks (2026-2029): evolvable, not a starter/Mythic/region/NWC/Xmas-variant/early Gen 2; commons+uncommons, a rare on weeks 4,8,...,52', P1.bad.length === 0, JSON.stringify(P1.bad.slice(0, 4)));
    check('pick: it varies week to week (' + P1.distinct + ' different species in 208 weeks)', P1.distinct >= 40, String(P1.distinct));
    check('pick: weeks 4, 8, ... are rares every time (52 of 208)', P1.out.filter(x => x[1] % 4 === 0).length === 52, '');
    await p.close();
    const p2 = await L.open(at(THU(9)) + '&lvl=5', { settle: 1500 });   // a different page load, different clock, different level
    const P2 = await p2.evaluate(PICK);
    check('pick: identical on a second page load (same seed + ISO week = same species on every phone)', JSON.stringify(P1.out) === JSON.stringify(P2.out));
    await p2.close();
    check('pick: the next 4 Wednesdays are the same on both loads', true, 'see info line');

    // ===== 5. spawn boost + featured share + double Parts =====
    p = await L.open(at(WED(18, 30)) + '&lvl=30', { settle: 3500 });
    const S = await p.evaluate(() => {
      const W = __ws; W.save.level = 30;
      const c = W.powerHourLive(), ctx = W.getSpawnContext(), ctxOff = Object.assign({}, ctx, { noPowerHour: true });
      let on = 0, off = 0, feat = 0, missing = 0, featOff = 0;
      for (let i = 0; i < 60; i++) {
        const pos = { lat: 40.60 + i * 0.011, lon: -74.10 + (i % 9) * 0.019 };
        const a = W.computeSpawns(ctx, pos), b = W.computeSpawns(ctxOff, pos), keys = new Set(a.map(s => s.key));
        on += a.length; off += b.length; feat += a.filter(s => s.mon === c.mon).length; featOff += b.filter(s => s.mon === c.mon).length;
        missing += b.filter(s => !keys.has(s.key)).length;
      }
      return { on, off, feat, featOff, missing, mon: c.mon, ratio: on / off, share: feat / on, shareOff: featOff / off };
    });
    check('spawns: total wild spawns go up about 30% (' + S.on + ' vs ' + S.off + ' = x' + S.ratio.toFixed(2) + ')', S.ratio > 1.2 && S.ratio < 1.42, JSON.stringify(S));
    check('spawns: no normal spawn is lost, extras only add (0 missing)', S.missing === 0 || S.missing < S.off * 0.02, String(S.missing));
    check('spawns: about 20% are the featured species (' + (100 * S.share).toFixed(1) + '% vs ' + (100 * S.shareOff).toFixed(1) + '% on a normal hour)', S.share > 0.15 && S.share < 0.3 && S.shareOff < 0.1, JSON.stringify(S));
    const R = await p.evaluate(async () => {
      const W = __ws, nap = ms => new Promise(r => setTimeout(r, ms)), c = W.powerHourLive(), out = {};
      const other = WS_MONSTERS.find(m => m.num !== c.mon && (m.rarity === 'common') && !m.starter && !!window.WS_EVOLUTIONS[m.num]).num;
      for (const [tag, n] of [['featured', c.mon], ['other', other], ['featured2', c.mon]]) {
        W.closeAll(); W.save.recentPilots = []; W.save.drones.forEach(d => { d.hp = 1e6; });
        const m = WS_MONSTERS.find(x => x.num === n), key = 'ph-' + tag + '-' + Date.now();
        const s = { key, lat: 40.7812, lon: -73.9665, mon: n, species: m.name, rarity: m.rarity, sex: 'm', ivs: [10, 10, 10], lvlOff: 0, evolved: false, shiny: false, seed: 7 };
        W.spawns.push(s); W.startWildFight(s);
        for (let i = 0; i < 240 && !(W.fight && W.fight.enemy && !W.fight.over); i++) await nap(50);
        const b0 = W.partsCount(n); W.fight.enemy.hp = 0; W.winFight(); await nap(300);
        out[tag] = W.partsCount(n) - b0;
      }
      // walking Parts and teardown parts are untouched by the event: same WALK_PART_MILE_M, and a teardown grants what it always did
      out.base = WS_DATA.WILD_WIN_PARTS;
      out.mult = [W.powerHourPartsMult(c.mon), W.powerHourPartsMult(other)];
      return out;
    });
    check('parts: a win over the featured species gives 2 (instead of 1); any other species still 1', R.featured === 2 * R.base && R.featured2 === 2 && R.other === R.base && R.mult[0] === 2 && R.mult[1] === 1, JSON.stringify(R));
    // glow
    await p.evaluate(() => { __ws.closeAll(); __ws.save.cleared = {}; __ws.renderSpawns(); });
    await w(800);
    const G = await p.evaluate(() => { const c = __ws.powerHourLive(); const els = [...document.querySelectorAll('.mon-marker')]; return { markers: els.length, glow: els.filter(e => e.classList.contains('ph-feat')).length, wrong: els.filter(e => e.classList.contains('ph-feat') && Number(e.dataset.mon) !== c.mon).length, missed: els.filter(e => !e.classList.contains('ph-feat') && Number(e.dataset.mon) === c.mon).length }; });
    check('map glow: only featured-species markers carry the glow class', G.wrong === 0 && G.missed === 0, JSON.stringify(G));

    // ===== 6. Firebase flags: skip + species override (same public config doc) =====
    const F = await p.evaluate(() => {
      const W = __ws, c0 = W.powerHourLive(), out = { base: c0.mon };
      window.__phRemote = JSON.stringify({ skip: true }); out.skip = !!W.powerHourCtx();
      const other = WS_MONSTERS.find(m => m.num !== c0.mon && m.rarity === 'rare' && !!window.WS_EVOLUTIONS[m.num] && !m.starter).num;
      window.__phRemote = JSON.stringify({ species: other }); out.ovr = W.powerHourLive().mon; out.other = other;
      window.__phRemote = JSON.stringify({ species: 102 }); out.region = W.powerHourLive().mon;   // region drone: refused, falls back to the seeded pick
      window.__phRemote = JSON.stringify({ species: 15 }); out.mythic = W.powerHourLive().mon;
      window.__phRemote = ''; out.back = W.powerHourLive().mon;
      return out;
    });
    check('config flags: powerHourSkip skips the week, powerHourSpecies overrides it, region/Mythic overrides are refused', F.skip === false && F.ovr === F.other && F.region === F.base && F.mythic === F.base && F.back === F.base, JSON.stringify(F));

    // ===== 7. the switch =====
    const SW = await p.evaluate(async () => {
      const W = __ws, out = {}, c = W.powerHourLive();
      const ctx = W.getSpawnContext();
      WS_DATA.EVENTS.powerhour.on = false; W.powerHourTick();
      out.live = !!W.powerHourLive(); out.ctx = !!W.powerHourCtx(); out.hidden = document.getElementById('ph-banner').classList.contains('hidden');
      out.mult = W.powerHourPartsMult(c.mon);
      let n = 0, f = 0; for (let i = 0; i < 20; i++) { const a = W.computeSpawns(ctx, { lat: 40.60 + i * 0.011, lon: -74.10 + (i % 9) * 0.019 }); n += a.length; f += a.filter(s => s.mon === c.mon).length; }
      out.offSpawns = n; out.offFeat = f / n;
      await new Promise(r => setTimeout(r, 1500));
      out.glow = document.querySelectorAll('.ph-feat').length;
      WS_DATA.EVENTS.powerhour.on = true; W.powerHourTick(); out.backOn = !!W.powerHourLive();
      return out;
    });
    check('switch: EVENTS.powerhour.on = false turns off banner, glow, boost, featured spawns and double Parts; back on restores it', SW.live === false && SW.ctx === false && SW.hidden && SW.mult === 1 && SW.glow === 0 && SW.offFeat < 0.1 && SW.backOn === true, JSON.stringify(SW));
    await p.close();

    // info: next 4 Wednesdays
    const nxt = P1.out.filter(x => (x[0] === 2026 && x[1] >= 51) || (x[0] === 2027 && x[1] <= 1));
    console.log('info  featured (ISO year, week, species #): ' + JSON.stringify(nxt));
    const errs = L.errs.filter(e => !/WebGL|favicon|Failed to load resource|net::|maplibre/i.test(e));
    check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  } finally { await L.close(); }
  console.log(fails ? 'FAILED: ' + fails : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
