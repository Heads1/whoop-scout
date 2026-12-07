// Real in-game screenshots of the golden drones (hidden Jan 1 surprise) -> dex/golden_wired_*.png
const path = require('path'), fs = require('fs');
const { launch, w, at } = require('./xmas_smoke_lib');
const DEX = path.resolve(__dirname, '../../dex'); fs.mkdirSync(DEX, { recursive: true });
const J1 = new Date(2027, 0, 1, 12).getTime();
const out = n => path.join(DEX, 'golden_wired_' + n + '.png');
(async () => {
  const L = await launch();
  const start = async (p, key) => p.evaluate(k => { __ws.save.recentPilots = []; const sp = Object.assign({}, __ws.spawns[0], { key: k, seed: k }); __ws.startWildFight(sp); }, key);
  try {
    // map (markers normal while the roll is on)
    let p = await L.open(at(J1) + '&forcegolden=1');
    await p.screenshot({ path: out('map_normal') });
    await p.close();
    // encounter reveal at two moments (frozen clock) so the sparkle explosion + the floating twinkles are both visible
    for (const [name, fr, extra] of [['encounter_burst', 1060, ''], ['encounter_float', 1900, ''], ['goldshiny_burst', 1060, '&forceshiny=1'], ['goldshiny_float', 1900, '&forceshiny=1']]) {
      p = await L.open(at(J1) + '&forcegolden=1' + extra + '&goldenfreeze=' + fr);
      await start(p, 'wire-' + name);
      await w(name.endsWith('burst') ? 1400 : 2600);
      await p.screenshot({ path: out(name) });
      await p.close();
    }
    // fight screen
    p = await L.open(at(J1) + '&forcegolden=1');
    await start(p, 'wire-fight');
    await p.waitForFunction(() => __ws.fight && !document.getElementById('shiny-intro'), { timeout: 20000 });
    await w(1200);
    await p.screenshot({ path: out('fight') });
    await p.close();
    // golden+shiny fight
    p = await L.open(at(J1) + '&forcegolden=1&forceshiny=1');
    await start(p, 'wire-fight2');
    await p.waitForFunction(() => __ws.fight && !document.getElementById('shiny-intro'), { timeout: 20000 });
    await w(1200);
    await p.screenshot({ path: out('fight_goldshiny') });
    await p.close();
    // bag + details
    p = await L.open(at(J1));
    await p.evaluate(() => {
      __ws.closeAll(); const S = __ws.save;
      const mk = (num, id, o) => __ws.makeMonDrone(num, Object.assign({ id, rarity: 'rare', sex: 'f', ivs: [10, 11, 12] }, o));
      S.drones.push(mk(24, 'w-g1', { golden: true }), mk(9, 'w-g2', { golden: true, shiny: true }), mk(66, 'w-s1', { shiny: true }), mk(26, 'w-n1', {}), mk(10, 'w-g3', { golden: true }), mk(5, 'w-n2', {}));
    });
    await p.evaluate(() => __ws.openDroneBag());
    await w(2500);
    await p.screenshot({ path: out('bag') });
    await p.evaluate(() => { __ws.closeAll(); __ws.openDroneDetail(__ws.save.drones.find(d => d.id === 'w-g1')); });
    await w(2600);
    await p.screenshot({ path: out('details') });
    await p.evaluate(() => { __ws.closeAll(); __ws.openDroneDetail(__ws.save.drones.find(d => d.id === 'w-g2')); });
    await w(2600);
    await p.screenshot({ path: out('details_goldshiny') });
    await p.close();
  } finally { await L.close(); }
  console.log('done', L.errs.slice(0, 3));
})();
