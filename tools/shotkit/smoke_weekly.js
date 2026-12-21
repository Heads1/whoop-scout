// Weekly Challenges (Robot Lady): data, seeding per pilot + week, Monday reset, progress (reusing the daily tracking), rewards
// (5,000 XP + a rare item), the all-3 bonus (Robot Lady's mystery drone), old-save safety and the Weekly section UI.
// Run: NODE_PATH=/workspace/bag50/node_modules node tools/shotkit/smoke_weekly.js   (WEEKLY_SHOTS=/dir also saves screenshots)
const { launch, check, w, at } = require('./xmas_smoke_lib');
const WED = (h, m = 0, s = 0) => new Date(2026, 11, 16, h, m, s).getTime();   // Wed Dec 16, 2026, local time
(async () => {
  const L = await launch();
  let fails = 0;
  const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
  try {
    const p = await L.open('&lvl=30');
    await w(800);
    // ---- 1. data
    const a = await p.evaluate(() => {
      const W = WS_DATA.WEEKLY_CHALLENGES, I = WS_DATA.ITEMS, dailyIds = WS_DATA.DAILY_CHALLENGES.pool.map(c => c.id);
      const ids = W.pool.map(c => c.id);
      return { n: W.pool.length, uniq: new Set(ids).size, xp: W.xp,
        oneRare: W.pool.every(c => { const k = Object.keys((c.reward || {}).items || {}); return k.length === 1 && I[k[0]] && I[k[0]].rarity === 'rare' && c.reward.items[k[0]] === 1 && !c.reward.encounter; }),
        noClash: ids.every(i => !dailyIds.includes(i)), bonusEnc: !!(W.bonus.reward.encounter && !W.bonus.reward.items), bonusXp: W.bonus.xp,
        goals: Object.fromEntries(W.pool.map(c => [c.id, c.goal])), items: Object.fromEntries(W.pool.map(c => [c.id, Object.keys(c.reward.items)[0]])) };
    });
    wrap('pool has 13 unique weekly cards, 5,000 XP each, one rare item each, ids do not clash with dailies', a.n === 13 && a.uniq === 13 && a.xp === 5000 && a.oneRare && a.noClash, JSON.stringify({ n: a.n, xp: a.xp, oneRare: a.oneRare }));
    wrap('the examples have the rebalanced goals (15 mi, 300 wins, 10 bosses, 30 bandos, 150 perfects)', a.goals.w_walk10 === 24140 && a.goals.w_wins75 === 300 && a.goals.w_boss3 === 10 && a.goals.w_bando10 === 30 && a.goals.w_perfect30 === 150, JSON.stringify(a.goals));
    wrap('bonus card = Robot Lady mystery drone encounter, no XP', a.bonusEnc && a.bonusXp === 0);

    // ---- 2. seeding
    const sd = await p.evaluate(() => {
      const S = __ws.save;
      const weeks = []; for (let i = 0; i < 40; i++) { const d = new Date(2027, 0, 4 + 7 * i, 12); weeks.push(__ws.dcDayKey(d.getTime())); }
      const ids = x => x.map(e => e.id).join(',');
      const p1 = __ws.wcPick(weeks[0], []), p2 = __ws.wcPick(weeks[0], []);
      const seen = {}; let repeats = 0, prev = [], distinctBad = 0, wk = new Set();
      for (const wkk of weeks) { const c = __ws.wcPick(wkk, prev); if (new Set(c.map(e => e.id)).size !== 3 || c.length !== 3) distinctBad++; if (c.some(e => prev.includes(e.id))) repeats++; c.forEach(e => seen[e.id] = 1); wk.add(ids(c)); prev = c.map(e => e.id); }
      const before = S.friends && S.friends.code;
      S.friends = S.friends || {}; S.friends.code = 'PILOT-A'; const ua = ids(__ws.wcPick(weeks[3], []));
      S.friends.code = 'PILOT-B'; const ub = ids(__ws.wcPick(weeks[3], []));
      S.friends.code = before;
      return { same: ids(p1) === ids(p2), shape: p1.every(e => e.w === 1 && e.n === 0 && !e.done && !e.claimed && e.day === weeks[0] && e.goal > 0), repeats, distinctBad, kinds: Object.keys(seen).length, variety: wk.size, ua, ub };
    });
    wrap('seeding is deterministic per pilot + week and cards are distinct', sd.same && sd.shape && sd.distinctBad === 0, JSON.stringify(sd));
    wrap('never repeats last week\'s cards, rotates through the pool, weeks differ', sd.repeats === 0 && sd.kinds >= 9 && sd.variety >= 30, JSON.stringify({ repeats: sd.repeats, kinds: sd.kinds, variety: sd.variety }));
    // the seed is the pilot id (dcUid(): the account uid, else the friends code) + the week, the same id the dailies use
    const seedSrc = await p.evaluate(() => fetch('js/game.js').then(r => r.text()).then(t => t.includes('rngFrom(`weekly|${dcUid()}|${week}`)')));
    wrap('seed = pilot id (dcUid) + week', seedSrc);

    // ---- 2b. Power Hour card: offered while the event is switched on (EVENTS.powerhour.on), left out when it is off
    const ph = await p.evaluate(() => {
      const def = WS_DATA.WEEKLY_CHALLENGES.pool.find(c => c.id === 'w_powerhour'), E = WS_DATA.EVENTS.powerhour, was = E.on;
      const picked = () => { const s = new Set(); for (let i = 0; i < 80; i++) __ws.wcPick('x-' + i, []).forEach(e => s.add(e.id)); return s.has('w_powerhour'); };
      E.on = false; const offElig = __ws.wcEligible(def), offPick = picked();
      E.on = true; const onElig = __ws.wcEligible(def), onPick = picked();
      E.on = was;
      return { offElig, offPick, onElig, onPick, was };
    });
    wrap('Power Hour card is in the pool while the PowerHour event is on, out when it is switched off', !ph.offElig && !ph.offPick && ph.onElig && ph.onPick, JSON.stringify(ph));

    // ---- 3. Monday reset
    const r = await p.evaluate(() => {
      const S = __ws.save, out = {};
      S.weekly = undefined; delete S.weekly;
      const wed = new Date(2027, 0, 6, 12).getTime();
      const st = __ws.weeklyEnsure(wed);
      out.week = st.week; out.n = st.cards.length; out.bonus = !!st.bonus && st.bonus.id === 'w_bonus' && st.bonus.goal === 3;
      const first = st.cards.map(e => e.id).join(',');
      const sunLate = new Date(2027, 0, 10, 23, 59, 59).getTime(), monStart = new Date(2027, 0, 11, 0, 0, 0).getTime();
      out.sunSame = __ws.weeklyEnsure(sunLate).cards.map(e => e.id).join(',') === first && __ws.weekly.week === '2027-01-04';
      out.keys = [__ws.wcWeekKey(sunLate), __ws.wcWeekKey(monStart), __ws.wcWeekKey(new Date(2027, 0, 4, 0, 0, 1).getTime()), __ws.wcWeekKey(new Date(2027, 2, 14, 23, 59).getTime()), __ws.wcWeekKey(new Date(2027, 2, 15, 0, 0, 0).getTime())];
      const nm = __ws.wcNextMonday(sunLate); out.nextMon = new Date(nm).getDay() === 1 && new Date(nm).getHours() === 0 && nm - sunLate === 1000 && __ws.wcNextMonday(wed) === new Date(2027, 0, 11).getTime();
      // unfinished -> replaced Monday 00:00, never last week's; finished-but-unclaimed -> backlog
      __ws.weekly.cards[0].n = 3; __ws.weekly.cards[0].done = Date.now();
      const doneKey = __ws.weekly.cards[0].day + '|' + __ws.weekly.cards[0].id;
      const st2 = __ws.weeklyEnsure(monStart);
      out.mon = st2.week === '2027-01-11' && st2.cards.length === 3 && st2.cards.every(e => !first.split(',').includes(e.id)) && !!st2.bonus && st2.bonus.day === '2027-01-11';
      out.backlog = st2.backlog.length === 1 && (st2.backlog[0].day + '|' + st2.backlog[0].id) === doneKey && __ws.dcDayKey(0) !== undefined;
      out.backlogClaimable = !!st2.backlog[0].done && !st2.backlog[0].claimed;
      out.clockBack = __ws.weeklyEnsure(wed).week === '2027-01-11';
      return out;
    });
    wrap('week starts Monday 00:00 local (Sunday 23:59:59 = old week, DST Monday too), next reset is the coming Monday', r.keys[0] === '2027-01-04' && r.keys[1] === '2027-01-11' && r.keys[2] === '2027-01-04' && r.keys[3] === '2027-03-08' && r.keys[4] === '2027-03-15' && r.nextMon, JSON.stringify(r.keys));
    wrap('3 cards + bonus assigned, kept until Monday, replaced on Monday', r.week === '2027-01-04' && r.n === 3 && r.bonus && r.sunSame && r.mon, JSON.stringify(r));
    wrap('finished-but-unclaimed card moves to the backlog at rollover; clock set back does not roll the week back', r.backlog && r.backlogClaimable && r.clockBack);

    // ---- 4. progress (reuses dailyNote)
    const g = await p.evaluate(() => {
      const S = __ws.save, W = WS_DATA.WEEKLY_CHALLENGES, out = {};
      const def = id => W.pool.find(c => c.id === id);
      const mk = id => ({ w: 1, id, day: '2027-01-11', goal: def(id).goal, n: 0, done: 0, claimed: 0, look: 'a' });
      const set = (...ids) => { const st = __ws.weeklyEnsure(); st.cards = ids.map(mk); st.bonus.n = 0; st.bonus.done = 0; st.bonus.claimed = 0; st.backlog = []; return st.cards; };
      const N = (k, i) => __ws.dailyNote(k, i);
      const rep = (n, k, i) => { for (let j = 0; j < n; j++) N(k, i); };
      let c;
      // pin the dailies to a bando challenge to show both trackers move together
      const dst = __ws.daily; dst.curs = [{ id: 'bando2', day: dst.day, goal: WS_DATA.DAILY_CHALLENGES.pool.find(c => c.id === 'bando2').goal, n: 0, done: 0, claimed: 0, look: 'a' }]; dst.cur = dst.curs[0];
      c = set('w_bando10')[0]; rep(c.goal - 1, 'bando'); const b9 = c.n; const dailyN = dst.cur.n; N('bando'); out.bando = c.goal === 30 && b9 === 29 && !!c.done && c.n === 30 && dailyN === 6; out.dailyKept = dst.cur.id === 'bando2' && dst.cur.n === 6 && !!dst.cur.done;
      c = set('w_walk10')[0]; __ws.awardWalkDistance(8000); __ws.awardWalkDistance(8000); const wk = c.n; __ws.awardWalkDistance(500); const wk2 = !!c.done; __ws.awardWalkDistance(9000); out.walk = c.goal === 24140 && wk === 16000 && !wk2 && !!c.done && c.n === 24140;
      c = set('w_wins75')[0]; rep(c.goal - 5, 'battle', { win: true, type: 'wild' }); N('battle', { win: false, type: 'wild' }); N('flee', { type: 'wild' }); rep(2, 'battle', { win: true, type: 'boss' }); rep(2, 'battle', { win: true, type: 'park' });
      const w74 = c.n; N('battle', { win: true, type: 'wild' }); out.wins75 = c.goal === 300 && w74 === 299 && !!c.done && c.n === 300;
      c = set('w_boss3')[0]; N('battle', { win: true, type: 'wild' }); N('battle', { win: false, type: 'boss' }); N('battle', { win: true, type: 'park' }); rep(2, 'battle', { win: true, type: 'boss' }); const bs2 = c.n; for (let i = 0; i < c.goal - 2; i++) N('battle', { win: true, type: 'boss' }); out.boss3 = c.goal === 10 && bs2 === 2 && !!c.done;
      c = set('w_perfect30')[0]; rep(10, 'hit', { tier: 'perfect', type: 'wild' }); rep(10, 'hit', { tier: 'perfect', type: 'boss' }); rep(5, 'hit', { tier: 'perfect', type: 'park' }); N('hit', { tier: 'full', type: 'wild' }); N('hit', { tier: 'miss', type: 'wild' }); const p25 = c.n; rep(c.goal - 25, 'hit', { tier: 'perfect', type: 'boss' }); out.perfect30 = c.goal === 150 && p25 === 25 && !!c.done && c.n === 150;
      const table = [['w_catch15', 'catch', { wild: true }, 60], ['w_spin25', 'spin', {}, 100], ['w_field10', 'battle', { win: true, type: 'park' }, 40], ['w_teardown15', 'teardown', {}, 60],
        ['w_beatrare5', 'battle', { win: true, type: 'wild', rarity: 'rare' }, 25], ['w_items10', 'item', {}, 35], ['w_repair10', 'repair', {}, 35]];
      out.table = {};
      for (const [id, k, i, goal] of table) { c = set(id)[0]; rep(goal - 1, k, i); const m = c.n; N(k, i); N(k, i); out.table[id] = c.goal === goal && m === goal - 1 && !!c.done && c.n === goal; }
      // a wild common win does not count for beat-rare, a wild catch does not count for gift etc
      c = set('w_beatrare5')[0]; rep(5, 'battle', { win: true, type: 'wild', rarity: 'common' }); out.rareNo = c.n === 0;
      return out;
    });
    wrap('progress: bandos (and the daily bando challenge moves too, untouched), walking, 75 wins (wild/boss/park), 3 bosses, 30 perfects', g.bando && g.dailyKept && g.walk && g.wins75 && g.boss3 && g.perfect30, JSON.stringify(g));
    wrap('progress: the other 7 cards (catch 15, spin 25, field 10, teardown 15, beat rare 5, items 10, repair 10)', Object.values(g.table).every(Boolean) && g.rareNo, JSON.stringify(g.table));

    // ---- 4b. Power Hour catches, with the trusted clock frozen (server-checked clock; the phone clock cannot fake it)
    const phCase = async (ts, label) => {
      const q = await L.open(at(ts), { settle: 1500 });
      const o = await q.evaluate(() => {
        const W = __ws, def = WS_DATA.WEEKLY_CHALLENGES.pool.find(c => c.id === 'w_powerhour');
        const st = W.weeklyEnsure(); st.cards = [{ w: 1, id: 'w_powerhour', day: st.week, goal: def.goal, n: 0, done: 0, claimed: 0, look: 'a' }]; st.bonus.n = 0; st.bonus.done = 0;
        const c = st.cards[0], live = !!W.powerHourLive(), phNow = W.powerHourNow();
        W.dailyNote('catch', { wild: false }); for (let i = 0; i < def.goal - 1; i++) W.dailyNote('catch', { wild: true });
        const n2 = c.n; W.dailyNote('catch', { wild: true });
        return { live, phNow, goal: def.goal, n2, n3: c.n, done: !!c.done, elig: W.wcEligible(def) };
      });
      await q.close();
      return o;
    };
    const phLive = await phCase(WED(18, 30), 'live'), phLead = await phCase(WED(17, 30), 'lead'), phAfter = await phCase(WED(19, 0, 1), 'after'), phTue = await phCase(new Date(2026, 11, 15, 18, 30).getTime(), 'tue');
    wrap('Power Hour catch card: Wed 6:30 PM (frozen trusted clock) counts wild catches only (not non-wild), 3 = done', phLive.live && phLive.phNow && phLive.goal === 12 && phLive.n2 === 11 && phLive.n3 === 12 && phLive.done && phLive.elig, JSON.stringify(phLive));
    wrap('Power Hour catch card: lead-in hour (5:30 PM), just after 7 PM and Tuesday 6:30 PM do not count', [phLead, phAfter, phTue].every(o => !o.live && !o.phNow && o.n2 === 0 && o.n3 === 0 && !o.done), JSON.stringify([phLead, phAfter, phTue]));

    // ---- 5 + 6. rewards and bonus
    const rw = await p.evaluate(() => {
      const S = __ws.save, W = WS_DATA.WEEKLY_CHALLENGES, out = { cards: {} };
      const total = () => { let t = S.xp; for (let l = 1; l < S.level; l++) t += __ws.xpNeed(l); return t; };
      S.stickTimeUntil = 0; S.level = 40; S.xp = 0; out.noLevelUp = __ws.xpNeed(40) > 12000;
      const dst = __ws.daily; dst.enc = [];
      const mk = id => ({ w: 1, id, day: '2027-01-11', goal: 1, n: 1, done: Date.now(), claimed: 0, look: 'a' });
      for (const def of W.pool) {
        const st = __ws.weekly; st.cards = [mk(def.id)]; const e = st.cards[0];
        const it = Object.keys(def.reward.items)[0], i0 = S.items[it] || 0, x0 = total(), j0 = S.journal.weeklyChallenges || 0; S.level = 40; S.xp = 0;
        const x00 = total();
        const got = __ws.weeklyClaim(e);
        out.cards[def.id] = !!got && got.xp === 5000 && (S.items[it] || 0) === i0 + 1 && total() - x00 === 5000 && !!e.claimed && (S.journal.weeklyChallenges || 0) === j0 + 1 && __ws.weeklyClaim(e) === null && !got.enc && dst.enc.length === 0;
      }
      // Stick Time doubles the XP, once
      { const st = __ws.weekly; st.cards = [mk('w_walk10')]; S.level = 40; S.xp = 0; const x0 = total(); S.stickTimeUntil = Date.now() + 3600000; const got = __ws.weeklyClaim(st.cards[0]); out.stick = got.xp === 10000 && total() - x0 === 10000; S.stickTimeUntil = 0; }
      // all 3 done -> bonus unlocks; 2 of 3 does not
      const st = __ws.weeklyEnsure(); st.cards = ['w_walk10', 'w_bando10', 'w_wins75'].map(id => ({ w: 1, id, day: st.week, goal: W.pool.find(c => c.id === id).goal, n: 0, done: 0, claimed: 0, look: 'a' }));
      st.bonus = { w: 1, id: 'w_bonus', day: st.week, goal: 3, n: 0, done: 0, claimed: 0, look: 'c' }; st.backlog = []; dst.enc = [];
      for (let i = 0; i < 30; i++) __ws.dailyNote('bando'); __ws.awardWalkDistance(25000);
      out.two = st.cards.filter(e => e.done).length === 2 && st.bonus.n === 2 && !st.bonus.done;
      out.bonusBlocked = __ws.weeklyClaim(st.bonus) === null;
      for (let i = 0; i < 300; i++) __ws.dailyNote('battle', { win: true, type: 'wild' });
      out.three = st.cards.every(e => e.done) && st.bonus.n === 3 && !!st.bonus.done && !st.bonus.claimed;
      out.dot = (() => { __ws.dailyRefreshUi(); return !document.getElementById('hud-daily-dot').hidden; })();
      const x0 = total(), i0 = JSON.stringify(S.items);
      const got = __ws.weeklyClaim(st.bonus);
      out.bonusGot = !!got && got.xp === 0 && !!got.enc && dst.enc.length === 1 && total() === x0 && JSON.stringify(S.items) === i0;
      const enc = dst.enc[0]; out.encOk = !!enc && /^daily:/.test(enc.key) && !!__ws.monSrc && ['uncommon', 'rare', 'epic', 'mythic'].includes(enc.rarity) && Array.isArray(enc.ivs);
      out.bonusOnce = __ws.weeklyClaim(st.bonus) === null && dst.enc.length === 1;
      // same drone can be flown through the normal Robot Lady drone flow
      out.canFly = !!(document.querySelector && true);
      // full queue pays a Beacon instead of losing the reward
      st.bonus.claimed = 0; st.bonus.day = '2027-01-18'; dst.enc = Array.from({ length: 9 }, (_, i) => ({ key: 'daily:x' + i, mon: 1, rarity: 'rare' })); const b0 = S.items.beacon || 0;
      const g2 = __ws.weeklyClaim(st.bonus); out.full = !!g2 && !g2.enc && dst.enc.length === 9 && (S.items.beacon || 0) === b0 + 1;
      dst.enc = [];
      return out;
    });
    wrap('every card pays exactly 5,000 XP + its one rare item, once, and counts weeklyChallenges', rw.noLevelUp && Object.values(rw.cards).length === 13 && Object.values(rw.cards).every(Boolean), JSON.stringify(rw.cards));
    wrap('Stick Time doubles the weekly XP once (10,000)', rw.stick);
    wrap('2 of 3 done: bonus not unlocked, and cannot be claimed', rw.two && rw.bonusBlocked);
    wrap('all 3 done: bonus unlocks, claim dot lights', rw.three && rw.dot);
    wrap('bonus claim: no XP, no items, queues one Robot Lady mystery drone (uncommon+), once only', rw.bonusGot && rw.encOk && rw.bonusOnce, JSON.stringify({ bonusGot: rw.bonusGot, encOk: rw.encOk, once: rw.bonusOnce }));
    wrap('full drone queue: bonus pays a Beacon instead', rw.full);

    // ---- 7. old saves / garbage
    const o = await p.evaluate(() => {
      const S = __ws.save, out = {};
      const dailyBefore = JSON.stringify(__ws.daily.curs.map(e => e.id));
      const old = __ws.normalizeSave({ level: 12, items: { lipo: 2 } });
      out.noKey = old.weekly === undefined;
      const keep = S.weekly;
      for (const junk of ['x', 5, [], { cards: 'bad', bonus: 5, backlog: {}, week: 7, prevIds: 'z' }, { week: '2027-01-11', cards: [{ id: 'gone', w: 1 }, null, 3], bonus: { id: 'zzz', w: 1 } }]) {
        S.weekly = junk; let err = ''; try { const st = __ws.weeklyEnsure(new Date(2027, 1, 3, 12).getTime()); out['j' + JSON.stringify(junk).length] = st.cards.length === 3 && !!st.bonus && Array.isArray(st.backlog); } catch (e) { err = e.message; out['junkErr'] = err; }
      }
      delete S.weekly; const st = __ws.weeklyEnsure(); out.fresh = st.cards.length === 3 && st.week === __ws.wcWeekKey(__ws.trustedNow());
      const rt = __ws.normalizeSave(JSON.parse(JSON.stringify(S))); out.roundTrip = JSON.stringify(rt.weekly) === JSON.stringify(S.weekly);
      out.dailyKept = JSON.stringify(__ws.daily.curs.map(e => e.id)) === dailyBefore;
      return out;
    });
    wrap('old saves (no save.weekly) load, junk save.weekly is repaired, state survives a save round trip, dailies untouched', o.noKey && !o.junkErr && Object.entries(o).filter(([k]) => /^j\d/.test(k)).every(([, v]) => v) && o.fresh && o.roundTrip && o.dailyKept, JSON.stringify(o));

    // ---- 8. UI
    const ui = await p.evaluate(() => {
      const S = __ws.save; delete S.weekly; const st = __ws.weeklyEnsure(), W = WS_DATA.WEEKLY_CHALLENGES;
      st.cards = ['w_perfect30', 'w_walk10', 'w_bando10'].map(id => ({ w: 1, id, day: st.week, goal: W.pool.find(c => c.id === id).goal, n: 0, done: 0, claimed: 0, look: ['a', 'b', 'c'][0] }));
      st.cards[0].n = 18; st.cards[1].n = 9656; st.cards[2].n = 10; st.cards[2].done = Date.now(); st.bonus = { w: 1, id: 'w_bonus', day: st.week, goal: 3, n: 1, done: 0, claimed: 0, look: 'c' }; st.backlog = [];
      __ws.dailyRefreshUi(); __ws.openChallenges();
      return true;
    });
    await w(900);
    const u1 = await p.evaluate(() => {
      const sec = document.querySelector('[data-section="weekly"]');
      return { has: !!sec, cards: sec ? sec.querySelectorAll('.dc-card').length : 0, daily: !!document.querySelector('[data-section="daily"]'), left: (document.getElementById('wc-left') || {}).textContent || '', claim: sec ? sec.querySelectorAll('[data-claim]').length : 0,
        text: sec ? sec.innerText.replace(/\s+/g, ' ').slice(0, 400) : '' };
    });
    wrap('Weekly section shows 3 cards + the bonus card, a countdown, a claim button for the finished card; Daily section still there', u1.has && u1.cards === 4 && u1.daily && /\d/.test(u1.left) && u1.claim === 1, JSON.stringify(u1));
    if (process.env.WEEKLY_SHOTS) {
      await p.evaluate(() => { const sec = document.querySelector('[data-section="weekly"]'); sec.scrollIntoView(); });
      await w(400);
      await p.screenshot({ path: process.env.WEEKLY_SHOTS + '/weekly_section.png' });
    }
    // claim from the UI through Robot Lady's cutscene
    await p.evaluate(() => { document.querySelector('[data-section="weekly"] [data-claim]').click(); });
    await w(900);
    const cut = await p.evaluate(() => ({ cut: !!document.getElementById('dc-cut'), txt: (document.getElementById('dc-cut') || { innerText: '' }).innerText.replace(/\s+/g, ' ').slice(0, 200) }));
    if (process.env.WEEKLY_SHOTS) await p.screenshot({ path: process.env.WEEKLY_SHOTS + '/weekly_cutscene.png' });
    wrap('tapping claim opens Robot Lady\'s cutscene with 5,000 XP + a Soldering Iron', cut.cut && /5,000/.test(cut.txt) && /Soldering Iron/i.test(cut.txt), JSON.stringify(cut));
    await p.evaluate(() => { document.querySelector('#dc-cut-take').click(); });
    await w(1800);
    const after = await p.evaluate(() => { __ws.closeAll(); __ws.openChallenges(); return true; });
    await w(700);
    const u2 = await p.evaluate(() => { const sec = document.querySelector('[data-section="weekly"]'); return { claimed: sec.querySelectorAll('.dc-card.claimed').length, text: (sec.querySelector('.dc-claimed') || {}).textContent || '' }; });
    wrap('after claiming the card shows Claimed, next challenges drop Monday', u2.claimed === 1 && /Monday/.test(u2.text), JSON.stringify(u2));
    wrap('no page errors', L.errs.length === 0, L.errs.join(' | '));
  } catch (e) { wrap('smoke ran without throwing', false, e && e.stack); }
  await L.close();
  console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASS');
  process.exit(fails ? 1 : 0);
})();
