/* Whoop Scout 3D pilot test layer (test builds only).
   Draws the VRoid 3D pilot (male / female) with hairstyles, male facial hair and the 37 shop clothing items
   on the live map, on a transparent WebGL canvas placed exactly where the 2D pilot canvas (#hero) is.
   Everything is opt-in behind the "3D Pilot" toggle; when it is OFF (or WebGL fails) the original 2D pilot is untouched.
   Choices are saved only in localStorage key ws_pilot3d_v1 (never in the cloud save). */
(function () {
  'use strict';
  // 3D pilots are the real pilot in every channel (release candidate).

  var KEY = 'ws_pilot3d_v1';
  var BASE = 'vroid3d/';
  var SLOTS = {
    female: ['top', 'bottom', 'socks', 'shoes'],
    male: ['top', 'bottom', 'socks', 'shoes', 'gloves']
  };
  var SLOT_LABEL = { top: 'Top', bottom: 'Bottom', socks: 'Socks', shoes: 'Shoes', gloves: 'Gloves' };
  var BEARDS = [['none', 'None'], ['mustache', 'Mustache'], ['goatee', 'Goatee'], ['stubble', 'Stubble'], ['short', 'Short Beard'], ['full', 'Full Beard'], ['long', 'Full Long Beard']];
  var SWATCHES = [
    ['orig', 'Original', null], ['white', 'White', '#f4f4f4'], ['black', 'Black', '#1a1a1a'], ['red', 'Red', '#d8262c'],
    ['blue', 'Blue', '#2456d6'], ['green', 'Green', '#2fa84a'], ['gold', 'Gold', '#e0b030'], ['purple', 'Purple', '#7b3fd1'], ['pink', 'Pink', '#f08cc0']
  ];
  // Default test outfits so the pilot shows dressed on first launch.
  function defaultLook(g) {
    if (g === 'female') return { hair: 3, beard: 'none', hairColor: null, skin: null, items: { top: 'top_t_shirt', bottom: 'bottom_jeans', socks: 'none', shoes: 'shoes_sneakers' }, colors: { top: 'orig', bottom: 'orig', socks: 'orig', shoes: 'orig' } };
    return { hair: 1, beard: 'none', hairColor: null, skin: null, items: { top: 'top_tshirt', bottom: 'bottom_jeans', socks: 'none', shoes: 'shoes_sneakers', gloves: 'none', neck: 'none' }, colors: { top: 'orig', bottom: 'orig', socks: 'orig', shoes: 'orig', gloves: 'orig', neck: 'orig' } };
  }
  var state = { on: true, gender: 'male', anim: 'auto', angle: 0, followCloset: true, looks: { male: defaultLook('male'), female: defaultLook('female') } };
  try {
    var raw = localStorage.getItem(KEY);
    if (raw) {
      var o = JSON.parse(raw);
      if (o && typeof o === 'object') {
        state.on = true; // 3D pilot is always on
        if (o.gender === 'male' || o.gender === 'female') state.gender = o.gender;
        if (o.anim === 'auto' || o.anim === 'idle' || o.anim === 'run') state.anim = o.anim;
        if (typeof o.angle === 'number' && isFinite(o.angle)) state.angle = o.angle;
        if (typeof o.followCloset === 'boolean') state.followCloset = o.followCloset;
        ['male', 'female'].forEach(function (g) {
          if (o.looks && o.looks[g]) {
            var L = state.looks[g], S = o.looks[g];
            if (typeof S.hair === 'number') L.hair = S.hair;
            if (typeof S.beard === 'string') L.beard = S.beard;
            if (hex6(S.hairColor)) L.hairColor = hex6(S.hairColor);
            if (hex6(S.skin)) L.skin = hex6(S.skin);
            SLOTS[g].forEach(function (s) {
              if (S.items && typeof S.items[s] === 'string') L.items[s] = S.items[s];
              if (S.colors && typeof S.colors[s] === 'string') L.colors[s] = S.colors[s];
            });
          }
        });
      }
    }
  } catch (e) { /* ignore */ }
  function saveState() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } }

  // ======================= CLOSET SYNC (ca241) =======================
  // Maps the REAL Whoop Scout closet (save.avatar, edited in Customize Pilot / Wardrobe) onto the existing 3D pieces.
  // Real game body ids: 'm' / 'f'. Items are matched by their exact player.js ids.
  //   tuple = [shape, fixedColor|null, step2]
  //   fixedColor null = use the player's picked colour (a.topColor / a.bottomColor / a.shoeColor)
  //   step2 true      = branded / graphic / glow item shown as a solid-colour 3D garment of the same shape (decals = Step 2)
  var MAP = {
    body: { m: 'male', f: 'female' },
    // 2D hairstyles -> 3D hair index. Male 3D hair: 1 = short buzz, 2 = messy medium, 3 = neat short with bangs.
    // Female 3D hair: 1 long straight + bangs, 2 long layered, 3 chin bob, 4 short layered, 5 twin tails, 6 bob + bangs,
    // 7 long braid, 8 long straight, 9 short bob, 10 ponytail, 11 long. There is no bald 3D hair.
    hair: {
      // Male closet styles are passed by id; src/male_closet_hair.js builds each one.
      male:   { bald: 'bald', buzz: 'buzz', fade: 'fade', crop: 'crop', sidepart: 'sidepart', spiky: 'spiky', curly: 'curly', wolf: 'wolf', bob: 'bob',
                long_straight: 'long_straight', long_wavy: 'long_wavy', ponytail: 'ponytail', twintails: 'twintails', bun: 'bun', hoodup: 'hoodup' },
      female: { bald: 12, buzz: 13, fade: 16, crop: 14, sidepart: 20, spiky: 17, curly: 18, wolf: 19, bob: 3,
                long_straight: 1, long_wavy: 2, ponytail: 10, twintails: 5, bun: 15, hoodup: 21 }
    },
    // 2D facial hair -> 3D beard. 'short' (short beard) -> 3D 'short' (trimmed short beard); 3D 'mustache' has no 2D match.
    beard: { none: 'none', stubble: 'stubble', goatee: 'goatee', short: 'short', full: 'full', long: 'long' },
    top: {
      pullover_hoodie: ['hoodie', null, true],
      zip_hoodie:      ['hoodie', null, true],
      varsity:         ['jacket', null, true],
      windbreaker:     ['jacket', null, true],
      flannel:         ['shirt', null, true],
      jersey:          ['longsleeve', null, true],
      tee:             ['tee', null, true],
      leader_frog:            ['hoodie', '#84CC16', true],
      leader_og:              ['hoodie', '#991B1B', true],
      leader_gold:            ['hoodie', '#EAB308', true],
      leader_mopar_hoodie:    ['hoodie', '#F36F10', true],
      leader_skittles_hoodie: ['hoodie', '#767C88', true],
      leader_carbon:          ['jacket', '#334155', true],
      leader_mist:            ['jacket', '#3B1F5C', true],
      leader_vest:            ['shirt', '#94A3B8', true],
      leader_flannel:         ['shirt', '#0D9488', true],
      merch_stickerbomb: ['hoodie', '#1F2937', true],
      merch_90_hoodie:   ['hoodie', '#18181B', true],
      merch_il_tee:      ['tee', '#1E1B4B', true],
      merch_90_tee:      ['tee', '#DC2626', true],
      hoodie_snowflake:  ['hoodie', '#2A4B8B', true],
      tee_xmastree:      ['tee', '#C20C01', true],
      nwc_jersey:        ['tee', '#1D4ED8', true],
      nwc_champs_tee:    ['tee', null, true],
      nwc_hoodie:        ['hoodie', '#121630', true],
      toxic_hex_hoodie:  ['hoodie', '#15121E', true],
      zeon_zip_hoodie:   ['hoodie', '#1E2A78', true],
      hivis_windbreaker: ['jacket', '#1F2937', true],
      prop_wash_jersey:  ['tee', '#0F766E', true],
      loops_varsity:     ['jacket', '#111827', true],
      redline_flannel:   ['shirt', '#B91C1C', true],
      raid_kraken_hoodie:     ['hoodie', '#1E1E2A', true],
      raid_behemoth_hoodie:   ['hoodie', '#3A3226', true],
      raid_moth_hoodie:       ['hoodie', '#481878', true],
      raid_hydra_hoodie:      ['hoodie', '#1A1414', true],
      raid_hammerhead_hoodie: ['hoodie', '#DCDCDC', true],
      raid_cobra_hoodie:      ['hoodie', '#1C1C1C', true],
      cosmic_nebula_hoodie:     ['hoodie', '#2E1065', true],
      cosmic_starfield_zip:     ['hoodie', '#0B1437', true],
      cosmic_rocket_varsity:    ['jacket', '#0F172A', true],
      cosmic_supernova_flannel: ['shirt', '#4C1D95', true],
      cosmic_comet_windbreaker: ['jacket', '#111827', true],
      cosmic_orbit_jersey:      ['tee', '#172554', true],
      cosmic_alien_tee:         ['tee', '#18181B', true]
    },
    topMesh: {
      male:   { hoodie: 'top_hoodie', jacket: 'top_jacket_stripe', shirt: 'top_dress_shirt', tee: 'top_tshirt', longsleeve: 'top_hoodie' },
      female: { hoodie: 'top_hoodie', jacket: 'top_hoodie', shirt: 'top_button_up', tee: 'top_t_shirt', longsleeve: 'top_hoodie' }
    },
    bottom: {
      jeans: ['jeans', null, false],
      cargo: ['cargo', null, false],
      joggers: ['joggers', null, true],
      shorts: ['shorts', null, false],
      skirt_leggings: ['skirt', null, false],
      urban_camo_cargo: ['cargo', '#4B5563', true],
      acid_wash_jeans: ['jeans', '#2F5FA8', true],
      raid_kraken_pants: ['cargo', '#1E1E2A', true],
      raid_behemoth_pants: ['cargo', '#36322A', true],
      raid_moth_pants: ['cargo', '#421E72', true],
      raid_hydra_pants: ['cargo', '#1E1212', true],
      raid_hammerhead_pants: ['cargo', '#D0D0D0', true],
      raid_cobra_pants: ['cargo', '#141414', true],
      cosmic_galaxy_jeans: ['jeans', '#124266', true],
      cosmic_moon_cargo: ['cargo', '#A2AEBA', true],
      cosmic_star_joggers: ['joggers', '#12121E', true],
      cosmic_ufo_shorts: ['shorts', '#127266', true],
      cosmic_starlight_skirt: ['skirt', '#8A1EBA', true]
    },
    // male 3D: jeans, baggy dress pants (loose), dress pants (slim), shorts, board shorts.
    // female 3D: jeans, cuffed pants, stripped pants (slim), shorts, skirt, strappy pants.
    bottomMesh: {
      male:   { jeans: 'bottom_jeans', cargo: 'bottom_baggy_dress_pants', joggers: 'bottom_dress_pants', shorts: 'bottom_shorts', skirt: 'bottom_jeans' },
      female: { jeans: 'bottom_jeans', cargo: 'bottom_cuffed_pants', joggers: 'bottom_stripped_pants', shorts: 'bottom_shorts', skirt: 'bottom_skirt' }
    },
    shoe: {
      sneakers: ['sneaker', null, false],
      hightops: ['hightop', null, false],
      boots: ['boot', null, false],
      slipons: ['slipon', null, false],
      crocs: ['croc', '#C0392B', true],
      toxic_hightops: ['hightop', '#1C1917', true],
      raid_kraken_boots: ['boot', '#262626', true],
      raid_behemoth_boots: ['boot', '#4A3420', true],
      raid_moth_boots: ['boot', '#361E5A', true],
      raid_hydra_boots: ['boot', '#161616', true],
      raid_hammerhead_boots: ['boot', '#565660', true],
      raid_cobra_boots: ['boot', '#141414', true],
      cosmic_stardust_sneakers: ['sneaker', '#1E1E4E', true],
      cosmic_nebula_hightops: ['hightop', '#361266', true],
      cosmic_moonwalk_boots: ['boot', '#D6D6E0', true],
      cosmic_alien_slipons: ['slipon', '#16261A', true],
      cosmic_alien_clogs: ['clog', '#3FAE66', true]
    },
    // male 3D has no boots / sandals: boots -> Chucks high-tops, crocs / clogs -> low Sneakers.
    shoeMesh: {
      male:   { sneaker: 'shoes_sneakers', hightop: 'shoes_chucks', boot: 'shoes_boots', slipon: 'shoes_slipons', croc: 'shoes_clogs', clog: 'shoes_clogs' },
      female: { sneaker: 'shoes_sneakers', hightop: 'shoes_chucks', boot: 'shoes_boots', slipon: 'shoes_slipons', croc: 'shoes_clogs', clog: 'shoes_clogs' }
    },
    socks: {
      male:   { nwcSocks: 'socks_tall' },
      female: { nwcSocks: 'socks_high' }
    },
    socksColor: { nwcSocks: '#DC2626' },
    defaults: { top: 'pullover_hoodie', topColor: '#FF7A45', bottom: 'jeans', bottomColor: '#1E3A8A', shoe: 'sneakers', shoeColor: '#F8FAFC', hair: 'spiky' }
  };
  // Slots the 3D pilots do not have yet (Step 3): hats, eyewear / FPV goggles, packs / drone bags (+ raid bag skins),
  // and small accessories (headphones, neck goggles, nose ring, foam finger, sweatband, raid forehead goggles).

  function hex6(v) { return (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)) ? v.toUpperCase() : null; }
  function own(o, k) { return !!o && typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k); }

  // Pure mapping: real avatar object -> 3D look. Never throws; missing / unknown values fall back to the game defaults.
  function resolveAppearance(a) {
    a = (a && typeof a === 'object') ? a : {};
    var D = MAP.defaults;
    var g = MAP.body[a.body] || 'male';
    var notes = [];
    var hairId = own(MAP.hair[g], a.hair) ? a.hair : D.hair;
    var hair = MAP.hair[g][hairId];
    var beard = (g === 'male' && own(MAP.beard, a.beard)) ? MAP.beard[a.beard] : 'none';
    var faceNum = Number(a.face);
    var face = (isFinite(faceNum) && Math.floor(faceNum) === faceNum && faceNum >= 0 && faceNum <= 7) ? faceNum : 0;

    var topId = own(MAP.top, a.top) ? a.top : D.top;
    if (topId !== a.top) notes.push('unknown top');
    var T = MAP.top[topId];
    var topColor = T[1] || hex6(a.topColor) || D.topColor;

    var botId = own(MAP.bottom, a.bottom) ? a.bottom : D.bottom;
    if (botId !== a.bottom) notes.push('unknown bottom');
    var B = MAP.bottom[botId];
    if (B[0] === 'skirt' && g === 'male') { botId = D.bottom; B = MAP.bottom[botId]; notes.push('skirt is female-only, jeans used'); }
    var botColor = B[1] || hex6(a.bottomColor) || D.bottomColor;

    var shoeId = own(MAP.shoe, a.shoe) ? a.shoe : D.shoe;
    if (shoeId !== a.shoe) notes.push('unknown shoe');
    var S = MAP.shoe[shoeId];
    var shoeColor = S[1] || hex6(a.shoeColor) || D.shoeColor;

    var socksOn = !!a.nwcSocks;
    var items = { top: MAP.topMesh[g][T[0]], bottom: MAP.bottomMesh[g][B[0]], socks: socksOn ? MAP.socks[g].nwcSocks : 'none', shoes: MAP.shoeMesh[g][S[0]] };
    var colors = { top: topColor, bottom: botColor, socks: socksOn ? MAP.socksColor.nwcSocks : 'orig', shoes: shoeColor };
    if (g === 'male') { items.gloves = 'none'; items.neck = 'none'; colors.gloves = 'orig'; colors.neck = 'orig'; }
    var hairColor = hex6(a.hairColor) || '#1C1917';   // beard uses the same hairColor in player.js
    var skin = hex6(a.skin) || '#F5CBA7';
    return {
      gender: g, hair: hair, beard: beard, face: face, hairColor: hairColor, skin: skin, items: items, colors: colors,
      source: { body: a.body, hair: a.hair, beard: a.beard, face: a.face, hairColor: a.hairColor, skin: a.skin, top: a.top, topColor: a.topColor, bottom: a.bottom, bottomColor: a.bottomColor,
        shoe: a.shoe, shoeColor: a.shoeColor, nwcSocks: socksOn },
      resolved: { hair: hairId, top: topId, bottom: botId, shoe: shoeId },
      step2: { top: !!T[2], bottom: !!B[2], shoes: !!S[2] },
      // CA-243: exact catalog ids for printed / decal garments (null = plain proxy garment)
      fx: { top: T[2] ? topId : null, bottom: B[2] ? botId : null, shoes: S[2] ? shoeId : null,
        topColor: topColor, bottomColor: botColor, full: raidFullSet(a, topId, botId, shoeId) },
      gear3d: {
        hat: (a && typeof a.hat === 'string') ? a.hat : 'none',
        hatColor: hex6(a && a.hatColor) || '#0EA5E9',
        eyewear: (a && typeof a.eyewear === 'string') ? a.eyewear : 'none',
        pack: (a && typeof a.packSkin === 'string' && a.packSkin) ? a.packSkin : ((a && typeof a.pack === 'string') ? a.pack : 'none'),
        packColor: hex6(a && a.packColor) || '#14B8A6',
        fpvGoggles: !!(a && a.fpvGoggles),
        raidGoggles: (a && typeof a.raidGoggles === 'string') ? a.raidGoggles : '',
        headphones: !!(a && a.headphones),
        neckGoggles: !!(a && a.neckGoggles),
        // Nose ring and foam finger are no longer drawn on the 3D pilot (Heads, Dec 25); 2D game data untouched.
        noseRing: false,
        foamFinger: false,
        nwcSocks: !!(a && a.nwcSocks),
        nwcSweatband: !!(a && a.nwcSweatband),
        full: raidFullSet(a, topId, botId, shoeId)
      },
      notes: notes
    };
  }

  // Full raid set, same rule as player.js raidSetGlow: hoodie + raid goggles + pants + boots of one boss.
  var RAID_FX_BOSSES = ['kraken', 'behemoth', 'moth', 'hydra', 'hammerhead', 'cobra'];
  function raidFullSet(a, topId, botId, shoeId) {
    var gog = a && typeof a.raidGoggles === 'string' ? a.raidGoggles : '';
    for (var i = 0; i < RAID_FX_BOSSES.length; i++) {
      var b = RAID_FX_BOSSES[i];
      if (topId === 'raid_' + b + '_hoodie' && gog === 'raid_' + b + '_goggles' && botId === 'raid_' + b + '_pants' && shoeId === 'raid_' + b + '_boots') return b;
    }
    return null;
  }
  function applyGarmentFx(api, L) {
    if (!api || typeof api.setGarmentFx !== 'function') return null;
    var fx = (L && L.fx) || { top: null, bottom: null, shoes: null, full: null };
    // Pass the real closet top id (plain proxy tops included) so the engine's Hood Up gate knows the exact top.
    var realTop = (L && L.resolved && L.resolved.top) ? L.resolved.top : (fx.top || null);
    return api.setGarmentFx({ top: realTop, bottom: fx.bottom || null, shoes: fx.shoes || null, topColor: fx.topColor || null, bottomColor: fx.bottomColor || null, full: fx.full || null });
  }
  function applyStep3Gear(api, L) {
    if (!api || typeof api.setStep3Gear !== 'function') return null;
    return api.setStep3Gear((L && L.gear3d) || {});
  }

  function realAvatar() {
    try {
      var ws = window.__ws;
      if (ws && ws.saveLoaded === false) return null;
      var sv = ws && ws.save;
      if (!sv) return null;
      var P = window.WS_PLAYER;
      if (P && typeof P.resolveAvatar === 'function') return P.resolveAvatar(sv.avatar, sv.gear);
      return sv.avatar || null;
    } catch (e) { return null; }
  }
  var closetLook = null, closetSig = null, closetTimer = 0;
  function lookSig(L) { return L ? JSON.stringify([L.gender, L.hair, L.beard, L.face, L.items, L.colors, L.hairColor, L.skin, L.fx || null, L.gear3d || null]) : ''; }
  function refreshCloset() {
    var a = realAvatar();
    if (!a && !closetLook) return false;
    var L;
    try { L = resolveAppearance(a || {}); } catch (e) { L = resolveAppearance({}); }
    var sig = lookSig(L);
    if (sig === closetSig) return false;
    closetLook = L; closetSig = sig;
    return true;
  }
  function following() { return !!state.followCloset; }
  function savedAvatarGender() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k || k.indexOf('whoopscout.save') !== 0) continue;
        var o = JSON.parse(localStorage.getItem(k) || 'null');
        var b = o && o.avatar && o.avatar.body;
        if (b === 'f' || b === 'female') return 'female';
        if (b === 'm' || b === 'male') return 'male';
      }
    } catch (e) { /* ignore */ }
    return null;
  }
  function curGender() {
    if (following()) {
      if (!closetLook) refreshCloset();
      if (closetLook) return closetLook.gender;
      // Save not loaded yet: use the pilot saved on this phone so the right body loads first time.
      var g = savedAvatarGender();
      if (g) return g;
    }
    return state.gender;
  }
  function manualLook(g) {
    var L = state.looks[g];
    if (L.hairColor && L.skin) return L;
    if (!closetLook) refreshCloset();
    var M = {}, k;
    for (k in L) if (Object.prototype.hasOwnProperty.call(L, k)) M[k] = L[k];
    M.hairColor = L.hairColor || (closetLook && closetLook.hairColor) || '#1C1917';
    M.skin = L.skin || (closetLook && closetLook.skin) || '#F5CBA7';
    return M;
  }
  function curLook(g) {
    if (following()) { if (!closetLook) refreshCloset(); if (closetLook && closetLook.gender === g) return closetLook; }
    return manualLook(g);
  }
  // Leaving closet mode: copy what is on screen into the manual preview look, so nothing jumps.
  function enterManual() {
    if (!following()) return;
    if (closetLook) {
      var g = closetLook.gender;
      var L = state.looks[g];
      L.hair = closetLook.hair; L.beard = closetLook.beard; L.face = closetLook.face;
      L.hairColor = closetLook.hairColor; L.skin = closetLook.skin;
      SLOTS[g].forEach(function (s) { L.items[s] = closetLook.items[s]; L.colors[s] = closetLook.colors[s]; });
      L.fx = closetLook.fx ? JSON.parse(JSON.stringify(closetLook.fx)) : null;
      L.gear3d = closetLook.gear3d ? JSON.parse(JSON.stringify(closetLook.gear3d)) : null;
      state.gender = g;
    }
    state.followCloset = false;
  }
  function setFollowCloset(on) {
    on = !!on;
    if (on === following()) { if (drawerOpen()) renderDrawer(); return; }
    if (on) { state.followCloset = true; refreshCloset(); }
    else enterManual();
    saveState();
    syncGenderToCloset();
    applyCurrentLook();
    if (drawerOpen()) { loadManifest(curGender()).then(renderDrawer, renderDrawer); renderDrawer(); }
  }
  // Switch the engine when the wanted pilot (closet body or manual choice) differs from the loaded one.
  function syncGenderToCloset() {
    var g = curGender();
    if (!state.on || failed) return;
    if ((engine && engineGender !== g) || (loading && loadingGender && loadingGender !== g)) swapGender(g);
    else if (!engine && !loading) startEngine();
  }
  var applySeq = 0;
  function applyCurrentLook() {
    if (!engine || !active) { lookDirty = true; return Promise.resolve(); }
    var api = engine, g = engineGender;
    if (g !== curGender()) return Promise.resolve();
    var L = curLook(g);
    var seq = ++applySeq;
    function live() { return seq === applySeq && engine === api; }
    var curOut = api.outfit ? api.outfit() : null;
    var curItems = (curOut && curOut.items) || {};
    var curColors = (curOut && curOut.colors) || {};
    var curFx = api.garmentFx ? api.garmentFx() : null;
    var curFxWant = (curFx && curFx.want) || {};
    var chain = Promise.resolve().then(function () { return live() ? applyPilotColors(api, L) : null; });
    if (!api.hair || api.hair() !== L.hair) {
      chain = chain.then(function () { return live() ? api.setHair(L.hair) : null; });
    }
    if (g === 'male' && (!api.beard || api.beard() !== L.beard)) {
      chain = chain.then(function () { return live() ? api.setBeard(L.beard) : null; });
    }
    chain = chain.then(function () { return live() ? applyFace(api, L) : null; });
    var spec = {};
    var changedSlots = {};
    SLOTS[g].forEach(function (s) {
      var want = L.items[s] || 'none';
      var have = curItems[s] || 'none';
      if (want !== have) { spec[s] = want; changedSlots[s] = true; }
    });
    chain = chain.then(function () { return live() ? applyGarmentFx(api, L) : null; });
    if (Object.keys(spec).length) {
      chain = chain.then(function () { return live() ? api.setOutfit(spec) : null; });
    }
    SLOTS[g].forEach(function (s) {
      var wantCol = L.colors[s] || 'orig';
      var haveCol = curColors[s] || 'orig';
      var hadFx = !!(curFxWant[s]);
      var wantFx = !!(L.fx && L.fx[s]);
      if (changedSlots[s] || wantCol !== haveCol || (hadFx && !wantFx)) {
        chain = chain.then(function () { return live() ? api.setClothColor(s, wantCol) : null; });
      }
    });
    chain = chain.then(function () { if (!live()) return null; return applyPilotColors(api, L); });
    chain = chain.then(function () { if (!live()) return null; return applyGarmentFx(api, L); });
    chain = chain.then(function () { if (!live()) return null; return applyStep3Gear(api, L); });
    return chain.catch(function (e) { console.warn('pilot3d', e); });
  }
  function closetTick() {
    if (!following() || (covered() && !bootSplashUp())) return;
    var changed = refreshCloset();
    if (!changed) return;
    if (failed) { paintHeroFallback(); return; }
    syncGenderToCloset();
    applyCurrentLook();
    if (drawerOpen()) renderDrawer();
  }
  // ======================= END CLOSET SYNC =======================

  // ---- runtime ----
  var app = null, hero = null, canvas = null, pill = null, drawer = null;
  var engine = null, engineGender = null, loading = false, loadingGender = null, failed = false, loadGen = 0;
  var ctxRetryCount = 0, ctxRetryTimer = 0;
  var bundlePromise = null;
  var manifests = {};
  var active = false;        // 3D currently shown (engine ready and toggle on)
  var rafId = 0, loopOn = false;
  var yaw = 0, worldHeading = 180, targetHeading = null, headingInit = false, curPhi = 28, lastMapBearing = 0;
  var lastT = 0, fpsFrames = 0, fpsT = 0, fpsVal = 0;
  var curAnim = null, lookDirty = false;
  var CW = 132, CH = 156, FEET_FRAC = 0.84, dpr = 1;
  var framing = { radius: 6.95, ty: 0.80, phi: 28 };
  var heroHiddenSaved = null;

  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = function () { res(); };
      s.onerror = function () { rej(new Error('failed to load ' + src)); };
      document.head.appendChild(s);
    });
  }
  function loadBundle() {
    if (window.Pilot3DEngine) return Promise.resolve();
    if (!bundlePromise) bundlePromise = loadScript(BASE + 'pilot3d.bundle.js');
    return bundlePromise;
  }
  function loadManifest(g) {
    if (manifests[g]) return Promise.resolve(manifests[g]);
    var dir = g === 'female' ? 'female_clothes/' : 'male_clothes/';
    return fetch(BASE + dir + 'manifest.json').then(function (r) { if (!r.ok) throw new Error('manifest ' + r.status); return r.json(); }).then(function (m) { manifests[g] = m; return m; });
  }

  // ---------- DOM ----------
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  function buildDom() {
    app = document.getElementById('app') || document.body;
    hero = document.getElementById('hero');
    canvas = el('canvas', 'p3d-canvas');
    canvas.id = 'pilot3d-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    hero.parentNode.insertBefore(canvas, hero.nextSibling);

    pill = null;

    drawer = el('div', 'p3d-drawer');
    drawer.id = 'p3d-drawer';
    app.appendChild(drawer);
    drawer.addEventListener('click', onDrawerClick);
    drawer.addEventListener('change', onDrawerChange);
    drawer.addEventListener('input', onDrawerInput);
    // keep map gestures from starting inside the drawer
    ['touchstart', 'touchmove', 'pointerdown', 'mousedown', 'wheel'].forEach(function (ev) {
      drawer.addEventListener(ev, function (e) { e.stopPropagation(); });

    });
  }

  function seg(name, opts, cur) {
    var h = '<div class="p3d-seg" data-seg="' + name + '">';
    opts.forEach(function (o) { h += '<button type="button" data-val="' + o[0] + '"' + (String(cur) === String(o[0]) ? ' class="on"' : '') + '>' + o[1] + '</button>'; });
    return h + '</div>';
  }
  function toggleHtml(on) { return '<button type="button" class="toggle p3d-toggle' + (on ? ' on' : '') + '" data-act="toggle" aria-label="3D Pilot"></button>'; }

  function renderDrawer() {
    if (!drawer) return;
    var g = curGender(), L = curLook(g);
    var h = '';
    h += '<div class="p3d-head"><b>3D Pilot <small>test</small></b><span class="p3d-fps" id="p3d-fps"></span><button type="button" class="p3d-x" data-act="close" aria-label="Close">&#10005;</button></div>';
    h += '<div class="p3d-row"><span class="p3d-lbl">3D Pilot</span>' + toggleHtml(state.on) + '</div>';
    h += '<div class="p3d-row"><span class="p3d-lbl">Follow Closet</span><button type="button" class="toggle p3d-toggle' + (following() ? ' on' : '') + '" data-act="follow" aria-label="Follow Closet"></button>' +
      (following() ? '<span class="p3d-hint">Matches your Customize Pilot look</span>' : '<button type="button" class="p3d-mini" data-act="follow-on">Sync from Closet</button>') + '</div>';
    if (!following()) h += '<div class="p3d-note p3d-preview-note">Manual preview. Turn on Follow Closet to match your real look again.</div>';
    if (failed) h += '<div class="p3d-note">3D could not start on this device, showing the 2D pilot.</div>';
    h += '<div class="p3d-row"><span class="p3d-lbl">Pilot</span>' + seg('gender', [['male', 'Male'], ['female', 'Female']], g) + '</div>';
    var hairOpts = [];
    var hc = g === 'female' ? 11 : 3;
    for (var i = 1; i <= hc; i++) hairOpts.push([String(i), String(i)]);
    h += '<div class="p3d-row p3d-row-wrap"><span class="p3d-lbl">Hair</span>' + seg('hair', hairOpts, L.hair) + '</div>';
    if (g === 'male') {
      var bh = '<select class="p3d-sel" data-sel="beard">';
      BEARDS.forEach(function (b) { bh += '<option value="' + b[0] + '"' + (L.beard === b[0] ? ' selected' : '') + '>' + b[1] + '</option>'; });
      h += '<div class="p3d-row"><span class="p3d-lbl">Facial hair</span>' + bh + '</select></div>';
    }
    var mf = manifests[g];
    SLOTS[g].forEach(function (s) {
      var sh = '<select class="p3d-sel" data-slot="' + s + '"><option value="none">None</option>';
      if (mf) mf.items.forEach(function (it) { if (it.slot === s) sh += '<option value="' + it.id + '"' + (L.items[s] === it.id ? ' selected' : '') + '>' + it.name + '</option>'; });
      sh += '</select>';
      var sw = '<div class="p3d-sw" data-swslot="' + s + '">';
      SWATCHES.forEach(function (c) {
        var on = (L.colors[s] || 'orig') === c[0];
        sw += '<button type="button" data-color="' + c[0] + '" title="' + c[1] + '" aria-label="' + c[1] + '"' + (c[2] ? ' style="background:' + c[2] + '"' : ' class="orig"') + (on ? ' data-on="1"' : '') + '></button>';
      });
      sw += '</div>';
      h += '<div class="p3d-slot"><div class="p3d-row"><span class="p3d-lbl">' + SLOT_LABEL[s] + '</span>' + sh + '</div>' + sw + '</div>';
    });
    h += '<div class="p3d-row"><span class="p3d-lbl">Animation</span>' + seg('anim', [['auto', 'Auto'], ['idle', 'Idle'], ['run', 'Run']], state.anim) + '</div>';
    h += '<div class="p3d-row"><span class="p3d-lbl">Angle</span><input type="range" class="p3d-angle" data-range="angle" min="-180" max="180" step="1" value="' + state.angle + '"><button type="button" class="p3d-mini" data-act="reset-angle">Reset</button></div>';
    drawer.innerHTML = h;
    drawer.classList.toggle('p3d-off', !state.on);
  }

  function drawerOpen() { return drawer && drawer.classList.contains('open'); }
  function toggleDrawer(force) {
    var open = force === undefined ? !drawerOpen() : !!force;
    drawer.classList.toggle('open', open);
    if (pill) pill.classList.toggle('open', open);
    if (canvas) canvas.classList.toggle('p3d-preview', open);
    if (open) { if (following()) refreshCloset(); loadManifest(curGender()).then(renderDrawer, renderDrawer); renderDrawer(); }
  }

  function onDrawerClick(e) {
    var t = e.target;
    while (t && t !== drawer && t.tagName !== 'BUTTON') t = t.parentNode;
    if (!t || t === drawer) return;
    var act = t.getAttribute('data-act');
    if (act === 'close') { toggleDrawer(false); return; }
    if (act === 'toggle') { setOn(!state.on); return; }
    if (act === 'follow') { setFollowCloset(!following()); return; }
    if (act === 'follow-on') { setFollowCloset(true); return; }
    if (act === 'reset-angle') { state.angle = 0; saveState(); renderDrawer(); return; }
    if (t.getAttribute('data-color')) {
      var slot = t.parentNode.getAttribute('data-swslot');
      setColor(slot, t.getAttribute('data-color'));
      renderDrawer();
      return;
    }
    var segEl = t.parentNode;
    var name = segEl && segEl.getAttribute('data-seg');
    if (!name) return;
    var v = t.getAttribute('data-val');
    if (name === 'gender') setGender(v);
    else if (name === 'hair') setHair(parseInt(v, 10));
    else if (name === 'anim') { state.anim = v; saveState(); renderDrawer(); }
  }
  function onDrawerChange(e) {
    var t = e.target;
    if (t.getAttribute('data-slot')) setItem(t.getAttribute('data-slot'), t.value);
    else if (t.getAttribute('data-sel') === 'beard') setBeard(t.value);
  }
  function onDrawerInput(e) {
    var t = e.target;
    if (t.getAttribute('data-range') === 'angle') { state.angle = Number(t.value) || 0; saveState(); }
  }

  // ---------- settings row ----------
  function injectSettings() { return;
    var card = document.getElementById('st-map-card');
    if (!card || document.getElementById('st-pilot3d-row')) return;
    var row = el('div', 'row');
    row.id = 'st-pilot3d-row';
    row.style.marginTop = '12px';
    row.innerHTML = '<div class="grow"><div style="font-size:13px;font-weight:900;">3D Pilot</div><div class="muted">Test build: show the 3D pilot on the map. Off = the original 2D pilot.</div></div>' +
      '<button type="button" class="toggle' + (state.on && !failed ? ' on' : '') + '" id="st-pilot3d"></button>' +
      '<button type="button" class="btn-ghost" id="st-pilot3d-open" style="margin-left:8px;padding:6px 10px;">Wardrobe</button>';
    var anchor = document.getElementById('st-any-row');
    if (anchor && anchor.parentNode === card) card.insertBefore(row, anchor.nextSibling); else card.appendChild(row);
    document.getElementById('st-pilot3d').onclick = function (e) { setOn(!state.on); e.currentTarget.classList.toggle('on', state.on && !failed); };
    document.getElementById('st-pilot3d-open').onclick = function () {
      var closer = card.closest ? card.closest('.layer-item') : null;
      var btn = closer ? closer.querySelector('[data-close]') : null;
      if (btn) btn.click();
      toggleDrawer(true);
    };
  }
  function syncSettingsToggle() {
    var b = document.getElementById('st-pilot3d');
    if (b) b.classList.toggle('on', state.on && !failed);
  }

  // ---------- engine lifecycle ----------
  function clearHeroFallback() {
    if (!hero) return;
    try {
      hero._p3d = null;
      var ctx = hero.getContext && hero.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, hero.width, hero.height);
    } catch (e) { /* ignore */ }
  }
  function drawHeroBadgeFallback() {
    if (!hero) return;
    try {
      var ctx = hero.getContext && hero.getContext('2d');
      if (!ctx) return;
      var w = hero.width || 288, h = hero.height || 288;
      ctx.clearRect(0, 0, w, h);
      var cx = w * 0.5, cy = h * 0.78;
      ctx.fillStyle = 'rgba(15,23,42,0.28)';
      ctx.beginPath(); ctx.ellipse(cx, cy + 16, 46, 16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0EA5E9';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(cx, cy - 36, 42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#F5CBA7';
      ctx.beginPath(); ctx.arc(cx, cy - 92, 28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } catch (e) { /* ignore */ }
  }
  function paintHeroFallback() {
    if (!hero) return;
    hero.style.opacity = '';
    try {
      var ws = window.__ws;
      var sv = ws && ws.save;
      if (sv && window.Pilot3DPortraits && typeof window.Pilot3DPortraits.attach === 'function' && (!window.Pilot3DPortraits.failed || !window.Pilot3DPortraits.failed())) {
        window.Pilot3DPortraits.attach(hero, 'full', sv.avatar, sv.gear, true);
        return;
      }
    } catch (e) { /* fall through */ }
    drawHeroBadgeFallback();
  }
  function setHeroHidden(hidden) {
    if (!hero) return;
    hero.style.opacity = hidden ? '0' : '';
    if (hidden) clearHeroFallback();
  }

  function destroyEngine() {
    applySeq++;   // drop any closet-sync look still being applied to the old engine
    if (engine) { try { engine.dispose(); } catch (e) { console.warn('pilot3d dispose', e); } }
    engine = null; engineGender = null; curAnim = null;
  }

  function applyLook(api, g, live) {
    function ok() { return !live || live(); }
    if (!ok()) return Promise.resolve();
    var L = curLook(g);
    var spec = {};
    SLOTS[g].forEach(function (s) { spec[s] = L.items[s] || 'none'; });
    var chain = Promise.resolve();
    chain = chain.then(function () { return ok() ? api.setOutfit(spec) : null; });
    SLOTS[g].forEach(function (s) { chain = chain.then(function () { return ok() ? api.setClothColor(s, L.colors[s] || 'orig', true) : null; }); });
    chain = chain.then(function () { return ok() ? applyPilotColors(api, L) : null; });
    chain = chain.then(function () { return ok() ? applyGarmentFx(api, L) : null; });
    chain = chain.then(function () { return ok() ? applyStep3Gear(api, L) : null; });
    chain = chain.then(function () { return ok() ? api.setHair(L.hair) : null; });
    if (g === 'male') chain = chain.then(function () { return ok() ? api.setBeard(L.beard) : null; });
    chain = chain.then(function () { return ok() ? applyFace(api, L) : null; });
    return chain;
  }
  function applyFace(api, L) {
    if (!api || typeof api.setFace !== 'function') return null;
    var f = (L && typeof L.face === 'number') ? L.face : 0;
    return api.setFace(f);
  }
  function applyPilotColors(api, L) {
    if (!api || typeof api.setHairColor !== 'function') return null;
    var hc = L && hex6(L.hairColor) ? hex6(L.hairColor) : '#1C1917';
    var sk = L && hex6(L.skin) ? hex6(L.skin) : '#F5CBA7';
    return Promise.resolve(api.setHairColor(hc)).then(function () { return api.setSkinColor(sk); });
  }

  function startEngine() {
    if (engine || loading || failed || !state.on) return;
    loading = true;
    var gen = ++loadGen;
    var g = curGender();
    loadingGender = g;
    Promise.all([loadBundle(), loadManifest(g).catch(function () { return null; })]).then(function () {
      if (gen !== loadGen || !state.on) return;
      var factory = window.Pilot3DEngine && window.Pilot3DEngine[g];
      if (!factory) throw new Error('3D engine missing');
      var api = factory({ canvas: canvas, base: BASE });
      engine = api; engineGender = g;
      api.__gen = gen;
      sizeCanvas();
      function live() { return gen === loadGen && engine === api && state.on; }
      function applyLookUntilClean() {
        lookDirty = false;
        return applyLook(api, g, live).then(function () {
          if (!live()) return;
          if (lookDirty) return applyLookUntilClean();
        });
      }
      return api.ready().then(function () {
        if (!live()) return;
        return applyLookUntilClean();
      }).then(function () {
        if (!live()) return;
        loading = false;
        loadingGender = null;
        ctxRetryCount = 0;
        active = true;
        document.documentElement.classList.add('p3d-on');
        canvas.style.display = 'block';
        setHeroHidden(true);
        startLoop();
        if (drawerOpen()) renderDrawer();
      });
    }).catch(function (e) {
      // Ignore errors from a stale/cancelled engine load (e.g. disposed during gender swap).
      if (gen !== loadGen) return;
      console.warn('3D pilot unavailable, using fallback pilot:', e);
      loading = false;
      loadingGender = null;
      failed = true;
      fallback2D();
    });
  }

  function fallback2D() {
    active = false;
    stopLoop();
    destroyEngine();
    if (canvas) { canvas.style.display = 'none'; clearCanvas(); }
    document.documentElement.classList.remove('p3d-on');
    setHeroHidden(false);
    paintHeroFallback();
    if (pill) pill.classList.remove('p3d-on');
    syncSettingsToggle();
    if (drawerOpen()) renderDrawer();
  }

  function clearCanvas() {
    try { var gl = canvas.getContext('webgl2') || canvas.getContext('webgl'); if (gl) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); } } catch (e) { }
  }

  function setOn(on) {
    // 3D pilot is always on.
    state.on = true;
    saveState();
    if (state.on) {
      failed = false;
      if (pill) pill.classList.add('p3d-on');
      document.documentElement.classList.add('p3d-on');
      setHeroHidden(true);
      startEngine();
    } else {
      document.documentElement.classList.remove('p3d-on');
      loadGen++;
      loading = false;
      active = false;
      stopLoop();
      destroyEngine();
      canvas.style.display = 'none';
      clearCanvas();
      setHeroHidden(false);
      if (pill) pill.classList.remove('p3d-on');
    }
    syncSettingsToggle();
    if (drawerOpen()) renderDrawer();
  }

  function swapGender(g) {
    // rebuild the engine for the other pilot
    loadGen++;
    active = false;
    loading = false;
    loadingGender = null;
    destroyEngine();
    clearCanvas();
    if (state.on && !failed) startEngine();
  }
  function setGender(g) {
    if (g !== 'male' && g !== 'female') return;
    if (following()) { if (g === curGender()) return; enterManual(); }
    if (g === state.gender) { saveState(); renderDrawer(); return; }
    state.gender = g; saveState();
    swapGender(g);
    loadManifest(g).then(renderDrawer, renderDrawer);
    renderDrawer();
  }

  function withEngine(fn) {
    if (engine && active) {
      try {
        var p = fn(engine);
        if (p && p.catch) return p.catch(function (e) { console.warn('pilot3d', e); });
        return Promise.resolve(p);
      } catch (e) { console.warn('pilot3d', e); }
    }
    return Promise.resolve();
  }
  function setHair(n) { if (!active) lookDirty = true; enterManual(); state.looks[state.gender].hair = n; saveState(); var p = withEngine(function (a) { return a.setHair(n); }); renderDrawer(); return p; }
  function setBeard(b) { if (!active) lookDirty = true; enterManual(); state.looks.male.beard = b; saveState(); if (drawerOpen()) renderDrawer(); return withEngine(function (a) { return a.setBeard(b); }); }
  function setItem(slot, id) {
    if (!active) lookDirty = true;
    enterManual();
    var ML = state.looks[state.gender];
    ML.items[slot] = id; saveState();
    if (ML.fx && (slot === 'top' || slot === 'bottom' || slot === 'shoes')) { ML.fx[slot] = null; ML.fx.full = null; }
    if (drawerOpen()) renderDrawer();
    return withEngine(function (a) {
      return Promise.resolve(a.setSlot(slot, id)).then(function (r) {
        if (slot === 'top' || slot === 'bottom' || slot === 'shoes') return Promise.resolve(applyGarmentFx(a, ML)).then(function () { return r; });
        return r;
      });
    });
  }
  function setColor(slot, c) {
    if (!active) lookDirty = true;
    enterManual();
    var ML = state.looks[state.gender];
    ML.colors[slot] = c; saveState();
    var clearedFx = false;
    if (ML.fx && (slot === 'top' || slot === 'bottom' || slot === 'shoes') && ML.fx[slot]) {
      ML.fx[slot] = null;
      ML.fx.full = null;
      clearedFx = true;
    }
    var p = withEngine(function (a) {
      var base = clearedFx ? Promise.resolve(applyGarmentFx(a, ML)) : Promise.resolve();
      return base.then(function () { return a.setClothColor(slot, c); });
    });
    renderDrawer();
    return p;
  }

  // ---------- sizing / placement ----------
  function heroZoomK() {
    var t = hero.style.transform || '';
    var m = t.match(/scale\(([-\d.]+)\)/);
    return m ? Number(m[1]) || 1 : 1;
  }
  function readMapCam() {
    return window.__ws && window.__ws.mapCam ? window.__ws.mapCam : null;
  }
  function wantPhiDeg(cam) {
    var pitch = cam && typeof cam.pitch === 'number' && isFinite(cam.pitch) ? cam.pitch : 62;
    var phi = 90 - pitch;
    if (phi < 12) phi = 12;
    if (phi > 62) phi = 62;
    return phi;
  }
  function sizeCanvas() {
    dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    if (engine) engine.resize(CW, CH, dpr);
    canvas.style.width = CW + 'px';
    canvas.style.height = CH + 'px';
    curPhi = wantPhiDeg(readMapCam());
    if (engine) { engine.setFraming(framing.radius, framing.ty, curPhi); computeFeet(); }
  }
  var feetFracMeasured = null;
  function computeFeet() {
    // project the ground point under the pilot to find where the feet land in the canvas
    try {
      var p = engine.project(0, 0, 0);
      feetFracMeasured = (1 - p[1]) / 2;
    } catch (e) { feetFracMeasured = null; }
  }
  function place() {
    var hx = parseFloat(hero.style.left), hy = parseFloat(hero.style.top);
    if (!isFinite(hx) || !isFinite(hy)) return;
    var k = heroZoomK();
    // #hero is positioned at the map-projected ground point (hx, hy) with translate(-50%, -82%).
    // Anchor the 3D pilot's ground contact point (0, 0, 0) directly at (hx, hy) and scale around it.
    var ff = feetFracMeasured != null ? feetFracMeasured : FEET_FRAC;
    var pct = (ff * 100).toFixed(3) + '%';
    canvas.style.left = hx + 'px';
    canvas.style.top = hy + 'px';
    canvas.style.transformOrigin = '50% ' + pct;
    canvas.style.transform = 'translate(-50%, -' + pct + ') scale(' + k.toFixed(3) + ')';
    canvas.style.visibility = hero.style.visibility === 'hidden' ? 'hidden' : '';
  }

  // ---------- loop ----------
  // Boot hold: while the loading screen is kept up for the 3D pilot, render even though the HUD is still hidden.
  var bootHold = false, bootFrameDrawn = false, bootFrameWaiters = [];
  function bootSplashUp() {
    var bs = document.getElementById('boot-splash');
    return bootHold && !!bs && !bs.classList.contains('hidden');
  }
  function covered() {
    if (bootSplashUp()) return false;
    var layer = document.getElementById('layer');
    if (layer && layer.children.length) {
      for (var i = 0; i < layer.children.length; i++) {
        var c = layer.children[i];
        if (c.classList.contains('layer-item') || c.children.length) return true;
      }
    }
    var hud = document.getElementById('hud');
    if (hud && hud.classList.contains('hidden')) return true;
    return false;
  }
  function wantAnim() {
    if (state.anim === 'idle') return 'Idle';
    if (state.anim === 'run') return 'Run';
    var hs = window.__ws && window.__ws.heroState;
    var gait = hs && hs.gait ? hs.gait : 'idle';
    if (gait === 'walk') return 'Walk';
    return gait === 'idle' ? 'Idle' : 'Run';
  }
  function updateYawAndPitch(dt) {
    var cam = readMapCam();
    var phi = wantPhiDeg(cam);
    if (Math.abs(phi - curPhi) > 0.05) {
      curPhi = phi;
      engine.setFraming(framing.radius, framing.ty, curPhi);
      computeFeet();
    }
    var mapBearing = cam && typeof cam.bearing === 'number' && isFinite(cam.bearing)
      ? cam.bearing
      : (window.__ws && typeof window.__ws.shownBearing === 'number' && isFinite(window.__ws.shownBearing) ? window.__ws.shownBearing : 0);
    lastMapBearing = mapBearing;
    if (!headingInit) {
      // On fresh launch before walking, greet the user front-facing regardless of initial map bearing.
      worldHeading = ((mapBearing + 180) % 360 + 360) % 360;
      headingInit = true;
    }
    var hs = window.__ws && window.__ws.heroState;
    if (state.anim !== 'idle' && hs && typeof hs.travelBearing === 'number' && isFinite(hs.travelBearing)) {
      var movingNow = !!(hs.gait && hs.gait !== 'idle');
      if (movingNow || targetHeading === null || hs.travelBearing !== targetHeading) {
        targetHeading = hs.travelBearing;
      }
    }
    if (targetHeading !== null && state.anim !== 'idle') {
      var dh = ((targetHeading - worldHeading + 540) % 360) - 180;
      if (Math.abs(dh) < 0.25) worldHeading = targetHeading;
      else worldHeading = ((worldHeading + dh * (1 - Math.exp(-14 * dt))) % 360 + 360) % 360;
    }
    // Compass convention (clockwise from North): 0=N, 90=E, 180=S, 270=W.
    // Model local front is -Z (toward camera at yaw=0). At mapBearing=0 (N=UP):
    //   worldHeading=0 (N) -> yaw=180 (back visible, walking UP into map)
    //   worldHeading=90 (E) -> yaw=+90 (facing RIGHT)
    //   worldHeading=180 (S) -> yaw=0 (front visible, walking DOWN toward camera)
    //   worldHeading=270 (W) -> yaw=-90/270 (facing LEFT)
    yaw = (180 - worldHeading + mapBearing + state.angle) * Math.PI / 180;
  }
  function frame(t) {
    rafId = 0;
    if (!loopOn) return;
    rafId = requestAnimationFrame(frame);
    if (!engine || !active) return;
    var now = t || performance.now();
    var dt = lastT ? Math.min(0.1, (now - lastT) / 1000) : 0.016;
    lastT = now;
    if (document.hidden || covered()) { lastT = 0; return; }
    updateYawAndPitch(dt);
    place();
    var a = wantAnim();
    if (a !== curAnim) { engine.setAnim(a); curAnim = a; }
    engine.setYaw(yaw);
    engine.tick(dt);
    if (!bootFrameDrawn) {
      bootFrameDrawn = true;
      var ws = bootFrameWaiters; bootFrameWaiters = [];
      ws.forEach(function (fn) { try { fn(); } catch (e) { /* ignore */ } });
    }
    fpsFrames++;
    if (!fpsT) fpsT = now;
    if (now - fpsT >= 500) {
      fpsVal = Math.round(fpsFrames * 1000 / (now - fpsT));
      fpsFrames = 0; fpsT = now;
      if (drawerOpen()) { var f = document.getElementById('p3d-fps'); if (f) f.textContent = fpsVal + ' FPS'; }
    }
  }
  function startLoop() { if (loopOn) return; loopOn = true; lastT = 0; rafId = requestAnimationFrame(frame); }
  function stopLoop() { loopOn = false; if (rafId) cancelAnimationFrame(rafId); rafId = 0; }

  // ---------- boot ----------
  function boot() {
    if (!document.getElementById('hero')) { setTimeout(boot, 200); return; }
    buildDom();
    if (state.on) {
      if (pill) pill.classList.add('p3d-on');
      setHeroHidden(true);
      document.documentElement.classList.add('p3d-on');
    }
    canvas.style.display = 'none';
    var mo = new MutationObserver(function () { injectSettings(); });
    mo.observe(document.getElementById('layer') || document.body, { childList: true, subtree: true });
    window.addEventListener('resize', function () { if (engine) sizeCanvas(); });
    function recoverFromContextLoss() {
      if (ctxRetryTimer) { clearTimeout(ctxRetryTimer); ctxRetryTimer = 0; }
      if (!state.on || engine || loading) return;
      failed = false;
      document.documentElement.classList.add('p3d-on');
      startEngine();
    }
    canvas.addEventListener('webglcontextlost', function (e) {
      e.preventDefault();
      loadGen++;
      loading = false;
      loadingGender = null;
      failed = true;
      fallback2D();
      if (ctxRetryCount < 2) {
        ctxRetryCount++;
        if (ctxRetryTimer) clearTimeout(ctxRetryTimer);
        ctxRetryTimer = setTimeout(recoverFromContextLoss, 1500);
      }
    });
    canvas.addEventListener('webglcontextrestored', function () {
      recoverFromContextLoss();
    });
    if (following()) refreshCloset();
    if (state.on) startEngine();
    if (!closetTimer) closetTimer = setInterval(closetTick, 300);
  }


  // Apply a resolved closet look (resolveAppearance output) to any engine instance (closet preview, portraits, icons).
  // Diff-based: only updates slots/properties that actually changed since the last apply on this engine.
  // Bust/head portraits skip only socks and shoes, which are out of frame. Pants, pack and full-set glow stay.
  function applyLookDirect(api, L, opts) {
    if (!api || !L) return Promise.resolve();
    var g = L.gender;
    var prev = api._p3dLast && api._p3dLast.gender === g ? api._p3dLast : null;
    var bustOnly = !!(opts && opts.bustOnly);
    // Bust/head portraits skip only socks and shoes, which are out of frame. Pants, pack and full-set glow stay.
    var activeSlots = bustOnly ? SLOTS[g].filter(function (s) { return s !== 'socks' && s !== 'shoes'; }) : SLOTS[g];
    var spec = {}, cols = {};
    SLOTS[g].forEach(function (s) {
      if (bustOnly && activeSlots.indexOf(s) < 0) {
        spec[s] = prev && prev.items ? prev.items[s] : 'none';
        cols[s] = prev && prev.colors ? prev.colors[s] : 'orig';
      } else {
        spec[s] = (L.items && L.items[s]) || 'none';
        cols[s] = (L.colors && L.colors[s]) || 'orig';
      }
    });
    var Lfx = L;
    if (bustOnly) {
      var srcFx = L.fx || {};
      Lfx = { resolved: L.resolved, fx: Object.assign({}, srcFx, { shoes: null }) };
    }
    var hc = L && hex6(L.hairColor) ? hex6(L.hairColor) : '#1C1917';
    var sk = L && hex6(L.skin) ? hex6(L.skin) : '#F5CBA7';
    var realTop = (L && L.resolved && L.resolved.top) ? L.resolved.top : ((L.fx && L.fx.top) || null);
    var fxSig = JSON.stringify([realTop, Lfx.fx ? Lfx.fx.bottom || null : null, Lfx.fx ? Lfx.fx.shoes || null : null, Lfx.fx ? Lfx.fx.topColor || null : null, Lfx.fx ? Lfx.fx.bottomColor || null : null, Lfx.fx ? Lfx.fx.full || null : null]);
    var gearSig = JSON.stringify(L.gear3d || {});
    var hair = L.hair;
    var beard = g === 'male' ? (L.beard || 'none') : 'none';
    var face = L.face || 0;
    var isHood = (hair === 'hoodup' || String(hair) === '21');
    var wasHood = !!(prev && (prev.hair === 'hoodup' || String(prev.hair) === '21'));

    var chain = Promise.resolve();
    if (!prev) {
      chain = chain.then(function () { return api.setOutfit(spec); });
      activeSlots.forEach(function (s) { chain = chain.then(function () { return api.setClothColor(s, cols[s], true); }); });
      chain = chain.then(function () { return applyPilotColors(api, L); });
      chain = chain.then(function () { return applyGarmentFx(api, Lfx); });
      chain = chain.then(function () { return api.setHair(hair); });
      chain = chain.then(function () { return applyStep3Gear(api, L); });
      if (g === 'male') chain = chain.then(function () { return api.setBeard(beard); });
      chain = chain.then(function () { return applyFace(api, L); });
      if (isHood) chain = chain.then(function () { return applyGarmentFx(api, Lfx); });
    } else {
      var changedSlots = [];
      activeSlots.forEach(function (s) {
        if (spec[s] !== prev.items[s] || (!bustOnly && prev.bustOnly && (s === 'socks' || s === 'shoes'))) changedSlots.push(s);
      });
      var meshChanged = changedSlots.length > 0;
      if (meshChanged) {
        if (typeof api.setSlot === 'function') {
          changedSlots.forEach(function (s) { chain = chain.then(function () { return api.setSlot(s, spec[s]); }); });
        } else {
          chain = chain.then(function () { return api.setOutfit(spec); });
        }
      }
      var colorChanged = false;
      activeSlots.forEach(function (s) {
        if (changedSlots.indexOf(s) >= 0 || cols[s] !== prev.colors[s]) {
          colorChanged = true;
          chain = chain.then(function () { return api.setClothColor(s, cols[s], true); });
        }
      });
      if (hc !== prev.hairColor && typeof api.setHairColor === 'function') {
        chain = chain.then(function () { return api.setHairColor(hc); });
      }
      if (sk !== prev.skin && typeof api.setSkinColor === 'function') {
        chain = chain.then(function () { return api.setSkinColor(sk); });
      }
      if (fxSig !== prev.fxSig || meshChanged || colorChanged) {
        chain = chain.then(function () { return applyGarmentFx(api, Lfx); });
      }
      var hairNeedsUpdate = (hair !== prev.hair) || (isHood && (spec.top !== prev.items.top || cols.top !== prev.colors.top || realTop !== prev.realTop));
      if (hairNeedsUpdate) {
        chain = chain.then(function () { return api.setHair(hair); });
      }
      if (gearSig !== prev.gearSig || hairNeedsUpdate || hc !== prev.hairColor) {
        chain = chain.then(function () { return applyStep3Gear(api, L); });
      }
      if (g === 'male' && beard !== prev.beard) {
        chain = chain.then(function () { return api.setBeard(beard); });
      }
      if (face !== prev.face) {
        chain = chain.then(function () { return applyFace(api, L); });
      }
      if (hairNeedsUpdate && (isHood || wasHood)) {
        chain = chain.then(function () { return applyGarmentFx(api, Lfx); });
      }
    }
    return chain.then(function () {
      api._p3dLast = { gender: g, items: spec, colors: cols, hairColor: hc, skin: sk, realTop: realTop, fxSig: fxSig, gearSig: gearSig, hair: hair, beard: beard, face: face, bustOnly: bustOnly };
    });
  }

  window.Pilot3D = {
    state: function () { return JSON.parse(JSON.stringify(state)); },
    setOn: setOn,
    setGender: setGender,
    setHair: setHair,
    setBeard: setBeard,
    setItem: setItem,
    setColor: setColor,
    setAnimMode: function (m) { state.anim = m; saveState(); },
    openDrawer: function () { toggleDrawer(true); },
    closeDrawer: function () { toggleDrawer(false); },
    info: function () {
      return { on: state.on, active: active, failed: failed, gender: engineGender, anim: curAnim, yaw: yaw, phi: curPhi, mapBearing: lastMapBearing, worldHeading: worldHeading, targetHeading: targetHeading, fps: fpsVal,
        feetFrac: feetFracMeasured, memory: engine ? engine.memory() : null, outfit: engine ? engine.outfit() : null,
        heroOpacity: hero ? hero.style.opacity : null };
    },
    engine: function () { return engine; },
    closetMap: MAP,
    applyLookTo: function (api, L, opts) {
      // Outfit + garment FX first, then hair again so Hood Up sees the final top.
      return applyLookDirect(api, L, opts);
    },
    loadBundle: loadBundle,
    // Boot hold (loading screen stays up until the map pilot's first 3D frame).
    bootHold: function (on) { bootHold = !!on; },
    bootStatus: function () {
      if (!state.on) return 'off';
      if (failed) return 'failed';
      if (bootFrameDrawn && active) return 'drawn';
      return 'loading';
    },
    onBootFrame: function (fn) { if (bootFrameDrawn && active) fn(); else bootFrameWaiters.push(fn); },
    resolveAppearance: resolveAppearance,
    setFollowCloset: setFollowCloset,
    syncCloset: function () { closetSig = null; closetTick(); },
    closet: function () {
      return { followCloset: following(), look: closetLook ? JSON.parse(JSON.stringify(closetLook)) : null, engineGender: engineGender,
        outfit: engine ? engine.outfit() : null, hair: engine && engine.hair ? engine.hair() : null, beard: engine && engine.beard ? engine.beard() : null };
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
