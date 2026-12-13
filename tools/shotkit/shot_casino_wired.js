// Screenshots for the wired Whoop Casino (pt815u): casino pins next to regular stores on the map, casino idle / mid-spin /
// payouts, and an MP4 of an in-game spin (CDP screencast). OUT dir (default /workspace/casino-art/wired).
const { launch, w } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const OUT = process.env.OUT || '/workspace/casino-art/wired';
fs.mkdirSync(OUT, { recursive: true });
const settle = async p => { for (let i = 0; i < 20; i++) { if (await p.evaluate(() => __ws.casinoUi && __ws.casinoUi.spinning)) break; await w(50); } for (let i = 0; i < 80; i++) { if (!(await p.evaluate(() => __ws.casinoUi.spinning))) break; await w(100); } };
(async () => {
  const L = await launch();
  try {
    let p = await L.open('&bux=80000&lvl=30');
    // find a casino with a regular clothing store close by (generated map, same ids/rules as the live map) and stand between them
    const pair = await p.evaluate(() => {
      const all = []; for (let tx = -9270; tx < -9230; tx++) for (let ty = 6780; ty < 6820; ty++) all.push(...__ws.resolveTileSpots([], tx, ty, true));
      const S = __ws.ensureNearbyMerch(all), cas = S.filter(s => s.kind === 'casino'), st = S.filter(s => s.kind === 'shop');
      let best = null;
      for (const c of cas) for (const s of st) { const d = Math.hypot((c.lat - s.lat) * 111000, (c.lon - s.lon) * 84000); if (d > 45 && (!best || d < best.d)) best = { d, c: { lat: c.lat, lon: c.lon, id: c.id }, s: { lat: s.lat, lon: s.lon, kind: s.kind, id: s.id } }; }
      return best;
    });
    console.log('pair', JSON.stringify(pair));
    await p.close();
    const mid = { lat: (pair.c.lat + pair.s.lat) / 2 - 0.00025, lon: (pair.c.lon + pair.s.lon) / 2 };
    p = await L.open('&bux=80000&lvl=30', { mock: mid.lat.toFixed(6) + ',' + mid.lon.toFixed(6), settle: 4000 });
    await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 }); await w(2500);
    const vis = await p.evaluate(ids => ids.map(id => { const m = __ws.markers.get(id); if (!m) return null; const r = m.getElement().getBoundingClientRect(); return { id, x: Math.round(r.left), y: Math.round(r.top), k: m.getElement().className }; }), [pair.c.id, pair.s.id]);
    console.log('visible', JSON.stringify(vis));
    await p.screenshot({ path: path.join(OUT, '01_map_casino_and_store.png') });
    // casino screen
    await p.evaluate(id => __ws.markers.get(id).getElement().click(), pair.c.id); await w(1600);
    await p.screenshot({ path: path.join(OUT, '02_casino_idle.png') });
    await p.evaluate(() => __ws.casinoUi.setLever(2.5)); await p.screenshot({ path: path.join(OUT, '03_casino_lever_pulled.png') }); await p.evaluate(() => __ws.casinoUi.setLever(0));
    await p.evaluate(() => { __ws.casinoForce('epic'); __ws.casinoUi.pull(); }); await w(1350);
    await p.screenshot({ path: path.join(OUT, '04_casino_mid_spin.png') });
    await settle(p); await w(1600);
    await p.screenshot({ path: path.join(OUT, '05_casino_payout_drone.png') });
    await p.evaluate(() => { __ws.casinoForce('h'); __ws.casinoUi.pull(); }); await w(400); await settle(p); await w(1800);
    await p.screenshot({ path: path.join(OUT, '06_casino_payout_H.png') });
    await p.evaluate(() => { __ws.casinoForce('card'); __ws.casinoUi.pull(); }); await w(400); await settle(p); await w(1600);
    await p.screenshot({ path: path.join(OUT, '07_casino_payout_giftcard.png') });
    await p.evaluate(() => { __ws.save.bux = 1800; }); await w(500);
    await p.screenshot({ path: path.join(OUT, '08_casino_not_enough_H.png') });
    await p.evaluate(() => { __ws.save.bux = 30000; }); await w(500);
    // MP4: CDP screencast of one real lever drag + spin + payout (rare drone)
    const fr = path.join(OUT, 'frames'); fs.rmSync(fr, { recursive: true, force: true }); fs.mkdirSync(fr);
    const cdp = await p.target().createCDPSession(); const frames = [];
    cdp.on('Page.screencastFrame', async f => { frames.push({ t: f.metadata.timestamp, data: f.data }); try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch (e) { } });
    await p.evaluate(() => __ws.casinoForce('drone'));
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, maxWidth: 824, maxHeight: 1830, everyNthFrame: 1 });
    await w(500);
    const k = await p.evaluate(() => { const r = document.getElementById('cas-knob').getBoundingClientRect(); const s = document.getElementById('cas-stage').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: s.height }; });
    await p.mouse.move(k.x, k.y); await p.mouse.down();
    for (let i = 1; i <= 26; i++) { await p.mouse.move(k.x, k.y + i * k.h * 0.021); await w(22); }
    await p.mouse.up();
    await settle(p); await w(2200);
    await cdp.send('Page.stopScreencast');
    let list = '';
    frames.forEach((f, i) => { const fn = path.join(fr, 'f' + String(i).padStart(4, '0') + '.jpg'); fs.writeFileSync(fn, Buffer.from(f.data, 'base64')); const dur = i + 1 < frames.length ? Math.max(0.01, frames[i + 1].t - f.t) : 0.1; list += "file '" + fn + "'\nduration " + dur.toFixed(4) + "\n"; });
    fs.writeFileSync(path.join(fr, 'list.txt'), list);
    execSync('ffmpeg -y -loglevel error -f concat -safe 0 -i ' + path.join(fr, 'list.txt') + ' -vf "fps=30,scale=824:-2,format=yuv420p" -c:v libx264 -crf 21 ' + path.join(OUT, 'casino_ingame_spin.mp4'));
    fs.rmSync(fr, { recursive: true, force: true });
    console.log('frames', frames.length, 'errs', JSON.stringify(L.errs));
  } finally { await L.close(); }
})();
