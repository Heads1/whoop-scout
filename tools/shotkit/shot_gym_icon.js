// Pilot screen (night mode) with the new Gym Leaders dumbbell icon -> notes/gym-icon/gym_icon_in_game.png (cropped to the menu rows)
const path = require('path'), fs = require('fs');
const { launch, w } = require('./xmas_smoke_lib');
const OUT = path.resolve(__dirname, '../../notes/gym-icon'); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const L = await launch();
  try {
    const p = await L.open('');
    await p.evaluate(() => { __ws.setNightMode(true); __ws.closeAll(); __ws.openPilot(); });
    await w(2000);
    await p.screenshot({ path: path.join(OUT, 'pilot_screen_night_full.png') });
    const box = await p.evaluate(() => {
      const b = document.getElementById('pl-leaders'); if (!b) return null;
      const rows = [...b.parentElement.querySelectorAll('button')].map(x => x.getBoundingClientRect());
      const y0 = Math.min(...rows.map(r => r.top)), y1 = Math.max(...rows.map(r => r.bottom));
      const x0 = Math.min(...rows.map(r => r.left)), x1 = Math.max(...rows.map(r => r.right));
      return { x: Math.max(0, x0 - 8), y: Math.max(0, y0 - 8), width: x1 - x0 + 16, height: y1 - y0 + 16, night: document.body.className + '|' + document.documentElement.className };
    });
    console.log(JSON.stringify(box));
    await p.screenshot({ path: path.join(OUT, 'gym_icon_in_game.png'), clip: { x: box.x, y: box.y, width: box.width, height: box.height } });
  } finally { await L.close(); }
  console.log('done', L.errs.slice(0, 3));
})();
