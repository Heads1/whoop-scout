// Perf audit (read-only): CPU/heap/DOM/render-rate on the map idle, moving, and with a menu open.
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '../../game-web'));
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const SEC = Number(process.env.SEC || 60);
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const PORT = srv.address().port;
  const BOOT = `http://127.0.0.1:${PORT}/?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&hour=13&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=22` + (process.env.EXTRA || '');
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  const p = await b.newPage();
  await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625 });
  const net = []; p.on('request', r => net.push({ t: Date.now(), u: r.url() }));
  const cdp = await p.target().createCDPSession();
  await cdp.send('Performance.enable');
  await p.evaluateOnNewDocument(() => {
    window.__perf = { raf: 0, ls: 0, lsBytes: 0, setTimeouts: 0, intervals: 0, longTasks: [] };
    const r0 = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = cb => { window.__perf.raf++; return r0(cb); };
    const si = window.setItem;
    const proto = Storage.prototype, orig = proto.setItem;
    proto.setItem = function (k, v) { window.__perf.ls++; window.__perf.lsBytes += String(v).length; return orig.call(this, k, v); };
    const st0 = window.setInterval; window.setInterval = function (...a) { window.__perf.intervals++; return st0.apply(this, a); };
    try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__perf.longTasks.push(Math.round(e.duration)); }).observe({ entryTypes: ['longtask'] }); } catch (e) { }
  });
  const t0 = Date.now();
  if (process.env.PATCH) await p.evaluateOnNewDocument(() => { window.__PATCH = 1; });
  await p.goto(BOOT, { waitUntil: 'domcontentloaded' });
  await w(9000);
  await p.mouse.click(380, 120).catch(() => { }); await w(1500);
  const hook = await p.evaluate(() => {
    const m = __ws.map; window.__perf.renders = 0; window.__perf.moves = 0;
    if (m) { m.on('render', () => window.__perf.renders++); m.on('move', () => window.__perf.moves++); }
    if (m && window.__PATCH) {
      // EXPERIMENT ONLY (in-page, not in source): skip jumpTo when the centre has not moved.
      const j0 = m.jumpTo.bind(m);
      m.jumpTo = o => { if (o && o.center && Object.keys(o).length === 1) { const c = m.getCenter(); if (Math.abs(c.lng - o.center[0]) < 1e-8 && Math.abs(c.lat - o.center[1]) < 1e-8) return m; } return j0(o); };
    }
    return { hasMap: !!m, loaded: m && m.loaded(), patched: !!window.__PATCH };
  });
  console.log('map', JSON.stringify(hook));
  const metrics = async () => { const r = await cdp.send('Performance.getMetrics'); const o = {}; for (const m of r.metrics) o[m.name] = m.value; return o; };
  const snap = () => p.evaluate(() => ({
    dom: document.getElementsByTagName('*').length,
    markers: document.querySelectorAll('.maplibregl-marker').length,
    canvases: document.querySelectorAll('canvas').length,
    anims: document.getAnimations ? document.getAnimations().length : -1,
    runningInfinite: document.getAnimations ? document.getAnimations().filter(a => a.effect && a.effect.getTiming && a.effect.getTiming().iterations === Infinity).length : -1,
    heap: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null,
    heapTotal: performance.memory ? +(performance.memory.totalJSHeapSize / 1048576).toFixed(1) : null,
    saveBytes: JSON.stringify(__ws.save).length,
    lsTotal: Object.keys(localStorage).reduce((n, k) => n + localStorage.getItem(k).length + k.length, 0),
    perf: Object.assign({}, window.__perf, { longTasks: window.__perf.longTasks.length, ltMax: Math.max(0, ...window.__perf.longTasks) })
  }));
  const phase = async (name, sec, during) => {
    await p.evaluate(() => { const q = window.__perf; q.raf = 0; q.ls = 0; q.lsBytes = 0; q.renders = 0; q.moves = 0; q.longTasks = []; });
    const n0 = net.length;
    const m0 = await metrics(); const ts = Date.now();
    if (during) await during(sec); else await w(sec * 1000);
    const m1 = await metrics(); const dt = (Date.now() - ts) / 1000;
    const s = await snap();
    const per = k => +(((m1[k] - m0[k]) * 1000) / dt).toFixed(1);
    const out = {
      phase: name, sec: +dt.toFixed(1),
      cpuMsPerSec_Task: per('TaskDuration'), script: per('ScriptDuration'), layout: per('LayoutDuration'), style: per('RecalcStyleDuration'),
      layoutsPerSec: +((m1.LayoutCount - m0.LayoutCount) / dt).toFixed(1), styleRecalcsPerSec: +((m1.RecalcStyleCount - m0.RecalcStyleCount) / dt).toFixed(1),
      rafPerSec: +(s.perf.raf / dt).toFixed(1), mapRendersPerSec: +((s.perf.renders || 0) / dt).toFixed(1), mapMovesPerSec: +((s.perf.moves || 0) / dt).toFixed(1),
      lsWritesPerMin: +(s.perf.ls / dt * 60).toFixed(1), lsKBPerMin: +(s.perf.lsBytes / 1024 / dt * 60).toFixed(1),
      longTasks: s.perf.longTasks, ltMax: s.perf.ltMax, netReqs: net.length - n0,
      dom: s.dom, markers: s.markers, canvases: s.canvases, anims: s.anims, infiniteAnims: s.runningInfinite,
      heapMB: s.heap, heapTotalMB: s.heapTotal, jsEventListeners: m1.JSEventListeners, nodes: m1.Nodes, saveKB: +(s.saveBytes / 1024).toFixed(1), lsKB: +(s.lsTotal / 1024).toFixed(1)
    };
    console.log(JSON.stringify(out));
    return out;
  };
  const res = [];
  res.push(await phase('idle-map', SEC));
  // simulated walking: 1 fix/sec at ~1.4 m/s heading NE
  res.push(await phase('walking', SEC, async sec => {
    let lat = 40.7812, lon = -73.9665;
    for (let i = 0; i < sec; i++) {
      lat += 1.0 / 111111; lon += 1.0 / 84000;
      await p.evaluate((a, o) => __ws.onLocation(a, o, 6, 1.4, 45, Date.now()), lat, lon);
      await w(1000);
    }
  }));
  // menu open on top of the map (drone bag)
  await p.evaluate(() => __ws.openDroneBag());
  await w(800);
  res.push(await phase('drone-bag-open', Math.min(SEC, 30)));
  await p.evaluate(() => __ws.closeAll()); await w(500);
  await p.evaluate(() => __ws.openItemBag && __ws.openItemBag());
  await w(800);
  res.push(await phase('item-bag-open', Math.min(SEC, 30)));
  await p.evaluate(() => __ws.closeAll()); await w(500);
  // hidden tab (approximation of backgrounded WebView)
  await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: false }).catch(() => { });
  const p2 = await b.newPage(); await p2.bringToFront();
  await p.evaluate(() => document.visibilityState).then(v => console.log('visibility after other tab', v));
  res.push(await phase('hidden', Math.min(SEC, 30)));
  await p.bringToFront(); await p2.close();
  // long walk for leak check
  const LONG = Number(process.env.LONG || 0);
  if (LONG) {
    await p.evaluate(() => window.gc && gc());
    const h0 = await p.evaluate(() => performance.memory.usedJSHeapSize / 1048576);
    res.push(await phase('long-walk', LONG, async sec => {
      let lat = 40.7812, lon = -73.9665;
      for (let i = 0; i < sec; i++) {
        lat += 1.4 / 111111; lon += 1.0 / 84000;
        await p.evaluate((a, o) => __ws.onLocation(a, o, 6, 1.4, 45, Date.now()), lat, lon);
        await w(1000);
      }
    }));
    await p.evaluate(() => window.gc && gc()); await w(500);
    const h1 = await p.evaluate(() => performance.memory.usedJSHeapSize / 1048576);
    console.log('heap after gc before/after long walk MB', h0.toFixed(1), h1.toFixed(1));
  }
  const hosts = {}; for (const r of net) { try { const h = new URL(r.u).host; hosts[h] = (hosts[h] || 0) + 1; } catch (e) { } }
  console.log('requests by host', JSON.stringify(hosts));
  fs.writeFileSync(path.join(__dirname, 'perf_audit_result.json'), JSON.stringify(res, null, 1));
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
