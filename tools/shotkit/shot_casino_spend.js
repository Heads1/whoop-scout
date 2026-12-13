// Screenshots (pt831u): Encounter Journal with the "$H at Casino" tile (light + dark), the Big Spender unlock banner, the achievements list.
const { launch, w } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const OUT = process.env.OUT || '/workspace/casino-spend/shots';
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const L = await launch();
  try {
    for (const mode of ['light', 'dark']) {
      const p = await L.open('&bux=200000&lvl=30&ach=1');
      await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
      if (mode === 'dark') await p.evaluate(() => __ws.setNightMode(true));
      if (false) await p.evaluate(() => { __ws.save.journal.fights = 40; __ws.save.journal.wins = 31; __ws.save.journal.losses = 9; __ws.save.journal.bestStreak = 7; __ws.save.journal.flees = 3; __ws.save.journal.spins = 12; __ws.save.journal.km = 15.92 / 0.621371; });
      await p.evaluate(() => __ws.openCasino({ id: 'spend-shot' })); await w(1200);
      for (let i = 0; i < 5; i++) await p.evaluate(() => { __ws.casinoForce('h'); __ws.casinoSpin(); });
      await p.evaluate(() => __ws.closeAll()); await w(800);
      await p.evaluate(() => __ws.openJournal()); await w(1200);
      await p.screenshot({ path: path.join(OUT, 'journal_casino_tile_' + mode + '.png') });
      await p.close();
    }
    const p = await L.open('&bux=2000000&lvl=30&ach=1');
    await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 }); await w(500);
    await p.evaluate(() => { __ws.save.casino.spent = 997500; __ws.openCasino({ id: 'spend-shot' }); }); await w(1400);
    await p.evaluate(() => { __ws.casinoForce('h'); __ws.casinoUi.pull(); });
    for (let i = 0; i < 100; i++) { if (await p.evaluate(() => !!document.querySelector('#ach-banners .ach-banner.in'))) break; await w(100); }
    await w(500);
    await p.screenshot({ path: path.join(OUT, 'bigspender_unlock.png') });
    console.log('spent', await p.evaluate(() => __ws.save.casino.spent), 'unlocked', await p.evaluate(() => !!__ws.save.achievements.unlocked.bigspender));
    await p.evaluate(() => __ws.closeAll()); await w(4500);
    await p.evaluate(() => __ws.openAchievements()); await w(1000);
    await p.evaluate(() => { const r = document.querySelector('[data-ach="bigspender"]'); if (r) r.scrollIntoView({ block: 'center' }); }); await w(500);
    await p.screenshot({ path: path.join(OUT, 'achievements_bigspender.png') });
    console.log('errs', JSON.stringify(L.errs));
  } finally { await L.close(); }
})();
