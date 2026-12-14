// Smoke: big gym battle (Community Gym boss fight) costs 3 Spare Props (Prop Sets).
// 3+ props: starting the fight takes 3. Under 3: entry blocked with a message showing how many you have, nothing consumed.
// Entry button shows "Costs 3 Spare Props (you have N)". Screenshots: SHOTS dir when set.
const { launch, check, w } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const SHOTS = process.env.SHOTS || '';
const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name) }); } };
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };

const setup = (p, n) => p.evaluate((n) => {
  __ws.closeAll();
  const g = __ws.spots.find(s => s.kind === 'gym');
  if (!g) return null;
  __ws.save.gymCooldowns = {};
  __ws.save.items.props = n;
  __ws.save.drones.forEach(d => { d.hp = 9999; });
  __ws.openGym(g);
  return g.id;
}, n);
const state = p => p.evaluate(() => {
  const b = document.getElementById('bg-boss');
  return { props: __ws.save.items.props, btn: b ? b.textContent.replace(/\s+/g, ' ').trim() : null,
    fight: !!__ws.fight, fightType: __ws.fight ? __ws.fight.type : null,
    toasts: [...document.querySelectorAll('#toasts .toast, .toast')].map(t => t.textContent.trim()) };
});

(async () => {
  const L = await launch();
  try {
    const p = await L.open('');
    await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
    await w(800);

    // enough props (5)
    wrap('gym exists', !!(await setup(p, 5)));
    await w(900);
    let s = await state(p);
    wrap('5 props: button shows "Costs 3 Spare Props (you have 5)"', !!s.btn && /Costs 3 Spare Props \(you have 5\)/.test(s.btn), JSON.stringify(s.btn));
    await shot(p, 'a_gym_entry_enough_props.png');
    await p.click('#bg-boss'); await w(2500);
    s = await state(p);
    wrap('5 props: boss fight started and 3 consumed (5 -> 2)', s.fight && s.fightType === 'boss' && s.props === 2, JSON.stringify(s));

    // exactly 3
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.save && __ws.spots, { timeout: 45000 }); await w(1500);
    await setup(p, 3); await w(900);
    await p.click('#bg-boss'); await w(2500);
    s = await state(p);
    wrap('3 props: boss fight started and 3 consumed (3 -> 0)', s.fight && s.fightType === 'boss' && s.props === 0, JSON.stringify(s));

    // too few (2)
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__ws && __ws.save && __ws.spots, { timeout: 45000 }); await w(1500);
    await setup(p, 2); await w(900);
    s = await state(p);
    wrap('2 props: button shows "Costs 3 Spare Props (you have 2)"', !!s.btn && /Costs 3 Spare Props \(you have 2\)/.test(s.btn), JSON.stringify(s.btn));
    await shot(p, 'b_gym_entry_too_few_props.png');
    await p.click('#bg-boss'); await w(700);
    s = await state(p);
    wrap('2 props: blocked, no fight, nothing consumed', !s.fight && s.props === 2, JSON.stringify(s));
    wrap('2 props: message says need 3 and shows you have 2', s.toasts.some(t => /need 3 Spare Props/.test(t) && /you have 2/.test(t)), JSON.stringify(s.toasts));
    await shot(p, 'c_gym_entry_blocked_message.png');

    // 0 props
    await setup(p, 0); await w(900);
    await p.click('#bg-boss'); await w(700);
    s = await state(p);
    wrap('0 props: blocked, no fight, nothing consumed', !s.fight && s.props === 0 && s.toasts.some(t => /need 3 Spare Props/.test(t) && /you have 0/.test(t)), JSON.stringify(s));

    // leaders screen cost text
    await p.evaluate(() => { __ws.closeAll(); __ws.openLeaders(); }); await w(800);
    const lt = await p.evaluate(() => document.body.innerText);
    wrap('Gym Bosses screen says a boss fight costs 3 Prop Sets', /boss fight costs\s+3 Prop Sets/.test(lt), (lt.match(/boss fight costs[^\n]*/) || [''])[0]);

    wrap('no page errors', L.errs.length === 0, L.errs.join(' | '));
  } catch (e) { wrap('smoke ran without exception', false, String(e && e.stack || e)); }
  await L.close();
  console.log(fails ? 'RESULT FAIL ' + fails : 'RESULT PASS');
  process.exit(fails ? 1 : 0);
})();
