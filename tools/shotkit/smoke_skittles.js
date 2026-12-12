// Skittles gym boss smoke: boss data + art (option 2) + new silhouette, fixed 3-drone Dex squad, silhouette on the Gym Bosses list until faced,
// reveal after facing, first win = Skittles Hoodie granted once, "Taste the Rainbow" achievement, hoodie renders on the pilot (front), gym rotation (map).
// Run: NODE_PATH=/workspace/bag50/node_modules node tools/shotkit/smoke_skittles.js
const path = require('path'), fs = require('fs');
const { launch, w, check } = require('./xmas_smoke_lib');
const OUT = process.env.SK_OUT || path.resolve(__dirname, '../../notes/skittles');
fs.mkdirSync(OUT, { recursive: true });
const shot = (p, n, opts) => p.screenshot(Object.assign({ path: path.join(OUT, n + '.png') }, opts || {}));
const clean = p => p.evaluate(() => { document.querySelectorAll('.toast, #toasts > *').forEach(x => x.remove()); });

(async () => {
  const L = await launch();
  const p = await L.open('&ach=1');
  p.on('dialog', d => d.accept());
  await p.evaluate(() => { document.querySelectorAll('.layer-item').forEach(x => x.remove()); __ws.closeAll(); });

  // ---- 0. data + art
  const d0 = await p.evaluate(async () => {
    const load = src => new Promise(r => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => r(null); i.src = src; });
    const S = WS_DATA.LEADERS.find(l => l.id === 'skittles');
    const out = { S, C: WS_DATA.COSMETICS['Skittles Hoodie'], top: WS_PLAYER.TOPS.find(x => x.id === 'leader_skittles_hoodie'), ach: WS_DATA.ACHIEVEMENTS.find(a => a.id === 'skittles'),
      others: WS_DATA.LEADERS.filter(l => l.id !== 'skittles').map(l => l.id) };
    out.art = S ? { full: await load(S.full), bust: await load(S.bust), sil: await load(S.silhouette) } : null;
    const files = {};
    for (const d of ['']) for (const g of ['m', 'f']) files[d + g] = await load('img/player/' + d + 'top_' + g + '_leader_skittles_hoodie.webp');
    // front view only (pt743u): the extra angle files are gone, like the other front-only clothing
    const angles = {};
    for (const d of ['front34/', 'side/', 'back34/', 'back/']) for (const g of ['m', 'f']) angles[d + g] = await load('img/player/' + d + 'top_' + g + '_leader_skittles_hoodie.webp');
    out.angleFilesGone = Object.values(angles).every(v => v === null);
    out.frontOnly = !!(out.top && out.top.frontOnly);
    files.icon = await load('img/items/clothing/top_leader_skittles_hoodie.webp');
    out.files = files;
    out.squad = S ? __ws.buildBossSquad(S, { id: 'sk-gym-squad', tier: 2 }).map(e => ({ mon: e.mon, name: e.name, species: e.speciesName, lvl: e.lvl, rarity: e.rarity, evolved: !!e.evolved })) : null;
    out.mist = __ws.buildBossSquad(WS_DATA.LEADERS.find(l => l.id === 'themist'), { id: 'sk-gym-squad', tier: 2 }).map(e => ({ mon: e.mon, lvl: e.lvl }));
    return out;
  });
  const S = d0.S || {};
  check('0a. Skittles is a gym boss: name "Skittles", title, badge, proposed intro line, 2 proposed defeat lines, reward Skittles Hoodie, teamBuff 1.1, not secret / not Christmas-only',
    S.name === 'Skittles' && S.title && S.badge && S.line === "Pilot name's Skittles. Taste the rainbow... then eat my prop wash." && JSON.stringify(S.loserLines) === JSON.stringify(["Sweet crash. Even the candy's gone.", "You win this round — I'm out of Skittles."]) && S.cosmetic === 'Skittles Hoodie' && S.teamBuff === 1.1 && !S.xmasOnly && !S.pendingArt && !S.secret, JSON.stringify(S));
  check('0b. option 2 art loads at the boss sizes (full 300x400, bust 288x288, silhouette 288x288)', d0.art && d0.art.full && d0.art.full[0] === 300 && d0.art.full[1] === 400 && d0.art.bust && d0.art.bust[0] === 288 && d0.art.sil && d0.art.sil[0] === 288 && d0.art.sil[1] === 288, JSON.stringify(d0.art));
  const names = (d0.squad || []).map(e => e.species);
  check('0c. team is 3 existing Dex drones [77 Tooki, 45 Groundstation, 80 Dymera], usual boss setup (rare, epic, evolved epic ace), no numbers in names',
    S.team && S.team.join() === '77,45,80' && d0.squad.map(e => e.mon).join() === '77,45,80' && d0.squad[2].evolved && !d0.squad[0].evolved && names.every(n => !/\d/.test(n)) && d0.squad.every(e => /^Skittles's /.test(e.name)), JSON.stringify(d0.squad));
  check('0d. squad levels match the other big bosses at the same gym (same level formula as The Mist)', d0.squad && d0.squad.map(e => e.lvl).join() === d0.mist.map(e => e.lvl).join(), JSON.stringify({ sk: d0.squad.map(e => e.lvl), mist: d0.mist.map(e => e.lvl) }));
  check('0e. Skittles Hoodie cosmetic (top) + wardrobe entry + front layer files and icon load; front-only: no side/back angle art', d0.C && d0.C.slot === 'top' && d0.C.leaderId === 'skittles' && d0.top && d0.top.cosmetic === 'Skittles Hoodie' && d0.frontOnly && Object.values(d0.files).every(Boolean) && d0.angleFilesGone, JSON.stringify({ files: d0.files, frontOnly: d0.frontOnly, angleFilesGone: d0.angleFilesGone }));
  check('0f. achievement "Taste the Rainbow" exists (beat Skittles)', d0.ach && d0.ach.name === 'Taste the Rainbow' && d0.ach.stat === 'skittles' && d0.ach.goal === 1, JSON.stringify(d0.ach));
  check('0g. the other bosses are all still there', ['heads', 'og', 'themist', 'multiprops', 'santa', 'botgrinder'].every(id => d0.others.includes(id)), d0.others.join(','));

  // ---- 1. rotation / map
  const rot = await p.evaluate(() => {
    const now = Date.now(); let hit = null, seen = {};
    for (let i = 0; i < 900; i++) { const id = 'gen-sk-rot-' + i; const l = __ws.gymLeaderFor({ id }, new Date(now)); seen[l.id] = (seen[l.id] || 0) + 1; if (!hit && l.id === 'skittles') hit = id; }
    // a gym on the map whose current leader is Skittles
    const spots = (__ws.spots || []).filter(s => s.kind === 'gym').map(s => ({ id: s.id, leader: __ws.gymLeaderFor(s).id, lat: s.lat, lon: s.lon }));
    return { seen, hit, spots };
  });
  check('1. Skittles appears in the gym rotation (the Community Gyms on the map) next to the other bosses', rot.hit && rot.seen.skittles > 10 && Object.keys(rot.seen).length >= 13, JSON.stringify(rot.seen));

  // ---- 2. Gym Bosses list: silhouette until faced
  await p.evaluate(() => { __ws.closeAll(); __ws.openLeaders(); }); await w(900); await clean(p);
  const l1 = await p.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll('.leader-sil-img')).map(i => i.getAttribute('src'));
    const img = Array.from(document.querySelectorAll('.leader-sil-img')).find(i => /skittles-sil/.test(i.getAttribute('src')));
    const card = img && img.closest('.card');
    return { imgs, loaded: !!img && img.complete && img.naturalWidth === 288, q: card ? !!card.querySelector('.leader-sil-q') : null, txt: card ? card.innerText.replace(/\s+/g, ' ') : '', canvas: !!document.querySelector('canvas[data-id="skittles"]'), mp: imgs.some(s => /multiprops-sil/.test(s)) };
  });
  const silStats = await p.evaluate(async () => {
    const i = Array.from(document.querySelectorAll('.leader-sil-img')).find(i => /skittles-sil/.test(i.getAttribute('src'))); if (!i) return null;
    const c = document.createElement('canvas'); c.width = c.height = 288; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 288, 288);
    const d = x.getImageData(0, 0, 288, 288).data; let op = 0, bright = 0, maxL = 0; for (let k = 0; k < d.length; k += 4) if (d[k + 3] > 128) { op++; const l = (d[k] + d[k + 1] + d[k + 2]) / 3; maxL = Math.max(maxL, l); if (l > 60) bright++; }
    return { op, bright, maxL };
  });
  await p.evaluate(() => { const i = Array.from(document.querySelectorAll('.leader-sil-img')).find(i => /skittles-sil/.test(i.getAttribute('src'))); if (i) i.scrollIntoView({ block: 'center' }); }); await w(400);
  await shot(p, '1-gym-bosses-locked-silhouette');
  check('2a. before facing him the Gym Bosses list shows his dark silhouette (not his portrait), Multiprops silhouette unchanged',
    l1.loaded && !l1.canvas && l1.q === false && l1.mp && silStats && silStats.op > 8000 && silStats.bright === 0 && silStats.maxL < 40, JSON.stringify({ l1, silStats }));

  // gym screen (just looking) does not reveal him
  await p.evaluate(id => { __ws.closeAll(); const c = __ws.map.getCenter(); __ws.openGym({ id, kind: 'gym', lat: c.lat, lon: c.lng, label: 'Skyline Gym', tier: 2 }, { leaderId: 'skittles' }); }, 'sk-gym-1');
  await w(1400); await clean(p);
  const g = await p.evaluate(() => { const t = document.body.innerText; return { name: /Skittles/.test(t), badge: /Rainbow Rip Badge/.test(t), cos: /Skittles Hoodie/.test(t), sceneLeader: (document.getElementById('gym-scene-cvs') || {}).dataset && document.getElementById('gym-scene-cvs').dataset.leader, squad: /3-Drone Squad/.test(t), team: /Tooki/.test(t) && /Groundstation/.test(t) && /Dymerax/.test(t), stillLocked: !(__ws.save.leadersMet && __ws.save.leadersMet.skittles) && !__ws.save.badges.skittles }; });
  await shot(p, '2-boss-intro-gym-screen');
  check('2b. the gym screen shows Skittles, 3-drone squad (Tooki, Groundstation, Dymerax), badge and the Skittles Hoodie reward', g.name && g.badge && g.cos && g.squad && g.team && g.sceneLeader === 'skittles', JSON.stringify(g));
  check('2c. just looking at his gym does not reveal him on the Gym Bosses list', g.stillLocked);

  // ---- 3. fight + win
  const fight = async () => {
    await p.evaluate(() => { __ws.save.items.props = Math.max(3, __ws.save.items.props || 0); });
    await p.click('#bg-boss'); await w(2600);
    return p.evaluate(() => ({ f: !!__ws.fight, type: __ws.fight && __ws.fight.type, leader: __ws.fight && __ws.fight.leaderId, quote: (document.querySelector('.f2-quote') || {}).innerText || '', team: (__ws.fight && __ws.fight.enemyTeam || []).map(e => e.mon) }));
  };
  const f1 = await fight();
  await clean(p); await shot(p, '3-boss-fight');
  check('3a. Challenge opens a boss fight vs Skittles with his intro line and his 3-drone team', f1.f && f1.type === 'boss' && f1.leader === 'skittles' && /Taste the rainbow/.test(f1.quote) && f1.team.join() === '77,45,80', JSON.stringify(f1));
  const metNow = await p.evaluate(() => !!(__ws.save.leadersMet && __ws.save.leadersMet.skittles));
  check('3b. starting the fight counts as facing him (revealed from now on)', metNow);
  const winOnce = () => p.evaluate(async () => {
    // beat every drone in his squad
    for (let k = 0; k < 6 && __ws.fight && !__ws.fight.over; k++) { __ws.fight.enemy.hp = 0; __ws.winFight(); await new Promise(r => setTimeout(r, 1500)); if (__ws.fight && __ws.fight.enemy && __ws.fight.enemy.hp > 0 && k > 0) break; }
    await new Promise(r => setTimeout(r, 900));
    const t = document.body.innerText, S = WS_DATA.LEADERS.find(l => l.id === 'skittles');
    return { badge: !!__ws.save.badges.skittles, count: __ws.save.cosmetics.filter(c => c === 'Skittles Hoodie').length, banner: (document.querySelector('.boss-cosmetic-banner') || {}).innerText || '', line: S.loserLines.some(x => t.includes(x)), fightOver: !__ws.fight || !!__ws.fight.over };
  });
  const win1 = await winOnce();
  await w(5200); await p.evaluate(() => document.querySelectorAll('#ach-banners .ach-banner').forEach(x => x.remove())); await clean(p); await shot(p, '4-victory-reward-skittles-hoodie');
  check('4a. first win: badge + Skittles Hoodie granted, banner shows Skittles Hoodie, one of his defeat lines', win1.badge && win1.count === 1 && /Skittles Hoodie/.test(win1.banner) && win1.line, JSON.stringify(win1));
  await p.evaluate(() => { __ws.closeAll(); }); await w(1200);
  const ach = await p.evaluate(() => ({ got: !!(__ws.save.achievements && __ws.save.achievements.unlocked.skittles) }));
  check('4b. the first win unlocks "Taste the Rainbow"', ach.got, JSON.stringify(ach));

  // ---- 5. revealed on the list
  await w(4500); await p.evaluate(() => { __ws.closeAll(); document.querySelectorAll('#ach-banners .ach-banner').forEach(x => x.remove()); __ws.openLeaders(); }); await w(900); await clean(p);
  const rev = await p.evaluate(() => { const c = document.querySelector('canvas[data-id="skittles"]'); const card = c && c.closest('.card'); const sil = Array.from(document.querySelectorAll('.leader-sil-img')).some(i => /skittles/.test(i.getAttribute('src'))); return { canvas: !!c, silStill: sil, txt: card ? card.innerText.replace(/\s+/g, ' ') : '' }; });
  await p.evaluate(() => { const c = document.querySelector('canvas[data-id="skittles"]'); if (c) c.scrollIntoView({ block: 'center' }); }); await w(400);
  await shot(p, '5-gym-bosses-revealed');
  check('5. after the fight the list shows his real portrait + name (silhouette gone)', rev.canvas && !rev.silStill && /Skittles/.test(rev.txt), JSON.stringify(rev));

  // ---- 6. second win: reward not duplicated
  await p.evaluate(() => { __ws.closeAll(); __ws.save.gymCooldowns = {}; const c = __ws.map.getCenter(); __ws.openGym({ id: 'sk-gym-2', kind: 'gym', lat: c.lat, lon: c.lng, label: 'Skyline Gym', tier: 2 }, { leaderId: 'skittles' }); });
  await w(1400);
  const f2 = await fight();
  const win2 = await winOnce();
  check('6. a later win does not grant the Skittles Hoodie twice (owned exactly once)', f2.leader === 'skittles' && win2.count === 1, JSON.stringify({ f2, win2 }));
  await p.evaluate(() => { __ws.closeAll(); }); await w(900);

  // ---- 7. wardrobe + pilot wears the hoodie (front)
  await p.evaluate(() => { __ws.closeAll(); __ws.openWardrobe({ clothCat: 'top' }); }); await w(1200);
  const wt = await p.evaluate(() => { const b = document.querySelector('[data-set="top"][data-v="leader_skittles_hoodie"]'); return { has: !!b, unlocked: !!b && b.classList.contains('unlocked') && !b.disabled, img: !!b && b.querySelector('img') && b.querySelector('img').naturalWidth > 0 }; });
  if (wt.has) await p.evaluate(() => document.querySelector('[data-set="top"][data-v="leader_skittles_hoodie"]').click()); await w(1500); await clean(p);
  const worn = await p.evaluate(() => ({ top: __ws.save.avatar.top, layers: WS_PLAYER.listLayers(__ws.save.avatar, __ws.save.gear, 'front').map(l => l.key) }));
  await shot(p, '6-wardrobe-wearing-skittles-hoodie');
  check('7a. Wardrobe lists the Skittles Hoodie unlocked (with icon)', wt.has && wt.unlocked && wt.img, JSON.stringify(wt));
  check('7b. equipping it puts it on the pilot (front layer top_*_leader_skittles_hoodie)', worn.top === 'leader_skittles_hoodie' && worn.layers.some(k => /top_.*_leader_skittles_hoodie/.test(k)), JSON.stringify(worn));
  const big = await p.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 900; c.height = 1200;
    const draw = () => { const x = c.getContext('2d'); x.fillStyle = '#BFE3F7'; x.fillRect(0, 0, 900, 1200); WS_PLAYER.composeFull(x, 0, 0, 900, 1200, __ws.save.avatar, __ws.save.gear, draw, { shadow: true, angle: 'front', flip: false }); };
    draw(); await new Promise(r => setTimeout(r, 1500)); draw(); await new Promise(r => setTimeout(r, 500));
    // count grey-hoodie + rainbow pixels in the torso area to prove the art drew
    const d = c.getContext('2d').getImageData(0, 0, 900, 1200).data; let rainbow = 0, grey = 0;
    for (let k = 0; k < d.length; k += 4) { const r = d[k], g = d[k + 1], b = d[k + 2]; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx - mn > 110 && mx > 150) rainbow++; if (Math.abs(r - g) < 14 && Math.abs(g - b) < 22 && r > 70 && r < 150) grey++; }
    return { full: c.toDataURL('image/png'), rainbow, grey };
  });
  fs.writeFileSync(path.join(OUT, '7-pilot-front-skittles-hoodie.png'), Buffer.from(big.full.split(',')[1], 'base64'));
  check('7c. the hoodie renders on the pilot: grey fabric and rainbow accents visible in the front render', big.grey > 3000 && big.rainbow > 300, JSON.stringify({ grey: big.grey, rainbow: big.rainbow }));

  // ---- 8. achievement screen
  await p.evaluate(() => { __ws.closeAll(); __ws.openAchievements(); }); await w(1000);
  await p.evaluate(() => { const r = document.querySelector('.ach-row[data-ach="skittles"]'); if (r) r.scrollIntoView({ block: 'center' }); }); await w(500); await clean(p);
  const ar = await p.evaluate(() => { const r = document.querySelector('.ach-row[data-ach="skittles"]'); return r ? { on: r.classList.contains('on'), name: r.querySelector('.ach-name').innerText, done: !!r.querySelector('.ach-done') } : null; });
  await shot(p, '8-achievement-taste-the-rainbow');
  check('8. Achievements screen shows "Taste the Rainbow" unlocked', ar && ar.on && ar.name === 'Taste the Rainbow' && ar.done, JSON.stringify(ar));

  check('no page errors', L.errs.length === 0, L.errs.join(' | ').slice(0, 400));
  await L.close();
})();
