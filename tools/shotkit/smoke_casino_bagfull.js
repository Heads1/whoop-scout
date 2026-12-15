// Smoke: Whoop Casino, drone won with a FULL Drone Bag (CASINO.fullBagPull). Today (flag off) a pull is refused up front when the bag is full and
// nothing is charged; with the flag on the pull is allowed and a drone win is held "pending" (not in the bag, Dex or catch count) behind a
// "Drone Bag is full" pop-up (Clear Bag / Cancel, same ghost-click guard as the Robot Lady bribe confirm and the Exchange quantity pop-up).
// Covers: flag off = old behaviour, pop-up appears, Cancel -> result screen with the bag-full note, Android Back = Cancel, ghost-click guard,
// Clear Bag opens the real Drone Bag screen (nothing deleted by Clear Bag itself), claiming after the player freed space (real Teardown),
// a respin / closing the casino loses the drone, no double grant, no free drone, and spend / spins / pity / $H accounting.
// Screenshots: SHOTS dir when set.
const { launch, check, w } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const SHOTS = process.env.SHOTS || '';
const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name) }); } };
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
const settle = async p => { for (let i = 0; i < 20; i++) { if (await p.evaluate(() => __ws.casinoUi && __ws.casinoUi.spinning)) break; await w(50); } for (let i = 0; i < 80; i++) { if (!(await p.evaluate(() => __ws.casinoUi && __ws.casinoUi.spinning))) break; await w(100); } await w(300); };
const tapXY = async (p, x, y) => { await p.touchscreen.tap(x, y); await w(350); };
const centerOf = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
const touch = async (p, sel) => { const c = await centerOf(p, sel); if (!c) throw new Error('missing ' + sel); await tapXY(p, c.x, c.y); };
const toasts = p => p.evaluate(() => (document.getElementById('toasts') || {}).innerText || '');
const snap = p => p.evaluate(() => { const S = __ws.save; return { bux: S.bux, n: S.drones.length, ids: S.drones.map(d => d.id), cap: S.droneBag.cap, spins: S.casino.spins, sinceEpic: S.casino.sinceEpic, spent: S.casino.spent, catches: S.journal.catches || 0, dex: JSON.stringify(S.dex) }; });
const modal = p => p.evaluate(() => { const m = document.getElementById('cas-full-modal'); return m ? { title: (m.querySelector('.ws-modal-title') || {}).textContent, msg: (m.querySelector('.ws-modal-msg') || {}).textContent, btns: [...m.querySelectorAll('button')].map(b => b.textContent.trim()) } : null; });
const casinoOpen = p => p.evaluate(() => !!document.querySelector('.casino-screen #cas-stage') && !!__ws.casinoUi);
const makeFull = p => p.evaluate(() => { const S = __ws.save; S.bux = Math.max(S.bux, 60000); S.droneBag.cap = S.drones.length; });
const waitModal = async (p, ms = 7000) => { for (let t = 0; t < ms; t += 150) { if (await modal(p)) return true; await w(150); } return false; };
// one drone pull with a full bag: crank via the lever API, tap the capsule, wait for the pop-up
const winFull = async (p, force) => {
  await makeFull(p); await w(200);
  await p.evaluate(f => __ws.casinoForce(f), force || 'drone');
  await p.evaluate(() => __ws.casinoUi.pull()); await w(300); await settle(p); await w(1200);
  const c = await centerOf(p, '#cas-chute .cas-cap'); if (!c) return false;
  await tapXY(p, c.x, c.y);
  return waitModal(p);
};

