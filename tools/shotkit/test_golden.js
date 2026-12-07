// Golden drones (hidden New Year's Day surprise): date gate (server-time strict), 1/200 deterministic roll independent of shiny,
// flag survives save / normalize / trade / evolve / gift-card / catch, no stat change, NO Whoopdex entry, and NO golden on map markers.
const { launch, check, w, at } = require('./xmas_smoke_lib');
const J1 = (h = 12, m = 0, s = 0, ms = 0) => new Date(2027, 0, 1, h, m, s, ms).getTime();
(async () => {
  const L = await launch();
  try {
    // ---- 1. unknown server offset (clock guard on, no server time) => hard off, even on Jan 1
    let p = await L.open('&clockguard=1');
    const unk = await p.evaluate(t => { const keys = []; for (let i = 0; i < 6000; i++) keys.push('k' + i); return { ctx: __ws.goldenDayCtx(t), any: keys.some(k => __ws.goldenRoll({ key: k }, t)) }; }, J1());
    check('unknown server offset: Jan 1 is OFF (no ctx, never golden over 6000 encounters)', unk.ctx === null && unk.any === false);
    await p.close();

    // ---- 2. known offset: date gate on/off at the edges
    p = await L.open(at(J1()));
    const g = await p.evaluate(ts => ts.map(t => !!__ws.goldenDayCtx(t)), [
      J1(12), J1(0, 0, 0, 0), J1(23, 59, 59, 999),
      new Date(2026, 11, 31, 23, 59, 59, 999).getTime(), new Date(2027, 0, 2, 0, 0, 0, 0).getTime(),
      new Date(2027, 5, 15, 12).getTime(), new Date(2026, 11, 25, 12).getTime(), new Date(2027, 0, 31, 12).getTime(), new Date(2027, 11, 1, 12).getTime()]);
    check('known offset: ON all day Jan 1 (00:00:00 .. 23:59:59.999)', g[0] && g[1] && g[2], JSON.stringify(g.slice(0, 3)));
    check('OFF on Dec 31 23:59:59.999 and Jan 2 00:00:00 (ends at local midnight)', !g[3] && !g[4], JSON.stringify(g.slice(3, 5)));
    check('OFF on other dates (Jun 15, Dec 25, Jan 31, Dec 1)', !g[5] && !g[6] && !g[7] && !g[8]);
    const ctx = await p.evaluate(t => __ws.goldenDayCtx(t), J1());
    check('ctx year key is "2027" and the day ends at the next local midnight', ctx.year === '2027' && ctx.dayEnd === new Date(2027, 0, 2).getTime(), JSON.stringify(ctx));
    const cfg = await p.evaluate(() => ({ odds: __ws.goldenOdds(), shinyOdds: __ws.shinyOdds() }));
    check('config: odds 1 in 200', cfg.odds === 200, JSON.stringify(cfg));

    // ---- 3. rate over many seeds + determinism + independent of shiny + gate off other days
    const rate = await p.evaluate(() => {
      const N = 60000; let n = 0; const hits = [], hitsOn = [], uid = __ws.save.playerId ? 'anon' : 'anon';
      for (let i = 0; i < N; i++) { if (__ws.goldenRollKey('-1:2:3:day:' + i, uid, '2027')) { n++; if (hits.length < 40) hits.push('-1:2:3:day:' + i); } }
      return { N, n, hits };
    });
    check('rate is about 1 in 200 over 60000 seeds', rate.n > 230 && rate.n < 375, `${rate.n} of ${rate.N} (expect ~${rate.N / 200})`);
    const det = await p.evaluate((t) => {
      const hits = []; for (let i = 0; i < 20000 && hits.length < 40; i++) if (__ws.goldenRoll({ key: 'det' + i }, t)) hits.push('det' + i);
      const one = hits.map(k => [0, 1, 2].map(() => __ws.goldenRoll({ key: k }, t)));
      const sh = hits.map(k => __ws.goldenRoll({ key: k, shiny: true }, t)), nosh = hits.map(k => __ws.goldenRoll({ key: k, shiny: false }, t));
      const off = hits.map(k => __ws.goldenRoll({ key: k }, new Date(2027, 5, 15, 12).getTime()));
      return { stable: one.every(a => a[0] === a[1] && a[1] === a[2]), sh: sh.every(Boolean) && nosh.every(Boolean), offAny: off.some(Boolean), onEvery: hits.length };
    }, J1());
    check('found golden encounters to test determinism on (~1/200 of 20000)', det.onEvery >= 40, String(det.onEvery));
    check('same encounter always gives the same answer (re-opening does not reroll)', det.stable);
    check('the roll is independent of shiny (shiny / non-shiny spawn roll the same)', det.sh);
    check('keys that are golden on Jan 1 are NOT golden on any other day (June 15)', !det.offAny);
    const uids = await p.evaluate(() => { let diff = 0; for (let i = 0; i < 3000; i++) if (__ws.goldenRollKey('s' + i, 'a', '2027') !== __ws.goldenRollKey('s' + i, 'b', '2027')) diff++; return diff; });
    check('rolls are per pilot (different uid => different set)', uids > 0, 'differences: ' + uids);
    await p.close();
    // restart => same hits (hash only, no storage)
    const q = await L.open(at(J1()));
    const again = await q.evaluate(hits => hits.every(k => __ws.goldenRollKey(k, 'anon', '2027')), rate.hits);
    check('app restart keeps the same golden encounters', again);
    await q.close();

    // ---- 4. flag survives save / normalize / trade sanitize / gift card / evolve; no stat change; no Dex entry
    p = await L.open(at(J1()) + '&forcegolden=1');
    const fl = await p.evaluate(() => {
      const S = __ws.save;
      const gd = __ws.makeMonDrone(9, { id: 'g1', rarity: 'rare', sex: 'f', ivs: [10, 11, 12], golden: true });
      const nd = __ws.makeMonDrone(9, { id: 'g2', rarity: 'rare', sex: 'f', ivs: [10, 11, 12] });
      const sd = __ws.makeMonDrone(9, { id: 'g3', rarity: 'rare', sex: 'f', ivs: [10, 11, 12], golden: true, shiny: true });
      const dexBefore = JSON.stringify([S.dex, S.dexShiny, S.dexEvo, S.dexEvoShiny, S.dexXmas]);
      S.drones.push(gd, nd, sd);
      const norm = __ws.normalizeSave(JSON.parse(JSON.stringify(S)));
      const ng = norm.drones.find(d => d.id === 'g1'), nn = norm.drones.find(d => d.id === 'g2'), ns = norm.drones.find(d => d.id === 'g3');
      const junk = __ws.normalizeSave({ drones: [{ id: 'j', mon: 9, golden: 'yes' }, { id: 'k', mon: 5, golden: 0 }] }).drones;
      const trade = __ws.sanitizeIncomingDrone(JSON.parse(JSON.stringify(gd))), tradeN = __ws.sanitizeIncomingDrone(JSON.parse(JSON.stringify(nd)));
      const stG = __ws.droneStats(gd), stN = __ws.droneStats(nd);
      const flagKeys = Object.keys(S).concat(Object.keys(norm)).filter(k => /golden/i.test(k));
      const dexAfter = JSON.stringify([S.dex, S.dexShiny, S.dexEvo, S.dexEvoShiny, S.dexXmas]);
      return { ng: ng.golden, nn: 'golden' in nn, ns: [ns.golden, ns.shiny], junk: junk.map(d => d.golden === undefined ? 'u' : d.golden), trade: trade && trade.golden, tradeN: tradeN && 'golden' in tradeN,
        stSame: JSON.stringify(stG) === JSON.stringify(stN), hpSame: gd.base.hp === nd.base.hp && gd.base.dmg === nd.base.dmg && gd.base.def === nd.base.def, stG,
        noDexKey: flagKeys.length === 0, flagKeys, dexSame: dexBefore === dexAfter, gdKeys: Object.keys(gd).join(), lbl: typeof __ws.speciesLabel };
    });
    check('golden flag survives normalizeSave (and a non-golden drone gets no flag)', fl.ng === true && fl.nn === false, JSON.stringify([fl.ng, fl.nn]));
    check('golden+shiny keeps both flags', fl.ns[0] === true && fl.ns[1] === true);
    check('normalizeSave coerces junk (truthy => true, falsy => removed)', fl.junk[0] === true && fl.junk[1] === 'u', JSON.stringify(fl.junk));
    check('flag survives trade sanitize (and a normal drone stays normal)', fl.trade === true && fl.tradeN === false);
    check('NO stat change: stats and base stats identical to a non-golden drone', fl.stSame && fl.hpSame, JSON.stringify(fl.stG));
    check('NO Whoopdex entry / no dexGolden key in the save; Dex tables unchanged by a golden drone', fl.noDexKey && fl.dexSame, fl.flagKeys.join());
    const cloud = await p.evaluate(() => { const j = JSON.parse(JSON.stringify(__ws.save)); return j.drones.filter(d => d.golden).length; });
    check('flag survives a JSON (cloud sync) round-trip', cloud === 2, String(cloud));

    // gift card
    const gift = await p.evaluate(() => {
      const norm = __ws.normalizeSave({ level: 5, giftOrders: [{ id: 'ok', readyAt: Date.now() + 5000, drone: { mon: 9, sex: 'f', ivs: [5, 5, 5], rarity: 'rare', golden: true } }, { id: 'no', readyAt: Date.now() + 5000, drone: { mon: 9, sex: 'f', ivs: [5, 5, 5], rarity: 'rare' } }] });
      const o = norm.giftOrders;
      const S = __ws.save; S.giftOrders = [Object.assign({}, o[0])];
      const n0 = S.drones.length; const d = __ws.deliverGiftOrder(S.giftOrders[0], Date.now() + 9e9);
      const last = S.drones[S.drones.length - 1];
      __ws.closeAll(); document.querySelectorAll('#gb-arrival').forEach(x => x.remove());
      return { kept: o.map(x => !!x.drone.golden), delivered: S.drones.length === n0 + 1, golden: last && last.golden === true };
    });
    check('GiftCard order keeps the golden flag through normalize and delivery', gift.kept[0] === true && gift.kept[1] === false && gift.delivered && gift.golden, JSON.stringify(gift));

    // evolve
    const evo = await p.evaluate(() => {
      const S = __ws.save; S.level = 30; S.parts = S.parts || {};
      const d = __ws.makeMonDrone(5, { id: 'evo-g', rarity: 'rare', sex: 'f', ivs: [10, 11, 12], golden: true, shiny: true }); S.drones.push(d);
      S.parts[5] = 999; const st = __ws.evolveStatus(d);
      const before = !!d.golden; const ok = __ws.evolveDrone(d);
      document.querySelectorAll('#evo-anim').forEach(x => x.remove());
      return { st: st.ok, ok, before, after: d.golden === true, shiny: d.shiny === true, evolved: d.evolved === true };
    });
    check('golden stays golden through evolution (and shiny too)', evo.ok && evo.before && evo.after && evo.shiny && evo.evolved, JSON.stringify(evo));

    // ---- 5. real encounter: golden roll only at encounter open; markers never golden; catch carries the flag
    await p.evaluate(() => { __ws.closeAll(); });
    const mk0 = await p.evaluate(() => {
      __ws.renderSpawns();
      const spawnsGolden = __ws.spawns.filter(s => s.golden != null || s.goldForced).length;
      const html = Array.from(document.querySelectorAll('.whoop-marker')).map(m => m.outerHTML).join('');
      return { n: document.querySelectorAll('.whoop-marker').length, spawnsGolden, html: /gold|blob:/i.test(html), imgs: Array.from(document.querySelectorAll('.whoop-marker img')).map(i => i.getAttribute('src')).slice(0, 3) };
    });
    check('map: markers exist, no spawn carries a golden roll/flag, no gold art or class on any marker (forcegolden on, Jan 1)', mk0.n >= 1 && mk0.spawnsGolden === 0 && !mk0.html, JSON.stringify(mk0));
    await p.evaluate(() => { __ws.save.recentPilots = []; const sp = Object.assign({}, __ws.spawns[0], { key: 'gld-1', seed: 'gld-1' }); window.__gsp = sp; __ws.startWildFight(sp); });
    await w(300);
    const mid = await p.evaluate(() => ({ fight: !!__ws.fight, gSpawn: window.__gsp.golden, markerGold: /gold-wrap|golden/.test(Array.from(document.querySelectorAll('.whoop-marker')).map(m => m.outerHTML).join('')) }));
    check('during the reveal the map markers are still normal and the spawn has no golden field', !mid.markerGold && mid.gSpawn === undefined, JSON.stringify(mid));
    await p.waitForFunction(() => __ws.fight && !__ws.fight.over && !document.getElementById('shiny-intro'), { timeout: 20000 });
    await w(400);
    const fight = await p.evaluate(() => ({ g: __ws.fight.enemy.golden === true, pill: !!document.querySelector('#enemy-card .golden-pill'), wrap: !!document.querySelector('#f2-enemy .gold-wrap img[src^="blob:"], #f2-enemy .gold-wrap img[src^="data:"]'),
      shinyPill: !!document.querySelector('#enemy-card .shiny-pill'), eShiny: __ws.fight.enemy.shiny }));
    check('encounter: enemy is golden, shows the ★ GOLDEN pill and the gold art', fight.g && fight.pill && fight.wrap, JSON.stringify(fight));
    const mk1 = await p.evaluate(() => /gold-wrap|golden/.test(Array.from(document.querySelectorAll('.whoop-marker')).map(m => m.outerHTML).join('')));
    check('after the encounter opened, map markers are STILL normal (golden only appears once tapped/opened)', !mk1);
    await p.evaluate(() => { __ws.fight.enemy.hp = 0; __ws.winFight(); });
    await p.waitForFunction(() => document.getElementById('buy-btn') && document.querySelector('canvas[data-draw="scene"]'), { timeout: 10000 });
    await p.waitForFunction(() => {
      const c = document.querySelector('canvas[data-draw="scene"]');
      if (!c || !c.dataset.c) return false;
      const whoop = JSON.parse(c.dataset.c || '{}');
      if (!whoop.img) return false;
      const im = window.WhoopSprites && WhoopSprites.monImage(whoop.img);
      return im && im.complete && im.naturalWidth > 0;
    }, { timeout: 8000 });
    await w(200);
    const offer = await p.evaluate(() => {
      const c = document.querySelector('canvas[data-draw="scene"]');
      const whoop = JSON.parse((c && c.dataset.c) || '{}');
      const e = __ws.fight.enemy;
      const base = __ws.monSrc(e.mon, e.sex, e.shiny, e.evolved, e.xmasVariant);
      const gold = __ws.goldUrlOf(base);
      const src = whoop.img || '';
      const ctx = c.getContext('2d');
      const id = ctx.getImageData(360, 80, 200, 220).data;
      let n = 0, goldish = 0;
      for (let i = 0; i < id.length; i += 16) {
        const r = id[i], g = id[i + 1], b = id[i + 2], a = id[i + 3];
        if (a < 200) continue;
        n++;
        if (r > 150 && g > 110 && (r - b) > 40 && (g - b) > 20 && r >= g - 8) goldish++;
      }
      return { isGoldUrl: !!(src && gold && src === gold), notBase: src !== base, srcKind: src.slice(0, 5), ratio: n ? goldish / n : 0, n, enemyG: !!e.golden };
    });
    check('buy/offer screen uses the golden art (not the regular sprite)', offer.isGoldUrl && offer.notBase, JSON.stringify(offer));
    const bought = await p.evaluate(async () => { __ws.save.bux = 99999; __ws.save.droneBag.cap = 99; const n = __ws.save.drones.length; document.getElementById('buy-btn').click(); await new Promise(r => setTimeout(r, 900)); const d = __ws.save.drones[__ws.save.drones.length - 1]; return { n: __ws.save.drones.length - n, golden: d.golden === true }; });
    check('catch: the bought drone is golden', bought.n === 1 && bought.golden, JSON.stringify(bought));
    // second open of the same encounter => same result; non-forced on another spawn => normal
    await p.evaluate(() => { __ws.closeAll(); });
    await w(300);
    const dexNo = await p.evaluate(() => /golden/i.test(JSON.stringify(Object.keys(__ws.save)) + JSON.stringify(__ws.DEX_LIST.map(e => Object.keys(e)).flat())));
    check('Whoopdex: no golden keys in the save or the Dex entries', !dexNo);
    await p.close();

    // ---- 6. gate off => a forced-looking spawn is a normal encounter (no golden on other dates)
    p = await L.open(at(new Date(2027, 5, 15, 12).getTime()));
    const off = await p.evaluate(() => { __ws.save.recentPilots = []; const sp = Object.assign({}, __ws.spawns[0], { key: 'gld-2', seed: 'gld-2' }); __ws.startWildFight(sp); return true; });
    await p.waitForFunction(() => __ws.fight, { timeout: 20000 });
    const offF = await p.evaluate(() => ({ g: !!__ws.fight.enemy.golden, wrap: !!document.querySelector('.gold-wrap') }));
    check('other date: encounter is not golden and nothing gold renders', !offF.g && !offF.wrap, JSON.stringify(offF));
    await p.close();

    // ---- 7. test hook (browser / test builds only)
    p = await L.open(at(new Date(2027, 5, 15, 12).getTime()) + '&forcegolden=1');
    const hookOn = await p.evaluate(() => !!__ws.goldenDayCtx());
    check('?forcegolden=1 works in the browser / test builds (forces the gate on)', hookOn);
    await p.close();

    // ---- 8. night mode: details twinkles stay bright (not inverted to black); light mode is unchanged
    const { execFileSync } = require('child_process');
    const lumaOf = async (page, sel) => {
      const box = await page.evaluate(s => {
        const st = document.querySelector(s);
        if (!st) return null;
        const r = st.getBoundingClientRect();
        const pad = Math.max(2, Math.min(r.width, r.height) * 0.22);
        return { x: r.x + pad, y: r.y + pad, width: Math.max(4, r.width - pad * 2), height: Math.max(4, r.height - pad * 2) };
      }, sel);
      if (!box || box.width < 2 || box.height < 2) return null;
      const clip = { x: Math.max(0, Math.floor(box.x)), y: Math.max(0, Math.floor(box.y)), width: Math.max(2, Math.ceil(box.width)), height: Math.max(2, Math.ceil(box.height)) };
      const b64 = await page.screenshot({ clip, encoding: 'base64' });
      const py = 'import warnings,sys,base64,io\n' +
        'warnings.filterwarnings("ignore")\n' +
        'from PIL import Image\n' +
        'im=Image.open(io.BytesIO(base64.b64decode(sys.stdin.read()))).convert("RGB")\n' +
        'px=list(im.getdata()); n=len(px) or 1\n' +
        'r=sum(p[0] for p in px)/n; g=sum(p[1] for p in px)/n; b=sum(p[2] for p in px)/n\n' +
        'print("%.1f %.1f %.1f %.1f" % (r,g,b,(0.2126*r+0.7152*g+0.0722*b)))';
      const out = execFileSync('python3', ['-c', py], { input: b64, encoding: 'utf8' }).trim();
      const line = out.trim().split(/\s+/).map(Number).filter(n => !Number.isNaN(n));
      if (line.length < 4) return { err: out };
      return { r: line[0], g: line[1], b: line[2], luma: line[3] };
    };
    const pinStar = () => {
      const layer = document.querySelector('#dd-hero-box .shiny-twinkle-layer');
      if (!layer) return { err: 'no layer' };
      layer.querySelectorAll('.shot-pin').forEach(x => x.remove());
      const st = document.createElement('span');
      st.className = 'shiny-twinkle-star shot-pin';
      st.style.cssText = 'left:50%;top:26%;--sz:36px;animation:none;opacity:1;transform:translate(-50%,-50%) scale(1);z-index:9';
      layer.appendChild(st);
      return { filter: getComputedStyle(st).filter || '', hasInvert: /invert\(/.test(getComputedStyle(st).filter || ''), night: document.documentElement.classList.contains('ws-night') };
    };
    const openPinned = async (page, id) => {
      await page.evaluate(did => {
        __ws.closeAll();
        __ws.openDroneDetail(__ws.save.drones.find(d => d.id === did));
      }, id);
      await w(250);
      return page.evaluate(pinStar);
    };

    p = await L.open(at(J1));
    await p.evaluate(async () => {
      const S = __ws.save;
      const mk = (num, id, o) => __ws.makeMonDrone(num, Object.assign({ id, rarity: 'rare', sex: 'f', ivs: [10, 11, 12] }, o));
      S.drones.push(mk(24, 'night-g', { golden: true }), mk(66, 'night-s', { shiny: true }), mk(9, 'night-gs', { golden: true, shiny: true }));
      await Promise.all([ 'night-g', 'night-gs' ].map(id => __ws.goldPrepare(__ws.monSrcOf(S.drones.find(d => d.id === id)))));
    });

    // light mode first: twinkles must NOT be counter-inverted, and must stay bright
    await p.evaluate(() => __ws.setNightMode(false));
    const lightMeta = await openPinned(p, 'night-s');
    const lightPix = await lumaOf(p, '#dd-hero-box .shiny-twinkle-star.shot-pin');
    check('light mode: shiny twinkle filter is not inverted', lightMeta && !lightMeta.hasInvert && !lightMeta.night, JSON.stringify(lightMeta));
    check('light mode: shiny twinkle stays bright (not black)', lightPix && lightPix.luma > 140, JSON.stringify(lightPix));

    await p.evaluate(() => __ws.setNightMode(true));
    const nightS = await openPinned(p, 'night-s');
    const nightSPix = await lumaOf(p, '#dd-hero-box .shiny-twinkle-star.shot-pin');
    const nightG = await openPinned(p, 'night-g');
    const nightGPix = await lumaOf(p, '#dd-hero-box .shiny-twinkle-layer.golden .shiny-twinkle-star.shot-pin, #dd-hero-box .shiny-twinkle-star.shot-pin');
    const nightGS = await openPinned(p, 'night-gs');
    const nightGSPix = await lumaOf(p, '#dd-hero-box .shiny-twinkle-star.shot-pin');
    check('night mode is on and shiny twinkles are counter-inverted', nightS && nightS.night && nightS.hasInvert, JSON.stringify(nightS));
    check('dark-mode shiny twinkles stay bright gold/white (not inverted to black)', nightSPix && nightSPix.luma > 140 && nightSPix.r > 160, JSON.stringify(nightSPix));
    check('night mode: golden twinkles are counter-inverted', nightG && nightG.hasInvert, JSON.stringify(nightG));
    check('dark-mode golden twinkles stay bright gold (not inverted to black)', nightGPix && nightGPix.luma > 140 && nightGPix.r > 160, JSON.stringify(nightGPix));
    check('dark-mode golden+shiny twinkles stay bright', nightGSPix && nightGSPix.luma > 140 && nightGSPix.r > 160, JSON.stringify({ meta: nightGS, pix: nightGSPix }));
    await p.close();

    // night-mode buy screen still uses gold art
    p = await L.open(at(J1) + '&forcegolden=1');
    await p.evaluate(() => __ws.setNightMode(true));
    await p.evaluate(() => { __ws.save.recentPilots = []; const sp = Object.assign({}, __ws.spawns[0], { key: 'night-buy', seed: 'night-buy' }); __ws.startWildFight(sp); });
    await p.waitForFunction(() => __ws.fight && !__ws.fight.over && !document.getElementById('shiny-intro'), { timeout: 20000 });
    await p.evaluate(() => { __ws.fight.enemy.hp = 0; __ws.winFight(); });
    await p.waitForFunction(() => document.getElementById('buy-btn') && document.querySelector('canvas[data-draw="scene"]'), { timeout: 10000 });
    await p.waitForFunction(() => {
      const c = document.querySelector('canvas[data-draw="scene"]');
      const whoop = c && JSON.parse(c.dataset.c || '{}');
      const im = whoop && whoop.img && window.WhoopSprites && WhoopSprites.monImage(whoop.img);
      return im && im.complete && im.naturalWidth > 0;
    }, { timeout: 8000 });
    await w(200);
    const nightBuy = await p.evaluate(() => {
      const c = document.querySelector('canvas[data-draw="scene"]');
      const whoop = JSON.parse((c && c.dataset.c) || '{}');
      const e = __ws.fight.enemy;
      const base = __ws.monSrc(e.mon, e.sex, e.shiny, e.evolved, e.xmasVariant);
      const gold = __ws.goldUrlOf(base);
      return { night: document.documentElement.classList.contains('ws-night'), isGoldUrl: !!(whoop.img && gold && whoop.img === gold), notBase: whoop.img !== base };
    });
    check('dark-mode buy/offer screen still uses the golden art', nightBuy.night && nightBuy.isGoldUrl && nightBuy.notBase, JSON.stringify(nightBuy));
    await p.close();
  } finally { await L.close(); }
  const errs = L.errs.filter(e => !/favicon|net::ERR/.test(e));
  check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
})();
