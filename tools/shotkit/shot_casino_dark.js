// Casino screen in night mode (dark mode) vs light mode: idle + a drone win. OUT dir (default /workspace/casino-fixes/darkmode), PREFIX file prefix.
const { launch, w } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const OUT = process.env.OUT || '/workspace/casino-fixes/darkmode', PFX = process.env.PREFIX || '';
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
      await p.evaluate(() => __ws.openCasino({ id: 'casino-test' })); await w(1600);
      await p.screenshot({ path: path.join(OUT, PFX + mode + '_idle.png') });
      await p.evaluate(() => { __ws.casinoForce('drone'); __ws.casinoUi.pull(); }); await w(400); await settle(p); await w(1800);
      await p.screenshot({ path: path.join(OUT, PFX + mode + '_win.png') });
      console.log(mode, 'html.ws-night', await p.evaluate(() => document.documentElement.classList.contains('ws-night')));
      await p.close();
    }
    console.log('errs', JSON.stringify(L.errs));
  } finally { await L.close(); }
})();
