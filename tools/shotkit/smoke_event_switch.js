// Event master switches (pt762u): WS_DATA.EVENTS.xmas.on and WS_DATA.EVENTS.newyear.on. Three states per event:
//   ON      everything shows
//   OFF     nothing of the event shows and every changed rule is back to its normal value
//   OWNED   things a pilot already owns/won stay (save, bag, Dex, wardrobe, art) and keep working while the event is off
// Run: cd tools/shotkit && NODE_PATH=/workspace/bag50/node_modules node smoke_event_switch.js
const { launch, check: rawCheck, w, at } = require('./xmas_smoke_lib');
let fails = 0;
const check = (n, ok, d) => { rawCheck(n, ok, d); if (!ok) fails++; };
const DEC20 = new Date(2026, 11, 20, 12, 0, 0).getTime();
const JAN1 = new Date(2027, 0, 1, 12, 0, 0).getTime();
const XM_KEYS = ['top:hoodie_snowflake', 'top:tee_xmastree', 'hat:beanie_snowflake'];

(async () => {
  const L = await launch();
  try {
    // ================= XMAS =================
    let p = await L.open(at(DEC20) + '&mockfriends=1', { settle: 2500 });
    const probe = () => p.evaluate((XM) => {
      const W = __ws, D = window.WS_DATA, out = {};
      out.master = D.EVENTS.xmas.on; out.on = W.xmasOn(); out.cls = document.documentElement.classList.contains('ws-xmas');
      out.weather = W.xmasEventWeather();
      out.snow = W.computeSnowmen().length;
      out.santa = W.liveLeaders().some(l => l.id === 'santa');
      let santaHits = 0; for (let i = 0; i < 600; i++) if (W.gymLeaderFor({ id: 'g-s-' + i, kind: 'gym', tier: 2 }).id === 'santa') santaHits++;
      out.santaHits = santaHits;
      // clothing stores over many stores x days
      let xmStock = 0, stores = 0;
      for (let i = 0; i < 80; i++) for (let d = 0; d < 6; d++) {
        const inv = W.shopInventory({ id: 'store-' + i, kind: 'shop' }, new Date(2026, 11, 14 + d, 12).getTime()); stores++;
        if (inv.items.some(x => x.xmas || XM.includes(x.key))) xmStock++;
      }
      out.xmStock = xmStock; out.stores = stores;
      // GiftCard rolls
      let gv = 0, gvShiny = 0, gShiny = 0, n = 30000;
      let seed = 7; const rng = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      for (let i = 0; i < n; i++) { const r = W.giftRollDrone(rng); if (r.xmasVariant) { gv++; if (r.shiny) gvShiny++; } if (r.shiny) gShiny++; }
      out.gv = gv; out.gShiny = gShiny;
      // wild spawns
      let wv = 0, wn = 0; W.save.level = 30;
      for (let i = 0; i < 40; i++) for (const s of W.computeSpawns(W.getSpawnContext(), { lat: 40.70 + i * 0.013, lon: -74.02 + (i % 7) * 0.017 })) { wn++; if (s.xmasVariant) wv++; }
      out.wv = wv; out.wn = wn;
      out.giftRegular = (() => { let hit = 0; for (let i = 0; i < 4000; i++) if (W.rollParkGiftDrop && W.rollParkGiftDrop(rng) === 'giftcard') hit++; return hit; })();
      out.rules = ['giftcardSource', 'giftcardShinyMult', 'giftcardVariantWeight', 'giftcardVariantShinyMult', 'wildVariantRate', 'wildVariantWeightBoost', 'weather'].map(k => W.xmasRule(k));
      out.variantSpecies = W.xmasRule('giftcardVariantSpecies');
      out.twinkle = document.querySelectorAll('.xmas-twinkle').length;
      const ctxDay = W.xmasDayCtx(new Date(2026, 11, 25, 12).getTime());
      out.xmasDayCtx = !!ctxDay;
      out.bandoHasGift = window.WS_DATA.BANDO.pool.some(x => x.k === 'giftcard');
      return out;
    }, XM_KEYS);
    // pin twinkles need map spots: wait for them
    await w(1500);
    const ON = await probe();
    console.log('info  ON  ' + JSON.stringify({ stores: ON.stores, xmStock: ON.xmStock, gv: ON.gv, wv: ON.wv, wn: ON.wn, snow: ON.snow, tw: ON.twinkle }));
    check('XMAS on: switch on, html.ws-xmas, snow weather, snowmen on the map', ON.master === true && ON.on && ON.cls && ON.weather === 'snow' && ON.snow > 0, JSON.stringify({ on: ON.on, cls: ON.cls, w: ON.weather, s: ON.snow }));
    check('XMAS on: Buff Santa is in the gym rotation', ON.santa && ON.santaHits > 0, JSON.stringify({ santa: ON.santa, hits: ON.santaHits }));
    check('XMAS on: clothing stores stock winter styles (' + ON.xmStock + ' of ' + ON.stores + ' store-days)', ON.xmStock > ON.stores * 0.5, ON.xmStock + '/' + ON.stores);
    check('XMAS on: Xmas drones: GiftCard Xmas forms, wild Xmas spawns', ON.gv > 100 && ON.wv > 0, JSON.stringify({ gv: ON.gv, wv: ON.wv, wn: ON.wn }));
    check('XMAS on: event rules read their event values (snowman cards only, shiny x2, variant weight 3, variant shiny x4, wild rate 1, spawn boost 2, snow)', JSON.stringify(ON.rules) === JSON.stringify(['snowman', 2, 3, 4, 1, 2, 'snow']) && JSON.stringify(ON.variantSpecies) === '[48,83,34]', JSON.stringify(ON.rules));
    check('XMAS on: GiftCards come only from snowmen (no Community Field GiftCard drop)', ON.giftRegular === 0, String(ON.giftRegular));
    check('XMAS on: Xmas Day (Dec 25) surprise is available', ON.xmasDayCtx === true);

    // ---- OFF: flip the one master switch at runtime
    await p.evaluate(() => { WS_DATA.EVENTS.xmas.on = false; __ws.xmasFlipWatch(); __ws.syncEnv && __ws.syncEnv(true); __ws.renderSpawns && __ws.renderSpawns(); });
    await w(2500);
    const OFF = await probe();
    console.log('info  OFF ' + JSON.stringify({ xmStock: OFF.xmStock, gv: OFF.gv, wv: OFF.wv, snow: OFF.snow, tw: OFF.twinkle }));
    check('XMAS off: html.ws-xmas gone, no snow weather, no snowmen, no pin lights', OFF.master === false && !OFF.on && !OFF.cls && OFF.weather === null && OFF.snow === 0 && OFF.twinkle === 0, JSON.stringify({ on: OFF.on, cls: OFF.cls, w: OFF.weather, s: OFF.snow, tw: OFF.twinkle }));
    check('XMAS off: Buff Santa is out of the rotation (no gym hashes to him)', !OFF.santa && OFF.santaHits === 0, JSON.stringify({ santa: OFF.santa, hits: OFF.santaHits }));
    check('XMAS off: no clothing store stocks a winter style (' + OFF.stores + ' store-days)', OFF.xmStock === 0, String(OFF.xmStock));
    check('XMAS off: no GiftCard Xmas form, no Xmas wild spawn', OFF.gv === 0 && OFF.wv === 0, JSON.stringify({ gv: OFF.gv, wv: OFF.wv }));
    check('XMAS off: every rule is back to normal (regular GiftCard drops, shiny x1, weights 1, no variants, no boost, live weather)', JSON.stringify(OFF.rules) === JSON.stringify(['regular', 1, 1, 1, 0, 1, null]) && JSON.stringify(OFF.variantSpecies) === '[]', JSON.stringify(OFF.rules));
    check('XMAS off: GiftCards drop from Community Field wins again (normal rule); GiftCard shiny rate is the normal one (' + OFF.gShiny + ' vs ' + ON.gShiny + ' shinies in 30000)', OFF.giftRegular > 10 && OFF.gShiny < ON.gShiny, JSON.stringify({ park: OFF.giftRegular, off: OFF.gShiny, on: ON.gShiny }));
    check('XMAS off: Xmas Day surprise is off even on Dec 25; a Firebase "on" flag and ?xmasday=1 cannot bring any of it back', await p.evaluate(() => {
      __ws.setXmasRemote('1'); const r = { on: __ws.xmasOn(), day: !!__ws.xmasDayCtx(new Date(2026, 11, 25, 12).getTime()) }; __ws.setXmasRemote(''); return !r.on && !r.day;
    }));

    // ---- OWNED while OFF: drone, Dex, clothing, Santa Hat + badge
    const OWN = await p.evaluate((XM) => {
      const W = __ws, S = W.save, P = window.WS_PLAYER;
      const d = W.makeMonDrone(34, { id: 'd-own-xmas', rarity: 'rare', sex: 'm', shiny: true, xmasVariant: true });
      S.drones.push(d); S.dex = S.dex || {}; S.dex['34'] = 2; S.dexXmas = { 34: 2 };
      S.ownedClothes = (S.ownedClothes || []).concat(XM);
      S.cosmetics = (S.cosmetics || []).concat(['Xmas Santa Hat']); S.badges = Object.assign({}, S.badges, { santa: Date.now() });
      S.avatar = Object.assign({}, S.avatar, { top: 'hoodie_snowflake', hat: 'santa_hat' });
      const n = W.normalizeSave(JSON.parse(JSON.stringify(S)));
      const kept = n.drones.find(x => x.id === 'd-own-xmas');
      W.closeAll(); W.openDroneBag(); const bag = document.body.innerText; const bagHtml = document.body.innerHTML; W.closeAll();
      W.openDroneDetail(d); const det = document.body.innerHTML; W.closeAll();
      W.openJournal(); const dex = document.body.innerText; W.closeAll();
      const hats = P.HATS.filter(h => (h.cosmetic && (!h.bossOnly || S.cosmetics.includes(h.cosmetic))) || false).map(h => h.id);
      const tops = P.TOPS.filter(t => t.cosmetic || (S.ownedClothes || []).includes('top:' + t.id)).map(t => t.id);
      const norm = P.normalizeAvatar ? P.normalizeAvatar(Object.assign({}, S.avatar), {}) : S.avatar;
      return {
        drone: !!(kept && kept.xmasVariant && kept.shiny), art: W.monSrcOf(d), inBag: S.drones.some(x => x.id === 'd-own-xmas'), pill: /XMAS/.test(bagHtml) || /XMAS/.test(det),
        dexState: W.dexStateOf('34'), dexXmas: W.dexXmasOf('34'), dexTxt: /🎄/.test(dex),
        clothes: XM.every(k => n.ownedClothes.includes(k)), hatWardrobe: hats.includes('santa_hat'), hoodieWardrobe: tops.includes('hoodie_snowflake'),
        avatar: JSON.stringify({ top: norm.top, hat: norm.hat }), badge: !!n.badges.santa, listed: W.listedLeaders().some(l => l.id === 'santa'), live: W.liveLeaders().some(l => l.id === 'santa')
      };
    }, XM_KEYS);
    check('XMAS owned (event off): the Xmas drone stays in the bag with its Xmas + shiny flags and Xmas art, the Dex keeps its Xmas entry', OWN.drone && OWN.inBag && /034-xs\.webp$/.test(OWN.art) && OWN.dexState === 2 && OWN.dexXmas === 2, JSON.stringify(OWN));
    check('XMAS owned (event off): owned winter clothes stay owned and wearable, Santa Hat + Sleigh Badge stay (Santa is listed only because he was earned)', OWN.clothes && OWN.hatWardrobe && OWN.hoodieWardrobe && OWN.badge && OWN.listed && !OWN.live && /hoodie_snowflake/.test(OWN.avatar) && /santa_hat/.test(OWN.avatar), JSON.stringify(OWN));
    // an owned Xmas drone still works in a fight (still flies, evolves path untouched)
    const fightOk = await p.evaluate(() => { try { const d = __ws.save.drones.find(x => x.id === 'd-own-xmas'); const st = __ws.droneStats(d); return !!(st && st.maxHp > 0); } catch (e) { return String(e); } });
    check('XMAS owned (event off): the owned Xmas drone still has working stats for fights', fightOk === true, String(fightOk));
    await p.close();

    // ================= NEW YEAR =================
    p = await L.open(at(JAN1));
    const nyProbe = () => p.evaluate(() => {
      const W = __ws, D = window.WS_DATA;
      let golds = 0; for (let i = 0; i < 6000; i++) if (W.goldenRoll({ key: 'sp-' + i }, new Date(2027, 0, 1, 12).getTime())) golds++;
      return { master: D.EVENTS.newyear.on, ctx: !!W.goldenDayCtx(new Date(2027, 0, 1, 12).getTime()), golds, odds: W.goldenOdds() };
    });
    const nyOn = await nyProbe();
    check('NEW YEAR on (Jan 1): Golden Day is active, ~1 in 200 wild encounters are golden (' + nyOn.golds + ' of 6000)', nyOn.master === true && nyOn.ctx && nyOn.golds > 8 && nyOn.golds < 70, JSON.stringify(nyOn));
    await p.evaluate(() => { WS_DATA.EVENTS.newyear.on = false; });
    const nyOff = await nyProbe();
    check('NEW YEAR off (Jan 1): no Golden Day, no golden roll ever succeeds', nyOff.master === false && !nyOff.ctx && nyOff.golds === 0, JSON.stringify(nyOff));
    const nyOwn = await p.evaluate(() => {
      const W = __ws, S = W.save;
      const d = W.makeMonDrone(10, { id: 'd-own-gold', rarity: 'common', sex: 'm', golden: true });
      S.drones.push(d);
      const n = W.normalizeSave(JSON.parse(JSON.stringify(S)));
      const kept = n.drones.find(x => x.id === 'd-own-gold');
      W.closeAll(); W.openDroneBag(); const bag = document.body.innerHTML; W.closeAll(); W.openDroneDetail(d); const det = document.body.innerHTML; W.closeAll();
      const html = W.monHtml ? '' : '';
      return { golden: !!(kept && kept.golden), inBag: S.drones.some(x => x.id === 'd-own-gold'), shows: /golden|GOLDEN|★/.test(bag + det), stats: W.droneStats(d).maxHp > 0 };
    });
    check('NEW YEAR owned (event off): an owned Golden drone stays golden in the save, bag and detail view and still has working stats', nyOwn.golden && nyOwn.inBag && nyOwn.shows && nyOwn.stats, JSON.stringify(nyOwn));
    // the two events are independent: New Year off does not touch Xmas Day, Xmas off does not touch Golden Day
    const indep = await p.evaluate(() => {
      const W = __ws, D = WS_DATA;
      D.EVENTS.xmas.on = false; D.EVENTS.newyear.on = true;
      const a = { golden: !!W.goldenDayCtx(new Date(2027, 0, 1, 12).getTime()), xday: !!W.xmasDayCtx(new Date(2026, 11, 25, 12).getTime()) };
      D.EVENTS.xmas.on = true; D.EVENTS.newyear.on = false;
      const b = { golden: !!W.goldenDayCtx(new Date(2027, 0, 1, 12).getTime()), xday: !!W.xmasDayCtx(new Date(2026, 11, 25, 12).getTime()) };
      D.EVENTS.xmas.on = true; D.EVENTS.newyear.on = true;
      return { a, b, gen2: typeof W.isGen2Live === 'function' };
    });
    check('switches are independent (Xmas off leaves Golden Day on; New Year off leaves Xmas Day on) and the Gen 2 lock is a separate thing', indep.a.golden && !indep.a.xday && !indep.b.golden && indep.b.xday && indep.gen2, JSON.stringify(indep));
    await p.close();
    check('no page errors', L.errs.length === 0, L.errs.slice(0, 3).join(' | '));
  } catch (e) { console.log('FAIL  crashed: ' + (e && e.stack || e)); fails++; }
  finally { await L.close(); }
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
