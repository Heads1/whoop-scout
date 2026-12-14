// Smoke: Robot Lady daily challenge reroll (small purple refresh wheel, "Bribe Robot Lady", $H 10,000, once a day).
// Uses REAL touch taps (touchscreen), because the bug only showed on touch: the button opened the confirm on pointerup and the
// tap's follow-up click landed on the new pop-up's backdrop, which closed it again, so the tap seemed to do nothing.
// Covers: fresh challenge, half-completed challenge, Cancel, tap outside the pop-up, insufficient $H, second reroll same day,
// reload, next day. Screenshots go to SHOTS (default /workspace/reroll).
const { launch, check, w, at } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const SHOTS = process.env.SHOTS || '/workspace/reroll';
const shot = async (p, name) => { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name) }); };
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
const dayAt = (d, h) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, 0, 0, 0).getTime();

const setup = (p, bux, half) => p.evaluate((bux, half) => {
  const S = __ws.save, st = __ws.daily, D = WS_DATA.DAILY_CHALLENGES;
  S.bux = bux; S.daily.friendsN = 2;
  const mk = (id, look) => { const d = D.pool.find(c => c.id === id); return { id, day: st.day, goal: d.goal, n: 0, done: 0, claimed: 0, look }; };
  st.curs = [mk('wins15', 'a'), mk('spin8', 'b'), mk('bando2', 'c')]; st.cur = st.curs[0]; st.backlog = [];
  delete st.bribeDay; delete st.bribeGone;
  if (half) st.curs[0].n = Math.floor(st.curs[0].goal / 2);
  st.curs[1].n = 3;
  __ws.closeAll(); __ws.openChallenges();
}, bux, !!half);
const view = p => p.evaluate(() => {
  const btns = [...document.querySelectorAll('#dc-pad .dc-bribe')].map(b => ({ ref: b.dataset.bribe, disabled: b.disabled, grey: /203, 213, 225/.test(getComputedStyle(b).backgroundColor) }));
  const toasts = [...document.querySelectorAll('#toasts .toast, #toasts > *')].map(t => t.textContent.trim());
  return { btns, bux: __ws.save.bux, curs: JSON.parse(JSON.stringify(__ws.daily.curs)), st: JSON.parse(JSON.stringify(__ws.daily)), modal: !!document.getElementById('ws-confirm-modal'), modalText: (document.querySelector('#ws-confirm-modal') || {}).textContent || '', toasts };
});
const center = async (p, sel) => { await p.evaluate(s => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center' }); }, sel); await w(150); return p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel); };
const touch = async (p, sel) => { const c = await center(p, sel); if (!c) throw new Error('missing ' + sel); await p.touchscreen.tap(c.x, c.y); await w(450); };
const openPage = async (L, extra = '', opts = {}) => { const p = await L.open('&lvl=30' + extra, opts); await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); await w(500); return p; };
const ids = v => v.curs.map(e => e.id).join();

(async () => {
  const L = await launch();
  try {
    // ---- 1. fresh challenge, touch tap
    const p = await openPage(L);
    await setup(p, 25000, false); await w(400);
    let v = await view(p);
    wrap('fresh: purple reroll wheel on each unfinished challenge, enabled', v.btns.length === 3 && v.btns.every(b => !b.disabled), JSON.stringify(v.btns));
    const ref0 = v.btns[0].ref;
    await touch(p, `.dc-bribe[data-bribe="${ref0}"]`);
    v = await view(p);
    wrap('fresh: TOUCH tap on the wheel opens the Bribe confirm and it stays open', v.modal && /Bribe Robot Lady/.test(v.modalText) && /10,000/.test(v.modalText), v.modalText.trim().replace(/\s+/g, ' '));
    await shot(p, 'after_touch_confirm.png');
    // tap outside the pop-up (backdrop) closes it without charging
    await p.touchscreen.tap(20, 880); await w(400);
    v = await view(p);
    wrap('tap outside the pop-up still closes it, nothing charged', !v.modal && v.bux === 25000 && ids(v) === 'wins15,spin8,bando2', JSON.stringify({ modal: v.modal, bux: v.bux }));
    await touch(p, `.dc-bribe[data-bribe="${ref0}"]`);
    await touch(p, '#ws-modal-cancel');
    v = await view(p);
    wrap('Cancel still closes the pop-up, nothing charged', !v.modal && v.bux === 25000 && ids(v) === 'wins15,spin8,bando2', JSON.stringify({ modal: v.modal, bux: v.bux }));
    await touch(p, `.dc-bribe[data-bribe="${ref0}"]`);
    await touch(p, '#ws-modal-confirm');
    v = await view(p);
    wrap('fresh: Bribe charges exactly 10,000 (25,000 -> 15,000)', v.bux === 15000 && !v.modal, v.bux);
    wrap('fresh: that challenge is replaced by a different one, others unchanged', v.curs[0].id !== 'wins15' && v.curs[1].id === 'spin8' && v.curs[2].id === 'bando2' && new Set(v.curs.map(e => e.id)).size === 3, ids(v));
    wrap('fresh: new challenge starts at 0 progress', v.curs[0].n === 0 && !v.curs[0].done && !v.curs[0].claimed, JSON.stringify(v.curs[0]));
    wrap('fresh: reroll marked used today, wheels greyed', v.st.bribeDay === v.st.day && v.btns.every(b => b.disabled && b.grey), JSON.stringify(v.btns));
    await shot(p, 'after_reroll_fresh.png');

    // ---- 2. second reroll same day
    const before2 = JSON.stringify(v.curs);
    await touch(p, `.dc-bribe[data-bribe="${v.btns[1].ref}"]`);
    v = await view(p);
    wrap('second reroll same day: touch does nothing, no charge, no change, no pop-up', !v.modal && v.bux === 15000 && JSON.stringify(v.curs) === before2, JSON.stringify({ modal: v.modal, bux: v.bux, toasts: v.toasts }));

    // ---- 3. reload keeps it
    const savedIds = ids(v);
    await p.goto(p.url().replace('&fresh=1', ''), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.map && __ws.save, { timeout: 45000 }); await w(1500);
    await p.evaluate(() => { __ws.closeAll(); __ws.openChallenges(); }); await w(400);
    v = await view(p);
    wrap('reload: rerolled challenge, used-today state and balance kept', ids(v) === savedIds && v.st.bribeDay === v.st.day && v.bux === 15000 && v.btns.every(b => b.disabled), JSON.stringify({ ids: ids(v), bux: v.bux }));
    await p.close();

    // ---- 4. half-completed challenge
    const ph = await openPage(L);
    await setup(ph, 30000, true); await w(400);
    v = await view(ph);
    const half = v.curs[0];
    wrap('(setup) first challenge is halfway done and still has its wheel', half.n > 0 && half.n < half.goal && !half.done && v.btns.some(b => b.ref === half.day + '|' + half.id && !b.disabled), JSON.stringify(half));
    await shot(ph, 'before_half.png');
    await touch(ph, `.dc-bribe[data-bribe="${half.day + '|' + half.id}"]`);
    v = await view(ph);
    wrap('halfway: TOUCH tap opens the Bribe confirm and it stays open', v.modal, v.modalText.trim().replace(/\s+/g, ' '));
    await shot(ph, 'after_half_confirm.png');
    await touch(ph, '#ws-modal-confirm');
    v = await view(ph);
    wrap('halfway: reroll charges 10,000 (30,000 -> 20,000)', v.bux === 20000, v.bux);
    wrap('halfway: challenge replaced by a different one', v.curs[0].id !== 'wins15' && v.curs[1].id === 'spin8' && v.curs[2].id === 'bando2', ids(v));
    wrap('halfway: new challenge progress reset to 0', v.curs[0].n === 0 && !v.curs[0].done, JSON.stringify(v.curs[0]));
    wrap('halfway: other challenge keeps its progress', v.curs[1].n === 3, JSON.stringify(v.curs[1]));
    await shot(ph, 'after_reroll_half.png');
    const halfIds = ids(v);
    await ph.goto(ph.url().replace('&fresh=1', ''), { waitUntil: 'domcontentloaded' });
    await ph.waitForFunction(() => window.__ws && __ws.map && __ws.save, { timeout: 45000 }); await w(1500);
    v = await view(ph);
    wrap('halfway: reroll saved across reload', ids(v) === halfIds && v.bux === 20000 && v.st.bribeDay === v.st.day, JSON.stringify({ ids: ids(v), bux: v.bux }));
    await ph.close();

    // ---- 5. insufficient $H
    const pp = await openPage(L);
    await setup(pp, 9999, true); await w(400);
    v = await view(pp);
    wrap('not enough $H: wheels greyed out', v.btns.length === 3 && v.btns.every(b => b.disabled && b.grey), JSON.stringify(v.btns));
    await touch(pp, `.dc-bribe[data-bribe="${v.btns[0].ref}"]`);
    v = await view(pp);
    wrap('not enough $H: touch does nothing, no charge, challenge unchanged', !v.modal && v.bux === 9999 && ids(v) === 'wins15,spin8,bando2' && !v.st.bribeDay, JSON.stringify({ bux: v.bux, ids: ids(v) }));
    await pp.close();

    // ---- 6. next day
    const now = new Date();
    const pn = await openPage(L, at(dayAt(now, 10)), { fresh: true });
    await setup(pn, 50000, true); await w(300);
    v = await view(pn);
    await touch(pn, `.dc-bribe[data-bribe="${v.btns[0].ref}"]`);
    await touch(pn, '#ws-modal-confirm');
    v = await view(pn);
    wrap('(setup) today: reroll used', v.bux === 40000 && v.st.bribeDay === v.st.day && v.btns.every(b => b.disabled), JSON.stringify({ bux: v.bux, bribeDay: v.st.bribeDay }));
    const dayBefore = v.st.day;
    await pn.close();
    const tmr = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 10);
    const pd = await openPage(L, at(tmr.getTime()), { fresh: false });
    await pd.evaluate(() => { __ws.save.bux = 40000; const st = __ws.daily; if (st.curs[0]) st.curs[0].n = Math.floor(st.curs[0].goal / 2); __ws.closeAll(); __ws.openChallenges(); }); await w(400);
    v = await view(pd);
    wrap('next day: dailies rolled over and the reroll is available again', v.st.day > dayBefore && v.btns.length >= 1 && v.btns.every(b => !b.disabled), JSON.stringify({ day: v.st.day, before: dayBefore, bribeDay: v.st.bribeDay }));
    const b0 = v.bux, id0 = v.curs[0].id, n0 = v.curs[0].n;
    await touch(pd, `.dc-bribe[data-bribe="${v.btns[0].ref}"]`);
    v = await view(pd);
    wrap('next day: TOUCH tap opens the Bribe confirm', v.modal, JSON.stringify({ n0 }));
    await touch(pd, '#ws-modal-confirm');
    v = await view(pd);
    wrap('next day: reroll works again, costs 10,000, new challenge at 0', v.bux === b0 - 10000 && v.curs[0].id !== id0 && v.curs[0].n === 0 && v.st.bribeDay === v.st.day, JSON.stringify({ bux: v.bux, b0, ids: ids(v), id0 }));
    await pd.close();

    wrap('no page errors', L.errs.length === 0, L.errs.join(' | '));
  } catch (e) { wrap('smoke crashed', false, e.stack); }
  console.log(fails ? `FAILED ${fails}` : 'ALL PASS');
  await L.close();
  process.exit(fails ? 1 : 0);
})();
