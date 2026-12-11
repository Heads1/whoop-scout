// Real in-game screenshots of the region-locked drones from a headless run with a spoofed GPS location:
//   USA (Kansas) -> a wild Screagle (#102), Canada (Saskatchewan) -> a wild Flannelbeaver (#103), plus their Dex pages.
// Output: notes/region-drones/screens/*.png
const path = require('path'), fs = require('fs');
const { launch, w } = require('./xmas_smoke_lib');
const OUT = path.resolve(__dirname, '../../notes/region-drones/screens'); fs.mkdirSync(OUT, { recursive: true });
const CASES = [
  { tag: 'usa_screagle', mock: '39.0,-98.5', mon: 102, label: 'USA' },
  { tag: 'canada_flannelbeaver', mock: '51.5,-106.0', mon: 103, label: 'Canada' },
];
(async () => {
  const L = await launch();
  try {
    for (const c of CASES) {
      const p = await L.open('', { mock: c.mock });
      // walk the (spoofed) pilot to a nearby spot where the current spawn bucket has this region drone, then play the real flow
      const found = await p.evaluate(async (mon, mock) => {
        const [la0, lo0] = mock.split(',').map(Number);
        let tries = 0;
        for (let i = 0; i < 60; i++) for (let j = 0; j < 60; j++) {
          const lat = la0 + i * 0.0045, lon = lo0 + j * 0.0055;
          const list = __ws.computeSpawns(null, { lat, lon });
          const sp = list.find(s => s.mon === mon);
          if (!sp) continue;
          __ws.onLocation(sp.lat - 0.0004, sp.lon, 8, 0, null, Date.now());   // stand just south of it
          __ws.closeAll(); __ws.renderSpawns();
          await new Promise(r => setTimeout(r, 400));
          if ((__ws.spawns || []).some(x => x.mon === mon)) return { lat, lon, key: sp.key, country: WSRegion.current(), tries };
          if (++tries > 40) return null;
        }
        return null;
      }, c.mon, c.mock);
      console.log(c.tag, JSON.stringify(found));
      if (!found) { await p.close(); continue; }
      await w(1500);
      await p.evaluate(() => { __ws.closeAll(); __ws.renderSpawns && __ws.renderSpawns(); });
      await w(1500);
      const sp = await p.evaluate((mon) => { const s = (__ws.spawns || []).find(x => x.mon === mon); return s ? { key: s.key, mon: s.mon, species: s.species, rarity: s.rarity, sex: s.sex, regionDrone: !!s.regionDrone } : null; }, c.mon);
      console.log(c.tag, 'spawn in __ws.spawns:', JSON.stringify(sp));
      await p.screenshot({ path: path.join(OUT, c.tag + '_1_map.png') });
      await p.evaluate((mon) => { const s = __ws.spawns.find(x => x.mon === mon); if (s) { __ws.save.recentPilots = []; __ws.startWildFight(s); } }, c.mon);
      await w(900);
      await p.screenshot({ path: path.join(OUT, c.tag + '_2_encounter.png') });
      await p.waitForFunction(() => __ws.fight && !document.getElementById('shiny-intro'), { timeout: 25000 }).catch(() => {});
      await w(1800);
      await p.screenshot({ path: path.join(OUT, c.tag + '_3_fight.png') });
      await p.close();
    }
    // Dex pages (any location)
    const q = await L.open('', { mock: '39.0,-98.5' });
    for (const [num, tag] of [[102, 'dex_102_screagle'], [103, 'dex_103_flannelbeaver']]) {
      await q.evaluate((n) => { __ws.closeAll(); __ws.save.dex = __ws.save.dex || {}; __ws.save.dex[n] = 2; __ws.openDexEntry(String(n)); }, num);
      await w(1800);
      await q.screenshot({ path: path.join(OUT, tag + '.png') });
    }
    await q.evaluate(() => { __ws.closeAll(); __ws.openJournal(); });
    await w(1500);
    await q.screenshot({ path: path.join(OUT, 'dex_grid.png') });
  } finally { await L.close(); }
  console.log('done', L.errs.slice(0, 3));
})();
