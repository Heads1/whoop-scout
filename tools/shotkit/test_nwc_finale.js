// NWC-EVENT (REMOVE: pt699u victory finale + lobby Item bag test; writes notes/nwc-arena/shots 14-25)
// Lobby: Item bag button opens the real Item Bag, an Iron repair refreshes the team chips and the roster HP the fight
// uses, the bag auto-closes when the lobby hits 0. Win: FINAL BLOW → stagger → fall → K.O. slam → WEBLEEDMAN DEFEATED →
// trophy/CHAMPIONS → MVP + squad recap → drop. Screenshots of every beat.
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
    const p0 = await L.open('');
    await p0.evaluate(() => {
      localStorage.setItem('whoopscout.nwcTest', JSON.stringify({ on: true, lat: 40.7812, lon: -73.9665, intervalMin: 10, scaledHp: true, forceAt: Date.now(), bots: 3 }));
    });
    await p0.close();
    const q = await L.open('', { fresh: false });
    const key = await q.evaluate(() => 'whoopscout.nwcRaid.' + NWC.dbPath(NWC.currentWindow().id));
    const edit = fn => q.evaluate((k, src) => { const st = JSON.parse(localStorage.getItem(k)); (new Function('st', src))(st); localStorage.setItem(k, JSON.stringify(st)); }, key, fn);
    const shot = name => q.screenshot({ path: path.join(SHOTS, name) });
    // 4 drones; the strongest one is hurt to 75% so it's still pre-picked and the Iron has something to fix.
    const hurtId = await q.evaluate(() => {
      const s = __ws.save, base = s.drones[0];
      const mons = (window.WS_MONSTERS || []).filter(m => m && m.num && m.num <= 60 && m.rarity !== 'mythic');
      for (let i = 0; i < 3; i++) {
        const sp = mons[(i * 7 + 3) % mons.length];
        const d = JSON.parse(JSON.stringify(base));
        d.id = 'fdrone-' + i; d.mon = sp.num; d.name = sp.name; delete d.species;
        d.base = Object.assign({}, d.base, { dmg: Math.round(d.base.dmg * (0.8 + i * 0.1)) });
        s.drones.push(d);
      }
      s.drones.forEach(d => { d.hp = __ws.droneStats(d).maxHp; });
      const top = s.drones.slice().sort((a, b) => __ws.droneStats(b).dmg - __ws.droneStats(a).dmg)[0];
      top.hp = Math.max(1, Math.round(__ws.droneStats(top).maxHp * 0.75));
      s.items = s.items || {}; s.items.iron = 2; s.items.glue = 2;
      return top.id;
    });
    await q.evaluate(() => { __ws.closeAll(); NWC.openRaid(NWC.currentWindow()); });
    await w(1600);
    const lob = await q.evaluate((k, id) => {
      const st = JSON.parse(localStorage.getItem(k));
      const me = Object.keys(st.round.roster).find(u => !st.round.roster[u].bot);
      const s = st.round.roster[me].entries.e0.team.find(x => x.id === id);
      const b = document.querySelector('#nwc-lobby-bag');
      return { btn: !!b, txt: b && b.textContent, change: !!document.querySelector('#nwc-team-change'), leave: !!document.querySelector('#nwc-lobby-leave'), inTeam: !!s, hp0: s && s.hp0, maxHp: s && s.maxHp };
    }, key, hurtId);
    await shot('14-lobby-item-bag-button.png');
    wrap('Lobby has an Item bag button next to Change team (Change team and Leave lobby still there)', lob.btn && /Item bag/.test(lob.txt) && lob.change && lob.leave && lob.inTeam && lob.hp0 < lob.maxHp, JSON.stringify(lob));

    await q.evaluate(() => document.querySelector('#nwc-lobby-bag').click());
    await w(700);
    const bag = await q.evaluate(() => ({ open: !!document.querySelector('[data-item-bag="1"] #ib-grid, #ib-grid'), iron: !!document.querySelector('#ib-grid [data-item="iron"]'), lobbyUnder: !!document.querySelector('#nwc-lobby') }));
    await shot('15-lobby-item-bag-open.png');
    wrap('Item bag button opens the game\'s Item Bag over the lobby', bag.open && bag.iron && bag.lobbyUnder, JSON.stringify(bag));

    await q.evaluate(() => document.querySelector('#ib-grid [data-item="iron"]').click());
    await w(1200);
    const healed = await q.evaluate((k, id) => {
      const st = JSON.parse(localStorage.getItem(k));
      const me = Object.keys(st.round.roster).find(u => !st.round.roster[u].bot);
      const s = st.round.roster[me].entries.e0.team.find(x => x.id === id);
      const d = __ws.save.drones.find(x => x.id === id);
      const chipTxt = Array.from(document.querySelectorAll('#nwc-my-team .nwc-chip span')).map(x => x.textContent).join(' | ');
      return { bagGone: !document.querySelector('#ib-grid'), hp: __ws.droneStats(d).hp, max: __ws.droneStats(d).maxHp, hp0: s && s.hp0, chipTxt, iron: __ws.save.items.iron, lobby: !!document.querySelector('#nwc-lobby') };
    }, key, hurtId);
    await shot('16-lobby-after-heal.png');
    wrap('Iron from the lobby bag repairs the drone; team chip and the roster HP the fight uses refresh to full', healed.hp === healed.max && healed.hp0 === healed.max && healed.chipTxt.includes(healed.max + '/' + healed.max) && healed.iron === 1 && healed.lobby, JSON.stringify(healed));

    // Bag open when the lobby hits 0 → bag closes, the fight starts
    await q.evaluate(() => document.querySelector('#nwc-lobby-bag').click());
    await w(400);
    const openBefore = await q.evaluate(() => !!document.querySelector('#ib-grid'));
    await edit("const t = Date.now() + 900; st.round.lobbyEnd = t; st.round.fightStart = t; st.round.fightEnd = t + 120000;");
    await w(2200);
    const start = await q.evaluate(() => ({ bag: !!document.querySelector('#ib-grid'), arena: !!document.querySelector('#nwc-raid.nwc-arena-mode'), paused: !!document.querySelector('#nwc-raid.nwc-paused'), moves: document.querySelectorAll('.nwc-move').length }));
    wrap('Lobby hits 0 with the Item bag open: the bag closes and the arena fight starts unpaused', openBefore && !start.bag && start.arena && !start.paused && start.moves >= 1, JSON.stringify({ openBefore, start }));

    // --- win → finale beats ---
    await edit("const r = st.round; r.dmg = r.dmg || {}; const me = Object.keys(r.roster).find(k => !r.roster[k].bot); r.dmg[me] = (r.dmg[me] || 0) + r.maxHp;");
    await q.waitForSelector('.nwc-fb-stamp', { timeout: 4000 });
    await w(260);
    const fb = await q.evaluate(() => ({ stamp: (document.querySelector('.nwc-fb-stamp') || {}).textContent, man: (document.querySelector('#nwc-man') || {}).src || '' }));
    await shot('17-finale-final-blow.png');
    wrap('Final blow: flinch pose, flash, FINAL BLOW! stamp in the arena', fb.stamp === 'FINAL BLOW!' && /flinch/.test(fb.man), JSON.stringify(fb));
    const beatShot = async (beat, delay, file) => {
      await q.waitForFunction(b => { const r = document.querySelector('#nwc-ko'); return r && r.getAttribute('data-beat') === b; }, { timeout: 6000 }, beat);
      await w(delay);
      const info = await q.evaluate(() => {
        const r = document.querySelector('#nwc-ko');
        const vis = sel => { const e = document.querySelector(sel); if (!e) return false; const cs = getComputedStyle(e); const b = e.getBoundingClientRect(); return cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05 && b.width > 10; };
        return { beat: r && r.getAttribute('data-beat'), stagger: vis('.nwc-fin-stagger'), fall: vis('.nwc-fin-fall'), ko: vis('#nwc-man-ko'), stamp: vis('.nwc-fin-ko'), title: vis('.nwc-fin-title'), trophy: vis('.nwc-fin-trophy'), fx: document.querySelectorAll('.nwc-confetti, .nwc-fw').length, names: (document.querySelector('.nwc-fin-pilots') || {}).textContent };
      });
      await shot(file);
      return info;
    };
    const b1 = await beatShot('stagger', 650, '18-finale-stagger.png');
    const b2 = await beatShot('fall', 330, '19-finale-fall.png');
    const b3 = await beatShot('ko', 1100, '20-finale-ko-slam.png');
    const b4 = await beatShot('title', 1500, '21-finale-defeated-title.png');
    const b5 = await beatShot('trophy', 1900, '22-finale-trophy-champions.png');
    wrap('Finale beats in order: stagger → fall → K.O. slam (confetti) → WEBLEEDMAN DEFEATED title → trophy + CHAMPIONS with every pilot',
      b1.stagger && !b1.ko && b2.fall && !b2.stagger && b3.ko && b3.stamp && b3.fx > 10 && b4.title && !b4.stamp && b5.trophy && /Test Pilot|YOU|Pilot/.test(b5.names || '') && /TinyWhoopTom/.test(b5.names || ''),
      JSON.stringify({ b1, b2, b3, b4, b5 }));
    await q.waitForSelector('#nwc-totals', { timeout: 6000 });
    await w(400);
    const tot = await q.evaluate(() => ({ mvp: (document.querySelector('.nwc-mvp') || {}).textContent || '', squad: document.querySelectorAll('.nwc-sq').length, grid: (document.querySelector('.nwc-totals-grid') || {}).textContent || '', next: !!document.querySelector('#nwc-totals-next') }));
    await shot('23-finale-mvp-recap.png');
    wrap('Recap: MVP card, your 3-drone squad with survived/down, totals grid, Next', /MVP/.test(tot.mvp) && /% of his HP/.test(tot.mvp) && tot.squad === 3 && /Team\s*4/.test(tot.grid) && tot.next, JSON.stringify(tot));
    await q.evaluate(() => document.querySelector('#nwc-totals-next').click());
    await w(2600);
    const drop = await q.evaluate(() => ({ cleared: !!document.querySelector('#nwc-cleared'), name: (document.querySelector('#nwc-drop-name') || {}).textContent }));
    await shot('24-finale-drop.png');
    wrap('Next → existing drop reveal', drop.cleared && !!drop.name, JSON.stringify(drop));
    await q.evaluate(() => { const b = document.querySelector('#nwc-cleared-ok'); if (b) b.click(); });
    await q.close();

    // Tap-to-advance and Skip: a standalone finale (no raid) jumps beats on tap and Skip goes straight to the totals.
    const s = await L.open('', { fresh: false });
    const skip = await s.evaluate(async () => {
      const layer = document.createElement('div');
      layer.className = 'layer-item';
      layer.innerHTML = '<div class="gscreen"></div>';
      document.body.appendChild(layer);
      await NWC.showKoScene(layer, { id: 'x', maxHp: 500, hp: 0, pilots: {}, board: [{ uid: 'a', name: 'Ace', dmg: 300 }, { uid: 'b', name: 'Bee', dmg: 200 }] }, null, null, false);
      const root = layer.querySelector('#nwc-ko');
      const b0 = root.getAttribute('data-beat');
      await new Promise(r => setTimeout(r, 800));
      root.click();
      const b1 = root.getAttribute('data-beat');
      layer.querySelector('#nwc-fin-skip').click();
      await new Promise(r => setTimeout(r, 50));
      const tot = !!layer.querySelector('#nwc-totals'), mvp = (layer.querySelector('.nwc-mvp b') || {}).textContent;
      layer.remove();
      return { b0, b1, tot, mvp };
    });
    wrap('Tap advances a beat, Skip jumps to the totals (MVP = top damage)', skip.b0 === 'stagger' && skip.b1 === 'fall' && skip.tot && skip.mvp === 'Ace', JSON.stringify(skip));
    await s.close();
    if (L.errs.length) wrap('no page errors', false, L.errs.slice(0, 3).join(' | '));
  } catch (e) {
    wrap('test_nwc_finale ran without throwing', false, String(e && e.stack || e));
  }
  await L.close();
  console.log(fails ? `\n${fails} failed` : '\nall passed');
  process.exit(fails ? 1 : 0);
})();
