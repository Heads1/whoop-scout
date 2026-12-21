// Daily Challenges (Robot Lady): assignment, midnight reset/replacement, progress for each of the 20 challenge kinds,
// completion dot, one-shot claim, flat 1000 XP, boosted-rarity encounter, encounter fight flow, cutscene, save round trip.
// Run: NODE_PATH=/workspace/bag50/node_modules node tools/shotkit/smoke_daily_challenges.js
const { launch, check, w } = require('./xmas_smoke_lib');
(async () => {
  // pt721u: today's challenges live in st.curs (st.cur mirrors the first). Test setups replace the whole day with one challenge.
  const HELPER = `window.setCur = (st, e) => { st.cur = e; st.curs = e ? [e] : []; return e; };`;
  const L = await launch();
  let fails = 0;
  const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
  try {
    const p = await L.open('&lvl=30');
    await w(800);
    await p.evaluate(HELPER);
    // ---- 1. assignment
    const a = await p.evaluate(() => {
      const D = WS_DATA.DAILY_CHALLENGES, st = __ws.daily;
      const ids = D.pool.map(c => c.id);
      const day = __ws.dcDayKey(Date.now());
      const p1 = __ws.dcPick(day, ''), p2 = __ws.dcPick(day, '');
      // over 60 days: never yesterday's, uses many different challenges
      let prev = '', repeats = 0; const seen = {};
      for (let i = 0; i < 60; i++) { const d = __ws.dcDayKey(Date.UTC(2027, 0, 1) + i * 86400000); const c = __ws.dcPick(d, prev); if (c.id === prev) repeats++; seen[c.id] = 1; prev = c.id; }
      // eligibility gates
      const S = __ws.save, keepLvl = S.level, keepProps = S.items.props;
      const def = id => D.pool.find(c => c.id === id);
      S.daily.friendsN = 0; const friendNo = __ws.dcEligible(def('gift')) || __ws.dcEligible(def('trade'));
      const extra = JSON.parse(JSON.stringify(S.drones[0])); extra.id = 'd-dc-extra'; S.drones.push(extra);   // gifting needs 2+ drones
      S.daily.friendsN = 2; const friendYes = __ws.dcEligible(def('gift')) && __ws.dcEligible(def('trade'));
      S.drones = S.drones.filter(d => d.id !== 'd-dc-extra');
      S.daily.friendsN = 0;
      S.level = 5; S.items.props = 0; const low = { rare: __ws.dcEligible(def('beatrare')), gym: __ws.dcEligible(def('gymwin')), evo: __ws.dcEligible(def('evolve')) };
      // pt720u: Gym Rat, Leg Day and Field Day are back in the rotation
      S.level = 30; S.items.props = 5;
      const gymFieldEligible = ['gymwin', 'gymbattle', 'field3'].every(id => __ws.dcEligible(def(id)));
      const picked = {}; for (let i = 0; i < 600; i++) { const c = __ws.dcPick('p720-' + i, ''); if (c) picked[c.id] = (picked[c.id] || 0) + 1; }
      const gymFieldPicked = ['gymwin', 'gymbattle', 'field3'].every(id => picked[id] > 0);
      // an unfinished Gym/Field challenge assigned today stays as it is
      const st0 = __ws.daily; const keepCur = st0.cur;
      setCur(st0, { id: 'field3', day: st0.day, goal: 3, n: 1, done: 0, claimed: 0, look: 'a' }); const keptCur = __ws.dailyEnsure();
      const fieldKept = !!keptCur && keptCur.id === 'field3' && keptCur.n === 1;
      setCur(st0, keepCur);
      S.level = keepLvl; S.items.props = keepProps;
      return { n: D.pool.length, uniq: new Set(ids).size, xp: D.xp, cur: st.cur, inPool: !!(st.cur && ids.includes(st.cur.id)), same: JSON.stringify(p1) === JSON.stringify(p2), repeats, kinds: Object.keys(seen).length, friendNo, friendYes, low, gymFieldEligible, gymFieldPicked, fieldKept, picked };
    });
    wrap('pool has 20 unique challenges (15 + 5 new), flat 1000 XP', a.n === 20 && a.uniq === 20 && a.xp === 1000, JSON.stringify({ n: a.n, xp: a.xp }));
    wrap('a challenge is assigned on load, from the pool', a.inPool && a.cur.n === 0 && !a.cur.done && !a.cur.claimed, JSON.stringify(a.cur));
    wrap('pick is deterministic per pilot + day', a.same);
    wrap('never repeats yesterday\'s challenge (60 days) and rotates through the pool', a.repeats === 0 && a.kinds >= 8, JSON.stringify({ repeats: a.repeats, kinds: a.kinds }));
    wrap('gift/trade only offered with a friend; Rare/gym/evolve gated for a Lv.5 pilot with no Props', !a.friendNo && a.friendYes && !a.low.rare && !a.low.gym && !a.low.evo, JSON.stringify(a));
    wrap('pt720u: Gym Rat, Leg Day and Field Day can be offered and picked again', a.gymFieldEligible && a.gymFieldPicked, JSON.stringify({ eligible: a.gymFieldEligible, picked: a.picked }));
    wrap('pt720u: an unfinished Field Day assigned today is kept (no swap)', a.fieldKept);

    // ---- 2. midnight reset / replacement
    const r = await p.evaluate(() => {
      const st = __ws.daily, now = Date.now();
      const today = __ws.dcDayKey(now), mid = __ws.dcNextMidnight(now), tomorrow = __ws.dcDayKey(mid + 1000);
      const out = { midOk: new Date(mid).getHours() === 0 && new Date(mid).getMinutes() === 0 && mid > now && mid - now <= 86400000 + 3600000 };
      // unfinished -> replaced at midnight with a different one
      const before = JSON.parse(JSON.stringify(st.cur));
      out.sameDay = __ws.dailyEnsure(mid - 1000) === st.cur && st.cur.id === before.id;
      const c2 = __ws.dailyEnsure(mid + 1000);
      out.replaced = c2.day === tomorrow && c2.id !== before.id && c2.n === 0 && st.backlog.length === 0;
      // clock set back a day: keeps tomorrow's challenge (no re-roll, no going back)
      out.clockBack = __ws.dailyEnsure(now) === c2 && st.day === tomorrow;
      // completed (not claimed) at midnight -> kept in backlog, still claimable, next drops at the following midnight
      c2.n = c2.goal; c2.done = mid + 2000;
      const mid2 = __ws.dcNextMidnight(mid + 1000);
      out.notEarly = __ws.dailyEnsure(mid + 3 * 3600000) === c2;   // finishing early doesn't drop the next one early
      const c3 = __ws.dailyEnsure(mid2 + 1000);
      out.backlog = st.backlog.length === 1 && st.backlog[0] === c2 && c3 !== c2 && c3.id !== c2.id;
      // put things back to "today"
      st.backlog = []; setCur(st, null); st.day = ''; __ws.dailyEnsure(now);
      return out;
    });
    wrap('next reset is the coming local midnight', r.midOk);
    wrap('same day: challenge kept', r.sameDay);
    wrap('midnight: unfinished challenge removed and replaced with a new one', r.replaced);
    wrap('clock set back: day never rolls backwards', r.clockBack);
    wrap('finished early: next one still waits for midnight; unclaimed one carries over as claimable', r.notEarly && r.backlog, JSON.stringify(r));

    // ---- 3. progress for every challenge kind
    const pr = await p.evaluate(() => {
      const D = WS_DATA.DAILY_CHALLENGES, st = __ws.daily, res = {};
      const set = (id, type) => { const d = D.pool.find(c => c.id === id); setCur(st, { id, day: st.day, goal: d.goal, n: 0, done: 0, claimed: 0, look: 'a', type }); return st.cur; };
      const N = (k, i) => __ws.dailyNote(k, i);
      const B = (win, type, rarity, etype) => N('battle', { win, type, rarity, etype });
      let c;
      const H = (tier, type = 'wild') => N('hit', { tier, type });
      c = set('perfect5'); for (let i = 0; i < 4; i++) H('perfect'); H('full'); const pAfterBreak = c.n; for (let i = 0; i < 4; i++) H('perfect');
      H('perfect', 'boss'); H('perfect', 'park'); const pGymField = c.n; const pGoal = c.goal; for (let i = 0; i < pGoal - 4; i++) H('perfect');
      res.perfect5 = pGoal === 10 && pAfterBreak === 0 && pGymField === 4 && !!c.done && c.n === 10;
      c = set('streak10'); for (let i = 0; i < 6; i++) B(true, 'wild'); B(false, 'wild'); const s1 = c.n; for (let i = 0; i < 3; i++) B(true, 'park'); N('flee', { type: 'wild' }); const s2 = c.n;
      for (let i = 0; i < 5; i++) B(true, 'wild'); B(false, 'boss'); B(false, 'park'); N('flee', { type: 'boss' }); B(true, 'boss'); const s5 = c.n; for (let i = 0; i < c.goal - 5; i++) B(true, 'wild');
      res.streak10 = c.goal === 20 && s1 === 0 && s2 === 0 && s5 === 5 && !!c.done;
      res.streakText = D.pool.find(x => x.id === 'streak10').text === 'Win 20 wild battles in a row';
      c = set('gymwin'); B(false, 'boss'); B(true, 'wild'); const g0 = c.n; B(true, 'boss'); const g1 = !!c.done; B(true, 'boss'); res.gymwin = c.goal === 2 && g0 === 0 && !g1 && !!c.done;
      c = set('gymbattle'); B(true, 'park'); const gb0 = c.n; B(false, 'boss'); const gb1 = !!c.done; B(true, 'boss'); res.gymbattle = c.goal === 2 && gb0 === 0 && !gb1 && !!c.done;
      c = set('field3'); B(true, 'wild'); B(false, 'park'); B(true, 'park'); B(true, 'park'); const f2 = c.n; for (let i = 0; i < c.goal - 2; i++) B(true, 'park'); res.field3 = c.goal === 8 && f2 === 2 && !!c.done;
      // real fight path: wins through winFight() in each fight type
      c = set('walk2'); __ws.awardWalkDistance(1000); __ws.awardWalkDistance(1609); const wk = c.n; __ws.awardWalkDistance(700); const wk3 = !!c.done; __ws.awardWalkDistance(1609); res.walk2 = c.goal === 4828 && wk === 2609 && !wk3 && !!c.done && c.n === 4828;
      c = set('evolve'); N('evolve'); res.evolve = !!c.done;
      c = set('gift'); N('trade'); const gf0 = c.n; N('gift'); res.gift = gf0 === 0 && !!c.done;
      c = set('trade'); N('gift'); const tr0 = c.n; N('trade'); res.trade = tr0 === 0 && !!c.done;
      c = set('catchtype', 'Carbon'); N('catch', { etype: 'LiPo', wild: true }); N('catch', { etype: 'Carbon', wild: true }); N('catch', { etype: 'Carbon', wild: true }); const ct = c.n;
      // pt720u: non-wild catches (gym, field, Bando Ambush, raid, gift, egg, or no source given) never count
      for (const src of ['boss', 'park', 'bando', 'raid', 'gift', 'egg', undefined]) N('catch', { etype: 'Carbon', wild: false, source: src });
      N('catch', { etype: 'Carbon' });
      const ctNonWild = c.n, doneBeforeWild = !!c.done;
      for (let i = 0; i < c.goal - 2; i++) N('catch', { etype: 'Carbon', wild: true }); res.catchtype = c.goal === 8 && ct === 2 && ctNonWild === 2 && !doneBeforeWild && !!c.done;
      c = set('wins15'); for (let i = 0; i < 14; i++) B(true, 'wild'); B(true, 'park'); B(false, 'wild'); const w14 = c.n; for (let i = 0; i < c.goal - 14; i++) B(true, 'wild'); res.wins15 = c.goal === 45 && w14 === 14 && !!c.done;
      c = set('spin8'); for (let i = 0; i < c.goal; i++) N('spin'); res.spin8 = c.goal === 20 && !!c.done;
      c = set('beattype', 'Digital'); for (let i = 0; i < 5; i++) B(true, 'wild', 'common', 'Digital'); B(true, 'wild', 'common', 'Analog'); B(false, 'wild', 'common', 'Digital'); const bt = c.n; for (let i = 0; i < c.goal - 5; i++) B(true, 'wild', 'rare', 'Digital'); res.beattype = c.goal === 18 && bt === 5 && !!c.done;
      c = set('beatrare'); B(true, 'wild', 'uncommon'); B(true, 'wild', 'rare'); B(true, 'park', 'epic'); const br = c.n; for (let i = 0; i < c.goal - 1; i++) B(true, 'wild', 'mythic'); res.beatrare = c.goal === 8 && br === 1 && !!c.done;
      c = set('bando2'); N('bando'); N('spin'); const bd = c.n; for (let i = 0; i < c.goal - 1; i++) N('bando'); res.bando2 = c.goal === 6 && bd === 1 && !!c.done;
      // finished challenges stop counting
      const doneN = c.n; N('bando'); res.capped = c.n === doneN;
      // real gift/trade completion path (applyCompletedTrade): sender's gift result counts for "gift", a two-way trade for "trade"
      const S = __ws.save;
      const mk = id => { const d = JSON.parse(JSON.stringify(S.drones[0])); d.id = id; return d; };
      S.drones.push(mk('d-dc-gift'), mk('d-dc-trade'));
      c = set('gift'); __ws.applyCompletedTrade({ ok: true, tradeId: 'dc-g1', gift: true, give: 'd-dc-gift' }); res.giftReal = !!c.done;
      c = set('trade'); const inc = mk('d-dc-in'); __ws.applyCompletedTrade({ ok: true, tradeId: 'dc-g1', gift: true, give: 'd-dc-gift' }); const dup = c.n;
      __ws.applyCompletedTrade({ ok: true, tradeId: 'dc-t1', give: 'd-dc-trade', receive: inc }); res.tradeReal = dup === 0 && !!c.done;
      // receiving a gift never counts as gifting
      c = set('gift'); __ws.applyCompletedTrade({ ok: true, tradeId: 'dc-g2', gift: true, receive: mk('d-dc-in2') }); res.giftReceivedNo = c.n === 0;
      return res;
    });
    for (const k of ['perfect5', 'streak10', 'gymwin', 'gymbattle', 'field3', 'walk2', 'evolve', 'gift', 'trade', 'catchtype', 'wins15', 'spin8', 'beattype', 'beatrare', 'bando2'])
      wrap(`progress: ${k}`, pr[k] === true, JSON.stringify(pr[k]));
    wrap('progress: finished challenge stops counting', pr.capped);
    wrap('progress: real gift/trade results count once (replayed trade id ignored)', pr.giftReal && pr.tradeReal, JSON.stringify(pr));
    wrap('progress: receiving a gift does not complete "Gift a drone"', pr.giftReceivedNo);

    // ---- 4. dot + button + claim once + 1000 XP flat
    const c = await p.evaluate(() => {
      const st = __ws.daily, S = __ws.save, D = WS_DATA.DAILY_CHALLENGES;
      const btn = document.getElementById('hud-daily'), dot = document.getElementById('hud-daily-dot');
      const total = () => { let t = S.xp; for (let l = 1; l < S.level; l++) t += __ws.xpNeed(l); return t; };
      const out = { btnShown: !btn.classList.contains('hidden') && getComputedStyle(btn).display !== 'none' };
      st.enc = []; st.backlog = [];
      const set = id => { const d = D.pool.find(c => c.id === id); setCur(st, { id, day: st.day, goal: d.goal, n: 0, done: 0, claimed: 0, look: 'b' }); return st.cur; };
      let cur = set('spin8'); __ws.dailyRefreshUi(); out.dotOff = dot.hidden;
      for (let i = 0; i < D.pool.find(c => c.id === 'spin8').goal; i++) __ws.dailyNote('spin'); out.dotOn = !dot.hidden;
      const r0 = btn.getBoundingClientRect(); out.btn = { x: r0.left, y: r0.top, w: r0.width, h: r0.height, vw: innerWidth, vh: innerHeight };
      S.stickTimeUntil = Date.now() + 3600000;   // pt719u: Stick Time on: the 1000 XP reward is doubled to 2000
      const items0 = JSON.stringify(S.items), x0 = total();
      const g1 = __ws.dailyClaim(cur); const x1 = total();
      const g2 = __ws.dailyClaim(cur); const x2 = total();
      S.stickTimeUntil = 0;
      out.claim1 = !!g1 && g1.xp === 2000 && x1 - x0 === 2000 && S.items.props >= JSON.parse(items0).props + 1;
      out.claimTwice = g2 === null && x2 === x1;
      __ws.dailyRefreshUi(); out.dotAfter = dot.hidden;
      // encounter reward: XP + queued encounter, dot stays on until it's flown
      cur = set('wins15'); cur.n = cur.goal; cur.done = Date.now();
      const x3 = total(); const g3 = __ws.dailyClaim(cur); const x4 = total();
      out.enc = !!(g3 && g3.enc && st.enc.length === 1 && x4 - x3 === 1000); __ws.dailyRefreshUi(); out.dotEnc = !dot.hidden;
      out.encObj = g3 && g3.enc;
      // a not-done challenge can't be claimed
      cur = set('spin8'); out.notDone = __ws.dailyClaim(cur) === null;
      return out;
    });
    wrap('floating Daily button shown on the map, bottom-right, inside the screen', c.btnShown && c.btn.x + c.btn.w <= c.btn.vw - 8 && c.btn.y + c.btn.h <= c.btn.vh - 20 && c.btn.x > c.btn.vw / 2 && c.btn.y > c.btn.vh * 0.8, JSON.stringify(c.btn));
    wrap('dot: off while in progress, on when complete', c.dotOff && c.dotOn);
    wrap('pt719u: claim during Stick Time pays 2000 XP (1000 doubled once) + items', c.claim1, JSON.stringify(c));
    wrap('claim works only once', c.claimTwice && c.dotAfter);
    wrap('encounter reward: 1000 XP + queued Robot Lady drone, dot stays on until flown', c.enc && c.dotEnc, JSON.stringify(c.encObj));
    wrap('an unfinished challenge cannot be claimed', c.notDone);

    // ---- 4b. pt719u: Stick Time doubles every XP source exactly once; gym/field wins don't count, wild wins do
    const sx = await p.evaluate(async () => {
      const S = __ws.save, st = __ws.daily, D = WS_DATA.DAILY_CHALLENGES, out = {};
      const total = () => { let t = S.xp; for (let l = 1; l < S.level; l++) t += __ws.xpNeed(l); return t; };
      // keep the pilot far from level-ups / max level so totals are exact
      S.level = 5; S.xp = 0;
      const measure = (stick, fn) => { S.stickTimeUntil = stick ? Date.now() + 3600000 : 0; const a = total(); fn(); return total() - a; };
      const claimDone = () => { const d = D.pool.find(c => c.id === 'spin8'); st.backlog = []; setCur(st, { id: 'spin8', day: st.day, goal: d.goal, n: d.goal, done: Date.now(), claimed: 0, look: 'a' }); __ws.dailyClaim(st.cur); };
      out.claimOff = measure(false, claimDone); out.claimOn = measure(true, claimDone);
      out.gainOff = measure(false, () => __ws.gainXp(20)); out.gainOn = measure(true, () => __ws.gainXp(20));   // Prop-Stop spins pay 20 via gainXp
      // walking milestone XP (boostXp + raw)
      const walk = () => { S.walkXpM = 0; __ws.awardWalkDistance(500); };
      out.walkOff = measure(false, walk); out.walkOn = measure(true, walk);
      // achievements
      out.boostOn = (() => { S.stickTimeUntil = Date.now() + 3600000; return __ws.boostXp(1000); })();
      out.boostOff = (() => { S.stickTimeUntil = 0; return __ws.boostXp(1000); })();
      return out;
    });
    wrap('pt719u: challenge reward 1000 XP without Stick Time, 2000 with it', sx.claimOff === 1000 && sx.claimOn === 2000, JSON.stringify(sx));
    wrap('pt719u: plain gainXp (Prop-Stop 20 XP) doubled once during Stick Time', sx.gainOff === 20 && sx.gainOn === 40, JSON.stringify(sx));
    wrap('pt719u: walking milestone XP doubled once during Stick Time (no double-doubling)', sx.walkOff > 0 && sx.walkOn === sx.walkOff * 2, JSON.stringify(sx));
    wrap('pt719u: boostXp is x2 during Stick Time, x1 otherwise', sx.boostOn === 2000 && sx.boostOff === 1000, JSON.stringify(sx));

    // real wild fight win on a fresh page: XP doubled once during Stick Time; the wild win counts for Wild Ride
    const runRealWild = async stick => {
      const pg = await L.open('&lvl=30'); await w(800);
      await pg.evaluate(HELPER); await pg.bringToFront();
      return pg.evaluate(async stick => {
        const S = __ws.save, st = __ws.daily, D = WS_DATA.DAILY_CHALLENGES;
        const total = () => { let t = S.xp; for (let l = 1; l < S.level; l++) t += __ws.xpNeed(l); return t; };
        const d = D.pool.find(c => c.id === 'wins15');
        setCur(st, { id: 'wins15', day: st.day, goal: d.goal, n: 0, done: 0, claimed: 0, look: 'a' });
        const e = __ws.dailyRollEncounter(Math.random, 10, null);
        st.enc = [{ key: 'smoke-fw', day: st.day, mon: e.mon, rarity: e.rarity, sex: 'm', ivs: [5, 5, 5], lvlOff: 0 }];
        __ws.dailyStartEncounter('smoke-fw');
        for (let i = 0; i < 40 && !(__ws.fight && __ws.fight.enemy); i++) await new Promise(r => setTimeout(r, 150));
        const F = __ws.fight; if (!F) return { err: 'no fight' };
        S.stickTimeUntil = stick ? Date.now() + 3600000 : 0;
        const a = total(); __ws.winFight(); const got = total() - a;
        return { got, n: st.cur.n, type: F.type };
      }, stick);
    };
    const fw = { off: await runRealWild(false), on: await runRealWild(true) };
    await p.bringToFront();
    wrap('pt719u: real wild fight win XP is doubled once during Stick Time', fw.off.got > 0 && fw.on.got === fw.off.got * 2, JSON.stringify(fw));
    wrap('pt719u: a real wild win counts for "Win 15 wild battles"', fw.off.n === 1 && fw.on.n === 1, JSON.stringify(fw));

    // ---- 5. boosted encounter odds
    const o = await p.evaluate(() => {
      let seed = 99; const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
      const run = (lvl, country, n = 20000) => { const t = { common: 0, uncommon: 0, rare: 0, epic: 0, mythic: 0 }, nums = {}; for (let i = 0; i < n; i++) { const e = __ws.dailyRollEncounter(rnd, lvl, country); t[e.rarity]++; nums[e.mon] = (nums[e.mon] || 0) + 1; } return { t, nums }; };
      return { l30: run(30, null), l30us: run(30, 'US'), l30ca: run(30, 'CA'), l12: run(12, null, 4000), l5: run(5, null, 4000), l2: run(2, null, 2000) };
    });
    const T = o.l30.t, n = 20000, pc = k => +(100 * T[k] / n).toFixed(2);
    wrap('Lv.30 odds ≈ Uncommon 45 / Rare 37 / Epic 16.5 / Mythic 1.5 (no Commons)', T.common === 0 && Math.abs(pc('uncommon') - 45) < 2 && Math.abs(pc('rare') - 37) < 2 && Math.abs(pc('epic') - 16.5) < 1.5 && pc('mythic') > 0.8 && pc('mythic') < 2.3, JSON.stringify({ u: pc('uncommon'), r: pc('rare'), e: pc('epic'), m: pc('mythic') }));
    wrap('rare+ share is far above normal wild (17%)', (T.rare + T.epic + T.mythic) / n > 0.5);
    // NWC-EVENT (KEEP: guards that Bleedwing #101 never rolls from Robot Lady's daily drone)
    wrap('Bleedwing #101 never rolls', !o.l30.nums[101] && !o.l30us.nums[101] && !o.l12.nums[101]);
    wrap('region drones: Screagle only in the USA, Flannelbeaver only in Canada, neither with no fix', !o.l30.nums[102] && !o.l30.nums[103] && o.l30us.nums[102] > 0 && !o.l30us.nums[103] && o.l30ca.nums[103] > 0 && !o.l30ca.nums[102], JSON.stringify({ us102: o.l30us.nums[102], ca103: o.l30ca.nums[103] }));
    wrap('level gates: Lv.12 no Epic/Mythic, Lv.5 only Uncommon, Lv.2 falls back to Common', o.l12.t.epic === 0 && o.l12.t.mythic === 0 && o.l12.t.rare > 0 && o.l5.t.rare === 0 && o.l5.t.epic === 0 && o.l5.t.uncommon === 4000 && o.l2.t.common === 2000, JSON.stringify({ l12: o.l12.t, l5: o.l5.t, l2: o.l2.t }));

    // ---- 6. encounter fight: starts a wild fight, beating it removes it from the queue (persists across reload before that)
    const f = await p.evaluate(async () => {
      const st = __ws.daily, enc = st.enc[0];
      const S = __ws.save; S.drones.forEach(d => { d.hp = 99999; }); S.drones.forEach(d => __ws.applyRepair && 0);
      const started = __ws.dailyStartEncounter(enc.key);
      for (let i = 0; i < 40 && !(__ws.fight && __ws.fight.enemy); i++) await new Promise(r => setTimeout(r, 150));
      const F = __ws.fight;
      const out = { started, inFight: !!F, isDaily: !!(F && F.spawn && F.spawn.dailyEnc === enc.key), mon: F && F.enemy && F.enemy.mon, encMon: enc.mon, type: F && F.type };
      if (F) { __ws.winFight(); }
      out.removed = st.enc.length === 0;
      return out;
    });
    wrap('Fly it: starts a wild fight against Robot Lady\'s drone', f.started && f.inFight && f.isDaily && f.mon === f.encMon && f.type === 'wild', JSON.stringify(f));
    wrap('beating it removes the encounter from the queue', f.removed);
    await p.evaluate(() => { try { __ws.closeAll(); } catch (e) {} });

    // ---- 7. cutscene: Robot Lady art, take it pays once; save round trip keeps daily state
    const cs = await p.evaluate(async () => {
      const st = __ws.daily, D = WS_DATA.DAILY_CHALLENGES;
      const d = D.pool.find(c => c.id === 'perfect5');
      setCur(st, { id: 'perfect5', day: st.day, goal: 5, n: 5, done: Date.now(), claimed: 0, look: 'c' });
      const el = __ws.openRobotLadyCutscene(st.cur);
      const img = el && el.querySelector('.dc-cut-lady');
      await new Promise(r => setTimeout(r, 400));
      const ok = img && img.complete && img.naturalWidth > 0 && /robot_lady_c\.webp/.test(img.src);
      const chips = el ? el.querySelectorAll('.dc-cut-chip').length : 0;
      const take = el.querySelector('#dc-cut-take'); take.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); take.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); take.click();
      await new Promise(r => setTimeout(r, 300));
      const claimed = !!st.cur.claimed, gone = !document.querySelector('.dc-cut');
      const again = __ws.openRobotLadyCutscene(st.cur);
      const rt = __ws.normalizeSave(JSON.parse(JSON.stringify(__ws.save)));
      return { ok, chips, claimed, gone, again: again === null, rt: !!(rt.daily && rt.daily.cur && rt.daily.cur.id === 'perfect5' && rt.daily.cur.claimed), expChips: 1 + Object.keys(d.reward.items || {}).length };
    });
    wrap('cutscene shows Robot Lady art and the reward chips', cs.ok && cs.chips === cs.expChips, JSON.stringify(cs));
    wrap('cutscene Take it claims; a claimed challenge cannot reopen the cutscene', cs.claimed && cs.gone && cs.again);
    wrap('save round trip (normalizeSave) keeps the daily state', cs.rt);

    // ---- 8. old save with no daily field loads fine and gets a challenge
    const p2 = await L.open('&lvl=8&seedlegacy=0');
    const old = await p2.evaluate(() => { delete __ws.save.daily; const c = __ws.dailyEnsure(); return !!(c && __ws.daily.cur); });
    wrap('a save without daily data gets a challenge (no errors)', old);

    // ---- 9. pt721u: 3 daily challenges a day
    const m = await p.evaluate(() => {
      const st = __ws.daily, S = __ws.save, D = WS_DATA.DAILY_CHALLENGES, out = {};
      const now = Date.now();
      st.backlog = []; st.cur = null; st.curs = []; st.day = ''; __ws.dailyEnsure(now);
      out.three = st.curs.length === 3 && new Set(st.curs.map(e => e.id)).size === 3 && st.cur === st.curs[0];
      out.ids = st.curs.map(e => e.id);
      const snap = JSON.stringify(st.curs);
      __ws.dailyEnsure(now); __ws.dailyEnsure(now);
      out.stable = JSON.stringify(st.curs) === snap;
      // deterministic across reloads: fresh pick for many days, 3 distinct each, all 20 used, gym/field still appear
      let dup = 0, notThree = 0, repeatsPrev = 0; const seen = {}, sets = {};
      let prev = [];
      for (let i = 0; i < 400; i++) {
        const day = __ws.dcDayKey(Date.UTC(2027, 2, 1, 12) + i * 86400000);
        const a = __ws.dcPickMany(day, prev).map(e => e.id), b = __ws.dcPickMany(day, prev).map(e => e.id);
        if (a.join() !== b.join()) dup += 100;
        if (a.length !== 3) notThree++;
        if (new Set(a).size !== a.length) dup++;
        repeatsPrev += a.filter(id => prev.includes(id)).length;
        a.forEach(id => seen[id] = 1); sets[a.slice().sort().join()] = 1;
        prev = a;
      }
      out.dup = dup; out.notThree = notThree; out.repeatsPrev = repeatsPrev; out.kinds = Object.keys(seen).length; out.sets = Object.keys(sets).length;
      out.newPicked = ['catchwild3', 'perfect10', 'teardown3', 'repair2', 'item3'].every(id => seen[id]);
      out.oldKept = D.pool.slice(0, 15).every(c => seen[c.id]);
      // each tracks separately: give today 3 known challenges
      const mk = (id, type) => { const d = D.pool.find(c => c.id === id); return { id, day: st.day, goal: d.goal, n: 0, done: 0, claimed: 0, look: 'a', type }; };
      st.curs = [mk('spin8'), mk('catchwild3'), mk('wins15')]; st.cur = st.curs[0];
      __ws.dailyNote('spin'); __ws.dailyNote('spin');
      __ws.dailyNote('catch', { etype: 'LiPo', wild: true });
      out.separate = st.curs[0].n === 2 && st.curs[1].n === 1 && st.curs[2].n === 0;
      // each claims and rewards separately
      const total = () => { let t = S.xp; for (let l = 1; l < S.level; l++) t += __ws.xpNeed(l); return t; };
      S.level = 5; S.xp = 0; S.stickTimeUntil = 0;
      st.curs[1].n = st.curs[1].goal; st.curs[1].done = Date.now();
      __ws.dailyRefreshUi();
      const dot = document.getElementById('hud-daily-dot');
      out.dotOn = !dot.hidden;
      const x0 = total(); const g = __ws.dailyClaim(st.curs[1]); const x1 = total();
      out.claimOne = !!g && x1 - x0 === 1000 && !!st.curs[1].claimed && !st.curs[0].claimed && !st.curs[2].claimed && st.curs[0].n === 2;
      out.claimAgain = __ws.dailyClaim(st.curs[1]) === null;
      __ws.dailyRefreshUi(); out.dotOffAfter = dot.hidden;
      // progress continues on the others after one is claimed
      __ws.dailyNote('spin'); out.afterClaim = st.curs[0].n === 3;
      // midnight: finished-unclaimed ones of the 3 carry to the backlog, unfinished are replaced, 3 new distinct ones
      st.curs[0].n = st.curs[0].goal; st.curs[0].done = Date.now();
      const oldIds = st.curs.map(e => e.id);
      st.backlog = [];
      const mid = __ws.dcNextMidnight(now);
      __ws.dailyEnsure(mid + 1000);
      out.rollover = st.curs.length === 3 && new Set(st.curs.map(e => e.id)).size === 3 && st.backlog.length === 1 && st.backlog[0].id === 'spin8'
        && st.curs.every(e => !oldIds.includes(e.id));
      out.rollDetail = { curs: st.curs.map(e => e.id), backlog: st.backlog.map(e => e.id), oldIds };
      // a save from the 1-a-day version (st.cur only, same day) keeps its challenge and progress and gets 2 more
      st.backlog = []; st.day = __ws.dcDayKey(now); st.curs = undefined; delete st.curs;
      st.cur = { id: 'walk2', day: st.day, goal: 3219, n: 1200, done: 0, claimed: 0, look: 'b' };
      __ws.dailyEnsure(now);
      out.migrate = st.curs.length === 3 && st.curs[0].id === 'walk2' && st.curs[0].n === 1200 && new Set(st.curs.map(e => e.id)).size === 3;
      // UI shows all 3
      __ws.openChallenges();
      out.cards = document.querySelectorAll('#dc-pad .dc-section[data-section="daily"] .dc-card').length;
      __ws.closeAll();
      return out;
    });
    wrap('pt721u: 3 distinct challenges are assigned for today', m.three, JSON.stringify(m.ids));
    wrap('pt721u: today\'s 3 stay the same on repeated checks', m.stable);
    wrap('pt721u: 3 per day, deterministic, never duplicated within a day (400 days)', m.dup === 0 && m.notThree === 0, JSON.stringify(m));
    wrap('pt721u: none of yesterday\'s 3 come back the next day', m.repeatsPrev === 0, JSON.stringify({ repeatsPrev: m.repeatsPrev }));
    wrap('pt721u: every eligible challenge gets picked, including all 5 new ones, in many different sets', m.newPicked && m.kinds === 17 && m.sets > 50, JSON.stringify({ kinds: m.kinds, sets: m.sets }));
    wrap('pt721u: each of the 3 tracks its own progress', m.separate, JSON.stringify(m));
    wrap('pt721u: each of the 3 claims and pays separately, once', m.claimOne && m.claimAgain && m.dotOn && m.dotOffAfter, JSON.stringify(m));
    wrap('pt721u: the other challenges keep counting after one is claimed', m.afterClaim);
    wrap('pt721u: midnight: unclaimed finished ones carry over, 3 new ones replace the day', m.rollover, JSON.stringify(m.rollDetail));
    wrap('pt721u: a 1-a-day save keeps today\'s challenge and progress, plus 2 more', m.migrate, JSON.stringify(m));
    wrap('pt721u: the Challenges screen shows all 3 cards', m.cards === 3, String(m.cards));

    // ---- 10. pt721u: the 5 new challenges, wild-only counting, Stick Time chips
    const nw = await p.evaluate(() => {
      const D = WS_DATA.DAILY_CHALLENGES, st = __ws.daily, S = __ws.save, res = {};
      const mk = id => { const d = D.pool.find(c => c.id === id); return { id, day: st.day, goal: d.goal, n: 0, done: 0, claimed: 0, look: 'a' }; };
      const set = id => { const e = mk(id); st.curs = [e]; st.cur = e; return e; };
      const N = (k, i) => __ws.dailyNote(k, i);
      const B = (win, type, rarity, etype) => N('battle', { win, type, rarity, etype });
      let c;
      c = set('catchwild3'); N('catch', { etype: 'LiPo', wild: true }); N('catch', { etype: 'Carbon', wild: true });
      for (const src of ['boss', 'park', 'bando', 'raid', 'gift', 'egg', undefined]) N('catch', { etype: 'Carbon', wild: false, source: src });
      N('catch', { etype: 'Analog' });
      const cw = c.n; for (let i = 0; i < c.goal - 2; i++) N('catch', { etype: 'Digital', wild: true }); res.catchwild3 = c.goal === 12 && cw === 2 && !!c.done;
      c = set('perfect10'); for (let i = 0; i < 5; i++) N('hit', { tier: 'perfect', type: 'wild' }); N('hit', { tier: 'full', type: 'wild' });
      N('hit', { tier: 'perfect', type: 'boss' }); N('hit', { tier: 'perfect', type: 'park' }); N('hit', { tier: 'perfect', type: 'bando' });
      const ph = c.n; for (let i = 0; i < c.goal - 5; i++) N('hit', { tier: 'perfect', type: 'wild' }); res.perfect10 = c.goal === 35 && ph === 5 && !!c.done;
      c = set('teardown3'); N('teardown'); N('teardown'); N('spin'); const td = c.n; for (let i = 0; i < c.goal - 2; i++) N('teardown'); res.teardown3 = c.goal === 12 && td === 2 && !!c.done;
      c = set('repair2'); __ws.applyRepair; N('repair'); const rp = c.n; for (let i = 0; i < c.goal - 1; i++) N('repair'); res.repair2 = c.goal === 8 && rp === 1 && !!c.done;
      c = set('item3'); N('item'); N('item'); N('repair'); const it = c.n; for (let i = 0; i < c.goal - 2; i++) N('item'); res.item3 = c.goal === 10 && it === 2 && !!c.done;
      // real repair path
      c = set('repair2');
      const d = S.drones[0]; S.items.lipo = (S.items.lipo || 0) + 3; S.items.glue = (S.items.glue || 0) + 3;
      const hurt = () => { d.hp = 0; };
      hurt(); const r1 = __ws.applyRepair(d, 'glue'); const n1 = c.n;
      const r2 = __ws.applyRepair(d, 'glue');   // already full? glue heals half; try again
      res.repairReal = r1 === true && n1 === 1;
      res.repairDetail = { r1, n1, r2, n2: c.n };
      // Stick Time chips
      const chip = () => { __ws.closeAll(); __ws.openChallenges(); const t = [...document.querySelectorAll('[data-section="daily"] .dc-card .ach-xp')].map(x => x.textContent); __ws.closeAll(); return t; };
      st.curs = [mk('spin8'), mk('bando2'), mk('wins15')]; st.cur = st.curs[0];
      S.stickTimeUntil = 0; res.chipsOff = chip();
      S.stickTimeUntil = Date.now() + 3600000; res.chipsOn = chip();
      // cutscene chip
      st.curs[0].n = st.curs[0].goal; st.curs[0].done = Date.now();
      const cut = () => { const el = __ws.openRobotLadyCutscene(st.curs[0]); const t = el.querySelector('.dc-cut-chip.xp').textContent; __ws.closeLayerEl ? 0 : 0; el.remove(); return t; };
      res.cutOn = cut(); S.stickTimeUntil = 0; res.cutOff = cut();
      return res;
    });
    for (const k of ['catchwild3', 'perfect10', 'teardown3', 'repair2', 'item3']) wrap('pt721u: new challenge progress: ' + k, nw[k] === true, JSON.stringify(nw[k]));
    wrap('pt721u: a real repair (applyRepair) counts for Tune Up', nw.repairReal, JSON.stringify(nw.repairDetail));
    wrap('pt721u: reward chips show +1,000 XP normally and +2,000 XP during Stick Time', nw.chipsOff.every(t => /\+1,000 XP/.test(t)) && nw.chipsOff.length === 3 && nw.chipsOn.every(t => /\+2,000 XP/.test(t)), JSON.stringify({ off: nw.chipsOff, on: nw.chipsOn }));
    wrap('pt721u: cutscene XP chip shows the doubled amount during Stick Time', /\+2,000/.test(nw.cutOn) && /\+1,000/.test(nw.cutOff), JSON.stringify({ on: nw.cutOn, off: nw.cutOff }));
    // ---- pt728u: claiming re-renders right away (no exit + reopen): the claimed card's orange claim button goes,
    // and the orange dot on the Challenges button clears only once nothing claimable (and no waiting drone) is left.
    const claimRefresh = await p.evaluate(async () => {
      const nap = ms => new Promise(r => setTimeout(r, ms));
      const st = __ws.daily, D = WS_DATA.DAILY_CHALLENGES, S = __ws.save;
      const mk = (id, done, day) => { const d = D.pool.find(c => c.id === id); return { id, day: day || st.day, goal: d.goal, n: done ? d.goal : 0, done: done ? Date.now() : 0, claimed: 0, look: 'a' }; };
      const dot = () => !document.getElementById('hud-daily-dot').hidden;
      const claims = () => [...document.querySelectorAll('#dc-pad .dc-claim')].map(b => b.dataset.claim);
      const cardState = ref => { const c = [...document.querySelectorAll('#dc-pad .dc-card')].find(c => c.dataset.dc === ref); return c ? [...c.classList].filter(x => x !== 'dc-card').join(',') : 'missing'; };
      const claimVia = async ref => {
        const b = [...document.querySelectorAll('#dc-pad .dc-claim')].find(b => b.dataset.claim === ref);
        if (!b) return false;
        b.click(); await nap(700);
        const t = document.querySelector('#dc-cut-take'); if (!t) return false;
        t.click(); await nap(1000);
        return !document.querySelector('#dc-cut');
      };
      const keepStick = S.stickTimeUntil; S.stickTimeUntil = 0;
      const out = {};
      // 3 per day: two of today's three are done and claimable
      st.backlog = []; st.enc = []; st.curs = [mk('spin8', true), mk('perfect5', true), mk('wins15', false)]; st.cur = st.curs[0];
      __ws.closeAll(); __ws.dailyRefreshUi(); __ws.openChallenges(); await nap(400);
      const day = st.day;
      out.start = { claims: claims(), dot: dot() };
      out.took1 = await claimVia(day + '|spin8');
      out.after1 = { claimed: !!st.curs[0].claimed, claims: claims(), card: cardState(day + '|spin8'), dot: dot(), screenOpen: !!document.getElementById('dc-pad') };
      out.took2 = await claimVia(day + '|perfect5');
      out.after2 = { claimed: !!st.curs[1].claimed, claims: claims(), card: cardState(day + '|perfect5'), dot: dot(), enc: st.enc.length };
      // last claimable one rewards a drone encounter: dot stays on for the waiting drone (existing rule)
      st.backlog = []; st.enc = []; st.curs = [mk('wins15', true), mk('spin8', false), mk('perfect5', false)]; st.cur = st.curs[0];
      __ws.closeAll(); __ws.dailyRefreshUi(); __ws.openChallenges(); await nap(400);
      out.tookEnc = await claimVia(day + '|wins15');
      out.afterEnc = { claims: claims(), dot: dot(), enc: st.enc.length };
      // legacy 1-per-day save (no st.curs): today's challenge + an older backlog one, both claimable
      st.enc = []; delete st.curs; st.cur = mk('spin8', true); st.backlog = [mk('perfect5', true, '2026-12-11')];
      __ws.closeAll(); __ws.dailyRefreshUi(); __ws.openChallenges(); await nap(400);
      out.legacyStart = { claims: claims(), dot: dot() };
      out.tookL1 = await claimVia(day + '|spin8');
      out.legacyAfter1 = { claimed: !!st.cur.claimed, claims: claims(), dot: dot() };
      out.tookL2 = await claimVia('2026-12-11|perfect5');
      out.legacyAfter2 = { claims: claims(), dot: dot(), backlog: st.backlog.length };
      S.stickTimeUntil = keepStick;
      __ws.closeAll();
      return out;
    });
    const cr = claimRefresh;
    wrap('pt728u: 3/day, right after claiming one of two claimable (no reopen): its claim button is gone, its card shows claimed, the other claim button stays, dot stays on',
      cr.start.claims.length === 2 && cr.start.dot && cr.took1 && cr.after1.claimed && cr.after1.screenOpen && cr.after1.claims.length === 1 && /perfect5$/.test(cr.after1.claims[0]) && cr.after1.card === 'claimed' && cr.after1.dot, JSON.stringify(cr));
    wrap('pt728u: 3/day, right after claiming the last claimable one (no reopen): no claim buttons left and the dot clears',
      cr.took2 && cr.after2.claimed && cr.after2.claims.length === 0 && cr.after2.card === 'claimed' && cr.after2.enc === 0 && !cr.after2.dot, JSON.stringify(cr.after2));
    wrap('pt728u: last claim that sends a Robot Lady drone: claim button gone right away, dot stays for the waiting drone',
      cr.tookEnc && cr.afterEnc.claims.length === 0 && cr.afterEnc.enc === 1 && cr.afterEnc.dot, JSON.stringify(cr.afterEnc));
    wrap('pt728u: legacy 1/day carry-over, right after claiming today\'s (no reopen): its button gone, backlog claim button stays, dot stays',
      cr.legacyStart.claims.length === 2 && cr.tookL1 && cr.legacyAfter1.claimed && cr.legacyAfter1.claims.length === 1 && /perfect5$/.test(cr.legacyAfter1.claims[0]) && cr.legacyAfter1.dot, JSON.stringify({ s: cr.legacyStart, a: cr.legacyAfter1 }));
    wrap('pt728u: legacy 1/day carry-over, right after claiming the backlog one (no reopen): no claim buttons, backlog empty, dot clears',
      cr.tookL2 && cr.legacyAfter2.claims.length === 0 && cr.legacyAfter2.backlog === 0 && !cr.legacyAfter2.dot, JSON.stringify(cr.legacyAfter2));
    wrap('no page errors', L.errs.length === 0, L.errs.join(' | '));
  } catch (e) { wrap('smoke ran without throwing', false, e && e.stack); }
  await L.close();
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
  process.exit(fails ? 1 : 0);
})();
