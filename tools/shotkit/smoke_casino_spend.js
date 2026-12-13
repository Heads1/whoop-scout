// Smoke (pt831u): "money spent at casino" tracker + "Big Spender" achievement.
// Every charged pull adds CASINO_COST to save.casino.spent, a blocked pull adds nothing, the total survives a reload and an
// older save (no spent field) starts at 0, the Encounter Journal shows the "$H at Casino" tile, Big Spender stays locked
// below $H 1,000,000 and unlocks when the counter reaches it (banner + list entry with progress).
// Screenshots: SHOTS dir when set.
const { launch, check, w } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const SHOTS = process.env.SHOTS || '';
const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name) }); } };
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
const spent = p => p.evaluate(() => (__ws.save.casino && __ws.save.casino.spent) || 0);
const unlocked = p => p.evaluate(() => !!(__ws.save.achievements && __ws.save.achievements.unlocked.bigspender));
const tile = p => p.evaluate(() => { const e = document.getElementById('j-casino-spent'); return e ? { num: e.textContent.trim(), lbl: e.parentNode.querySelector('.kpi-lbl').textContent.trim() } : null; });

(async () => {
  const L = await launch();
  try {
    const p = await L.open('&bux=2000000&lvl=30&ach=1');
    await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
    await w(800);
    const cost = await p.evaluate(() => __ws.CASINO_COST);
    wrap('new save starts at 0', (await spent(p)) === 0, 'spent=' + (await spent(p)));
    const def = await p.evaluate(() => { const a = WS_DATA.ACHIEVEMENTS.find(x => x.id === 'bigspender'); return a ? { name: a.name, text: a.text, goal: a.goal, reward: a.reward } : null; });
    wrap('Big Spender defined: name, goal 1,000,000, description', !!def && def.name === 'Big Spender' && def.goal === 1000000 && def.text === 'Spend $H 1,000,000 at the Whoop Casino', JSON.stringify(def));

    await p.evaluate(() => __ws.openCasino({ id: 'spend-smoke' })); await w(1200);
    for (let i = 1; i <= 5; i++) {
      await p.evaluate(() => { __ws.casinoForce('h'); return __ws.casinoSpin(); });
      const s = await spent(p);
      if (i === 1 || i === 5) wrap('pull ' + i + ' adds CASINO_COST (' + cost + ')', s === i * cost, 'spent=' + s);
    }
    // blocked pull (not enough $H) charges nothing
    const before = await spent(p);
    const blocked = await p.evaluate(() => { const b = __ws.save.bux; __ws.save.bux = 0; const r = __ws.casinoSpin(); __ws.save.bux = b; return r; });
    wrap('blocked pull adds nothing', blocked && blocked.blocked && (await spent(p)) === before, JSON.stringify(blocked));
    await p.evaluate(() => __ws.closeAll()); await w(600);

    // journal tile
    await p.evaluate(() => __ws.openJournal()); await w(900);
    let t = await tile(p);
    wrap('Encounter Journal tile "$H at Casino" shows $H ' + (5 * cost).toLocaleString('en-US'), !!t && t.lbl === '$H at Casino' && t.num === '$H ' + (5 * cost).toLocaleString('en-US'), JSON.stringify(t));
    await p.evaluate(() => __ws.closeAll()); await w(400);

    // reload: persists
    const u = new URL(p.url()); u.searchParams.delete('fresh'); await p.goto(u.toString(), { waitUntil: 'domcontentloaded' });   // reload the saved game (fresh=1 would start a new one)
    await p.waitForFunction(() => window.__ws && __ws.save, { timeout: 45000 }); await w(2000);
    wrap('counter persists across reload', (await spent(p)) === 5 * cost, 'spent=' + (await spent(p)));
    const stored = await p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const v = localStorage.getItem(localStorage.key(i)); if (v && v.indexOf('"casino"') >= 0) return v.indexOf('"spent":' + (5 * 2500)) >= 0; } return false; });
    wrap('counter is written into the saved game (same save that syncs to the cloud)', stored);

    // pt833u backfill: older save without the spent field -> lifetime pulls x CASINO_COST, once
    const norm = await p.evaluate(() => {
      const a = __ws.normalizeSave({ casino: { spins: 120, sinceEpic: 3 } }).casino;
      const again = __ws.normalizeSave(JSON.parse(JSON.stringify({ casino: a }))).casino;          // load again: no second backfill
      const f = __ws.normalizeSave({ casino: { spins: 9, sinceEpic: 1, spent: 5000 } }).casino;      // fef5f88 save: spent counted only since that update
      const hi = __ws.normalizeSave({ casino: { spins: 2, sinceEpic: 1, spent: 99000 } }).casino;    // never lowered
      const fresh = __ws.normalizeSave(null).casino;
      const none = __ws.normalizeSave({ level: 3 }).casino;
      return { a, again, f, hi, fresh, none };
    });
    wrap('old save with 120 pulls and no spent loads with 120 x 2,500 = 300,000', norm.a.spent === 120 * cost && norm.a.spins === 120 && norm.a.spentBackfilled === true, JSON.stringify(norm.a));
    wrap('backfill runs only once (second load keeps 300,000)', norm.again.spent === 120 * cost && norm.again.spentBackfilled === true, JSON.stringify(norm.again));
    wrap('save from the first counter build (spent 5,000, 9 pulls) is raised to 9 x 2,500 = 22,500, not added', norm.f.spent === 22500, JSON.stringify(norm.f));
    wrap('backfill never lowers a higher existing spent', norm.hi.spent === 99000, JSON.stringify(norm.hi));
    wrap('new save starts at 0 and is marked backfilled', norm.fresh.spent === 0 && norm.fresh.spentBackfilled === true && norm.none.spent === 0, JSON.stringify({ fresh: norm.fresh, none: norm.none }));
    // after the backfill, new pulls add on top and a reload does not re-add the old pulls
    const live = await p.evaluate(() => { const c = __ws.save.casino; return { spins: c.spins, spent: c.spent, bf: c.spentBackfilled }; });
    wrap('loaded game carries the backfill flag; pulls since then add on top', live.bf === true && live.spent === live.spins * cost, JSON.stringify(live));

    // Big Spender: 399 pulls = 997,500 -> locked; 400th = 1,000,000 -> unlocked
    await p.evaluate(() => { __ws.save.casino.spent = 997500; __ws.save.bux = 2000000; });
    await p.evaluate(() => __ws.achCheck()); await w(300);
    wrap('locked at $H 997,500', !(await unlocked(p)));
    await p.evaluate(() => __ws.openAchievements()); await w(900);
    const rowBefore = await p.evaluate(() => { const r = document.querySelector('[data-ach="bigspender"]'); if (!r) return null; r.scrollIntoView({ block: 'center' }); return { locked: r.classList.contains('locked'), txt: r.textContent.replace(/\s+/g, ' ').trim() }; });
    await w(300);
    wrap('list shows Big Spender locked with progress 997,500 / 1,000,000', !!rowBefore && rowBefore.locked && rowBefore.txt.indexOf('997,500 / 1,000,000') >= 0, JSON.stringify(rowBefore));
    await shot(p, 'bigspender_locked_progress.png');
    await p.evaluate(() => __ws.closeAll()); await w(400);

    await p.evaluate(() => { __ws.openCasino({ id: 'spend-smoke' }); }); await w(1200);
    await p.evaluate(() => { __ws.casinoForce('h'); __ws.casinoUi.pull(); });
    for (let i = 0; i < 80; i++) { if (await unlocked(p)) break; await w(100); }
    wrap('400th pull brings it to $H 1,000,000', (await spent(p)) === 1000000, 'spent=' + (await spent(p)));
    wrap('Big Spender unlocks at $H 1,000,000', await unlocked(p));
    await w(900);
    const banner = await p.evaluate(() => Array.from(document.querySelectorAll('#ach-banners .ach-banner-name')).map(e => e.textContent).concat(__ws.achBanners.log.map(x => x.name)));
    wrap('unlock banner shows "Big Spender"', banner.indexOf('Big Spender') >= 0, JSON.stringify(banner));
    await shot(p, 'bigspender_unlock.png');
    await p.evaluate(() => __ws.closeAll()); await w(4200);
    await p.evaluate(() => __ws.openAchievements()); await w(900);
    const rowAfter = await p.evaluate(() => { const r = document.querySelector('[data-ach="bigspender"]'); if (!r) return null; r.scrollIntoView({ block: 'center' }); return { on: r.classList.contains('on'), txt: r.textContent.replace(/\s+/g, ' ').trim() }; });
    await w(300);
    wrap('list shows Big Spender unlocked', !!rowAfter && rowAfter.on, JSON.stringify(rowAfter));
    await shot(p, 'bigspender_list.png');
    // a save backfilled to >= 1,000,000 unlocks Big Spender through the normal achievement check on load
    const p2 = await L.open('&bux=5000&lvl=30&ach=1');
    const keys = await p2.evaluate(() => { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i), v = localStorage.getItem(k); try { const o = JSON.parse(v); if (o && typeof o === 'object' && o.level && o.drones) out.push(k); } catch (e) { } } return out; });
    await p2.evaluate(ks => { ks.forEach(k => { const o = JSON.parse(localStorage.getItem(k)); o.casino = { spins: 410, sinceEpic: 2 }; if (o.achievements && o.achievements.unlocked) delete o.achievements.unlocked.bigspender; localStorage.setItem(k, JSON.stringify(o)); }); }, keys);
    const u2 = new URL(p2.url()); u2.searchParams.delete('fresh'); await p2.goto(u2.toString(), { waitUntil: 'domcontentloaded' });
    await p2.waitForFunction(() => window.__ws && __ws.save, { timeout: 45000 });
    for (let i = 0; i < 50; i++) { if (await unlocked(p2)) break; await w(100); }
    const bs = await p2.evaluate(() => ({ casino: __ws.save.casino, un: !!(__ws.save.achievements && __ws.save.achievements.unlocked.bigspender) }));
    wrap('old save with 410 pulls loads backfilled to 1,025,000 and Big Spender unlocks on load', keys.length > 0 && bs.casino.spent === 1025000 && bs.un, JSON.stringify({ keys, bs }));
    await p2.close();

    const cnt = await p.evaluate(() => document.getElementById('ach-count').textContent);
    console.log('ach count chip:', cnt, 'total defs:', await p.evaluate(() => WS_DATA.ACHIEVEMENTS.length));
    wrap('no page errors', L.errs.length === 0, JSON.stringify(L.errs));
    console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  } finally { await L.close(); }
  process.exit(fails ? 1 : 0);
})();
