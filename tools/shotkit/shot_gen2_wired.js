// Gen 2 wired screenshots: Dex grid, Dex detail pages, a real wild Gen 2 encounter, a battle with a Gen 2 drone, Galaxion.
// Run: NODE_PATH=/workspace/bag50/node_modules OUT=/path/out node tools/shotkit/shot_gen2_wired.js
const path = require('path'), fs = require('fs');
const { launch, w } = require('./xmas_smoke_lib');
const OUT = path.resolve(process.env.OUT || path.join(__dirname, '../../notes/gen2/screens')); fs.mkdirSync(OUT, { recursive: true });
const shot = (p, n) => p.screenshot({ path: path.join(OUT, n + '.png') });
(async () => {
  const L = await launch();
  try {
    const p = await L.open('&lvl=30', { mock: '40.7812,-73.9665' });
    // own a spread of Gen 2 (a few left unseen so the grid shows both states)
    await p.evaluate(() => {
      const W = __ws;
      for (let n = 104; n <= 128; n++) {
        if ([112, 119, 125, 128].includes(n)) { if (n !== 128) { W.save.dex = W.save.dex || {}; W.save.dex[n] = 1; } continue; }
        const sex = n % 3 === 0 ? 'f' : 'm', shiny = n === 109 || n === 122;
        W.save.drones.push(W.makeMonDrone(n, { id: 'g2s-' + n, sex, shiny, ivs: [12, 13, 14], origin: 'Test' }));
        W.save.dex = W.save.dex || {}; W.save.dex[n] = 2; if (shiny) { W.save.dexShiny = W.save.dexShiny || {}; W.save.dexShiny[n] = 1; }
      }
      W.save.drones.forEach(d => { d.hp = 1e6; });
      W.save.battleTeam = ['g2s-124', 'g2s-114', 'd-starter-001']; W.save.activeDroneId = 'g2s-124';
    });
    // 1. Dex grid scrolled to Gen 2
    await p.evaluate(async () => { __ws.closeAll(); __ws.openJournal(); await new Promise(r => setTimeout(r, 600)); const c = document.querySelector('.dex-cell[data-dex="104"]'); if (c) c.scrollIntoView({ block: 'start' }); const sc = c && c.closest('.layer-scroll, .scroll, [style*="overflow"]'); if (sc) sc.scrollTop -= 60; });
    await w(1200); await shot(p, '1_dex_grid_gen2');
    // 2. Dex detail pages
    for (const [n, tag] of [[122, '2_dex_detail_122_solsmirk'], [104, '2b_dex_detail_104_rocketot']]) {
      await p.evaluate((n) => { __ws.closeAll(); __ws.openDexEntry(String(n)); }, n);
      await w(1500); await shot(p, tag);
    }
    // 3. a real wild Gen 2 spawn on the map, then the encounter
    const found = await p.evaluate(async () => {
      const W = __ws;
      for (let i = 0; i < 50; i++) for (let j = 0; j < 50; j++) {
        const lat = 40.7812 + i * 0.0045, lon = -73.9665 + j * 0.0055;
        const sp = W.computeSpawns(null, { lat, lon }).find(s => s.mon >= 104 && ['uncommon', 'rare', 'epic'].includes(s.rarity));
        if (!sp) continue;
        W.onLocation(sp.lat - 0.0003, sp.lon, 8, 0, null, Date.now()); W.closeAll(); W.renderSpawns();
        await new Promise(r => setTimeout(r, 500));
        const s = (W.spawns || []).find(x => x.key === sp.key) || (W.spawns || []).find(x => x.mon >= 104);
        if (s) return { key: s.key, mon: s.mon, species: s.species, rarity: s.rarity, sex: s.sex };
      }
      return null;
    });
    console.log('wild', JSON.stringify(found));
    if (found) {
      await w(1500); await shot(p, '3a_map_wild_gen2');
      await p.evaluate((key) => { const s = __ws.spawns.find(x => x.key === key); __ws.save.recentPilots = []; __ws.startWildFight(s); }, found.key);
      await w(250); await shot(p, '3b_wild_gen2_encounter');
      await p.waitForFunction(() => __ws.fight && !document.getElementById('shiny-intro') && !document.getElementById('encounter-intro'), { timeout: 25000 }).catch(() => {});
      await w(1500); await shot(p, '3c_wild_gen2_fight');
      await p.evaluate(() => { if (__ws.fight) __ws.fight.over = true; __ws.closeAll(); });
    }
    // 4. battle: Kaboomi on the player's side vs a wild Saucerby, move menu open (4th move locked until evolutions exist)
    await p.evaluate(async () => {
      const W = __ws, nap = ms => new Promise(r => setTimeout(r, ms));
      W.closeAll();
      const s = { key: 'g2shot-bt-' + Date.now(), lat: 40.7812, lon: -73.9665, mon: 111, species: 'Saucerby', rarity: 'uncommon', sex: 'f', ivs: [10, 10, 10], lvlOff: 0, evolved: false, shiny: false, seed: 5 };
      W.spawns.push(s); W.startWildFight(s);
      for (let i = 0; i < 60 && !(W.fight && W.fight.el); i++) await nap(50);
      await nap(2800); document.querySelectorAll('#encounter-intro, #shiny-intro').forEach(e => e.remove());
      await nap(300); W.onCmd('fight');
    });
    await w(1200); await shot(p, '4_battle_gen2_moves');
    await p.evaluate(() => { if (__ws.fight) __ws.fight.over = true; __ws.closeAll(); });
    // 5. Galaxion wild encounter
    await p.evaluate(() => { const W = __ws; W.save.activeDroneId = 'g2s-114'; const s = { key: 'g2shot-gx-' + Date.now(), lat: 40.7812, lon: -73.9665, mon: 128, species: 'Galaxion', rarity: 'mythic', sex: 'm', ivs: [14, 14, 14], lvlOff: 0, evolved: false, shiny: false, seed: 9 }; W.spawns.push(s); W.save.recentPilots = []; W.startWildFight(s); });
    await w(250); await shot(p, '5a_galaxion_encounter');
    await p.waitForFunction(() => __ws.fight && !document.getElementById('shiny-intro') && !document.getElementById('encounter-intro'), { timeout: 25000 }).catch(() => {});
    await w(1500); await shot(p, '5b_galaxion_fight');
  } finally { console.log('errors', JSON.stringify(L.errs.slice(0, 5))); await L.close(); }
})();
