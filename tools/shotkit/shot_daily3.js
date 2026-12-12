// pt721u: phone-size screenshot of the Challenges screen with 3 daily challenges.
// Run: NODE_PATH=/workspace/bag50/node_modules node tools/shotkit/shot_daily3.js
const path = require('path');
const { launch, w } = require('./xmas_smoke_lib');
const OUT = path.resolve(__dirname, '../../notes/daily-challenges/screens');
(async () => {
  const L = await launch();
  for (const night of [false, true]) {
    const p = await L.open('&lvl=22' + (night ? '&night=1' : '&night=0') + '&dcfreeze=1');
    await w(2000);
    await p.evaluate(() => { __ws.dailyEnsure(); const st = __ws.daily; st.enc = []; st.backlog = []; if (st.curs[1]) st.curs[1].n = Math.min(1, st.curs[1].goal - 1); __ws.openChallenges(); });
    await w(900);
    const info = await p.evaluate(() => [...document.querySelectorAll('#dc-pad .dc-card .dc-title')].map(e => e.textContent));
    await p.screenshot({ path: `${OUT}/challenges_3_per_day_${night ? 'night' : 'day'}.png` });
    console.log(night ? 'night' : 'day', JSON.stringify(info));
    await p.close();
  }
  console.log('errors:', L.errs);
  await L.close();
})();
