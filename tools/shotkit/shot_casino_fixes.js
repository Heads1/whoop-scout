// In-game screenshots of the casino fixes (pt824u/pt825u): idle with the price sign, lever mid-pull / full pull, generic capsule in the tray,
// capsule opening, reveal of the won drone, and the same idle + reveal in night mode. OUT dir (default /workspace/casino-fixes/wired).
const { launch, w } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const OUT = process.env.OUT || '/workspace/casino-fixes/wired';
fs.mkdirSync(OUT, { recursive: true });
const settle = async p => { for (let i = 0; i < 20; i++) { if (await p.evaluate(() => __ws.casinoUi && __ws.casinoUi.spinning)) break; await w(50); } for (let i = 0; i < 80; i++) { if (!(await p.evaluate(() => __ws.casinoUi.spinning))) break; await w(100); } };
(async () => {
  const L = await launch();
  try {
    for (const mode of ['light', 'dark']) {
      const p = await L.open('&bux=80000&lvl=30');
      await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
      if (mode === 'dark') await p.evaluate(() => __ws.setNightMode(true));
      await w(500);
      await p.evaluate(() => __ws.openCasino({ id: 'casino-shot' })); await w(1600);
      const sfx = mode === 'dark' ? '_dark' : '';
      await p.screenshot({ path: path.join(OUT, '01_idle_with_price_sign' + sfx + '.png') });
      if (mode === 'light') {
        await p.evaluate(() => __ws.casinoUi.setLever(1.25)); await p.screenshot({ path: path.join(OUT, '02_lever_mid_pull.png') });
        await p.evaluate(() => __ws.casinoUi.setLever(2.5)); await p.screenshot({ path: path.join(OUT, '03_lever_full_pull.png') });
        await p.evaluate(() => __ws.casinoUi.setLever(0));
      }
      await p.evaluate(() => { __ws.casinoForce('epic'); __ws.casinoUi.pull(); }); await w(400); await settle(p); await w(1800);
      await p.screenshot({ path: path.join(OUT, '04_capsule_in_tray' + sfx + '.png') });
      const c = await p.evaluate(() => { const r = document.querySelector('#cas-chute .cas-cap').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await p.mouse.click(c.x, c.y); await w(650);
      await p.screenshot({ path: path.join(OUT, '05_capsule_opening' + sfx + '.png') });
      await w(1900);
      await p.screenshot({ path: path.join(OUT, '06_reveal' + sfx + '.png') });
      await p.close();
    }
    console.log('errs', JSON.stringify(L.errs));
  } finally { await L.close(); }
})();
