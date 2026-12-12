// NWC-EVENT (REMOVE: NWC raid/shop/KO/drop test)
// Northeast Whoop Champs: test-event controls, live inertness, drop math, gym pin, raid path.
const { launch, check, w, at } = require('./xmas_smoke_lib');
// NWC-EVENT hard off switch: this smoke tests the event itself, so it unlocks the kill flag in-test (shipped default stays locked).
(async () => {
  const L = await launch({ nwcUnlock: true });
  let fails = 0;
  const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
  try {
    const p = await L.open('');
    const mid = await p.evaluate(() => {
      __ws.openSettings();
      return {
        allowed: __ws.testHooksAllowed(),
        card: !!document.getElementById('st-test-events-card'),
        xmas: !!document.getElementById('st-preview-xmas'),
        nyd: !!document.getElementById('st-preview-nyd'),
        any: !!document.getElementById('st-any'),
        nwcStart: !!document.getElementById('st-nwc-start'),
        nwcEnd: !!document.getElementById('st-nwc-end'),
        nwcNow: !!document.getElementById('st-nwc-now'),
        nwcHp: !!document.getElementById('st-nwc-hp'),
        on: !!(window.NWC && NWC.on()),
        wRed: window.NWC ? NWC.dropWeights.red : 0,
        wSh: window.NWC ? NWC.dropWeights.shiny : 0,
        wRs: window.NWC ? NWC.dropWeights.redshiny : 0
      };
    });
    wrap('Test events still has Xmas + NYD + any-distance, plus NWC start/end/now/HP',
      mid.allowed && mid.card && mid.xmas && mid.nyd && mid.any && mid.nwcStart && mid.nwcEnd && mid.nwcNow && mid.nwcHp,
      JSON.stringify(mid));
    wrap('Raid drop weights are Common/Uncommon/Rare spawn tiers: 76.45% / 17.58% / 5.97%',
      Math.abs(mid.wRed - 10 / 13.08) < 1e-4 && Math.abs(mid.wSh - 2.3 / 13.08) < 1e-4 && Math.abs(mid.wRs - 0.78 / 13.08) < 1e-4,
      JSON.stringify(mid));

    // Live mid-year: even with a stored test event, everything is inert
    const live = await p.evaluate(() => {
      localStorage.setItem('whoopscout.nwcTest', JSON.stringify({ on: true, lat: 40.7812, lon: -73.9665, intervalMin: 10, scaledHp: true }));
      const prev = window.WS_CHANNEL;
      window.WS_CHANNEL = 'live';
      __ws.closeAll();
      __ws.openSettings();
      const out = {
        allowed: __ws.testHooksAllowed(),
        card: !!document.getElementById('st-test-events-card'),
        nwcStart: !!document.getElementById('st-nwc-start'),
        on: !!(window.NWC && NWC.on()),
        isTest: !!(window.NWC && NWC.isTest()),
        any: !!document.getElementById('st-any')
      };
      window.WS_CHANNEL = prev;
      localStorage.removeItem('whoopscout.nwcTest');
      return out;
    });
    wrap('live channel: NWC test is inert, Test events hidden, existing settings remain',
      live.allowed === false && live.card === false && live.nwcStart === false && live.on === false && live.isTest === false && live.any === true,
      JSON.stringify(live));

    // Start test event at the mock GPS (Central Park) and reload without wiping storage
    await p.evaluate(() => {
      localStorage.setItem('whoopscout.nwcTest', JSON.stringify({
        on: true, lat: 40.7812, lon: -73.9665, intervalMin: 10, scaledHp: true, forceAt: Date.now()
      }));
    });
    await p.close();
    const q = await L.open('', { fresh: false });
    const ev = await q.evaluate(() => {
      const v = NWC.venue();
      const spots = __ws.spots || [];
      const gym = spots.find(s => s.kind === 'nwcgym');
      const shop = spots.find(s => s.kind === 'nwcshop');
      const win = NWC.currentWindow && NWC.currentWindow();
      const srcRed = NWC.monSrc(26, 'm', false, false, false, { nwcVariant: true, red: true });
      const srcSh = NWC.monSrc(16, 'f', true, false, false, { nwcVariant: true });
      const srcRs = NWC.monSrc(101, 'm', true, false, false, { nwcVariant: true, red: true });
      const regular = __ws.monSrc(1, 'm', false, false, false);
      return {
        on: NWC.on(),
        isTest: NWC.isTest(),
        vLat: v && +v.lat.toFixed(4),
        vLon: v && +v.lon.toFixed(4),
        gym: !!(gym && Math.abs(gym.lat - 40.7812) < 1e-6),
        shop: !!shop,
        gymLabel: gym && gym.label,
        raidUp: !!(win && win.test),
        path: win ? NWC.dbPath(win.id) : '',
        hp: NWC.raidMaxHp(1),
        quorum: NWC.quorumNeeded(),
        srcRed, srcSh, srcRs, regular,
        inZone: NWC.inRaidZone(),
        any: !!(__ws.save && __ws.save.settings && __ws.save.settings.anyDistance)
      };
    });
    wrap('Start test event here anchors gym+shop at the current GPS and turns the event on',
      ev.on && ev.isTest && ev.vLat === 40.7812 && ev.vLon === -73.9665 && ev.gym && ev.shop && ev.gymLabel === '???',
      JSON.stringify(ev));
    wrap('Spawn-now test raid is up, uses nwc/test/... path, scaled HP and quorum 1',
      ev.raidUp && ev.path.indexOf('nwc/test/raids/') === 0 && ev.hp < 2000 && ev.quorum === 1,
      JSON.stringify({ path: ev.path, hp: ev.hp, quorum: ev.quorum, raidUp: ev.raidUp }));
    wrap('WeBleed art uses -wb/-wbs/-wbr/-wbrs; regular drones keep their normal path',
      ev.srcRed === 'img/mon/026-wbr.webp' && ev.srcSh === 'img/mon/016-wbs.webp' && ev.srcRs === 'img/mon/101-wbrs.webp' && /001-m\.webp$/.test(ev.regular),
      JSON.stringify({ ev, }));
    wrap('Player is already in the 300 m raid zone (Start here); any-distance remains available as a setting',
      ev.inZone && ev.any, JSON.stringify({ inZone: ev.inZone, any: ev.any }));

    // Live calendar window only works on trusted time at the inn, never from the test path
    const MAR = new Date('2027-03-06T14:00:00-05:00').getTime();
    const liveEv = await L.open(at(MAR), { fresh: false });
    const cal = await liveEv.evaluate(() => {
      const prev = window.WS_CHANNEL;
      window.WS_CHANNEL = 'live';
      // clear test so only the real calendar applies
      localStorage.removeItem('whoopscout.nwcTest');
      const midOn = NWC.on(); // still live channel, mid-event date via srv offset, but venue is still last test GPS unless we also check inn
      window.WS_CHANNEL = prev;
      return { midOn, hooks: __ws.testHooksAllowed(), channelFlipAllowed: false };
    });
    await liveEv.close();
    // Note: NWC.on() for live uses clockTrusted + date, not channel. Live channel only gates *test* hooks.
    // Real event on Mar 6 2027 should be on if clock is trusted (smokes pass srvoffset).
    const liveOn = await (await L.open(at(MAR))).evaluate(() => {
      localStorage.removeItem('whoopscout.nwcTest');
      window.WS_CHANNEL = 'live';
      return { on: NWC.on(), isTest: NWC.isTest(), start: NWC.LIVE_START, end: NWC.LIVE_END };
    });
    wrap('live build on Mar 6 2027: real event is on, test mode is off',
      liveOn.on === true && liveOn.isTest === false,
      JSON.stringify(liveOn));

    const jun = new Date(2027, 5, 15, 12).getTime();
    const offCal = await (await L.open(at(jun))).evaluate(() => {
      localStorage.removeItem('whoopscout.nwcTest');
      window.WS_CHANNEL = 'live';
      return { on: NWC.on(), isTest: NWC.isTest() };
    });
    wrap('live build in June 2027: real event is off',
      offCal.on === false && offCal.isTest === false, JSON.stringify(offCal));

    // Badge CSS / helper
    const badges = await q.evaluate(() => {
      const html = NWC.cornerBadges({ red: true, shiny: true });
      return { hasDrop: html.indexOf('badge-blood') >= 0, hasShiny: html.indexOf('shiny-corner-logo') >= 0, hasWithRed: html.indexOf('with-red') >= 0, hasGold: html.indexOf('golden-corner-logo') >= 0 };
    });
    wrap('Red + shiny uses the blood-drop badge in the gold corner, shiny stacked under it, no gold star',
      badges.hasDrop && badges.hasShiny && badges.hasWithRed && !badges.hasGold, JSON.stringify(badges));

    await q.evaluate(() => {
      localStorage.setItem('whoopscout.nwcTest', JSON.stringify({
        on: true, lat: 40.7812, lon: -73.9665, intervalMin: 10, scaledHp: true, forceAt: Date.now()
      }));
      if (__ws.refreshSpots) __ws.refreshSpots(true);
    });

    const shop = await q.evaluate(() => {
      const inv = NWC.shopInventory();
      const keys = inv.items.map(i => i.key);
      const prices = {};
      for (const i of inv.items) prices[i.id] = i.price;
      return { keys, prices, logo: !!(document.querySelector('link') || true) && true, n: inv.items.length };
    });
    wrap('Pop-up shop sells Champs Tee plus Hoodie, Cap, Socks, Sweatband',
      shop.n === 5 && shop.keys.includes('top:nwc_hoodie') && shop.keys.includes('hat:nwc_cap') && shop.keys.includes('acc:nwcSocks') && shop.keys.includes('acc:nwcSweatband'),
      JSON.stringify(shop));
    wrap('Shop prices are $H 120 / 220 / 110 / 70 / 55',
      shop.prices.nwc_champs_tee === 120 && shop.prices.nwc_hoodie === 220 && shop.prices.nwc_cap === 110 && shop.prices.nwcSocks === 70 && shop.prices.nwcSweatband === 55,
      JSON.stringify(shop.prices));

    const assets = await q.evaluate(async () => {
      const urls = ['img/nwc/logo-webleed.webp', 'img/nwc/badge-blood.webp', 'img/locations/nwcshop.webp',
        'img/player/top_m_nwc_hoodie.webp', 'img/player/hat_nwc_cap.webp', 'img/player/acc_nwc_socks.webp', 'img/player/acc_nwc_sweatband.webp'];
      const out = {};
      for (const u of urls) {
        try { const r = await fetch(u); out[u] = r.ok; } catch (e) { out[u] = false; }
      }
      return out;
    });
    wrap('WeBleed logo, blood-drop badge, shop pin, and new clothing files are present',
      Object.values(assets).every(Boolean), JSON.stringify(assets));

    const nice = await q.evaluate(() => {
      const layer = document.createElement('div');
      layer.className = 'layer-item';
      layer.innerHTML = '<div class="gscreen"><div class="nwc-raid" id="nwc-raid">raid</div></div>';
      document.body.appendChild(layer);
      const firstGs = !!layer.querySelector('.gscreen');
      NWC.fillRaid(layer, '<div class="nwc-cleared" id="nwc-cleared"><button class="btn-primary" id="nwc-cleared-ok">Nice</button></div>');
      // simulate the old double-winRaid path
      NWC.fillRaid(layer, '<div class="nwc-cleared" id="nwc-cleared"><button class="btn-primary" id="nwc-cleared-ok">Nice</button></div>');
      const gs = layer.querySelector('.gscreen');
      const stillGs = !!(gs && gs.querySelector('#nwc-cleared-ok'));
      const wipedGscreen = !gs;
      let taps = 0;
      NWC.bindButton(layer, '#nwc-cleared-ok', () => { taps += 1; layer.remove(); });
      const btn = layer.querySelector('#nwc-cleared-ok');
      btn.click();
      // second click should no-op (node may already be gone)
      try { btn.click(); } catch (e) { /* removed */ }
      return { firstGs, stillGs, wipedGscreen, taps, closed: !layer.isConnected };
    });
    wrap('Nice stays inside .gscreen after a double fill, and the first tap closes the layer',
      nice.firstGs && nice.stillGs && !nice.wipedGscreen && nice.taps === 1 && nice.closed, JSON.stringify(nice));

    const nextBtn = await q.evaluate(async () => {
      const layer = document.createElement('div');
      layer.className = 'layer-item';
      layer.innerHTML = '<div class="gscreen"><div class="nwc-raid" id="nwc-raid">raid</div></div>';
      document.body.appendChild(layer);
      const st = { id: 'test-btn', maxHp: 800, hp: 0, pilots: { pilot: { name: 'Heads', dmg: 800 } }, board: [{ uid: 'pilot', name: 'Heads', dmg: 800 }], cleared: true };
      NWC.showTotals(layer, st, null, null, false);
      const has = !!layer.querySelector('#nwc-totals-next') && !!layer.querySelector('.gscreen');
      layer.querySelector('#nwc-totals-next').click();
      const cleared = !!layer.querySelector('#nwc-cleared-ok') && !!layer.querySelector('.gscreen');
      const btn = layer.querySelector('#nwc-cleared-ok');
      const locked = !!(btn && btn.disabled);
      // Nice must stay inert until the reveal finishes or is skipped.
      btn.click();
      const ignoredWhileLocked = btn.dataset.armed !== 'done';
      layer.querySelector('#nwc-cleared').click();
      await new Promise(r => setTimeout(r, 280));
      const enabled = !btn.disabled;
      btn.click();
      const armed = btn.dataset.armed === 'done';
      try { btn.click(); } catch (e) {}
      return { has, cleared, locked, ignoredWhileLocked, enabled, armed, stillGs: !!layer.querySelector('.gscreen'), stillArmed: btn.dataset.armed === 'done' };
    });
    wrap('NEXT and Nice both work on the first tap and keep .gscreen',
      nextBtn.has && nextBtn.cleared && nextBtn.locked && nextBtn.ignoredWhileLocked && nextBtn.enabled && nextBtn.armed && nextBtn.stillGs && nextBtn.stillArmed, JSON.stringify(nextBtn));

    const cd = await q.evaluate(() => {
      const win = NWC.currentWindow() || { start: Date.now() - 1000, end: Date.now() + 1000 };
      const until = NWC.setGymCooldown(win);
      const left = NWC.gymCoolingMs();
      __ws.refreshSpots && __ws.refreshSpots(true);
      const gym = (__ws.spots || []).find(s => s.kind === 'nwcgym');
      const m = __ws.markers && __ws.markers.get && gym && __ws.markers.get(gym.id);
      const el = m && m.getElement && m.getElement();
      const pill = el && el.querySelector('.gym-cd-pill');
      return {
        left,
        untilOk: until > Date.now(),
        coolingClass: !!(el && el.classList.contains('cooldown')),
        pillShown: !!(pill && !pill.classList.contains('hidden') && pill.textContent),
        pillText: pill && pill.textContent
      };
    });
    wrap('After a clear, the red gym is on a respawn timer with a visible pill',
      cd.left > 0 && cd.untilOk && cd.coolingClass && cd.pillShown, JSON.stringify(cd));

    const forced = await q.evaluate(() => {
      const ok = NWC.spawnRaidNow();
      const left = NWC.gymCoolingMs();
      return { ok, left };
    });
    wrap('Spawn raid now clears the gym cooldown and forces a window',
      forced.ok && forced.left === 0, JSON.stringify(forced));

    const timing = await q.evaluate(() => {
      const layer = document.createElement('div');
      layer.className = 'layer-item';
      layer.innerHTML = '<div class="gscreen"><div class="nwc-raid"><div class="nwc-raid-stage" id="nwc-timing-host"></div></div></div>';
      document.body.appendChild(layer);
      NWC.openNwcTiming(layer, { pow: 90, name: 'Power Loop' }, res => {});
      const ov = layer.querySelector('#nwc-timing');
      const mover = layer.querySelector('#nwc-timing-mover');
      const target = layer.querySelector('#nwc-timing-target');
      const ok = !!(ov && mover && target && target.textContent.indexOf('HIT') >= 0);
      if (ov) ov.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      layer.remove();
      return { ok };
    });
    wrap('WeBleedMan fight opens the target + shrinking/moving circle overlay',
      timing.ok, JSON.stringify(timing));

    const closet = await q.evaluate(() => {
      const catalog = (window.WS_DATA && WS_DATA.CLOTHES_CATALOG) || [];
      const keys = catalog.map(i => i.key);
      const save = __ws.save;
      save.ownedClothes = save.ownedClothes || [];
      const aliases = { 'acc:nwc_socks': 'acc:nwcSocks', 'acc:nwc-socks': 'acc:nwcSocks', 'acc:nwc_sweatband': 'acc:nwcSweatband', 'acc:nwc-sweatband': 'acc:nwcSweatband' };
      const mixed = ['acc:nwcSocks', 'acc:nwc_sweatband'];
      const remapped = Array.from(new Set(mixed.map(k => aliases[k] || k)));
      for (const k of ['hat:nwc_cap', 'hat:nwc_bucket', 'shoe:crocs', 'top:nwc_hoodie', 'acc:nwcSocks', 'acc:nwcSweatband']) {
        if (!save.ownedClothes.includes(k)) save.ownedClothes.push(k);
      }
      if (__ws.closeAll) __ws.closeAll();
      __ws.openCustomizer({ tab: 'clothes', clothCat: 'shoe' });
      const sock = document.querySelector('[data-tog="nwcSocks"]');
      const shoeColor = Array.from(document.querySelectorAll('.card-title')).some(el => el.textContent.includes('Shoe Color'));
      if (__ws.closeAll) __ws.closeAll();
      __ws.openCustomizer({ tab: 'clothes', clothCat: 'hat' });
      const sweat = document.querySelector('[data-tog="nwcSweatband"]');
      const cap = document.querySelector('[data-v="nwc_cap"]');
      const bucket = document.querySelector('[data-v="nwc_bucket"]');
      if (__ws.closeAll) __ws.closeAll();
      return {
        hasSockKey: keys.includes('acc:nwcSocks'),
        hasSweatKey: keys.includes('acc:nwcSweatband'),
        remapped: remapped.join(','),
        sockTile: !!(sock && sock.textContent.includes('WeBleed Socks')),
        sweatTile: !!(sweat && sweat.textContent.includes('WeBleed Sweatband')),
        capTile: !!cap,
        bucketTile: !!bucket,
        shoeColor
      };
    });
    wrap('b88 sock/sweatband keys stay in the catalog and show as Footwear/Hats tiles when owned',
      closet.hasSockKey && closet.hasSweatKey && closet.remapped === 'acc:nwcSocks,acc:nwcSweatband' && closet.sockTile && closet.sweatTile && closet.capTile && closet.bucketTile && closet.shoeColor,
      JSON.stringify(closet));

    const exclusive = await q.evaluate(() => {
      const P = window.WS_PLAYER;
      const both = P.normalizeAvatar({ hat: 'nwc_cap', nwcSweatband: true, hair: 'spiky' });
      const bandOnly = P.syncHatAndSweatband({ hat: 'nwc_cap', nwcSweatband: true }, 'band');
      const hatOnly = P.syncHatAndSweatband({ hat: 'cap_fwd', nwcSweatband: true }, 'hat');
      const layersBand = P.listLayers({ hat: 'none', nwcSweatband: true, hair: 'spiky', body: 'm' }, {}).map(l => l.key);
      const layersHood = P.listLayers({ hat: 'none', nwcSweatband: true, hair: 'hoodup', body: 'm' }, {}).map(l => l.key);
      const layersHat = P.listLayers({ hat: 'nwc_cap', nwcSweatband: true, hair: 'spiky', body: 'm' }, {}).map(l => l.key);
      const underHair = (() => {
        const keys = P.listLayers({ hat: 'none', nwcSweatband: true, hair: 'spiky', body: 'm' }, {});
        const bi = keys.findIndex(l => /sweatband/.test(l.key));
        const hi = keys.findIndex(l => l.key === 'hair_spiky_front');
        return bi >= 0 && hi > bi;
      })();
      // Closet click path: equip band while a hat is on, then a hat while the band is on.
      const save = __ws.save;
      save.ownedClothes = save.ownedClothes || [];
      if (!save.ownedClothes.includes('acc:nwcSweatband')) save.ownedClothes.push('acc:nwcSweatband');
      if (!save.ownedClothes.includes('hat:nwc_cap')) save.ownedClothes.push('hat:nwc_cap');
      save.avatar.hat = 'nwc_cap';
      save.avatar.nwcSweatband = false;
      if (__ws.closeAll) __ws.closeAll();
      __ws.openCustomizer({ tab: 'clothes', clothCat: 'hat' });
      const sweatBtn = document.querySelector('[data-tog="nwcSweatband"]');
      if (sweatBtn) sweatBtn.click();
      const afterBand = { hat: __ws.save.avatar.hat, band: !!__ws.save.avatar.nwcSweatband };
      const capBtn = document.querySelector('[data-v="nwc_cap"]');
      if (capBtn) capBtn.click();
      const afterHat = { hat: __ws.save.avatar.hat, band: !!__ws.save.avatar.nwcSweatband };
      // Randomize should never leave both on
      let randBoth = 0;
      for (let i = 0; i < 40; i++) {
        const r = P.randomAvatar('m', save.ownedClothes, save.cosmetics || []);
        if (r.nwcSweatband && r.hat && r.hat !== 'none') randBoth++;
      }
      if (__ws.closeAll) __ws.closeAll();
      return {
        loadKeepsHat: both.hat === 'nwc_cap' && both.nwcSweatband === false,
        equipBandClearsHat: bandOnly.hat === 'none' && bandOnly.nwcSweatband === true,
        equipHatClearsBand: hatOnly.hat === 'cap_fwd' && hatOnly.nwcSweatband === false,
        bandUnderHair: underHair,
        hoodHidesBand: layersHood.every(k => !/sweatband/.test(k)),
        hatLookHasNoBand: layersHat.every(k => !/sweatband/.test(k)),
        closetBand: afterBand,
        closetHat: afterHat,
        randBoth
      };
    });
    wrap('hat and sweatband are exclusive (load, closet, randomize) and the band sits under front hair',
      exclusive.loadKeepsHat && exclusive.equipBandClearsHat && exclusive.equipHatClearsBand
        && exclusive.bandUnderHair && exclusive.hoodHidesBand && exclusive.hatLookHasNoBand
        && exclusive.closetBand.hat === 'none' && exclusive.closetBand.band === true
        && exclusive.closetHat.hat === 'nwc_cap' && exclusive.closetHat.band === false
        && exclusive.randBoth === 0,
      JSON.stringify(exclusive));


    const raidTapAt = async (width, height) => {
      await q.setViewport({ width, height });
      const setup = await q.evaluate(async (vw, vh) => {
        if (__ws.closeAll) __ws.closeAll();
        window.__nwcLobbyMs = 0; // pt691u: skip the 90 s pre-lobby for this layout check (test hook, never live)
        NWC.spawnRaidNow();
        const win = NWC.currentWindow();
        await NWC.openRaid(win);
        await new Promise(r => setTimeout(r, 500));
        const hint = document.querySelector('#nwc-fight-hint');
        const lab = document.querySelector('#nwc-hp-label');
        const hp0 = lab ? parseInt(lab.textContent, 10) : -1;
        const move = document.querySelector('.nwc-move');
        if (move) move.click();
        const ov = document.querySelector('#nwc-timing');
        const target = document.querySelector('#nwc-timing-target');
        const mover = document.querySelector('#nwc-timing-mover');
        const stage = document.querySelector('.nwc-timing .f2-timing-stage');
        const pad = 1;
        const fullyOn = (el) => {
          if (!el) return false;
          const b = el.getBoundingClientRect();
          return b.width > 8 && b.height > 8 && b.left >= -pad && b.top >= -pad && b.right <= vw + pad && b.bottom <= vh + pad;
        };
        return {
          hint: !!(hint && /Choose a move/i.test(hint.textContent)),
          hp0, overlay: !!ov,
          boxesOn: !!(fullyOn(target) && fullyOn(mover) && fullyOn(stage)),
          vw: window.innerWidth, vh: window.innerHeight
        };
      }, width, height);
      await w(200);
      const fired = await q.evaluate(() => {
        const ov = document.querySelector('#nwc-timing');
        if (!ov) return { ok: false, foot: '' };
        ov.dispatchEvent(new CustomEvent('nwc-test-lock', { detail: { snap: true } }));
        const foot = document.querySelector('#nwc-timing-foot');
        return { ok: true, foot: foot ? foot.textContent : '' };
      });
      await w(1600);
      const after = await q.evaluate(() => {
        const lab = document.querySelector('#nwc-hp-label');
        return { hp1: lab ? parseInt(lab.textContent, 10) : -1 };
      });
      return {
        ...setup, ...after, foot: fired.foot,
        dropped: after.hp1 >= 0 && setup.hp0 >= 0 && after.hp1 < setup.hp0
      };
    };
    const at412 = await raidTapAt(412, 915);
    wrap('412px raid: HIT stays on-screen and a tap drops WeBleedMan HP',
      at412.overlay && at412.boxesOn && at412.dropped && at412.hint && at412.vw === 412,
      JSON.stringify(at412));
    const at360 = await raidTapAt(360, 800);
    wrap('360px raid: HIT stays on-screen and a tap drops WeBleedMan HP',
      at360.overlay && at360.boxesOn && at360.dropped && at360.hint && at360.vw === 360,
      JSON.stringify(at360));
    const koFitAt = async (width, height) => {
      await q.setViewport({ width, height });
      return q.evaluate(async (ms) => {
        if (NWC.preloadKoImage) await NWC.preloadKoImage();
        const layer = document.createElement('div');
        layer.className = 'layer-item';
        layer.style.cssText = 'position:fixed;inset:0;z-index:80;background:#140408;';
        layer.innerHTML = '<div class="gscreen" style="width:100%;height:100%;"><div class="nwc-raid" id="nwc-raid" style="min-height:100%;"><div class="nwc-raid-stage"><img id="nwc-man" class="nwc-man" src="img/nwc/webleedman-idle.webp" alt=""></div></div></div>';
        document.body.appendChild(layer);
        const frames = [];
        const t0 = performance.now();
        const rec = () => {
          const vw = window.innerWidth, vh = window.innerHeight;
          const imgs = layer.querySelectorAll('#nwc-man, #nwc-man-ko, .nwc-man, .nwc-man-ko');
          let overflow = false;
          const boxes = [];
          imgs.forEach(im => {
            const cs = getComputedStyle(im);
            if (cs.display === 'none') return;
            const r = im.getBoundingClientRect();
            const hasArt = ((im.currentSrc || im.getAttribute('src') || '') && im.naturalWidth > 0) || (r.width > 1 && r.height > 1);
            if (!hasArt) return;
            if (r.width > vw + 1 || r.height > vh + 1) overflow = true;
            boxes.push({ w: Math.round(r.width), h: Math.round(r.height), op: Number(cs.opacity) });
          });
          frames.push({ t: Math.round(performance.now() - t0), vw, vh, overflow, boxes });
        };
        rec();
        const iv = setInterval(rec, 16);
        const started = NWC.beginKoFromFight
          ? NWC.beginKoFromFight(layer, { id: 'ko-fit', maxHp: 880, hp: 0, pilots: {}, board: [] })
          : NWC.showKoScene(layer, { id: 'ko-fit', maxHp: 880, hp: 0, pilots: {}, board: [] }, null, null, false);
        await Promise.resolve(started);
        await new Promise(r => setTimeout(r, ms + 40));
        clearInterval(iv);
        rec();
        const vis = frames.flatMap(f => f.boxes);
        const out = {
          vw: window.innerWidth, vh: window.innerHeight, n: frames.length,
          overflow: frames.some(f => f.overflow),
          maxW: vis.length ? Math.max(...vis.map(b => b.w)) : 0,
          maxH: vis.length ? Math.max(...vis.map(b => b.h)) : 0,
          sawKo: !!layer.querySelector('#nwc-ko, #nwc-man-ko')
        };
        layer.remove();
        return out;
      }, 500);
    };
    const ko412 = await koFitAt(412, 915);
    wrap('412px KO: no frame of the sprite is wider or taller than the viewport',
      ko412.n >= 8 && ko412.sawKo && !ko412.overflow && ko412.maxW > 40 && ko412.maxH > 40 && ko412.maxW <= 412 && ko412.maxH <= 915 && ko412.vw === 412,
      JSON.stringify(ko412));
    const ko360 = await koFitAt(360, 800);
    wrap('360px KO: no frame of the sprite is wider or taller than the viewport',
      ko360.n >= 8 && ko360.sawKo && !ko360.overflow && ko360.maxW > 40 && ko360.maxH > 40 && ko360.maxW <= 360 && ko360.maxH <= 800 && ko360.vw === 360,
      JSON.stringify(ko360));

    const reveal = await q.evaluate(async () => {
      const mk = (opts) => {
        const d = {
          mon: 26, name: opts.shiny && opts.red ? 'Blood Milliant' : opts.shiny ? 'Gleam Propula' : 'WeBleed Milliant',
          sex: 'm', shiny: !!opts.shiny, red: !!opts.red, nwcVariant: true, preview: true
        };
        if (window.NWC && NWC.speciesName) d.name = NWC.speciesName(d.mon, true);
        return d;
      };
      const run = async (opts) => {
        const layer = document.createElement('div');
        layer.className = 'layer-item';
        layer.innerHTML = '<div class="gscreen"></div>';
        document.body.appendChild(layer);
        NWC.showCleared(layer, { id: 'rev', maxHp: 10, hp: 0, pilots: {}, board: [] }, mk(opts), null, false);
        const art = layer.querySelector('#nwc-drop-art');
        const btn = layer.querySelector('#nwc-cleared-ok');
        const tag = (layer.querySelector('.nwc-rarity-tag') || {}).textContent || '';
        const charging = art && art.dataset.reveal === 'charge';
        const locked = !!(btn && btn.disabled);
        btn.click();
        const stillLocked = btn.dataset.armed !== 'done';
        layer.querySelector('#nwc-cleared').click();
        await new Promise(r => setTimeout(r, 280));
        const shown = art && art.dataset.reveal === 'shown';
        const nameOn = !!(layer.querySelector('#nwc-drop-name') && layer.querySelector('#nwc-drop-name').classList.contains('on'));
        const enabled = !btn.disabled;
        const blood = layer.querySelectorAll('.nwc-blood-drop').length;
        const twinkle = !!layer.querySelector('.shiny-twinkle-layer, #nwc-reveal-fx');
        btn.click();
        const armed = btn.dataset.armed === 'done';
        try { btn.click(); } catch (e) {}
        const once = btn.dataset.armed === 'done';
        layer.remove();
        return { tag, charging, locked, stillLocked, shown, nameOn, enabled, blood, twinkle, armed, once };
      };
      const red = await run({ red: true, shiny: false });
      const shiny = await run({ red: false, shiny: true });
      const both = await run({ red: true, shiny: true });
      return { red, shiny, both, labels: { red: NWC.dropRarityLabel({ red: true }), shiny: NWC.dropRarityLabel({ shiny: true }), both: NWC.dropRarityLabel({ red: true, shiny: true }) } };
    });
    wrap('Drop reveal: charge then skip, rarity tags, Nice stays one-shot, red burst and shiny FX',
      reveal.labels.red === 'Red Common' && reveal.labels.shiny === 'Shiny Uncommon' && reveal.labels.both === 'Red+Shiny Rare'
      && reveal.red.tag === 'Red Common' && reveal.shiny.tag === 'Shiny Uncommon' && reveal.both.tag === 'Red+Shiny Rare'
      && reveal.red.charging && reveal.red.locked && reveal.red.stillLocked && reveal.red.shown && reveal.red.nameOn && reveal.red.enabled && reveal.red.armed && reveal.red.once
      && reveal.red.blood > 0 && reveal.shiny.twinkle && reveal.both.blood > 0 && reveal.both.twinkle
      && reveal.shiny.armed && reveal.both.armed,
      JSON.stringify(reveal));

    await q.setViewport({ width: 412, height: 915 });

    if (L.errs.length) wrap('no page errors', L.errs.length === 0, L.errs.slice(0, 3).join(' | '));
  } catch (e) {
    wrap('test_nwc ran without throwing', false, String(e && e.stack || e));
  } finally {
    await L.close();
  }
  process.exit(fails ? 1 : 0);
})();
