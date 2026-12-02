const puppeteer = require('puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); await p.setViewport({ width: 412, height: 915 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const w = ms => new Promise(r => setTimeout(r, ms));
  await p.goto('http://127.0.0.1:8767/index.html?mock=40.7812,-73.9665&nooverpass=1&fresh=1&autologin=1&any=1&lvl=12&bag=1&bux=2000&starter=1&noradio=1');
  await w(6000);
  const ev = (f) => p.evaluate(f);
  // 1. one-finger drag rotate (mouse pointer)
  const bearing = () => p.evaluate(() => { const n = document.getElementById('compass-needle').style.transform; return n; });
  const before = await bearing();
  await p.mouse.move(100, 300); await p.mouse.down(); for (let i = 1; i <= 10; i++) await p.mouse.move(100 + i * 20, 300); await p.mouse.up();
  await w(300);
  console.log('rotate needle', before, '->', await bearing());
  // 2. wheel zoom clamps
  for (let i = 0; i < 12; i++) { await p.mouse.move(206, 600); await p.mouse.wheel({ deltaY: -400 }); await w(60); }
  await w(800);
  // 3. tap a whoop -> zoom entry -> fight
  await ev(() => document.querySelector('.whoop-marker').click());
  await w(250);
  const midWhite = await ev(() => getComputedStyle(document.getElementById('whiteout')).opacity);
  await w(900);
  const inFight = await ev(() => !!document.querySelector('[data-cmd=fight]'));
  console.log('whiteout mid opacity', midWhite, 'fight opened', inFight);
  for (let i = 0; i < 40; i++) {
    const st = await ev(() => { const kl = document.getElementById('ko-loss'); if (kl) kl.click(); const kp = document.getElementById('ko-pick'); if (kp) { kp.click(); setTimeout(() => { const sw = document.querySelector('[data-swap]'); if (sw) sw.click(); }, 150); } return { buy: !!document.getElementById('buy-btn'), cont: !!document.getElementById('cont-btn'), mv: !!(__ws.fight && !__ws.fight.busy && !__ws.fight.over) }; });
    if (st.buy || st.cont) break;
    if (st.mv) { await p.click('[data-cmd=fight]'); await w(120); await p.click('[data-move="0"]'); await w(120); await p.click('#f2-enemy'); await p.waitForFunction(() => { const m = document.getElementById('f2-timing-mover'), t = document.getElementById('f2-timing-target'); if (!m || !t) return false; const mr = m.getBoundingClientRect(), tr = t.getBoundingClientRect(); return Math.hypot((mr.left+mr.width/2)-(tr.left+tr.width/2), (mr.top+mr.height/2)-(tr.top+tr.height/2)) < 22; }, { timeout: 4000 }).catch(() => {}); await p.click('#f2-timing').catch(() => {}); }
    await w(1600);
  }
  const res = await ev(() => { const b = document.getElementById('buy-btn'); if (b) { b.click(); return 'won+buy'; } document.getElementById('cont-btn').click(); return 'lost'; });
  await w(400);
  await ev(() => { const dr = document.getElementById('dex-reveal'); if (dr) dr.click(); });
  await w(200);
  console.log('fight', res, JSON.stringify(await ev(() => ({ drones: __ws.save.drones.map(d => d.name + ':' + d.hp + ':' + Object.keys(d.traits || {}).filter(k => !k.endsWith('Color')).join('+')), lvl: __ws.save.level }))));
  console.log('after-fight screen', await ev(() => !!document.getElementById('af-repair')));
  await ev(() => { const d = document.getElementById('af-done'); if (d) d.click(); while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await w(5200); // allow any level-up medallion to finish
  // 4. level-up rewards
  const itemsBefore = await ev(() => Object.assign({}, __ws.save.items));
  await ev(() => __ws.gainXp(5000));
  await w(1500);
  const medal = await ev(() => !document.getElementById('levelup').classList.contains('hidden') && document.querySelector('.lu-num.gold')?.textContent);
  await w(4200);
  const after = await ev(() => ({ items: __ws.save.items, lvl: __ws.save.level, orbs: document.querySelectorAll('.item-orb').length }));
  console.log('levelup medal shows', medal, 'items', JSON.stringify(itemsBefore), '->', JSON.stringify(after));
  await w(6800);
  console.log('orbs after 6s', await ev(() => document.querySelectorAll('.item-orb').length));
  // 5. pilot screen -> repair hub
  await p.click('#btn-pilot'); await w(300);
  const btns = await ev(() => [...document.querySelectorAll('.pilot-btn b')].map(x => x.textContent));
  console.log('pilot buttons', btns.join(', '));
  // CA-17 (b42): Repair button removed from the Character menu; open the repair hub directly
  await ev(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); __ws.openRepairHub(); }); await w(300);
  const rep = await ev(() => { const b = document.querySelector('[data-hub=glue]:not([disabled])') || document.querySelector('[data-hub=iron]:not([disabled])'); if (b) { b.click(); return 'repaired'; } return 'nothing to repair'; });
  console.log('repair hub', rep);
  await ev(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  // 6. prop-stop real swipe gesture
  await p.evaluate(() => { window.__wsps = __ws.spots.find(x => x.kind === 'propstop'); });
  const opened = await p.evaluate(() => { const s = window.__wsps; if (!window.__ws.openPropStop) return false; window.__ws.openPropStop(s); return true; });
  await w(400);
  const box = await p.evaluate(() => { const r = document.getElementById('ps-disc').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; });
  await p.mouse.move(box.x - 70, box.y - 40); await p.mouse.down();
  for (let i = 1; i <= 6; i++) { await p.mouse.move(box.x - 70 + i * 24, box.y - 40); await w(8); }
  await p.mouse.up();
  await w(300);
  const spinning = await ev(() => document.getElementById('ps-prop').style.transform);
  await w(5500);
  console.log('propstop opened', opened, 'spin', spinning, 'result', await ev(() => document.getElementById('ps-result').textContent), 'orbs', await ev(() => document.querySelectorAll('.item-orb').length));
  console.log('errors', JSON.stringify(errs));
  await b.close();
})();