(async () => {
  const L = await launch();
  try {
    const p = await L.open('&bux=60000&lvl=30');
    await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); await w(800);
    const cas = await p.evaluate(() => { const s = __ws.spots.filter(x => x.kind === 'casino'); return s[0] && s[0].id; });
    await p.evaluate(() => { __ws.save.settings.anyDistance = true; __ws.closeAll(); }); await w(300);
    const openCas = async () => { await p.evaluate(() => __ws.closeAll()); await w(300); await p.evaluate(id => __ws.markers.get(id).getElement().click(), cas); await w(1500); };
    await openCas();
    wrap('casino screen is open', await casinoOpen(p));

    // ---- A. flag OFF (shipped default): a full bag still blocks the pull, nothing is charged, no pop-up
    const flagDefault = await p.evaluate(() => WS_DATA.CASINO && WS_DATA.CASINO.fullBagPull);
    wrap('CASINO.fullBagPull ships OFF (false)', flagDefault === false, String(flagDefault));
    await makeFull(p); let a0 = await snap(p);
    const off = await p.evaluate(() => { const r = __ws.casinoSpin(); return { blocked: r.blocked, why: __ws.casinoCanSpin() }; });
    let a1 = await snap(p);
    wrap('flag off, full bag: pull refused ("Drone Bag is full"), nothing charged, nothing counted', /full/.test(off.blocked || '') && a1.bux === a0.bux && a1.spins === a0.spins && a1.spent === a0.spent && a1.n === a0.n && !(await modal(p)), JSON.stringify(off));

    // ---- B. flag ON
    await p.evaluate(() => { WS_DATA.CASINO.fullBagPull = true; });
    // a few plain (tear-downable) drones so the bag has something to release; the starter / active drone can't be torn down
    await p.evaluate(() => { const S = __ws.save; for (let i = 0; i < 4; i++) { const d = JSON.parse(JSON.stringify(S.drones[0])); d.id = 'd-smoke-' + i; d.origin = 'Wild'; d.name = 'Smoke ' + i; S.drones.push(d); } });
    await makeFull(p); await p.evaluate(() => { __ws.save.casino.sinceEpic = 3; });
    const s0 = await snap(p);
    const got = await winFull(p);
    wrap('full bag + drone win: the pop-up appears after the capsule is opened', got);
    const s1 = await snap(p), m1 = await modal(p), t1 = await toasts(p);
    const pendRarity = await p.evaluate(() => __ws.casinoUi.pendingDrone && __ws.casinoUi.pendingDrone.rarity);
    wrap('pop-up says the bag is full and has exactly "Cancel" and "Clear Bag"', !!m1 && /full/i.test(m1.title) && m1.btns.length === 2 && m1.btns.includes('Clear Bag') && m1.btns.includes('Cancel'), JSON.stringify(m1));
    wrap('the drone is NOT in the bag, Dex or catch count while pending; no "added to Drone Bag" toast', s1.n === s0.n && s1.dex === s0.dex && s1.catches === s0.catches && !/added to Drone Bag/.test(t1), JSON.stringify({ n: s1.n, catches: s1.catches, toast: t1.slice(0, 80) }));
    wrap('the pull was paid once: $H -2,500, spins +1, spent +2,500, pity +1 (or reset to 0 if the drone is an Epic)', s1.bux === s0.bux - 2500 && s1.spins === s0.spins + 1 && s1.spent === s0.spent + 2500 && (pendRarity === 'epic' ? s1.sinceEpic === 0 : s1.sinceEpic === s0.sinceEpic + 1), JSON.stringify({ d: s1.bux - s0.bux, spins: s1.spins - s0.spins, spent: s1.spent - s0.spent, pity: s1.sinceEpic - s0.sinceEpic, rarity: pendRarity }));
    const pendId = await p.evaluate(() => __ws.casinoUi.pendingDrone && __ws.casinoUi.pendingDrone.id), pendName = await p.evaluate(() => __ws.casinoUi.pendingDrone && __ws.casinoUi.pendingDrone.name);
    wrap('the casino holds exactly one pending drone, not in the bag', !!pendId && !s1.ids.includes(pendId), String(pendId));
    await shot(p, '01_bagfull_popup.png');

    // ghost-click guard: a click that arrives without a press inside the pop-up is ignored (Cancel and Clear Bag both)
    await p.evaluate(() => { document.getElementById('cas-full-cancel').click(); document.getElementById('cas-full-clear').click(); }); await w(250);
    wrap('ghost-click guard: clicks without a new press inside the pop-up do nothing', !!(await modal(p)) && !(await p.evaluate(() => !!document.getElementById('db-grid'))), '');

    // Cancel -> back on the casino result, drone still shown, bag-full note
    await touch(p, '#cas-full-cancel');
    const c1 = await p.evaluate(() => { const d = document.querySelector('#cas-fx .cas-droneW'); return { modal: !!document.getElementById('cas-full-modal'), open: !!document.querySelector('.casino-screen #cas-stage') && !!__ws.casinoUi, msg: __ws.casinoUi.message, drone: !!d, pend: !!document.querySelector('#cas-fx .cas-droneW.pend'), art: d && d.querySelector('img').getAttribute('src'), pending: !!__ws.casinoUi.pendingDrone, bag: !!document.getElementById('db-grid') }; });
    const sC = await snap(p);
    wrap('Cancel closes the pop-up and stays on the casino result: drone shown, note "Drone Bag full: you can\'t take it yet"', !c1.modal && c1.open && c1.drone && c1.pend && /Drone Bag full/.test(c1.msg) && c1.msg.indexOf(pendName) >= 0 && c1.pending && !c1.bag, JSON.stringify(c1));
    wrap('Cancel changes nothing: bag, $H, Dex, catches and counters identical', sC.n === s1.n && sC.bux === s1.bux && sC.dex === s1.dex && sC.catches === s1.catches && sC.spent === s1.spent, '');
    await shot(p, '02_bagfull_after_cancel.png');

    // tap the drone with no room -> pop-up again; Android Back = Cancel (closes only the pop-up)
    const dc = await centerOf(p, '#cas-fx .cas-droneW.pend'); await tapXY(p, dc.x, dc.y);
    wrap('tapping the drone while the bag is still full asks again (pop-up)', !!(await modal(p)), '');
    const back1 = await p.evaluate(() => ({ r: window.onNativeBack(), modal: !!document.getElementById('cas-full-modal'), open: !!document.querySelector('.casino-screen #cas-stage') && !!__ws.casinoUi, pending: !!__ws.casinoUi.pendingDrone, msg: __ws.casinoUi.message })); await w(200);
    wrap('Android Back on the pop-up = Cancel: pop-up closed, still in the casino with the note, drone still pending', back1.r === true && !back1.modal && back1.open && back1.pending && /Drone Bag full/.test(back1.msg), JSON.stringify(back1));

    // Clear Bag -> the real Drone Bag screen opens over the casino; nothing deleted by Clear Bag itself
    await tapXY(p, dc.x, dc.y); await waitModal(p, 1500);
    const nBefore = (await snap(p)).n;
    await touch(p, '#cas-full-clear'); await w(700);
    const cb = await p.evaluate(() => ({ modal: !!document.getElementById('cas-full-modal'), bag: !!document.getElementById('db-grid'), casinoStill: !!document.querySelector('.casino-screen #cas-stage'), ui: !!__ws.casinoUi, pending: !!(__ws.casinoUi && __ws.casinoUi.pendingDrone), tiles: document.querySelectorAll('#db-grid .drone-tile').length }));
    const sB = await snap(p);
    wrap('Clear Bag closes the pop-up and opens the Drone Bag screen (casino kept underneath, drone still pending)', !cb.modal && cb.bag && cb.casinoStill && cb.ui && cb.pending, JSON.stringify(cb));
    wrap('Clear Bag itself deletes nothing (same drones, bag still full)', sB.n === nBefore && sB.n === sB.cap && sB.dex === s1.dex, JSON.stringify({ n: sB.n, cap: sB.cap }));
    await shot(p, '03_clear_bag_opens_drone_bag.png');
    // the player frees space with the bag's own Teardown (real UI path: select, Teardown, confirm), then goes Back
    const tear = await p.evaluate(() => { const all = document.getElementById('db-sel-all'), t = document.getElementById('db-sel-tear'); if (!all || !t) return false; all.click(); t.disabled = false; t.click(); return true; }); await w(400);
    const conf = await p.evaluate(() => !!document.getElementById('ws-modal-confirm')); if (conf) { await touch(p, '#ws-modal-confirm'); } await w(500);
    const sT = await snap(p);
    wrap('(setup) the player tore down drones in the bag screen to free space', tear && conf && sT.n < sB.n, JSON.stringify({ tear, conf, before: sB.n, after: sT.n }));
    const claimsBefore = sT.n, catchesBefore = sT.catches;
    await touch(p, '#db-grid ~ [data-close], [data-close].btn-ghost'); await w(900);
    const cl = await p.evaluate(id => ({ bag: !!document.getElementById('db-grid'), casinoStill: !!document.querySelector('.casino-screen #cas-stage'), copies: __ws.save.drones.filter(d => d.id === id).length, msg: __ws.casinoUi && __ws.casinoUi.message, pend: !!document.querySelector('#cas-fx .cas-droneW.pend'), pending: !!(__ws.casinoUi && __ws.casinoUi.pendingDrone) }), pendId);
    const sD = await snap(p), t2 = await toasts(p);
    wrap('back from the Drone Bag with room: the casino claims the waiting drone, once', !cl.bag && cl.casinoStill && cl.copies === 1 && sD.n === claimsBefore + 1 && !cl.pending && !cl.pend && /Added to Drone Bag/.test(cl.msg), JSON.stringify(cl));
    wrap('claiming registers the catch (Dex + catches +1) and shows the "added to Drone Bag" toast once', sD.catches === catchesBefore + 1 && (t2.match(new RegExp(pendName.replace(/[.*+?^$()|[\]\\]/g, '\\$&') + ' added to Drone Bag', 'g')) || []).length === 1 && sD.dex !== s1.dex, JSON.stringify({ catches: sD.catches - catchesBefore }));
    wrap('claiming costs nothing extra ($H, spins, spent, pity unchanged by the claim)', sD.bux >= sB.bux && sD.spins === s1.spins && sD.spent === s1.spent && sD.sinceEpic === s1.sinceEpic, JSON.stringify({ spins: sD.spins, spent: sD.spent }));
    await shot(p, '04_claimed_after_clearing.png');
    // no double grant: tapping the (now plain) drone or claiming again adds nothing
    const dd = await p.evaluate(id => { const S = __ws.save; const n0 = S.drones.length, e = document.querySelector('#cas-fx .cas-droneW'); if (e) e.click(); return { n0, n1: S.drones.length, copies: S.drones.filter(d => d.id === id).length }; }, pendId); await w(300);
    wrap('no double grant: tapping the claimed drone again adds nothing', dd.n1 === dd.n0 && dd.copies === 1, JSON.stringify(dd));

    // ---- C. respin without room: the drone is lost, nothing granted, accounting right
    await makeFull(p); const r0 = await snap(p);
    const got2 = await winFull(p);
    wrap('(2nd win) full bag + drone win: pop-up again', got2);
    const lostId = await p.evaluate(() => __ws.casinoUi.pendingDrone && __ws.casinoUi.pendingDrone.id), lostName = await p.evaluate(() => __ws.casinoUi.pendingDrone && __ws.casinoUi.pendingDrone.name);
    await touch(p, '#cas-full-cancel');
    const pre = await snap(p);
    await p.evaluate(() => __ws.casinoForce('h')); await p.evaluate(() => __ws.casinoUi.pull());
    let t3 = ''; for (let i = 0; i < 20 && !/was lost/.test(t3); i++) { await w(100); t3 = await toasts(p); }   // the toast is shown the moment the new pull starts
    await settle(p); await w(300);
    const post = await snap(p);
    wrap('respin without making room: the pending drone is lost (toast says so), never added', !post.ids.includes(lostId) && post.n === pre.n && /was lost/.test(t3) && t3.indexOf(lostName) >= 0 && !(await p.evaluate(() => !!__ws.casinoUi.pendingDrone)), JSON.stringify({ t3: t3.slice(0, 160), lostName, inBag: post.ids.includes(lostId), dn: post.n - pre.n }));
    wrap('respin accounting: two pulls paid ($H spin cost each, $H payback only), spent +5,000, no free drone', post.spent === r0.spent + 5000 && post.spins === r0.spins + 2 && post.n === r0.n && post.catches === r0.catches, JSON.stringify({ spent: post.spent - r0.spent, spins: post.spins - r0.spins, n: post.n - r0.n }));
    const oldTap = await p.evaluate(() => !!document.querySelector('#cas-fx .cas-droneW.pend'));
    wrap('after the respin there is nothing left to tap or claim', !oldTap, '');

    // ---- D. closing the casino with the pop-up Cancelled: lost
    await p.evaluate(() => { __ws.save.droneBag.cap = __ws.save.drones.length; __ws.save.bux = 60000; });
    const got3 = await winFull(p);
    const closeId = await p.evaluate(() => __ws.casinoUi.pendingDrone && __ws.casinoUi.pendingDrone.id), closeName = await p.evaluate(() => __ws.casinoUi.pendingDrone && __ws.casinoUi.pendingDrone.name);
    await touch(p, '#cas-full-cancel');
    const q0 = await snap(p);
    await p.evaluate(() => __ws.closeAll()); await w(500);
    const q1 = await snap(p), t4 = await toasts(p);
    wrap('leaving the casino without making room: drone lost (toast), not in the bag, not counted', got3 && !q1.ids.includes(closeId) && q1.n === q0.n && q1.catches === q0.catches && /was lost/.test(t4) && t4.indexOf(closeName) >= 0 && !(await modal(p)), t4.slice(0, 120));
    // closing while the pop-up is still open also removes the pop-up
    await openCas(); await p.evaluate(() => { __ws.save.droneBag.cap = __ws.save.drones.length; });
    const got4 = await winFull(p);
    await p.evaluate(() => __ws.closeAll()); await w(400);
    wrap('closing the casino while the pop-up is open removes it (no stray pop-up)', got4 && !(await modal(p)), '');

    // ---- E. unit-level guards (pull -> claim), no UI
    await p.evaluate(() => { __ws.closeAll(); }); await w(200);
    const u = await p.evaluate(() => {
      const S = __ws.save, out = {}; S.bux = 60000; S.droneBag.cap = S.drones.length;
      const n0 = S.drones.length, c0 = S.journal.catches || 0, sp0 = S.casino.spent, k0 = S.casino.spins;
      __ws.casinoForce('epic'); S.casino.sinceEpic = 39;
      const res = __ws.casinoSpin();
      out.full = { bagFull: !!res.bagFull, pending: !!res.pending, epic: res.drone && res.drone.rarity === 'epic', inBag: S.drones.includes(res.drone), n: S.drones.length - n0, catches: (S.journal.catches || 0) - c0, spent: S.casino.spent - sp0, spins: S.casino.spins - k0, pity: S.casino.sinceEpic };
      out.claimFull = __ws.casinoClaim(res); out.stillPending = !!res.pending && !S.drones.includes(res.drone);
      S.droneBag.cap = S.drones.length + 1;
      out.c1 = __ws.casinoClaim(res); out.c2 = __ws.casinoClaim(res); out.c3 = __ws.casinoClaim(res);
      out.copies = S.drones.filter(d => d.id === res.drone.id).length; out.n = S.drones.length - n0; out.catches2 = (S.journal.catches || 0) - c0;
      S.droneBag.cap = S.drones.length;
      __ws.casinoForce('drone'); const r2 = __ws.casinoSpin(); __ws.casinoAnnounce(r2);   // lost
      S.droneBag.cap = S.drones.length + 5;
      out.afterLost = __ws.casinoClaim(r2); out.lostIn = S.drones.includes(r2.drone) || S.drones.some(d => d.id === r2.drone.id);
      // a normal win with room is unchanged: straight into the bag, no pending
      S.droneBag.cap = S.drones.length + 5; __ws.casinoForce('drone'); const n1 = S.drones.length, r3 = __ws.casinoSpin();
      out.normal = { bagFull: !!r3.bagFull, added: S.drones.length - n1, inBag: S.drones.includes(r3.drone) };
      return out;
    });
    wrap('unit: full-bag Epic (pity) win is pending, not in bag/Dex/catches; the pull counts once and pity resets', u.full.bagFull && u.full.pending && u.full.epic && !u.full.inBag && u.full.n === 0 && u.full.catches === 0 && u.full.spent === 2500 && u.full.spins === 1 && u.full.pity === 0, JSON.stringify(u.full));
    wrap('unit: claiming with the bag still full is refused and keeps the drone pending', u.claimFull.ok === false && u.claimFull.why === 'full' && u.stillPending, JSON.stringify(u.claimFull));
    wrap('unit: claim with room works exactly once (3 claims -> 1 drone, catches +1)', u.c1.ok === true && u.c2.ok === false && u.c3.ok === false && u.copies === 1 && u.n === 1 && u.catches2 === 1, JSON.stringify({ c: [u.c1.ok, u.c2.ok, u.c3.ok], copies: u.copies, n: u.n, catches: u.catches2 }));
    wrap('unit: a lost drone can never be claimed afterwards', u.afterLost.ok === false && !u.lostIn, JSON.stringify(u.afterLost));
    wrap('unit: a normal drone win with room still goes straight into the bag', !u.normal.bagFull && u.normal.added === 1 && u.normal.inBag, JSON.stringify(u.normal));

    // ---- F. flag back OFF: old behaviour again
    await p.evaluate(() => { WS_DATA.CASINO.fullBagPull = false; const S = __ws.save; S.droneBag.cap = S.drones.length; });
    const off2 = await p.evaluate(() => __ws.casinoSpin().blocked);
    wrap('flag off again: full bag blocks the pull', /full/.test(off2 || ''), off2);
    wrap('no page errors', !L.errs.length, JSON.stringify(L.errs));
  } finally { await L.close(); }
  console.log(fails ? 'FAIL ' + fails : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
