// pt691u: WeBleedMan arena raid — pre-lobby (90 s default), timed fight, party-scaled HP, mini drones, boss
// punches/kicks (mirrored), KO/revive, time-up loss, win → KO/totals. Also saves day screenshots to notes/nwc-arena/shots.
const path = require('path'), fs = require('fs');
const { launch, check, w } = require('./xmas_smoke_lib');
const SHOTS = path.resolve(__dirname, '../../notes/nwc-arena/shots');
fs.mkdirSync(SHOTS, { recursive: true });
(async () => {
  const L = await launch();
  let fails = 0;
  const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
  try {
    // --- pure model checks (same code the game runs) ---
    const p0 = await L.open('');
    const model = await p0.evaluate(() => {
      const M = NWC.model;
      const roster1 = { a: { atk: 58, pow: 80, maxHp: 270, joinedAt: 1 } };
      const roster4 = {}; for (let i = 0; i < 4; i++) roster4['p' + i] = { atk: 58, pow: 80, maxHp: 270, joinedAt: i };
      const strong = { a: { atk: 116, pow: 80, maxHp: 270, joinedAt: 1 } };
      const hp1 = M.roundMaxHp(roster1, 120000), hp4 = M.roundMaxHp(roster4, 120000), hpS = M.roundMaxHp(strong, 120000);
      const r = { n: 1, rid: 'x', fightStart: 0, fightEnd: 120000, roster: roster4 };
      const planA = M.bossPlan(r, 'x'), planB = M.bossPlan(JSON.parse(JSON.stringify(r)), 'x');
      const tr = M.droneTracker(r, [{ t: 1000, side: 0, move: 'kick', hits: [{ uid: 'p0', frac: 1.2 }] }]);
      tr.advance(1000);
      const downAt = tr.st.p0.down, hpAt = tr.st.p0.hp;
      tr.advance(1000 + M.BOSS.downMs + 1);
      return {
        hp1, hp4, hpS, sameRatio: hp4 > 3.4 * hp1 && hp4 < 4.6 * hp1, strongMore: hpS > hp1 * 1.5 && hpS < hp1 * 2,
        deterministic: JSON.stringify(planA) === JSON.stringify(planB) && planA.length > 30,
        sides: planA.some(a => a.side === 0) && planA.some(a => a.side === 1) && planA.some(a => a.move === 'kick') && planA.some(a => a.move === 'punch'),
        ko: downAt && hpAt === 0 && !tr.st.p0.down && Math.abs(tr.st.p0.hp - M.BOSS.revive) < 1e-9,
        dmg: M.hitDamage(58, 80, 1, () => 0.5), miss: M.hitDamage(58, 80, 0, Math.random),
        lobby: NWC.lobbyMs(), round: NWC.roundMs()
      };
    });
    wrap('model: HP scales with pilots (4 ≈ 4× solo) and drone damage (2× atk → ~1.9× HP); boss plan is deterministic, uses both sides, punches and kicks; a KO revives at 60% after 6 s',
      model.sameRatio && model.strongMore && model.deterministic && model.sides && model.ko && model.dmg > 60 && model.miss === 0 && model.lobby === 90000 && model.round === 120000,
      JSON.stringify(model));
    // live channel: preview party + timer knobs are inert
    const live = await p0.evaluate(() => {
      const prev = window.WS_CHANNEL; window.WS_CHANNEL = 'live'; window.__nwcLobbyMs = 1000;
      const out = { party: NWC.previewParty(3), lobby: NWC.lobbyMs(), on: NWC.on() };
      window.WS_CHANNEL = prev; delete window.__nwcLobbyMs; return out;
    });
    wrap('live channel: test pilots and lobby/fight timer knobs are ignored; NWC stays dormant', live.party === false && live.lobby === 90000 && live.on === false, JSON.stringify(live));
    await p0.evaluate(() => {
      localStorage.setItem('whoopscout.nwcTest', JSON.stringify({ on: true, lat: 40.7812, lon: -73.9665, intervalMin: 10, scaledHp: true, forceAt: Date.now(), bots: 3 }));
    });
    await p0.close();

    const q = await L.open('', { fresh: false });
    const key = await q.evaluate(() => 'whoopscout.nwcRaid.' + NWC.dbPath(NWC.currentWindow().id));
    const edit = fn => q.evaluate((k, src) => { const st = JSON.parse(localStorage.getItem(k)); (new Function('st', src))(st); localStorage.setItem(k, JSON.stringify(st)); }, key, fn);

    // --- lobby ---
    await q.evaluate(() => { __ws.closeAll(); NWC.openRaid(NWC.currentWindow()); });
    await w(1500);
    const lob = await q.evaluate(() => ({
      on: !!document.querySelector('#nwc-lobby'),
      clock: (document.querySelector('#nwc-lobby-clock') || {}).textContent,
      rows: document.querySelectorAll('.nwc-lobby-row').length,
      me: !!document.querySelector('.nwc-lobby-row.me .nwc-you'),
      art: document.querySelectorAll('.nwc-lobby-row .nwc-lobby-art img, .nwc-lobby-row .nwc-lobby-art canvas').length,
      count: (document.querySelector('#nwc-lobby-count') || {}).textContent
    }));
    await q.screenshot({ path: path.join(SHOTS, '1-lobby.png') });
    wrap('Lobby: 90 s countdown, lists you + 3 test pilots with their drone art, boss HP shown',
      lob.on && /^01:2[89]$/.test(lob.clock) && lob.rows === 4 && lob.me && lob.art === 4 && /4 pilots ready/.test(lob.count), JSON.stringify(lob));

    // --- countdown hits 0 → everyone enters together ---
    await edit("const t = Date.now() + 800; st.round.lobbyEnd = t; st.round.fightStart = t; st.round.fightEnd = t + 120000;");
    await w(2000);
    const ar = await q.evaluate(() => {
      const stage = document.querySelector('#nwc-arena'), man = document.querySelector('#nwc-man');
      const sb = stage && stage.getBoundingClientRect(), mb = man && man.getBoundingClientRect();
      const bg = document.querySelector('#nwc-arena .nwc-arena-bg');
      return {
        arena: !!document.querySelector('#nwc-raid.nwc-arena-mode'), bg: bg ? getComputedStyle(bg).backgroundImage : '',
        manFrac: sb && mb ? +(mb.height / sb.height).toFixed(2) : 0, stageH: sb ? Math.round(sb.height) : 0,
        minis: document.querySelectorAll('.nwc-mini').length, miniArt: document.querySelectorAll('.nwc-mini .nwc-mini-art img, .nwc-mini .nwc-mini-art canvas').length,
        you: !!document.querySelector('.nwc-mini.me'), clock: (document.querySelector('#nwc-timer') || {}).textContent,
        hp: (document.querySelector('#nwc-hp-label') || {}).textContent, moves: document.querySelectorAll('.nwc-move').length
      };
    });
    wrap('Arena: stadium background, WeBleedMan fills most of the stage, 4 mini drones (real art) incl. YOU, fight clock ~2:00, HP bar, moves',
      ar.arena && /arena\.webp/.test(ar.bg) && ar.manFrac >= 0.85 && ar.stageH >= 380 && ar.minis === 4 && ar.miniArt === 4 && ar.you && /0[12]:[0-5]\d/.test(ar.clock) && /\/ \d+ HP/.test(ar.hp) && ar.moves >= 1,
      JSON.stringify(ar));

    // player hit lands (keeps the harder target-and-circle game)
    const hit = await q.evaluate(async () => {
      const hp0 = parseInt(document.querySelector('#nwc-hp-label').textContent, 10);
      document.querySelector('.nwc-move').click();
      await new Promise(r => setTimeout(r, 250));
      const ov = document.querySelector('#nwc-timing');
      const had = !!(ov && document.querySelector('#nwc-timing-target'));
      if (ov) ov.dispatchEvent(new CustomEvent('nwc-test-lock', { detail: { snap: true } }));
      await new Promise(r => setTimeout(r, 650));
      return { had, hp0, hp1: parseInt(document.querySelector('#nwc-hp-label').textContent, 10), floats: document.querySelectorAll('.nwc-float').length };
    });
    await q.screenshot({ path: path.join(SHOTS, '2-arena-mid-fight.png') });
    wrap('Target-and-circle timing still drives the hit; boss HP drops and a damage number floats up', hit.had && hit.hp1 < hit.hp0 && hit.floats >= 1, JSON.stringify(hit));

    // boss punch/kick lands on drones: mirrored to the left side, hit animation + damage numbers
    let punch = null;
    for (let i = 0; i < 120 && !punch; i++) {
      await w(60);
      punch = await q.evaluate(() => {
        const man = document.querySelector('#nwc-man');
        const hitM = document.querySelectorAll('.nwc-mini.hit');
        const fl = document.querySelectorAll('.nwc-float.hurt, .nwc-float.ko');
        if (!man || !hitM.length || !fl.length || !/punch|kick/.test(man.src)) return null;
        const sides = Array.from(hitM).map(m => m.classList.contains('side-l') ? 'l' : 'r');
        return { pose: man.src.split('/').pop(), flip: man.classList.contains('flip'), sides, fx: document.querySelector('#nwc-fxl').childElementCount };
      });
    }
    if (punch) await q.screenshot({ path: path.join(SHOTS, '3-punch-lands.png') });
    wrap('WeBleedMan punches/kicks with a mirrored image toward the side he hits; hit drones shake and show damage',
      !!punch && punch.sides.every(s => (s === 'l') === punch.flip) && punch.fx <= 24, JSON.stringify(punch));
    // let him swing a while: particles stay capped, drones lose HP
    let maxFx = 0;
    for (let i = 0; i < 40; i++) { await w(100); maxFx = Math.max(maxFx, await q.evaluate(() => document.querySelector('#nwc-fxl').childElementCount)); }
    const hurt = await q.evaluate(() => Array.from(document.querySelectorAll('.nwc-mini-hp i')).map(i => i.style.width));
    wrap('Particles/floaters stay capped (≤ 24) and drones take damage', maxFx <= 24 && hurt.some(x => parseInt(x, 10) < 100), JSON.stringify({ maxFx, hurt }));
    // hidden tab → animations pause
    const paused = await q.evaluate(async () => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      await new Promise(r => setTimeout(r, 450));
      const on = document.querySelector('#nwc-raid').classList.contains('nwc-paused');
      delete document.hidden;
      await new Promise(r => setTimeout(r, 450));
      return { on, off: !document.querySelector('#nwc-raid').classList.contains('nwc-paused') };
    });
    wrap('Arena animations pause while the app is hidden and resume after', paused.on && paused.off, JSON.stringify(paused));

    // --- time runs out → loss ---
    await edit("st.round.fightEnd = Date.now() + 600;");
    await w(1800);
    const lost = await q.evaluate(() => ({
      on: !!document.querySelector('#nwc-lost'), time: (document.querySelector('.nwc-lost-time') || {}).textContent,
      hp: (document.querySelector('.nwc-lost-hp') || {}).textContent, retry: !!document.querySelector('#nwc-lost-retry'),
      rows: document.querySelectorAll('#nwc-lost .nwc-board-row').length
    }));
    await q.screenshot({ path: path.join(SHOTS, '4-time-up-loss.png') });
    wrap('Time up with HP left = loss screen (TIME!, HP left, team damage, Try again)', lost.on && lost.time === 'TIME!' && /HP left/.test(lost.hp) && lost.retry && lost.rows === 4, JSON.stringify(lost));

    // --- try again → new lobby → win ---
    await q.evaluate(() => document.querySelector('#nwc-lost-retry').click());
    await w(1200);
    const lob2 = await q.evaluate(k => ({ lobby: !!document.querySelector('#nwc-lobby'), n: JSON.parse(localStorage.getItem(k)).round.n }), key);
    await edit("const t = Date.now() + 500; st.round.lobbyEnd = t; st.round.fightStart = t; st.round.fightEnd = t + 120000;");
    await w(1800);
    await edit("const r = st.round; r.dmg = r.dmg || {}; const me = Object.keys(r.roster).find(k => !r.roster[k].bot); r.dmg[me] = (r.dmg[me] || 0) + r.maxHp;");
    await q.evaluate(() => { window.__nwcKoHoldMs = 2500; });
    await w(1800);
    const ko = await q.evaluate(() => ({ ko: !!document.querySelector('#nwc-ko'), fx: document.querySelectorAll('.nwc-confetti, .nwc-fw').length }));
    await q.screenshot({ path: path.join(SHOTS, '5-win-ko.png') });
    await w(2600);
    const tot = await q.evaluate(() => ({ totals: !!document.querySelector('#nwc-totals'), team: (document.querySelector('.nwc-totals-grid') || {}).textContent }));
    await q.screenshot({ path: path.join(SHOTS, '6-win-totals.png') });
    await q.evaluate(() => { const b = document.querySelector('#nwc-totals-next'); if (b) b.click(); });
    await w(2600);
    const drop = await q.evaluate(() => ({ cleared: !!document.querySelector('#nwc-cleared'), name: (document.querySelector('#nwc-drop-name') || {}).textContent }));
    await q.screenshot({ path: path.join(SHOTS, '7-win-drop.png') });
    wrap('Try again opens a new lobby; HP to 0 before time = KO with confetti/fireworks → totals (team of 4) → Next → drop',
      lob2.lobby && lob2.n === 2 && ko.ko && ko.fx > 10 && tot.totals && /Team\s*4/.test(tot.team) && drop.cleared && !!drop.name, JSON.stringify({ lob2, ko, tot, drop }));
    await q.close();
    if (L.errs.length) wrap('no page errors', false, L.errs.slice(0, 3).join(' | '));
  } catch (e) {
    wrap('test_nwc_arena ran without throwing', false, String(e && e.stack || e));
  }
  await L.close();
  console.log(fails ? `\n${fails} failed` : '\nall passed');
  process.exit(fails ? 1 : 0);
})();
