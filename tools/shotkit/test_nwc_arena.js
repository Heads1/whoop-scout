// NWC-EVENT (REMOVE: arena, lobby, 3-drone team test; writes notes/nwc-arena/shots)
// pt691u: WeBleedMan arena raid — pre-lobby (90 s default) with 3-drone team pick, timed fight, party-scaled HP, mini
// drones, boss punches/kicks (mirrored), permanent drone KOs with auto-switch, out → leave to repair → re-enter mid-fight,
// solo out-for-good, time-up loss, win → KO/totals. Also saves screenshots to notes/nwc-arena/shots.
const path = require('path'), fs = require('fs');
const { launch, check, w } = require('./xmas_smoke_lib');
// NWC-EVENT hard off switch: this smoke tests the event itself, so it unlocks the kill flag in-test (shipped default stays locked).
const SHOTS = path.resolve(__dirname, '../../notes/nwc-arena/shots');
fs.mkdirSync(SHOTS, { recursive: true });
(async () => {
  const L = await launch({ nwcUnlock: true });
  let fails = 0;
  const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
  try {
    // --- pure model checks (same code the game runs) ---
    const p0 = await L.open('');
    const model = await p0.evaluate(() => {
      const M = NWC.model;
      const T = (atk, tag) => [0, 1, 2].map(i => ({ id: tag + i, atk, pow: 80, maxHp: 270, hp0: 270 }));
      const R = (n, atk) => { const o = {}; for (let i = 0; i < n; i++) o['p' + i] = { atk: atk || 58, pow: 80, maxHp: 270, joinedAt: i, entries: { e0: { at: 0, team: T(atk || 58, 'p' + i + 'd') } } }; return o; };
      const hp1 = M.roundMaxHp(R(1), 120000), hp4 = M.roundMaxHp(R(4), 120000), hpS = M.roundMaxHp(R(1, 116), 120000);
      const r4 = { n: 1, rid: 'x', fightStart: 0, fightEnd: 120000, roster: R(4) };
      const a = M.teamTracker(r4, 'x'), b = M.teamTracker(JSON.parse(JSON.stringify(r4)), 'x');
      a.advance(120000); b.advance(120000);
      const same = JSON.stringify(a.attacks) === JSON.stringify(b.attacks) && a.attacks.length > 30;
      const sides = a.attacks.some(x => x.side === 0) && a.attacks.some(x => x.side === 1) && a.attacks.some(x => x.move === 'kick') && a.attacks.some(x => x.move === 'punch');
      // solo, fragile team: each death is permanent, next drone auto-switches in, 3 down = out = wipe
      const rs = { n: 1, rid: 's', fightStart: 0, fightEnd: 120000, roster: { me: { joinedAt: 0, entries: { e0: { at: 0, team: T(58, 'm').map(x => Object.assign(x, { hp0: 1 })) } } } } };
      const ts = M.teamTracker(rs, 's');
      const ev = [];
      ts.advance(120000, e => { if (e.type === 'attack') for (const h of e.attack.hits) ev.push(h); });
      const kos = ev.filter(h => h.ko);
      const soloOk = kos.length === 3 && kos[0].switchedTo === 1 && kos[1].switchedTo === 2 && kos[2].out && ts.P.me.out && ts.P.me.slots.every(x => x.dead) && ts.wiped(120000);
      // team: fragile pilot goes out, re-entry (fresh 3) brings them back mid-fight; no wipe while a teammate flies
      const rt = { n: 1, rid: 't', fightStart: 0, fightEnd: 120000, roster: R(2) };
      rt.roster.p0.entries.e0.team.forEach(x => { x.hp0 = 1; });
      const tt = M.teamTracker(rt, 't');
      tt.advance(60000);
      const outAt = tt.P.p0.outAt, out1 = tt.P.p0.out, wipe1 = tt.wiped(60000);
      rt.roster.p0.entries.e1 = { at: 61500, team: T(58, 'p0r') };
      const tt2 = M.teamTracker(rt, 't');
      tt2.advance(62000);
      const back = !tt2.P.p0.out && tt2.P.p0.entryKey === 'e1' && tt2.P.p0.slots[0].id === 'p0r0' && tt2.P.p0.entries === 2;
      return {
        hp1, hp4, hpS, sameRatio: hp4 > 3.4 * hp1 && hp4 < 4.8 * hp1, strongMore: hpS > hp1 * 1.5 && hpS < hp1 * 2,
        same, sides, soloOk, kos: kos.length, teamOut: out1 && outAt > 0 && !wipe1, back,
        dmg: M.hitDamage(58, 80, 1, () => 0.5), miss: M.hitDamage(58, 80, 0, Math.random),
        lobby: NWC.lobbyMs(), round: NWC.roundMs()
      };
    });
    wrap('model: HP scales with pilots and drone damage; the fight replay is deterministic, uses both sides, punches and kicks; KOs are permanent with auto-switch, 3 down = out (solo = wipe); a re-entry brings a fresh 3 mid-fight',
      model.sameRatio && model.strongMore && model.same && model.sides && model.soloOk && model.teamOut && model.back && model.dmg > 60 && model.miss === 0 && model.lobby === 90000 && model.round === 120000,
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
    // A bag with 6 drones so there are spares for the re-entry.
    const addDrones = pg => pg.evaluate(() => {
      const s = __ws.save, base = s.drones[0];
      const mons = (window.WS_MONSTERS || []).filter(m => m && m.num && m.num <= 60 && m.rarity !== 'mythic');
      for (let i = 0; i < 5; i++) {
        const sp = mons[(i * 7 + 3) % mons.length];
        const d = JSON.parse(JSON.stringify(base));
        d.id = 'tdrone-' + i; d.mon = sp.num; d.name = sp.name; delete d.species;
        d.base = Object.assign({}, d.base, { dmg: Math.round(d.base.dmg * (0.8 + i * 0.12)) });
        d.hp = 9999;
        s.drones.push(d);
      }
      s.drones.forEach(d => { d.hp = __ws.droneStats(d).maxHp; });
      return s.drones.length;
    });

    const q = await L.open('', { fresh: false });
    const key = await q.evaluate(() => 'whoopscout.nwcRaid.' + NWC.dbPath(NWC.currentWindow().id));
    const edit = fn => q.evaluate((k, src) => { const st = JSON.parse(localStorage.getItem(k)); (new Function('st', src))(st); localStorage.setItem(k, JSON.stringify(st)); }, key, fn);
    const nDrones = await addDrones(q);

    // --- lobby ---
    await q.evaluate(() => { __ws.closeAll(); NWC.openRaid(NWC.currentWindow()); });
    await w(1500);
    const lob = await q.evaluate(k => {
      const st = JSON.parse(localStorage.getItem(k));
      const me = Object.keys(st.round.roster).find(u => !st.round.roster[u].bot);
      const team = st.round.roster[me].entries.e0.team;
      const save = __ws.save;
      const power = d => { const s = __ws.droneStats(d); return s.dmg; };
      const top3 = save.drones.slice().sort((a, b) => power(b) - power(a)).slice(0, 3).map(d => power(d));
      return {
        on: !!document.querySelector('#nwc-lobby'),
        clock: (document.querySelector('#nwc-lobby-clock') || {}).textContent,
        rows: document.querySelectorAll('.nwc-lobby-row').length,
        me: !!document.querySelector('.nwc-lobby-row.me .nwc-you'),
        art: document.querySelectorAll('.nwc-lobby-row .nwc-lobby-art img, .nwc-lobby-row .nwc-lobby-art canvas').length,
        chips: document.querySelectorAll('#nwc-my-team .nwc-chip:not(.empty)').length,
        count: (document.querySelector('#nwc-lobby-count') || {}).textContent,
        team: team.map(s => s.id), strongest: team.map(s => s.atk).sort((a, b) => b - a).join() === top3.sort((a, b) => b - a).join()
      };
    }, key);
    await q.screenshot({ path: path.join(SHOTS, '1-lobby.png') });
    wrap('Lobby: 90 s countdown, your 3 strongest drones pre-picked, every pilot row shows all 3 drones, boss HP shown',
      nDrones >= 6 && lob.on && /^01:2[89]$/.test(lob.clock) && lob.rows === 4 && lob.me && lob.art === 12 && lob.chips === 3 && lob.team.length === 3 && lob.strongest && /4 pilots ready/.test(lob.count), JSON.stringify(lob));
    // change team: open the picker, swap the first pick for a bench drone
    await q.evaluate(() => document.querySelector('#nwc-team-change').click());
    await w(300);
    const pk = await q.evaluate(() => {
      const items = Array.from(document.querySelectorAll('.nwc-pick'));
      const on = items.filter(b => b.classList.contains('on')).length;
      const offB = items.find(b => !b.classList.contains('on'));
      const onB = items.find(b => b.classList.contains('on'));
      onB.click();
      const off2 = Array.from(document.querySelectorAll('.nwc-pick')).find(b => b.dataset.pick === offB.dataset.pick);
      off2.click();
      return { items: items.length, on, swapIn: offB.dataset.pick, swapOut: onB.dataset.pick };
    });
    await q.screenshot({ path: path.join(SHOTS, '8-lobby-team-pick.png') });
    await q.evaluate(() => document.querySelector('#nwc-pick-done').click());
    await w(900);
    const pk2 = await q.evaluate(k => { const st = JSON.parse(localStorage.getItem(k)); const me = Object.keys(st.round.roster).find(u => !st.round.roster[u].bot); return st.round.roster[me].entries.e0.team.map(s => s.id); }, key);
    wrap('Lobby: "Change team" picker lists ready drones (3 pre-ticked); swapping one updates your roster team',
      pk.items >= 6 && pk.on === 3 && pk2.length === 3 && pk2.includes(pk.swapIn) && !pk2.includes(pk.swapOut), JSON.stringify({ pk, pk2 }));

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
        hp: (document.querySelector('#nwc-hp-label') || {}).textContent, moves: document.querySelectorAll('.nwc-move').length,
        strip: document.querySelectorAll('#nwc-team-strip .nwc-ts').length, active: document.querySelectorAll('#nwc-team-strip .nwc-ts.active').length
      };
    });
    wrap('Arena: stadium background, WeBleedMan fills most of the stage, 4 mini drones (real art) incl. YOU, fight clock ~2:00, HP bar, moves, your 3-drone team strip (1 flying)',
      ar.arena && /arena\.webp/.test(ar.bg) && ar.manFrac >= 0.85 && ar.stageH >= 380 && ar.minis === 4 && ar.miniArt === 4 && ar.you && /0[12]:[0-5]\d/.test(ar.clock) && /\/ \d+ HP/.test(ar.hp) && ar.moves >= 1 && ar.strip === 3 && ar.active === 1,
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

    // --- permanent KO + auto-switch: make your lead drone fragile (test edit), wait for his next hit on you ---
    const meKey = "const me = Object.keys(st.round.roster).find(u => !st.round.roster[u].bot); const tm = st.round.roster[me].entries.e0.team;";
    await edit(meKey + " tm[0].hp0 = 1;");
    let sw = null;
    for (let i = 0; i < 400 && !sw; i++) {
      await w(100);
      sw = await q.evaluate(() => {
        const ts = document.querySelectorAll('#nwc-team-strip .nwc-ts');
        if (!ts.length || !ts[0].classList.contains('dead')) return null;
        return { dead0: true, x: !!ts[0].querySelector('.nwc-ts-x'), active1: ts[1].classList.contains('active'), moves: document.querySelectorAll('.nwc-move:not([disabled])').length, status: document.querySelector('#nwc-me-status').textContent };
      });
    }
    await w(450);
    await q.screenshot({ path: path.join(SHOTS, '9-drone-down-switch.png') });
    const real0 = await q.evaluate(k => { const st = JSON.parse(localStorage.getItem(k)); const me = Object.keys(st.round.roster).find(u => !st.round.roster[u].bot); const id = st.round.roster[me].entries.e0.team[0].id; const d = __ws.save.drones.find(x => x.id === id); return { id, hp: __ws.droneStats(d).hp }; }, key);
    wrap('KO is permanent: the dead drone greys out with ✖, the next drone auto-switches in (moves stay live), and the real drone in your bag is Crashed (0 HP) like a normal battle',
      !!sw && sw.x && sw.active1 && sw.moves >= 1 && real0.hp === 0, JSON.stringify({ sw, real0 }));
    // --- whole team down → out; leave to repair; re-enter mid-fight with a fresh 3 ---
    await edit(meKey + " tm[1].hp0 = 1; tm[2].hp0 = 1;");
    let out = null;
    for (let i = 0; i < 500 && !out; i++) {
      await w(100);
      out = await q.evaluate(() => {
        const o = document.querySelector('#nwc-out');
        if (!o || o.hidden || o.dataset.state !== 'out') return null;
        return { h: o.querySelector('.nwc-out-h').textContent, repair: !!o.querySelector('#nwc-out-repair'), dead: document.querySelectorAll('#nwc-team-strip .nwc-ts.dead').length, mini: !!document.querySelector('.nwc-mini.me.out'), movesOff: Array.from(document.querySelectorAll('.nwc-move')).every(b => b.disabled), q: document.querySelector('#nwc-quorum').textContent };
      });
    }
    await w(300);
    await q.screenshot({ path: path.join(SHOTS, '10-team-down-leave-to-repair.png') });
    wrap('All 3 down in a team fight: "Your team is down" card with Leave to repair, all 3 greyed, your mini drone OUT, moves off, others keep fighting',
      !!out && out.repair && out.dead === 3 && out.mini && out.movesOff && /3\/4 pilots flying/.test(out.q), JSON.stringify(out));
    await q.evaluate(() => document.querySelector('#nwc-out-repair').click());
    await w(700);
    const hub = await q.evaluate(() => ({ hub: /Repair Bench/.test(document.body.textContent), raid: !!document.querySelector('#nwc-raid') }));
    wrap('Leave to repair closes the arena and opens the Repair Bench', hub.hub && !hub.raid, JSON.stringify(hub));
    await q.evaluate(() => { __ws.closeAll(); NWC.openRaid(NWC.currentWindow()); });
    await w(1500);
    const re = await q.evaluate(k => {
      const st = JSON.parse(localStorage.getItem(k)); const me = Object.keys(st.round.roster).find(u => !st.round.roster[u].bot);
      const dead = st.round.roster[me].entries.e0.team.map(s => s.id);
      return { on: !!document.querySelector('#nwc-reenter'), chips: document.querySelectorAll('#nwc-my-team .nwc-chip:not(.empty)').length, go: !document.querySelector('#nwc-re-go').disabled, sub: document.querySelector('#nwc-re-sub').textContent, dead };
    }, key);
    await q.screenshot({ path: path.join(SHOTS, '11-reenter-pick.png') });
    await q.evaluate(() => document.querySelector('#nwc-re-go').click());
    await w(2600);
    const back = await q.evaluate(k => {
      const st = JSON.parse(localStorage.getItem(k)); const me = Object.keys(st.round.roster).find(u => !st.round.roster[u].bot);
      const e1 = st.round.roster[me].entries.e1;
      return { arena: !!document.querySelector('#nwc-raid'), e1: e1 ? e1.team.map(s => s.id) : [], strip: document.querySelectorAll('#nwc-team-strip .nwc-ts:not(.dead)').length, outHidden: document.querySelector('#nwc-out').hidden, mini: !document.querySelector('.nwc-mini.me.out'), clock: document.querySelector('#nwc-timer').textContent };
    }, key);
    await q.screenshot({ path: path.join(SHOTS, '12-reentry-mid-fight.png') });
    wrap('Re-entry: the gym offers a fresh 3 (crashed drones excluded) → Fly back in → back in the same fight mid-clock with 3 live drones',
      re.on && re.chips === 3 && re.go && back.arena && back.e1.length === 3 && back.e1.every(id => !re.dead.includes(id)) && back.strip === 3 && back.outHidden && back.mini, JSON.stringify({ re, back }));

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

    // --- solo: all 3 down = out for good (no re-entry), that's the loss ---
    const sp = await L.open('');
    await sp.evaluate(() => localStorage.setItem('whoopscout.nwcTest', JSON.stringify({ on: true, lat: 40.7812, lon: -73.9665, intervalMin: 10, scaledHp: true, forceAt: Date.now(), bots: 0 })));
    await sp.close();
    const s2 = await L.open('', { fresh: false });
    await addDrones(s2);
    const key2 = await s2.evaluate(() => 'whoopscout.nwcRaid.' + NWC.dbPath(NWC.currentWindow().id));
    await s2.evaluate(() => { window.__nwcLobbyMs = 0; __ws.closeAll(); NWC.openRaid(NWC.currentWindow()); });
    await w(1500);
    await s2.evaluate(k => { const st = JSON.parse(localStorage.getItem(k)); const me = Object.keys(st.round.roster)[0]; st.round.roster[me].entries.e0.team.forEach(x => { x.hp0 = 1; }); localStorage.setItem(k, JSON.stringify(st)); }, key2);
    let solo = null;
    for (let i = 0; i < 400 && !solo; i++) {
      await w(100);
      solo = await s2.evaluate(k => {
        if (!document.querySelector('#nwc-lost')) return null;
        const st = JSON.parse(localStorage.getItem(k));
        return { head: document.querySelector('.nwc-lost-time').textContent, title: document.querySelector('.nwc-cleared-title').textContent, sub: (document.querySelector('.nwc-lost-sub') || {}).textContent || '', why: st.round.lostWhy, result: st.round.result, left: st.round.fightEnd - Date.now() };
      }, key2);
    }
    await w(300);
    await s2.screenshot({ path: path.join(SHOTS, '13-solo-out-for-good.png') });
    wrap('Solo: all 3 drones down ends the raid at once as a loss (OUT!, no re-entry, clock still running)',
      !!solo && solo.head === 'OUT!' && /no re-entry/.test(solo.sub) && solo.why === 'wipe' && solo.result === 'lost' && solo.left > 10000, JSON.stringify(solo));
    await s2.close();
    if (L.errs.length) wrap('no page errors', false, L.errs.slice(0, 3).join(' | '));
  } catch (e) {
    wrap('test_nwc_arena ran without throwing', false, String(e && e.stack || e));
  }
  await L.close();
  console.log(fails ? `\n${fails} failed` : '\nall passed');
  process.exit(fails ? 1 : 0);
})();
