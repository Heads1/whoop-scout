/* Whoop Scout 8-bit Radio (v0.7).
   Streams Heads' own station, the "Infinity Loops Free to Use Music" library on archive.org
   (items infinityloops-free-to-use-music-1, -2, -3; ~2,000+ copyright-free 8BiT_ [byTe_me] tracks), the same files his
   web player (archive.org/cors/infinityloops-free-to-use-music-1/player.html) plays.
   - Track list: fetched at runtime from https://archive.org/metadata/<item>/files (CORS-enabled JSON), cached in
     localStorage for 7 days, with a small bundled fallback list for offline / first-run failures.
   - Playback: one HTML5 <audio> element, shuffle bag, auto-next on end, skip on error.
   - Pauses when the app is backgrounded; ducks to 35% during battles. No audio is bundled in the APK. */
(function () {
  'use strict';
  const ITEMS = ['infinityloops-free-to-use-music-1', 'infinityloops-free-to-use-music-2', 'infinityloops-free-to-use-music-3'];
  const CACHE_KEY = 'whoopscout.radio.v1';
  const CACHE_TTL = 7 * 24 * 3600 * 1000;
  const MAX_LEN_S = 900;          // skip the long mixtapes so tracks rotate
  const DUCK = 0.35;
  const FALLBACK = [[1, "8BiT___byTe_me__1527714878205198498__step_into_your_soulfrequency_control_-_Underground_WithinbyTe_me.mp3"], [2, "8BiT___byTe_me__1469774242789982229__analog_soul_-_byTe_mecoverdjenT_biTs_rmx.mp3"], [1, "8BiT__1545868704821153973__No_GraviTy_LeTs_Fall_-_byTe_me_Studio_Raw.mp3"], [2, "8BiT___byTe_me__1510718103070314617__roboT_ladys_voice_is_annoying_bye_-_Q_biTchbyTe_me.mp3"], [1, "8BiT___byTe_me__1487238035560071208__Dear_Mr._Regulator..._-_byTe_meland_of_enchanT_biTs_rmx.mp3"], [3, "8BiT___byTe_me__1487218108912369854__Dear_Mr._Regulator..._-_byTe_me.mp3"], [1, "8BiT___byTe_me__1494361508157722704__a_biT_of_Talk_-_byTe_me.mp3"], [2, "8BiT___byTe_me__1466841025288077414__shredinininininin_byTe_me.mp3"], [1, "8BiT___byTe_me__1532875107112976394__Lost_in_Space_-_Underground_WithinbyTe_me.mp3"], [1, "8BiT___byTe_me__1487524176033087698__Sending_it_all..._across_the_night..._-_byTe_mehearT_sTep_rmx.mp3"], [1, "8BiT___byTe_me__1432787519338184805__90_Protocol__Infinity_Loops_8B_rmx.mp3"], [2, "8BiT___byTe_me__1455861205947252848__hush_-_808_biTs.mp3"], [2, "8BiT___byTe_me__1507830918252072971__deepr_shade_of_biT_-_deepr_shade_of_biTsTep_yawbyTe_me.mp3"], [2, "8BiT___byTe_me__1535701067944304710__geT_down_move_-_Cruising_AltitudebyTe_me.mp3"], [3, "8BiT___byTe_me__1519726068414808094__here..._you_left_something_-_Land_of_EnchanT_BiTsbyTe-me.mp3"], [1, "8BiT___byTe_me__1437863852686446774__fractal_sucks..._Underground_WiThin_FracTal_WiThin_rmx.mp3"], [3, "8BiT___byTe_me__1458999983784198285__jungle_biTs_2_-_808_biTs_MixTape.mp3"], [2, "8BiT__1545867755876515901__Lifes_Rollin_CoasTer_-_byTe_me_Studio_Raw.mp3"], [1, "8BiT___byTe_me__1499651861001801780__bassbin_override_-_byTe_mevoltage_control_resonanT_rmx.mp3"], [1, "8BiT___byTe_me__1454575537518416056__biTs_of_squelch_58_-_biTs_of_squelch.mp3"], [2, "8BiT___byTe_me__1431599294120726689__8B_rmx_were_dancing_where_the_pain_leaves_its_mark.mp3"], [1, "8BiT___byTe_me__1454287267383218246__closing_in_-_biT_sum.mp3"], [2, "8BiT___byTe_me__1494886242868006942__beTween_noTes_-_byTe_me.mp3"], [3, "8BiT___byTe_me__1527497810876956823__A_Little_Closer_-_Underground_WithinbyTe_me.mp3"], [1, "8BiT___byTe_me__1510546029341310996__skimming_the_surface_-_byTe_mestatic_discharge.mp3"], [2, "8BiT___byTe_me__1459000097575538718__jungle_biTs_25_-_808_biTs_MixTape.mp3"], [2, "8BiT___byTe_me__1487304989314383962__momenTum_-_byTe_me.mp3"], [3, "8BiT___byTe_me__1431752668694577345__Untitled_8B_rmx.mp3"], [3, "8BiT__1551339153088581732__beauTy_-_byTe_me_Studio_Raw.mp3"], [2, "8BiT___byTe_me__1510540989738127410__skimming_the_surface_-_BiTs_of_SouLbyTe_me.mp3"], [3, "8BiT___byTe_me__1454552840138788925__biTs_of_squelch_E1_-_biTs_of_squelch.mp3"], [1, "8BiT___byTe_me__1508458476827967639__Tremor_s_-_byTe_megrounds_the_noise.mp3"], [1, "8BiT___byTe_me__1469045260800753715__alien_signal_-_byTe_mealien_artifacts.mp3"], [3, "8BiT___byTe_me__1450892555331043400__in_drum_and_bass_loves_grace_BassBin_Love_time_stands_still_rmx.mp3"], [2, "8BiT___byTe_me__1497742782557851779__prop_junkie_-_byTe_mednb_massv_rmx.mp3"], [1, "8BiT___byTe_me__1522481057813762048__Walk_on_WaterSurge_-_Analog_SoulbyTe_me.mp3"], [2, "8BiT___byTe_me__1434802407300403231__8B_-_Bando_Dreams_8B_rmx.mp3"], [3, "8BiT___byTe_me__1505756225244102787__Deep_DrifT_fundamenTal_-_byTe_meexisTence_rmx.mp3"], [1, "8BiT___byTe_me__1544753540667285704__eXo_dusT_-_byTe_me_studio_raw.mp3"], [3, "8BiT___byTe_me__1458995215607267481__dnb_biTs_38_-_808_biTs_MixTape.mp3"]];
  const params = new URLSearchParams(location.search);

  function parseName(fn) {
    const b = fn.replace(/\.mp3$/i, '');
    const m = b.match(/^(.*?)__(\d{10,})__(.*)$/);
    if (!m) return { title: b.replace(/_/g, ' ').replace(/\s+/g, ' ').trim(), artist: '8BiT_' };
    const art = m[1] === '8BiT___byTe_me' ? '8BiT_ [byTe_me]' : m[1] === '8BiT' || m[1] === '8BiT_' ? '8BiT_' : m[1].replace(/_/g, ' ');
    return { title: m[3].replace(/_/g, ' ').replace(/\s+/g, ' ').trim(), artist: art };
  }
  const urlOf = t => `https://archive.org/download/${ITEMS[t[0] - 1]}/${encodeURIComponent(t[1])}`;

  let tracks = FALLBACK.slice(), listSource = 'fallback', bag = [], current = null, history = [];
  let enabled = false, volume = 0.5, ducked = false, hiddenPaused = false, nativePaused = false;
  let waitingGesture = false, errStreak = 0, retryTimer = 0, status = 'off', listeners = [], toastFx = true;
  let audio = null;

  function emit() { const s = api.state(); listeners.forEach(f => { try { f(s); } catch (e) { } }); }
  function ensureAudio() {
    if (audio) return audio;
    audio = new Audio();
    audio.preload = 'auto';
    audio.crossOrigin = 'anonymous';
    audio.setAttribute('playsinline', '');
    audio.addEventListener('ended', () => next('ended'));
    audio.addEventListener('error', () => {
      if (!enabled || !current) return;
      errStreak++;
      status = 'error';
      emit();
      if (errStreak >= 5) { status = 'offline'; emit(); clearTimeout(retryTimer); retryTimer = setTimeout(() => { errStreak = 0; if (enabled) next('retry'); }, 60000); return; }
      setTimeout(() => next('error'), 600);
    });
    audio.addEventListener('playing', () => { errStreak = 0; status = 'playing'; emit(); });
    audio.addEventListener('pause', () => { if (status === 'playing') { status = 'paused'; emit(); } });
    audio.addEventListener('waiting', () => { status = 'loading'; emit(); });
    applyVolume();
    return audio;
  }
  let attackDucked = false, attackDuckLevel = 1, attackDuckRaf = 0;
  const ATTACK_DUCK = 0.6;
  function applyVolume() { if (audio) audio.volume = Math.max(0, Math.min(1, volume * (ducked ? DUCK : 1) * attackDuckLevel)); }
  // idea 11: while a battle sound plays the radio dips to 60%, then glides back up smoothly when the sound ends.
  function setAttackDuck(on) {
    on = !!on;
    if (on === attackDucked) return;
    attackDucked = on;
    const target = on ? ATTACK_DUCK : 1;
    if (attackDuckRaf) { cancelAnimationFrame(attackDuckRaf); attackDuckRaf = 0; }
    if (!audio || typeof requestAnimationFrame !== 'function') { attackDuckLevel = target; applyVolume(); return; }
    const from = attackDuckLevel, t0 = performance.now(), dur = on ? 90 : 380;
    const step = now => {
      const k = Math.min(1, (now - t0) / dur);
      attackDuckLevel = from + (target - from) * k;
      applyVolume();
      attackDuckRaf = k < 1 ? requestAnimationFrame(step) : 0;
    };
    attackDuckRaf = requestAnimationFrame(step);
  }
  function refillBag() {
    bag = tracks.map((_, i) => i);
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
  }
  function pick() {
    if (!bag.length) refillBag();
    const t = tracks[bag.pop()];
    return t || tracks[0];
  }
  function tryPlay() {
    if (!audio || !enabled || hiddenPaused || nativePaused) return;
    const p = audio.play();
    if (p && p.catch) p.catch(err => {
      if (err && err.name === 'NotAllowedError') { status = 'tap'; waitingGesture = true; emit(); }
    });
  }
  // Autoplay fallback: if the WebView/browser refuses to start audio without a gesture, start on the first tap.
  function onGesture() {
    if (!waitingGesture) return;
    waitingGesture = false;
    if (enabled && audio && audio.paused) tryPlay();
  }
  document.addEventListener('pointerdown', onGesture, true);
  document.addEventListener('keydown', onGesture, true);

  function next(why) {
    if (!enabled) return;
    const a = ensureAudio();
    const t = pick();
    current = Object.assign({ url: urlOf(t), item: ITEMS[t[0] - 1], file: t[1] }, parseName(t[1]));
    history.push(current); if (history.length > 20) history.shift();
    status = 'loading';
    a.src = current.url;
    tryPlay();
    // v0.8: no overworld toast; track info lives in Settings only.
    emit();
  }

  function readCache() {
    try { const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); if (c && Array.isArray(c.f) && c.f.length) return c; } catch (e) { }
    return null;
  }
  async function fetchItem(i) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const to = setTimeout(() => ctl && ctl.abort(), 10000);
    try {
      const r = await fetch(`https://archive.org/metadata/${ITEMS[i]}/files`, { signal: ctl ? ctl.signal : undefined, cache: 'no-cache' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      const files = Array.isArray(j) ? j : (j.result || j.files || []);
      return files.filter(f => /\.mp3$/i.test(f.name || '') && (f.source || 'original') === 'original' && !(Number(f.length) > MAX_LEN_S)).map(f => [i + 1, f.name]);
    } finally { clearTimeout(to); }
  }
  let listPromise = null;
  function loadList(force) {
    if (listPromise && !force) return listPromise;
    const cached = readCache();
    if (cached && !force && Date.now() - cached.t < CACHE_TTL) {
      tracks = cached.f; listSource = 'cache'; bag = [];
      return (listPromise = Promise.resolve(api.state()));
    }
    if (cached) { tracks = cached.f; listSource = 'cache-stale'; bag = []; }
    if (params.get('noradionet') === '1') return (listPromise = Promise.resolve(api.state()));
    listPromise = Promise.allSettled(ITEMS.map((_, i) => fetchItem(i))).then(rs => {
      const all = [];
      rs.forEach(r => { if (r.status === 'fulfilled') all.push(...r.value); });
      if (all.length >= 50) {
        tracks = all; listSource = 'archive.org'; bag = [];
        try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), f: all })); } catch (e) { }
      }
      emit();
      return api.state();
    });
    return listPromise;
  }

  const api = {
    ITEMS, FALLBACK_COUNT: FALLBACK.length, parseName,
    init(opts = {}) {
      volume = opts.volume == null ? 0.5 : Number(opts.volume);
      toastFx = opts.toast !== false;
      if (opts.onChange) listeners.push(opts.onChange);
      api.setEnabled(!!opts.enabled);
    },
    onChange(f) { listeners.push(f); },
    setEnabled(on) {
      on = !!on;
      if (on === enabled && (on ? current : true)) { emit(); return; }
      enabled = on;
      if (!on) {
        if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load(); }
        current = null; status = 'off'; waitingGesture = false; clearTimeout(retryTimer);
        emit(); return;
      }
      status = 'loading'; emit();
      loadList().then(() => { if (enabled && !current) next('start'); });
      if (!current) next('start');   // start right away from cache/fallback; the fresh list is used for later tracks
    },
    setVolume(v) { volume = Math.max(0, Math.min(1, Number(v))); applyVolume(); emit(); },
    setDuck(on) { ducked = !!on; applyVolume(); },
    setAttackDuck(on) { setAttackDuck(on); },
    next() { if (enabled) next('skip'); },
    // App lifecycle: Android onPause/onResume (via MainActivity JS hooks) and document visibility.
    nativePause() { nativePaused = true; if (audio && !audio.paused) audio.pause(); },
    nativeResume() { nativePaused = false; if (enabled && audio && audio.paused && !document.hidden) tryPlay(); },
    reloadList() { return loadList(true); },
    state() {
      return { enabled, status, volume, ducked, listSource, trackCount: tracks.length, current: current ? { title: current.title, artist: current.artist, url: current.url } : null,
        paused: audio ? audio.paused : true, time: audio ? audio.currentTime : 0, waitingGesture };
    },
    get audio() { return audio; }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (audio && !audio.paused) { hiddenPaused = true; audio.pause(); } }
    else if (hiddenPaused) { hiddenPaused = false; if (enabled && !nativePaused) tryPlay(); }
  });
  window.addEventListener('pagehide', () => { if (audio) audio.pause(); });
  window.WhoopRadio = api;
})();
