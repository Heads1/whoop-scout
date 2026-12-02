const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); await p.setViewport({ width: 412, height: 915 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  p.on('dialog', d => d.accept());
  await p.goto('http://127.0.0.1:8766/index.html?mock=40.7812,-73.9665&nooverpass=1&fresh=1&autologin=1&any=1&lvl=12&bag=1&bux=2000');
  const w = ms => new Promise(r => setTimeout(r, ms));
  await w(5000);
  // win a wild fight and buy it
  await p.evaluate(() => { const sp = __ws.spawns[0]; document.querySelector('.whoop-marker').click(); });
  await w(500);
  for (let i = 0; i < 40; i++) {
    const st = await p.evaluate(() => ({ buy: !!document.getElementById('buy-btn'), cont: !!document.getElementById('cont-btn'), mv: !!document.querySelector('[data-move=throttle]:not([disabled])') }));
    if (st.buy || st.cont) break;
    if (st.mv) await p.click('[data-move=throttle]');
    await w(1600);
  }
  const res = await p.evaluate(() => { const b = document.getElementById('buy-btn'); if (b) { b.click(); return 'won'; } document.getElementById('cont-btn').click(); return 'lost'; });
  await w(500);
  const s = await p.evaluate(() => ({ drones: __ws.save.drones.map(d => d.name + ':' + d.hp), bux: __ws.save.bux, lvl: __ws.save.level, xp: __ws.save.xp, j: __ws.save.journal.fights, top: document.querySelector('#layer .sub-title')?.textContent }));
  console.log('fight result', res, JSON.stringify(s));
  // repair via repair screen if open
  await p.evaluate(() => { const b = document.querySelector('[data-rep=glue]'); if (b) b.click(); });
  await w(300);
  await p.evaluate(() => { while (document.querySelector('[data-close]')) { document.querySelector('[data-close]').click(); } });
  // drone bag, teardown bought drone
  await p.evaluate(() => __ws.openDroneBag()); await w(300);
  const tear = await p.evaluate(() => { const t = document.querySelector('[data-tear]'); if (t) { t.click(); return true; } return false; });
  await w(300);
  const s2 = await p.evaluate(() => ({ drones: __ws.save.drones.length, items: __ws.save.items }));
  console.log('teardown', tear, JSON.stringify(s2));
  console.log('errors', JSON.stringify(errs));
  await b.close();
})();
