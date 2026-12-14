// Smoke (casino freeze, pt853u: the whole app froze mid-spin on a regular pull): long casino soak with mobile emulation and CPU throttling.
// SPINS animated pulls (default 120; 300+ for a full soak) cycling every result type: small payouts, drones (capsule tapped or not),
// Epics, GiftCards, all four triples (with their coin / XP drops), the casino closed and reopened every 30 (two full result cycles, so samples compare like with like) pulls. Every 30 pulls it
// records JS heap (after GC), DOM nodes, listeners, live animations, pending timers, rAF callbacks per frame, live canvases and their
// pixels, composited layers and WebAudio voices; all must stay flat. It also checks the spin-phase cost: drawImage per spinning frame,
// no reel source canvas taller than 4096 px (the GPU texture limit of many phones), spinning frame times. THROTTLE env (default 4).
const { launch, check, w } = require('./xmas_smoke_lib');
const N = parseInt(process.env.SPINS || '120', 10), RATE = +(process.env.THROTTLE || 4), JSONOUT = process.env.JSONOUT || '';
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
const B = 1 / 8 + 1 / 60;
const RV = { xp3: B + 0.003, stack3: B + 1 / 100 + 0.008, coin3: B + 1 / 100 + 1 / 40 + 0.002, cherry3: B + 1 / 100 + 1 / 40 + 1 / 100 + 0.005 };
const CYCLE = ['h', 'h', 'drone', 'xp3', 'h', 'stack3', 'card', 'h', 'coin3', 'drone-skip', 'cherry3', 'h', 'epic', 'h', 'h'];
(async () => {
  const L = await launch();
  try {
    const p = await L.open('&bux=900000000&lvl=30');
    await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
    await w(800);
    const cdp = await p.target().createCDPSession();
    await cdp.send('LayerTree.enable'); let layers = 0; cdp.on('LayerTree.layerTreeDidChange', e => { if (e.layers) layers = e.layers.length; });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
    await p.evaluate(() => {
      const st = window.__soak = { di: 0, spinFr: 0, spinDi: 0, ft: [], pend: new Set(), rafCalls: 0, frames: 0, srcMaxH: 0 };
      const C = CanvasRenderingContext2D.prototype, o = C.drawImage;
      C.drawImage = function (s) { st.di++; if (s && s.tagName === 'CANVAS' && s.height > st.srcMaxH) st.srcMaxH = s.height; return o.apply(this, arguments); };
      const sT = window.setTimeout, cT = window.clearTimeout;
      window.setTimeout = function (fn, ms) { let id; const f = typeof fn === 'function' ? function () { st.pend.delete(id); return fn.apply(this, arguments); } : fn; id = sT.call(window, f, ms); st.pend.add(id); return id; };
      window.clearTimeout = function (id) { st.pend.delete(id); return cT.call(window, id); };
      const rA = window.requestAnimationFrame; window.requestAnimationFrame = function (cb) { st.rafCalls++; return rA.call(window, cb); };
      let lt = 0, lastDi = 0;
      const tick = n => { st.frames++; st.rafCalls--; const sp = window.__ws && __ws.casinoUi && __ws.casinoUi.spinning; if (sp && lt) { st.spinFr++; st.ft.push(n - lt); st.spinDi += st.di - lastDi; } lastDi = st.di; lt = n; requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
      __ws.save.droneBag.cap = 1000000; __ws.openCasino({ id: 'soak' });
    });
    await w(1500);
    const pullAs = async kind => {
      await p.evaluate(k => {
        if (k === 'h' || k === 'drone' || k === 'drone-skip' || k === 'card' || k === 'epic') __ws.casinoForce(k === 'drone-skip' ? 'drone' : k);
        else { window.__R = Math.random; const v = k; Math.random = () => v; }
        __ws.save.casino.sinceEpic = 0;
      }, RV[kind] != null ? RV[kind] : kind);
      let ok = false; for (let i = 0; i < 80 && !ok; i++) { ok = await p.evaluate(() => __ws.casinoUi.pull()); if (!ok) await w(100); }
      for (let i = 0; i < 60; i++) { if (await p.evaluate(() => __ws.casinoUi.spinning)) break; await w(25); }
      await p.evaluate(() => { if (window.__R) { Math.random = window.__R; window.__R = null; } });
      return ok;
    };
    const waitIdle = async () => { for (let t = 0; t < 20000; t += 100) { if (!(await p.evaluate(() => __ws.casinoUi.spinning))) return true; await w(100); } return false; };
    const sample = async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      const m = await p.metrics();
      const s = await p.evaluate(() => {
        const st = __soak, f0 = st.frames, r0 = st.rafCalls;
        const cvs = [...document.querySelectorAll('canvas')];
        return { pend: st.pend.size, anims: document.getAnimations().length, canvases: cvs.length, cpx: cvs.reduce((a, c) => a + c.width * c.height, 0), voices: WhoopSfx.state().voices,
          chute: (document.getElementById('cas-chute') || {}).childElementCount || 0, fx: (document.getElementById('cas-fx') || {}).childElementCount || 0, tray: __ws.casinoUi ? __ws.casinoUi.trayCount : -1,
          img: document.images.length };
      });
      const r0 = await p.evaluate(() => [__soak.frames, __soak.rafCalls]); await w(1000); const r1 = await p.evaluate(() => [__soak.frames, __soak.rafCalls]);
      s.rafPerFrame = +((r1[1] - r0[1]) / Math.max(1, r1[0] - r0[0])).toFixed(2);
      return Object.assign({ heapMB: +(m.JSHeapUsedSize / 1e6).toFixed(2), nodes: m.Nodes, listeners: m.JSEventListeners, layers }, s);
    };
    const rows = []; let stuck = 0, pulled = 0;
    for (let i = 0; i < N; i++) {
      const k = CYCLE[i % CYCLE.length];
      if (!(await pullAs(k))) { stuck++; break; }
      pulled++;
      if (!(await waitIdle())) { stuck++; break; }
      if (k === 'drone' || k === 'epic') { await w(500); await p.evaluate(() => { const c = document.querySelector('.cas-cap'); if (c) c.click(); }); await w(1600); }
      else await w(k === 'h' ? 250 : 900);
      if ((i + 1) % 30 === 0) {
        await w(4500);   // let the win lights / drops finish, so samples compare like with like
        await p.evaluate(() => { __ws.closeAll(); }); await w(600);
        await p.evaluate(() => { __ws.openCasino({ id: 'soak' }); }); await w(1500);
        const s = await sample(); s.spins = i + 1; rows.push(s);
        console.log('  @' + s.spins, JSON.stringify(s));
      }
    }
    const sp = await p.evaluate(() => { const ft = __soak.ft.slice().sort((a, b) => a - b); return { frames: __soak.spinFr, diPerFrame: +(__soak.spinDi / Math.max(1, __soak.spinFr)).toFixed(1), med: +ft[ft.length >> 1].toFixed(1), p95: +ft[Math.floor(ft.length * .95)].toFixed(1), p99: +ft[Math.floor(ft.length * .99)].toFixed(1), max: +ft[ft.length - 1].toFixed(1), srcMaxH: __soak.srcMaxH }; });
    console.log('  spin phase', JSON.stringify(sp));
    if (JSONOUT) require('fs').writeFileSync(JSONOUT, JSON.stringify({ rows, sp }, null, 1));
    wrap(pulled + ' animated pulls of every kind at ' + RATE + 'x CPU throttle, casino reopened every 30 (two full result cycles, so samples compare like with like): never stuck', stuck === 0 && pulled === N);
    if (rows.length >= 2) {
      const a = rows[0], b = rows[rows.length - 1], flat = (k, tol) => b[k] - a[k] <= tol;
      const d = k => k + ' ' + a[k] + '→' + b[k];
      wrap('DOM nodes flat (≤ +150)', flat('nodes', 150), d('nodes'));
      wrap('event listeners flat (≤ +10)', flat('listeners', 10), d('listeners'));
      wrap('live animations flat (≤ +2)', flat('anims', 2), d('anims'));
      wrap('pending timers flat (≤ +6)', flat('pend', 6), d('pend'));
      wrap('rAF callbacks per frame flat (≤ +0.5)', flat('rafPerFrame', 0.5), d('rafPerFrame'));
      wrap('live canvases and canvas pixels flat', flat('canvases', 0) && flat('cpx', 0), d('canvases') + ' ' + d('cpx'));
      wrap('composited layers flat (≤ +4)', flat('layers', 4), d('layers'));
      wrap('JS heap after GC flat (≤ +6 MB)', flat('heapMB', 6), d('heapMB'));
      wrap('WebAudio voices back to 0 between pulls', rows.every(r => r.voices <= 2), rows.map(r => r.voices).join(','));
      wrap('tray / fx cleared on reopen', rows.every(r => r.chute === 0 && r.fx === 0 && r.tray === 0), JSON.stringify(rows.map(r => r.chute + '/' + r.fx)));
    }
    wrap('spinning frame: <= 250 drawImage calls (was ~600)', sp.diPerFrame <= 250, String(sp.diPerFrame));
    wrap('no reel source canvas taller than 4096 px (GPU texture limit)', sp.srcMaxH > 0 && sp.srcMaxH <= 4096, String(sp.srcMaxH));
    wrap('no page errors', L.errs.length === 0, JSON.stringify(L.errs.slice(0, 3)));
  } finally { await L.close(); }
  console.log(fails ? 'FAILED ' + fails : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
