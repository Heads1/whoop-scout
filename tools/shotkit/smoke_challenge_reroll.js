// Smoke (pt801u): Bribe Robot Lady. Spend $H 10,000 to reroll ONE unfinished daily challenge, once per day.
// Covers: button on unfinished challenges only, confirm, exactly 10,000 deducted, different new challenge (not the old one,
// not the others), other challenges' progress kept, second reroll same day blocked + buttons greyed, next-day reset,
// not enough $H blocked, completed/claimed can't be rerolled, persists across reload.
// Screenshots: SHOTS dir (default /workspace/challenge-reroll-shots) when SHOTS is set.
const { launch, check, w, at } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const SHOTS = process.env.SHOTS || '';
const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name) }); } };
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
const dayAt = (d, h) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, 0, 0, 0).getTime();

// page helpers
const setup = (p, bux) => p.evaluate(bux => {
  const S = __ws.save, st = __ws.daily, D = WS_DATA.DAILY_CHALLENGES;
  S.bux = bux; S.daily.friendsN = 2;
  const mk = (id, look) => { const d = D.pool.find(c => c.id === id); return { id, day: st.day, goal: d.goal, n: 0, done: 0, claimed: 0, look }; };
  st.curs = [mk('wins15', 'a'), mk('spin8', 'b'), mk('bando2', 'c')]; st.cur = st.curs[0]; st.backlog = [];
  delete st.bribeDay; delete st.bribeGone;
  st.curs[1].n = 3;   // progress on another challenge, must survive a reroll
  __ws.closeAll(); __ws.openChallenges();
}, bux);
const view = p => p.evaluate(() => {
  const btns = [...document.querySelectorAll('#dc-pad .dc-bribe')].map(b => ({ ref: b.dataset.bribe, text: b.textContent.trim(), disabled: b.disabled, bg: getComputedStyle(b).backgroundImage + '|' + getComputedStyle(b).backgroundColor, card: b.closest('.dc-card').className }));
  const cards = [...document.querySelectorAll('#dc-pad .dc-section[data-section="daily"] .dc-card')].map(c => ({ ref: c.dataset.dc, cls: c.className, bribe: !!c.querySelector('.dc-bribe') }));
  return { btns, cards, bux: __ws.save.bux, curs: JSON.parse(JSON.stringify(__ws.daily.curs)), st: JSON.parse(JSON.stringify(__ws.daily)), modal: !!document.getElementById('ws-confirm-modal'), modalText: (document.querySelector('#ws-confirm-modal') || {}).textContent || '' };
});
const tap = async (p, sel) => { await p.evaluate(s => { const e = document.querySelector(s); e.scrollIntoView({ block: 'center' }); }, sel); await w(150); const c = await p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel); await p.mouse.click(c.x, c.y); await w(350); };

