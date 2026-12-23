(function () {
  'use strict';

  const LAYER_BASE = 'img/player/';
  // NWC-EVENT (KEEP: layer alias map for the shipped event clothing art; earned clothes still draw)
  // Dedupe: these NWC clothing layers are byte-identical copies across angles and male/female, so only one copy of
  // each is shipped and the loader reads that copy. Every outfit, view and angle draws exactly the same pixels.
  const LAYER_ALIAS = {
    'back/acc_foam_finger': 'acc_foam_finger',
    'back/acc_nwc_shades': 'acc_nwc_shades',
    'back/acc_nwc_socks': 'acc_nwc_socks',
    'back/hat_nwc_bucket': 'hat_nwc_bucket',
    'back/hat_nwc_cap': 'hat_nwc_cap',
    'back/shoe_f_crocs': 'shoe_m_crocs',
    'back/shoe_m_crocs': 'shoe_m_crocs',
    'back/top_f_nwc_champs_tee': 'top_m_nwc_champs_tee',
    'back/top_f_nwc_hoodie': 'top_m_nwc_hoodie',
    'back/top_f_nwc_jersey': 'top_m_nwc_jersey',
    'back/top_m_nwc_champs_tee': 'top_m_nwc_champs_tee',
    'back/top_m_nwc_hoodie': 'top_m_nwc_hoodie',
    'back/top_m_nwc_jersey': 'top_m_nwc_jersey',
    'back34/acc_foam_finger': 'acc_foam_finger',
    'back34/acc_nwc_shades': 'acc_nwc_shades',
    'back34/acc_nwc_socks': 'acc_nwc_socks',
    'back34/hat_nwc_bucket': 'hat_nwc_bucket',
    'back34/hat_nwc_cap': 'hat_nwc_cap',
    'back34/shoe_f_crocs': 'shoe_m_crocs',
    'back34/shoe_m_crocs': 'shoe_m_crocs',
    'back34/top_f_nwc_champs_tee': 'top_m_nwc_champs_tee',
    'back34/top_f_nwc_hoodie': 'top_m_nwc_hoodie',
    'back34/top_f_nwc_jersey': 'top_m_nwc_jersey',
    'back34/top_m_nwc_champs_tee': 'top_m_nwc_champs_tee',
    'back34/top_m_nwc_hoodie': 'top_m_nwc_hoodie',
    'back34/top_m_nwc_jersey': 'top_m_nwc_jersey',
    'front34/acc_foam_finger': 'acc_foam_finger',
    'front34/acc_nwc_shades': 'acc_nwc_shades',
    'front34/acc_nwc_socks': 'acc_nwc_socks',
    'front34/hat_nwc_bucket': 'hat_nwc_bucket',
    'front34/hat_nwc_cap': 'hat_nwc_cap',
    'front34/shoe_f_crocs': 'shoe_m_crocs',
    'front34/shoe_m_crocs': 'shoe_m_crocs',
    'front34/top_f_nwc_champs_tee': 'top_m_nwc_champs_tee',
    'front34/top_f_nwc_hoodie': 'top_m_nwc_hoodie',
    'front34/top_f_nwc_jersey': 'top_m_nwc_jersey',
    'front34/top_m_nwc_champs_tee': 'top_m_nwc_champs_tee',
    'front34/top_m_nwc_hoodie': 'top_m_nwc_hoodie',
    'front34/top_m_nwc_jersey': 'top_m_nwc_jersey',
    'shoe_f_crocs': 'shoe_m_crocs',
    'side/acc_foam_finger': 'acc_foam_finger',
    'side/acc_nwc_shades': 'acc_nwc_shades',
    'side/acc_nwc_socks': 'acc_nwc_socks',
    'side/hat_nwc_bucket': 'hat_nwc_bucket',
    'side/hat_nwc_cap': 'hat_nwc_cap',
    'side/shoe_f_crocs': 'shoe_m_crocs',
    'side/shoe_m_crocs': 'shoe_m_crocs',
    'side/top_f_nwc_champs_tee': 'top_m_nwc_champs_tee',
    'side/top_f_nwc_hoodie': 'top_m_nwc_hoodie',
    'side/top_f_nwc_jersey': 'top_m_nwc_jersey',
    'side/top_m_nwc_champs_tee': 'top_m_nwc_champs_tee',
    'side/top_m_nwc_hoodie': 'top_m_nwc_hoodie',
    'side/top_m_nwc_jersey': 'top_m_nwc_jersey',
    'top_f_nwc_champs_tee': 'top_m_nwc_champs_tee',
    'top_f_nwc_champs_tee_print': 'top_m_nwc_champs_tee_print',
    'top_f_nwc_champs_tee_print_light': 'top_m_nwc_champs_tee_print_light',
    'top_f_nwc_hoodie': 'top_m_nwc_hoodie',
    'top_f_nwc_jersey': 'top_m_nwc_jersey'
  };
  const layerFile = key => LAYER_BASE + (LAYER_ALIAS[key] || key) + '.webp';
  const W = 600, H = 800;

  const BODIES = [
    { id: 'm', label: 'Male', icon: '🧑' },
    { id: 'f', label: 'Female', icon: '👩' }
  ];

  const SKIN_TONES = [
    { id: 'fair',  label: 'Fair',  hex: '#FDE2CD' },
    { id: 'light', label: 'Light', hex: '#F5CBA7' },
    { id: 'warm',  label: 'Warm',  hex: '#E0AC69' },
    { id: 'tan',   label: 'Tan',   hex: '#C68642' },
    { id: 'brown', label: 'Brown', hex: '#8D5524' },
    { id: 'deep',  label: 'Deep',  hex: '#5C3824' }
  ];

  const FACES = [
    { id: 0, label: 'Chill' },
    { id: 1, label: 'Hyped' },
    { id: 2, label: 'Smirk' },
    { id: 3, label: 'Focused' },
    { id: 4, label: 'Wink' },
    { id: 5, label: 'Stoked' },
    { id: 6, label: 'Bold' },
    { id: 7, label: 'Ready' }
  ];

  const HAIRSTYLES = [
    { id: 'bald',          label: 'Bald',          back: false },
    { id: 'buzz',          label: 'Buzz Cut',      back: false },
    { id: 'crop',          label: 'Crop',          back: false },
    { id: 'spiky',         label: 'Spiky',         back: false },
    { id: 'sidepart',      label: 'Side Part',     back: false },
    { id: 'curly',         label: 'Curly',         back: false },
    { id: 'fade',          label: 'High Fade',     back: false },
    { id: 'wolf',          label: 'Wolf Cut',      back: true  },
    { id: 'long_straight', label: 'Long Straight', back: true  },
    { id: 'long_wavy',     label: 'Long Wavy',     back: true  },
    { id: 'bob',           label: 'Chin Bob',      back: true  },
    { id: 'ponytail',      label: 'Ponytail',      back: true  },
    { id: 'twintails',     label: 'Twin Buns',     back: true  },
    { id: 'bun',           label: 'Top Bun',       back: false },
    { id: 'hoodup',        label: 'Hood Up',       back: false }
  ];

  // NWC-EVENT (KEEP: sweatband fit table for the earned WeBleed Sweatband)
  // Front-view sweatband offsets (positive dy = down). Tuned so the band sits
  // on the forehead under each style's hairline; hoodup hides the band entirely.
  const SWEATBAND_FIT = {
    bald: { dy: 0 }, buzz: { dy: 0 }, crop: { dy: 0 }, spiky: { dy: 0 },
    sidepart: { dy: 0 }, curly: { dy: 2 }, fade: { dy: 0 }, wolf: { dy: 0 },
    long_straight: { dy: 0 }, long_wavy: { dy: 0 }, bob: { dy: 3 },
    ponytail: { dy: 0 }, twintails: { dy: 0 }, bun: { dy: 0 }
  };

  const HAIR_COLORS = [
    { id: 'black',    label: 'Jet Black', hex: '#1C1917' },
    { id: 'espresso', label: 'Espresso',  hex: '#3F2A1D' },
    { id: 'chestnut', label: 'Chestnut',  hex: '#7C4722' },
    { id: 'auburn',   label: 'Auburn',    hex: '#B45309' },
    { id: 'blonde',   label: 'Blonde',    hex: '#EAB308' },
    { id: 'silver',   label: 'Silver',    hex: '#CBD5E1' },
    { id: 'cyan',     label: 'Neon Cyan', hex: '#06B6D4' },
    { id: 'pink',     label: 'Hot Pink',  hex: '#EC4899' },
    { id: 'violet',   label: 'Violet',    hex: '#8B5CF6' },
    { id: 'mint',     label: 'Mint',      hex: '#22C55E' }
  ];

  const FACIAL_HAIR = [
    { id: 'none',    label: 'Clean' },
    { id: 'stubble', label: 'Stubble' },
    { id: 'goatee',  label: 'Goatee' },
    { id: 'short',   label: 'Short Beard' },
    { id: 'full',    label: 'Full Beard' },
    { id: 'long',    label: 'Long Beard' }
  ];

  const EYEWEAR = [
    { id: 'none',           label: 'None',               cosmetic: null },
    { id: 'round_glasses',  label: 'Round Glasses',      cosmetic: null },
    { id: 'square_glasses', label: 'Square Glasses',     cosmetic: null },
    { id: 'shades',         label: 'Pilot Shades',       cosmetic: null },
    { id: 'cosmic_specs',   label: 'Professor Specs',    cosmetic: 'Professor Specs' },
    { id: 'crimson_shades', label: 'Skate-Spot Shades',  cosmetic: 'Skate-Spot Shades' },
    // NWC-EVENT (KEEP: event eyewear entry; earned items keep rendering. nwc flag keeps it out of Randomize unless owned)
    { id: 'nwc_shades',     label: 'Mascot Shades',      cosmetic: null, nwc: true }
  ];

  const TOGGLE_ACCESSORIES = [
    { key: 'fpvGoggles',  layer: 'acc_fpv_goggles',  label: 'FPV Goggles' },
    { key: 'headphones',  layer: 'acc_headphones',   label: 'Headphones' },
    { key: 'neckGoggles', layer: 'acc_neck_goggles', label: 'Neck Goggles' },
    { key: 'noseRing',    layer: 'acc_nose_ring',    label: 'Nose Ring' },
    // NWC-EVENT (KEEP: event accessory toggles foamFinger, nwcSocks, nwcSweatband, on the 3 lines below)
    { key: 'foamFinger',  layer: 'acc_foam_finger',  label: 'Foam Finger', nwc: true },
    { key: 'nwcSocks',     layer: 'acc_nwc_socks',    label: 'WeBleed Socks', nwc: true },
    { key: 'nwcSweatband', layer: 'acc_nwc_sweatband', label: 'WeBleed Sweatband', nwc: true }
  ];

  const TOPS = [
    { id: 'pullover_hoodie', label: 'Pullover Hoodie', tintable: true,  cosmetic: null },
    { id: 'zip_hoodie',      label: 'Zip Hoodie',      tintable: true,  cosmetic: null },
    { id: 'varsity',         label: 'Varsity Jacket',  tintable: true,  cosmetic: null },
    { id: 'flannel',         label: 'Plaid Flannel',   tintable: true,  cosmetic: null },
    { id: 'windbreaker',     label: 'Windbreaker',     tintable: true,  cosmetic: null },
    { id: 'jersey',          label: 'Flight Jersey',   tintable: true,  cosmetic: null },
    { id: 'tee',             label: 'Crew Tee',        tintable: true,  cosmetic: null },
    { id: 'leader_frog',     label: '90% Frog Hoodie',         tintable: false, hoodColor: '#84CC16', cosmetic: '90% Frog Hoodie' },
    { id: 'leader_og',       label: 'OG Wizard Hoodie',        tintable: false, hoodColor: '#991B1B', cosmetic: 'OG Wizard Hoodie' },
    { id: 'leader_carbon',   label: 'Carbon Freestyle Jacket', tintable: false, hoodColor: '#334155', cosmetic: 'Carbon Freestyle Jacket' },
    { id: 'leader_vest',     label: 'Field Vest',              tintable: false, hoodColor: '#94A3B8', cosmetic: 'Field Vest' },
    { id: 'leader_flannel',  label: 'Backyard Flannel',        tintable: false, hoodColor: '#0D9488', cosmetic: 'Backyard Flannel' },
    { id: 'leader_gold',     label: 'Gold Challenge Hoodie',   tintable: false, hoodColor: '#EAB308', cosmetic: 'Gold Challenge Hoodie' },
    { id: 'leader_mist',     label: 'Mist Carbon Jacket',      tintable: false, hoodColor: '#3B1F5C', cosmetic: 'Mist Carbon Jacket' },
    { id: 'leader_mopar_hoodie', label: 'Mopar Hoodie',        tintable: false, hoodColor: '#F36F10', cosmetic: 'Mopar Hoodie' },   // MULTIPROPS
    { id: 'leader_skittles_hoodie', label: 'Skittles Hoodie',  tintable: false, hoodColor: '#767C88', cosmetic: 'Skittles Hoodie', frontOnly: true },   // SKITTLES: front view only, like the other front-only clothing
    // t239u merch (store-bought at Infinity Loops Merch; printed art, so no colour picker)
    { id: 'merch_stickerbomb', label: 'Stickerbomb Hoodie', tintable: false, hoodColor: '#1F2937', cosmetic: null, merch: true },
    { id: 'merch_il_tee',      label: 'Infinity Loops Tee', tintable: false, hoodColor: '#1E1B4B', cosmetic: null, merch: true },
    { id: 'merch_90_hoodie',   label: '90%er Hoodie',       tintable: false, hoodColor: '#18181B', cosmetic: null, merch: true },
    { id: 'merch_90_tee',      label: '90%er Tee',          tintable: false, hoodColor: '#DC2626', cosmetic: null, merch: true },
    // Xmas update I: winter store tops. Pre-coloured body art in img/player/ (top_{m,f}_<id>.webp + angle folders).
    { id: 'hoodie_snowflake',  label: 'Snowflake Hoodie',   tintable: false, hoodColor: '#2A4B8B', cosmetic: null, xmas: true },
    { id: 'tee_xmastree',      label: 'Xmas Tree Tee',      tintable: false, hoodColor: '#C20C01', cosmetic: null, xmas: true },
    // NWC-EVENT (KEEP: event tops nwc_jersey, nwc_champs_tee, nwc_hoodie, on the 3 lines below)
    { id: 'nwc_jersey',        label: 'weBLEED Jersey',     tintable: false, hoodColor: '#1D4ED8', cosmetic: null, nwc: true },
    { id: 'nwc_champs_tee',    label: 'Champs Tee',         tintable: true,  hoodColor: '#38BDF8', cosmetic: null, nwc: true },
    { id: 'nwc_hoodie',        label: 'WeBleed Hoodie',     tintable: false, hoodColor: '#121630', cosmetic: null, nwc: true }
  ];

  const BOTTOMS = [
    { id: 'jeans',          label: 'Denim Jeans',    bodies: ['m', 'f'] },
    { id: 'cargo',          label: 'Cargo Pants',    bodies: ['m', 'f'] },
    { id: 'joggers',        label: 'Joggers',        bodies: ['m', 'f'] },
    { id: 'shorts',         label: 'Shorts',         bodies: ['m', 'f'] },
    { id: 'skirt_leggings', label: 'Skirt Leggings', bodies: ['f'] }
  ];

  const SHOES = [
    { id: 'sneakers', label: 'Low Sneakers' },
    { id: 'hightops', label: 'High-Tops' },
    { id: 'boots',    label: 'Field Boots' },
    { id: 'slipons',  label: 'Slip-Ons' },
    // NWC-EVENT (KEEP: Red Crocs event shoe)
    { id: 'crocs',    label: 'Red Crocs', nwc: true, tintable: false }
  ];

  const HATS = [
    { id: 'none',          label: 'No Hat',           tintable: false, cosmetic: null },
    { id: 'cap_fwd',       label: 'Snapback Cap',     tintable: true,  cosmetic: null },
    { id: 'cap_back',      label: 'Backwards Cap',    tintable: true,  cosmetic: null },
    { id: 'beanie',        label: 'Knit Beanie',      tintable: true,  cosmetic: null },
    { id: 'bush',          label: 'Field Hat',        tintable: true,  cosmetic: null },
    { id: 'cosmic_beanie', label: 'Vlogger Beanie',   tintable: false, cosmetic: 'Vlogger Beanie' },
    { id: 'camo_hat',      label: 'Sunny Field Hat',  tintable: false, cosmetic: 'Sunny Field Hat' },
    { id: 'windchill_cap', label: 'Windchill Cap',    tintable: false, cosmetic: 'Windchill Cap' },
    { id: 'merch_il_snapback', label: 'Infinity Loops Snapback', tintable: false, cosmetic: null, merch: true },
    // Xmas update I: pre-coloured hat_beanie_snowflake.webp (front + front34/side/back34/back).
    { id: 'beanie_snowflake',  label: 'Snowflake Beanie',   tintable: false, cosmetic: null, xmas: true },
    // Xmas update H: boss-only cosmetic (never sold, awarded by Buff Santa). Pre-coloured, not tintable.
    // Layers: img/player/hat_santa_hat.webp (front) + front34/side/back34/back, same layout as the beanie.
    { id: 'santa_hat',         label: 'Xmas Santa Hat',     tintable: false, cosmetic: 'Xmas Santa Hat', xmas: true, bossOnly: true },   // bossOnly: hidden in the wardrobe until won
    // NWC-EVENT (KEEP: event hats nwc_bucket and nwc_cap, on the 2 lines below)
    { id: 'nwc_bucket',        label: 'Champs Bucket Hat',  tintable: false, cosmetic: null, nwc: true },
    { id: 'nwc_cap',           label: 'WeBleed Cap',        tintable: false, cosmetic: null, nwc: true },
    // Field Gauntlet first-clear reward (never sold; shows in the wardrobe only once owned). Front view only.
    { id: 'whoop_champ_snapback', label: 'Whoop Champ Snapback', tintable: false, cosmetic: null, frontOnly: true, reward: true }
  ];
  for (const ang of ['front34', 'side', 'back34', 'back']) LAYER_ALIAS[ang + '/hat_whoop_champ_snapback'] = 'hat_whoop_champ_snapback';

  const PACKS = [
    { id: 'none',    label: 'No Backpack',        tintable: false, cosmetic: null },
    { id: 'default', label: 'Whoop Backpack',     tintable: true,  cosmetic: null },
    { id: 'prism',   label: 'Guerrilla Backpack', tintable: false, cosmetic: 'Guerrilla Backpack' },
    { id: 'camo',    label: 'Camo Backpack',      tintable: false, cosmetic: 'Camo Backpack' }   // MULTIPROPS
  ];


  // ------------------------------------------------------------------ RAID CLOTHING (Raid Shop only, Raid Boss Tokens)
  // 20 raid pieces: hoodie, forehead goggles, pants, boots and a back-worn drone bag for Volt Kraken, Bando Behemoth,
  // Venom Moth and Void Hydra. Pre-coloured art, front view only (other angles alias to the front art, like NEW CLOTHING);
  // the bags have their own art for every angle. Never sold in clothing stores (catalog entries carry raid: true).
  const RAID_BOSSES = [
    { boss: 'kraken',     name: 'Kraken',     glow: '#22D3EE' },
    { boss: 'behemoth',   name: 'Behemoth',   glow: '#FBBF24' },
    { boss: 'moth',       name: 'Moth',       glow: '#A3E635' },
    { boss: 'hydra',      name: 'Hydra',      glow: '#FB923C' },
    { boss: 'hammerhead', name: 'Hammerhead', glow: '#F472B6', frontOnlyBag: true },
    { boss: 'cobra',      name: 'Cobra',      glow: '#C084FC', frontOnlyBag: true, bootsUnderPants: true }
  ];
  const RAID_CLOTHING = [];
  for (const rb of RAID_BOSSES) {
    const b = rb.boss, n = rb.name;
    RAID_CLOTHING.push({ slot: 'top', id: `raid_${b}_hoodie`, label: `${n} Hoodie`, boss: b });
    RAID_CLOTHING.push({ slot: 'acc', id: `raid_${b}_goggles`, label: `${n} Goggles`, boss: b });
    RAID_CLOTHING.push({ slot: 'bottom', id: `raid_${b}_pants`, label: `${n} Pants`, boss: b });
    RAID_CLOTHING.push({ slot: 'shoe', id: `raid_${b}_boots`, label: `${n} Boots`, boss: b });
    RAID_CLOTHING.push({ slot: 'pack', id: `raid_${b}_bag`, label: `${n} Drone Bag`, boss: b });
  }
  const RAID_GOGGLES = RAID_CLOTHING.filter(it => it.slot === 'acc').map(it => it.id);
  const RAID_PACKS = RAID_CLOTHING.filter(it => it.slot === 'pack').map(it => it.id);
  for (const it of RAID_CLOTHING) {
    const meta = { id: it.id, label: it.label, frontOnly: true, raid: true };
    if (it.slot === 'top') TOPS.push(Object.assign(meta, { tintable: false }));
    else if (it.slot === 'bottom') BOTTOMS.push(Object.assign(meta, { bodies: ['m', 'f'] }));
    else if (it.slot === 'shoe') SHOES.push(Object.assign(meta, { tintable: false, underPants: !!(RAID_BOSSES.find(r => r.boss === it.boss) || {}).bootsUnderPants }));
    else if (it.slot === 'pack') PACKS.push(Object.assign(meta, { tintable: false, cosmetic: null }));
  }
  const FRONT_ONLY_RAID_BAGS = new Set(RAID_BOSSES.filter(rb => rb.frontOnlyBag).map(rb => rb.boss));
  for (const it of RAID_CLOTHING) {
    if (it.slot === 'pack') {
      if (FRONT_ONLY_RAID_BAGS.has(it.boss)) {
        for (const k of ['pack_' + it.id, 'pack_' + it.id + '_straps']) {
          for (const ang of ['front34', 'side', 'back34', 'back']) LAYER_ALIAS[ang + '/' + k] = k;
        }
      }
      continue;
    }
    const pre = { top: 'top_', bottom: 'bot_', shoe: 'shoe_' }[it.slot];
    const keys = it.slot === 'acc' ? ['acc_' + it.id] : ['m', 'f'].map(g => pre + g + '_' + it.id);
    for (const k of keys) for (const ang of ['front34', 'side', 'back34', 'back']) {
      if (it.slot === 'acc' && (ang === 'back' || ang === 'back34')) LAYER_ALIAS[ang + '/' + k] = ang + '/acc_fpv_goggles';
      else LAYER_ALIAS[ang + '/' + k] = k;
    }
  }
  // Full raid set: hoodie, goggles, pants AND boots of the same raid boss (the bag is not required).
  function raidSetGlow(avatar, gear) {
    const a = resolveAvatar(avatar, gear);
    for (const rb of RAID_BOSSES) {
      const b = rb.boss;
      if (a.top === `raid_${b}_hoodie` && a.raidGoggles === `raid_${b}_goggles` && a.bottom === `raid_${b}_pants` && a.shoe === `raid_${b}_boots`) {
        return { boss: b, color: rb.glow };
      }
    }
    return null;
  }

  // ------------------------------------------------------------------ NEW CLOTHING (pt731u / pt737u)
  // 10 new clothing options. Each re-uses an existing garment template (same shape, outline and shading as its base
  // layer) with a new colourway / pattern / trim, so there are no new silhouettes.
  // FRONT VIEW ONLY (the game only draws the pilot front-facing): the art is img/player/{top_m_,top_f_,bot_m_,bot_f_,shoe_m_,shoe_f_,hat_}<id>.webp.
  // If another angle is ever requested, LAYER_ALIAS maps it to the front art (same approach as the front-only NWC clothes),
  // so nothing is missing or broken.
  // sold: 'stores' = rotating clothing stores, 'merch' = Infinity Loops Merch stores.
  const NEW_CLOTHING = [
    { slot: 'top',  id: 'toxic_hex_hoodie',      label: 'Toxic Hex Hoodie',      base: 'pullover_hoodie', baseColor: '#15121E', hoodColor: '#15121E', rarity: 'epic',     price: 230, sold: 'merch',  desc: 'Black pullover with a toxic-green hex print and purple ribbed trim.' },
    { slot: 'top',  id: 'zeon_zip_hoodie',       label: 'Zeon Zip Hoodie',       base: 'zip_hoodie',      baseColor: '#1E2A78', hoodColor: '#1E2A78', rarity: 'epic',     price: 240, sold: 'merch',  desc: 'Navy zip hoodie with a magenta tee, a yellow zigzag stripe and yellow trim.' },
    { slot: 'top',  id: 'hivis_windbreaker',     label: 'Hi-Vis Windbreaker',    base: 'windbreaker',     baseColor: '#1F2937', hoodColor: '#1F2937', rarity: 'uncommon', price: 160, sold: 'stores', desc: 'Charcoal flight shell with hi-vis lime panels so you never lose your pilot.' },
    { slot: 'top',  id: 'prop_wash_jersey',      label: 'Prop Wash Jersey',      base: 'jersey',          baseColor: '#0F766E', hoodColor: '#0F766E', rarity: 'uncommon', price: 135, sold: 'stores', desc: 'Deep teal race jersey with orange racing stripes.' },
    { slot: 'top',  id: 'loops_varsity',         label: 'Loops Varsity Jacket',  base: 'varsity',         baseColor: '#111827', hoodColor: '#111827', rarity: 'rare',     price: 195, sold: 'stores', desc: 'Black varsity jacket with purple sleeves and trim.' },
    { slot: 'top',  id: 'redline_flannel',       label: 'Redline Flannel',       base: 'flannel',         baseColor: '#B91C1C', hoodColor: '#B91C1C', rarity: 'uncommon', price: 105, sold: 'stores', desc: 'Black and red buffalo-check flannel for cold field days.' },
    { slot: 'hat',  id: 'toxic_hex_snapback',    label: 'Toxic Hex Snapback',    base: 'cap_fwd',         baseColor: '#15121E',                         rarity: 'rare',     price: 115, sold: 'merch',  desc: 'Black snapback with a toxic-green hex print.' },
    { slot: 'bottom', id: 'urban_camo_cargo',    label: 'Urban Camo Cargo Pants', base: 'cargo',          baseColor: '#4B5563',                         rarity: 'rare',     price: 135, sold: 'stores', desc: 'Grey digital-camo cargo pants with all the pockets.' },
    { slot: 'bottom', id: 'acid_wash_jeans',     label: 'Acid Wash Jeans',       base: 'jeans',           baseColor: '#2F5FA8',                         rarity: 'common',   price: 90,  sold: 'stores', desc: 'Faded, blotchy acid-wash denim.' },
    { slot: 'shoe', id: 'toxic_hightops',        label: 'Toxic High-Tops',       base: 'hightops',        baseColor: '#1C1917',                         rarity: 'rare',     price: 125, sold: 'stores', desc: 'Black high-tops with toxic-green panels.' }
  ];
  for (const it of NEW_CLOTHING) {
    const meta = { id: it.id, label: it.label, frontOnly: true, base: it.base, baseColor: it.baseColor };
    if (it.slot === 'top') TOPS.push(Object.assign(meta, { tintable: false, hoodColor: it.hoodColor, cosmetic: null, merch: it.sold === 'merch' }));
    else if (it.slot === 'hat') HATS.push(Object.assign(meta, { tintable: false, cosmetic: null, merch: it.sold === 'merch' }));
    else if (it.slot === 'bottom') BOTTOMS.push(Object.assign(meta, { bodies: ['m', 'f'] }));
    else if (it.slot === 'shoe') SHOES.push(Object.assign(meta, { tintable: false }));
  }
  // Front-only art: every other angle reads the front file.
  for (const it of NEW_CLOTHING) {
    const pre = { top: 'top_', bottom: 'bot_', shoe: 'shoe_' }[it.slot];
    const keys = it.slot === 'hat' ? ['hat_' + it.id] : ['m', 'f'].map(g => pre + g + '_' + it.id);
    for (const k of keys) for (const ang of ['front34', 'side', 'back34', 'back']) LAYER_ALIAS[ang + '/' + k] = k;
  }
  // SKITTLES: Skittles Hoodie is front view only too; other angles read the front file.
  for (const g of ['m', 'f']) for (const ang of ['front34', 'side', 'back34', 'back']) LAYER_ALIAS[ang + '/top_' + g + '_leader_skittles_hoodie'] = 'top_' + g + '_leader_skittles_hoodie';

  // ------------------------------------------------------------------ GEN 2 COSMIC CLOTHING (pt756u / pt759u)
  // 22 cosmic items, one per clothing shape, made from the same templates as NEW_CLOTHING (front view only; other angles alias
  // to the front art). Every item is Gen 2 locked: they are NOT in TOPS/BOTTOMS/SHOES/HATS (so not in the wardrobe, Randomize,
  // friend looks, the preload list or any avatar normalise) until game.js calls setGen2Clothing(true) once Gen 2 is live
  // (Jan 2, 2027). The shop catalog entries (data.js, tagged gen2: true) stay out of every store via gen2ItemLocked until then.
  // Art: img/player/{top_m_,top_f_,bot_m_,bot_f_,shoe_m_,shoe_f_,hat_}<id>.webp. Skirt Leggings are female-only; the Glow Alien
  // Clogs are one art for both bodies (the female key aliases to the male file, like the Red Crocs).
  const COSMIC_CLOTHING = [
    { slot: 'top',    id: 'cosmic_nebula_hoodie',      label: 'Nebula Drift Hoodie',         hoodColor: '#2E1065', price: 220, desc: 'Purple pullover hoodie with a swirling nebula and tiny stars.' },
    { slot: 'top',    id: 'cosmic_starfield_zip',      label: 'Constellation Zip Hoodie',    hoodColor: '#0B1437', price: 200, desc: 'Midnight zip hoodie with a starfield, a constellation and a purple tee.' },
    { slot: 'top',    id: 'cosmic_rocket_varsity',     label: 'Rocket Club Varsity',         hoodColor: '#0F172A', price: 210, desc: 'Navy varsity jacket with galaxy sleeves and a rocket patch.' },
    { slot: 'top',    id: 'cosmic_supernova_flannel',  label: 'Supernova Flannel',           hoodColor: '#4C1D95', price: 115, desc: 'Galaxy plaid flannel in purple and cyan, sprinkled with stars.' },
    { slot: 'top',    id: 'cosmic_comet_windbreaker',  label: 'Comet Trail Windbreaker',     hoodColor: '#111827', price: 170, desc: 'Navy and orange flight shell with comets streaking across the front.' },
    { slot: 'top',    id: 'cosmic_orbit_jersey',       label: 'Ringed Planet Jersey',        hoodColor: '#172554', price: 150, desc: 'Deep blue race jersey with neon cyan stripes and a ringed planet.' },
    { slot: 'top',    id: 'cosmic_alien_tee',          label: 'Little Green Visitor Tee',    hoodColor: '#18181B', price: 95, desc: 'Black tee with a little green alien head and a few stars.' },
    { slot: 'bottom', id: 'cosmic_galaxy_jeans',       label: 'Galaxy Wash Jeans',           price: 110, desc: 'Denim washed with teal and violet galaxy clouds and stars.' },
    { slot: 'bottom', id: 'cosmic_moon_cargo',         label: 'Moon Crater Cargo Pants',     price: 135, desc: 'Pale grey cargo pants covered in moon craters.' },
    { slot: 'bottom', id: 'cosmic_star_joggers',       label: 'Shooting Star Joggers',       price: 105, desc: 'Black joggers with a purple stripe and golden stars down the sides.' },
    { slot: 'bottom', id: 'cosmic_ufo_shorts',         label: 'UFO Sighting Shorts',         price: 85, desc: 'Teal shorts with little UFOs beaming down.' },
    { slot: 'bottom', id: 'cosmic_starlight_skirt',    label: 'Starlight Skirt Leggings',    price: 120, desc: 'Skirt leggings in a purple galaxy swirl with twinkling stars.' },
    { slot: 'shoe',   id: 'cosmic_stardust_sneakers',  label: 'Stardust Sneakers',           price: 95, desc: 'Midnight low sneakers dusted with gold stars.' },
    { slot: 'shoe',   id: 'cosmic_nebula_hightops',    label: 'Nebula High-Tops',            price: 130, desc: 'High-tops in a purple and orange nebula.' },
    { slot: 'shoe',   id: 'cosmic_moonwalk_boots',     label: 'Moonwalk Boots',              price: 150, desc: 'Pale moon-grey field boots with orange soles.' },
    { slot: 'shoe',   id: 'cosmic_alien_slipons',      label: 'Area Checker Slip-Ons',       price: 80, desc: 'Alien-green and black checker slip-ons.' },
    { slot: 'shoe',   id: 'cosmic_alien_clogs',        label: 'Glow Alien Clogs',            price: 120, desc: 'Glow-green clogs with star-speckled holes.' },
    { slot: 'hat',    id: 'cosmic_ufo_snapback',       label: 'UFO Snapback',                price: 115, desc: 'Black snapback with a UFO patch.' },
    { slot: 'hat',    id: 'cosmic_planet_backcap',     label: 'Saturn Backwards Cap',        price: 95, desc: 'Purple backwards cap with a ringed orange planet.' },
    { slot: 'hat',    id: 'cosmic_comet_beanie',       label: 'Shooting Star Beanie',        price: 100, desc: 'Navy beanie with a bold shooting star and a yellow cuff.' },
    { slot: 'hat',    id: 'cosmic_galaxy_fieldhat',    label: 'Galaxy Field Hat',            price: 140, desc: 'Wide-brim field hat in teal and violet galaxy swirls.' },
    { slot: 'hat',    id: 'cosmic_moon_bucket',        label: 'Crescent Moon Bucket Hat',    price: 120, desc: 'Midnight bucket hat with a crescent moon and stars.' }
  ];
  const COSMIC_ART_PRE = { top: 'top_', bottom: 'bot_', shoe: 'shoe_' };
  const COSMIC_ALIAS_KEYS = new Set();
  function cosmicKeys(it) {
    if (it.slot === 'hat') return ['hat_' + it.id];
    return (it.id === 'cosmic_starlight_skirt' ? ['f'] : ['m', 'f']).map(g => COSMIC_ART_PRE[it.slot] + g + '_' + it.id);
  }
  let cosmicClothingOn = false;
  function setGen2Clothing(on) {
    on = !!on;
    if (on === cosmicClothingOn) return on;
    cosmicClothingOn = on;
    for (const arr of [TOPS, BOTTOMS, SHOES, HATS]) for (let i = arr.length - 1; i >= 0; i--) if (arr[i].gen2Cosmic) arr.splice(i, 1);
    for (const k of COSMIC_ALIAS_KEYS) delete LAYER_ALIAS[k];
    COSMIC_ALIAS_KEYS.clear();
    if (!on) return false;
    const setAlias = (k, v) => { LAYER_ALIAS[k] = v; COSMIC_ALIAS_KEYS.add(k); };
    for (const it of COSMIC_CLOTHING) {
      const meta = { id: it.id, label: it.label, frontOnly: true, gen2Cosmic: true };
      if (it.slot === 'top') TOPS.push(Object.assign(meta, { tintable: false, hoodColor: it.hoodColor, cosmetic: null }));
      else if (it.slot === 'hat') HATS.push(Object.assign(meta, { tintable: false, cosmetic: null }));
      else if (it.slot === 'bottom') BOTTOMS.push(Object.assign(meta, { bodies: it.id === 'cosmic_starlight_skirt' ? ['f'] : ['m', 'f'] }));
      else if (it.slot === 'shoe') SHOES.push(Object.assign(meta, { tintable: false }));
      for (const k of cosmicKeys(it)) for (const ang of ['front34', 'side', 'back34', 'back']) setAlias(ang + '/' + k, k);
      if (it.id === 'cosmic_alien_clogs') {
        setAlias('shoe_f_cosmic_alien_clogs', 'shoe_m_cosmic_alien_clogs');
        for (const ang of ['front34', 'side', 'back34', 'back']) setAlias(ang + '/shoe_f_cosmic_alien_clogs', 'shoe_m_cosmic_alien_clogs');
      }
    }
    return true;
  }

  const CLOTHING_COLORS = {
    top:    ['#FF7A45', '#E11D48', '#0EA5E9', '#14B8A6', '#6366F1', '#22C55E', '#F59E0B', '#334155'],
    bottom: ['#1E3A8A', '#334155', '#475569', '#78716C', '#0F172A', '#3B82F6', '#7C2D12', '#15803D'],
    shoe:   ['#F8FAFC', '#0F172A', '#E11D48', '#0EA5E9', '#22C55E', '#F59E0B', '#78350F', '#8B5CF6'],
    hat:    ['#0EA5E9', '#EF4444', '#22C55E', '#FACC15', '#8B5CF6', '#1E293B', '#F97316', '#EC4899'],
    pack:   ['#14B8A6', '#0EA5E9', '#F59E0B', '#EC4899', '#7C3AED', '#475569', '#EF4444', '#22C55E']
  };

  const BG_PASTELS = [
    '#BAE6FD', '#FBCFE8', '#BBF7D0', '#DDD6FE',
    '#FED7AA', '#FEF08A', '#A7F3D0', '#E2E8F0'
  ];

  // Reverse lookup from Leader cosmetic display name -> { slot, id }
  const COSMETIC_TO_LAYER = {};
  for (const t of TOPS) if (t.cosmetic) COSMETIC_TO_LAYER[t.cosmetic] = { slot: 'top', id: t.id };
  for (const h of HATS) if (h.cosmetic) COSMETIC_TO_LAYER[h.cosmetic] = { slot: 'hat', id: h.id };
  for (const e of EYEWEAR) if (e.cosmetic) COSMETIC_TO_LAYER[e.cosmetic] = { slot: 'eyewear', id: e.id };
  for (const p of PACKS) if (p.cosmetic) COSMETIC_TO_LAYER[p.cosmetic] = { slot: 'pack', id: p.id };

  function defaultAvatar(gear) {
    const g = gear || {};
    const worn = g.worn || {};
    const topCos = worn.top && COSMETIC_TO_LAYER[worn.top];
    const hatCos = worn.hat && COSMETIC_TO_LAYER[worn.hat];
    const eyeCos = worn.eyewear && COSMETIC_TO_LAYER[worn.eyewear];
    const packCos = worn.pack && COSMETIC_TO_LAYER[worn.pack];
    return {
      body: 'm',
      skin: '#F5CBA7',
      face: 0,
      hair: 'spiky',
      hairColor: '#1C1917',
      beard: 'none',
      eyewear: eyeCos ? eyeCos.id : 'none',
      fpvGoggles: true,
      headphones: false,
      neckGoggles: false,
      noseRing: false,
      top: topCos ? topCos.id : 'pullover_hoodie',
      topColor: g.hoodieColor || '#FF7A45',
      bottom: 'jeans',
      bottomColor: '#1E3A8A',
      shoe: 'sneakers',
      shoeColor: '#F8FAFC',
      hat: hatCos ? hatCos.id : 'cap_fwd',
      hatColor: g.hatColor || '#0EA5E9',
      pack: packCos ? packCos.id : 'default',
      packSkin: '',
      raidGoggles: '',
      packColor: g.packColor || '#14B8A6',
      customPackColor: false,
      bg: '#BAE6FD'
    };
  }

  function validId(list, val, fallback) {
    return list.some(x => x.id === val) ? val : fallback;
  }
  function validHex(val, fallback) {
    return (typeof val === 'string' && /^#[0-9A-Fa-f]{6}$/.test(val)) ? val.toUpperCase() : fallback;
  }

  function normalizeAvatar(raw, gear) {
    const def = defaultAvatar(gear);
    const a = Object.assign({}, def, raw && typeof raw === 'object' ? raw : {});
    a.body = (a.body === 'f' || a.body === 'm') ? a.body : 'm';
    a.skin = validHex(a.skin, def.skin);
    const faceNum = Number(a.face);
    a.face = (Number.isInteger(faceNum) && faceNum >= 0 && faceNum <= 7) ? faceNum : 0;
    a.hair = validId(HAIRSTYLES, a.hair, 'spiky');
    a.hairColor = validHex(a.hairColor, '#1C1917');
    a.beard = validId(FACIAL_HAIR, a.beard, 'none');
    a.eyewear = validId(EYEWEAR, a.eyewear, 'none');
    a.fpvGoggles = !!a.fpvGoggles;
    a.headphones = !!a.headphones;
    a.neckGoggles = !!a.neckGoggles;
    a.noseRing = !!a.noseRing;
    // NWC-EVENT (KEEP: avatar normalize for event accessories; do not drop or old saves lose the flags)
    a.foamFinger = !!a.foamFinger;
    a.nwcSocks = !!a.nwcSocks;
    a.nwcSweatband = !!a.nwcSweatband;
    a.top = validId(TOPS, a.top, 'pullover_hoodie');
    a.topColor = validHex(a.topColor, def.topColor);
    const availBots = BOTTOMS.filter(b => b.bodies.includes(a.body));
    a.bottom = validId(availBots, a.bottom, 'jeans');
    a.bottomColor = validHex(a.bottomColor, def.bottomColor);
    a.shoe = validId(SHOES, a.shoe, 'sneakers');
    a.shoeColor = validHex(a.shoeColor, def.shoeColor);
    a.hat = validId(HATS, a.hat, 'cap_fwd');
    a.hatColor = validHex(a.hatColor, def.hatColor);
    const basePacks = PACKS.filter(p => !p.raid);
    const rawPack = raw && raw.pack;
    const rawSkin = raw && raw.packSkin;
    if (RAID_PACKS.includes(rawSkin)) a.packSkin = rawSkin;
    else if (RAID_PACKS.includes(rawPack)) a.packSkin = rawPack;   // migrate legacy raid bag in avatar.pack
    else a.packSkin = '';
    a.pack = validId(basePacks, RAID_PACKS.includes(rawPack) ? def.pack : a.pack, 'default');
    a.raidGoggles = RAID_GOGGLES.includes(a.raidGoggles) ? a.raidGoggles : '';
    a.packColor = validHex(a.packColor, def.packColor);
    a.customPackColor = !!(raw && raw.customPackColor);
    a.bg = validHex(a.bg, '#BAE6FD');
    syncHatAndSweatband(a, 'hat');
    return a;
  }

  // Hats and the WeBleed sweatband are exclusive: a save or look that has both
  // keeps the hat (prefer 'hat') unless the caller just equipped the band.
  // NWC-EVENT (KEEP: hat vs WeBleed sweatband exclusivity)
  function syncHatAndSweatband(a, prefer) {
    if (!a) return a;
    if (a.nwcSweatband && a.hat && a.hat !== 'none') {
      if (prefer === 'band') a.hat = 'none';
      else a.nwcSweatband = false;
    }
    return a;
  }

  // Resolve effective look combining avatar + gear.worn cosmetics + bag tier color
  function resolveAvatar(avatar, gear) {
    const a = normalizeAvatar(avatar, gear);
    const g = gear || {};
    const worn = g.worn || {};
    if (worn.top && COSMETIC_TO_LAYER[worn.top]) a.top = COSMETIC_TO_LAYER[worn.top].id;
    else if (TOPS.some(t => t.id === a.top && t.cosmetic) && !worn.top) a.top = 'pullover_hoodie';
    if (worn.hat && COSMETIC_TO_LAYER[worn.hat]) a.hat = COSMETIC_TO_LAYER[worn.hat].id;
    else if (HATS.some(h => h.id === a.hat && h.cosmetic) && !worn.hat) a.hat = 'cap_fwd';
    syncHatAndSweatband(a, 'hat');
    if (worn.eyewear && COSMETIC_TO_LAYER[worn.eyewear]) a.eyewear = COSMETIC_TO_LAYER[worn.eyewear].id;
    else if (EYEWEAR.some(e => e.id === a.eyewear && e.cosmetic) && !worn.eyewear) a.eyewear = 'none';
    if (worn.pack && COSMETIC_TO_LAYER[worn.pack]) a.pack = COSMETIC_TO_LAYER[worn.pack].id;
    else if (PACKS.some(p => p.id === a.pack && p.cosmetic) && !worn.pack) a.pack = 'default';
    if (a.pack === 'default' && !a.customPackColor && g.bagTier >= 1 && window.WS_DATA && Array.isArray(window.WS_DATA.BAG_LADDER)) {
      const ladder = window.WS_DATA.BAG_LADDER;
      const tierCfg = ladder[Math.min(ladder.length - 1, g.bagTier - 1)];
      if (tierCfg && tierCfg.packColor) a.packColor = tierCfg.packColor;
    }
    return a;
  }

  function resolveHoodColor(avatar, gear) {
    const a = resolveAvatar(avatar, gear);
    const topObj = TOPS.find(t => t.id === a.top);
    if (topObj && topObj.tintable) return a.topColor;
    if (topObj && topObj.hoodColor) return topObj.hoodColor;
    return a.topColor;
  }

  const ANGLES = ["front", "front34", "side", "back34", "back"];

  function angleForRelDeg(relDeg) {
    const d = ((Number(relDeg) || 0) % 360 + 360) % 360;
    if (d < 22.5 || d >= 337.5) return { angle: "back", flip: false };
    if (d < 67.5) return { angle: "back34", flip: false };
    if (d < 112.5) return { angle: "side", flip: false };
    if (d < 157.5) return { angle: "front34", flip: false };
    if (d < 202.5) return { angle: "front", flip: false };
    if (d < 247.5) return { angle: "front34", flip: true };
    if (d < 292.5) return { angle: "side", flip: true };
    return { angle: "back34", flip: true };
  }

  function layerSrcKey(key, angle) {
    if (!angle || angle === "front") return key;
    return angle + "/" + key;
  }

  function listLayers(avatar, gear, angle = "front") {
    const ang = ANGLES.includes(angle) ? angle : "front";
    const a = resolveAvatar(avatar, gear);
    const g = a.body;
    const layers = [];
    const hairObj = HAIRSTYLES.find(h => h.id === a.hair);
    const topObj = TOPS.find(t => t.id === a.top);
    const hatObj = HATS.find(h => h.id === a.hat);
    const shoeObj = SHOES.find(s => s.id === a.shoe);
    const isBack = ang === "back" || ang === "back34";
    const push = (key, color = null, meta = null) => layers.push(Object.assign({ key: layerSrcKey(key, ang), color }, meta || {}));

    const visPack = a.packSkin || a.pack;
    // 1. Backpack behind body for front / front34
    if (!isBack && ang !== "side") {
      const packFit = (g === "f" && ang === "front34") ? { dx: 6, dy: 2 } : null;
      if (RAID_PACKS.includes(visPack)) push("pack_" + visPack, null, packFit);   // RAID CLOTHING (bag skin)
      else if (visPack === "prism") push("pack_prism", null, packFit);
      else if (visPack === "camo") push("pack_camo", null, packFit);   // MULTIPROPS
      else if (visPack === "default") push("pack_default", a.packColor, packFit);
    }

    // 2. Back hair behind body/shoulders for front / front34 / side
    if (!isBack && hairObj && hairObj.back) {
      push(`hair_${a.hair}_back`, a.hairColor, { isHair: true, isLongHair: true });
    }

    // 3. Base body (skin tone)
    push(`body_${g}`, a.skin);
    // NWC-EVENT (KEEP: socks layer, draws only when a.nwcSocks)
    // WeBleed socks sit on the legs, under shoes and under pants. Long pants
    // only leave a cuff in the hem-to-shoe gap; shorts show the full crew sock.
    if (a.nwcSocks) push('acc_nwc_socks', null);

    // 4. Shoes (under pants cuffs; tall raid boots draw over pants cuffs below). Fixed-color event shoes (Red Crocs) keep their own art.
    const raidBoot = !!(shoeObj && shoeObj.raid && !shoeObj.underPants);
    if (!raidBoot) {
      if (shoeObj && shoeObj.frontOnly) push(`shoe_${g}_${shoeObj.id}`, null);   // NEW CLOTHING: front-only art (other angles alias to the front file)
      else push(`shoe_${g}_${a.shoe}`, (shoeObj && shoeObj.tintable === false) ? null : a.shoeColor);
    }

    // 5. Bottoms (under shirt hem)
    const botObj = BOTTOMS.find(b => b.id === a.bottom);
    if (botObj && botObj.frontOnly) push(`bot_${g}_${botObj.id}`, null);   // NEW CLOTHING: front-only art (other angles alias to the front file)
    else push(`bot_${g}_${a.bottom}`, a.bottomColor);

    // 5b. Tall raid boots draw over pants cuffs so extended raid pants tuck cleanly into them
    if (raidBoot) push(`shoe_${g}_${shoeObj.id}`, null);

    // 6. Top
    if (topObj && topObj.frontOnly) push(`top_${g}_${topObj.id}`, null);   // NEW CLOTHING: front-only art (other angles alias to the front file)
    else push(`top_${g}_${(topObj && topObj.layer) || a.top}`, (topObj && topObj.tintable) ? a.topColor : (topObj && topObj.fixedColor) || null);
    // NWC-EVENT (KEEP: Champs Tee print layers, draws only when worn)
    // NWC Champs Tee: navy (or light-on-dark) print sits on top of the tinted fabric.
    if (a.top === 'nwc_champs_tee') {
      const c = String(a.topColor || '#38BDF8').replace('#','');
      const n = c.length === 3 ? c[0]+c[0]+c[1]+c[1]+c[2]+c[2] : c;
      const r = parseInt(n.slice(0,2),16), gC = parseInt(n.slice(2,4),16), b = parseInt(n.slice(4,6),16);
      const luma = 0.2126*r + 0.7152*gC + 0.0722*b;
      const printKey = luma < 90 ? `top_${g}_nwc_champs_tee_print_light` : `top_${g}_nwc_champs_tee_print`;
      push(printKey, null);
    }

    // 6b. Front / front34 backpack shoulder straps OVER shirt
    if (!isBack && ang !== "side") {
      const strapFit = (g === "f" && ang === "front") ? { dy: 4, sx: 0.96 }
        : (g === "f" && ang === "front34") ? { dx: 6, dy: 2 } : null;
      if (RAID_PACKS.includes(visPack)) push("pack_" + visPack + "_straps", null, strapFit);   // RAID CLOTHING (bag skin)
      else if (visPack === "prism") push("pack_prism_straps", null, strapFit);
      else if (visPack === "camo") push("pack_camo_straps", null, strapFit);   // MULTIPROPS
      else if (visPack === "default") push("pack_default_straps", a.packColor, strapFit);
    }

    // 7. Back hair & backpack OVER shirt for back / back34 / side
    if (isBack && hairObj && hairObj.back) {
      push(`hair_${a.hair}_back`, a.hairColor, { isHair: true, isLongHair: true });
    }
    if (isBack || ang === "side") {
      if (RAID_PACKS.includes(visPack)) push("pack_" + visPack, null);   // RAID CLOTHING (bag skin)
      else if (visPack === "prism") push("pack_prism", null);
      else if (visPack === "camo") push("pack_camo", null);   // MULTIPROPS
      else if (visPack === "default") push("pack_default", a.packColor);
    }

    // 8. Male facial hair
    if (g === "m" && a.beard && a.beard !== "none" && ang !== "back") {
      if (ang !== "back34" || a.beard === "short" || a.beard === "full" || a.beard === "long") {
        push(`beard_${a.beard}`, a.hairColor);
      }
    }

    // 9. Face expression (not on back/back34)
    if (!isBack) {
      push(`face_${g}_${a.face}`, null);
    }

    // 10. Neck goggles & nose ring
    if (a.neckGoggles) push("acc_neck_goggles", null);
    if (a.noseRing && ang === "front") push("acc_nose_ring", null);

    // 11. Eyewear
    if (a.eyewear && a.eyewear !== "none") {
      if (ang === "front") {
        push(`acc_${a.eyewear}`, null);
      } else if (ang === "front34" || ang === "side") {
        const mapped = a.eyewear === "cosmic_specs" ? "round_glasses"
          : a.eyewear === "crimson_shades" ? "shades" : a.eyewear;
        push(`acc_${mapped}`, null);
      // NWC-EVENT (KEEP: Mascot Shades back34 branch)
      } else if (ang === "back34" && (a.eyewear === "shades" || a.eyewear === "crimson_shades" || a.eyewear === "nwc_shades")) {
        push(a.eyewear === "nwc_shades" ? "acc_nwc_shades" : "acc_shades", null);
      }
    }

    // NWC-EVENT (KEEP: sweatband layer)
    // 11b. WeBleed sweatband sits on the forehead UNDER front hair so bangs/spikes fall over it.
    // Front view only. Hidden when the hood is up, same as hats. Never mixed with a hat
    // (normalize/resolve already clears the band if a hat is on).
    if (a.nwcSweatband && a.hair !== "hoodup" && ang === "front") {
      const fit = SWEATBAND_FIT[a.hair] || { dy: 0 };
      const bandKey = a.body === "f" ? "acc_f_nwc_sweatband" : "acc_nwc_sweatband";
      push(bandKey, null, { dy: fit.dy || 0 });
    }

    // 12. Front hair (not bald). "hoodup" is a garment hood, so it inherits the parent top color and is not hair-clipped.
    if (a.hair !== "bald") {
      const isHood = a.hair === "hoodup";
      const isLongHair = !!(hairObj && hairObj.back);
      const hairTint = isHood ? resolveHoodColor(a, gear) : a.hairColor;
      push(`hair_${a.hair}_front`, hairTint, { isHair: !isHood, isHood, isLongHair });
    }

    // 13. Hat (optional; hidden when hood is pulled up so caps never poke through the hood)
    if (a.hat && a.hat !== "none" && a.hair !== "hoodup") {
      if (hatObj && hatObj.frontOnly) push(`hat_${hatObj.id}`, null, { isHat: true });   // NEW CLOTHING: front-only art (other angles alias to the front file)
      else push(`hat_${(hatObj && hatObj.layer) || a.hat}`, (hatObj && hatObj.tintable) ? a.hatColor : (hatObj && hatObj.fixedColor) || null, { isHat: true });
    }

    // 14. Forehead FPV goggles & Headphones
    if (a.raidGoggles) push("acc_" + a.raidGoggles, null);   // RAID CLOTHING: raid goggles take the forehead goggles spot
    else if (a.fpvGoggles) push("acc_fpv_goggles", null);
    if (a.headphones) push("acc_headphones", null);
    // NWC-EVENT (KEEP: foam finger layer)
    if (a.foamFinger) push("acc_foam_finger", null);

    return layers;
  }

  // ------------------------------------------------------------------ image & tint cache
  const imgCache = new Map();
  const tintCache = new Map();
  const listeners = new Set();

  function loadLayer(key, onReady) {
    let rec = imgCache.get(key);
    if (!rec) {
      const img = new Image();
      rec = { img, loaded: false, failed: false, cbs: [] };
      img.onload = () => {
        rec.loaded = true;
        const cbs = rec.cbs.splice(0);
        cbs.forEach(fn => { try { fn(); } catch (e) {} });
        listeners.forEach(fn => { try { fn(key); } catch (e) {} });
      };
      img.onerror = () => { rec.failed = true; rec.cbs.length = 0; };
      img.src = layerFile(key);
      imgCache.set(key, rec);
    }
    if (!rec.loaded && !rec.failed && typeof onReady === 'function') {
      if (!rec.cbs.includes(onReady)) rec.cbs.push(onReady);
    }
    return rec;
  }

  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    return [
      parseInt(h.slice(0, 2), 16) / 255,
      parseInt(h.slice(2, 4), 16) / 255,
      parseInt(h.slice(4, 6), 16) / 255
    ];
  }

  function getTintedCanvas(key, img, hexColor) {
    if (!hexColor) return img;
    const ck = key + '|' + hexColor.toUpperCase();
    const cached = tintCache.get(ck);
    if (cached) return cached;

    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const cx = c.getContext('2d');
    cx.drawImage(img, 0, 0, W, H);
    const id = cx.getImageData(0, 0, W, H);
    const d = id.data;
    const [rt, gt, bt] = hexToRgb(hexColor);
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      // Preserve dark anime outlines (lum < 0.16) cleanly, tint midtones & cel shadows smoothly
      let w = (lum - 0.16) / 0.18;
      if (w <= 0) continue;
      if (w > 1) w = 1;
      let scale = lum / 0.80;
      if (scale > 1.15) scale = 1.15;
      const tr = Math.min(255, rt * 255 * scale);
      const tg = Math.min(255, gt * 255 * scale);
      const tb = Math.min(255, bt * 255 * scale);
      d[i]     = Math.round(d[i]     * (1 - w) + tr * w);
      d[i + 1] = Math.round(d[i + 1] * (1 - w) + tg * w);
      d[i + 2] = Math.round(d[i + 2] * (1 - w) + tb * w);
    }
    cx.putImageData(id, 0, 0);
    // Keep cache bounded
    if (tintCache.size > 180) {
      const first = tintCache.keys().next().value;
      tintCache.delete(first);
    }
    tintCache.set(ck, c);
    return c;
  }

  const offscreenCache = new Map();
  const hatMaskCache = new Map();
  let hairScratch = null;

  function getHatCrownMask(hatKey, hatImg, tuckMode) {
    const mode = tuckMode === true ? "nt" : (tuckMode || "long");
    const noSideTuck = mode === "nt";
    const isPtBack = mode === "pt_back";
    const isPtFront = mode === "pt";
    const isTwinBack = mode === "twin_back";
    const isTwinFront = mode === "twin";
    const isLongBack = mode === "long_back";
    const isLongFront = mode === "long";
    const isShortHair = mode === "short";
    const cacheKey = hatKey + "|" + mode;
    if (hatMaskCache.has(cacheKey)) return hatMaskCache.get(cacheKey);
    const mw = 300, mh = 400;
    const c = document.createElement("canvas");
    c.width = mw; c.height = mh;
    const cx = c.getContext("2d", { willReadFrequently: true });
    cx.drawImage(hatImg, 0, 0, mw, mh);
    const id = cx.getImageData(0, 0, mw, mh);
    const d = id.data;
    const out = new Uint8ClampedArray(mw * mh * 4);
    const colMin = new Int16Array(mw).fill(-1);
    const colMax = new Int16Array(mw).fill(-1);
    for (let x = 0; x < mw; x++) {
      for (let y = 0; y < 120; y++) {
        if (d[(y * mw + x) * 4 + 3] > 45) {
          if (colMin[x] < 0) colMin[x] = y;
          colMax[x] = y;
        }
      }
    }
    let minTop = 999;
    for (let x = 0; x < mw; x++) {
      if (colMin[x] >= 0 && colMin[x] < minTop) minTop = colMin[x];
    }
    const domeThresh = Math.min(32, minTop + 18);
    let crownX0 = mw, crownX1 = -1;
    for (let x = 0; x < mw; x++) {
      if (colMin[x] >= 0 && colMin[x] <= domeThresh) {
        if (x < crownX0) crownX0 = x;
        if (x > crownX1) crownX1 = x;
      }
    }
    const isFront = !hatKey.includes("/");
    const isBack = hatKey.startsWith("back/") || hatKey.startsWith("back34/");
    const isFront34 = hatKey.startsWith("front34/");
    const isSide = hatKey.startsWith("side/");
    const isFrontSide = isFront || isFront34 || isSide;
    const rimL = crownX0 < mw ? colMax[Math.min(mw - 1, crownX0 + 3)] : 36;
    const rimR = crownX1 >= 0 ? colMax[Math.max(0, crownX1 - 3)] : 36;
    const rimLVal = rimL > 0 ? rimL : 36;
    const rimRVal = rimR > 0 ? rimR : 36;
    const edgeL = crownX0 < mw && colMax[crownX0] > 0 ? colMax[crownX0] : rimLVal;
    const edgeR = crownX1 >= 0 && colMax[crownX1] > 0 ? colMax[crownX1] : rimRVal;
    const rimAvg = (rimLVal + rimRVal) * 0.5;
    // Tuck upper puffs/curls/spikes cleanly under hats
    const sideBandY = isFront
      ? ((isShortHair || isPtFront) ? 58 : 48)
      : (isBack ? Math.min(40, Math.round(rimAvg + 5)) : ((isShortHair || isPtFront) ? Math.min(50, Math.round(rimAvg + 15)) : Math.min(43, Math.round(rimAvg + 8))));
    const sideSpan = (isShortHair || isPtFront) ? 46 : 38;
    const isBackCap = hatKey.includes("cap_back");
    for (let x = 0; x < mw; x++) {
      const y0 = colMin[x], y1 = colMax[x];
      if (isPtBack || isLongBack || isTwinBack) {
        let bkCut = -1;
        if (isBack) {
          if (crownX1 >= crownX0) {
            if (isTwinBack && x >= crownX0 - sideSpan && x <= crownX1 + sideSpan) {
              // On back/back34, tuck high twin buns completely under hats while keeping lower nape hair
              bkCut = (x >= crownX0 && x <= crownX1) ? Math.min(y0 >= 0 ? y0 + 1 : 45, y1 >= 0 ? y1 : 45) : 45;
            } else if (y0 >= 0 && x >= crownX0 && x <= crownX1) {
              bkCut = Math.min(y0 + 1, y1);
            }
          }
        } else if (crownX1 >= crownX0) {
          const maxCap = isPtBack ? 50 : (isFront ? 41 : (isFront34 ? Math.min(32, Math.round(Math.max(edgeL, edgeR))) : Math.min(37, Math.round(Math.max(rimLVal, rimRVal) + 1))));
          const slope = isPtBack ? 0.65 : (isFront ? 0.45 : 0.30);
          const ancL = isPtBack ? rimLVal : edgeL;
          const ancR = isPtBack ? rimRVal : edgeR;
          if (isSide) {
            const baseRim = Math.round(ancL - 1);
            if (x >= crownX0 && x <= crownX1) {
              bkCut = Math.max(baseRim, y1 >= 0 ? y1 : baseRim);
            } else if (x < crownX0 && x >= crownX0 - sideSpan) {
              bkCut = Math.min(maxCap, Math.round(baseRim + (crownX0 - x) * (isPtBack ? 0.25 : 0.30)));
            } else if (x > crownX1 && x <= crownX1 + sideSpan) {
              bkCut = Math.min(maxCap, Math.round(ancR + (x - crownX1) * slope));
            }
          } else if (x >= crownX0 - sideSpan && x <= crownX1 + sideSpan) {
            const centerRim = Math.round(rimAvg - 1);
            if (x < crownX0) {
              bkCut = Math.min(maxCap, Math.round(ancL + (crownX0 - x) * slope));
            } else if (x > crownX1) {
              bkCut = Math.min(maxCap, Math.round(ancR + (x - crownX1) * slope));
            } else {
              bkCut = Math.max(centerRim, y1 >= 0 ? y1 : centerRim);
            }
          }
        }
        for (let y = 0; y <= bkCut; y++) {
          const idx = (y * mw + x) * 4;
          out[idx] = 255; out[idx + 1] = 255; out[idx + 2] = 255; out[idx + 3] = 255;
        }
        if (y0 >= 0) {
          for (let y = y0; y <= y1; y++) {
            if (d[(y * mw + x) * 4 + 3] > 35) {
              const idx = (y * mw + x) * 4;
              out[idx] = 255; out[idx + 1] = 255; out[idx + 2] = 255; out[idx + 3] = 255;
            }
          }
        }
        continue;
      }
      if (y0 >= 0) {
        const topCut = Math.min(y0 + 1, y1);
        for (let y = 0; y <= topCut; y++) {
          const idx = (y * mw + x) * 4;
          out[idx] = 255; out[idx + 1] = 255; out[idx + 2] = 255; out[idx + 3] = 255;
        }
        for (let y = y0; y <= y1; y++) {
          if (d[(y * mw + x) * 4 + 3] > 35) {
            const idx = (y * mw + x) * 4;
            out[idx] = 255; out[idx + 1] = 255; out[idx + 2] = 255; out[idx + 3] = 255;
          }
        }
      }
      if (crownX1 >= crownX0 && x >= crownX0 - sideSpan && x <= crownX1 + sideSpan) {
        let yMax = -1;
        if (x >= crownX0 && x <= crownX1) {
          if (isFrontSide && isShortHair && !isBackCap) {
            yMax = Math.min(49, Math.max(25, Math.round(rimAvg + 11)));
          } else if (isFrontSide && isPtFront && !isBackCap) {
            yMax = Math.min(48, Math.max(25, Math.round(rimAvg + 9)));
          } else {
            yMax = Math.min(25, Math.max(12, Math.round(minTop + 14))); // strictly above back-cap keyhole
          }
        } else if (!noSideTuck) {
          if (isTwinFront && isFrontSide) {
            // Tuck high twin buns completely under all hats on front/side while letting front34 pigtails emerge under rim
            if (isFront) {
              yMax = (x <= 126 || x >= 174) ? 45 : Math.min(42, Math.round((x < crownX0 ? edgeL : edgeR) + (x < crownX0 ? crownX0 - x : x - crownX1) * 0.55));
            } else if (isSide) {
              yMax = x < crownX0 ? 45 : Math.min(37, Math.round(edgeR + (x - crownX1) * 0.35));
            } else {
              const cap34 = Math.min(32, Math.round(Math.max(rimLVal, rimRVal)));
              yMax = x < crownX0
                ? Math.min(cap34, Math.round(edgeL + (crownX0 - x) * 0.25))
                : Math.min(cap34, Math.round(edgeR + (x - crownX1) * 0.25));
            }
          } else if (isLongFront && isFrontSide) {
            const maxCap = isFront ? 41 : (isFront34 ? Math.min(32, Math.round(Math.max(edgeL, edgeR))) : Math.min(37, Math.round(Math.max(rimLVal, rimRVal) + 1)));
            const slope = isFront ? 0.45 : 0.30;
            yMax = x < crownX0
              ? Math.min(maxCap, Math.round(edgeL + (crownX0 - x) * slope))
              : Math.min(maxCap, Math.round(edgeR + (x - crownX1) * slope));
          } else {
            yMax = sideBandY;
          }
        }
        for (let y = 0; y <= yMax; y++) {
          const idx = (y * mw + x) * 4;
          out[idx] = 255; out[idx + 1] = 255; out[idx + 2] = 255; out[idx + 3] = 255;
        }
      }
    }
    cx.putImageData(new ImageData(out, mw, mh), 0, 0);
    if (hatMaskCache.size > 64) hatMaskCache.delete(hatMaskCache.keys().next().value);
    hatMaskCache.set(cacheKey, c);
    return c;
  }

  function buildOffscreen(layers, onReady) {
    let allLoaded = true;
    const readyItems = [];
    let hatReady = null;
    for (const l of layers) {
      const rec = loadLayer(l.key, onReady);
      if (!rec.loaded) {
        allLoaded = false;
      } else {
        readyItems.push({ layer: l, img: rec.img });
        if (l.isHat) hatReady = { key: l.key, img: rec.img };
      }
    }
    if (!readyItems.length) return { canvas: null, allLoaded };
    const ck = allLoaded ? readyItems.map(r => r.layer.key + (r.layer.color || "") + (r.layer.dx || 0) + "," + (r.layer.dy || 0) + "," + (r.layer.sx || 1)).join("|") : null;
    if (ck && offscreenCache.has(ck)) return { canvas: offscreenCache.get(ck), allLoaded: true };
    const off = document.createElement("canvas");
    off.width = W;
    off.height = H;
    const ox = off.getContext("2d");
    ox.imageSmoothingEnabled = true;
    ox.imageSmoothingQuality = "high";
    for (const { layer, img } of readyItems) {
      const src = layer.color ? getTintedCanvas(layer.key, img, layer.color) : img;
      if (hatReady && layer.isHair) {
        const tuckMode = layer.key.includes("ponytail")
          ? (layer.key.includes("_back") ? "pt_back" : "pt")
          : (layer.key.includes("twintails")
            ? (layer.key.includes("_back") ? "twin_back" : "twin")
            : (layer.isLongHair ? (layer.key.includes("_back") ? "long_back" : "long") : "short"));
        const hatMask = getHatCrownMask(hatReady.key, hatReady.img, tuckMode);
        if (!hairScratch) {
          hairScratch = document.createElement("canvas");
          hairScratch.width = W; hairScratch.height = H;
        }
        const hx = hairScratch.getContext("2d");
        hx.globalCompositeOperation = "source-over";
        hx.clearRect(0, 0, W, H);
        hx.drawImage(src, 0, 0, W, H);
        hx.globalCompositeOperation = "destination-out";
        hx.drawImage(hatMask, 0, 0, W, H);
        hx.globalCompositeOperation = "source-over";
        ox.drawImage(hairScratch, 0, 0, W, H);
      } else if (layer.dx || layer.dy || (layer.sx && layer.sx !== 1)) {
        const sx = layer.sx || 1;
        const dw = W * sx;
        const dx = (W - dw) * 0.5 + (layer.dx || 0);
        const dy = layer.dy || 0;
        ox.drawImage(src, dx, dy, dw, H);
      } else {
        ox.drawImage(src, 0, 0, W, H);
      }
    }
    if (ck) {
      if (offscreenCache.size > 24) offscreenCache.delete(offscreenCache.keys().next().value);
      offscreenCache.set(ck, off);
    }
    return { canvas: off, allLoaded };
  }

  function composeOffscreen(avatar, gear, onReady, angle = "front") {
    const layers = listLayers(avatar, gear, angle);
    return buildOffscreen(layers, onReady);
  }

  function composeFull(ctx, x, y, w, h, avatar, gear, onReady, opts = {}) {
    const angle = opts.angle || "front";
    const { canvas, allLoaded } = composeOffscreen(avatar, gear, onReady, angle);
    if (!canvas) return false;
    ctx.save();
    if (opts.shadow) {
      ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
      ctx.beginPath();
      ctx.ellipse(x + w * 0.5, y + h * 0.96, w * 0.24, h * 0.032, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    if (opts.flip) {
      ctx.translate(x + w, y);
      ctx.scale(-1, 1);
      ctx.drawImage(canvas, 0, 0, W, H, 0, 0, w, h);
    } else {
      ctx.drawImage(canvas, 0, 0, W, H, x, y, w, h);
    }
    ctx.restore();
    return allLoaded;
  }

  // ------------------------------------------------------------------ friend-list icons
  // The Friends list draws many small head icons. composeBust() builds a full 600x800 composite per icon, tints
  // whole layers, and paints a bare body first while clothing images are still loading. These helpers do the same
  // drawing (identical pixels) but: wait until every layer is loaded AND decoded, tint only the head/shoulder area
  // the icon uses, and reuse one scratch canvas instead of making a new 600x800 canvas per friend.
  const BUST_CROP = { x: 136, y: 4, w: 328, h: 328 };
  const BUST_RX = 120, BUST_RY = 0, BUST_RW = 360, BUST_RH = 348;   // crop + a safety margin
  const bustTintCache = new Map();
  let bustScratch = null;
  let bustHairScratch = null;

  function getTintedBustRegion(key, img, hexColor) {
    const ck = key + '|' + hexColor.toUpperCase();
    const cached = bustTintCache.get(ck);
    if (cached) return cached;
    const c = document.createElement('canvas');
    c.width = BUST_RW;
    c.height = BUST_RH;
    const cx = c.getContext('2d', { willReadFrequently: true });   // pixels are read back right away; a CPU canvas avoids a slow GPU read
    cx.drawImage(img, BUST_RX, BUST_RY, BUST_RW, BUST_RH, 0, 0, BUST_RW, BUST_RH);
    const id = cx.getImageData(0, 0, BUST_RW, BUST_RH);
    const d = id.data;
    const [rt, gt, bt] = hexToRgb(hexColor);
    // Same maths as getTintedCanvas(), just over the icon's region.
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      let w = (lum - 0.16) / 0.18;
      if (w <= 0) continue;
      if (w > 1) w = 1;
      let scale = lum / 0.80;
      if (scale > 1.15) scale = 1.15;
      const tr = Math.min(255, rt * 255 * scale);
      const tg = Math.min(255, gt * 255 * scale);
      const tb = Math.min(255, bt * 255 * scale);
      d[i]     = Math.round(d[i]     * (1 - w) + tr * w);
      d[i + 1] = Math.round(d[i + 1] * (1 - w) + tg * w);
      d[i + 2] = Math.round(d[i + 2] * (1 - w) + tb * w);
    }
    cx.putImageData(id, 0, 0);
    if (bustTintCache.size > 96) bustTintCache.delete(bustTintCache.keys().next().value);
    bustTintCache.set(ck, c);
    return c;
  }

  // True once every layer an icon needs is loaded and decoded (a layer that failed to load counts as done, like composeBust).
  function bustReady(avatar, gear) {
    const a = resolveAvatar(avatar, gear);
    const layers = listLayers(a, gear);
    let ready = true;
    for (const l of layers) {
      const rec = loadLayer(l.key);
      if (rec.failed) continue;
      if (!rec.loaded) { ready = false; continue; }
      if (!rec.decodeP) {
        const done = () => { rec.decoded = true; listeners.forEach(fn => { try { fn(l.key); } catch (e) {} }); };
        rec.decodeP = (rec.img.decode ? rec.img.decode() : Promise.resolve()).then(done, done);
      }
      if (!rec.decoded) ready = false;
    }
    return ready;
  }

  // Draws the round head icon into `canvas` (any square size). Call only when bustReady() is true.
  function renderBustIcon(canvas, avatar, gear, opts = {}) {
    const a = resolveAvatar(avatar, gear);
    const layers = listLayers(a, gear);
    const items = [];
    let hatReady = null;
    for (const l of layers) {
      const rec = loadLayer(l.key);
      if (!rec.loaded) continue;
      items.push({ layer: l, img: rec.img });
      if (l.isHat) hatReady = { key: l.key, img: rec.img };
    }
    if (!bustScratch) { bustScratch = document.createElement('canvas'); bustScratch.width = W; bustScratch.height = H; }
    const ox = bustScratch.getContext('2d');
    ox.setTransform(1, 0, 0, 1, 0, 0);
    ox.clearRect(0, 0, W, H);
    ox.imageSmoothingEnabled = true;
    ox.imageSmoothingQuality = 'high';
    for (const { layer, img } of items) {
      const moved = layer.dx || layer.dy || (layer.sx && layer.sx !== 1);
      let src = img, rx = 0, ry = 0, region = false;
      if (layer.color) {
        if (moved) src = getTintedCanvas(layer.key, img, layer.color);
        else { src = getTintedBustRegion(layer.key, img, layer.color); rx = BUST_RX; ry = BUST_RY; region = true; }
      }
      if (hatReady && layer.isHair) {
        const tuckMode = layer.key.includes('ponytail')
          ? (layer.key.includes('_back') ? 'pt_back' : 'pt')
          : (layer.key.includes('twintails')
            ? (layer.key.includes('_back') ? 'twin_back' : 'twin')
            : (layer.isLongHair ? (layer.key.includes('_back') ? 'long_back' : 'long') : 'short'));
        const hatMask = getHatCrownMask(hatReady.key, hatReady.img, tuckMode);
        if (!bustHairScratch) { bustHairScratch = document.createElement('canvas'); bustHairScratch.width = W; bustHairScratch.height = H; }
        const hx = bustHairScratch.getContext('2d');
        hx.globalCompositeOperation = 'source-over';
        hx.clearRect(0, 0, W, H);
        if (region) hx.drawImage(src, rx, ry); else hx.drawImage(src, 0, 0, W, H);
        hx.globalCompositeOperation = 'destination-out';
        hx.drawImage(hatMask, 0, 0, W, H);
        hx.globalCompositeOperation = 'source-over';
        ox.drawImage(bustHairScratch, 0, 0, W, H);
      } else if (moved) {
        const sx = layer.sx || 1;
        const dw = W * sx;
        const dx = (W - dw) * 0.5 + (layer.dx || 0);
        ox.drawImage(src, dx, layer.dy || 0, dw, H);
      } else if (region) {
        ox.drawImage(src, rx, ry);
      } else {
        ox.drawImage(src, 0, 0, W, H);
      }
    }
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    const r = Math.min(w, h) / 2 - 1;
    const cx = w / 2, cy = h / 2;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = a.bg || '#BAE6FD';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bustScratch, BUST_CROP.x, BUST_CROP.y, BUST_CROP.w, BUST_CROP.h, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
    ctx.strokeStyle = opts.borderColor || '#FFFFFF';
    ctx.lineWidth = opts.borderWidth || Math.max(2, r * 0.06);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  // Empty round icon in the pilot's background colour, shown while the clothes are still loading (never a bare body).
  function paintBustPlaceholder(canvas, avatar, gear) {
    const a = resolveAvatar(avatar, gear);
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    const r = Math.min(w, h) / 2 - 1;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
    ctx.fillStyle = a.bg || '#BAE6FD';
    ctx.fill();
    ctx.lineWidth = Math.max(2, r * 0.06);
    ctx.strokeStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, r - 1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function composeBust(ctx, cx, cy, r, avatar, gear, onReady, opts = {}) {
    const a = resolveAvatar(avatar, gear);
    const layers = listLayers(a, gear);
    const { canvas, allLoaded } = buildOffscreen(layers, onReady);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = a.bg || '#BAE6FD';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    if (canvas) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      // Crop head + upper chest cleanly from 300x400 sprite
      ctx.drawImage(canvas, 136, 4, 328, 328, cx - r, cy - r, r * 2, r * 2);
    }
    ctx.restore();
    if (opts.border !== false) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
      ctx.strokeStyle = opts.borderColor || '#FFFFFF';
      ctx.lineWidth = opts.borderWidth || Math.max(2, r * 0.06);
      ctx.stroke();
      ctx.restore();
    }
    return allLoaded;
  }

  function renderThumbnail(canvas, layerKey, colorHex, crop, onReady) {
    const rec = loadLayer(layerKey, onReady);
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!rec.loaded) return false;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const src = colorHex ? getTintedCanvas(layerKey, rec.img, colorHex) : rec.img;
    const [sx, sy, sw, sh] = crop || [0, 0, W, H];
    ctx.drawImage(src, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    return true;
  }

  function preloadCommon() {
    loadLayer('body_m');
    loadLayer('body_f');
    loadLayer('face_m_0');
    loadLayer('face_f_0');
  }

  function preloadAngles(avatar, gear) {
    for (const ang of ANGLES) {
      for (const l of listLayers(avatar, gear, ang)) loadLayer(l.key);
    }
  }

  const DEFAULT_CLOTHES_SET = new Set([
    'top:pullover_hoodie', 'bottom:jeans', 'shoe:sneakers',
    'hat:none', 'hat:cap_fwd', 'pack:none', 'pack:default',
    'eyewear:none', 'acc:fpvGoggles'
  ]);
  function isItemOwned(slot, id, ownedSet, cosSet) {
    if (!ownedSet) return true;
    return DEFAULT_CLOTHES_SET.has(slot + ':' + id) || ownedSet.has(slot + ':' + id);
  }
  // NWC-EVENT (KEEP: Randomize rule. Blocks event clothes until the event, then allows owned ones (after LIVE_END). Already correct for after the event; keep the Date.parse fallback so it works with nwc.js gone)
  // Northeast Whoop Champs clothing is kept out of Randomize until the event starts (Mar 5, 2027). From the event start
  // on (and for the test preview) Randomize may use event clothes the player actually owns.
  const NWC_START_MS = Date.parse('2027-03-05T00:00:00-05:00');
  function nwcRandomizeAllowed() {
    const N = window.NWC;
    try {
      if (N && typeof N.hardOff === 'function' && N.hardOff()) return false;   // NWC-EVENT hard off switch: event clothes stay out of Randomize
      if (N && typeof N.on === 'function' && N.on()) return true;   // live event window or test preview
      const t = (typeof window.wsTrustedNow === 'function') ? window.wsTrustedNow() : Date.now();   // game.js exposes its trusted clock
      const end = (N && Number.isFinite(N.LIVE_END)) ? N.LIVE_END : Date.parse('2027-03-08T00:00:00-05:00');
      return t >= end;                                              // after the event: owned event clothes stay usable
    } catch (e) { return false; }
  }
  function randomAvatar(keepBody, ownedClothes, cosmetics, opts) {
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const nwcOk = !!(opts && typeof opts.nwcAllowed === 'boolean') ? opts.nwcAllowed : nwcRandomizeAllowed();
    const notBlockedNwc = item => nwcOk || !item.nwc;
    const ownedSet = ownedClothes ? new Set(ownedClothes) : null;
    const cosSet = cosmetics ? new Set(cosmetics) : null;
    const allow = (slot, item) => item.cosmetic
      ? (cosSet ? cosSet.has(item.cosmetic) : false)
      : isItemOwned(slot, item.id, ownedSet, cosSet);
    const body = keepBody || pick(BODIES).id;
    const bots = BOTTOMS.filter(b => b.bodies.includes(body) && isItemOwned('bottom', b.id, ownedSet, cosSet));
    const baseTops = TOPS.filter(t => allow('top', t) && notBlockedNwc(t));
    const baseShoes = SHOES.filter(sh => isItemOwned('shoe', sh.id, ownedSet, cosSet) && notBlockedNwc(sh));
    const baseHats = HATS.filter(h => allow('hat', h) && notBlockedNwc(h));
    const baseEyes = EYEWEAR.filter(e => allow('eyewear', e) && notBlockedNwc(e));
    const basePacks = PACKS.filter(pk => !pk.raid && allow('pack', pk));
    const wantBand = nwcOk && isItemOwned('acc', 'nwcSweatband', ownedSet, cosSet) && Math.random() < 0.22;
    const hatId = wantBand ? 'none' : (baseHats.length && Math.random() < 0.55 ? pick(baseHats).id : 'none');
    return normalizeAvatar({
      body,
      skin: pick(SKIN_TONES).hex,
      face: pick(FACES).id,
      hair: pick(HAIRSTYLES).id,
      hairColor: pick(HAIR_COLORS).hex,
      beard: body === 'm' ? pick(FACIAL_HAIR).id : 'none',
      eyewear: baseEyes.length && Math.random() < 0.38 ? pick(baseEyes).id : 'none',
      fpvGoggles: Math.random() < 0.45,
      headphones: isItemOwned('acc', 'headphones', ownedSet, cosSet) && Math.random() < 0.25,
      neckGoggles: isItemOwned('acc', 'neckGoggles', ownedSet, cosSet) && Math.random() < 0.2,
      noseRing: isItemOwned('acc', 'noseRing', ownedSet, cosSet) && Math.random() < 0.15,
      top: baseTops.length ? pick(baseTops).id : 'pullover_hoodie',
      topColor: pick(CLOTHING_COLORS.top),
      bottom: bots.length ? pick(bots).id : 'jeans',
      bottomColor: pick(CLOTHING_COLORS.bottom),
      shoe: baseShoes.length ? pick(baseShoes).id : 'sneakers',
      shoeColor: pick(CLOTHING_COLORS.shoe),
      hat: hatId,
      nwcSweatband: wantBand,
      hatColor: pick(CLOTHING_COLORS.hat),
      pack: basePacks.length && Math.random() < 0.7 ? pick(basePacks.filter(x => x.id !== 'none')).id || 'default' : 'none',
      packColor: pick(CLOTHING_COLORS.pack),
      bg: pick(BG_PASTELS)
    });
  }

  function allExpectedLayerFiles() {
    const files = new Set(['body_m', 'body_f', 'pack_default', 'pack_prism', 'pack_camo']);
    for (let i = 0; i < 8; i++) { files.add('face_m_' + i); files.add('face_f_' + i); }
    for (const h of HAIRSTYLES) {
      if (h.id === 'bald') continue;
      files.add(`hair_${h.id}_front`);
      if (h.back) files.add(`hair_${h.id}_back`);
    }
    for (const b of FACIAL_HAIR) if (b.id !== 'none') files.add(`beard_${b.id}`);
    for (const e of EYEWEAR) if (e.id !== 'none') files.add(`acc_${e.id}`);
    for (const a of TOGGLE_ACCESSORIES) files.add(a.layer);
    // NWC-EVENT (KEEP: preload list entry for the female sweatband layer)
    files.add('acc_f_nwc_sweatband');
    for (const h of HATS) if (h.id !== 'none') files.add(`hat_${h.id}`);
    for (const g of ['m', 'f']) {
      for (const t of TOPS) files.add(`top_${g}_${t.id}`);
      for (const b of BOTTOMS) if (b.bodies.includes(g)) files.add(`bot_${g}_${b.id}`);
      for (const s of SHOES) files.add(`shoe_${g}_${s.id}`);
    }
    return Array.from(files).sort();
  }

  window.WS_CONFIG = Object.assign({ pilotRenderer: '2d' }, window.WS_CONFIG || {});

  window.WS_PLAYER = {
    W, H,
    BODIES, SKIN_TONES, FACES, HAIRSTYLES, HAIR_COLORS, FACIAL_HAIR,
    EYEWEAR, TOGGLE_ACCESSORIES, TOPS, BOTTOMS, SHOES, HATS, PACKS, NEW_CLOTHING, COSMIC_CLOTHING, RAID_CLOTHING, RAID_BOSSES, raidSetGlow, setGen2Clothing,
    CLOTHING_COLORS, BG_PASTELS, COSMETIC_TO_LAYER,
    defaultAvatar, normalizeAvatar, resolveAvatar, resolveHoodColor, listLayers,
    syncHatAndSweatband, SWEATBAND_FIT,
    ANGLES, angleForRelDeg, layerSrcKey,
    layerFile, loadLayer, composeOffscreen, composeFull, composeBust, renderThumbnail, bustReady, renderBustIcon, paintBustPlaceholder,
    preloadCommon, preloadAngles, randomAvatar, allExpectedLayerFiles,
    onLoadAny: fn => { listeners.add(fn); return () => listeners.delete(fn); }
  };
})();
