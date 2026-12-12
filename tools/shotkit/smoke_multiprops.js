// Multiprops gym boss smoke (pt708u / pt709u): boss in the rotation + art, silhouette until faced, first win = Camo Backpack + the
// "Who the hell was that?" achievement, a later win (badge already owned) = Mopar Hoodie, wardrobe shows both, pilot wears both.
// Run: NODE_PATH=/workspace/bag50/node_modules node tools/shotkit/smoke_multiprops.js
const path = require('path'), fs = require('fs');
const { launch, w, check } = require('./xmas_smoke_lib');
const OUT = path.resolve(__dirname, '../../notes/multiprops');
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
    const M = WS_DATA.LEADERS.find(l => l.id === 'multiprops');
    const P = WS_PLAYER;
    const out = { M, n: WS_DATA.LEADERS.filter(l => !l.pendingArt).length, C1: WS_DATA.COSMETICS['Camo Backpack'], C2: WS_DATA.COSMETICS['Mopar Hoodie'],
      pack: P.PACKS.find(x => x.id === 'camo'), top: P.TOPS.find(x => x.id === 'leader_mopar_hoodie'), ach: WS_DATA.ACHIEVEMENTS.find(a => a.id === 'multiprops') };
    out.art = { full: await load(M.full), bust: await load(M.bust), sil: await load(M.silhouette) };
    out.files = { pack: await load('img/player/pack_camo.webp'), straps: await load('img/player/pack_camo_straps.webp'), hoodM: await load('img/player/top_m_leader_mopar_hoodie.webp'), hoodF: await load('img/player/top_f_leader_mopar_hoodie.webp'),
      iconPack: await load('img/items/clothing/pack_camo.webp'), iconHood: await load('img/items/clothing/top_leader_mopar_hoodie.webp') };
    return out;
  });
  check('0a. Multiprops is a gym boss with title, badge, intro line, 3 loser lines, first reward Camo Backpack and second reward Mopar Hoodie',
    d0.M && d0.M.name === 'Multiprops' && d0.M.title && d0.M.badge && d0.M.line && d0.M.loserLines.length === 3 && d0.M.cosmetic === 'Camo Backpack' && d0.M.cosmetic2 === 'Mopar Hoodie', JSON.stringify(d0.M));
  check('0b. his art loads at the boss sizes (bust 288x288, full 300x400, silhouette 288x288)', d0.art.full && d0.art.full[0] === 300 && d0.art.full[1] === 400 && d0.art.bust && d0.art.bust[0] === 288 && d0.art.sil && d0.art.sil[0] === 288, JSON.stringify(d0.art));
  check('0c. cosmetics + wardrobe layers exist: Camo Backpack (pack) and Mopar Hoodie (top), outfit art + icons load',
    d0.C1 && d0.C1.slot === 'pack' && d0.C1.leaderId === 'multiprops' && d0.C2 && d0.C2.slot === 'top' && d0.pack && d0.pack.cosmetic === 'Camo Backpack' && d0.top && d0.top.cosmetic === 'Mopar Hoodie' && Object.values(d0.files).every(Boolean), JSON.stringify({ files: d0.files }));
  check('0d. achievement "Who the hell was that?" exists with the exact text and a normal XP + items reward', d0.ach && d0.ach.name === 'Who the hell was that?' && d0.ach.text === 'Finding the long lost Infinity Loops member' && d0.ach.reward.xp > 0 && Object.keys(d0.ach.reward.items).length > 0, JSON.stringify(d0.ach));

  // ---- 1. rotation
  const rot = await p.evaluate(() => {
    const now = Date.now(), seen = {}; let hit = null;
    for (let i = 0; i < 800; i++) { const id = 'gen-mp-rot-' + i, l = __ws.gymLeaderFor({ id }, new Date(now)); seen[l.id] = (seen[l.id] || 0) + 1; if (!hit && l.id === 'multiprops') hit = id; }
    return { seen, hit };
  });
  check('1. Multiprops appears in the gym rotation next to the other bosses', rot.hit && rot.seen.multiprops > 15 && Object.keys(rot.seen).length >= 12, JSON.stringify(rot.seen));

  // ---- 2. Gym Bosses list: silhouette until faced
  const lockedCard = () => p.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('.badge-grid .card'));
    const img = document.querySelector('.leader-sil-img');
    const mine = cards.find(c => c.querySelector('.leader-sil-img'));
    return { n: cards.length, silImg: !!img, src: img && img.getAttribute('src'), loaded: !!img && img.complete && img.naturalWidth === 288, sameCanvas: !!document.querySelector('canvas[data-id="multiprops"]'),
      q: mine ? !!mine.querySelector('.leader-sil-q') : null, txt: mine ? mine.innerText.replace(/\s+/g, ' ') : '' };
  });
  await p.evaluate(() => { __ws.closeAll(); __ws.openLeaders(); }); await w(900); await clean(p);
  const l1 = await lockedCard();
  // silhouette pixels: only dark, no face detail
  const silStats = await p.evaluate(async () => {
    const i = document.querySelector('.leader-sil-img'); const c = document.createElement('canvas'); c.width = c.height = 288; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 288, 288);
    const d = x.getImageData(0, 0, 288, 288).data; let op = 0, bright = 0, maxL = 0; for (let k = 0; k < d.length; k += 4) if (d[k + 3] > 128) { op++; const l = (d[k] + d[k + 1] + d[k + 2]) / 3; maxL = Math.max(maxL, l); if (l > 60) bright++; }
    return { op, bright, maxL };
  });
  await shot(p, '1-gym-bosses-locked-silhouette');
  check('2a. before facing him the Gym Bosses list shows a true dark silhouette (not his portrait, no ? over a picture)',
    l1.silImg && l1.loaded && /multiprops-sil/.test(l1.src) && !l1.sameCanvas && l1.q === false && silStats.op > 8000 && silStats.bright === 0 && silStats.maxL < 40, JSON.stringify({ l1, silStats }));
  // opening his gym (just looking) must not reveal him
  await p.evaluate(id => { __ws.closeAll(); const c = __ws.map.getCenter(); __ws.openGym({ id, kind: 'gym', lat: c.lat, lon: c.lng, label: 'Skyline Gym', tier: 2 }, { leaderId: 'multiprops' }); }, 'mp-gym-1');
  await w(1400); await clean(p);
  const g = await p.evaluate(() => { const t = document.body.innerText; return { name: /Multiprops/.test(t), title: /Juicy Flick Powerhouse/.test(t), badge: /Mega Props Badge/.test(t), cos: /Camo Backpack/.test(t), sceneLeader: (document.getElementById('gym-scene-cvs') || {}).dataset && document.getElementById('gym-scene-cvs').dataset.leader, squad: /3-Drone Squad/.test(t) }; });
  await shot(p, '2-boss-intro-gym-screen');
  check('2b. the gym screen shows Multiprops, his title, 3-drone squad, badge and the Camo Backpack reward', g.name && g.title && g.badge && g.cos && g.squad && g.sceneLeader === 'multiprops', JSON.stringify(g));
  const stillLocked = await p.evaluate(() => !(__ws.save.leadersMet && __ws.save.leadersMet.multiprops) && !__ws.save.badges.multiprops);
  check('2c. just looking at his gym does not reveal him on the Gym Bosses list', stillLocked);

  // ---- 3. FIRST fight + win
  const fight = async () => {
    await p.evaluate(() => { __ws.save.items.props = Math.max(3, __ws.save.items.props || 0); });
    await p.click('#bg-boss'); await w(2600);
    return p.evaluate(() => ({ f: !!__ws.fight, type: __ws.fight && __ws.fight.type, leader: __ws.fight && __ws.fight.leaderId, quote: (document.querySelector('.f2-quote') || {}).innerText || '' }));
  };
  const f1 = await fight();
  await clean(p); await shot(p, '3-boss-fight');
  check('3a. Challenge opens a boss fight vs Multiprops with his intro line', f1.f && f1.type === 'boss' && f1.leader === 'multiprops' && /juicy flick/i.test(f1.quote), JSON.stringify(f1));
  const metNow = await p.evaluate(() => !!(__ws.save.leadersMet && __ws.save.leadersMet.multiprops));
  check('3b. starting the fight counts as facing him (revealed from now on)', metNow);
  const win1 = await p.evaluate(async () => {
    const before = { cos: __ws.save.cosmetics.slice() };
    __ws.fight.enemy.hp = 0; __ws.winFight(); await new Promise(r => setTimeout(r, 900));
    const t = document.body.innerText, M = WS_DATA.LEADERS.find(l => l.id === 'multiprops');
    return { before, badge: !!__ws.save.badges.multiprops, camo: __ws.save.cosmetics.includes('Camo Backpack'), hood: __ws.save.cosmetics.includes('Mopar Hoodie'),
      banner: (document.querySelector('.boss-cosmetic-banner') || {}).innerText || '', line: M.loserLines.some(x => t.includes(x)) };
  });
  await w(5200); await p.evaluate(() => document.querySelectorAll('#ach-banners .ach-banner').forEach(x => x.remove())); await clean(p); await shot(p, '4-first-win-camo-backpack');
  check('4a. first win: Mega Props Badge + Camo Backpack granted (no hoodie yet), banner shows Camo Backpack, one of his loser lines',
    win1.badge && win1.camo && !win1.hood && /Camo Backpack/.test(win1.banner) && !/Mopar/.test(win1.banner) && win1.line, JSON.stringify(win1));
  await p.evaluate(() => { __ws.closeAll(); }); await w(1200);
  const ach = await p.evaluate(() => ({ got: !!(__ws.save.achievements && __ws.save.achievements.unlocked.multiprops), banners: JSON.stringify(__ws.achBanners) }));
  check('4b. the first win unlocks "Who the hell was that?"', ach.got, JSON.stringify(ach));

  // ---- 5. Gym Bosses list now shows him revealed
  await w(4500); await p.evaluate(() => { __ws.closeAll(); document.querySelectorAll('#ach-banners .ach-banner').forEach(x => x.remove()); __ws.openLeaders(); }); await w(900); await clean(p);
  const rev = await p.evaluate(() => { const c = document.querySelector('canvas[data-id="multiprops"]'); const card = c && c.closest('.card'); return { canvas: !!c, silStill: Array.from(document.querySelectorAll('.leader-sil-img')).some(i => /multiprops-sil/.test(i.getAttribute('src'))), txt: card ? card.innerText.replace(/\s+/g, ' ') : '' }; });
  await shot(p, '5-gym-bosses-revealed');
  check('5. after the first fight the list shows his real portrait + name (silhouette gone)', rev.canvas && !rev.silStill && /Multiprops/.test(rev.txt) && /Juicy Flick Powerhouse/.test(rev.txt), JSON.stringify(rev));

  // ---- 6. SECOND win = Mopar Hoodie
  await p.evaluate(id => { __ws.closeAll(); __ws.save.gymCooldowns = {}; const c = __ws.map.getCenter(); __ws.openGym({ id, kind: 'gym', lat: c.lat, lon: c.lng, label: 'Skyline Gym', tier: 2 }, { leaderId: 'multiprops' }); }, 'mp-gym-2');
  await w(1400); await clean(p);
  const prev = await p.evaluate(() => ({ hood: /Mopar Hoodie/.test(document.body.innerText) && !/Camo Backpack/.test(document.body.innerText), btn: !!document.getElementById('bg-boss') }));
  check('6a. on the rematch the gym screen previews the Mopar Hoodie', prev.hood && prev.btn, JSON.stringify(prev));
  const f2 = await fight();
  const win2 = await p.evaluate(async () => {
    __ws.fight.enemy.hp = 0; __ws.winFight(); await new Promise(r => setTimeout(r, 900));
    return { camo: __ws.save.cosmetics.includes('Camo Backpack'), hood: __ws.save.cosmetics.includes('Mopar Hoodie'), banner: (document.querySelector('.boss-cosmetic-banner') || {}).innerText || '', camoCount: __ws.save.cosmetics.filter(c => c === 'Camo Backpack').length };
  });
  await w(5200); await p.evaluate(() => document.querySelectorAll('#ach-banners .ach-banner').forEach(x => x.remove())); await clean(p); await shot(p, '6-second-win-mopar-hoodie');
  check('6b. second win (badge already owned): Mopar Hoodie granted, banner shows Mopar Hoodie, backpack not duplicated', f2.leader === 'multiprops' && win2.hood && win2.camo && win2.camoCount === 1 && /Mopar Hoodie/.test(win2.banner), JSON.stringify({ f2, win2 }));
  const win3 = await p.evaluate(async () => { const n = __ws.save.cosmetics.length; const a = Object.assign({}, __ws.save.achievements.unlocked); return { n, camo: __ws.save.cosmetics.filter(c => c === 'Camo Backpack').length, hood: __ws.save.cosmetics.filter(c => c === 'Mopar Hoodie').length }; });
  check('6c. both items owned exactly once', win3.camo === 1 && win3.hood === 1, JSON.stringify(win3));
  await p.evaluate(() => { __ws.closeAll(); }); await w(900);

  // ---- 7. wardrobe shows both + pilot wears them (front view)
  await p.evaluate(() => { __ws.closeAll(); __ws.openWardrobe({ clothCat: 'pack' }); }); await w(1200);
  const wp = await p.evaluate(() => { const b = document.querySelector('[data-set="pack"][data-v="camo"]'); return { has: !!b, unlocked: !!b && b.classList.contains('unlocked') && !b.disabled, img: !!b && b.querySelector('img') && b.querySelector('img').naturalWidth > 0 }; });
  await p.evaluate(() => document.querySelector('[data-set="pack"][data-v="camo"]').click()); await w(700);
  await p.evaluate(() => { __ws.closeAll(); __ws.openWardrobe({ clothCat: 'top' }); }); await w(1200);
  const wt = await p.evaluate(() => { const b = document.querySelector('[data-set="top"][data-v="leader_mopar_hoodie"]'); return { has: !!b, unlocked: !!b && b.classList.contains('unlocked') && !b.disabled, img: !!b && b.querySelector('img') && b.querySelector('img').naturalWidth > 0 }; });
  await p.evaluate(() => document.querySelector('[data-set="top"][data-v="leader_mopar_hoodie"]').click()); await w(1500); await clean(p);
  const worn = await p.evaluate(() => ({ pack: __ws.save.avatar.pack, top: __ws.save.avatar.top, wornPack: __ws.save.gear.worn.pack, wornTop: __ws.save.gear.worn.top, layers: WS_PLAYER.listLayers(__ws.save.avatar, __ws.save.gear, 'front').map(l => l.key) }));
  await shot(p, '7-wardrobe-wearing-both');
  check('7a. Wardrobe lists Camo Backpack and Mopar Hoodie unlocked (with icons)', wp.has && wp.unlocked && wp.img && wt.has && wt.unlocked && wt.img, JSON.stringify({ wp, wt }));
  check('7b. equipping both puts them on the pilot (front layers: pack_camo, pack_camo_straps, top_*_leader_mopar_hoodie)', worn.pack === 'camo' && worn.top === 'leader_mopar_hoodie' && worn.layers.includes('pack_camo') && worn.layers.includes('pack_camo_straps') && worn.layers.some(k => /top_.*_leader_mopar_hoodie/.test(k)), JSON.stringify(worn));
  // big front-view render of the pilot (and a close-up on the straps), drawn with the game's own composer
  const big = await p.evaluate(async () => {
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const c = mk(900, 1200);
    const draw = () => { const x = c.getContext('2d'); x.clearRect(0, 0, 900, 1200); x.fillStyle = '#BFE3F7'; x.fillRect(0, 0, 900, 1200); WS_PLAYER.composeFull(x, 0, 0, 900, 1200, __ws.save.avatar, __ws.save.gear, draw, { shadow: true, angle: 'front', flip: false }); };
    draw(); await new Promise(r => setTimeout(r, 1500)); draw(); await new Promise(r => setTimeout(r, 500));
    const cc = mk(720, 640); cc.getContext('2d').drawImage(c, 90, 180, 720, 640, 0, 0, 720, 640);
    return { full: c.toDataURL('image/png'), close: cc.toDataURL('image/png') };
  });
  fs.writeFileSync(path.join(OUT, '8-pilot-front-both.png'), Buffer.from(big.full.split(',')[1], 'base64'));
  fs.writeFileSync(path.join(OUT, '8b-pilot-front-straps-closeup.png'), Buffer.from(big.close.split(',')[1], 'base64'));
  const strapPx = await p.evaluate(async () => {   // the strap layer must be a solid fill: count opaque pixels (old outline-only art had ~1.8k, filled has far more)
    const i = await new Promise(r => { const m = new Image(); m.onload = () => r(m); m.src = 'img/player/pack_camo_straps.webp'; });
    const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; let o = 0; for (let k = 3; k < d.length; k += 4) if (d[k] > 200) o++; return o;
  });
  check('7c. front straps are solid filled camo (not thin outlines)', strapPx > 5000, 'opaque px ' + strapPx);

  // ---- 9. achievement screen
  await p.evaluate(() => { __ws.closeAll(); __ws.openAchievements(); }); await w(1000);
  await p.evaluate(() => { const r = document.querySelector('.ach-row[data-ach="multiprops"]'); if (r) r.scrollIntoView({ block: 'center' }); }); await w(500); await clean(p);
  const ar = await p.evaluate(() => { const r = document.querySelector('.ach-row[data-ach="multiprops"]'); return r ? { on: r.classList.contains('on'), name: r.querySelector('.ach-name').innerText, text: r.querySelector('.ach-text').innerText, done: !!r.querySelector('.ach-done'), reward: r.querySelector('.ach-reward').innerText.replace(/\s+/g, ' ') } : null; });
  await shot(p, '9-achievement-unlocked');
  check('9. Achievements screen shows "Who the hell was that?" unlocked with its text and reward', ar && ar.on && ar.name === 'Who the hell was that?' && ar.text === 'Finding the long lost Infinity Loops member' && ar.done, JSON.stringify(ar));

  check('no page errors', L.errs.length === 0, L.errs.join(' | ').slice(0, 400));
  await L.close();
})();
