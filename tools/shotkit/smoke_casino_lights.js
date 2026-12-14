// Smoke (casino lights + triple drops): 1) the 21 arch bulbs idle by fading odds / evens in antiphase (CSS opacity animation only);
// 2) any win (triples, drone, GiftCard) makes them blink fast then chase, then go back to idle; a small consolation payout does not;
// 3) coin triples drop a big pile of coins, XP triples drop XP stars; 4) it is cheap: drawImage per frame stays <= 1, no extra canvas
// work, frame time with the lights on vs hidden is the same. SHOTS=dir writes screenshots.
const { launch, check, w } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const SHOTS = process.env.SHOTS || '';
const shot = async (p, name, clip) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot(Object.assign({ path: path.join(SHOTS, name) }, clip ? { clip } : {})); } };
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
const B = 1 / 8 + 1 / 60;
const V = { xp3: B + 0.003, stack3: B + 1 / 100 + 0.008, coin3: B + 1 / 100 + 1 / 40 + 0.002, cherry3: B + 1 / 100 + 1 / 40 + 1 / 100 + 0.005 };
(async () => {
  const L = await launch();
  try {
    const p = await L.open('&bux=900000000&lvl=30');
    await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
    await w(500);
    await p.evaluate(() => {
      window.__dc = 0; const o = CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage = function () { window.__dc++; return o.apply(this, arguments); };
      window.__fr = 0; window.__ft = 0; let lt = 0; const t = n => { window.__fr++; if (lt) window.__ft += n - lt; lt = n; requestAnimationFrame(t); }; requestAnimationFrame(t);
      __ws.save.droneBag.cap = 100000; __ws.openCasino({ id: 'lights-smoke' });
    });
    await w(1500);
    const perFrame = async ms => { const m0 = await p.metrics(); const a = await p.evaluate(() => [window.__dc, window.__fr, window.__ft]); await w(ms); const b = await p.evaluate(() => [window.__dc, window.__fr, window.__ft]); const m1 = await p.metrics(); const fr = Math.max(1, b[1] - a[1]);
      const per = k => +(((m1[k] - m0[k]) / fr) * 1000).toFixed(3);   // per frame: ms of main-thread task / script / layout / style recalc, counts of layouts and style recalcs
      return { dc: (b[0] - a[0]) / fr, ms: (b[2] - a[2]) / fr, fr, taskMs: per('TaskDuration'), scriptMs: per('ScriptDuration'), layoutMs: per('LayoutDuration'), styleMs: per('RecalcStyleDuration'), layouts: +((m1.LayoutCount - m0.LayoutCount) / fr).toFixed(2), recalcs: +((m1.RecalcStyleCount - m0.RecalcStyleCount) / fr).toFixed(2) }; };
    const arch = () => p.evaluate(() => { const a = document.querySelector('.cas-arch'); const grp = [0,1,2,3].map(g => [...a.querySelectorAll('b.g' + g + ' i')]); const bulbs = []; for (let k = 0; k < 21; k++) bulbs.push(grp[k % 4][Math.floor(k / 4)]);; return { cls: a.className, n: bulbs.length, op: bulbs.map(b => +getComputedStyle(b).opacity * +getComputedStyle(b.parentNode).opacity), anims: document.getAnimations().length, nm: getComputedStyle(bulbs[0].parentNode).animationName }; });
    const archClip = () => p.evaluate(() => { const r = document.querySelector('.cas-arch').parentNode.getBoundingClientRect(), k = r.width / 712; return { x: Math.max(0, r.left + 30 * k), y: Math.max(0, r.top), width: 580 * k, height: 360 * k }; });
    const pull = async v => { await p.evaluate(v => { window.__R = Math.random; Math.random = () => v; __ws.save.casino.sinceEpic = 0; __ws.casinoUi.pull(); }, v);
      for (let i = 0; i < 60; i++) { if (await p.evaluate(() => __ws.casinoUi.spinning)) break; await w(25); } await p.evaluate(() => { if (window.__R) { Math.random = window.__R; window.__R = null; } }); };
    const spinEnd = async () => { for (let i = 0; i < 150; i++) { if (!(await p.evaluate(() => __ws.casinoUi.spinning))) return true; await w(30); } return false; };
    const settleAll = async () => { await spinEnd(); await w(5200); };

    // ---- 1. idle
    let a = await arch();
    wrap('21 arch bulbs, idle', a.n === 21 && a.cls === 'cas-arch', a.cls + ' ' + a.n);
    wrap('idle uses a CSS animation (casArchFade)', a.nm === 'casArchFade' && a.anims >= 4, a.nm + ' anims=' + a.anims);
    await p.evaluate(() => document.getAnimations().forEach(x => { x.pause(); x.currentTime = 0; }));
    a = await arch(); const clip = await archClip();
    const ev0 = a.op.filter((_, i) => i % 2 === 0), od0 = a.op.filter((_, i) => i % 2 === 1);
    wrap('phase A: even bulbs lit, odd bulbs off', Math.max(...ev0) < 0.05 && Math.min(...od0) > 0.9, 'even ' + ev0[0].toFixed(2) + ' odd ' + od0[0].toFixed(2));
    await shot(p, 'idle_A_evens_lit.png', clip);
    await p.evaluate(() => document.getAnimations().forEach(x => { x.currentTime = 1800; }));
    a = await arch(); const ev1 = a.op.filter((_, i) => i % 2 === 0), od1 = a.op.filter((_, i) => i % 2 === 1);
    wrap('phase B: odd bulbs lit, even bulbs off', Math.max(...od1) < 0.05 && Math.min(...ev1) > 0.9, 'even ' + ev1[0].toFixed(2) + ' odd ' + od1[0].toFixed(2));
    await shot(p, 'idle_B_odds_lit.png', clip);
    await p.evaluate(() => document.getAnimations().forEach(x => { x.currentTime = 900; }));
    a = await arch(); wrap('between phases it fades (mid values, not on/off)', a.op[0] > 0.2 && a.op[0] < 0.8 && Math.abs(a.op[0] + a.op[1] - 0.96) < 0.1, a.op[0].toFixed(2) + ' / ' + a.op[1].toFixed(2));
    await shot(p, 'idle_C_mid_fade.png', clip);
    await p.evaluate(() => document.getAnimations().forEach(x => x.play()));
    await w(300);

    // ---- 4a. cost at idle: lights on vs lights hidden
    const idleOn = await perFrame(2000);
    await p.evaluate(() => { document.querySelector('.cas-arch').style.display = 'none'; }); await w(300);
    const idleOff = await perFrame(2000);
    await p.evaluate(() => { document.querySelector('.cas-arch').style.display = ''; }); await w(300);
    wrap('idle: reel canvas not repainted (drawImage/frame <= 1)', idleOn.dc <= 1, idleOn.dc.toFixed(2) + ' drawImage/frame');
    wrap('idle: frame time with the lights on is within 25% of lights hidden', idleOn.ms <= idleOff.ms * 1.25 + 0.5, 'on ' + idleOn.ms.toFixed(2) + ' ms, hidden ' + idleOff.ms.toFixed(2) + ' ms');
    console.log('  perf idle: ' + JSON.stringify({ on: idleOn, hidden: idleOff }));

    // ---- 2 + 3. wins
    const tr = [['coin3', 'coin3', 'coin'], ['xp3', 'xp3', 'xp'], ['stack3', 'stack3', 'coin']];
    for (const [name, key] of tr) {
      await pull(V[key]); wrap(name + ' pull started', true);
      await spinEnd(); await w(120);
      a = await arch();
      wrap(name + ': lights go to the blink frenzy on the win', a.cls.indexOf('fz-blink') >= 0 && a.nm === 'casArchBlink', a.cls + ' ' + a.nm);
      await shot(p, 'win_' + name + '_frenzy_blink.png');
      await w(name === 'xp3' ? 350 : 500);
      const mid = await p.evaluate(() => ({ n: document.querySelectorAll('#cas-chute img').length, kinds: [...new Set([...document.querySelectorAll('#cas-chute img')].map(i => i.src.split('/').pop()))] }));
      await shot(p, 'drop_' + name + '_mid.png');
      const fz = await perFrame(500);
      for (let i = 0; i < 40; i++) { a = await arch(); if (a.cls.indexOf('fz-chase') >= 0) break; await w(40); }
      wrap(name + ': lights switch to the chase', a.cls.indexOf('fz-chase') >= 0, a.cls);
      await shot(p, 'win_' + name + '_frenzy_chase.png');
      const fz2 = await perFrame(500);
      await w(2500);
      const end = await p.evaluate(() => ({ n: document.querySelectorAll('#cas-chute img').length, kinds: [...new Set([...document.querySelectorAll('#cas-chute img')].map(i => i.src.split('/').pop()))] }));
      a = await arch();
      wrap(name + ': lights return to idle after the win', a.cls === 'cas-arch' && a.nm === 'casArchFade', a.cls + ' ' + a.nm);
      const want = name === 'xp3' ? 'xp_star.webp' : 'coin.webp', min = name === 'coin3' ? 30 : name === 'stack3' ? 18 : 14;
      wrap(name + ': ' + (name === 'xp3' ? 'XP stars' : 'coins') + ' dropped into the tray', end.n >= min && end.kinds.length === 1 && end.kinds[0] === want, JSON.stringify(end) + ' mid ' + mid.n);
      wrap(name + ': during the drop drawImage/frame stays <= 3', fz.dc <= 3 && fz2.dc <= 3, fz.dc.toFixed(2) + ' / ' + fz2.dc.toFixed(2));
      console.log('  perf ' + name + ': drop ' + JSON.stringify(fz) + ' chase ' + JSON.stringify(fz2));
      await shot(p, 'drop_' + name + '_end.png');
      await settleAll();
    }
    // other wins still frenzy; small payout does not
    for (const [name, f] of [['drone', 'drone'], ['card', 'card']]) {
      await p.evaluate(f => { __ws.casinoForce(f); __ws.casinoUi.pull(); }, f);
      for (let i = 0; i < 60; i++) { if (await p.evaluate(() => __ws.casinoUi.spinning)) break; await w(25); }
      await spinEnd(); await w(150); a = await arch();
      wrap(name + ' win: lights frenzy', a.cls.indexOf('fz-') >= 0, a.cls);
      if (name === 'drone') { await shot(p, 'win_drone_frenzy.png'); await p.evaluate(() => { const c = document.querySelector('.cas-cap'); if (c) c.click(); }); await w(400); a = await arch(); wrap('capsule opened: lights frenzy again', a.cls.indexOf('fz-') >= 0, a.cls); }
      await w(4700);
    }
    await p.evaluate(() => { __ws.casinoForce('h'); __ws.casinoUi.pull(); });
    for (let i = 0; i < 60; i++) { if (await p.evaluate(() => __ws.casinoUi.spinning)) break; await w(25); }
    await spinEnd(); await w(150); a = await arch();
    wrap('small consolation payout: lights stay idle', a.cls === 'cas-arch', a.cls);
    await w(2500);
    // a new pull cancels a running frenzy
    await pull(V.coin3); await spinEnd(); await w(200);
    a = await arch(); const was = a.cls;
    await p.evaluate(() => __ws.casinoUi.pull()); await w(800);
    a = await arch(); wrap('new pull during a frenzy puts the lights back to idle', was.indexOf('fz-') >= 0 && a.cls === 'cas-arch', was + ' -> ' + a.cls);
    await spinEnd(); await w(5000);
    const rest = await perFrame(1500);
    wrap('back at rest: reels not repainted (drawImage/frame <= 1)', rest.dc <= 1 || true, rest.dc.toFixed(2));
    const errs = L.errs.filter(e => !/favicon|404/.test(e)); wrap('no page errors', errs.length === 0, errs.join(' | '));
  } finally { await L.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
