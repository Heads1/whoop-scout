// Smoke test 27: t215/pt216u drone renames (#001..#098) + save migration + Pilot Name customizer field
const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const DEX_DIR = path.resolve(__dirname, '../../dex');
fs.mkdirSync(DEX_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.mp3': 'audio/mpeg', '.json': 'application/json'
};
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok, info = '') => {
  results.push([name, !!ok]);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
};

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1`;
  const b = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const errs = [];
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport({ width: 412, height: 915 });
  p.on('pageerror', e => errs.push(e.message));
  p.on('dialog', d => d.accept());

  await p.goto(BASE + '&fresh=1&autologin=1&any=1&starter=1&bag=1&lvl=25&bux=5000&time=day&weather=clear', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.map && __ws.spots.length > 0 && __ws.spawns.length > 0 && __ws.map.isStyleLoaded && __ws.map.isStyleLoaded(), { timeout: 30000 });
  await w(900);

  // 1. Verify WS_MONSTERS, data.js, Dex Grid + Dex Entry UI, and wild encounter use new names
  const renameCheck = await p.evaluate(async () => {
    const byNum = n => __ws.MON.find(m => m.num === n);
    const spot = {
      1: 'Spark', 2: 'Lipoz', 3: 'Cinepuff', 4: 'Orangie', 5: 'Bumblebutt',
      8: 'Carbon Viper', 14: 'Gimbal Drake 95', 15: 'Infinity', 16: 'Propula',
      18: 'Propraken', 30: 'Voltynx', 40: 'Carbrex', 51: 'Whoopichu', 66: 'Derret',
      83: 'Teepug-u', 98: 'Octoisdy'
    };
    const exactOk = Object.entries(spot).every(([n, nm]) => byNum(Number(n))?.name === nm);
    const evoCheck = [4, 13, 51].every(n => byNum(n).evo === 'Evolves into ' + WS_EVOLUTIONS[n].name);   // b46: evo strings name the CA-24 evolved forms
    const dataOk = WS_DATA.SPECIES.includes('Spark') && WS_DATA.SPECIES.includes('Cinepuff') && !WS_DATA.SPECIES.includes('Spark Nugget 65');

    // Mark owned in dex and check grid titles + open Dex Entry for #001 (Spark -> Grem -> Orangie)
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 30, 40, 51, 98]) {
      __ws.save.dex[n] = 2;
    }
    __ws.openJournal();
    await new Promise(r => setTimeout(r, 200));
    const gridTitles = [...document.querySelectorAll('.dex-cell.owned')].map(el => el.getAttribute('title'));
    const gridHasNew = ['Spark', 'Lipoz', 'Cinepuff', 'Orangie', 'Bumblebutt'].every(nm => gridTitles.includes(nm));
    const gridNoOld = !gridTitles.some(t => /Spark Nugget 65|Lipozilla|Cine Puff 85|Duct Sprite 65|Fuzzy Bee 75/.test(t));

    // Open Dex Entry #4 (Orangie -> Grem) and #1 (Spark) for visible text & screenshot
    __ws.openDexEntry(4, __ws.MON.map(m => m.num));
    await new Promise(r => setTimeout(r, 180));
    const dexEntry4 = document.body.innerText;
    __ws.closeAll();
    __ws.openDexEntry(1, __ws.MON.map(m => m.num));
    await new Promise(r => setTimeout(r, 220));
    const dexEntry1 = document.body.innerText;
    const dexEntryTxt = dexEntry1 + '\n' + dexEntry4;
    const entryHasNew = dexEntry1.includes('#001 Spark') && dexEntry4.includes('#007 Orangie');   // t316u: species 4 shows as Dex #007 (evo entries interleaved). b46: the evolved name stays a silhouette in the dex until you evolve one
    const entryNoOld = !/Spark Nugget 65|Loop Gremlin 75|Duct Sprite 65/.test(dexEntryTxt);
    return { exactOk, evoCheck, dataOk, gridHasNew, gridNoOld, entryHasNew, entryNoOld };
  });
  await w(250);
  await p.screenshot({ path: path.join(DEX_DIR, 't215_dex.png') });

  // Also test wild encounter displays new name (wait past 900ms encounter zoom intro!)
  const encCheck = await p.evaluate(async () => {
    __ws.closeAll();
    const sp = Object.assign({}, __ws.spawns[0], { mon: 40, species: 'Carbrex', rarity: 'epic' });
    __ws.startWildFight(sp);
    await new Promise(r => setTimeout(r, 1200));
    const eSub = document.getElementById('f2-esub')?.textContent || '';
    const fMy = document.getElementById('f2-myname')?.textContent || '';
    __ws.closeAll();
    return { eSub, fMy, hasCarbrex: eSub.includes('Carbrex'), noOld: !eSub.includes('Carbon Ankylo') };
  });
  check('1. Renamed drone names render across WS_MONSTERS, data.js, Dex, and wild encounters',
    renameCheck.exactOk && renameCheck.evoCheck && renameCheck.dataOk &&
    renameCheck.gridHasNew && renameCheck.gridNoOld &&
    renameCheck.entryHasNew && renameCheck.entryNoOld &&
    encCheck.hasCarbrex && encCheck.noOld,
    JSON.stringify({ renameCheck, encCheck }));

  // 2. Old save migration preserves caught drones, custom nicknames, dex, parts & maps old names -> new names
  const migCheck = await p.evaluate(() => {
    __ws.closeAll();
    const oldSave = {
      level: 18,
      xp: 500,
      bux: 900,
      dex: { 'Spark Nugget 65': 2, 'Lipozilla': 1, 40: 2 },
      dexShiny: { 'DVR Ferret': 1 },
      parts: { 'Spark Nugget 65': 3, 2: 2 },
      drones: [
        { id: 'd-1', mon: 1, name: 'Spark Nugget 65', species: 'Spark Nugget 65', rarity: 'common', base: { hp: 100, dmg: 22, def: 14 }, hp: 100, ivs: [10, 10, 10] },
        { id: 'd-2', mon: 2, name: 'My Custom Lipo', species: 'Lipozilla', rarity: 'epic', base: { hp: 110, dmg: 24, def: 16 }, hp: 90, ivs: [9, 9, 9] },
        { id: 'd-3', name: 'DVR Ferret', species: 'DVR Ferret', rarity: 'common', base: { hp: 90, dmg: 19, def: 12 }, hp: 90, ivs: [8, 8, 8] }
      ],
      activeDroneId: 'd-1',
      journal: {
        fights: 10, wins: 8,
        rarest: { mon: 40, name: 'Carbon Ankylo', species: 'Carbon Ankylo', rarity: 'epic', pilot: 'Kiz' }
      }
    };
    const m = __ws.normalizeSave(oldSave);
    return {
      d0Name: m.drones[0].name,
      d0Species: m.drones[0].species,
      d1Name: m.drones[1].name,
      d1Species: m.drones[1].species,
      d2Mon: m.drones[2].mon,
      d2Name: m.drones[2].name,
      dex1: m.dex[1],
      dex2: m.dex[2],
      dex40: m.dex[40],
      dexOldLeft: m.dex['Spark Nugget 65'] != null,
      parts1: m.parts[1],
      shiny66: m.dexShiny[66],
      rarestName: m.journal.rarest.name,
      rarestSpecies: m.journal.rarest.species
    };
  });
  check('2. Legacy save with old drone names migrates cleanly and preserves custom nicknames',
    migCheck.d0Name === 'Spark' && migCheck.d0Species === 'Spark' &&
    migCheck.d1Name === 'My Custom Lipo' && migCheck.d1Species === 'Lipoz' &&
    migCheck.d2Mon === 66 && migCheck.d2Name === 'Derret' &&
    migCheck.dex1 === 2 && migCheck.dex2 >= 1 && migCheck.dex40 === 2 && !migCheck.dexOldLeft &&
    migCheck.parts1 === 3 && migCheck.shiny66 === 1 &&
    migCheck.rarestName === 'Carbrex' && migCheck.rarestSpecies === 'Carbrex',
    JSON.stringify(migCheck));

  // 3. Pilot Name field in Customizer: trim, 1-16 chars, valid punctuation, default if empty, keyboard resize safety, persists across reload, displays on Pilot/Journal/Battle
  await p.evaluate(() => {
    __ws.openCustomizer({ tab: 'body' });
  });
  await w(350);

  await p.focus('#cust-pilot-name');
  await p.evaluate(() => {
    const inp = document.getElementById('cust-pilot-name');
    inp.value = '  Sky_Fox! #01-Pro-Max  ';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await w(250);
  await p.screenshot({ path: path.join(DEX_DIR, 't215_pilot_name.png') });

  // Simulate Android on-screen keyboard shrinking viewport height (915 -> 480)
  await p.setViewport({ width: 412, height: 480 });
  await w(200);
  const kbdLayout = await p.evaluate(() => {
    const inp = document.getElementById('cust-pilot-name');
    const pad = inp.closest('.screen-pad');
    const rInp = inp.getBoundingClientRect();
    const rPad = pad.getBoundingClientRect();
    return {
      overflowX: document.documentElement.scrollWidth <= window.innerWidth,
      padScrollable: pad.scrollHeight >= pad.clientHeight && rPad.height > 80,
      inpVisible: rInp.height > 20 && rInp.width > 120
    };
  });
  await p.setViewport({ width: 412, height: 915 });
  await w(150);

  const pilotNameRes = await p.evaluate(async () => {
    const inp = document.getElementById('cust-pilot-name');
    const clampedVal = inp.value;

    // Empty fallback check
    inp.value = '   ';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    const emptyFallback = __ws.pilotDisplayName();

    // Set final custom pilot name
    inp.value = 'Ace Pilot 07!';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    document.getElementById('cust-done').click();
    await new Promise(r => setTimeout(r, 200));

    __ws.openPilot();
    await new Promise(r => setTimeout(r, 180));
    const pilotHdr = document.querySelector('.sub-title')?.textContent || '';
    __ws.closeAll();

    __ws.openJournal();
    await new Promise(r => setTimeout(r, 180));
    const journalTxt = document.body.textContent;
    __ws.closeAll();

    __ws.startWildFight(__ws.spawns[0]);
    await new Promise(r => setTimeout(r, 1200));
    const fightMy = document.getElementById('f2-myname')?.textContent || '';
    __ws.closeAll();

    return {
      clampedVal,
      clampedLen: clampedVal.length,
      emptyFallback,
      savedName: __ws.save.pilotName,
      pilotHdr,
      journalHasName: journalTxt.includes('Ace Pilot 07!'),
      fightHasName: fightMy.includes('Ace Pilot 07!')
    };
  });

  // Reload without &fresh=1 to verify persistence
  await p.goto(BASE + '&autologin=1&any=1&time=day&weather=clear', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__ws && __ws.save, { timeout: 30000 });
  await w(400);
  const afterReload = await p.evaluate(() => ({
    savedName: __ws.save.pilotName,
    displayName: __ws.pilotDisplayName()
  }));

  check('3. Pilot Name edits, clamps 1-16 chars, defaults when empty, keyboard-safe, shows on Pilot/Journal/Battle & persists',
    kbdLayout.overflowX && kbdLayout.padScrollable && kbdLayout.inpVisible &&
    pilotNameRes.clampedLen <= 16 && !pilotNameRes.clampedVal.includes('#') &&
    pilotNameRes.emptyFallback.length >= 1 &&
    pilotNameRes.savedName === 'Ace Pilot 07!' &&
    pilotNameRes.pilotHdr === 'Ace Pilot 07!' &&
    pilotNameRes.journalHasName && pilotNameRes.fightHasName &&
    afterReload.savedName === 'Ace Pilot 07!' && afterReload.displayName === 'Ace Pilot 07!',
    JSON.stringify({ kbdLayout, pilotNameRes, afterReload }));

  check('4. Zero page errors', errs.length === 0, JSON.stringify(errs));

  await b.close();
  srv.close();
  const passed = results.filter(r => r[1]).length;
  console.log(`\n${passed}/${results.length} passed`);
  process.exit(passed === results.length ? 0 : 1);
})();
