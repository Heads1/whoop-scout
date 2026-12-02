// v0.4 smoke: real multi-touch pinch/twist on the map, the new battle screen (FIGHT -> tap enemy, ITEMS -> flick),
// after-fight + Repair popup, bags hidden in fights, longer level-up, prop-stop bubbles -> orbs.
const puppeteer = require('puppeteer-core');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = '/workspace/fpv-gps-game/game-web';
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(8774);
const results = [];
const check = (name, ok, info = '') => { results.push([name, ok]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); await p.setViewport({ width: 412, height: 915, hasTouch: true, isMobile: true });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const w = ms => new Promise(r => setTimeout(r, ms));
  const ev = f => p.evaluate(f);
  const cdp = await p.target().createCDPSession();
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: i + 1, radiusX: 4, radiusY: 4, force: 1 })) });
  async function gesture(from, to, steps = 12) {
    await touch('touchStart', from);
    for (let s = 1; s <= steps; s++) { await touch('touchMove', from.map((f, i) => [f[0] + (to[i][0] - f[0]) * s / steps, f[1] + (to[i][1] - f[1]) * s / steps])); await w(16); }
    await touch('touchEnd', []);
    await w(250);
  }
  await p.goto('http://127.0.0.1:8774/index.html?mock=40.7812,-73.9665&nooverpass=1&fresh=1&autologin=1&any=1&lvl=12&bag=1&bux=2000&starter=1&noradio=1');
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.map.loaded && __ws.map.loaded(), { timeout: 30000 }).catch(() => {});
  await w(2500);
  const cam = () => ev(() => ({ z: +__ws.map.getZoom().toFixed(3), b: +__ws.map.getBearing().toFixed(1) }));

  // 1. two-finger pinch out / in, then twist
  const c0 = await cam();
  await gesture([[150, 520], [262, 520]], [[70, 520], [342, 520]]);
  const c1 = await cam();
  check('pinch OUT zooms in', c1.z > c0.z + 0.8, `${c0.z} -> ${c1.z}`);
  check('plain pinch does not rotate', Math.abs(c1.b - c0.b) < 1, `${c0.b} -> ${c1.b}`);
  await gesture([[60, 520], [352, 520]], [[150, 520], [262, 520]]);
  const c2 = await cam();
  check('pinch IN zooms out', c2.z < c1.z - 0.8, `${c1.z} -> ${c2.z}`);
  for (let i = 0; i < 4; i++) await gesture([[156, 520], [256, 520]], [[16, 520], [396, 520]]);
  const cMax = await cam();
  check('zoom clamps at max 19.3', cMax.z <= 19.3 + 1e-6, String(cMax.z));
  await gesture([[60, 520], [352, 520]], [[150, 520], [262, 520]]);
  // twist: rotate both fingers 50° around the midpoint
  const cx = 206, cy = 520, R = 90, ang = a => [[cx - R * Math.cos(a), cy - R * Math.sin(a)], [cx + R * Math.cos(a), cy + R * Math.sin(a)]];
  const c3 = await cam();
  await touch('touchStart', ang(0));
  for (let s = 1; s <= 14; s++) { await touch('touchMove', ang((50 * Math.PI / 180) * s / 14)); await w(16); }
  await touch('touchEnd', []); await w(250);
  const c4 = await cam();
  let db = c4.b - c3.b; while (db > 180) db -= 360; while (db < -180) db += 360;
  check('two-finger twist rotates (minus dead-zone)', Math.abs(db + 40) < 6, `bearing ${c3.b} -> ${c4.b} (Δ${db.toFixed(1)})`);
  check('twist keeps zoom', Math.abs(c4.z - c3.z) < 0.05, `${c3.z} -> ${c4.z}`);
  // one-finger touch drag still rotates
  await touch('touchStart', [[100, 300]]);
  for (let s = 1; s <= 10; s++) { await touch('touchMove', [[100 + s * 20, 300]]); await w(16); }
  await touch('touchEnd', []); await w(250);
  const c5 = await cam();
  check('one-finger drag still rotates', Math.abs(c5.b - c4.b) > 20, `${c4.b} -> ${c5.b}`);
  check('pitch fixed', await ev(() => Math.round(__ws.map.getPitch())) === 62);
  const kinds = await ev(() => [...new Set((__ws.spots || []).map(s => s.kind))].sort());
  check('map spots include battle, gym, shop, propstop', ['battle', 'gym', 'shop', 'propstop'].every(k => kinds.includes(k)), kinds.join(','));
  const sil = await ev(() => {
    const out = {};
    for (const k of ['battle', 'gym', 'shop', 'propstop']) {
      const el = document.querySelector('.spot-marker.kind-' + k);
      if (!el) { out[k] = null; continue; }
      const r = el.getBoundingClientRect();
      out[k] = { w: Math.round(r.width), h: Math.round(r.height) };
    }
    return out;
  });
  check('gym pin is taller than the others', sil.gym && sil.battle && sil.gym.h > sil.battle.h && sil.gym.h > sil.propstop.h, JSON.stringify(sil));


  // 2. new battle screen
  await ev(() => document.querySelector('.whoop-marker').click());
  await p.waitForSelector('#f2 .f2-panel [data-cmd=fight]', { timeout: 6000 });
  check('fight opened (new layout)', await ev(() => !!document.querySelector('#f2 .f2-panel [data-cmd=fight]')));
  check('no top bar / no VS', await ev(() => !document.querySelector('#f2 .sub-header') && !document.querySelector('.arena-vs')));
  check('bag circles hidden in fight', await ev(() => document.getElementById('bag-bar').classList.contains('hidden')));
  await w(600);
  check('both fighters show real monster art (enemy front, mine mirrored back view)', await ev(() => { const e = document.querySelector('#f2-enemy img.mon-img'), m = document.querySelector('#f2-mine img.mon-img.back'); return !!(e && m && e.naturalWidth > 0 && m.naturalWidth > 0); }));
  const bobY = () => ev(() => document.querySelector('#f2-enemy .f2-bob').getBoundingClientRect().top);
  const y1 = await bobY(); await w(450); const y2 = await bobY();
  check('enemy monster is animating (hover bob moves)', Math.abs(y1 - y2) > 0.3, y1 + ' -> ' + y2);

  const geo = await ev(() => { const f = document.getElementById('f2-field').getBoundingClientRect(), pnl = document.querySelector('.f2-panel').getBoundingClientRect(), e = document.getElementById('f2-enemy').getBoundingClientRect(), m = document.getElementById('f2-mine').getBoundingClientRect(); return { fieldH: f.height / innerHeight, panelTop: pnl.top / innerHeight, enemy: [e.left, e.top, e.width], mine: [m.left, m.top, m.width] }; });
  check('field = top 3/4, panel in bottom 1/4', Math.abs(geo.fieldH - 0.75) < 0.01 && geo.panelTop >= 0.75, JSON.stringify(geo));
  check('my whoop bigger, lower-left; enemy upper-right', geo.mine[2] > geo.enemy[2] * 1.5 && geo.mine[0] < geo.enemy[0] && geo.mine[1] > geo.enemy[1]);
  // Remembered move: default is the first move; tapping the enemy attacks without opening the menu.
  const strikeEnemy = async () => {
    const clicked = await ev(() => {
      const el = document.getElementById('f2-enemy');
      if (!el || !__ws.fight || __ws.fight.over || __ws.fight.busy) return false;
      el.click();
      return true;
    });
    if (!clicked) return;
    await p.waitForSelector('#f2-timing', { timeout: 2000 });
    await p.waitForFunction(() => {
      const m = document.getElementById('f2-timing-mover'), t = document.getElementById('f2-timing-target');
      if (!m || !t) return false;
      const mr = m.getBoundingClientRect(), tr = t.getBoundingClientRect();
      return Math.hypot((mr.left + mr.width / 2) - (tr.left + tr.width / 2), (mr.top + mr.height / 2) - (tr.top + tr.height / 2)) < 28;
    }, { timeout: 5000, polling: 'raf' });
    await p.click('#f2-timing');
    await w(450);
  };
  const ready = await ev(() => ({ pulse: document.getElementById('f2-enemy').classList.contains('targetable'), pill: document.querySelector('[data-cmd=fight]').textContent.replace(/\s+/g, ' ').trim(), last: (__ws.save.lastMove || {})[__ws.save.activeDroneId] ?? 0, hint: document.getElementById('f2-hint').textContent }));
  check('defaults to the first move (1S Zip) and is already ready to tap', ready.pulse && /1S Zip/.test(ready.pill) && ready.last === 0 && /1S Zip/.test(ready.hint), JSON.stringify(ready));
  await ev(() => { __ws.fight.enemy.hp = Math.max(__ws.fight.enemy.hp, 80); __ws.fight.enemy.maxHp = Math.max(__ws.fight.enemy.maxHp, 80); });
  const hpA = await ev(() => __ws.fight.enemy.hp);
  await strikeEnemy();
  await w(150);
  check('tapping the enemy uses the remembered move without opening the menu', await ev(() => document.getAnimations().some(a => a.effect && a.effect.target && a.effect.target.id === 'f2-mine')) || await ev(() => __ws.fight.busy || __ws.fight.enemy.hp < hpA));
  for (let i = 0; i < 20 && await ev(() => !!(__ws.fight && __ws.fight.busy)); i++) await w(200);
  const afterTurn = await ev(() => ({ pulse: document.getElementById('f2-enemy').classList.contains('targetable'), pill: document.querySelector('[data-cmd=fight]').textContent, last: (__ws.save.lastMove || {})[__ws.save.activeDroneId] ?? 0, menu: document.getElementById('f2-menu').classList.contains('hidden') }));
  check('next turn is ready with the same remembered move', afterTurn.pulse && afterTurn.menu && /1S Zip/.test(afterTurn.pill) && afterTurn.last === 0, JSON.stringify(afterTurn));
  await p.click('[data-cmd=fight]'); await w(150);
  await p.click('[data-move="1"]'); await w(150);
  const switched = await ev(() => ({ last: (__ws.save.lastMove || {})[__ws.save.activeDroneId] ?? 0, pill: document.querySelector('[data-cmd=fight]').textContent, pulse: document.getElementById('f2-enemy').classList.contains('targetable'), menu: document.getElementById('f2-menu').classList.contains('hidden') }));
  check('FIGHT menu switches the remembered move to Voltage Sag', switched.last === 1 && /Voltage Sag/.test(switched.pill) && switched.pulse && switched.menu, JSON.stringify(switched));
  // FIGHT -> menu -> pick -> must tap enemy (menu is only needed to switch)
  // v0.7: species AI can pick status moves; pin a damaging move + a beefy enemy so the lunge/items checks stay deterministic.
  await ev(() => { const f = __ws.fight; f.enemy.maxHp = Math.max(f.enemy.maxHp, 600); f.enemy.hp = f.enemy.maxHp; f.forceEnemyMove = f.enemy.moves.find(m => m.pow > 0); });
  await p.click('[data-cmd=fight]'); await w(150);
  check('FIGHT opens the 2×2 move menu with the species\' 4 moves', await ev(() => !document.getElementById('f2-menu').classList.contains('hidden') && document.querySelectorAll('#f2-menu [data-move]').length === 4));
  await p.click('[data-move="0"]'); await w(150);
  const tgt = await ev(() => ({ menu: document.getElementById('f2-menu').classList.contains('hidden'), pulse: document.getElementById('f2-enemy').classList.contains('targetable'), hp: __ws.fight.enemy.hp }));
  check('menu closes, enemy pulses for target', tgt.menu && tgt.pulse);
  await w(500);
  check('no attack until enemy tapped', await ev(() => __ws.fight.enemy.hp) === tgt.hp);
  await strikeEnemy();
  await w(150);
  const lungeSeen = await ev(() => document.getAnimations().some(a => a.effect && a.effect.target && a.effect.target.id === 'f2-mine'));
  check('tapping enemy -> my whoop lunges', lungeSeen);
  await w(900);
  const enemyLunge = await ev(() => document.getAnimations().some(a => a.effect && a.effect.target && a.effect.target.id === 'f2-enemy'));
  check('enemy lunges back on its turn', enemyLunge || await ev(() => __ws.fight && __ws.fight.stunTurns > 0));
  await w(1400);
  // ITEMS: glue flicked the WRONG way bounces, the right way heals
  await ev(() => { const f = __ws.fight; f.drone.hp = Math.max(1, Math.round(f.drone.hp / 3)); __ws.save.items.glue = 3; __ws.save.items.vtx = 2; f.enemy.hp = Math.max(f.enemy.hp, 40); f.busy = false; });
  await p.click('[data-cmd=items]'); await w(200);
  check('ITEMS opens the bag popup', await ev(() => !document.getElementById('f2-items').classList.contains('hidden')));
  await p.click('[data-fitem=glue]'); await w(200);
  check('item floats big mid-screen with ▼ hint', await ev(() => !document.getElementById('f2-float').classList.contains('hidden') && document.getElementById('f2-float').classList.contains('want-down')));
  const fl = async (dy) => { const r = await ev(() => { const x = document.getElementById('f2-big').getBoundingClientRect(); return { x: x.left + x.width / 2, y: x.top + x.height / 2 }; });
    await p.mouse.move(r.x, r.y); await p.mouse.down(); for (let s = 1; s <= 5; s++) { await p.mouse.move(r.x, r.y + dy * s / 5); await w(10); } await p.mouse.up(); };
  const hp0 = await ev(() => __ws.fight.drone.hp);
  await fl(-200); await w(600);
  check('wrong-way flick (glue UP) bounces, nothing used', await ev(() => __ws.save.items.glue) === 3 && await ev(() => __ws.fight.drone.hp) === hp0 && await ev(() => __ws.fight.mode) === 'float');
  await fl(200); await w(900);
  const hp1 = await ev(() => __ws.fight.drone.hp);
  check('glue flicked DOWN heals my whoop in the fight', hp1 > hp0 && await ev(() => __ws.save.items.glue) === 2, `${hp0} -> ${hp1}`);
  await w(2200);
  await ev(() => { __ws.fight.busy = false; });
  await p.click('[data-cmd=items]'); await w(200); await p.click('[data-fitem=vtx]'); await w(200);
  check('VTX shows ▲ hint', await ev(() => document.getElementById('f2-float').classList.contains('want-up')));
  await fl(-220); await w(900);
  check('VTX flicked UP stuns the enemy', await ev(() => __ws.fight.stunTurns) >= 2 && await ev(() => __ws.save.items.vtx) === 1);
  await w(1500);
  // finish the fight
  await ev(() => { if (__ws.fight) { __ws.fight.enemy.hp = Math.min(__ws.fight.enemy.hp, 150); __ws.fight.forceEnemyMove = null; } });
  for (let i = 0; i < 40; i++) {
    const st = await ev(() => { const kl = document.getElementById('ko-loss'); if (kl) kl.click(); const kp = document.getElementById('ko-pick'); if (kp) document.getElementById('ko-flee').click(); return { buy: !!document.getElementById('buy-btn'), cont: !!document.getElementById('cont-btn'), ready: !!(__ws.fight && !__ws.fight.busy && !__ws.fight.over) }; });
    if (st.buy || st.cont) break;
    if (st.ready) { await ev(() => { __ws.onCmd('fight'); __ws.chooseMove('loop'); }); await strikeEnemy(); }
    await w(1700);
  }
  const res = await ev(() => { const b = document.getElementById('no-btn'); if (b) { b.click(); return 'won'; } const c = document.getElementById('cont-btn'); if (c) { c.click(); return 'lost'; } return '??'; });
  await w(500);
  const af = await ev(() => ({ screen: !!document.getElementById('af-repair'), title: document.querySelector('.af-title')?.textContent, loot: document.querySelectorAll('.af-loot').length, glueBtn: !!document.querySelector('[data-rep=glue]') }));
  check('after-fight screen: loot + Repair, no Glue/Solder buttons', af.screen && af.loot >= 1 && !af.glueBtn, `${res} ${JSON.stringify(af)}`);
  await ev(() => { const d = __ws.save.drones.find(x => x.id === __ws.save.activeDroneId) || __ws.save.drones[0]; d.hp = 5; __ws.save.items.glue = 2; });
  await ev(() => { document.getElementById('af-done').click(); __ws.openAfterFight(); });
  await w(300);
  await p.click('#af-repair'); await w(300);
  check('Repair opens the items popup', await ev(() => !!document.querySelector('[data-rp=glue]') && !!document.querySelector('[data-rp=iron]')));
  await p.click('[data-rp=glue]'); await w(300);
  const afHp = await ev(() => document.querySelector('.af-hptxt').textContent);
  check('repair applied and screen updated', /HP (\d+)/.test(afHp) && +afHp.match(/HP (\d+)/)[1] > 5, afHp);
  await ev(() => { const c = document.querySelector('#layer > :last-child [data-close]'); if (c) c.click(); document.getElementById('af-done').click(); });
  await w(400);
  await ev(() => { while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await w(5200);
  while (await ev(() => { const lu = document.getElementById('levelup'); return lu && !lu.classList.contains('hidden'); })) await w(400);

  // Recalled move carries into the next fight
  const remembered = await ev(() => (__ws.save.lastMove || {})[__ws.save.activeDroneId] ?? 0);
  const hadMarker = await ev(() => { const m = document.querySelector('.whoop-marker'); if (m) m.click(); return !!m; });
  await p.waitForSelector('#f2 .f2-panel [data-cmd=fight]', { timeout: 6000 });
  const recall = await ev(() => {
    const btn = document.querySelector('[data-cmd=fight]');
    const en = document.getElementById('f2-enemy');
    return { last: (__ws.save.lastMove || {})[__ws.save.activeDroneId] ?? 0, pill: btn ? btn.textContent.replace(/\s+/g, ' ').trim() : '', pulse: !!(en && en.classList.contains('targetable')), fight: !!document.getElementById('f2') };
  });
  check('new fight recalls the last move and is ready to tap', hadMarker && recall.fight && recall.pulse && recall.last === remembered && (remembered === 1 ? /Voltage Sag/ : /1S Zip/).test(recall.pill), JSON.stringify({ remembered, recall, hadMarker }));
  if (recall.fight) await p.click('[data-cmd=flee]');
  await w(400);
  await ev(() => { const d = document.getElementById('af-done'); if (d) d.click(); while (document.querySelector('[data-close]')) document.querySelector('[data-close]').click(); });
  await w(300);

  // 3. level-up runs ~4.8 s
  await ev(() => __ws.gainXp(__ws.xpNeed(__ws.save.level)));
  const t0 = Date.now();
  await p.waitForFunction(() => document.querySelectorAll('.lu-num.shard').length > 0, { timeout: 8000 });
  const tBurst = Date.now() - t0;
  check('old number shatters into shards; gold number present', await ev(() => !!document.querySelector('.lu-num.gold') && document.querySelectorAll('.lu-num.shard').length >= 6), `burst at ~${tBurst} ms, shards=${await ev(() => document.querySelectorAll('.lu-num.shard').length)}`);
  check('no drawn crack lines on the level-up', await ev(() => !document.querySelector('.lu-cracks') && !document.getElementById('levelup').classList.contains('crack')));

  await w(Math.max(0, 3600 - (Date.now() - t0)));
  check('level-up still showing at ~3.6 s', await ev(() => !document.getElementById('levelup').classList.contains('hidden')));
  await w(Math.max(0, 5600 - (Date.now() - t0)));
  check('level-up auto-closes by ~5.6 s', await ev(() => document.getElementById('levelup').classList.contains('hidden')));
  await w(1500);
  while (await ev(() => !document.getElementById('levelup').classList.contains('hidden'))) await w(500);
  await w(6800);

  // 4. prop-stop: bubbles pop during the spin, then fly to the orb stack
  await ev(() => { __ws.save.spinCooldowns = {}; __ws.openPropStop(__ws.spots.find(x => x.kind === 'propstop')); });
  await w(400);
  const itemsBefore = await ev(() => Object.values(__ws.save.items).reduce((a, x) => a + x, 0));
  const box = await ev(() => { const r = document.getElementById('ps-disc').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await p.mouse.move(box.x - 70, box.y - 40); await p.mouse.down();
  for (let i = 1; i <= 6; i++) { await p.mouse.move(box.x - 70 + i * 24, box.y - 40); await w(8); }
  await p.mouse.up();
  const timeline = [];
  for (let i = 0; i < 40; i++) { await w(150); timeline.push(await ev(() => document.querySelectorAll('.ps-bubble').length + (document.querySelector('.ps-bubble.flying') ? 'f' : '') + '/' + document.querySelectorAll('.item-orb.arrived').length)); }
  const itemsAfter = await ev(() => Object.values(__ws.save.items).reduce((a, x) => a + x, 0));
  const counts = timeline.map(x => parseInt(x));
  const maxB = Math.max(...counts);
  const firstFull = counts.indexOf(maxB), firstOne = counts.findIndex(c => c >= 1);
  check('bubbles pop one at a time during the spin', maxB >= 2 && firstFull > firstOne, timeline.join(' '));
  check('bubbles collect into the left orb stack', timeline.some(x => /\/[1-9]/.test(x)) && itemsAfter - itemsBefore === maxB, `items +${itemsAfter - itemsBefore}`);

  check('no page errors', errs.length === 0, JSON.stringify(errs));
  const failed = results.filter(r => !r[1]).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  await b.close(); srv.close();
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
