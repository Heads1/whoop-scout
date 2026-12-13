// Xmas event auto-end: Dec 31 (local) still ON, Jan 1 00:00 OFF, with no new build / patch note.
// Covers the shared helper, the boot script in index.html, the Android launch theme rule, the in-game features
// (html.ws-xmas, snow weather, snowmen, GiftCard Xmas rolls), owned Xmas drones/clothing staying, and a live midnight flip.
const fs = require('fs'), path = require('path'), vm = require('vm');
const { launch, check, w, at } = require('./xmas_smoke_lib');
const T = (mo, d, h = 12, mi = 0, s = 0, ms = 0) => new Date(2026, mo - 1, d, h, mi, s, ms).getTime();
(async () => {
  // ---- static: index.html boot script (runs before first paint) with a faked clock
  const html = fs.readFileSync(path.resolve(__dirname, '../../game-web/index.html'), 'utf8');
  const boot = /<script>\s*\(function \(\) \{\s*try \{\s*var q = [\s\S]*?<\/script>/.exec(html)[0].replace(/^<script>|<\/script>$/g, '');
  const runBoot = (now, cache) => {
    let res = null; const RealDate = Date;
    class FD extends RealDate { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }
    const ctx = { window: {}, location: { search: '' }, localStorage: { getItem: () => cache || null }, Date: FD, JSON, String, document: { documentElement: { classList: { toggle: (c, on) => { res = !!on; } } } } };
    vm.runInNewContext(boot, ctx); return res;
  };
  check('index.html boot script: Dec 31 23:59:59 ON', runBoot(T(12, 31, 23, 59, 59, 900)) === true);
  check('index.html boot script: Jan 1 00:00:00 OFF', runBoot(T(1, 1, 0, 0, 0, 0)) === false);
  check('index.html boot script: Jan 1 ignores a stale Dec 31 cache', runBoot(T(1, 1, 0, 5), JSON.stringify({ day: '2026-12-31', on: 1 })) === false);
  check('index.html boot script: Dec 1 00:00 ON, Nov 30 23:59 OFF (start date unchanged)', runBoot(T(12, 1, 0, 0)) === true && runBoot(T(11, 30, 23, 59, 59)) === false);
  // ---- static: Android launch splash theme uses the same Dec 1-31 calendar rule
  const ma = fs.readFileSync(path.resolve(__dirname, '../../android/app/src/main/java/com/heads/whoopscout/MainActivity.java'), 'utf8');
  check('Android launch theme: Xmas only when month==DECEMBER && day 1..31, else Classic', /month == Calendar\.DECEMBER && day >= 1 && day <= 31/.test(ma) && /setTheme\(goldenDayNow\(\) \? R\.style\.AppTheme_Golden : \(inXmasWindow\(\) \? R\.style\.AppTheme_Xmas : \(gen2SplashNow\(\) \? R\.style\.AppTheme_Gen2 : R\.style\.AppTheme_Classic\)\)\)/.test(ma));  // Golden Day (Jan 1) takes the launch theme first, then the Xmas rule, then Gen 2 once live, else Classic;

  const L = await launch();
  try {
    let p = await L.open(at(T(12, 31, 12)));
    const win = await p.evaluate(() => { const f = (...a) => __ws.xmasInWindow(new Date(...a)); return { nov30: f(2026, 10, 30, 23, 59, 59, 999), dec1: f(2026, 11, 1, 0, 0, 0, 0), dec31: f(2026, 11, 31, 23, 59, 59, 999), jan1: f(2027, 0, 1, 0, 0, 0, 0), jan1b: f(2027, 0, 1, 0, 0, 0, 1) }; });
    check('wsXmasInWindow: Dec 1 00:00 ON, Dec 31 23:59:59.999 ON, Jan 1 00:00 OFF, Nov 30 OFF', win.dec1 && win.dec31 && !win.jan1 && !win.jan1b && !win.nov30, JSON.stringify(win));
    const probe = async () => p.evaluate(() => {
      let variants = 0; for (let i = 0; i < 400; i++) { const r = __ws.giftRollDrone(); if (r.xmasVariant) variants++; }
      const sn = __ws.forceSnowmanNear ? __ws.forceSnowmanNear() : null;
      return { on: __ws.xmasOn(), cls: document.documentElement.classList.contains('ws-xmas'), weather: __ws.xmasEventWeather(), snow: __ws.computeSnowmen().length, variants, markers: document.querySelectorAll('.xmas-twinkle').length };
    });
    const dec31 = await probe();
    check('Dec 31 12:00: event ON (xmasOn, html.ws-xmas, snow weather, snowmen, GiftCard Xmas rolls)', dec31.on && dec31.cls && dec31.weather === 'snow' && dec31.snow > 0 && dec31.variants > 0, JSON.stringify(dec31));
    const decBoss = await p.evaluate(() => {
      const ids = __ws.liveLeaders().map(l => l.id);
      let santaGym = null;
      for (let i = 0; i < 800; i++) {
        const s = { id: 'g-santa-' + i, kind: 'gym', tier: 2, label: 'Santa Gym' };
        if (__ws.gymLeaderFor(s).id === 'santa') { santaGym = s.id; break; }
      }
      return { ids, santa: ids.includes('santa'), mist: ids.includes('themist'), santaGym };
    });
    check('Dec 31: Buff Santa is in the gym rotation and The Mist is too', decBoss.santa && decBoss.mist && !!decBoss.santaGym, JSON.stringify(decBoss));

    // Gym showing Santa, no fight: the flip picks a normal replacement and rebuilds the screen.
    const assigned = await p.evaluate(id => {
      const s = { id, kind: 'gym', tier: 2, label: 'Santa Gym' };
      __ws.save.items.props = Math.max(__ws.save.items.props || 0, 3);
      __ws.openGym(s);
      const before = { leader: s.leader, text: /Buff Santa/.test(document.body.innerText), ids: __ws.liveLeaders().map(l => l.id) };
      __ws.setXmasRemote('0');
      __ws.xmasFlipWatch();
      return {
        before,
        after: { on: __ws.xmasOn(), liveSanta: __ws.liveLeaders().some(l => l.id === 'santa'), liveMist: __ws.liveLeaders().some(l => l.id === 'themist'), leader: s.leader, natural: __ws.gymLeaderFor(s).id, text: /Buff Santa/.test(document.body.innerText), challenge: ((document.getElementById('bg-boss') || {}).textContent || '') }
      };
    }, decBoss.santaGym);
    check('flip with Santa assigned (no fight): replacement boss, Santa gone from rotation, The Mist stays, gym screen is not still Santa',
      assigned.before.leader === 'santa' && assigned.before.text
      && assigned.after.on === false && assigned.after.liveSanta === false && assigned.after.liveMist === true
      && assigned.after.leader !== 'santa' && assigned.after.natural !== 'santa' && !/Buff Santa/.test(assigned.after.challenge),
      JSON.stringify(assigned));
    await p.evaluate(() => { __ws.closeAll(); __ws.setXmasRemote(''); });
    await p.close();

    // Jan 1 of the next year (the window only looks at the current year's Dec 1-31)
    p = await L.open(at(new Date(2027, 0, 1, 0, 0, 5).getTime()));
    const jan1 = await probe();
    check('Jan 1 00:00:05: event OFF (xmasOn, html.ws-xmas, snow weather, snowmen, GiftCard Xmas rolls)', !jan1.on && !jan1.cls && jan1.weather === null && jan1.snow === 0 && jan1.variants === 0, JSON.stringify(jan1));
    check('Jan 1: no Xmas pin twinkles left on the map', jan1.markers === 0);
    const keep = await p.evaluate(() => {
      const s = JSON.parse(JSON.stringify(__ws.save));
      const dr = JSON.parse(JSON.stringify(s.drones[0])); dr.id = 'd-keep-xmas'; dr.mon = 34; dr.shiny = true; dr.xmasVariant = true; s.drones.push(dr);
      s.ownedClothes = (s.ownedClothes || []).concat(['top:hoodie_snowflake', 'top:tee_xmastree', 'hat:beanie_snowflake']);
      s.dexXmas = { 34: 1 }; s.items.giftcard = 2;
      const n = __ws.normalizeSave(s);
      const x = n.drones.find(d => d.id === 'd-keep-xmas');
      return { drone: !!(x && x.xmasVariant && x.shiny), art: __ws.monSrc(34, 'm', true, false, true), clothes: ['top:hoodie_snowflake', 'top:tee_xmastree', 'hat:beanie_snowflake'].every(k => n.ownedClothes.includes(k)), dex: !!(n.dexXmas && n.dexXmas[34]), gift: n.items.giftcard === 2 };
    });
    check('Jan 1: owned Xmas drone keeps its Xmas variant + shiny + art; owned Xmas clothes, Xmas dex and GiftCards stay', keep.drone && /034-xs\.webp$/.test(keep.art) && keep.clothes && keep.dex && keep.gift, JSON.stringify(keep));
    const janBoss = await p.evaluate(() => {
      const ids = __ws.liveLeaders().map(l => l.id);
      let santaHits = 0;
      for (let i = 0; i < 800; i++) {
        if (__ws.gymLeaderFor({ id: 'g-santa-' + i, kind: 'gym', tier: 2 }).id === 'santa') santaHits++;
      }
      return { santa: ids.includes('santa'), mist: ids.includes('themist'), santaHits, n: ids.length };
    });
    check('Jan 1: Buff Santa is absent from the gym rotation, The Mist stays, no gym hashes to Santa', !janBoss.santa && janBoss.mist && janBoss.santaHits === 0, JSON.stringify(janBoss));
    const hat = await p.evaluate(() => {
      const s = JSON.parse(JSON.stringify(__ws.save));
      s.cosmetics = (s.cosmetics || []).concat(['Xmas Santa Hat']);
      s.badges = Object.assign({}, s.badges, { santa: Date.now() });
      if (!s.avatar) s.avatar = {}; s.avatar.hat = 'santa_hat';
      const n = __ws.normalizeSave(s);
      __ws.save.cosmetics = n.cosmetics.slice();
      __ws.save.badges = Object.assign({}, n.badges);
      const listed = __ws.listedLeaders().map(l => l.id);
      const hats = (window.WS_PLAYER.HATS || []).filter(h => (h.cosmetic && (!h.bossOnly || n.cosmetics.includes(h.cosmetic))));
      return {
        cos: n.cosmetics.includes('Xmas Santa Hat'),
        badge: !!n.badges.santa,
        hat: n.avatar && n.avatar.hat === 'santa_hat',
        listedHasSanta: listed.includes('santa'),
        liveHasSanta: __ws.liveLeaders().some(l => l.id === 'santa'),
        wardrobe: hats.some(h => h.id === 'santa_hat')
      };
    });
    check('Jan 1: owned Santa Hat, Sleigh Badge and equipped hat are kept; hat still appears in the wardrobe; Santa is listed only because he was earned',
      hat.cos && hat.badge && hat.hat && hat.wardrobe && hat.listedHasSanta && hat.liveHasSanta === false, JSON.stringify(hat));
    await p.close();

    // ---- live flip: app open across Dec 31 -> Jan 1 local midnight
    const shift = T(12, 31, 23, 59, 50);
    p = await L.open(at(shift), { settle: 2500 });
    // put a Xmas twinkle-bearing pin on the map by forcing a render (shops/gyms near the mock position)
    const pre = await p.evaluate(() => ({ on: __ws.xmasOn(), cls: document.documentElement.classList.contains('ws-xmas'), tw: document.querySelectorAll('.xmas-twinkle').length, sn: document.querySelectorAll('.snowman-marker, [data-snowman]').length }));
    await w(13000);
    const post = await p.evaluate(() => { __ws.xmasFlipWatch(); return { on: __ws.xmasOn(), cls: document.documentElement.classList.contains('ws-xmas'), tw: document.querySelectorAll('.xmas-twinkle').length, weather: __ws.xmasEventWeather(), snow: __ws.computeSnowmen().length, boot: JSON.parse(localStorage.getItem('ws-xmas-boot') || 'null') }; });
    check('before midnight the event is ON', pre.on && pre.cls, JSON.stringify(pre));
    check('live flip at local midnight: class, twinkles, snow weather and snowmen switch off without a restart', !post.on && !post.cls && post.tw === 0 && post.weather === null && post.snow === 0 && post.boot && post.boot.on === 0, JSON.stringify(post));
    await p.close();

    // A Buff Santa fight already in progress at the flip must finish normally (hat + badge, no crash).
    p = await L.open(at(T(12, 31, 12)));
    const fightFlip = await p.evaluate(async () => {
      let id = null;
      for (let i = 0; i < 800; i++) {
        const s = { id: 'g-santa-fight-' + i, kind: 'gym', tier: 2, label: 'Santa Gym' };
        if (__ws.gymLeaderFor(s).id === 'santa') { id = s.id; break; }
      }
      const s = { id, kind: 'gym', tier: 2, label: 'Santa Gym' };
      __ws.save.items.props = Math.max(__ws.save.items.props || 0, 3);
      __ws.closeAll();
      __ws.openGym(s);
      const btn = document.getElementById('bg-boss');
      if (!btn) return { err: 'no challenge button' };
      btn.click();
      const mid = { leader: __ws.fight && __ws.fight.leaderId, type: __ws.fight && __ws.fight.type, over: !!(__ws.fight && __ws.fight.over) };
      __ws.setXmasRemote('0');
      let threw = null;
      try { __ws.xmasFlipWatch(); } catch (e) { threw = String(e && e.message || e); }
      const during = { leader: __ws.fight && __ws.fight.leaderId, over: !!(__ws.fight && __ws.fight.over), on: __ws.xmasOn(), liveSanta: __ws.liveLeaders().some(l => l.id === 'santa'), threw, spotLeader: s.leader };
      try { __ws.winFight(); } catch (e) { during.winThrow = String(e && e.message || e); }
      return {
        mid, during,
        after: {
          over: !!(__ws.fight && __ws.fight.over),
          hat: (__ws.save.cosmetics || []).includes('Xmas Santa Hat'),
          badge: !!(__ws.save.badges && __ws.save.badges.santa),
          liveSanta: __ws.liveLeaders().some(l => l.id === 'santa'),
          mist: __ws.liveLeaders().some(l => l.id === 'themist')
        }
      };
    });
    check('flip mid-Santa-fight: the battle stays Santa, does not crash, and winning still grants the Santa Hat and badge; Santa leaves the rotation, The Mist stays',
      fightFlip.mid && fightFlip.mid.leader === 'santa' && fightFlip.mid.type === 'boss' && fightFlip.mid.over === false
      && fightFlip.during.leader === 'santa' && fightFlip.during.over === false && !fightFlip.during.threw && !fightFlip.during.winThrow
      && fightFlip.after.over && fightFlip.after.hat && fightFlip.after.badge && fightFlip.after.liveSanta === false && fightFlip.after.mist === true,
      JSON.stringify(fightFlip));
    await p.close();
    check('no page errors', L.errs.length === 0, L.errs.slice(0, 3).join(' | '));
  } finally { await L.close(); }
})().catch(e => { console.log('FAIL  crashed: ' + e.message); process.exit(1); });
