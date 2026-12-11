// Screenshots for Daily Challenges -> notes/daily-challenges/screens/
// Run: NODE_PATH=/workspace/bag50/node_modules node tools/shotkit/shot_daily_challenges.js
const path = require('path');
const { launch, w } = require('./xmas_smoke_lib');
const OUT = path.resolve(__dirname, '../../notes/daily-challenges/screens');
(async () => {
  const L = await launch();
  for (const night of [false, true]) {
    const p = await L.open('&lvl=22' + (night ? '&night=1' : '&night=0') + '&dcfreeze=1');
    await w(2000);
    const tag = night ? 'night' : 'day';
    const setCur = (id, n, done, type) => p.evaluate((id, n, done, type) => {
      const st = __ws.daily, d = WS_DATA.DAILY_CHALLENGES.pool.find(c => c.id === id);
      st.cur = { id, day: st.day, goal: d.goal, n, done: done ? Date.now() : 0, claimed: 0, look: 'b', type }; st.enc = []; st.backlog = [];
      __ws.dailyRefreshUi();
    }, id, n, done, type);
    await setCur('perfect5', 3, false);
    await w(300);
    await p.screenshot({ path: `${OUT}/map_button_${tag}.png` });
    await p.evaluate(() => __ws.openChallenges()); await w(700);
    await p.screenshot({ path: `${OUT}/challenges_inprogress_${tag}.png` });
    await p.evaluate(() => __ws.closeAll());
    await setCur('beattype', 6, true, 'Carbon');
    await w(300);
    await p.screenshot({ path: `${OUT}/map_button_dot_${tag}.png` });
    await p.evaluate(() => __ws.openChallenges()); await w(700);
    await p.screenshot({ path: `${OUT}/challenges_complete_${tag}.png` });
    await p.evaluate(() => __ws.openRobotLadyCutscene(__ws.daily.cur)); await w(3200);
    await p.screenshot({ path: `${OUT}/robot_lady_cutscene_${tag}.png` });
    if (!night) {
      // after claiming: claimed card + Robot Lady's drone waiting
      await p.evaluate(() => { const t = document.querySelector('#dc-cut-take'); t.click(); });
      await w(5500);
      await p.evaluate(() => { __ws.closeAll(); __ws.openChallenges(); }); await w(700);
      await p.screenshot({ path: `${OUT}/challenges_claimed_encounter_${tag}.png` });
      await p.evaluate(() => __ws.closeAll());
      await setCur('walk2', 1800, false);
      await p.evaluate(() => { __ws.save.settings.units = 'freedom'; __ws.openChallenges(); }); await w(700);
      await p.screenshot({ path: `${OUT}/challenges_walk_${tag}.png` });
    }
    await p.close();
  }
  console.log('errors:', L.errs);
  await L.close();
})();
