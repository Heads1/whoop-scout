// Smoke (casino freeze report, pt847u): the casino screen must never hang or lock.
// 1) the reel canvas is not repainted every frame any more (drawImage calls per frame: 0 at rest, ~1 while the win outline pulses on
//    the cached reels, about a hundred while the reels move (merged rows, was ~600)) and the cached painter is pixel-identical to the full painter;
// 2) a throwing sound / spin / reveal can not kill the animation loop or leave the machine locked, a pull that throws before paying
//    anything gives the $H and counters back, and a spin that never ends is ended by force;
// 3) a run of real animated pulls (lever, capsule taps, quick re-pulls, forced shinies) never gets stuck and leaks nothing (heap, DOM nodes).
// SPINS env: number of animated pulls in part 3 (default 24).
const { launch, check, w } = require('./xmas_smoke_lib');
const N = parseInt(process.env.SPINS || '24', 10);
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
(async () => {
  const L = await launch();
  try {
    const p = await L.open('&bux=900000000&lvl=30');
    await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625 });
    await w(500);
    await p.evaluate(() => {
      window.__dc = 0; const o = CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage = function () { window.__dc++; return o.apply(this, arguments); };
      window.__fr = 0; const t = () => { window.__fr++; requestAnimationFrame(t); }; requestAnimationFrame(t);
      __ws.save.droneBag.cap = 100000; __ws.openCasino({ id: 'freeze-smoke' });
    });
    await w(1500);
    const perFrame = async ms => { const a = await p.evaluate(() => [window.__dc, window.__fr]); await w(ms); const b = await p.evaluate(() => [window.__dc, window.__fr]); const fr = Math.max(1, b[1] - a[1]); return (b[0] - a[0]) / fr; };
    const pull = async force => { for (let i = 0; i < 60; i++) { const ok = await p.evaluate(f => { if (f) __ws.casinoForce(f); return __ws.casinoUi.pull(); }, force || null); if (ok) return true; await w(100); } return false; };
    const waitIdle = async () => { for (let i = 0; i < 150; i++) { if (!(await p.evaluate(() => __ws.casinoUi.spinning))) return true; await w(100); } return false; };

    // ---- 1. painting cost
    const idle = await perFrame(1500);
    wrap('reels at rest: no repaint every frame (drawImage/frame <= 1)', idle <= 1, idle.toFixed(1));
    await pull('h');
    await w(1300);
    const spin = await perFrame(800);
    wrap('reels still paint every frame while they spin', spin > 30, spin.toFixed(0) + ' drawImage/frame');
    wrap('spin finishes', await waitIdle()); await w(600);
    const small = await perFrame(1500);
    wrap('after a small payout the reels are not repainted (<= 1/frame)', small <= 1, small.toFixed(1));
    const c0 = await p.evaluate(() => __ws.casinoUi.cacheCheck());
    wrap('cached painter == full painter, reels at rest (0 differing bytes)', c0 && c0.diff === 0, JSON.stringify(c0));
    await pull('drone');
    await w(1500); wrap('drone spin finishes', await waitIdle()); await w(700);
    const win = await perFrame(1500);
    wrap('win outline pulse uses the cached reels (<= 3 drawImage/frame)', win <= 3, win.toFixed(1));
    const c1 = await p.evaluate(() => __ws.casinoUi.cacheCheck());
    wrap('cached painter == full painter during the win pulse (0 differing bytes)', c1 && c1.diff === 0, JSON.stringify(c1));
    await p.evaluate(() => { const c = document.querySelector('.cas-cap'); if (c) c.click(); }); await w(2500);

    // ---- 2. a throwing step does not kill the loop or lock the machine
    await p.evaluate(() => { window.__sfxPlay = WhoopSfx.play; WhoopSfx.play = function () { throw new Error('sfx boom'); }; });
    const pulled = await pull('h');
    wrap('pull starts with a throwing sound', pulled);
    await w(800);
    wrap('with a throwing sound, the spin still finishes (loop not dead, machine unlocks)', await waitIdle());
    await p.evaluate(() => { WhoopSfx.play = window.__sfxPlay; });
    const again = await pull('h'); await w(800);
    wrap('and the next pull works', again === true && (await waitIdle()));
    await w(500);
    // a pull that throws before paying anything: charge and counters come back, machine stays usable
    const before = await p.evaluate(() => ({ bux: __ws.save.bux, spent: __ws.save.casino.spent, spins: __ws.save.casino.spins, n: __ws.save.drones.length }));
    const thrown = await p.evaluate(() => { const it = __ws.save.items; __ws.save.items = null; __ws.casinoForce('card'); let r; try { r = __ws.casinoSpin(); } catch (e) { r = { threw: String(e) }; } __ws.save.items = it; return r; });
    wrap('(sanity) a raw casinoSpin with broken items throws', !!(thrown && thrown.threw), JSON.stringify(thrown).slice(0, 80));
    await p.evaluate(() => { __ws.save.bux = __ws.save.bux; });
    const b2 = await p.evaluate(() => ({ bux: __ws.save.bux, spent: __ws.save.casino.spent, spins: __ws.save.casino.spins }));
    // through the screen (casinoSpinSafe): same failure, but refunded
    await p.evaluate(() => { window.__items = __ws.save.items; __ws.save.items = null; });
    await pull('card');
    await w(1200);
    await p.evaluate(() => { __ws.save.items = window.__items; });
    await w(500);
    const b3 = await p.evaluate(() => ({ bux: __ws.save.bux, spent: __ws.save.casino.spent, spins: __ws.save.casino.spins, spinning: __ws.casinoUi.spinning }));
    wrap('screen pull that throws before paying: $H and counters restored, no spin started', b3.bux === b2.bux && b3.spent === b2.spent && b3.spins === b2.spins && !b3.spinning, JSON.stringify({ b2, b3 }));
    // a spin that never ends is ended by force (clock jump past SPIN_MAX_MS)
    await pull('h');
    await w(900);
    const spinningNow = await p.evaluate(() => __ws.casinoUi.spinning);
    await p.evaluate(() => { const r = performance.now.bind(performance); performance.now = () => r() + 60000; });
    await w(700);
    const after = await p.evaluate(() => __ws.casinoUi.spinning);
    await p.evaluate(() => { performance.now = Performance.prototype.now.bind(performance); });
    wrap('watchdog: a spin past 12 s is ended by force and the machine unlocks', spinningNow === true && after === false, 'before ' + spinningNow + ' after ' + after);
    const pull3 = await pull('h'); await w(800);
    wrap('machine works after the watchdog fired', pull3 === true && (await waitIdle()));
    await p.evaluate(() => __ws.closeAll()); await w(600);

    // ---- 3. animated pulls: never stuck, nothing grows
    await p.evaluate(() => { __ws.openCasino({ id: 'freeze-smoke-2' }); });
    await w(1000);
    const m0 = await p.metrics();
    let stuck = 0;
    for (let i = 1; i <= N; i++) {
      await p.evaluate(sh => {
        if (sh) { const real = Math.random, d0 = __ws.save.drones.length; Math.random = () => { if (__ws.save.drones.length > d0) { Math.random = real; return real(); } return 0.005; }; setTimeout(() => { Math.random = real; }, 3000); }
      }, i % 3 === 0);
      await pull();
      for (let t = 0; t < 800; t += 50) { if (await p.evaluate(() => __ws.casinoUi.spinning)) break; await w(50); }
      let t = 0; while (t < 15000 && (await p.evaluate(() => __ws.casinoUi.spinning))) { await w(100); t += 100; }
      if (t >= 15000) { stuck++; break; }
      if (i % 2 === 0) await p.evaluate(() => { const c = document.querySelector('.cas-cap'); if (c) c.click(); });
      await w(i % 4 === 0 ? 50 : 500);
    }
    const m1 = await p.metrics();
    const grow = await p.evaluate(() => ({ chute: document.getElementById('cas-chute').childElementCount, fx: document.getElementById('cas-fx').childElementCount, shiny: __ws.save.drones.filter(d => d.shiny).length }));
    wrap(N + ' animated pulls (lever, capsule taps, quick re-pulls, forced shinies): never stuck', stuck === 0, JSON.stringify(grow));
    wrap('no leak: JS heap grew < 8 MB and DOM nodes < +400', (m1.JSHeapUsedSize - m0.JSHeapUsedSize) < 8e6 && (m1.Nodes - m0.Nodes) < 400, 'heap ' + ((m1.JSHeapUsedSize - m0.JSHeapUsedSize) / 1e6).toFixed(1) + 'MB nodes ' + (m1.Nodes - m0.Nodes));
    wrap('no page errors', L.errs.length === 0, JSON.stringify(L.errs.slice(0, 3)));
  } finally { await L.close(); }
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
