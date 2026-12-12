// usage: node shots.js <before|after>
const { launch, w } = require('/workspace/release-104-wt/tools/shotkit/xmas_smoke_lib');
const TAG = process.argv[2] || 'before';
const OUT = '/workspace/release-104-wt/notes/daily-claim-refresh/';
(async () => {
  const L = await launch();
  const p = await L.open('&lvl=30');
  await w(800);
  const setup = (mode) => p.evaluate((mode) => {
    const st = __ws.daily, D = WS_DATA.DAILY_CHALLENGES;
    const mk = (id, done) => { const d = D.pool.find(c => c.id === id); return { id, day: st.day, goal: d.goal, n: done ? d.goal : 0, done: done ? Date.now() : 0, claimed: 0, look: 'a' }; };
    st.backlog = []; st.enc = [];
    if (mode === 'legacy') { delete st.curs; st.cur = mk('spin8', true); st.backlog = [Object.assign(mk('perfect5', true), { day: '2026-12-11' })]; }
    else { st.curs = mode === 'one' ? [mk('spin8', true), mk('perfect5', false), mk('wins15', false)] : [mk('spin8', true), mk('perfect5', true), mk('wins15', false)]; st.cur = st.curs[0]; }
    __ws.closeAll(); __ws.dailyRefreshUi(); __ws.openChallenges();
  }, mode);
  const snap = () => p.evaluate(() => ({ claims: [...document.querySelectorAll('.dc-claim')].map(b => b.dataset.claim), dot: !document.getElementById('hud-daily-dot').hidden, cut: !!document.querySelector('#dc-cut') }));
  const claimFirst = async () => {
    await p.evaluate(() => document.querySelector('.dc-claim').click()); await w(700);
    await p.evaluate(() => { const t = document.querySelector('#dc-cut-take'); if (t) t.click(); }); await w(1200);
  };
  const res = {};
  // A: two claimable -> claim one: its button should go, dot stays (one still claimable)
  await setup('two'); await w(500);
  await p.screenshot({ path: OUT + TAG + '-1-challenges-two-claimable.png' });
  await claimFirst();
  res.two = await snap();
  await p.screenshot({ path: OUT + TAG + '-2-challenges-after-claim-one-left.png' });
  // claim the second: button gone, dot clears
  await claimFirst();
  res.twoLast = await snap();
  await p.screenshot({ path: OUT + TAG + '-3-challenges-after-last-claim.png' });
  await p.evaluate(() => __ws.closeAll()); await w(600);
  res.twoMap = await snap();
  await p.screenshot({ path: OUT + TAG + '-4-map-after-all-claimed.png' });
  // B: legacy 1-per-day save: today's + backlog claimable; claim today's
  await setup('legacy'); await w(500);
  await p.screenshot({ path: OUT + TAG + '-5-legacy-challenges-before-claim.png' });
  await claimFirst();
  res.legacy = await snap();
  await p.screenshot({ path: OUT + TAG + '-6-legacy-challenges-after-claim.png' });
  await claimFirst();
  res.legacyLast = await snap();
  await p.evaluate(() => __ws.closeAll()); await w(600);
  res.legacyMap = await snap();
  await p.screenshot({ path: OUT + TAG + '-7-legacy-map-after-all-claimed.png' });
  console.log(TAG, JSON.stringify(res));
  console.log('errors', L.errs.length);
  await L.close();
})();