(async () => {
  const L = await launch();
  try {
    const p = await L.open('&lvl=30');
    await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
    await w(500);

    // ---- 1. buttons on unfinished challenges
    await setup(p, 25000); await w(400);
    let v = await view(p);
    wrap('Bribe button shows on each of the 3 unfinished challenges', v.btns.length === 3 && v.cards.every(c => c.bribe), JSON.stringify(v.btns));
    const icons = await p.evaluate(() => [...document.querySelectorAll('#dc-pad .dc-bribe')].map(b => { const r = b.getBoundingClientRect(); const c = b.closest('.dc-card').getBoundingClientRect(); return { text: b.textContent.trim(), svg: !!b.querySelector('svg'), w: r.width, h: r.height, right: c.right - r.right, bottom: c.bottom - r.bottom, radius: getComputedStyle(b).borderRadius }; }));
    wrap('button is a small round refresh icon with no text label, bottom-right of the card', icons.length === 3 && icons.every(i => i.text === '' && i.svg && i.w <= 40 && Math.abs(i.w - i.h) < 1 && i.right < 20 && i.bottom < 20), JSON.stringify(icons));
    wrap('buttons enabled with 25,000 $H and no reroll used today', v.btns.every(b => !b.disabled));
    await shot(p, '01_challenges_bribe_buttons.png');

    // ---- 2. confirm (cancel changes nothing)
    const ref0 = v.btns[0].ref;
    await tap(p, `.dc-bribe[data-bribe="${ref0}"]`);
    v = await view(p);
    wrap('tapping the button opens the confirm', v.modal && /Bribe Robot Lady/.test(v.modalText) && /10,000/.test(v.modalText), v.modalText.trim());
    await shot(p, '02_confirm.png');
    await tap(p, '#ws-modal-cancel');
    v = await view(p);
    wrap('Cancel: nothing deducted, challenges unchanged, modal closed', !v.modal && v.bux === 25000 && v.curs.map(e => e.id).join() === 'wins15,spin8,bando2', JSON.stringify({ bux: v.bux, ids: v.curs.map(e => e.id) }));

    // ---- 3. reroll
    await tap(p, `.dc-bribe[data-bribe="${ref0}"]`);
    await tap(p, '#ws-modal-confirm');
    v = await view(p);
    const ids = v.curs.map(e => e.id);
    wrap('cost deducts exactly 10,000 $H (25,000 -> 15,000)', v.bux === 15000, v.bux);
    wrap('the rerolled challenge changed to a different one', ids[0] !== 'wins15', ids.join());
    wrap('new challenge differs from the other current challenges', ids[1] === 'spin8' && ids[2] === 'bando2' && !ids.slice(1).includes(ids[0]) && new Set(ids).size === 3, ids.join());
    wrap('new challenge starts fresh (0 progress, not done)', v.curs[0].n === 0 && !v.curs[0].done && !v.curs[0].claimed && v.curs[0].day === v.st.day, JSON.stringify(v.curs[0]));
    wrap('other challenges keep their progress', v.curs[1].n === 3, JSON.stringify(v.curs[1]));
    wrap('reroll marked used for today', v.st.bribeDay === v.st.day, JSON.stringify({ bribeDay: v.st.bribeDay, day: v.st.day }));
    wrap('right after the reroll the bribe buttons are greyed out and disabled', v.btns.length === 3 && v.btns.every(b => b.disabled && /203, 213, 225/.test(b.bg)), JSON.stringify(v.btns));
    await shot(p, '03_after_reroll_greyed.png');

    // ---- 4. second reroll same day blocked
    const before2 = JSON.stringify(v.curs);
    const r2 = await p.evaluate(ref => __ws.dcBribe(ref), v.btns[0].ref);
    await tap(p, `.dc-bribe[data-bribe="${v.btns[0].ref}"]`);
    v = await view(p);
    wrap('second reroll the same day is blocked (no charge, no change, no confirm)', r2 === false && v.bux === 15000 && JSON.stringify(v.curs) === before2 && !v.modal, JSON.stringify({ r2, bux: v.bux }));

    // ---- 5. reload keeps the new challenge + used state
    const savedIds = v.curs.map(e => e.id).join();
    await p.goto(p.url().replace('&fresh=1', ''), { waitUntil: 'domcontentloaded' });   // reload without ?fresh (fresh wipes the save)
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.save, { timeout: 45000 }); await w(1500);
    await p.evaluate(() => { __ws.closeAll(); __ws.openChallenges(); }); await w(400);
    v = await view(p);
    wrap('reload: rerolled challenges kept', v.curs.map(e => e.id).join() === savedIds, v.curs.map(e => e.id).join() + ' vs ' + savedIds);
    wrap('reload: reroll still used today, buttons greyed, balance kept', v.st.bribeDay === v.st.day && v.btns.every(b => b.disabled) && v.bux === 15000, JSON.stringify({ bribeDay: v.st.bribeDay, bux: v.bux, btns: v.btns.map(b => b.disabled) }));
    wrap('reload: other challenge progress kept', v.curs.find(e => e.id === 'spin8').n === 3);

    // ---- 6. completed / claimed can't be rerolled; next day reset
    const p2 = await L.open('&lvl=30'); await p2.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 }); await w(500);
    await setup(p2, 50000); await w(300);
    await p2.evaluate(() => { const st = __ws.daily; st.curs[2].n = st.curs[2].goal; st.curs[2].done = Date.now(); __ws.dailyRefreshUi(); }); await w(300);
    v = await view(p2);
    wrap('completed (unclaimed) challenge has no bribe button', v.cards.length === 3 && !v.cards[2].bribe && v.btns.length === 2, JSON.stringify(v.cards));
    const doneRef = v.cards[2].ref;
    const rc = await p2.evaluate(ref => __ws.dcBribe(ref), doneRef);
    v = await view(p2);
    wrap('completed challenge cannot be rerolled (no charge, still there)', rc === false && v.bux === 50000 && v.curs[2].id === 'bando2' && !!v.curs[2].done);
    await p2.evaluate(() => { const st = __ws.daily; st.curs[2].claimed = Date.now(); __ws.dailyRefreshUi(); }); await w(300);
    v = await view(p2);
    const rcl = await p2.evaluate(ref => __ws.dcBribe(ref), doneRef);
    wrap('claimed challenge has no bribe button and cannot be rerolled', !v.cards[2].bribe && rcl === false && (await view(p2)).bux === 50000, JSON.stringify(v.cards));

    // reroll avoiding a completed one: reroll slot 0 many times across fresh days -> never the completed/claimed id, never a duplicate
    const many = await p2.evaluate(() => {
      const st = __ws.daily, S = __ws.save; const bad = [];
      for (let k = 0; k < 150; k++) {
        S.bux = 50000; delete st.bribeDay; delete st.bribeGone;
        const D = WS_DATA.DAILY_CHALLENGES; const mk = (id) => ({ id, day: st.day, goal: D.pool.find(c => c.id === id).goal, n: 0, done: 0, claimed: 0, look: 'a' });
        st.curs = [mk('wins15'), mk('spin8'), mk('bando2')]; st.curs[1].done = Date.now(); st.curs[1].claimed = Date.now(); st.cur = st.curs[0];
        const ok = __ws.dcBribe(st.curs[0].day + '|wins15');
        const ids = st.curs.map(e => e.id);
        if (!ok || ids[0] === 'wins15' || ids[0] === 'spin8' || ids[0] === 'bando2' || ids[1] !== 'spin8') bad.push(ids.join());
      }
      return bad;
    });
    wrap('150 rerolls: never the old one, never another current one, never the completed/claimed one', many.length === 0, many.slice(0, 3).join(' ; '));

    // a rerolled-away challenge can't come back: simulate next day's state? only one reroll a day, so check bribeGone is recorded
    await setup(p2, 50000); await w(200);
    v = await view(p2);
    await p2.evaluate(ref => __ws.dcBribe(ref), v.btns[2].ref);
    v = await view(p2);
    wrap('swapped-away challenge is remembered for today', Array.isArray((v.st.bribeGone || {})[v.st.day]) && v.st.bribeGone[v.st.day].includes('bando2'), JSON.stringify(v.st.bribeGone));
    await p2.close();

    // ---- 7. not enough $H
    const p3 = await L.open('&lvl=30'); await p3.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 }); await w(500);
    await setup(p3, 9999); await w(300);
    v = await view(p3);
    wrap('not enough $H: bribe buttons greyed out and disabled', v.btns.length === 3 && v.btns.every(b => b.disabled && /203, 213, 225/.test(b.bg)), JSON.stringify(v.btns));
    const rp = await p3.evaluate(ref => __ws.dcBribe(ref), v.btns[0].ref);
    v = await view(p3);
    wrap('not enough $H: reroll blocked (balance and challenges unchanged)', rp === false && v.bux === 9999 && v.curs.map(e => e.id).join() === 'wins15,spin8,bando2' && !v.st.bribeDay);
    await p3.evaluate(() => { __ws.save.bux = 10000; __ws.dailyRefreshUi(); }); await w(300);
    v = await view(p3);
    wrap('exactly 10,000 $H: buttons enabled', v.btns.every(b => !b.disabled));
    await p3.evaluate(ref => __ws.dcBribe(ref), v.btns[0].ref);
    v = await view(p3);
    wrap('exactly 10,000 $H: reroll works and leaves 0', v.bux === 0 && v.curs[0].id !== 'wins15', JSON.stringify({ bux: v.bux, ids: v.curs.map(e => e.id) }));
    await p3.close();

    // ---- 8. next day reset (trusted time via server clock offset)
    const now = new Date();
    const tmr = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 10);
    const p4 = await L.open('&lvl=30' + at(dayAt(now, 10)), { fresh: false }); await p4.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 }); await w(500);
    // the previous reload page shares storage; make sure today's reroll is used
    
    await p4.evaluate(() => { __ws.closeAll(); __ws.openChallenges(); }); await w(300);
    v = await view(p4);
    const usedToday = v.st.bribeDay === v.st.day;
    wrap('(setup) reopened app later the same day: reroll still used, buttons greyed', usedToday && v.btns.every(b => b.disabled), JSON.stringify({ bribeDay: v.st.bribeDay, day: v.st.day }));
    const dayBefore = v.st.day;
    await p4.close();
    const p5 = await L.open('&lvl=30' + at(tmr.getTime()), { fresh: false }); await p5.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 }); await w(500);
    await p5.evaluate(() => { __ws.save.bux = 40000; __ws.closeAll(); __ws.openChallenges(); }); await w(300);   // pages share storage; make sure there is enough $H
    v = await view(p5);
    wrap('next day: dailies rolled over and the reroll is available again (buttons enabled)', v.st.day > dayBefore && v.btns.length >= 1 && v.btns.every(b => !b.disabled), JSON.stringify({ day: v.st.day, before: dayBefore, bribeDay: v.st.bribeDay, bux: v.bux, btns: v.btns }));
    const b0 = v.bux, id0 = v.curs.map(e => e.id);
    await tap(p5, `.dc-bribe[data-bribe="${v.btns[0].ref}"]`);
    await tap(p5, '#ws-modal-confirm');
    v = await view(p5);
    wrap('next day: a reroll works again and costs 10,000', v.bux === b0 - 10000 && v.curs[0].id !== id0[0] && v.st.bribeDay === v.st.day, JSON.stringify({ bux: v.bux, b0, ids: v.curs.map(e => e.id), id0 }));

    wrap('no page errors', L.errs.length === 0, L.errs.join(' | '));
  } catch (e) { wrap('smoke crashed', false, e.stack); }
  console.log(fails ? `FAILED ${fails}` : 'ALL PASS');
  await L.close();
  process.exit(fails ? 1 : 0);
})();
