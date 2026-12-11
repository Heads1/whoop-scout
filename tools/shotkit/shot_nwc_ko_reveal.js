// NWC-EVENT (REMOVE: event screenshot script)
// Frame strips: WeBleedMan KO fit (360/412) and drop reveal (red / shiny). Local only.
const fs = require('fs');
const path = require('path');
const { launch, w } = require('./xmas_smoke_lib');
const OUT = path.resolve(__dirname, '../../notes/nwc-test-shots');
const FR = path.join(OUT, '_frames');
fs.mkdirSync(FR, { recursive: true });

async function shot(page, file, clip) {
  await page.screenshot({ path: file, type: 'png', clip });
  return file;
}

(async () => {
  const L = await launch();
  const manifest = { ko412: [], ko360: [], red: [], shiny: [] };
  try {
    const p = await L.open('&shot=1');
    await p.evaluate(() => {
      localStorage.setItem('whoopscout.nwcTest', JSON.stringify({
        on: true, lat: 40.7812, lon: -73.9665, intervalMin: 10, scaledHp: true, forceAt: Date.now()
      }));
    });
    await p.close();
    const q = await L.open('&shot=1', { fresh: false, settle: 1800 });

    const captureKo = async (width, height, key) => {
      await q.setViewport({ width, height, deviceScaleFactor: 1 });
      await q.evaluate(async () => { if (NWC.preloadKoImage) await NWC.preloadKoImage(); });
      await q.evaluate(() => {
        const old = document.getElementById('nwc-ko-shot');
        if (old) old.remove();
        const layer = document.createElement('div');
        layer.id = 'nwc-ko-shot';
        layer.className = 'layer-item';
        layer.style.cssText = 'position:fixed;inset:0;z-index:90;background:#140408;';
        layer.innerHTML = '<div class="gscreen" style="width:100%;height:100%;"><div class="nwc-raid" id="nwc-raid" style="min-height:100%;"><div class="nwc-raid-stage"><img id="nwc-man" class="nwc-man" src="img/nwc/webleedman-idle.webp" alt=""></div></div></div>';
        document.body.appendChild(layer);
      });
      const step = 33, total = 495;
      const start = Date.now();
      await q.evaluate(() => {
        window.__nwcKoHoldMs = 20000;
        const layer = document.getElementById('nwc-ko-shot');
        NWC.beginKoFromFight(layer, { id: 'ko-shot', maxHp: 880, hp: 0, pilots: {}, board: [] });
      });
      const clipH = Math.min(height, 520);
      const files = [];
      for (let t = 0, i = 0; t <= total; t += step, i++) {
        const wait = t - (Date.now() - start);
        if (wait > 0) await w(wait);
        const file = path.join(FR, `${key}-${String(i).padStart(2, '0')}.png`);
        files.push(await shot(q, file, { x: 0, y: 0, width, height: clipH }));
      }
      await q.evaluate(() => { const el = document.getElementById('nwc-ko-shot'); if (el) el.remove(); });
      manifest[key] = files;
    };

    await captureKo(412, 915, 'ko412');
    await captureKo(360, 800, 'ko360');

    const captureReveal = async (kind) => {
      await q.setViewport({ width: 412, height: 915, deviceScaleFactor: 1 });
      const drop = kind === 'shiny'
        ? { mon: 16, shiny: true, red: false }
        : { mon: 26, shiny: false, red: true };
      await q.evaluate((d) => {
        const old = document.getElementById('nwc-rev-shot');
        if (old) old.remove();
        const layer = document.createElement('div');
        layer.id = 'nwc-rev-shot';
        layer.className = 'layer-item';
        layer.style.cssText = 'position:fixed;inset:0;z-index:90;';
        layer.innerHTML = '<div class="gscreen" style="width:100%;height:100%;background:#140408;"></div>';
        document.body.appendChild(layer);
        const drone = Object.assign({
          sex: 'm', nwcVariant: true, preview: true,
          name: (NWC.speciesName && NWC.speciesName(d.mon, true)) || 'WeBleed'
        }, d);
        NWC.showCleared(layer, { id: 'rev-shot', maxHp: 10, hp: 0, pilots: {}, board: [] }, drone, null, false);
      }, drop);
      const times = [0, 200, 600, 1100, 1650, 1850, 2100];
      const t0 = Date.now();
      const files = [];
      for (let i = 0; i < times.length; i++) {
        const wait = times[i] - (Date.now() - t0);
        if (wait > 0) await w(wait);
        const file = path.join(FR, `${kind}-${String(i).padStart(2, '0')}.png`);
        files.push(await shot(q, file, { x: 0, y: 80, width: 412, height: 520 }));
      }
      await q.evaluate(() => { const el = document.getElementById('nwc-rev-shot'); if (el) el.remove(); });
      manifest[kind] = files;
    };

    await captureReveal('red');
    await captureReveal('shiny');
    fs.writeFileSync(path.join(FR, 'manifest.json'), JSON.stringify(manifest, null, 2));
    console.log('frames ready', Object.fromEntries(Object.entries(manifest).map(([k, v]) => [k, v.length])));
  } finally {
    await L.close();
  }
})().catch(err => { console.error(err); process.exit(1); });
