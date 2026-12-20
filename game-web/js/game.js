/* Whoop Scout — playable demo (online-only design; local save until cloud save ships). */
(function () {
  'use strict';
  const D = window.WS_DATA;
  const S = window.WhoopSprites;
  const E = window.WhoopEnv;
  const $ = (sel, root = document) => root.querySelector(sel);
  const params = new URLSearchParams(location.search);
  const SLOWMO = Number(params.get('slowmo') || 1);   // screenshot hook: slow transitions down
  const PSLOW = SLOWMO !== 1;
  const NATIVE = typeof window.Android !== 'undefined' && window.Android.isNative && window.Android.isNative();
  // Xmas update C: Night mode (Settings). Saved on this phone only (not in the cloud save), off by default.
  // ?night=1 / ?night=0 override for tests.
  const NIGHT_KEY = 'whoopscout.nightMode';
  function nightModeOn() {
    const q = params.get('night');
    if (q === '1') return true;
    if (q === '0') return false;
    try { return localStorage.getItem(NIGHT_KEY) === '1'; } catch (e) { return false; }
  }
  function applyNightMode() { try { document.documentElement.classList.toggle('ws-night', nightModeOn()); } catch (e) { /* ignore */ } }
  function setNightMode(on) { try { localStorage.setItem(NIGHT_KEY, on ? '1' : '0'); } catch (e) { /* ignore */ } applyNightMode(); }
  applyNightMode();
  // Test-build event previews (Settings → Test events). Stored on this phone only (not in the cloud save), off by default.
  // Hidden and inert in live builds — same channel check as ?xmasday=1 and ?forcegolden=1.
  const TEST_EVENT_KEY = 'whoopscout.testEvent';
  function testHooksAllowed() { return !!window.WS_CHANNEL && window.WS_CHANNEL !== 'live'; }
  function testEventPreview() {
    if (!testHooksAllowed()) return '';
    try { const v = localStorage.getItem(TEST_EVENT_KEY) || ''; return (v === 'xmasday' || v === 'golden') ? v : ''; }
    catch (e) { return ''; }
  }
  function setTestEventPreview(v) {
    const next = testHooksAllowed() && (v === 'xmasday' || v === 'golden') ? v : '';
    try { localStorage.setItem(TEST_EVENT_KEY, next); } catch (e) { /* ignore */ }
    return testEventPreview();
  }
  // 1.0.0: the build's version (native versionName; web/smoke tests use the patch-notes version or ?appver=)
  const APP_VERSION = (() => {
    if (params.get('appver')) return params.get('appver');
    try { if (NATIVE && window.Android.appVersion) { const v = String(window.Android.appVersion() || ''); if (v && v !== '?') return v; } } catch (e) {}
    return (window.WS_DATA && WS_DATA.PATCH_NOTES && WS_DATA.PATCH_NOTES.version) || 'web';
  })();

  // t368u: Prop-stop look experiment. Leave STOP_LOOK_DEFAULT as '' for the current green icon + fog.
  // Set it to 'A' (softer fog), 'B' (green LED glow), or 'C' (bright blue, including gym + spin screens) to ship a pick.
  // URL ?stops=A|B|C overrides for previews; default gameplay is unchanged.
  const STOP_LOOK_DEFAULT = 'C';
  const STOP_LOOK = (params.get('stops') || STOP_LOOK_DEFAULT).toUpperCase();
  (function applyStopLook() {
    const app = document.getElementById('app');
    if (!app) return;
    app.classList.remove('stops-look-A', 'stops-look-B', 'stops-look-C');
    if (STOP_LOOK === 'A' || STOP_LOOK === 'B' || STOP_LOOK === 'C') app.classList.add('stops-look-' + STOP_LOOK);
    app.dataset.stopsLook = STOP_LOOK || 'current';
  })();

  // ------------------------------------------------------------------ utils
  function hash32(str) {
    let h = 2166136261 >>> 0;
    str = String(str);
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rngFrom(seed) {
    let a = (typeof seed === 'number' ? seed : hash32(seed)) >>> 0 || 1;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rand = () => Math.random();
  const randInt = (a, b, r = rand) => a + Math.floor(r() * (b - a + 1));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = n => Number(n).toLocaleString('en-US');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isMetricUnits = () => !!(save && save.settings && save.settings.units === 'commie');
  function fmtDist(meters, opts = {}) {
    const m = Math.max(0, Number(meters) || 0);
    if (isMetricUnits()) {
      if (m >= 1000) return `${(m / 1000).toFixed(opts.kmDec != null ? opts.kmDec : 1)} km`;
      return `${Math.round(m)} m`;
    }
    if (m >= 400 || opts.preferMiles) {
      const mi = m / 1609.344;
      const dec = mi >= 1 ? (opts.miDec != null ? opts.miDec : 1) : (opts.smallMiDec != null ? opts.smallMiDec : 2);
      return `${mi.toFixed(dec)} mi`;
    }
    return `${Math.round(m * 3.28084)} ft`;
  }
  function fmtSpeedKmh(kmh) {
    const v = Number(kmh) || 0;
    return isMetricUnits() ? `${Math.round(v)} km/h` : `${Math.round(v * 0.621371)} mph`;
  }
  function fmtTempC(tempC) {
    const c = Number(tempC);
    if (!Number.isFinite(c)) return '';
    return isMetricUnits() ? `${Math.round(c)}°C` : `${Math.round(c * 9 / 5 + 32)}°F`;
  }
  function fmtWeightG(grams) {
    const g = Math.max(0, Number(grams) || 0);
    if (isMetricUnits()) {
      if (g >= 1000) return `${(g / 1000).toFixed(2).replace(/\.?0+$/, '')} kg`;
      return `${Math.round(g)} g`;
    }
    if (g >= 453.59237) return `${(g / 453.59237).toFixed(2).replace(/\.?0+$/, '')} lb`;
    const oz = g / 28.349523125;
    return `${oz.toFixed(oz >= 10 ? 1 : 2)} oz`;
  }
  function fmtSizeMm(mm, opts = {}) {
    const v = Math.max(0, Number(mm) || 0);
    if (isMetricUnits()) {
      if (opts.cmAbove && v >= opts.cmAbove) return `${(v / 10).toFixed(1).replace(/\.0$/, '')} cm`;
      return `${Math.round(v)} mm`;
    }
    const inches = v / 25.4;
    return `${inches.toFixed(inches >= 10 ? 1 : 2)} in`;
  }
  function droneSpecs(d) {
    const sp = (d && d.mon) ? monByNum(d.mon) : null;
    const name = (sp && sp.name) || (d && d.species) || (d && d.name) || '';
    const sizeSrc = `${(sp && sp.slug) || ''} ${name}`;
    const mSize = sizeSrc.match(/(?:^|\b|-)(65|75|85|90|95)(?:\b|$)/);
    const rarId = (d && d.rarity) || (sp && sp.rarity) || 'common';
    const type = (sp && sp.type) || 'Brushless';
    const spdStat = (sp && sp.stats && sp.stats.spd) || 18;
    const hpStat = (sp && sp.stats && sp.stats.hp) || 85;
    let frameMm = mSize ? Number(mSize[1]) : 75;
    if (!mSize) {
      if (rarId === 'mythic' || hpStat >= 112) frameMm = 110;
      else if (hpStat >= 98 || rarId === 'epic') frameMm = 95;
      else if (hpStat >= 88 || type === 'Digital' || type === 'Carbon') frameMm = 85;
      else if (spdStat >= 22) frameMm = 65;
      else frameMm = 75;
    }
    const propMm = frameMm <= 65 ? 31 : frameMm <= 75 ? 40 : frameMm <= 85 ? 45 : frameMm <= 95 ? 51 : 64;
    const frameBaseG = { 65: 21, 75: 31, 85: 56, 90: 78, 95: 92, 110: 145 }[frameMm] || 35;
    const typeMult = type === 'Carbon' ? 1.18 : type === 'Digital' ? 1.15 : type === 'LiPo' ? 1.08 : type === 'Analog' ? 0.96 : 1.0;
    const rarMult = rarId === 'mythic' ? 1.35 : rarId === 'epic' ? 1.15 : 1.0;
    const weightG = Math.round(frameBaseG * typeMult * rarMult + Math.max(0, hpStat - 72) * 0.45);
    const topSpeedKmh = Math.round(32 + spdStat * 2.1 + (frameMm >= 85 ? 6 : 0));
    return { frameMm, propMm, weightG, topSpeedKmh };
  }
  const spotDistSuffix = s => (pos && s && Number.isFinite(s.lat) && Number.isFinite(s.lon)) ? ` · ${fmtDist(distM(pos, s))} away` : '';
  function distM(a, b) {
    const R = 6371000, toR = Math.PI / 180;
    const dLat = (b.lat - a.lat) * toR, dLon = (b.lon - a.lon) * toR;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  }
  function offsetLL(lat, lon, dxM, dyM) {
    return { lat: lat + dyM / 111320, lon: lon + dxM / (111320 * Math.cos(lat * Math.PI / 180)) };
  }
  function pickWeighted(list, r = rand) {
    const total = list.reduce((s, x) => s + x.w, 0);
    let v = r() * total;
    for (const x of list) { if ((v -= x.w) < 0) return x; }
    return list[list.length - 1];
  }
  const rarityById = id => D.RARITY.find(r => r.id === id) || D.RARITY[0];
  // ------------------------------------------------------------------ New battle sounds (approved set, audio/battle/*.mp3, files unchanged).
  // Playback uses decoded Web Audio buffers on one AudioContext, so starts are sample-accurate and can be scheduled
  // ahead or started part-way into a file (buffer offset) to put each sound's impact on the visual impact.
  // They follow the "Battle & UI SFX" toggle and volume, like the existing battle sounds. While a battle MP3 plays for
  // an event, the matching old synth sound is skipped so the two don't double up; if the MP3 isn't loaded (or can't be
  // decoded) the old synth sound plays as before.
  const BATTLE_SND_FILES = ['attack_beam', 'attack_contact', 'attack_cosmic', 'attack_flames', 'attack_lightning', 'attack_lipo', 'attack_parts', 'attack_rock', 'attack_static', 'attack_wind', 'battle_crit', 'battle_faint', 'battle_hit', 'battle_hurt', 'battle_launch', 'battle_lose', 'battle_miss', 'battle_win'];
  const BATTLE_SND_FOR = { launch: 'battle_launch', strike: 'battle_hit', hurt: 'battle_hurt', crit: 'battle_crit', miss: 'battle_miss', faint: 'battle_faint', win: 'battle_win', lose: 'battle_lose' };
  // Per-sound mix (gain) and, where useful, a tiny offset into the file that skips leading silence / encoder padding.
  const BATTLE_SND_GAIN = { battle_launch: 0.9, battle_hit: 1.0, battle_hurt: 1.0, battle_crit: 1.0, battle_miss: 1.0, battle_faint: 1.0, battle_win: 0.9, battle_lose: 0.9,
    attack_flames: 0.85, attack_lightning: 0.85, attack_lipo: 0.9, attack_rock: 0.95, attack_wind: 0.9, attack_static: 0.8, attack_beam: 0.85, attack_parts: 0.85, attack_cosmic: 0.85, attack_contact: 0.95 };
  // Attack sounds: cue = time (ms) inside the file of the sound's impact / climax; hitAt = the animation's impact (onHit).
  // start = hitAt - cue: negative -> start the file that far in (offset), positive -> start the file that much later.
  // fadeAt / fadeMs: optional fade-out (ms after the animation starts) so long tails end with the animation.
  const ATTACK_SND_SYNC = {
    flames:    { cue: 265,  hitAt: 265, lead: true },  // continuous flame roar: starts with the jet, runs through impact
    lightning: { cue: 0,    hitAt: 155 },              // the strike crack is at the very start: delay it onto the strike
    lipo:      { cue: 700,  hitAt: 465 },              // throw swish, battery pop at 0.700 s -> pop on impact
    rock:      { cue: 400,  hitAt: 410 },              // whoosh, rock smash at 0.400 s -> smash on impact
    wind:      { cue: 2110, hitAt: 310, fadeAt: 800, fadeMs: 260 },   // turbine spool, blow-off at 2.110 s -> blow-off on impact
    static:    { cue: 260,  hitAt: 260, lead: true },  // continuous RF static: starts with the blast
    beam:      { cue: 340,  hitAt: 195 },              // charge whine, beam burst at 0.340 s -> burst on impact
    parts:     { cue: 480,  hitAt: 340, fadeAt: 820, fadeMs: 300 },   // throw, first crash at 0.480 s -> crash on impact
    cosmic:    { cue: 350,  hitAt: 350 },              // sweep, supernova burst at 0.350 s -> burst on impact
    contact:   { cue: 0,    hitAt: 240 }               // thwack at the very start: delay it onto the lunge strike
  };
  const LUNGE_HIT_AT = 280;                            // plain lunge(): onHit at half of 560 ms
  let timingRingOpen = false;
  let bsCtx = null, bsMaster = null;
  const bsBuffers = {}, bsState = {}, bsHtml = {};
  const battleSndLog = [];
  window.__wsBattleSndLog = battleSndLog;
  const battleSndOn = () => save.settings.sfx !== false && params.get('nosfx') !== '1';
  const battleSndVol = () => clamp(Number(save.settings.sfxVol == null ? 0.7 : save.settings.sfxVol), 0, 1);
  function bsContext() {
    if (bsCtx) return bsCtx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      bsCtx = new AC();
      bsMaster = bsCtx.createGain(); bsMaster.gain.value = 1;
      // gentle limiter so an attack impact stacked with the hit / crit sound never clips
      let out = bsMaster;
      if (bsCtx.createDynamicsCompressor) {
        const comp = bsCtx.createDynamicsCompressor();
        comp.threshold.value = -6; comp.knee.value = 4; comp.ratio.value = 8; comp.attack.value = 0.002; comp.release.value = 0.12;
        bsMaster.connect(comp); out = comp;
      }
      out.connect(bsCtx.destination);
    } catch (e) { bsCtx = null; }
    return bsCtx;
  }
  function bsResume() { try { const c = bsContext(); if (c && c.state === 'suspended') c.resume().catch(() => {}); } catch (e) { } }
  document.addEventListener('pointerdown', bsResume, { capture: true, passive: true });
  document.addEventListener('keydown', bsResume, { capture: true, passive: true });
  document.addEventListener('touchstart', bsResume, { capture: true, passive: true });
  function bsFetch(url) {
    if (window.fetch) return fetch(url).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); });
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest(); x.open('GET', url, true); x.responseType = 'arraybuffer';
      x.onload = () => (x.status === 200 || x.status === 0) && x.response ? resolve(x.response) : reject(new Error('HTTP ' + x.status));
      x.onerror = () => reject(new Error('xhr error'));
      x.send();
    });
  }
  function bsLoad(file) {
    if (bsState[file]) return;
    const c = bsContext();
    if (!c) { bsState[file] = 'failed'; return; }
    bsState[file] = 'loading';
    bsFetch('audio/battle/' + file + '.mp3').then(ab => new Promise((resolve, reject) => {
      const p = c.decodeAudioData(ab, resolve, reject); if (p && p.then) p.then(resolve, reject);
    })).then(buf => { bsBuffers[file] = buf; bsState[file] = 'ready'; })
      .catch(() => { bsState[file] = 'failed'; });
  }
  function preloadBattleSounds() { try { for (const f of BATTLE_SND_FILES) bsLoad(f); } catch (e) { } }
  setTimeout(preloadBattleSounds, 1500);   // decode early so the battle-start sound is ready when the first battle opens
  const battleSndReady = file => bsState[file] === 'ready' && !!bsBuffers[file];
  // idea 11: duck the radio while battle sounds play, restore smoothly afterwards.
  let bsDuckUntil = 0, bsDuckT = 0;
  function battleDuck(untilMs) {
    if (!(window.WhoopRadio && WhoopRadio.setAttackDuck)) return;
    bsDuckUntil = Math.max(bsDuckUntil, untilMs);
    try { WhoopRadio.setAttackDuck(true); } catch (e) { }
    clearTimeout(bsDuckT);
    const check = () => {
      const left = bsDuckUntil - performance.now();
      if (left > 5) { bsDuckT = setTimeout(check, left + 5); return; }
      try { WhoopRadio.setAttackDuck(false); } catch (e) { }
    };
    bsDuckT = setTimeout(check, Math.max(0, bsDuckUntil - performance.now()) + 5);
  }
  // Plays a battle MP3. delayMs: wait before starting (wall clock). offsetMs: where in the file to start.
  // rate: playback rate (SLOWMO). fadeAtMs / fadeMs: fade out, measured from the moment this call is made.
  // Returns the scheduled start info, or null if it could not play.
  function playBattleSound(file, o = {}) {
    if (!BATTLE_SND_FILES.includes(file)) return null;
    try {
      if (!battleSndOn()) return null;
      const sm = o.rate || 1;
      const delay = Math.max(0, o.delayMs || 0), offset = Math.max(0, o.offsetMs || 0);
      const gain = battleSndVol() * (BATTLE_SND_GAIN[file] == null ? 1 : BATTLE_SND_GAIN[file]) * (o.gain == null ? 1 : o.gain);
      const c = bsContext();
      if (battleSndReady(file) && c) {
        if (c.state === 'suspended') c.resume().catch(() => {});
        const buf = bsBuffers[file];
        const src = c.createBufferSource(); src.buffer = buf; src.playbackRate.value = 1 / sm;
        const g = c.createGain(); g.gain.value = gain;
        src.connect(g); g.connect(bsMaster);
        // Output latency: the sound is heard a little after it is scheduled. Start that much earlier when possible.
        const lat = Math.min(0.08, (c.outputLatency || 0) + (c.baseLatency || 0));
        const now = c.currentTime;
        let when = now + delay / 1000 - lat, off = offset / 1000;
        if (when < now) {
          // Can't start in the past. If a delayed start is merely eaten by output latency, start now; if the sound was
          // meant to begin part-way in, skip that much further into the file so its impact still lands on time.
          if (offset > 0 || (o.cueAt != null && o.cueAt >= 300)) off += (now - when) / sm;   // sounds with a lead-in before their impact
          when = now;
        }
        if (off >= buf.duration) return null;
        if (o.fadeAtMs != null) {
          const fs = now + Math.max(0, o.fadeAtMs) / 1000, fe = fs + Math.max(0.02, (o.fadeMs || 250) / 1000);
          g.gain.setValueAtTime(gain, Math.max(now, fs));
          g.gain.linearRampToValueAtTime(0.0001, fe);
          src.start(when, off); src.stop(fe + 0.02);
        } else src.start(when, off);
        const startAt = performance.now() + (when - now) * 1000 + lat * 1000;   // wall time the sound becomes audible
        const endAt = startAt + ((buf.duration - off) * 1000) * sm;
        battleSndLog.push({ file, t: Date.now(), startAt, offsetMs: off * 1000, delayMs: delay, cueAt: o.cueAt == null ? null : o.cueAt, mode: 'webaudio' });
        if (battleSndLog.length > 80) battleSndLog.shift();
        battleDuck(o.fadeAtMs != null ? performance.now() + o.fadeAtMs + (o.fadeMs || 250) : endAt);
        return { startAt };
      }
      if (bsState[file] === 'failed' || !c) {
        // Fallback: plain <audio> element (no sample-accurate offset, but still plays the sound).
        const go = () => {
          try {
            if (!battleSndOn()) return;
            const a = bsHtml[file] || (bsHtml[file] = new Audio('audio/battle/' + file + '.mp3'));
            a.volume = clamp(gain, 0, 1); a.playbackRate = 1 / sm;
            try { a.currentTime = offset / 1000; } catch (e) { }
            const pr = a.play(); if (pr && pr.catch) pr.catch(() => {});
            battleSndLog.push({ file, t: Date.now(), startAt: performance.now(), offsetMs: offset, delayMs: delay, mode: 'html' });
          } catch (e) { }
        };
        if (delay > 0) setTimeout(go, delay); else go();
        return { startAt: performance.now() + delay, fallback: true };
      }
      return null;   // still loading: caller falls back to the synth sound
    } catch (e) { return null; }
  }
  let bsLastFaintAt = -1e9;
  const playSfx = (name, arg) => {
    let skipSynth = false;
    try {
      if (fight && BATTLE_SND_FOR[name]) {
        if (name === 'miss' && timingRingOpen) { /* the attack-ring timing "miss" keeps its own sound */ }
        else if (name === 'faint' && performance.now() - bsLastFaintAt < 1500 * SLOWMO) { skipSynth = battleSndReady('battle_faint') && battleSndOn(); }
        else {
          const file = BATTLE_SND_FOR[name];
          let o = {};
          if (name === 'miss') o = { offsetMs: 30 };                          // skip the silent lead-in of the whoosh
          if (name === 'strike' || name === 'hurt' || name === 'crit') o = { gain: bsAttackSndRecent() ? 0.8 : 1 };
          const r = battleSndReady(file) ? playBattleSound(file, o) : null;
          if (r) {
            skipSynth = true;
            if (name === 'launch') scheduleLaunchMotors(r);   // prop buzz starts on the 5th (last) startup beep, not with the first
            if (name === 'faint') bsLastFaintAt = performance.now();
          }
        }
      }
    } catch (e) { skipSynth = false; }
    if (!skipSynth && window.WhoopSfx) window.WhoopSfx.play(name, arg);
  };
  // Battle start: the startup tones (battle_launch.mp3) play as the fight screen opens; the drone prop buzz that the
  // old launch sound started right away now waits for the 5th (last) startup beep, measured at 2200 ms into the file.
  const LAUNCH_LAST_BEEP_MS = 2200;
  let launchMotorT = 0, launchMotorFight = null, launchMotorGen = 0;
  function cancelLaunchMotors() { launchMotorGen++; if (launchMotorT) { clearTimeout(launchMotorT); launchMotorT = 0; } launchMotorFight = null; }
  function scheduleLaunchMotors(r) {
    cancelLaunchMotors();
    const f = fight, el = f && f.el, gen = launchMotorGen;
    if (!f) return;
    launchMotorFight = f;
    // r.startAt: wall-clock time the tones become audible. The file plays at normal speed (no SLOWMO), so add 2200 ms.
    const wait = Math.max(0, (r && r.startAt != null ? r.startAt : performance.now()) + LAUNCH_LAST_BEEP_MS - performance.now());
    launchMotorT = setTimeout(() => {
      if (gen !== launchMotorGen) return;
      launchMotorT = 0; launchMotorFight = null;
      // Don't start the motors if the battle was left / ended, another battle started, or SFX was muted meanwhile.
      if (!fight || fight !== f || fight.over || (el && !el.isConnected) || (f.el && !f.el.isConnected) || !battleSndOn()) return;
      try { if (window.WhoopSfx && WhoopSfx.state && !WhoopSfx.state().enabled) return; } catch (e) { }
      try { window.WhoopSfx && WhoopSfx.play('buzzAction', 1); } catch (e) { }
    }, wait);
  }
  let bsAttackSndAt = -1e9;
  const bsAttackSndRecent = () => performance.now() - bsAttackSndAt < 1500 * SLOWMO;
  // Your whoop crashing: the fall starts when it is marked down; the old faint sound only played later with the KO box.
  function markMineDown() {
    const el = fq('#f2-mine'); if (el) el.classList.add('down');
    try { if (battleSndReady('battle_faint') && battleSndOn()) { playBattleSound('battle_faint'); bsLastFaintAt = performance.now(); } } catch (e) { }
  }
  function playAttackSound(kind, hitAtOverride) {
    const s = ATTACK_SND_SYNC[kind];
    if (!s) return;
    const hitAt = hitAtOverride == null ? s.hitAt : hitAtOverride;
    const start = hitAt - s.cue;                  // ms after the animation starts (animation clock)
    const o = { rate: SLOWMO };
    if (start >= 0) o.delayMs = start * SLOWMO; else o.offsetMs = -start;
    if (s.fadeAt != null) { o.fadeAtMs = s.fadeAt * SLOWMO; o.fadeMs = s.fadeMs * SLOWMO; }
    o.cueAt = hitAt;
    const r = playBattleSound('attack_' + kind, o);
    if (r) bsAttackSndAt = performance.now();
  }

  // ------------------------------------------------------------------ v0.7 monsters (25-species roster with real art)
  const MON_ALL = window.WS_MONSTERS || [];
  // Region-locked drones (Screagle #102 = USA, Flannelbeaver #103 = Canada). They are real species (bag, Dex, fights, saves all
  // use MON_ALL / monByNum) but they are NOT in MON, the list every roll pool is built from, so no existing roll moves.
  // They only enter a roll through regionRareSwap() below, and only while the pilot is in the matching country.
  const REGION_DRONE_OF = Object.assign({ US: 102, CA: 103 }, (D.REGION_DRONES && D.REGION_DRONES.byCountry) || {});
  const REGION_NUMS = new Set(Object.values(REGION_DRONE_OF).map(Number));
  const isRegionSpecies = m => REGION_NUMS.has(Number(m && typeof m === 'object' ? m.num : m));
  // GEN2-LOCK (pt756u): every Gen 2 drone (#104-#131) stays fully hidden until the New Year event is over, then goes live at
  // 2027-01-02T05:00:00Z, midnight Eastern Time on Jan 2, 2027 (D.GEN2_RELEASE.utc). isGen2Live() (below trustedNow) decides; gen2LiveState is its latest
  // answer, refreshed by syncGen2() every second. While it is off, MON (every roll pool is built from it) holds no Gen 2
  // species, so spawns, gyms, NPC duels, GoodBang, Bandos, Robot Lady and Parts roll exactly as they did before Gen 2.
  // MON is rebuilt in place (same array) when the state flips, so code holding MON sees the change.
  const GEN2_FIRST_NUM = 104, GEN2_LAST_NUM = 131;   // #129-#131 = the three cosmic Legendaries (Dark Matter, Red Giant, Disasteroid)
  const isGen2Num = x => { const n = Number(x && typeof x === 'object' ? x.num : x); return n >= GEN2_FIRST_NUM && n <= GEN2_LAST_NUM; };
  let gen2LiveState = false;
  const gen2Hidden = x => !gen2LiveState && isGen2Num(x);
  const isGen2Drone = d => !!(d && isGen2Num(d.mon));
  const MON = MON_ALL.filter(m => !isRegionSpecies(m) && !isGen2Num(m));
  function rebuildMonPool() {
    MON.length = 0;
    MON_ALL.forEach(m => { if (!isRegionSpecies(m) && !gen2Hidden(m)) MON.push(m); });
    regionRareN = 0;   // rare count changes with Gen 2 in/out
  }
  const monByNum = n => MON_ALL.find(m => m.num === Number(n)) || null;
  // Gen 2 (#104-#131) joins MON, so it rolls in every regular pool alongside Gen 1. GEN1_LAST_NUM marks the split for the
  // few places that must keep Gen 1-only behaviour (Xmas snowman Parts).
  const GEN1_LAST_NUM = 103;
  // NWC-EVENT (KEEP: Bleedwing #101 must stay out of regular pools after the event) NWC_ONLY_SPECIES, isNwcOnlySpecies, regularSpecies, swapNwcOnly below, plus every swapNwcOnly()/regularSpecies() call. Rename to EVENT_ONLY_SPECIES if you like; do not delete.
  // Bleedwing (#101) is a Northeast Whoop Champs species ("The WeBleed moth of Northeast Whoop Champs"). It joined the
  // shared species list with the NWC test event, and the rarity-tier spawn balance overrides its spawn weight of 0, so it
  // leaked into regular wild spawns, gym squads, NPC duels, GiftCards, Bandos and snowman parts. Keep it out of every
  // regular pool. The event's own ring spawns (nwc.js decorateSpawns) are unaffected, so it only shows up while NWC is on.
  const NWC_ONLY_SPECIES = new Set([101]);
  const isNwcOnlySpecies = m => NWC_ONLY_SPECIES.has(Number(m && typeof m === 'object' ? m.num : m));
  const regularSpecies = list => list.filter(m => !isNwcOnlySpecies(m));
  // Index-picked pools (gym squads, NPC duels): if the slot landed on an NWC-only species, swap in another member of the
  // same pool, picked by the same hash. Every other slot keeps exactly the species it had before.
  function swapNwcOnly(m, pool, salt) {
    if (!m || !isNwcOnlySpecies(m)) return m;
    const alt = regularSpecies(pool.filter(Boolean));
    if (!alt.length) return m;
    return alt[hash32('nwc-only-swap|' + String(salt == null ? '' : salt)) % alt.length];
  }
  // Country the pilot is in right now ('US', 'CA' or null for no fix / any other country), from the offline outlines in region.js.
  const regionCountryNow = () => (window.WSRegion ? WSRegion.current() : null);
  let regionRareN = 0;
  // Post-roll swap, same idea as swapNwcOnly: when a regular pick landed on an ordinary rare drone, it becomes this country's
  // region drone with odds 1 in (number of regular rare species), so the region drone is exactly as common as one other rare.
  // Every other pick is returned untouched, and nothing changes at all outside the USA and Canada or with no fix.
  // lvl (optional) keeps pools that honor the pilot's level from handing out a drone above it. salt may be a function, so a
  // roll that is not eligible never touches its random stream.
  function regionRareSwap(m, salt, country, lvl) {
    // NWC-EVENT (KEEP: region swap keeps Bleedwing out of the pool, same helper as above)
    if (!m || m.rarity !== 'rare' || m.starter || isNwcOnlySpecies(m) || isRegionSpecies(m)) return m;
    const c = country === undefined ? regionCountryNow() : country;
    const R = c && REGION_DRONE_OF[c] ? monByNum(REGION_DRONE_OF[c]) : null;
    if (!R) return m;
    if (lvl != null && monMinLvl(R) > lvl) return m;
    // NWC-EVENT (KEEP: same isNwcOnlySpecies helper, excludes #101 from the rare count)
    if (!regionRareN) regionRareN = Math.max(1, MON.filter(x => !x.starter && x.rarity === 'rare' && !isNwcOnlySpecies(x)).length);
    return hash32(`region-swap|${R.num}|${typeof salt === 'function' ? salt() : salt}`) % regionRareN === 0 ? R : m;
  }
  const pad3 = n => String(n).padStart(3, '0');
  // CA-24 evolutions: evolved forms use img/evo/NNN-{m,f,s}.webp (shiny female uses -fs).
  // Xmas variants (#048/#083/#034) use img/{mon,evo}/NNN-xm.webp and NNN-xs.webp (same art for both sexes; no -f/-fs).
  const EVO = window.WS_EVOLUTIONS || {};
  const evoOf = num => EVO[Number(num)] || null;
  const xmasSpecies = () => {
    return (D.EVENTS && D.EVENTS.xmas && D.EVENTS.xmas.species) || [48, 83, 34];   // structural: which species have Xmas art (stays whatever the event switch says)
  };
  const isXmasSpecies = num => xmasSpecies().includes(Number(num));
  const monSrc = (num, sex, shiny, evolved, xmas, extra) => {
    // NWC-EVENT (KEEP-SLIM: earned WeBleed variant drones keep their art; move NWC.monSrc logic (img/mon/NNN-wb*.webp) into game.js, drop the nwcOn() gate)
    if (window.NWC && NWC.monSrc) {
      const alt = NWC.monSrc(num, sex, shiny, evolved, xmas, extra);
      if (alt) return alt;
    }
    const folder = evolved && evoOf(num) ? 'evo' : 'mon';
    if (xmas && isXmasSpecies(num)) return `img/${folder}/${pad3(num)}-${shiny ? 'xs' : 'xm'}.webp`;
    return `img/${folder}/${pad3(num)}-${shiny ? (sex === 'f' ? 'fs' : 's') : sex === 'f' ? 'f' : 'm'}.webp`;
  };
  const monSrcOf = (d, ev) => monSrc(d.mon, d.sex, d.shiny, ev != null ? ev : d.evolved, !!(d && d.xmasVariant), d);
  const monOf = d => (d && d.mon ? monByNum(d.mon) : null);
  // grounded evolved forms carry their motors: no hover bob anywhere (battle, bag, buddy)
  const isGrounded = d => !!(d && d.evolved && evoOf(d.mon) && evoOf(d.mon).grounded);
  const groundCls = d => (isGrounded(d) ? ' grounded' : '');
  // NWC-EVENT (KEEP-SLIM: shows the WeBleed species name on earned variant drones; needs NWC.speciesName moved into game.js)
  const speciesLabel = d => { const sp = monOf(d); if (!sp) return (d && d.name) || ''; if (d && (d.nwcVariant || d.red) && window.NWC && NWC.speciesName) return NWC.speciesName(sp.num, true, !!d.evolved); const ev = d.evolved && evoOf(sp.num); return ev ? ev.name : sp.name; };
  // t316u Dex order: every base species is followed by its evolved form, which is its own Dex entry. Mythics without an
  // evolution (Iso #099, Invertix #100) stay at the end; Infinity #015 just has no follow-up. Internal ids never change:
  // base entries use key "N" (= species num, save.dex), evo entries use key "eN" (save.dexEvo). dexNo = display number.
  const DEX_LIST = [], DEX_BY_KEY = {};
  MON_ALL.forEach(m => { DEX_LIST.push({ key: String(m.num), num: m.num, evo: false }); if (evoOf(m.num)) DEX_LIST.push({ key: 'e' + m.num, num: m.num, evo: true }); });
  DEX_LIST.forEach((e, i) => { e.dexNo = i + 1; DEX_BY_KEY[e.key] = e; });
  // NWC-EVENT (KEEP: Dex hides #101 until owned/seen; after the event NWC is gone so it stays owned-only)
  // WhoopDex entries shown to this pilot. An NWC-only species (Bleedwing #101) stays hidden until the event is on, unless
  // this pilot already spotted or owns it (e.g. from the test event), so nothing they earned disappears. Numbers unchanged.
  function visibleDexList() {
    const nwcOn = !!(window.NWC && NWC.on && NWC.on());
    return DEX_LIST.filter(e => !gen2Hidden(e.num) && (!isNwcOnlySpecies(e.num) || nwcOn || dexStateOf(e.key) >= 1));   // GEN2-LOCK
  }
  const dexKey = (num, evolved) => (evolved && evoOf(num) ? 'e' : '') + Number(num);
  const dexKeyOf = x => (typeof x === 'string' && /^e\d+$/.test(x)) ? x : String(Number(x));
  const dexNoOf = (num, evolved) => { const e = DEX_BY_KEY[dexKey(num, evolved)]; return e ? e.dexNo : Number(num); };
  const dexNoStr = (num, evolved) => pad3(dexNoOf(num, evolved));
  const dexNameOf = e => (e.evo ? evoOf(e.num).name : (monByNum(e.num) || {}).name || '');
  // ===== Golden drones (hidden New Year's Day surprise; NOT in the patch notes) =====
  // A `golden` flag on the individual drone, handled like `shiny`. Cosmetic only (no stat change). Art = the normal (or shiny)
  // sprite run through a luminance gradient-map "classic rich gold statue" treatment on a canvas, cached per sprite (blob URL).
  const GOLD_RAMP = [[0, 42, 23, 0], [0.07, 74, 44, 0], [0.16, 107, 67, 0], [0.32, 200, 144, 26], [0.5, 228, 168, 22], [0.66, 240, 184, 32], [0.82, 255, 224, 122], [0.92, 255, 241, 176], [0.975, 255, 250, 224], [1, 255, 255, 248]];
  let goldLut = null;
  function goldLutGet() {
    if (goldLut) return goldLut;
    const n = 1024; goldLut = new Uint8ClampedArray(n * 3);
    for (let i = 0; i < n; i++) {
      const x = i / (n - 1); let k = 0;
      while (k < GOLD_RAMP.length - 2 && x > GOLD_RAMP[k + 1][0]) k++;
      const a = GOLD_RAMP[k], b = GOLD_RAMP[k + 1], f = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0] || 1)));
      for (let c = 0; c < 3; c++) goldLut[i * 3 + c] = a[c + 1] + (b[c + 1] - a[c + 1]) * f;
    }
    return goldLut;
  }
  function goldBlur(src, W, H, sigma) {
    const r = Math.ceil(sigma * 3), k = new Float32Array(2 * r + 1); let s = 0;
    for (let i = -r; i <= r; i++) { k[i + r] = Math.exp(-(i * i) / (2 * sigma * sigma)); s += k[i + r]; }
    for (let i = 0; i < k.length; i++) k[i] /= s;
    const tmp = new Float32Array(W * H), out = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let a = 0; for (let i = -r; i <= r; i++) { const xx = x + i < 0 ? 0 : x + i >= W ? W - 1 : x + i; a += src[y * W + xx] * k[i + r]; }
      tmp[y * W + x] = a;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let a = 0; for (let i = -r; i <= r; i++) { const yy = y + i < 0 ? 0 : y + i >= H ? H - 1 : y + i; a += tmp[yy * W + x] * k[i + r]; }
      out[y * W + x] = a;
    }
    return out;
  }
  function goldDilate(src, W, H, r) {
    const tmp = new Float32Array(W * H), out = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let m = 0; for (let i = -r; i <= r; i++) { const xx = x + i; if (xx >= 0 && xx < W) { const v = src[y * W + xx]; if (v > m) m = v; } } tmp[y * W + x] = m; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let m = 0; for (let i = -r; i <= r; i++) { const yy = y + i; if (yy >= 0 && yy < H) { const v = tmp[yy * W + x]; if (v > m) m = v; } } out[y * W + x] = m; }
    return out;
  }
  const gsm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / ((b - a) || 1e-6))); return t * t * (3 - 2 * t); };
  // G2 gold: unsharp local contrast -> S-curve -> midtone lift -> ink hold -> gold ramp -> spec whites, plus a thin warm rim light.
  function goldRender(im) {
    const W = im.naturalWidth, H = im.naturalHeight, N = W * H;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(im, 0, 0);
    const id = cx.getImageData(0, 0, W, H), px = id.data;
    const L = new Float32Array(N), A = new Float32Array(N), LA = new Float32Array(N);
    for (let i = 0; i < N; i++) { const o = i * 4; A[i] = px[o + 3] / 255; L[i] = (0.2126 * px[o] + 0.7152 * px[o + 1] + 0.0722 * px[o + 2]) / 255; LA[i] = L[i] * A[i]; }
    const bl = goldBlur(LA, W, H, 2.4), ba = goldBlur(A, W, H, 2.4), dil = goldDilate(A, W, H, 2), lut = goldLutGet();
    const kS = 1 + 3 * 0.378;
    for (let i = 0; i < N; i++) {
      const o = i * 4, a = A[i], rimA = Math.max(0, dil[i] - a) * 0.6;
      if (a < 0.004 && rimA < 0.004) { px[o + 3] = 0; continue; }
      let r = 255, g = 214, b = 96, oa = rimA;
      if (a >= 0.004) {
        const l0 = L[i], lb = ba[i] > 0.01 ? bl[i] / ba[i] : l0;
        let l = Math.min(1, Math.max(0, l0 + 1.55 * (l0 - lb)));
        const dx = l - 0.5; l = 0.5 + dx * kS / (1 + (kS - 1) * 2 * Math.abs(dx));
        l = Math.min(1, Math.max(0, l));
        const prot = gsm(0.075, 0.018, l), shadow = gsm(0.02, 0.1, l) * gsm(0.48, 0.18, l);
        l = Math.min(1, l + 0.38 * shadow * (1 - prot));
        const ink = a > 0.08 ? Math.min(1, Math.max(0, (0.12 - l0) / 0.12)) : 0;
        l = l * (1 - ink) + l0 * 0.55 * ink;
        const li = Math.round(l * 1023) * 3;
        r = lut[li]; g = lut[li + 1]; b = lut[li + 2];
        const spec = Math.min(1, Math.max(0, (l - 0.93) / 0.07)) * 0.55;
        r = r * (1 - spec) + 255 * spec; g = g * (1 - spec) + 255 * spec; b = b * (1 - spec) + 250 * spec;
        oa = a + rimA * (1 - a);
        if (oa > 0 && rimA > 0) { const w = rimA * (1 - a); r = (r * a + 255 * w) / oa; g = (g * a + 214 * w) / oa; b = (b * a + 96 * w) / oa; }
      }
      px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = Math.round(oa * 255);
    }
    cx.putImageData(id, 0, 0);
    return cv;
  }
  const goldCache = Object.create(null), goldFail = Object.create(null), goldPend = Object.create(null);
  let goldQueue = Promise.resolve();
  const goldUrlOf = src => goldCache[src] || null;
  function goldSwapIn(src, url) {
    try {
      document.querySelectorAll('img[data-gsrc]').forEach(im => {
        if (im.getAttribute('data-gsrc') !== src) return;
        const wrap = im.parentNode && im.parentNode.classList && im.parentNode.classList.contains('gold-wrap') ? im.parentNode : null;
        if (url) { im.src = url; if (wrap) wrap.style.setProperty('--gm', `url('${url}')`); }
        if (wrap) wrap.classList.remove('pending');
      });
      // Buy / lose offer scenes draw the whoop from a URL in canvas[data-c]. If gold art finishes after the
      // screen opened, swap the regular sprite URL for the gold one; the spin loop redraws the next frame.
      if (url) {
        document.querySelectorAll('canvas[data-draw="scene"]').forEach(c => {
          let whoop;
          try { whoop = JSON.parse(c.dataset.c || '{}'); } catch (err) { return; }
          if (!whoop || whoop.img !== src) return;
          whoop.img = url;
          c.dataset.c = JSON.stringify(whoop);
        });
      }
    } catch (e) { }
  }
  // Resolves to the gold blob URL for `src` (never rejects; null when the art can't be processed -> normal art shows).
  function goldPrepare(src) {
    if (goldCache[src]) return Promise.resolve(goldCache[src]);
    if (goldFail[src]) return Promise.resolve(null);
    if (goldPend[src]) return goldPend[src];
    const p = goldQueue.then(() => new Promise(res => {
      const finish = url => { if (url) goldCache[src] = url; else goldFail[src] = true; delete goldPend[src]; goldSwapIn(src, url); res(url); };
      const im = new Image();
      im.onload = () => {
        setTimeout(() => {
          try {
            const cv = goldRender(im);
            if (cv.toBlob) cv.toBlob(b => finish(b ? URL.createObjectURL(b) : cv.toDataURL('image/png')), 'image/png');
            else finish(cv.toDataURL('image/png'));
          } catch (e) { finish(null); }
        }, 0);
      };
      im.onerror = () => finish(null);
      im.src = src;
    }));
    goldPend[src] = p; goldQueue = p.then(() => { }, () => { });
    return p;
  }
  const goldWithTimeout = (src, ms) => Promise.race([goldPrepare(src), new Promise(r => setTimeout(() => r(null), ms))]);
  // Warm the gold art of every golden drone in the save, one sprite at a time (so lists never wait on first paint).
  function goldPrewarm() {
    try { (save.drones || []).forEach(d => { if (d && d.golden && d.mon) goldPrepare(monSrc(d.mon, d.sex, d.shiny, d.evolved, d.xmasVariant)); }); } catch (e) { }
  }
  // Day gate: Jan 1 (pilot's local calendar day) judged by trustedNow(); hard-off when the server offset is unknown
  // (CLOCK_GUARD) like the Xmas Day surprise. ?forcegolden=1 forces it on (browser and test builds only, never live).
  function goldenOverride() {
    if (testEventPreview() === 'golden') return true;
    if (params.get('forcegolden') !== '1') return false;
    return testHooksAllowed();
  }
  function goldenDayCtx(now) {
    const G = D.GOLDEN_DAY;
    if (!G || !(D.EVENTS && D.EVENTS.newyear.on)) return null;   // master switch: EVENTS.newyear.on
    return localDayCtx(G, now, goldenOverride());
  }
  // Preview New Year's Day raises the roll to 1 in 3 so a golden can actually be seen; live / off is 1 in 200.
  const goldenOdds = () => (testEventPreview() === 'golden') ? 3 : ((D.GOLDEN_DAY && D.GOLDEN_DAY.odds) || 200);
  // Pure + deterministic: same encounter + pilot + year => same answer, so re-opening an encounter never rerolls it.
  function goldenRollKey(spKey, uid, year) { return hash32(`${D.WORLD_SEED}|${spKey}|${uid}|golden|${year}`) % goldenOdds() === 0; }
  let forceGoldenNext = params.get('forcegolden') === '1' && goldenOverride();
  function goldenRoll(sp, now) {
    const ctx = goldenDayCtx(now);
    if (!ctx) return false;
    if (sp && sp.goldForced) return true;
    if (forceGoldenNext) { forceGoldenNext = false; if (sp) sp.goldForced = true; return true; }
    return goldenRollKey(sp && sp.key, account ? account.uid : 'anon', ctx.year);
  }
  // <img> for a golden drone: wrapper (corner sheen + dust motes) around the gold art; falls back to normal art if processing fails.
  function goldWrapHtml(imgHtml, src, o) {
    const url = goldUrlOf(src);
    let pend = false;
    if (!url) { if (goldFail[src]) return imgHtml; goldPrepare(src); pend = true; }
    const img = imgHtml.replace('<img ', `<img data-gsrc="${src}" `).replace(/ src="[^"]*"/, ` src="${url || src}"`);
    return `<span class="gold-wrap${pend ? ' pending' : ''}${o.back ? ' back' : ''}${o.sad ? ' sad' : ''}"${url ? ` style="--gm:url('${url}')"` : ''}>${img}</span>`;
  }
  function monImg(d, size, o = {}) {
    const src = monSrc(d.mon, d.sex, d.shiny, d.evolved, d.xmasVariant, d);
    const html = `<img class="mon-img${o.back ? ' back' : ''}${o.sad ? ' sad' : ''}${groundCls(d)}${d.evolved && evoOf(d.mon) ? ' evolved' : ''}${o.cls ? ' ' + o.cls : ''}" src="${src}"${o.lazy ? ' loading="lazy" decoding="async"' : ''} alt="${esc(d.name || '')}" draggable="false" style="width:${size}px;height:${size}px">`;
    return d.golden ? goldWrapHtml(html, src, o) : html;
  }
  // Sprite URL for a drone, with the cached gold-statue art when the drone is golden (falls back to the
  // normal / shiny sprite and kicks off goldPrepare until the gold art is ready).
  function monArtSrc(d) {
    const src = monSrc(d.mon, d.sex, d.shiny, d.evolved, d.xmasVariant, d);
    if (!d || !d.golden) return src;
    const url = goldUrlOf(src);
    if (url) return url;
    if (!goldFail[src]) goldPrepare(src);
    return src;
  }
  // Monster art when the drone is one of the 25 species; legacy procedural whoop otherwise (pre-0.7 saves).
  function droneArt(d, size, sad = false, spin = false, lazy = false) { if (!d) return ''; return d.mon ? monImg(d, size, { sad, lazy }) : whoopCanvas(d.colors, size, sad, d.traits, spin); }
  const sexGlyph = d => (d && d.mon ? `<span class="sexg ${d.sex === 'f' ? 'f' : 'm'}">${d.sex === 'f' ? '♀' : '♂'}</span>` : '');
  const shinyPill = (d, cls = '') => (d && d.shiny ? `<span class="shiny-pill ${cls}">✦ SHINY</span>` : '');
  const goldenPill = (d, cls = '') => (d && d.golden ? `<span class="golden-pill ${cls}">★ GOLDEN</span>` : '');
  // NWC-EVENT (KEEP: red pill on earned Red drones; saved flag d.red)
  const redPill = (d, cls = '') => (d && d.red ? `<span class="red-pill ${cls}">🩸 RED</span>` : '');
  const variantPills = (d, cls = '') => (window.NWC && NWC.pills ? NWC.pills(d, cls) : (shinyPill(d, cls) + (d && d.red ? redPill(d, cls) : goldenPill(d, cls))));
  const xmasPill = (d, cls = '') => (d && d.xmasVariant ? `<span class="xmas-pill ${cls}">🎄 XMAS</span>` : '');
  const monKf = sp => ({ hp: sp.stats.hp / 86, dmg: sp.stats.dmg / 19, def: sp.stats.def / 15 });
  const baseFromIvs = (iv, rm, k) => ({ hp: Math.round((90 + iv[0]) * rm * k.hp), dmg: Math.round((19 + iv[1] * 0.4) * rm * k.dmg), def: Math.round((12 + iv[2] * 0.3) * rm * k.def) });
  // "Grade this drone": 1-100 from the three IVs (each 0-15; same clamp and default as normalizeSave: missing/bad -> 8). Read-only, never writes the save.
  const IV_MAX = 15;
  function droneIvs(d) {   // the three IVs, clamped 0-15, missing/bad -> 8
    const iv = d && Array.isArray(d.ivs) ? d.ivs : [];
    return [0, 1, 2].map(i => { const n = Number(iv[i]); return Number.isFinite(n) ? Math.max(0, Math.min(IV_MAX, Math.round(n))) : 8; });
  }
  function droneGrade(d) {
    const sum = droneIvs(d).reduce((a, b) => a + b, 0);
    return Math.max(1, Math.min(100, Math.round(sum / (IV_MAX * 3) * 100)));
  }
  function makeMonDrone(num, o = {}) {
    const sp = monByNum(num); const iv = o.ivs || [8, 8, 8];
    const rm = rarityById(o.rarity || sp.rarity).m, k = monKf(sp);
    let base;
    if (sp.starter) { // starters are balanced to the old Loop-75 starter's power, shaped by their species stats
      const mean = (k.hp + k.dmg + k.def) / 3;
      base = { hp: Math.round(100 * k.hp / mean), dmg: Math.round(22 * k.dmg / mean), def: Math.round(14 * k.def / mean) };
    } else base = baseFromIvs(iv, rm, k);
    const d = { id: o.id || ('d-' + sp.slug + '-' + Date.now().toString(36)), name: sp.name, species: sp.name, mon: sp.num, sex: o.sex === 'f' ? 'f' : 'm', shiny: !!o.shiny,
      rarity: o.rarity || sp.rarity, base, hp: o.hp == null ? base.hp : o.hp, origin: o.origin || 'Wild', ivs: iv,
      caughtAt: o.caughtAt || Date.now(), caughtPlace: o.caughtPlace || '', lvl: pilotLvlNow() };   // catch level = Pilot level when obtained
    if (sp.starter) d.starter = true;
    if (o.xmasVariant && isXmasSpecies(sp.num)) d.xmasVariant = true;
    if (o.golden) d.golden = true;   // New Year's Day surprise: cosmetic variant flag, like shiny
    if (geoLLOk(o.caughtLat, o.caughtLon)) { d.caughtLat = Math.round(o.caughtLat * 1e4) / 1e4; d.caughtLon = Math.round(o.caughtLon * 1e4) / 1e4; }   // wild catch geotag
    if (typeof o.caughtGeo === 'string' && o.caughtGeo) d.caughtGeo = o.caughtGeo;
    if (o.shopBought) d.shopBought = true;   // shop geotag: bought from a shop (GoodBang, Whoop Casino), not wild-caught
    // NWC-EVENT (KEEP: saved drone flags nwcVariant/red on earned drones; do not strip from saves)
    if (o.nwcVariant) d.nwcVariant = true;
    if (o.red) d.red = true;
    if (o.preview) d.preview = true;
    if (o.name) d.name = o.name;
    return d;
  }
  function markDex(num, owned, shiny) {
    if (!num) return false;
    save.dex = save.dex || {};
    const next = owned ? 2 : 1; // 0 unknown · 1 spotted on map · 2 owned (starter or bought)
    const prev = save.dex[num] || 0;
    let changed = next > prev;
    save.dex[num] = Math.max(prev, next);
    if (owned && shiny) {
      save.dexShiny = save.dexShiny || {};
      if (!save.dexShiny[num]) changed = true;
      save.dexShiny[num] = 1;
    }
    return changed;
  }
  function markDexXmas(num, owned, evolved) {
    if (!num || !isXmasSpecies(num)) return false;
    const bag = evolved ? (save.dexEvoXmas = save.dexEvoXmas || {}) : (save.dexXmas = save.dexXmas || {});
    const next = owned ? 2 : 1, prev = Number(bag[num]) || 0;
    if (next <= prev) return false;
    bag[num] = next;
    return true;
  }
  const dexXmasOf = key => { const e = DEX_BY_KEY[key]; if (!e) return 0; const t = e.evo ? save.dexEvoXmas : save.dexXmas; return Number(t && t[e.num]) || 0; };
  // t316u: evolved-form Dex entries. 0 unknown · 1 seen (met one in battle) · 2 owned (evolved one / own one)
  function markDexEvo(num, owned, shiny) {
    if (!num || !evoOf(num)) return false;
    save.dexEvo = save.dexEvo || {};
    const next = owned ? 2 : 1, prev = Number(save.dexEvo[num]) || 0;
    let changed = next > prev;
    save.dexEvo[num] = Math.max(prev, next);
    if (owned && shiny) {
      save.dexEvoShiny = save.dexEvoShiny || {};
      if (!save.dexEvoShiny[num]) changed = true;
      save.dexEvoShiny[num] = 1;
    }
    return changed;
  }
  const dexStateOf = key => { const e = DEX_BY_KEY[key]; if (!e) return 0; return Number((e.evo ? save.dexEvo : save.dex) && (e.evo ? save.dexEvo : save.dex)[e.num]) || 0; };
  const dexShinyOf = key => { const e = DEX_BY_KEY[key]; if (!e) return false; const t = e.evo ? save.dexEvoShiny : save.dexShiny; return !!(t && t[e.num]); };
  function noteEnemySeen(e) {   // an enemy sent out against you counts as "seen" (evolved boss aces -> their evo entry)
    if (!e || !e.mon) return;
    if (e.evolved && evoOf(e.mon)) markDexEvo(e.mon, false, false); else markDex(e.mon, false, false);
    if (e.xmasVariant) markDexXmas(e.mon, false, !!(e.evolved && evoOf(e.mon)));
  }
  // Moves: 4 per species (MONSTERS.md); legacy drones keep the two classic moves.
  const LEGACY_MOVES = [
    { name: 'Throttle Punch', short: 'Punch', pow: 50, text: 'Sure hit', fx: { acc: 0.95 }, icon: '⚡' },
    { name: 'Power Loop', short: 'Loop', pow: 90, text: 'Big heavy loop', fx: { acc: 0.65 }, icon: '🌀' }
  ];
  // CA-24: an evolved form unlocks its 4th move (Special 2) as a stronger MAX signature, by type.
  const EVO_TYPE_BONUS = {
    LiPo: { burn: 0.06, burnT: 3, tag: 'adds a 3-turn burn' },
    Digital: { pierce: 0.2, tag: '+20% armor pierce' },
    Brushless: { first: 1, tag: 'always strikes first' },
    Carbon: { crit: 0.15, tag: '+15% crit chance' },
    Analog: { stun: 0.25, stunT: 1, tag: '25% stun chance' }
  };
  function evoMove(m, type) {
    const E = D.EVOLUTION || {};
    const fx = Object.assign({}, m.fx);
    const out = Object.assign({}, m, { name: `${m.name} MAX`, short: `${m.short || m.name} MAX`, evoMax: true, fx });
    if (m.pow > 0) {
      out.pow = Math.min(E.maxPow || 135, Math.round(m.pow * (E.movePowMult || 1.25)));
      fx.acc = Math.min(1, (fx.acc == null ? 0.95 : fx.acc) + 0.05);
      const b = EVO_TYPE_BONUS[type];
      if (b) {
        if (b.burn && !fx.burn) { fx.burn = b.burn; fx.burnT = b.burnT; }
        if (b.pierce) fx.pierce = Math.min(0.5, (fx.pierce || 0) + b.pierce);
        if (b.first) fx.first = 1;
        if (b.crit) fx.crit = Math.min(0.45, (fx.crit || 0) + b.crit);
        if (b.stun && !fx.stun) { fx.stun = b.stun; fx.stunT = b.stunT; }
        out.text = `${m.text} EVO: ${b.tag}.`;
      }
    } else {
      if (fx.heal) fx.heal = Math.min(0.6, fx.heal * 1.4);
      if (fx.up) { const up = {}; Object.keys(fx.up).forEach(k => { up[k] = Math.round(fx.up[k] * 1.4 * 100) / 100; }); fx.up = up; fx.upT = (fx.upT || 1) + 1; }
      out.text = `${m.text} EVO: 40% stronger, lasts a turn longer.`;
    }
    return out;
  }
  function movesFor(d) {
    const sp = d && d.mon ? monByNum(d.mon) : null;
    const evolved = !!(d && d.evolved);
    const list = sp ? sp.moves.map(m => (evolved && m.lockedUntilEvo && evoOf(sp.num) ? evoMove(m, sp.type) : m)).map(m => Object.assign({}, m, {
      icon: m.pow ? (m.sig ? '★' : sp.icon) : (m.fx.heal ? '✚' : m.fx.up ? '🛡️' : '🌀'),
      locked: !!(m.lockedUntilEvo && !evolved)
    })) : LEGACY_MOVES.map(m => Object.assign({}, m, { locked: false }));
    return list.map((m, i) => Object.assign(m, { idx: i, acc: m.fx.acc == null ? 0.95 : m.fx.acc, tag: m.text }));
  }
  const partsColorFor = num => { const sp = num ? monByNum(num) : null; return (sp && sp.partsColor) ? sp.partsColor : { p: '#0EA5E9', a: '#FACC15' }; };
  const partsIcon = (num, size = 32) => { const c = partsColorFor(num); return iconCanvas('parts', c.p, c.a, size); };
  const partsCount = num => (save.parts && Number(save.parts[num])) || 0;
  function addSpeciesParts(num, qty = 1) {
    if (!num) return 0;
    save.parts = save.parts || {};
    save.parts[num] = (Number(save.parts[num]) || 0) + qty;
    return save.parts[num];
  }
  function bagTierConfigFor(sv = save) {
    if (!sv || !sv.droneBag || !sv.droneBag.owned) return null;
    const ladder = D.BAG_LADDER || [];
    const cap = Number(sv.droneBag.cap) || 0;
    const firstPaid = (ladder[0] && ladder[0].cap) || 95;
    // t342u: Beginner Bag (20 slots, 70 since Dec 2026) sits below the paid ladder and must not look like Tier 1
    if (cap > 0 && cap < firstPaid && D.BEGINNER_BAG) return D.BEGINNER_BAG;
    if (!ladder.length) return null;
    let best = ladder[0];
    for (const b of ladder) {
      if (cap >= b.cap) best = b;
    }
    return best;
  }
  function bagTierFor(sv = save) {
    const cfg = bagTierConfigFor(sv);
    return cfg ? cfg.tier : 0;
  }
  function mapCapToNearestTier(oldCap) {
    const ladder = D.BAG_LADDER || [];
    if (!ladder.length) return null;
    const c = Math.max(0, Number(oldCap) || 0);
    let best = ladder[0];
    let bestDist = Math.abs(best.cap - c);
    for (const b of ladder) {
      const d = Math.abs(b.cap - c);
      if (d < bestDist || (d === bestDist && b.cap >= c)) {
        best = b;
        bestDist = d;
      }
    }
    if (best.cap < c) {
      const higher = ladder.find(b => b.cap >= c);
      if (higher) best = higher;
    }
    return best;
  }
  function syncBagGear(sv = save) {
    if (!sv) return;
    sv.gear = sv.gear || {};
    const cfg = bagTierConfigFor(sv);
    sv.gear.bagTier = cfg ? cfg.tier : 0;
    if (cfg) {
      sv.gear.packColor = cfg.packColor;
      sv.gear.packAccent = cfg.packAccent;
    }
  }

  // ------------------------------------------------------------------ save: per-account local copy + Firestore cloud save
  // Local copy lives under whoopscout.save.v1.<uid>; the pre-0.3 unowned save (whoopscout.save.v1) is migrated
  // into the account on its first sign-in when no cloud doc exists. Cloud doc: players/{uid} (see AuthCloud.java).
  const LEGACY_KEY = 'whoopscout.save.v1';
  const RESET_BACKUP_KEY = 'ws_backup_pre_v1';
  const userKey = uid => 'whoopscout.save.v1.' + uid;
  // Save guard (hotfix 1.0.2b): 3 rotating last-good local backups, a conflict copy, and a kept copy of any unreadable save.
  const BAK_SLOTS = 3, BAK_EVERY_MS = 10 * 60 * 1000;
  const bakKey = (uid, i) => 'ws_bak_' + uid + '_' + i;
  const conflictKey = uid => 'ws_conflict_' + uid;
  const corruptKey = uid => 'ws_corrupt_' + uid;
  const preResetKey = uid => 'ws_prereset_' + uid;
  const DEVICE_KEY = 'ws_device_id';
  function uuid() { return 'p-' + Date.now().toString(36) + '-' + Math.floor(rand() * 1e9).toString(36); }
  function starterDrone() {
    return { id: 'd-starter', name: 'Loop-75 Custom', species: 'Loop-75 Custom', rarity: 'uncommon',
      base: { hp: 100, dmg: 22, def: 14 }, hp: 100, colors: { duct: '#4ADE80', ductShade: '#16A34A', body: '#FF7A45', bodyHi: '#FFB38A', prop: '#38BDF8', eye: '#38BDF8' },
      origin: 'Starter', ivs: [10, 10, 10] };
  }
  // ------------------------------------------------------------------ pilot display name & legacy species rename map
  function sanitizePilotName(raw) {
    return String(raw || '')
      .replace(/[^a-zA-Z0-9 ._\-'!]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 16)
      .trim();
  }
  function defaultPilotName() {
    const acct = account && account.name ? sanitizePilotName(account.name) : '';
    return acct || 'Whoop Pilot';
  }
  function pilotDisplayName() {
    const saved = save && save.pilotName ? sanitizePilotName(save.pilotName) : '';
    return saved || defaultPilotName();
  }
  const LEGACY_MON_NAME_MAP = {
    'spark nugget 65': 1, 'spark nugget': 1,
    'lipozilla': 2,
    'cine puff 85': 3, 'cine puff': 3,
    'duct sprite 65': 4, 'duct sprite': 4,
    'fuzzy bee 75': 5, 'fuzzy bee': 5,
    'loop gremlin 75': 6, 'loop gremlin': 6,
    'pocket mite 65': 7, 'pocket mite': 7,
    'carbon viper 85': 8, 'carbon viper': 8, 'carbon viper 125': 8,   // t505: renamed (was "Carbon Viper 85"); saved default names migrate on load
    'bando rhino': 9,
    'gap goblin 75': 10, 'gap goblin': 10,
    'static phantom': 11,
    'failsafe banshee': 12,
    'yaw yeti 85': 13, 'yaw yeti': 13,
    'gimbal drake 95': 14, 'gimbal drake': 14, 'gimbal drake 155': 14,   // pt713u: renamed (was "Gimbal Drake 95" / evolved "Gimbal Drake 155"); saved default names migrate on load
    'infinity-90': 15,
    'propwash kraken': 18,
    'ampere ant': 26,
    'solder frog': 28,
    'surge phoenix': 29,
    'volt lynx': 30, 'thundermane': 30,
    'micro fox': 31,
    'hover toad': 32,
    'gale falcon': 33,
    'rotor stag': 34,
    'cyclone oni': 35,
    'hex crab': 36,
    'armordillo': 37,
    'standoff mantis': 38,
    'grizzframe': 39,
    'carbon ankylo': 40, 'carbon rex': 40,
    'static gecko': 41,
    'squelch skunk': 42,
    'rssi raven': 43,
    'chirp chameleon': 44,
    'signal hydra': 45,
    'pixel panda': 46,
    'bitrate bunny': 47,
    'gimbal penguin': 48,
    'codec koala': 49,
    'holo griffin': 50,
    'volt chinchilla': 51,
    'arc jaguar': 52,
    'solder slug': 53,
    'cell finch': 54,
    'capacitor crab': 55,
    'fuse badger': 56,
    'flux axolotl': 57,
    'xt60 scorpion': 58,
    'esc salamander': 59,
    'overvolt raiju': 60,
    'cine dolphin': 61,
    'gyro narwhal': 62,
    'pixel gecko': 63,
    'bitrate finch': 64,
    'shutter beetle': 65,
    'dvr ferret': 66,
    'osd chimp': 67,
    'sensor lynx': 68,
    '4k manta': 69,
    'latency leviathan': 70,
    'kv kitten': 71,
    'stator lynx': 72,
    'bell pup': 73,
    'torque mole': 74,
    'prop wash duck': 75,
    'airmode squirrel': 76,
    'triblade toucan': 77,
    'magneto ram': 78,
    'thrust wyvern': 79,
    'desync chimera': 80,
    'skid roach': 81,
    'canopy hedgehog': 82,
    'tpu pug': 83,
    'ziptie iguana': 84,
    'chamfer tortoise': 85,
    'standoff porcupine': 86,
    'unibody wolverine': 87,
    'gantry gargoyle': 88,
    'bando behemoth': 89,
    'snowgrain mouse': 90,
    'osd possum': 91,
    'vtx firefly': 92,
    'antenna mantis': 93,
    'multipath lemur': 94,
    'failsafe jackal': 95,
    'squelch peacock': 96,
    '5.8g sphinx': 97,
    'osd krakenling': 98
  };
  function isLegacySpeciesNameFor(monNum, nameStr) {
    const lc = String(nameStr || '').trim().toLowerCase();
    if (!lc) return true;
    return LEGACY_MON_NAME_MAP[lc] === Number(monNum);
  }
  function defaultSave() {
    const d = defaultSaveRaw();
    if (!achOn()) delete d.achievements;   // ?feat_ach=0: no achievements field at all
    d.resetEpoch = currentResetEpoch();
    return d;
  }
  // GoodBang orders: [{ id, orderedAt, readyAt, drone: { mon, sex, shiny, ivs[3], rarity } }]. Bad entries are dropped.
  function sanitizeGiftOrders(list) {
    if (!Array.isArray(list)) return [];
    const out = [], seen = new Set();
    for (const o of list) {
      if (!o || typeof o !== 'object' || !o.drone || typeof o.drone !== 'object') continue;
      const id = String(o.id || '').slice(0, 40);
      const mon = Number(o.drone.mon);
      const readyAt = Number(o.readyAt), orderedAt = Number(o.orderedAt);
      if (!id || seen.has(id) || !Number.isFinite(readyAt) || readyAt <= 0 || !MON_ALL.some(m => m.num === mon && !m.starter)) continue;
      const ivs = Array.isArray(o.drone.ivs) && o.drone.ivs.length === 3 ? o.drone.ivs.map(v => clamp(Math.round(Number(v) || 0), 0, 11)) : [8, 8, 8];
      const rarity = ['uncommon', 'rare', 'epic'].includes(o.drone.rarity) ? o.drone.rarity : monByNum(mon).rarity;
      seen.add(id);
      out.push({ id, orderedAt: Number.isFinite(orderedAt) && orderedAt > 0 ? orderedAt : readyAt - ((D.GIFTCARD && D.GIFTCARD.delayMs) || 86400000), readyAt, drone: { mon, sex: o.drone.sex === 'f' ? 'f' : 'm', shiny: !!o.drone.shiny, ivs, rarity, fullHp: !!o.drone.fullHp, ...(o.drone.xmasVariant ? { xmasVariant: true } : {}), ...(o.drone.golden ? { golden: true } : {}) } });
      if (out.length >= 50) break;
    }
    return out;
  }
  function defaultSaveRaw() {
    return {
      schemaVersion: 1, playerId: uuid(), createdAt: Date.now(), updatedAt: 0, ownerUid: null,
      rev: 0, progress: 0, lastDevice: '',   // hotfix 1.0.2b: save revision, progress score and last writing phone (diagnostics + conflict checks)
      level: 1, xp: 0, bux: 300,
      items: { props: 1, lipo: 2, glue: 2, iron: 0, vtx: 0, beacon: 0, stick: 0, giftcard: 0, sciencewall: 0, karen: 0 },
      bandoSearched: {},
      lastSeenVersion: APP_VERSION, // brand-new players don't get patch notes for the version they installed
      resetEpoch: 0, resetAtMs: 0, resetNoticePending: false, resetIgnoreTrades: false,
      beaconUntil: 0,
      stickTimeUntil: 0,
      giftOrders: [],
      casino: { spins: 0, sinceEpic: 0, spent: 0 },
      beaconGiftClaimed: false,
      xmasDay: {},
      drones: [starterDrone()], activeDroneId: 'd-starter',
      battleTeam: ['d-starter'],
      droneBag: { owned: false, cap: 0 },
      journal: { fights: 0, wins: 0, losses: 0, flees: 0, streak: 0, bestStreak: 0, spins: 0, parkWins: 0, bossWins: 0, km: 0, rarest: null, pilotsMet: {}, catches: 0, wildBeacons: 0, karenCalls: 0, merchBuys: 0, evolves: 0 },
      achievements: { v: 1, unlocked: {}, backfilled: {}, needsBackfill: false },
      badges: {}, cosmetics: [], ownedClothes: [],
      recentPilots: [], cleared: {}, spinCooldowns: {}, parkCooldowns: {}, gymCooldowns: {}, gymLastBeaten: {},
      lastMove: {},            // v0.7: remembered move index per drone id
      starterPicked: false, dex: {}, dexShiny: {}, dexEvo: {}, dexEvoShiny: {}, dexXmas: {}, dexEvoXmas: {}, leadersMet: {}, walkXpM: 0, walkPartM: 0, parts: {}, bagMigratedV092: true, bagMigratedV095B35: true, bagPlus20T324: true, bagPlus50: true, lastRewardedLevel: 1, shopBought: {}, welcomed: false, beginnerBundleClaimed: false, tutorial: '', cosmicIntroSeen: false,
      friends: { code: '', handle: '', handleClaimed: false, seenRequestIds: [], appliedTradeIds: [], confirmedTradeIds: [], outgoingOffers: {} },
      tradeRevision: 0,
      settings: { anyDistance: false, weatherFx: true, demoTime: 'auto', demoWeather: 'auto', radio: true, radioVol: 0.5, sfx: true, sfxVol: 0.7, screensaver: false, droneSort: 'recent', units: 'freedom' },
      gear: { hatColor: '#0EA5E9', goggleColor: '#38BDF8', hoodieColor: '#FF7A45', packColor: '#14B8A6', packAccent: '#FACC15', bagTier: 0, worn: {} },
      pilotName: '',
      avatar: null,
      avatarSet: false
    };
  }
  // Journal counters behind the newer achievements (all default to 0). Counted from the update on; achievements whose stat already
  // exists in the save (dex, shinies, evolutions, boss wins, km, Bando searches, flees) are read live, so veterans get credit at once.
  const ACH2_COUNTERS = ['ambushWins', 'walkParts', 'casinoCherries', 'casinoJackpots', 'casinoNoDrone', 'stormCatches', 'fogCatches', 'nightCatches', 'snowCatches', 'repairs', 'duoWins', 'fullHpLosses', 'ringMissRun', 'bestRingMiss', 'teardownDayN', 'bestTeardownDay', 'shinyFemale'];
  function normalizeSave(obj) {
    const d = defaultSave();
    const hadV095B35Flag = !!(obj && obj.bagMigratedV095B35);
    const hadBagPlus20 = !!(obj && obj.bagPlus20T324);
    const hadBagPlus50 = !!(obj && obj.bagPlus50);
    const hasLastRewarded = !!(obj && obj.lastRewardedLevel != null && Number.isFinite(Number(obj.lastRewardedLevel)));
    const hadBattleTeam = !!(obj && Array.isArray(obj.battleTeam));
    const s = Object.assign(d, obj || {});
    s.settings = Object.assign(defaultSave().settings, s.settings || {});
    s.settings.screensaver = !!s.settings.screensaver;
    // Fix #13: 'hp' was missing here, so the HP sort reset to Recent on every load. 'evolved' is new (Xmas update K).
    if (!['recent', 'az', 'dex', 'rarity', 'hp', 'evolved', 'canevolve'].includes(s.settings.droneSort)) s.settings.droneSort = 'recent';
    if (!['freedom', 'commie'].includes(s.settings.units)) s.settings.units = 'freedom';
    s.gear = Object.assign(defaultSave().gear, s.gear || {});
    if (!s.gear.worn || typeof s.gear.worn !== 'object') s.gear.worn = {};
    if (!Number.isFinite(s.walkXpM) || s.walkXpM < 0) s.walkXpM = 0;
    if (!Number.isFinite(s.walkPartM) || s.walkPartM < 0) s.walkPartM = 0;
    if (!s.parts || typeof s.parts !== 'object') s.parts = {};
    if (!s.shopBought || typeof s.shopBought !== 'object') s.shopBought = {};
    s.items = Object.assign({ props: 0, lipo: 0, glue: 0, iron: 0, vtx: 0, beacon: 0, stick: 0, giftcard: 0, karen: 0 }, s.items || {});
    if (!s.bandoSearched || typeof s.bandoSearched !== 'object') s.bandoSearched = {}; // b43: { [bandoId]: windowId }
    // 0.9.6: saves from before patch notes existed came from an older build, so they see the notes once
    if (!obj || typeof obj.lastSeenVersion !== 'string') s.lastSeenVersion = obj ? '0.9.5' : APP_VERSION;
    s.beaconUntil = (Number.isFinite(Number(s.beaconUntil)) && Number(s.beaconUntil) > 0) ? Number(s.beaconUntil) : 0;
    s.stickTimeUntil = (Number.isFinite(Number(s.stickTimeUntil)) && Number(s.stickTimeUntil) > 0) ? Number(s.stickTimeUntil) : 0;
    s.giftOrders = sanitizeGiftOrders(s.giftOrders);
    { const c = (s.casino && typeof s.casino === 'object' && !Array.isArray(s.casino)) ? s.casino : {}; const n = k => { const v = Math.floor(Number(c[k])); return Number.isFinite(v) && v > 0 ? v : 0; }; s.casino = { spins: n('spins'), sinceEpic: n('sinceEpic'), spent: n('spent') };
      // pt833u backfill: saves from before the spend counter get lifetime pulls x 2,500, once (spentBackfilled). Never lowers a value already counted.
      if (c.spentBackfilled === true) s.casino.spentBackfilled = true;
      else { const bf = s.casino.spins * 2500; if (bf > s.casino.spent) s.casino.spent = bf; s.casino.spentBackfilled = true; }
    }   // Whoop Casino: lifetime spins + spins since the last Epic (pity) + lifetime $H spent on pulls (pt831u)
    if (!s.snowmen || typeof s.snowmen !== 'object' || Array.isArray(s.snowmen)) s.snowmen = {};   // Xmas: { snowmanId: collectedAt }
    s.beaconGiftClaimed = !!s.beaconGiftClaimed;
    // hidden Xmas Day surprise claims: { "2026": { gift: true, spirit: true } } (never reset)
    if (!s.xmasDay || typeof s.xmasDay !== 'object' || Array.isArray(s.xmasDay)) s.xmasDay = {};
    for (const yk of Object.keys(s.xmasDay)) { const e = s.xmasDay[yk]; s.xmasDay[yk] = (e && typeof e === 'object') ? { gift: !!e.gift, spirit: !!e.spirit } : { gift: false, spirit: false }; }
    s.journal = Object.assign(defaultSave().journal, s.journal || {});
    // Streak Heat (pt704u): a save from before Streak Heat keeps its current streak, and milestones that streak already
    // passed count as paid, so the update never pays retroactively.
    if (s.journal.streakHeatPaid == null) { const st0 = s.journal.streak || 0; s.journal.streakHeatPaid = st0 >= 5 ? 5 : st0 >= 3 ? 3 : 0; }   // milestones: 3 and 5 (STREAK_HEAT_MILESTONES, declared later)
    if (!s.journal.pilotsMet || typeof s.journal.pilotsMet !== 'object') s.journal.pilotsMet = {};
    ['catches', 'wildBeacons', 'karenCalls', 'merchBuys', 'evolves'].forEach(k => { const v = Number(s.journal[k]); s.journal[k] = Number.isFinite(v) && v > 0 ? v : 0; });
    // New achievements (Dex / Shinies / Bosses / Bandos / Casino / Weather / FPV jokes): extra journal counters. A missing or bad value loads as 0, so older saves load fine.
    ACH2_COUNTERS.forEach(k => { const v = Number(s.journal[k]); s.journal[k] = Number.isFinite(v) && v > 0 ? Math.floor(v) : 0; });
    if (typeof s.journal.teardownDayKey !== 'string') s.journal.teardownDayKey = '';
    // t258u achievements: migrate (never reset). Saves from before achievements get their progress backfilled once.
    const hadAch = !!(obj && obj.achievements && typeof obj.achievements === 'object');
    if (!achOn()) {
      // flag off (live): leave achievement state exactly as found; never create or pay anything
      if (hadAch) s.achievements = obj.achievements; else delete s.achievements;
    } else {
    s.achievements = Object.assign({ v: 1, unlocked: {}, backfilled: {}, needsBackfill: false }, hadAch ? obj.achievements : {});
    if (!s.achievements.unlocked || typeof s.achievements.unlocked !== 'object') s.achievements.unlocked = {};
    if (!s.achievements.backfilled || typeof s.achievements.backfilled !== 'object') s.achievements.backfilled = {};
    if (!hadAch && obj) {
      s.achievements.needsBackfill = true;
      // counters that did not exist yet: rebuild them from what the save already holds
      const drs = Array.isArray(s.drones) ? s.drones : [];
      const bought = drs.filter(x => x && !x.starter && x.origin && !['Bando', 'Starter', 'Wild'].includes(x.origin) && !/^d-starter|^d-bando/.test(String(x.id))).length;
      s.journal.catches = Math.max(s.journal.catches, bought);
      const merchOwned = (Array.isArray(s.ownedClothes) ? s.ownedClothes : []).filter(k => /:merch_/.test(String(k))).length;
      s.journal.merchBuys = Math.max(s.journal.merchBuys, merchOwned);
      s.journal.evolves = Math.max(s.journal.evolves, drs.filter(x => x && x.evolved).length);
    }
    } // end achievements flag on
    s.droneBag = Object.assign({ owned: false, cap: 0 }, s.droneBag || {});
    // v0.9.5-b35 18-tier bag migration: keep bought capacity, map to nearest tier, NEVER lower capacity
    // t324u: every bag tier got +20 slots. Owned bags from before get +20 once (tier stays the same, nothing resets).
    if (s.droneBag.owned && !hadBagPlus20) s.droneBag.cap = Math.max(0, Number(s.droneBag.cap) || 0) + 20;
    s.bagPlus20T324 = true;
    // Dec 2026: every bag got +50 slots (Beginner 20 -> 70, shop tiers 45..300 -> 95..350). Owned bags from before get +50 once
    // (tier stays the same, never lowered). Runs after the +20 step, so very old saves get both, then are matched to the new ladder.
    if (s.droneBag.owned && !hadBagPlus50) s.droneBag.cap = Math.max(0, Number(s.droneBag.cap) || 0) + 50;
    s.bagPlus50 = true;
    if (s.droneBag.owned) {
      const oldCap = Math.max(0, Number(s.droneBag.cap) || 0);
      const firstPaid = (D.BAG_LADDER && D.BAG_LADDER[0] && D.BAG_LADDER[0].cap) || 95;
      // t342u: keep the Beginner Bag (20 slots, 70 since Dec 2026); never snap a below-ladder cap up to Tier 1
      if (oldCap > 0 && oldCap < firstPaid) {
        s.droneBag.cap = oldCap;
      } else {
        const mapped = mapCapToNearestTier(oldCap);
        const mappedCap = mapped ? mapped.cap : firstPaid;
        s.droneBag.cap = Math.max(oldCap, mappedCap);
      }
    } else {
      s.droneBag.cap = 0;
    }
    s.bagMigratedV092 = true;
    s.bagMigratedV095B35 = true;
    // t342u: first-run welcome. Existing saves (any real progress) skip it and do not receive the bundle.
    if (obj && obj.welcomed == null && obj.beginnerBundleClaimed == null) {
      const preexisting = (Number(s.level) || 1) > 1 || (Number(s.xp) || 0) > 0
        || !!(s.journal && ((s.journal.fights || 0) > 0 || (s.journal.spins || 0) > 0))
        || (Array.isArray(s.drones) && (s.drones.length > 1 || s.drones.some(d => d && d.starter && d.mon)))
        || !!(s.droneBag && s.droneBag.owned)
        || !!s.starterPicked;
      s.welcomed = preexisting;
      s.beginnerBundleClaimed = preexisting;
    } else {
      s.welcomed = !!s.welcomed;
      s.beginnerBundleClaimed = !!s.beginnerBundleClaimed;
    }
    // pt724u: Robot Lady tutorial state. Saves from before it have none, so they never get the auto-start (Settings can replay it).
    if (!['pending', 'done', 'skipped'].includes(s.tutorial)) s.tutorial = '';
    // Cosmic Invasion intro (Gen 2 cutscene): saves from before it default to unseen, so every pilot sees it once.
    s.cosmicIntroSeen = !!s.cosmicIntroSeen;
    // Spirit news videos: saves from before them default to unseen, so every pilot sees each video once.
    s.spiritVideo1Seen = !!s.spiritVideo1Seen;
    s.spiritVideo2Seen = !!s.spiritVideo2Seen;
    // Level-up reward idempotency: existing saves start from their current level (no retroactive flood)
    const curLvl = clamp(Math.floor(Number(s.level) || 1), 1, D.MAX_LEVEL);
    s.lastRewardedLevel = hasLastRewarded ? clamp(Math.floor(Number(obj.lastRewardedLevel)), 1, D.MAX_LEVEL) : curLvl;
    syncBagGear(s);
    if (typeof s.lastMove === 'string') s.lastMove = s.lastMove === 'loop' ? { [s.activeDroneId || 'd-starter']: 1 } : {};
    if (!s.lastMove || typeof s.lastMove !== 'object') s.lastMove = {};
    if (!s.dex || typeof s.dex !== 'object') s.dex = {};
    if (!s.dexShiny || typeof s.dexShiny !== 'object') s.dexShiny = {};
    if (!s.dexXmas || typeof s.dexXmas !== 'object') s.dexXmas = {};
    if (!s.dexEvoXmas || typeof s.dexEvoXmas !== 'object') s.dexEvoXmas = {};
    if (!s.dexEvo || typeof s.dexEvo !== 'object') s.dexEvo = {};   // CA-24: species the player has evolved (no backfill)
    if (!s.dexEvoShiny || typeof s.dexEvoShiny !== 'object') s.dexEvoShiny = {};
    // t316u: dexEvo becomes the evolved forms' own Dex entries (1 seen / 2 owned). Before, any value meant "you evolved
    // one" -> owned. Any drone already evolved also registers its entry (and its shiny). Runs every load; never lowers.
    if (!s.dexEvoV2) { for (const k of Object.keys(s.dexEvo)) if (s.dexEvo[k]) s.dexEvo[k] = 2; s.dexEvoV2 = true; }
    for (const d of (Array.isArray(s.drones) ? s.drones : [])) if (d && d.mon && d.evolved && evoOf(d.mon)) { s.dexEvo[d.mon] = 2; if (d.shiny) s.dexEvoShiny[d.mon] = 1; }
    // WeBleed drones evolved before the evolved WeBleed names existed: the default name follows to the evolved WeBleed name (nicknames stay)
    for (const d of (Array.isArray(s.drones) ? s.drones : [])) if (d && d.mon && d.evolved && evoOf(d.mon) && (d.nwcVariant || d.red) && window.NWC && NWC.speciesName && d.name === NWC.speciesName(d.mon, true, false)) d.name = NWC.speciesName(d.mon, true, true);
    // CA-23: gym leaders the player has met (seen at a gym / fought). Migration: anyone already beaten or fought counts.
    if (!s.leadersMet || typeof s.leadersMet !== 'object') s.leadersMet = {};
    for (const id of Object.keys(s.badges || {})) s.leadersMet[id] = s.leadersMet[id] || 1;
    for (const v of Object.values(s.gymLastBeaten || {})) if (v && typeof v.group === 'string') v.group.split('+').forEach(id => { if (id) s.leadersMet[id] = s.leadersMet[id] || 1; });
    // b21 migration: swap removed #026-#050 Mythics (#030, #040) to current Epics
    const MYTHIC_REPLACE_BY_NUM = { 30: 30, 40: 40 };
    const MYTHIC_REPLACE_BY_NAME = { thundermane: 30, 'carbon rex': 40 };
    const isOldMythicName = n => {
      const lc = String(n || '').trim().toLowerCase();
      return lc === 'thundermane' || lc === 'carbon rex';
    };
    const migrateMythicDrone = dr => {
      if (!dr || typeof dr !== 'object') return dr;
      const curName = String(dr.species || dr.name || '').trim().toLowerCase();
      const byNum = MYTHIC_REPLACE_BY_NUM[Number(dr.mon)] || 0;
      const targetNum = MYTHIC_REPLACE_BY_NAME[curName] || (byNum && (dr.rarity === 'mythic' || !s.mythicsMigratedB21) ? byNum : 0);
      if (!targetNum) return dr;
      const sp = monByNum(targetNum);
      if (!sp) return dr;
      const oldBaseHp = (dr.base && Number(dr.base.hp)) || 116;
      const lvl = Math.max(1, Number(s.level) || 1);
      const oldMaxHp = Math.max(1, Math.round(oldBaseHp * statScale(lvl)));
      const ivs = Array.isArray(dr.ivs) && dr.ivs.length === 3 ? dr.ivs : [8, 8, 8];
      const rebuilt = makeMonDrone(sp.num, { rarity: sp.rarity, sex: dr.sex, shiny: dr.shiny, ivs });
      const newMaxHp = Math.max(1, Math.round(rebuilt.base.hp * statScale(lvl)));
      const next = Object.assign({}, dr);
      next.mon = sp.num;
      next.species = sp.name;
      next.rarity = sp.rarity;
      if (!next.name || isOldMythicName(next.name)) next.name = sp.name;
      next.base = rebuilt.base;
      next.hp = Number.isFinite(dr.hp) ? clamp(Math.round((dr.hp / oldMaxHp) * newMaxHp), 0, newMaxHp) : newMaxHp;
      return next;
    };
    if (Array.isArray(s.drones)) s.drones = s.drones.map(migrateMythicDrone);
    if (s.activeDrone && typeof s.activeDrone === 'object') s.activeDrone = migrateMythicDrone(s.activeDrone);
    for (const oldName of ['Thundermane', 'Carbon Rex']) {
      const target = MYTHIC_REPLACE_BY_NAME[oldName.toLowerCase()];
      if (s.dex[oldName] != null) { s.dex[target] = Math.max(Number(s.dex[target]) || 0, Number(s.dex[oldName]) || 0); delete s.dex[oldName]; }
      if (s.dexShiny[oldName] != null) { s.dexShiny[target] = Math.max(Number(s.dexShiny[target]) || 0, Number(s.dexShiny[oldName]) || 0); delete s.dexShiny[oldName]; }
    }
    if (s.journal && s.journal.rarest && typeof s.journal.rarest === 'object') {
      const rn = String(s.journal.rarest.name || s.journal.rarest.species || '').trim().toLowerCase();
      const tNum = MYTHIC_REPLACE_BY_NAME[rn] || (MYTHIC_REPLACE_BY_NUM[Number(s.journal.rarest.mon)] && s.journal.rarest.rarity === 'mythic' ? MYTHIC_REPLACE_BY_NUM[Number(s.journal.rarest.mon)] : 0);
      if (tNum) {
        const sp = monByNum(tNum);
        if (sp) { s.journal.rarest.mon = sp.num; s.journal.rarest.name = sp.name; s.journal.rarest.rarity = sp.rarity; }
      }
    }
    s.mythicsMigratedB21 = true;
    if (Array.isArray(s.drones)) {
      for (const d of s.drones) {
        if (d && d.mon) {
          s.dex[d.mon] = 2;
          if (d.shiny) s.dexShiny[d.mon] = 1;
          if (d.golden) d.golden = true; else if ('golden' in d) delete d.golden;   // no Dex entry for golden (flag only)
          if (d.xmasVariant && isXmasSpecies(d.mon)) {
            if (d.evolved && evoOf(d.mon)) { s.dexEvoXmas[d.mon] = 2; s.dexXmas[d.mon] = Math.max(Number(s.dexXmas[d.mon]) || 0, 1); }
            else s.dexXmas[d.mon] = 2;
          }
        }
      }
    }
    s.starterPicked = !!s.starterPicked || (Array.isArray(s.drones) && s.drones.some(d => d && d.starter && d.mon));
    s.settings.radio = s.settings.radio !== false;
    s.settings.radioVol = clamp(Number(s.settings.radioVol == null ? 0.5 : s.settings.radioVol), 0, 1);
    s.settings.sfx = s.settings.sfx !== false;
    s.settings.sfxVol = clamp(Number(s.settings.sfxVol == null ? 0.7 : s.settings.sfxVol), 0, 1);
    s.settings.weatherFx = true;
    s.settings.demoTime = 'auto';
    s.settings.demoWeather = 'auto';
    for (const k of ['badges', 'cleared', 'spinCooldowns', 'parkCooldowns', 'gymCooldowns', 'gymLastBeaten']) if (!s[k] || typeof s[k] !== 'object') s[k] = {};
    // t353u: the legacy 'Loop-75 Custom' placeholder is dropped once a real starter whoop exists (it was leaking into bags)
    if (Array.isArray(s.drones) && s.drones.some(x => x && x.starter && x.mon)) {
      s.drones = s.drones.filter(x => !(x && x.id === 'd-starter' && !x.mon));
      if (Array.isArray(s.battleTeam)) s.battleTeam = s.battleTeam.filter(id => id !== 'd-starter');
      if (s.activeDroneId === 'd-starter') { const st = s.drones.find(x => x && x.starter && x.mon); s.activeDroneId = st ? st.id : (s.drones[0] && s.drones[0].id) || null; }
    }
    if (!Array.isArray(s.drones) || !s.drones.length) s.drones = [starterDrone()];
    const droneIds = new Set(s.drones.map(x => x && x.id).filter(Boolean));
    if (!hadBattleTeam) {
      const leadId = (s.activeDroneId && droneIds.has(s.activeDroneId)) ? s.activeDroneId : s.drones[0].id;
      s.battleTeam = leadId ? [leadId] : [];
    } else {
      const seen = new Set();
      s.battleTeam = s.battleTeam.filter(id => id && droneIds.has(id) && !seen.has(id) && seen.add(id)).slice(0, 3);
    }
    // v0.9.5 clothing ownership migration: grandfather any equipped store items on existing saves
    if (!Array.isArray(s.ownedClothes)) s.ownedClothes = [];
    const catalogKeys = new Set((D.CLOTHES_CATALOG || []).map(c => c.key));
    if (obj && obj.avatar && typeof obj.avatar === 'object') {
      const av = obj.avatar;
      for (const slot of ['top', 'bottom', 'shoe', 'hat', 'eyewear']) {
        if (av[slot]) {
          const ck = `${slot}:${av[slot]}`;
          if (catalogKeys.has(ck) && !s.ownedClothes.includes(ck)) s.ownedClothes.push(ck);
        }
      }
      for (const ak of ['headphones', 'neckGoggles', 'noseRing']) {
        if (av[ak]) {
          const ck = `acc:${ak}`;
          if (catalogKeys.has(ck) && !s.ownedClothes.includes(ck)) s.ownedClothes.push(ck);
        }
      }
    }
    // NWC-EVENT (KEEP: save-compat reader, maps old accessory ids to acc:nwcSocks/nwcSweatband so old saves still load)
    const NWC_ACC_ALIASES = { 'acc:nwc_socks': 'acc:nwcSocks', 'acc:nwc-socks': 'acc:nwcSocks', 'acc:nwc_sweatband': 'acc:nwcSweatband', 'acc:nwc-sweatband': 'acc:nwcSweatband' };
    s.ownedClothes = s.ownedClothes.map(k => NWC_ACC_ALIASES[k] || k);
    s.ownedClothes = Array.from(new Set(s.ownedClothes.filter(k => catalogKeys.has(k))));

    // v0.9.5 leader & cosmetic migration (map both legacy pilot-leader IDs and older boss IDs to 11 Celebrity Bosses)
    const LEGACY_LEADER_MAP = {
      heads_og: 'heads', kiz: 'heads',
      '8bit': 'bardwell',
      mars: 'steele',
      spacegrimlin: 'ledrib',
      eucnfpv: 'fpvvegan',
      heyheykoolaid: 'slackers',
      profbiohazard: 'dronecamps',
      reedyfpv: 'nickburns',
      apachesmoke: 'uavfutures',
      kingkieck: 'botgrinder'
    };
    const LEGACY_COSMETIC_MAP = {
      'Kiz Frog Hoodie': '90% Frog Hoodie',
      'Cosmic Pilot Specs': 'Professor Specs',
      'Stealth Carbon Jacket': 'Carbon Freestyle Jacket',
      'Cosmic Knit Beanie': 'Vlogger Beanie',
      'Prism Pilot Pack': 'Guerrilla Backpack',
      'Crimson Spot Shades': 'Skate-Spot Shades',
      'Lab Field Vest': 'Field Vest',
      'Seafoam Flannel': 'Backyard Flannel',
      'Camo Field Hat': 'Sunny Field Hat',
      'Royal Gold Hoodie': 'Gold Challenge Hoodie'
    };
    const validPilots = new Set(D.PILOTS || []);
    const mapOldPilot = name => {
      if (!name || validPilots.has(name)) return name;
      const idx = hash32(String(name)) % (D.PILOTS.length || 1);
      return (D.PILOTS && D.PILOTS[idx]) || 'Kiz';
    };
    // pt298u: Windchill was a gym boss only in the b46 test build. Keep his cap (cosmetic), drop the badge, take his
    // win back out of the boss-win count (Gym Rat stays unlocked if it already was: no resets), forget gym records.
    if (s.badges && s.badges.windchill && !s.windchillPilotMigrated) {
      if (s.journal && Number(s.journal.bossWins) > 0) s.journal.bossWins = Number(s.journal.bossWins) - 1;
      if (Array.isArray(s.cosmetics) && !s.cosmetics.includes('Windchill Cap')) s.cosmetics.push('Windchill Cap');
    }
    if (s.leadersMet && s.leadersMet.windchill) delete s.leadersMet.windchill;
    if (s.gymLastBeaten && typeof s.gymLastBeaten === 'object') for (const [k, v] of Object.entries(s.gymLastBeaten)) if (v && v.group === 'windchill') delete s.gymLastBeaten[k];
    s.windchillPilotMigrated = true;
    const newBadges = {};
    for (const [k, v] of Object.entries(s.badges || {})) {
      const nk = LEGACY_LEADER_MAP[k] || k;
      if (D.LEADERS.some(l => l.id === nk)) newBadges[nk] = Math.max(newBadges[nk] || 0, Number(v) || 0) || v;
    }
    s.badges = newBadges;
    if (!Array.isArray(s.cosmetics)) s.cosmetics = [];
    s.cosmetics = Array.from(new Set(s.cosmetics.map(c => LEGACY_COSMETIC_MAP[c] || c).filter(c => D.COSMETICS && D.COSMETICS[c])));
    for (const slot of ['top', 'hat', 'eyewear', 'pack']) {
      if (s.gear.worn[slot]) {
        const mc = LEGACY_COSMETIC_MAP[s.gear.worn[slot]] || s.gear.worn[slot];
        s.gear.worn[slot] = (D.COSMETICS && D.COSMETICS[mc]) ? mc : null;
      }
    }
    if (!Array.isArray(s.recentPilots)) s.recentPilots = [];
    s.recentPilots = s.recentPilots.map(mapOldPilot).filter(Boolean);
    if (!s.journal.pilotsMet || typeof s.journal.pilotsMet !== 'object') s.journal.pilotsMet = {};
    const newMet = {};
    for (const [pn, cnt] of Object.entries(s.journal.pilotsMet)) {
      const mp = mapOldPilot(pn);
      newMet[mp] = (newMet[mp] || 0) + (Number(cnt) || 0);
    }
    s.journal.pilotsMet = newMet;
    if (s.journal.rarest && s.journal.rarest.pilot) s.journal.rarest.pilot = mapOldPilot(s.journal.rarest.pilot);
    if (Array.isArray(s.drones)) {
      for (const dr of s.drones) {
        if (dr && dr.origin && dr.origin !== 'Starter' && dr.origin !== 'Wild' && dr.origin !== 'Park' && dr.origin !== 'Boss' && !validPilots.has(dr.origin)) {
          dr.origin = mapOldPilot(dr.origin);
        }
      }
    }
    s.avatarSet = !!(obj && obj.avatarSet);
    if (window.WS_PLAYER) {
      s.avatar = window.WS_PLAYER.normalizeAvatar(s.avatar, s.gear);
      const defSet = new Set(D.CLOTHES_DEFAULTS || []);
      const ownSet = new Set(s.ownedClothes || []);
      const cosSet = new Set(s.cosmetics || []);
      const P_ = window.WS_PLAYER;
      const canUse = (slot, id, list) => {
        const meta = list && list.find(x => x.id === id);
        if (meta && meta.cosmetic) return cosSet.has(meta.cosmetic);
        return defSet.has(`${slot}:${id}`) || ownSet.has(`${slot}:${id}`);
      };
      if (!canUse('top', s.avatar.top, P_.TOPS)) s.avatar.top = 'pullover_hoodie';
      if (!canUse('bottom', s.avatar.bottom, P_.BOTTOMS)) s.avatar.bottom = 'jeans';
      if (!canUse('shoe', s.avatar.shoe, P_.SHOES)) s.avatar.shoe = 'sneakers';
      if (!canUse('hat', s.avatar.hat, P_.HATS)) s.avatar.hat = 'cap_fwd';
      if (!canUse('eyewear', s.avatar.eyewear, P_.EYEWEAR)) s.avatar.eyewear = 'none';
      if (!canUse('pack', s.avatar.pack, P_.PACKS)) s.avatar.pack = 'default';
      for (const ak of ['headphones', 'neckGoggles', 'noseRing']) {
        if (s.avatar[ak] && !ownSet.has(`acc:${ak}`)) s.avatar[ak] = false;
      }
    }
    s.pilotName = sanitizePilotName(s.pilotName || '');
    // Migrate legacy drone names -> current species names while preserving custom nicknames & catches
    const migrateSpeciesDict = dict => {
      if (!dict || typeof dict !== 'object') return {};
      const out = {};
      for (const [k, v] of Object.entries(dict)) {
        const numKey = Number(k);
        const target = (Number.isInteger(numKey) && numKey > 0) ? numKey : (LEGACY_MON_NAME_MAP[String(k).trim().toLowerCase()] || 0);
        if (target) out[target] = Math.max(Number(out[target]) || 0, Number(v) || 0);
        else out[k] = v;
      }
      return out;
    };
    s.dex = migrateSpeciesDict(s.dex);
    s.dexShiny = migrateSpeciesDict(s.dexShiny);
    if (s.parts && typeof s.parts === 'object') {
      const nextParts = {};
      for (const [k, v] of Object.entries(s.parts)) {
        const numKey = Number(k);
        const target = (Number.isInteger(numKey) && numKey > 0) ? numKey : (LEGACY_MON_NAME_MAP[String(k).trim().toLowerCase()] || 0);
        const dest = target || k;
        nextParts[dest] = (Number(nextParts[dest]) || 0) + (Number(v) || 0);
      }
      s.parts = nextParts;
    }
    const migrateDroneNames = dr => {
      if (!dr || typeof dr !== 'object') return dr;
      let num = Number(dr.mon) || 0;
      if (!num) {
        const lcSp = String(dr.species || '').trim().toLowerCase();
        const lcNm = String(dr.name || '').trim().toLowerCase();
        num = LEGACY_MON_NAME_MAP[lcSp] || LEGACY_MON_NAME_MAP[lcNm] || 0;
      }
      const sp = num ? monByNum(num) : null;
      if (!sp) return dr;
      const next = Object.assign({}, dr);
      next.mon = sp.num;
      next.species = sp.name;
      if (!next.name || isLegacySpeciesNameFor(sp.num, next.name)) {
        const evoForm = next.evolved && evoOf(sp.num);   // t506: an evolved drone's default name is its evolved form's name
        next.name = evoForm ? evoForm.name : sp.name;
      }
      return next;
    };
    if (Array.isArray(s.drones)) s.drones = s.drones.map(migrateDroneNames);
    if (s.activeDrone && typeof s.activeDrone === 'object') s.activeDrone = migrateDroneNames(s.activeDrone);
    if (s.journal && s.journal.rarest && typeof s.journal.rarest === 'object') {
      const r = s.journal.rarest;
      const rNum = Number(r.mon) || LEGACY_MON_NAME_MAP[String(r.species || r.name || '').trim().toLowerCase()] || 0;
      const rSp = rNum ? monByNum(rNum) : null;
      if (rSp) {
        r.mon = rSp.num;
        r.species = rSp.name;
        if (!r.name || isLegacySpeciesNameFor(rSp.num, r.name)) r.name = rSp.name;
      }
    }
    delete s.signedIn;
    // t344u friends: add fields only; never reset the rest of the save or rename the pilot.
    const prevFr = (s.friends && typeof s.friends === 'object') ? s.friends : {};
    const seen = Array.isArray(prevFr.seenRequestIds) ? prevFr.seenRequestIds.filter(id => typeof id === 'string' && id) : [];
    const applied = Array.isArray(prevFr.appliedTradeIds) ? prevFr.appliedTradeIds.filter(id => typeof id === 'string' && id) : [];
    const confirmed = Array.isArray(prevFr.confirmedTradeIds) ? prevFr.confirmedTradeIds.filter(id => typeof id === 'string' && id) : [];
    const offers = (prevFr.outgoingOffers && typeof prevFr.outgoingOffers === 'object' && !Array.isArray(prevFr.outgoingOffers)) ? prevFr.outgoingOffers : {};
    const declinedSeen = Array.isArray(prevFr.seenDeclinedIds) ? prevFr.seenDeclinedIds.filter(id => typeof id === 'string' && id) : [];
    s.friends = {
      code: String(prevFr.code || ''),
      handle: sanitizePilotName(prevFr.handle || ''),
      handleClaimed: !!(prevFr.handleClaimed && (prevFr.handle || prevFr.handleClaimed)),
      seenRequestIds: seen,
      appliedTradeIds: applied,
      confirmedTradeIds: confirmed,
      outgoingOffers: offers,
      seenDeclinedIds: declinedSeen,
      declinedBaseline: !!prevFr.declinedBaseline,
      boardAckAt: Number(prevFr.boardAckAt) > 0 ? Number(prevFr.boardAckAt) : 0   // t766u: re-pin popup answered for this card
    };
    if (s.friends.handleClaimed && !s.friends.handle) s.friends.handleClaimed = false;
    const tr = Number(s.tradeRevision);
    s.tradeRevision = Number.isFinite(tr) && tr > 0 ? tr : 0;
    // Existing saves missing resetEpoch must be treated as 0. defaultSave() already has the
    // current epoch, so Object.assign would otherwise stamp 1 onto old saves and skip the wipe.
    if (!obj || obj.resetEpoch == null || obj.resetEpoch === '') {
      s.resetEpoch = obj ? 0 : currentResetEpoch();
    } else {
      const ep = Number(obj.resetEpoch);
      s.resetEpoch = Number.isFinite(ep) && ep > 0 ? Math.floor(ep) : 0;
    }
    s.resetAtMs = Number(s.resetAtMs) > 0 ? Number(s.resetAtMs) : 0;
    s.resetNoticePending = !!(obj && obj.resetNoticePending);
    s.resetIgnoreTrades = !!(obj && obj.resetIgnoreTrades);
    // One-time repair for the evolved-HP level-up clamp. Fingerprint: an evolved drone's stored
    // HP is exactly the unevolved max, which is below its real max. Those were full (or close)
    // and got clipped; top them off. A drone already below the unevolved max was genuinely
    // damaged and is left alone. Formula is inlined so this can run before statScale exists.
    if (!s.evolvedHpLevelFix) {
      const lvl = Math.max(1, Number(s.level) || 1);
      const k = 1 + 0.09 * (lvl - 1);
      const evoK = (D.EVOLUTION && D.EVOLUTION.statMult) || 1.3;
      if (Array.isArray(s.drones)) {
        for (const d of s.drones) {
          if (!d || !d.base || !d.evolved || !evoOf(d.mon)) continue;
          const baseHp = Number(d.base.hp);
          if (!(baseHp > 0)) continue;
          const unevolvedMax = Math.max(1, Math.round(baseHp * k));
          const evolvedMax = Math.max(1, Math.round(baseHp * k * evoK));
          if (evolvedMax > unevolvedMax && Math.round(Number(d.hp) || 0) === unevolvedMax) d.hp = evolvedMax;
        }
      }
      s.evolvedHpLevelFix = true;
    }
    migrateDroneLevels(s);   // spare-parts power-up: legacy drones get lvl = Pilot level (stats unchanged)
    return s;
  }

  function currentResetEpoch() {
    const q = Number(params.get('resetepoch'));
    if (Number.isFinite(q) && q > 0) return Math.floor(q);
    const d = Number(D && D.RESET_EPOCH);
    return Number.isFinite(d) && d > 0 ? Math.floor(d) : 1;
  }
  function epochOf(s) {
    const n = Number(s && s.resetEpoch);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }
  function saveNeedsReset(s) {
    return !!(s && typeof s === 'object' && epochOf(s) < currentResetEpoch());
  }
  function backupSavePreV1(oldSave) {
    try {
      if (localStorage.getItem(RESET_BACKUP_KEY)) return;
      localStorage.setItem(RESET_BACKUP_KEY, JSON.stringify(oldSave));
    } catch (e) { /* storage full or private mode */ }
  }
  function wipeSaveForEpoch(oldSave) {
    const fresh = defaultSave();
    const fr = (oldSave && oldSave.friends) || {};
    fresh.pilotName = sanitizePilotName((oldSave && oldSave.pilotName) || '');
    fresh.friends = {
      code: String(fr.code || ''),
      handle: sanitizePilotName(fr.handle || ''),
      handleClaimed: !!(fr.handleClaimed && (fr.handle || fr.handleClaimed)),
      seenRequestIds: [],
      appliedTradeIds: [],
      confirmedTradeIds: [],
      outgoingOffers: {},
      seenDeclinedIds: [],
      declinedBaseline: false
    };
    if (fresh.friends.handleClaimed && !fresh.friends.handle) fresh.friends.handleClaimed = false;
    fresh.ownerUid = (oldSave && oldSave.ownerUid) || fresh.ownerUid || null;
    const prevVer = (oldSave && oldSave.lastSeenVersion) ? String(oldSave.lastSeenVersion) : '';
    fresh.lastSeenVersion = (prevVer && prevVer !== APP_VERSION) ? prevVer : '0.9.6';
    fresh.resetEpoch = currentResetEpoch();
    fresh.resetAtMs = Date.now();
    fresh.resetNoticePending = true;
    fresh.resetIgnoreTrades = true;
    fresh.tradeRevision = 0;
    return fresh;
  }
  function applyResetIfNeeded(s) {
    if (!s || !saveNeedsReset(s)) return s;
    backupSavePreV1(s);
    justWipedForLaunch = true;
    return wipeSaveForEpoch(s);
  }
  function readLocal(key) {
    try { const raw = localStorage.getItem(key); return raw ? normalizeSave(JSON.parse(raw)) : null; } catch (e) { return null; }
  }
  const hasProgress = s => !!s && (s.level > 1 || s.xp > 0 || s.journal.fights > 0 || s.journal.spins > 0 || s.drones.length > 1 || s.droneBag.owned);
  if (params.get('fresh') === '1') { try { localStorage.clear(); } catch (e) { } }
  if (params.get('seedlegacy')) { // test hook: plant a pre-0.3 local save to exercise migration
    const L = normalizeSave({ level: Number(params.get('seedlegacy')), xp: 40, bux: 777, journal: { fights: 9, wins: 7 }, resetEpoch: currentResetEpoch() });
    localStorage.setItem(LEGACY_KEY, JSON.stringify(L));
  }

  // ------------------------------------------------------------------ save guard (hotfix 1.0.2b)
  // Progress score: only counters that never go down (lifetime XP + fight/spin/catch/park-win/evolve counts).
  // Spendable things ($H, items, drone count) are left out on purpose: spending or trading must not look like "less progress".
  // AuthCloud.java computes the exact same number from the cloud copy; keep the two in step.
  function cumXp(level, xp) {
    const L = clamp(Math.floor(Number(level) || 1), 1, D.MAX_LEVEL);
    let t = 0;
    for (let l = 1; l < L; l++) t += xpNeed(l);
    return t + (L >= D.MAX_LEVEL ? 0 : Math.max(0, Math.floor(Number(xp) || 0)));
  }
  function progressScore(s) {
    if (!s || typeof s !== 'object') return 0;
    const j = s.journal || {};
    const n = v => { v = Number(v); return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0; };
    return cumXp(s.level, s.xp) + 25 * (n(j.fights) + n(j.spins) + n(j.catches) + n(j.parkWins) + n(j.evolves));
  }
  function deviceId() {
    try {
      let d = localStorage.getItem(DEVICE_KEY);
      if (!d) { d = 'dv-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e9).toString(36); localStorage.setItem(DEVICE_KEY, d); }
      return d;
    } catch (e) { return ''; }
  }
  function isPlausibleSave(o) { return !!o && typeof o === 'object' && !Array.isArray(o) && Number.isFinite(Number(o.level)) && Number(o.level) >= 1; }
  // Like readLocal, but tells "nothing there" apart from "there but unreadable" so a damaged save is never mistaken for a new player.
  function readLocalDetailed(key) {
    let raw = null;
    try { raw = localStorage.getItem(key); } catch (e) { return { state: 'unreadable', save: null, raw: null }; }
    if (raw == null || raw === '') return { state: 'missing', save: null, raw: null };
    try {
      const o = JSON.parse(raw);
      if (!isPlausibleSave(o)) throw new Error('not a save');
      return { state: 'ok', save: normalizeSave(o), raw };
    } catch (e) { return { state: 'corrupt', save: null, raw }; }
  }
  // Frees space by dropping rebuildable caches (map tiles, weather, radio list). Never touches saves, backups or ws_* keys.
  function freeStorage() {
    try {
      const drop = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && !/^(whoopscout\.save|whoopscout\.mock|ws_)/.test(k)) drop.push(k); }
      for (const k of drop) localStorage.removeItem(k);
      return drop.length;
    } catch (e) { return 0; }
  }
  function safeSet(k, v) {
    try { localStorage.setItem(k, v); return true; } catch (e) { }
    freeStorage();
    try { localStorage.setItem(k, v); return true; } catch (e) { return false; }
  }
  const bakScoreOf = raw => { const m = raw && String(raw).match(/^\{"t":\d+,"s":(\d+)/); return m ? Number(m[1]) : 0; };
  function readBackups(uid) {
    const out = [];
    for (let i = 0; i < BAK_SLOTS; i++) {
      let raw = null;
      try { raw = localStorage.getItem(bakKey(uid, i)); } catch (e) { }
      if (!raw) continue;
      try {
        const w = JSON.parse(raw);
        if (!w || !isPlausibleSave(w.save)) continue;
        const sv = normalizeSave(w.save);
        out.push({ slot: i, t: Number(w.t) || 0, score: progressScore(sv), save: sv });
      } catch (e) { }
    }
    out.sort((a, b) => b.t - a.t);
    return out;
  }
  // Rotating last-good copies: slot 0 newest, 2 oldest. A save with LESS progress than the best backup is never rotated in.
  function rotateBackup(uid, json, score) {
    try {
      const cur = [];
      for (let i = 0; i < BAK_SLOTS; i++) { let r = null; try { r = localStorage.getItem(bakKey(uid, i)); } catch (e) { } cur.push(r); }
      if (score < Math.max(0, ...cur.map(bakScoreOf))) return false;
      const wrapped = '{"t":' + Date.now() + ',"s":' + score + ',"save":' + json + '}';
      const next = [wrapped].concat(cur.slice(0, BAK_SLOTS - 1));
      for (let i = BAK_SLOTS - 1; i >= 0; i--) {   // oldest slot first: if a write fails, the newer copies are still intact
        if (!next[i]) continue;
        if (!safeSet(bakKey(uid, i), next[i])) return false;
      }
      return true;
    } catch (e) { return false; }
  }
  function clearBackups(uid) { for (let i = 0; i < BAK_SLOTS; i++) { try { localStorage.removeItem(bakKey(uid, i)); } catch (e) { } } }
  function saveConflictCopy(loser, why) {
    try { if (loser && account) safeSet(conflictKey(account.uid), JSON.stringify({ t: Date.now(), why, score: progressScore(loser), save: loser })); } catch (e) { }
  }
  // Best local copy to start from: the main save, else the best rotating backup (never a brand-new pilot), else the old pre-0.3 save.
  // Fix D (boss-win save loss): a second phone copy outside the WebView. Android's WebView writes localStorage to disk
  // lazily (about 5 s later) and the cloud save waits 5 s too, so closing the app right after a big win (a Big Gym Boss)
  // could lose both. The app keeps this copy in SharedPreferences, which Android finishes writing before the app stops.
  const MIRROR_MOCK = params.get('mirrormock') === '1';
  function mirrorPut(uid, json) {
    try {
      if (NATIVE && typeof window.Android.saveMirrorPut === 'function') { window.Android.saveMirrorPut(String(uid), json); return; }
      if (MIRROR_MOCK) localStorage.setItem('whoopscout.mirror.' + uid, json);
    } catch (e) { /* ignore */ }
  }
  function mirrorGet(uid) {
    let raw = '';
    try {
      if (NATIVE && typeof window.Android.saveMirrorGet === 'function') raw = String(window.Android.saveMirrorGet(String(uid)) || '');
      else if (MIRROR_MOCK) raw = localStorage.getItem('whoopscout.mirror.' + uid) || '';
    } catch (e) { raw = ''; }
    if (!raw) return null;
    try { const o = JSON.parse(raw); return isPlausibleSave(o) ? normalizeSave(o) : null; } catch (e) { return null; }
  }
  function pickLocalCandidate(uid) {
    const curEp = currentResetEpoch();
    const prim = readLocalDetailed(userKey(uid));
    let local = prim.save, source = local ? 'local' : '', migrated = false, recovered = false;
    const damaged = prim.state === 'corrupt' || prim.state === 'unreadable';
    if (damaged && prim.raw) safeSet(corruptKey(uid), prim.raw);   // keep the unreadable text for rescue
    const baks = readBackups(uid).filter(b => epochOf(b.save) >= curEp);
    baks.sort((a, b) => b.score - a.score || b.t - a.t);
    const best = baks[0];
    if (best && (!local || (!local.resetIntentAt && best.score > progressScore(local)))) { local = best.save; source = 'backup'; recovered = true; }
    const mir = mirrorGet(uid);
    if (mir && epochOf(mir) >= curEp && (!mir.ownerUid || mir.ownerUid === uid)) {
      const ms = progressScore(mir), ls = local ? progressScore(local) : -1;
      const newer = local && ms === ls && (Number(mir.updatedAt) || 0) > (Number(local.updatedAt) || 0) && (Number(mir.rev) || 0) > (Number(local.rev) || 0);
      if (!local || (!local.resetIntentAt && (ms > ls || newer))) { local = mir; source = 'mirror'; recovered = recovered || damaged; }
    }
    if (!local) {
      const legacy = readLocal(LEGACY_KEY);
      if (legacy && !legacy.ownerUid && hasProgress(legacy)) { local = legacy; source = 'legacy'; migrated = true; }
    }
    return { local, source, damaged, recovered, migrated };
  }
  let account = null;        // { uid, name, email, photo } once signed in
  let save = defaultSave();
  let saveLoaded = false;    // true only once the real save was chosen; nothing is written to the phone or cloud before that
  let lastBackupAt = 0, localSaveErrAt = 0, localSaveFailing = false;
  let justWipedForLaunch = false;
  let friendsApi = null, friendsSnap = { status: 'unavailable', profile: null, friends: [], requests: [], message: '' };
  let friendsUnsub = null, friendsBannersReady = false, friendsBannerShowing = false, friendsBannerQueue = [];
  let lastFriendsSyncKey = '';
  function reportLocalSaveFailure(force) {
    localSaveFailing = true;
    const now = Date.now();
    if (!force && now - localSaveErrAt < 60000) return;
    if (!$('#toasts')) return;   // try again once the HUD is up
    localSaveErrAt = now;
    try { toast('Phone storage is full, so this phone can\'t keep your progress. Free up some space. The cloud save still updates when online.', 'warn', 'save-storage'); } catch (e) { }
  }
  function persistLocal() {
    if (!account || !saveLoaded) return;
    let json;
    try { json = JSON.stringify(save); } catch (e) { return; }
    mirrorPut(account.uid, json);   // fix D: write the durable copy first
    if (!safeSet(userKey(account.uid), json)) { reportLocalSaveFailure(); return; }
    localSaveFailing = false;
    if (Date.now() - lastBackupAt >= BAK_EVERY_MS) { lastBackupAt = Date.now(); rotateBackup(account.uid, json, progressScore(save)); }
  }
  function persist() {
    try { gen2SweepDrones(); } catch (e) { }   // GEN2-LOCK: a Gen 2 drone that just arrived is held, never dropped
    // prune old cleared spawns (> 1 day)
    const cutoff = Date.now() - 86400000;
    for (const k in save.cleared) if (save.cleared[k] < cutoff) delete save.cleared[k];
    syncBagGear(save);
    save.updatedAt = Date.now();
    if (CLOCK_GUARD) { const tn = trustedNow(); if (!(Number(save.clockHighMs) > tn)) save.clockHighMs = tn; }   // fix #17
    save.rev = (Number(save.rev) || 0) + 1;
    save.progress = progressScore(save);
    save.lastDevice = deviceId();
    persistLocal();
    achSchedule();
    updateHud();
    scheduleCloud();
    maybeSyncFriendsProfile();
    maybeSyncBattleTeam();
  }

  // ---- cloud bridge: native (Android + Firebase) or a mock for browser/headless testing
  const Cloud = (() => {
    if (NATIVE && window.Android.signIn) {
      return {
        kind: 'native',
        user() { try { const s = window.Android.getAuthUser(); return s ? JSON.parse(s) : null; } catch (e) { return null; } },
        signIn() { window.Android.signIn(); },
        signOut() { window.Android.signOut(); },
        load() { window.Android.cloudLoad(); },
        // allowReset=true only for the explicit Settings reset: it is the one write allowed to replace a save that has more progress.
        save(json, ts, allowReset) {
          if (typeof window.Android.cloudSaveGuarded === 'function') window.Android.cloudSaveGuarded(json, ts, !!allowReset);
          else window.Android.cloudSave(json, ts);
        }
      };
    }
    // Mock auth bridge (browser only): ?mockcloud=ok|denied|offline|error|hang, ?mockauth=cancel
    // localStorage 'ws_mockmode' overrides the mode at runtime so a test can flip it mid-session.
    const modeParam = params.get('mockcloud') || 'ok';
    const mode0 = (modeParam === '1' || modeParam === 'true') ? 'ok' : modeParam;
    const curMode = () => { try { return localStorage.getItem('ws_mockmode') || mode0; } catch (e) { return mode0; } };
    const USER = { uid: 'mock-uid-123', name: 'Test Pilot', email: 'test.pilot@example.com', photo: '' };
    const docKey = 'whoopscout.mockcloud.players.' + USER.uid, signedKey = 'whoopscout.mockauth';
    if (params.get('autologin') === '1') localStorage.setItem(signedKey, '1');
    const epochOfState = st => { const n = Number(st && st.resetEpoch); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; };
    return {
      kind: 'mock',
      user() { return localStorage.getItem(signedKey) ? USER : null; },
      signIn() {
        setTimeout(() => {
          if (params.get('mockauth') === 'cancel') { window.onNativeAuthError('cancelled', 'Sign-in cancelled'); return; }
          if (params.get('mockauth') === 'hang') return;
          localStorage.setItem(signedKey, '1'); window.onNativeAuth(JSON.stringify(USER));
        }, 700);
      },
      signOut() { localStorage.removeItem(signedKey); },
      load() {
        setTimeout(() => {
          const mode = curMode();
          if (mode === 'hang') return;    // never answers (like a stalled connection)
          if (mode !== 'ok') { window.onNativeCloudLoad(mode, null, 0, 'mock ' + mode); return; }
          const raw = localStorage.getItem(docKey);
          if (!raw) { window.onNativeCloudLoad('none', null, 0, null); return; }
          const d = JSON.parse(raw); window.onNativeCloudLoad('ok', JSON.stringify(d.state), d.updatedAtMs, null);
        }, 300);
      },
      // Mirrors AuthCloud.save(): the server copy is read first and a stale or emptier client write is refused.
      save(json, ts, allowReset) {
        setTimeout(() => {
          const mode = curMode();
          if (mode === 'offline' || mode === 'hang') return; // never acknowledged while offline (like Firestore's pending write)
          if (mode !== 'ok') { window.onNativeCloudStatus(mode, 'mock ' + mode); return; }
          const local = JSON.parse(json);
          let toWrite = local;
          const prevRaw = localStorage.getItem(docKey);
          if (prevRaw) {
            const server = (JSON.parse(prevRaw) || {}).state;
            if (server && typeof server === 'object' && !allowReset) {
              const se = epochOfState(server), le = epochOfState(local);
              if (le > se) toWrite = local;
              else if (se > le) toWrite = server;
              else if (progressScore(local) < progressScore(server)) { window.onNativeCloudStatus('stale', 'cloud has more progress'); return; }
              else if ((Number(server.tradeRevision) || 0) > (Number(local.tradeRevision) || 0)) {
                toWrite = JSON.parse(json);
                for (const k of ['drones', 'tradeRevision', 'activeDroneId', 'battleTeam']) if (k in server) toWrite[k] = server[k];
                toWrite.friends = Object.assign({}, local.friends || {}, server.friends && server.friends.appliedTradeIds ? { appliedTradeIds: server.friends.appliedTradeIds } : {});
              }
            }
          }
          localStorage.setItem(docKey, JSON.stringify({ state: toWrite, updatedAtMs: ts, writes: (JSON.parse(prevRaw || '{}').writes || 0) + 1 }));
          window.onNativeCloudStatus('synced', null);
        }, 200);
      }
    };
  })();

  // ---- sync state
  // cloudReady = "a real cloud answer has been seen and uploads are allowed". It stays false while the cloud is unreachable
  // or being reconciled, so a phone copy can never be pushed up blind.
  let cloudStatus = 'idle', cloudMsg = '', cloudReady = false, cloudTimer = null, lastSentJson = '', cloudBlockedUntil = 0, lastSyncedAt = 0, lastLoadStatus = '';
  let gameBooted = false, cloudKnown = null, cloudRetryTimer = null, cloudRetryN = 0, reconcileDeferTimer = null, lastSendAllowReset = false, lastSendScore = 0;
  const CLOUD_DEBOUNCE_MS = 5000;
  const CLOUD_RETRY_BASE_MS = Number(params.get('retryms')) || 4000;
  function scheduleCloud() {
    if (!account || !cloudReady) return;
    clearTimeout(cloudTimer);
    cloudTimer = setTimeout(() => flushCloud('debounce'), CLOUD_DEBOUNCE_MS);
  }
  // Keep asking the cloud (4 s, 8 s, 16 s ... up to a minute) until a real answer arrives.
  function scheduleCloudRetry(immediate) {
    clearTimeout(cloudRetryTimer);
    if (!account || cloudReady) return;
    const delay = immediate ? 0 : Math.min(60000, CLOUD_RETRY_BASE_MS * Math.pow(2, Math.min(cloudRetryN++, 4)));
    cloudRetryTimer = setTimeout(() => {
      if (!account || cloudReady) return;
      try { Cloud.load(); } catch (e) { }
      scheduleCloudRetry();
    }, delay);
  }
  // The cloud copy may be ahead (another phone, or a stale upload was refused): stop uploading and compare again.
  function startReconcile() {
    if (!account || !gameBooted || !cloudReady) return;
    cloudReady = false; clearTimeout(cloudTimer); cloudTimer = null;
    cloudRetryN = 0;
    setCloudStatus('pending');
    scheduleCloudRetry(true);
  }
  // The reset-intent flag is a phone-only note ("this blank save is deliberate"); it is never uploaded, so another phone cannot inherit it.
  function cloudJson() {
    if (!save.resetIntentAt) return JSON.stringify(save);
    const c = Object.assign({}, save); delete c.resetIntentAt;
    return JSON.stringify(c);
  }
  function flushCloud(reason) {
    clearTimeout(cloudTimer); cloudTimer = null;
    if (!account || !cloudReady || !saveLoaded) return false;
    // Never upload a save with less progress than the cloud copy we last saw (only an explicit reset may).
    if (cloudKnown && !save.resetIntentAt && epochOf(save) <= cloudKnown.epoch && progressScore(save) < cloudKnown.score) { startReconcile(); return false; }
    const json = cloudJson();
    if (json === lastSentJson && (cloudStatus === 'synced' || cloudStatus === 'pending') && reason !== 'force') return false;
    if (reason === 'debounce' && Date.now() < cloudBlockedUntil) { cloudTimer = setTimeout(() => flushCloud('debounce'), cloudBlockedUntil - Date.now()); return false; }
    lastSentJson = json;
    lastSendAllowReset = !!save.resetIntentAt;
    lastSendScore = progressScore(save);
    const online = NATIVE ? window.Android.isOnline() : navigator.onLine;
    if (cloudStatus !== 'denied' && cloudStatus !== 'error') setCloudStatus(online ? 'pending' : 'offline');
    try { Cloud.save(json, save.updatedAt || Date.now(), lastSendAllowReset); } catch (e) { setCloudStatus('error', String(e)); }
    return true;
  }
  function setCloudStatus(st, msg) {
    cloudStatus = st; cloudMsg = msg || '';
    if (st === 'synced') lastSyncedAt = Date.now();
    const b = document.getElementById('cloud-badge');
    if (b) {
      b.className = 'cloud-badge ' + st;
      b.title = cloudStatusText();
      b.classList.toggle('hidden', st === 'synced' || st === 'idle');
    }
    const line = document.getElementById('st-cloud');
    if (line) line.innerHTML = cloudStatusHtml();
  }
  function cloudStatusText() {
    const base = ({
      synced: 'Cloud save up to date', pending: 'Saving to cloud…', idle: 'Cloud save',
      offline: 'Offline: progress saved on this phone, will sync later',
      denied: 'Cloud save is blocked (Firestore rules): progress saved on this phone',
      error: 'Cloud save unavailable: progress saved on this phone'
    })[cloudStatus] || cloudStatus;
    return base + (localSaveFailing ? ' · Phone storage is full' : '');
  }
  function cloudStatusHtml() {
    const dot = { synced: '#22C55E', pending: '#94A3B8', offline: '#94A3B8', denied: '#F59E0B', error: '#F59E0B', idle: '#94A3B8' }[cloudStatus] || '#94A3B8';
    const when = cloudStatus === 'synced' && lastSyncedAt ? ` · ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : '';
    return `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${dot};margin-right:6px;"></span>${esc(cloudStatusText())}${when}`;
  }
  window.onNativeCloudStatus = (st, msg) => {
    if (st === 'stale') { startReconcile(); return; }   // the cloud has more progress than this phone: load it instead
    if (st === 'denied' || st === 'error') cloudBlockedUntil = Date.now() + 60000; else cloudBlockedUntil = 0;
    if (st === 'synced') {
      const ep = epochOf(save), prev = cloudKnown && cloudKnown.epoch === ep ? cloudKnown.score : 0;
      cloudKnown = { epoch: Math.max(ep, cloudKnown ? cloudKnown.epoch : 0), score: Math.max(prev, lastSendScore) };
      if (lastSendAllowReset && save.resetIntentAt) { delete save.resetIntentAt; lastSendAllowReset = false; persistLocal(); }
    }
    if (st === 'synced' && cloudJson() !== lastSentJson) { scheduleCloud(); }
    setCloudStatus(st, msg);
  };
  window.onNativePause = () => { try { spiritVideoPause(); } catch (e) { } try { cosmicPause(); } catch (e) { } flushCloud('pause'); if (window.WhoopRadio) window.WhoopRadio.nativePause(); if (window.WhoopSfx && WhoopSfx.sleep) WhoopSfx.sleep(); };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushCloud('pause');
    else if (account && gameBooted && !cloudReady) scheduleCloudRetry(true);
    if (typeof syncEnv === 'function') syncEnv();
    if (document.visibilityState === 'visible' && typeof checkGiftOrders === 'function') checkGiftOrders();
  });
  window.addEventListener('online', () => { if (!account) return; if (!cloudReady) scheduleCloudRetry(true); else flushCloud('force'); });
  let reconciling = false;

  // ------------------------------------------------------------------ progression
  // XP from level L to L+1. Option B (Dec 2026): the original
  // 100 + 55L + 12.5 L^2 + 0.10 L^3 curve is unchanged through 30,
  // then adds 5*(L-30)^3 and, after 40, 55*(L-40)^3 so the 50s+ taper hard.
  // Leftover XP stays on the current level; this never demotes a saved level.
  // Keep AuthCloud.java xpNeed() in lockstep.
  const xpNeed = L => {
    const over30 = Math.max(0, L - 30), over40 = Math.max(0, L - 40);
    return Math.round(100 + 55 * L + 12.5 * L * L + 0.10 * L * L * L)
      + 5 * over30 * over30 * over30
      + 55 * over40 * over40 * over40;
  };
  const BATTLE_TEAM_MAX = 3;
  // Friend battles: the whoops picked for that one fight. The saved Battle Team is never changed by it.
  let friendTeamIds = null;
  function teamDrones() {
    const ids = Array.isArray(friendTeamIds) ? friendTeamIds : (Array.isArray(save.battleTeam) ? save.battleTeam : []);
    // Fix #14: a drone waiting in a trade never flies in a fight.
    return ids.map(id => save.drones.find(d => d && d.id === id)).filter(d => d && !isDronePendingTrade(d)).slice(0, BATTLE_TEAM_MAX);
  }
  function isOnTeam(id) { return Array.isArray(save.battleTeam) && save.battleTeam.includes(id); }
  function removeFromTeam(id) { if (Array.isArray(save.battleTeam)) save.battleTeam = save.battleTeam.filter(x => x !== id); }
  function toggleTeamMember(id) {
    if (!Array.isArray(save.battleTeam)) save.battleTeam = [];
    if (isOnTeam(id)) {
      save.battleTeam = save.battleTeam.filter(x => x !== id);
      persist(); refreshDroneViews();
      return { onTeam: false };
    }
    if (save.battleTeam.length >= BATTLE_TEAM_MAX) {
      toast('Battle Team is full (max 3 whoops)', 'warn');
      return { onTeam: false, full: true };
    }
    if (isDronePendingTrade((save.drones || []).find(x => x && x.id === id))) {
      toast('In a pending trade. Cancel it first.', 'warn');
      return { onTeam: false, blocked: true };
    }
    save.battleTeam.push(id);
    persist(); refreshDroneViews();
    return { onTeam: true };
  }
  const statScale = L => 1 + 0.09 * (L - 1);
  // Spare-parts power-up: a drone with its own saved level keeps its HP on a Pilot level-up (its stats don't follow the Pilot level).
  const hasOwnLevel = d => { const v = Number(d && d.lvl); return !!(d && d.lvl != null && Number.isFinite(v) && v >= 1); };
  const evoMult = d => (d && d.evolved && evoOf(d.mon) ? ((D.EVOLUTION && D.EVOLUTION.statMult) || 1.3) : 1);
  // ------------------------------------------------------------------ Spare-parts drone power-up (Pokémon Go style)
  // Every drone has its own level d.lvl (half-level steps). Its combat stats use statScale(drone level) instead of the Pilot level.
  // Drones from before this update get lvl = the Pilot level at migration, which is exactly the level their stats used before,
  // so no existing drone gains or loses stats. New drones start at the Pilot level when they are obtained (catch level).
  // Power Up spends that species family's Parts (save.parts[d.mon], same pool as evolution) to add +0.5 level per tap.
  const PU = Object.assign({ step: 0.5, hardCap: 100, softOver: 10, softMax: 100, tailSlope: 0.5,
    costs: [[10, 1], [20, 2], [30, 3], [40, 4], [50, 5], [60, 6], [70, 8], [80, 10], [90, 12], [100, 15]] }, D.POWER_UP || {});
  const PU_HARD = Number(PU.hardCap) || 100;
  const pilotLvlNow = () => { try { return clamp(Math.floor(Number(save && save.level) || 1), 1, D.MAX_LEVEL); } catch (e) { return 1; } };
  const snapHalf = v => Math.round(v * 2) / 2;
  function droneLevel(d) {
    const v = Number(d && d.lvl);
    if (Number.isFinite(v) && v >= 1) return Math.min(PU_HARD, Math.max(1, snapHalf(v)));
    return pilotLvlNow();   // not migrated yet: same level its stats use today
  }
  // Same curve as before up to Lv.90; above 90 each level adds half as much (diminishing returns at the top end).
  function droneLevelScale(L) {
    const x = Math.max(1, Number(L) || 1);
    if (x <= D.MAX_LEVEL) return statScale(x);
    return statScale(D.MAX_LEVEL) + 0.09 * (Number(PU.tailSlope) || 0.5) * (x - D.MAX_LEVEL);
  }
  // Highest level this drone can be powered to: Pilot level + 10, never above the hard cap, never below its current level.
  function droneSoftCap(d) {
    const c = Math.min(PU_HARD, Number(PU.softMax) || 100, pilotLvlNow() + (Number(PU.softOver) || 0));
    return Math.max(c, Math.min(PU_HARD, droneLevel(d)));
  }
  function powerUpCost(level) {
    for (const t of PU.costs) if (level < t[0]) return t[1];
    return PU.costs[PU.costs.length - 1][1];
  }
  const fmtLvl = L => (Math.round(L * 2) / 2).toFixed(L % 1 ? 1 : 0);
  // Status for the Power Up button: ok, cost, have, and why it is blocked.
  function powerUpStatus(d) {
    const lvl = droneLevel(d), out = { lvl, cost: powerUpCost(lvl), have: d && d.mon ? partsCount(d.mon) : 0, ok: false, code: '', why: '' };
    if (!d || !d.mon) return Object.assign(out, { code: 'nospecies', why: 'Only species drones can be powered up' });
    if (lvl >= PU_HARD) return Object.assign(out, { code: 'max', why: 'MAX' });
    if (isDronePendingTrade(d)) return Object.assign(out, { code: 'trade', why: 'In a pending trade. Cancel it first.' });
    if (fight && !fight.over) return Object.assign(out, { code: 'fight', why: 'Finish your battle first' });
    const cap = droneSoftCap(d);
    if (lvl + PU.step > cap + 1e-9) {
      const needPilot = Math.max(1, Math.ceil(lvl + PU.step - (Number(PU.softOver) || 0)));
      return Object.assign(out, { code: 'soft', why: `Pilot Lv.${needPilot} needed to go higher` });
    }
    if (out.have < out.cost) return Object.assign(out, { code: 'parts', why: `Need ${out.cost} ${(monByNum(d.mon) || {}).name || ''} Parts` });
    out.ok = true; return out;
  }
  function powerUpDrone(d) {
    const st0 = powerUpStatus(d);
    if (!st0.ok) return { ok: false, code: st0.code, why: st0.why };
    const before = droneStats(d), from = droneLevel(d);
    save.parts = save.parts || {};
    save.parts[d.mon] = Math.max(0, partsCount(d.mon) - st0.cost);
    d.lvl = snapHalf(from + PU.step);
    const after = droneStats(d);
    // HP: a living drone gains the Max HP it just got; a crashed drone (0 HP) stays crashed (no free revive).
    const cur = Math.round(Number(d.hp) || 0);
    if (before.hp > 0 && cur > 0) d.hp = Math.min(after.maxHp, cur + Math.max(0, after.maxHp - before.maxHp));
    else if (cur <= 0) d.hp = 0;
    persist();
    return { ok: true, from, to: d.lvl, cost: st0.cost, before, after: droneStats(d) };
  }
  // Migration: drones without a level get the Pilot level (their stats are unchanged by this).
  function migrateDroneLevels(s) {
    if (!s || !Array.isArray(s.drones)) return;
    const pl = clamp(Math.floor(Number(s.level) || 1), 1, D.MAX_LEVEL);
    for (const d of s.drones) {
      if (!d || typeof d !== 'object') continue;
      const v = Number(d.lvl);
      d.lvl = (d.lvl != null && Number.isFinite(v) && v >= 1) ? Math.min(PU_HARD, Math.max(1, snapHalf(v))) : pl;
    }
  }
  function droneMaxHpAt(d, level) {
    if (!d || !d.base) return 1;
    return Math.max(1, Math.round(d.base.hp * statScale(level) * evoMult(d)));
  }
  function droneStats(d) {
    const k = droneLevelScale(droneLevel(d)) * evoMult(d);
    const maxHp = Math.max(1, Math.round(((d && d.base && d.base.hp) || 0) * k)) ;
    return { maxHp: (d && d.base) ? maxHp : 1, hp: clamp(Math.round(d.hp), 0, (d && d.base) ? maxHp : 1), dmg: Math.round(d.base.dmg * k), def: Math.round(d.base.def * k) };
  }
  const activeDrone = () => save.drones.find(d => d.id === save.activeDroneId) || save.drones[0];
  function setDroneHp(d, hp) { d.hp = clamp(Math.round(hp), 0, droneStats(d).maxHp); }
  // Stick Time: 2x XP while save.stickTimeUntil is in the future. Every XP gain goes through gainXp, which applies it.
  // Callers that show the amount to the player call boostXp() first and pass { raw: true } so it is not doubled twice.
  // Fix #17: "real now" for item timers (Beacon, Stick Time, Bando restock, GiftCard delivery). On the phone it uses the
  // server clock offset from the app (an HTTPS Date header), so moving the phone clock forward doesn't skip timers.
  // Without a server time it still refuses to go backwards (setting the clock back can't replay Bandos/Beacons).
  // Browser/smoke builds use the plain clock unless ?clockguard=1.
  const CLOCK_GUARD = params.get('clockguard') === '1' || (NATIVE && params.get('clockguard') !== '0');
  const perfNow = () => (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  let clkLastWall = Date.now(), clkLastMono = perfNow(), clkBack = 0;
  function serverClockOffset() {
    if (params.get('srvoffset') != null) return Number(params.get('srvoffset')) || 0;
    try {
      if (NATIVE && typeof window.Android.serverTimeOffsetMs === 'function') {
        const v = String(window.Android.serverTimeOffsetMs() || '');
        if (v !== '' && Number.isFinite(Number(v))) return Number(v);
      }
    } catch (e) { /* ignore */ }
    return null;
  }
  function trustedNow() {
    const w = Date.now();
    if (!CLOCK_GUARD) return w;
    const m = perfNow();
    const dw = w - clkLastWall, dm = m - clkLastMono;
    clkLastWall = w; clkLastMono = m;
    if (dw < dm - 120000) clkBack += (dm - dw);           // clock set back while playing: keep counting from where it was
    const srv = serverClockOffset();
    if (srv != null) return w + srv;                      // server time known: that is the truth
    let t = w + clkBack;
    const high = Number(save && save.clockHighMs) || 0;  // set back between sessions (within 3 days): don't go back
    if (high && t < high - 600000 && high - t < 3 * 86400000) t = high;
    return t;
  }
  // GEN2-LOCK (pt756u): same clock as the New Year (Golden Day) event: the pilot's local calendar, judged with trustedNow(),
  // i.e. the server-checked absolute (UTC) time on the phone. Gen 2 goes live at the single UTC instant in
  // D.GEN2_RELEASE.utc (2027-01-02T05:00:00Z = midnight Eastern Time, Jan 2, 2027), the same moment everywhere, whatever
  // the phone's time zone or clock says. Golden Day itself keeps its own local-calendar timing. On the phone with no server time yet it stays OFF (like Golden Day). Once this phone
  // has seen it live on server time it stays live (GEN2_LATCH_KEY), so a pilot who later plays offline keeps their Gen 2 drones.
  // Test builds only (never live): ?gen2=1 forces it on, ?gen2=0 forces it off.
  // Clothing (and any other shop item) for Gen 2: tag the catalog entry gen2: true; gen2ItemLocked(item) keeps it out of every store.
  const GEN2_LATCH_KEY = 'ws-gen2-live';
  function gen2Override() {
    if (!testHooksAllowed()) return null;
    const v = params.get('gen2');
    return v === '1' ? true : v === '0' ? false : null;
  }
  function gen2LiveAtMs() {
    const t = Date.parse(((D.GEN2_RELEASE || {}).utc) || '2027-01-02T05:00:00Z');
    return Number.isFinite(t) ? t : Date.UTC(2027, 0, 2, 5);
  }
  // now given: pure date check (tests). No now: live check (latch, server time).
  function isGen2Live(now) {
    const ov = gen2Override();
    if (ov != null) return ov;
    if (now != null) return (!CLOCK_GUARD || serverClockOffset() != null) && now >= gen2LiveAtMs();
    try { if (localStorage.getItem(GEN2_LATCH_KEY) === '1') return true; } catch (e) { }
    if (CLOCK_GUARD && serverClockOffset() == null) return false;       // phone without server time: stays hidden
    const live = trustedNow() >= gen2LiveAtMs();
    if (live && CLOCK_GUARD) { try { localStorage.setItem(GEN2_LATCH_KEY, '1'); } catch (e) { } }
    return live;
  }
  const gen2ItemLocked = item => !!(item && item.gen2) && !gen2LiveState;
  // Owned Gen 2 drones (test builds) are hidden from the bag, team, buddy and Dex while Gen 2 is off. They are moved out of
  // save.drones into a holder kept on the save object (not enumerable), and save.toJSON puts them back exactly where they were,
  // so every phone, mirror, backup and cloud write still carries the full, unchanged save. Nothing is ever deleted.
  const GEN2_HELD = new WeakMap();
  function gen2Merged(sv) {
    const H = GEN2_HELD.get(sv);
    const out = { drones: (sv.drones || []).slice(), battleTeam: Array.isArray(sv.battleTeam) ? sv.battleTeam.slice() : sv.battleTeam, activeDroneId: sv.activeDroneId };
    if (!H) return out;
    H.items.slice().sort((a, b) => a.idx - b.idx).forEach(it => { if (!out.drones.some(d => d && d.id === it.d.id)) out.drones.splice(Math.min(it.idx, out.drones.length), 0, it.d); });
    const ids = new Set(out.drones.map(d => d && d.id));
    const runT = Array.isArray(sv.battleTeam) ? sv.battleTeam : [];
    if (runT.length === H.teamVisible.length && runT.every((x, i) => x === H.teamVisible[i])) out.battleTeam = H.team.filter(id => ids.has(id));
    else { const t = runT.slice(); for (const id of H.team) if (t.length < 3 && !t.includes(id) && ids.has(id)) t.push(id); out.battleTeam = t; }
    if (H.activeSub != null && sv.activeDroneId === H.activeSub) out.activeDroneId = H.active;
    return out;
  }
  function gen2SaveJSON() { return Object.assign({}, this, gen2Merged(this)); }
  function gen2Release(sv = save) {
    if (!sv || !GEN2_HELD.has(sv)) return false;
    const m = gen2Merged(sv);
    GEN2_HELD.delete(sv);
    try { delete sv.toJSON; } catch (e) { }
    sv.drones = m.drones; sv.battleTeam = m.battleTeam; sv.activeDroneId = m.activeDroneId;
    return true;
  }
  function gen2Stash(sv = save) {
    if (!sv || !Array.isArray(sv.drones) || !sv.drones.some(isGen2Drone)) return false;
    gen2Release(sv);
    const items = [], vis = [];
    sv.drones.forEach((d, i) => { if (isGen2Drone(d)) items.push({ idx: i, d }); else vis.push(d); });
    if (!vis.length) return false;            // never leave a pilot with no drone at all
    const held = new Set(items.map(it => it.d && it.d.id));
    const team = Array.isArray(sv.battleTeam) ? sv.battleTeam.slice() : [];
    const H = { items, team, teamVisible: team.filter(id => !held.has(id)), active: sv.activeDroneId, activeSub: null };
    sv.drones = vis;
    sv.battleTeam = H.teamVisible.slice();
    if (held.has(sv.activeDroneId)) { H.activeSub = sv.battleTeam[0] || vis[0].id; sv.activeDroneId = H.activeSub; }
    if (!sv.battleTeam.length && sv.activeDroneId) { sv.battleTeam = [sv.activeDroneId]; H.teamVisible = sv.battleTeam.slice(); }
    GEN2_HELD.set(sv, H);
    Object.defineProperty(sv, 'toJSON', { value: gen2SaveJSON, configurable: true, writable: true, enumerable: false });
    return true;
  }
  function gen2HeldCount(sv = save) { const H = sv && GEN2_HELD.get(sv); return H ? H.items.length : 0; }
  function gen2SweepDrones() {
    if (!save) return false;
    if (gen2LiveState) return gen2Release(save);
    return gen2Stash(save);
  }
  function syncGen2(force) {
    const on = !!isGen2Live();
    const flipped = on !== gen2LiveState;
    gen2LiveState = on;
    try { if (window.WS_PLAYER && WS_PLAYER.setGen2Clothing) WS_PLAYER.setGen2Clothing(on); } catch (e) { }   // cosmic clothing joins the wardrobe lists only once Gen 2 is live
    if (flipped || force) rebuildMonPool();
    let moved = false;
    try { moved = gen2SweepDrones(); } catch (e) { console.warn('gen2 sweep', e); }
    if (flipped || moved) {
      try {
        if (gameStarted && mapReady) { spawnBucket = null; renderSpawns(); }
        if (gameStarted) { refreshDroneViews(); updateHud(); dailyRefreshUi(); }
      } catch (e) { }
    }
    return on;
  }
  window.wsIsGen2Live = () => gen2LiveState;
  window.wsGen2ItemLocked = gen2ItemLocked;
  try { syncGen2(true); } catch (e) { console.warn('gen2 init', e); }
  function stickTimeRemainingMs(now = trustedNow()) { return Math.max(0, (Number(save && save.stickTimeUntil) || 0) - now); }
  function isStickTimeActive(now = trustedNow()) { return stickTimeRemainingMs(now) > 0; }
  function boostXp(n, now = trustedNow()) { return isStickTimeActive(now) ? Math.round(n * (Number(D.STICK_TIME_XP_MULT) || 2)) : n; }
  function gainXp(n, opts) {
    if (!(opts && opts.raw)) n = boostXp(n);
    const from = save.level;
    const oldMaxById = new Map();
    if (Array.isArray(save.drones)) {
      for (const d of save.drones) {
        if (d && d.base) oldMaxById.set(d.id, droneMaxHpAt(d, from));
      }
    }
    save.xp += n;
    while (save.level < D.MAX_LEVEL && save.xp >= xpNeed(save.level)) {
      save.xp -= xpNeed(save.level);
      save.level++;
    }
    if (save.level >= D.MAX_LEVEL) save.xp = 0;
    // XP save fix (Dec 3): every XP grant saves right away. Before, gainXp never saved, so a reward that saved first
    // and added XP after (Robot Lady's 5,000 XP) was lost if the phone died before the next save.
    if (save.level === from) { try { persist(); } catch (e) { /* ignore */ } return; }
    // Keep each drone's HP percentage when max HP changes with the pilot level. Include the
    // evolution bonus in both maxes: the old math used only statScale, then clamped to the
    // unevolved max, so every evolved drone dropped below full on a level-up.
    if (Array.isArray(save.drones)) {
      for (const d of save.drones) {
        if (!d || !d.base || hasOwnLevel(d)) continue;
        const oldMax = oldMaxById.has(d.id) ? oldMaxById.get(d.id) : droneMaxHpAt(d, from);
        const newMax = droneMaxHpAt(d, save.level);
        if (d.hp > 0) {
          d.hp = clamp(Math.round((Math.round(d.hp) / Math.max(1, oldMax)) * newMax), 1, newMax);
        } else {
          d.hp = 0;
        }
      }
      refreshDroneViews();
    }
    // Level rewards: deterministic items every level; every 5th level mixes in rarer items.
    // Guarded by save.lastRewardedLevel so reloads and multi-level jumps grant each level exactly once.
    const reward = {};
    const add = (k, q = 1) => { reward[k] = (reward[k] || 0) + q; };
    const startRewardLvl = Math.max(from, Number(save.lastRewardedLevel) || from);
    for (let L = startRewardLvl + 1; L <= save.level; L++) {
      const perLvl = typeof D.levelRewardFor === 'function' ? D.levelRewardFor(L) : { glue: 2, lipo: 1 };
      for (const [k, q] of Object.entries(perLvl)) add(k, q);
      save.lastRewardedLevel = L;
    }
    queueLevelUp(from, save.level, reward);
    try { persist(); } catch (e) { /* ignore */ }
  }
  function bagCount() { return save.drones.length; }

  // ------------------------------------------------------------------ toasts / HUD
  const toastTimers = new WeakMap();

  // ------------------------------------------------------------------ challenge slide-out notifications (bottom right)
  // Slides out from the right edge just above the Robot Lady challenges button when a daily / weekly challenge completes.
  // Queued (idea 4) so one finishes sliding out before the next slides in; the existing green challenge toast is kept.
  const cnQueue = [];
  let cnBusy = false, cnEl = null;
  function challengeNotifEl() {
    if (cnEl && cnEl.isConnected) return cnEl;
    cnEl = document.createElement('div'); cnEl.id = 'cn-pill';
    cnEl.innerHTML = '<span class="cn-ic"><img src="img/npc/robot_lady_b_portrait.webp" alt="" draggable="false"></span><span class="cn-tx"></span>';
    document.body.appendChild(cnEl);
    return cnEl;
  }
  function cnPlace(pill) {
    const d = document.getElementById('hud-daily');
    let bottom = 88;
    if (d && !d.classList.contains('hidden')) { const r = d.getBoundingClientRect(); if (r.height) bottom = window.innerHeight - r.top + 10; }
    pill.style.bottom = bottom + 'px';
  }
  function showChallengeNotif(text) { cnQueue.push(text); cnNext(); }
  function cnNext() {
    if (cnBusy || !cnQueue.length) return;
    if (toastActive || toastQueue.length) { setTimeout(cnNext, 200); return; }
    cnBusy = true;
    const text = cnQueue.shift();
    const pill = challengeNotifEl();
    cnPlace(pill);
    pill.querySelector('.cn-tx').textContent = text;
    pill.classList.remove('in');
    void pill.offsetWidth;
    requestAnimationFrame(() => pill.classList.add('in'));
    setTimeout(() => {
      pill.classList.remove('in');
      setTimeout(() => { cnBusy = false; cnNext(); toastQueuePump(); }, 420);
    }, 380 + 2600);
  }
  // idea 4: toasts wait their turn so they never overlap; each finishes before the next shows.
  const toastQueue = [];
  let toastActive = null;
  function toastQueuePump() {
    if (toastActive || cnBusy || !toastQueue.length) return;
    const job = toastQueue.shift();
    toastActive = job;
    job.run(() => { if (toastActive === job) toastActive = null; setTimeout(() => { toastQueuePump(); cnNext(); }, 120); });
  }
  function toast(msg, kind = '', key = '') {
    const box = $('#toasts');
    if (!box) return;
    const text0 = String(msg == null ? '' : msg);
    const k0 = key || text0;
    const pinned0 = typeof k0 === 'string' && k0.indexOf('save-') === 0;
    const existing = [...box.querySelectorAll('.toast')].find(t => t.dataset.toastKey === k0 || t.textContent === text0);
    if (!pinned0 && !existing && (toastActive || cnBusy || toastQueue.length)) {
      toastQueue.push({ run: done => toastShowNow(msg, kind, key, done) });
      return;
    }
    if (!pinned0 && !existing && !toastActive) toastActive = { el: null };
    toastShowNow(msg, kind, key, null);
  }
  function toastShowNow(msg, kind = '', key = '', done = null) {
    const box = $('#toasts');
    if (!box) { if (done) done(); return; }
    const text = String(msg == null ? '' : msg);
    const k = key || text;
    const pinned = typeof k === 'string' && k.indexOf('save-') === 0;
    let el = [...box.querySelectorAll('.toast')].find(t => t.dataset.toastKey === k || t.textContent === text);
    if (el) {
      if (toastTimers.has(el)) clearTimeout(toastTimers.get(el));
    } else {
      while (box.querySelectorAll('.toast').length >= 3) {
        const oldest = [...box.querySelectorAll('.toast')].find(t => String(t.dataset.toastKey || '').indexOf('save-') !== 0);
        if (!oldest) break;
        if (toastTimers.has(oldest)) clearTimeout(toastTimers.get(oldest));
        oldest.remove();
      }
      el = document.createElement('div');
      box.appendChild(el);
    }
    el.dataset.toastKey = k;
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.textContent = text;
    toastTimers.set(el, setTimeout(() => { el.remove(); toastTimers.delete(el); if (done) done(); else if (!pinned && toastActive && !toastActive.run) { toastActive = null; toastQueuePump(); cnNext(); } }, pinned ? 8000 : 2600));
    if (toastActive && !pinned) toastActive.el = el;
  }
  function droneBagSvg(tierCfg) {
    const pCol = (tierCfg && tierCfg.packColor) || '#8B5CF6';
    const aCol = (tierCfg && tierCfg.packAccent) || '#E0F2FE';
    const fx = (tierCfg && tierCfg.fx) || 'solid';
    let defs = '';
    let bodyFill = pCol;
    if (fx === 'metallic') {
      defs = `<defs><linearGradient id="db-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${pCol}"/><stop offset="40%" stop-color="#FFFFFF"/><stop offset="70%" stop-color="${pCol}"/><stop offset="100%" stop-color="#334155"/></linearGradient></defs>`;
      bodyFill = 'url(#db-grad)';
    } else if (fx === 'prism') {
      defs = `<defs><linearGradient id="db-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#38BDF8"/><stop offset="50%" stop-color="#A855F7"/><stop offset="100%" stop-color="#F472B6"/></linearGradient></defs>`;
      bodyFill = 'url(#db-grad)';
    } else if (fx === 'rainbow') {
      defs = `<defs><linearGradient id="db-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#EF4444"/><stop offset="25%" stop-color="#F59E0B"/><stop offset="50%" stop-color="#22C55E"/><stop offset="75%" stop-color="#0EA5E9"/><stop offset="100%" stop-color="#A855F7"/></linearGradient></defs>`;
      bodyFill = 'url(#db-grad)';
    }
    return `<svg class="dronebag-svg" width="26" height="26" viewBox="0 0 28 28" fill="none">${defs}<rect x="4" y="8" width="20" height="15" rx="5.5" fill="${bodyFill}" stroke="#1E293B" stroke-width="2.2"/><path d="M10 8V6.5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2V8" stroke="#1E293B" stroke-width="2.2"/><circle cx="10" cy="14" r="2.2" fill="${aCol}" stroke="#1E293B" stroke-width="1.5"/><circle cx="18" cy="14" r="2.2" fill="${aCol}" stroke="#1E293B" stroke-width="1.5"/><circle cx="10" cy="18.8" r="2.2" fill="${aCol}" stroke="#1E293B" stroke-width="1.5"/><circle cx="18" cy="18.8" r="2.2" fill="${aCol}" stroke="#1E293B" stroke-width="1.5"/></svg>`;
  }
  function updateDroneBagAppearance() {
    const btn = $('#btn-dronebag');
    if (!btn) return;
    const cfg = bagTierConfigFor(save);
    const fx = (cfg && cfg.fx) || 'solid';
    btn.classList.remove('bag-fx-solid', 'bag-fx-metallic', 'bag-fx-neon', 'bag-fx-prism', 'bag-fx-rainbow');
    btn.classList.add('bag-fx-' + fx);
    if (cfg) {
      btn.style.setProperty('--bag-p', cfg.packColor);
      btn.style.setProperty('--bag-a', cfg.packAccent || '#FACC15');
      btn.style.setProperty('--bag-bg', cfg.packColor === '#F8FAFC' ? 'rgba(255,255,255,0.58)' : `${cfg.packColor}26`);
      btn.style.setProperty('--bag-border', cfg.packColor === '#F8FAFC' ? 'rgba(255,255,255,0.88)' : cfg.packColor);
      btn.dataset.bagTier = String(cfg.tier);
      btn.dataset.bagColor = cfg.packColor;
      btn.title = `${cfg.name} (Tier ${cfg.tier}/18)`;
    }
    const oldSvg = btn.querySelector('svg.dronebag-svg');
    if (oldSvg) oldSvg.outerHTML = droneBagSvg(cfg);
    else btn.insertAdjacentHTML('afterbegin', droneBagSvg(cfg));
  }
  // CA-17: HUD top row = pilot name (big bold); auto-shrinks so it never spills out of the pill.
  function fitHudPilotName() {
    const el = $('#hud-pilot-name'); if (!el) return;
    const nm = (typeof pilotDisplayName === 'function') ? pilotDisplayName() : 'Pilot';
    if (el.textContent !== nm) el.textContent = nm;
    let fs = 18;
    el.style.fontSize = fs + 'px';
    const row = el.parentElement;
    const maxW = row ? row.clientWidth : 0;
    if (!maxW) return;
    while (fs > 9 && el.scrollWidth > maxW) { fs -= 0.5; el.style.fontSize = fs + 'px'; } // ellipsis (CSS) is the last resort
    el.dataset.fs = String(fs);
  }
  // ideas 5 & 6: count the $H balance and ease the XP bar when they change; pulse the level pill on a level-up.
  let hudBuxShown = null, hudBuxRaf = 0, hudXpShown = null, hudXpLevel = null, hudXpRaf = 0;
  const hudEase = u => 1 - Math.pow(1 - u, 3);
  function rollHudBux(to) {
    const el = $('#hud-bux'); if (!el) return;
    to = Number(to) || 0;
    if (hudBuxShown == null || hudBuxShown === to) { hudBuxShown = to; el.textContent = '$H ' + fmt(to); return; }
    const from = hudBuxShown, t0 = performance.now(), dur = 1400;
    if (hudBuxRaf) cancelAnimationFrame(hudBuxRaf);
    const f = now => {
      const u = Math.min(1, (now - t0) / dur);
      hudBuxShown = from + (to - from) * hudEase(u);
      el.textContent = '$H ' + fmt(Math.round(hudBuxShown));
      if (u < 1) hudBuxRaf = requestAnimationFrame(f); else { hudBuxRaf = 0; hudBuxShown = to; el.textContent = '$H ' + fmt(to); }
    };
    hudBuxRaf = requestAnimationFrame(f);
  }
  function rollHudXp(to, level) {
    const el = $('#hud-xp'); if (!el) return;
    const leveled = hudXpLevel != null && level > hudXpLevel;
    hudXpLevel = level;
    if (leveled) { const pill = document.getElementById('hud-level') || $('#hud-lvl-text'); if (pill) { pill.classList.remove('pv-pulse'); void pill.offsetWidth; pill.classList.add('pv-pulse'); } }
    if (hudXpShown == null || (hudXpShown === to && !leveled)) { hudXpShown = to; el.style.width = to + '%'; return; }
    const from = leveled ? 100 : hudXpShown, start = leveled ? 0 : hudXpShown;
    const t0 = performance.now(), dur = 900;
    if (hudXpRaf) cancelAnimationFrame(hudXpRaf);
    const f = now => {
      const u = Math.min(1, (now - t0) / dur);
      let v;
      if (leveled && u < 0.35) v = from + (100 - from) * hudEase(u / 0.35);
      else if (leveled) v = start + (to - start) * hudEase((u - 0.35) / 0.65);
      else v = from + (to - from) * hudEase(u);
      hudXpShown = v;
      el.style.width = v + '%';
      if (u < 1) hudXpRaf = requestAnimationFrame(f); else { hudXpRaf = 0; hudXpShown = to; el.style.width = to + '%'; }
    };
    hudXpRaf = requestAnimationFrame(f);
  }
  function updateHud() {
    $('#hud-lvl-text').textContent = `LV. ${save.level}`;
    fitHudPilotName();
    rollHudBux(save.bux);
    rollHudXp(save.level >= D.MAX_LEVEL ? 100 : Math.round(100 * save.xp / xpNeed(save.level)), save.level);
    $('#btn-dronebag').classList.toggle('hidden', !save.droneBag.owned);
    $('#dronebag-count').textContent = `${bagCount()}/${save.droneBag.cap || D.BAG_LADDER[0].cap}`;
    updateDroneBagAppearance();
    const ssBtn = $('#btn-screensaver');
    if (ssBtn) ssBtn.classList.toggle('hidden', !save.settings.screensaver);
    if (typeof updateBeaconHud === 'function') updateBeaconHud();
    if (typeof updateStickHud === 'function') updateStickHud();
    try { dailyEnsure(); dailyRefreshUi(); } catch (e) { /* ignore */ }
    try { if (save.gauntlet && save.gauntlet.outfitOwed) gauntletGrantOutfit(); } catch (e) { /* ignore */ }   // Field Gauntlet: an owed first-clear hat is handed over
  }

  // ------------------------------------------------------------------ canvases
  function hydrate(root) {
    root.querySelectorAll('canvas[data-draw]').forEach(c => {
      const t = c.dataset.draw;
      try {
        if (t === 'icon') S.drawPartIcon(c, c.dataset.kind, { primary: c.dataset.p, accent: c.dataset.a, fx: c.dataset.fx || '' });
        else if (t === 'whoop') {
          const ctx = c.getContext('2d'); ctx.clearRect(0, 0, c.width, c.height);
          const opts = JSON.parse(c.dataset.c || '{}');
          if (c.dataset.sad) opts.happy = false;
          const tr = c.dataset.t ? JSON.parse(c.dataset.t) : null;
          const sz = Math.min(c.width, c.height);
          if (tr) S.drawMonsterWhoop(ctx, c.width / 2, c.height / 2 + sz * 0.04, sz * (tr.wings ? 0.7 : 0.8), opts, tr);
          else S.drawCritterWhoop(ctx, c.width / 2, c.height / 2, sz * 0.92, opts);
        } else if (t === 'whoopback') {
          const ctx = c.getContext('2d'); ctx.clearRect(0, 0, c.width, c.height);
          const tr = c.dataset.t ? JSON.parse(c.dataset.t) : {};
          const sz = Math.min(c.width, c.height);
          S.drawWhoopBack(ctx, c.width / 2, c.height * 0.5, sz * (tr.wings ? 0.66 : 0.82), JSON.parse(c.dataset.c || '{}'), tr);
        } else if (t === 'pilot') S.drawWildPilotPortrait(c, c.dataset.name);
        else if (t === 'scene') S.drawWildPilotScene(c, c.dataset.name, c.dataset.mode, 0, c.dataset.c ? JSON.parse(c.dataset.c) : null, 0);
        else if (t === 'gymscene') S.drawGymScene(c, c.dataset.leader, c.dataset.mon || '', 0, c.dataset.partner || '');
        else if (t === 'mappin') S.drawMapPin(c, c.dataset.kind);
        else if (t === 'leader') S.drawLeaderPortrait(c, c.dataset.id);
        else if (t === 'clerk') S.drawAngryClerk(c, Number(c.dataset.clerk) || 1);
        else if (t === 'hero') S.drawPilotPortrait(c, save.gear, save.avatar, () => S.drawPilotPortrait(c, save.gear, save.avatar));
        else if (t === 'friendhero' || t === 'friendfull') {
          const lk = friendLookOf(friendByUid(c.dataset.uid));
          if (lk) {
            if (t === 'friendhero') drawFriendHeadshot(c, lk);
            else {
              const paintF = () => {
                const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height);
                S.drawHeroFront(x, c.width / 2, c.height * 0.52, Math.min(c.width, c.height) * 0.92, lk.gear, lk.avatar, paintF);
              };
              paintF();
            }
          }
        }
        else if (t === 'boardhero') {   // t766u Pilot Board card
          const lk = friendLookOf(boardCardsByUid.get(c.dataset.uid));
          if (lk) drawFriendHeadshot(c, lk);
        }
        else if (t === 'herofull') {
          const paint2dFront = () => {
            const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height);
            S.drawHeroFront(x, c.width / 2, c.height * 0.52, Math.min(c.width, c.height) * 0.92, save.gear, save.avatar, paint2dFront);
          };
          paint2dFront();
        } else if (t === 'herobattle') {
          const paint2dBack = () => {
            const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height);
            if (window.WS_PLAYER) {
              window.WS_PLAYER.composeFull(x, 0, 0, c.width, c.height, save.avatar, save.gear, paint2dBack, { shadow: true, angle: 'back', flip: false });
            } else {
              S.drawHeroFront(x, c.width / 2, c.height * 0.52, Math.min(c.width, c.height) * 0.92, save.gear, save.avatar, paint2dBack);
            }
          };
          paint2dBack();
        }
      } catch (e) { console.warn('draw failed', t, e); }
    });
    if (root.querySelector && root.querySelector('canvas[data-spin]')) ensureSpinLoop();
  }
  const iconCanvas = (kind, p, a, size = 34, fx = '') => `<canvas data-draw="icon" data-kind="${kind}" data-p="${p}" data-a="${a}" ${fx ? `data-fx="${fx}"` : ''} width="${size * 2}" height="${size * 2}" style="width:${size}px;height:${size}px"></canvas>`;
  const whoopCanvas = (colors, size = 60, sad = false, traits = null, spin = false) => `<canvas data-draw="whoop" data-c='${JSON.stringify(colors)}' ${traits ? `data-t='${JSON.stringify(traits)}'` : ''} ${sad ? 'data-sad="1"' : ''} ${spin && !sad ? 'data-spin="1"' : ''} width="${size * 2}" height="${size * 2}" style="width:${size}px;height:${size}px;flex-shrink:0"></canvas>`;
  const withTraits = (colors, traits) => traits ? Object.assign({}, colors, { traits }) : colors;
  const itemIcon = (key, size) => {
    const it = D.ITEMS[key];
    if (it && it.img) return `<img class="item-img-icon" src="${it.img}"${it.imgFallback ? ` onerror="this.onerror=null;this.src='${it.imgFallback}'"` : ''} alt="${esc(it.name)}" style="width:${size}px;height:${size}px;object-fit:contain;display:block;pointer-events:none;" draggable="false" />`;
    return iconCanvas(it.icon, it.p, it.a, size);
  };

  // ------------------------------------------------------------------ layer / screens
  const stack = [];
  function bindTap(el, fn, slop = 28) {
    if (!el || typeof fn !== 'function') return;
    let pt = null, lastPtrAt = 0;
    el.addEventListener('pointerdown', e => {
      if (e.button != null && e.button !== 0) return;
      pt = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    el.addEventListener('pointerup', e => {
      if (!pt || e.pointerId !== pt.id) return;
      const dx = e.clientX - pt.x, dy = e.clientY - pt.y;
      pt = null;
      if (Math.hypot(dx, dy) <= slop) {
        lastPtrAt = performance.now();
        e.preventDefault();
        e.stopPropagation();
        fn(e);
      }
    });
    el.addEventListener('pointercancel', () => { pt = null; });
    el.addEventListener('click', e => {
      if (performance.now() - lastPtrAt < 420) { e.preventDefault(); e.stopPropagation(); return; }
      e.stopPropagation();
      fn(e);
    });
  }
  // CA-23 ghost tap: right after any screen change (open/close), swallow taps for a short window so the finger that
  // tapped e.g. 'Return to Drone Bag' can't also land on whatever is now underneath it (a drone tile -> reopened detail).
  // Only real (trusted) input is swallowed, and only taps whose press began before the change or arrive within TAP_GUARD_MS.
  const TAP_GUARD_MS = 350;
  let screenChangeAt = -1e9, lastDownAt = -1e9;
  const markScreenChange = () => { screenChangeAt = performance.now(); };
  const tapGuarded = e => e.isTrusted && performance.now() - screenChangeAt < TAP_GUARD_MS && lastDownAt <= screenChangeAt + 30;
  document.addEventListener('pointerdown', e => { if (e.isTrusted) lastDownAt = performance.now(); }, true);
  ['pointerup', 'click', 'touchend', 'mouseup'].forEach(type => document.addEventListener(type, e => {
    if (!tapGuarded(e)) return;
    e.stopPropagation(); if (e.cancelable && type === 'click') e.preventDefault();
  }, true));
  function syncCasinoLayerClass() {
    const layerEl = $('#layer');
    if (layerEl) layerEl.classList.toggle('casino-open', !!layerEl.querySelector('.casino-layer'));
  }
  function closeLayerEl(targetEl, closeOpts = {}) {
    const idx = stack.findIndex(x => x.el === targetEl);
    if (idx < 0) return false;
    markScreenChange();
    const [item] = stack.splice(idx, 1);
    if (typeof bumpCoverGen === 'function') bumpCoverGen();
    if (item.opts.onClose) item.opts.onClose();
    // Audit fix: screens that subscribe to live data (Friends) hang their unsubscribe on el._onClose; run it so
    // each visit doesn't leave a listener (and its detached screen) behind.
    if (typeof item.el._onClose === 'function') { try { item.el._onClose(); } catch (e) { } item.el._onClose = null; }
    // idea 3: slide the page out with a fade in-place (animating the live node instead of cloning avoids re-triggering entry animations or blanking canvases)
    const closingEl = item.el;
    if (!item.opts.fight && !closeOpts.instant && closingEl.parentNode && closingEl.querySelector(':scope > .gscreen, :scope > .sheet')) {
      closingEl.removeAttribute('id');
      closingEl.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
      closingEl.querySelectorAll('[data-close]').forEach(n => n.removeAttribute('data-close'));
      closingEl.removeAttribute('data-close');
      closingEl.style.pointerEvents = 'none';
      closingEl.setAttribute('aria-hidden', 'true');
      closingEl.classList.remove('pv-pre');
      closingEl.classList.add('pv-ghost');
      void closingEl.offsetWidth;
      closingEl.classList.add('pv-close');
      setTimeout(() => { if (closingEl.isConnected) { closingEl.remove(); syncCasinoLayerClass(); } }, 280);
    } else {
      closingEl.remove();
      syncCasinoLayerClass();
    }
    refreshBagBar();
    if (typeof syncEnv === 'function') syncEnv();
    if (!stack.length) {
      if (typeof spotVisibleSpawns === 'function') spotVisibleSpawns();
      if (mapReady && typeof renderSpots === 'function') renderSpots();
    }
    return true;
  }
  function openLayer(html, opts = {}) {
    document.querySelectorAll('.pv-ghost').forEach(g => g.remove());
    syncCasinoLayerClass();
    const wrap = document.createElement('div');
    wrap.className = opts.layerClass ? ('layer-item ' + opts.layerClass) : 'layer-item';
    if (opts.sheet) {
      wrap.innerHTML = `<div class="sheet-backdrop"></div><div class="sheet"><div class="sheet-handle"></div>${html}</div>`;
      bindTap(wrap.querySelector('.sheet-backdrop'), () => closeLayerEl(wrap));
    } else {
      // t248/t249: a full screen opened on top of another full screen (e.g. drone detail over the Drone Bag) appears
      // instantly instead of fading in from opacity 0 — the fade let the busy screen underneath show through for a few
      // frames, which read as a flash/flicker on every open (worst on the old Chromium 69 WebView).
      const overScreen = stack.some(x => x && x.el && !x.opts.sheet && x.el.querySelector(':scope > .gscreen'));
      wrap.innerHTML = `<div class="gscreen${overScreen ? ' stacked' : ''}">${html}</div>`;
    }
    markScreenChange();
    const layerHost = $('#layer');
    if (wrap.classList.contains('casino-layer') && layerHost) layerHost.classList.add('casino-open');
    layerHost.appendChild(wrap);
    syncCasinoLayerClass();
    stack.push({ el: wrap, opts, openedAt: performance.now() });
    // idea 3: slide menus and pages in (skip slide-in on instant screen-to-screen swaps so the map doesn't flash through)
    if (!opts.fight && !opts.instant) { wrap.classList.add('pv-pre'); requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.remove('pv-pre'))); }
    if (typeof bumpCoverGen === 'function') bumpCoverGen();
    hydrate(wrap);
    if (opts.onOpen) opts.onOpen(wrap);
    closeEnvPopover();
    refreshBagBar();
    if (typeof syncEnv === 'function') syncEnv();
    return wrap;
  }
  function closeTop(closeOpts) {
    const top = stack[stack.length - 1];
    if (!top) return false;
    return closeLayerEl(top.el, closeOpts);
  }
  function closeAll() { while (stack.length) closeTop(); }
  window.onNativeBack = function () {
    if (tutorialEl) { endTutorial('skipped'); return true; }   // pt724u: Back skips Robot Lady's tour
    // An Exchange sell-quantity pop-up (or the casino's bag-full pop-up) is open: Back closes only that pop-up, the screen under it stays.
    const popup = document.getElementById('xch-modal') || document.getElementById('cas-full-modal');
    if (popup) { if (typeof popup._dismiss === 'function') popup._dismiss(); else popup.remove(); return true; }
    if (loginEl && stack.length && stack[stack.length - 1].el === loginEl) return false; // let Android leave the app from the title screen
    if (stack.length && stack[stack.length - 1].opts.locked) return true;            // starter picker: a choice is required
    if (fight && !fight.over && stack.length && stack[stack.length - 1].opts.fight) {
      if (fight.mode === 'menu' || fight.mode === 'items' || fight.mode === 'float') setMode('target'); else toast('Use Flee to leave the fight');
      return true;
    }
    return closeTop();
  };
  function refreshBagBar() {
    const top = stack[stack.length - 1];
    const onMap = !top;
    const allowed = onMap ? gameStarted : !!top.opts.bags;
    $('#bag-bar').classList.toggle('hidden', !allowed);
    $('#bag-bar').classList.toggle('in-screen', !onMap);
  }
  function header(icon, title, sub, right = '', grad = '') {
    return `<div class="sub-header"><div class="sub-title-group">${icon ? `<div class="sub-badge-dot" ${grad ? `style="background:${grad}"` : ''}>${icon}</div>` : ''}<div><div class="sub-title">${esc(title)}</div>${sub ? `<div class="sub-subtitle">${sub}</div>` : ''}</div></div>${right}</div>`;
  }
  const closeBtn = '<button type="button" class="close-x" data-close aria-label="Close" title="Close">✕</button>';
  function wireClose(root) { root.querySelectorAll('[data-close]').forEach(b => bindTap(b, () => closeLayerEl(root))); }
  function openConfirmModal({ title, message = '', confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false, onConfirm, swallowOpeningTap = false }) {
    const prev = document.getElementById('ws-confirm-modal');
    if (prev) prev.remove();
    const wrap = document.createElement('div');
    wrap.className = 'ws-modal-backdrop';
    wrap.id = 'ws-confirm-modal';
    wrap.innerHTML = `<div class="ws-modal-card" role="dialog" aria-modal="true">
      <div class="ws-modal-title">${esc(title)}</div>
      ${message ? `<div class="ws-modal-msg">${esc(message)}</div>` : ''}
      <div class="ws-modal-btns">
        <button type="button" class="btn-ghost" id="ws-modal-cancel">${esc(cancelLabel)}</button>
        <button type="button" class="${danger ? 'btn-danger' : 'btn-primary'}" id="ws-modal-confirm">${esc(confirmLabel)}</button>
      </div>
    </div>`;
    document.body.appendChild(wrap);
    // Opened from a bindTap button (fires on pointerup): on a touch screen the tap's follow-up click is then delivered to
    // whatever is now under the finger, i.e. this pop-up, and a click on the backdrop closed it again straight away.
    // Swallow clicks until a new press starts inside the pop-up.
    if (swallowOpeningTap) {
      let pressedInside = false;
      wrap.addEventListener('pointerdown', () => { pressedInside = true; }, true);
      wrap.addEventListener('click', ev => { if (!pressedInside) { ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation(); } }, true);
    }
    const dismiss = () => wrap.remove();
    wrap.onclick = ev => { if (ev.target === wrap) dismiss(); };
    wrap.querySelector('#ws-modal-cancel').onclick = dismiss;
    wrap.querySelector('#ws-modal-confirm').onclick = () => { dismiss(); if (onConfirm) onConfirm(); };
    return wrap;
  }
  function installHorizontalSwipe(targetEl, onPrev, onNext) {
    if (!targetEl) return;
    // Keep pointer and touch tracking separate so Android WebView firing pointercancel mid-drag
    // cannot wipe out the active touch gesture before touchend arrives.
    let pStart = null, tStart = null, lastFire = 0;
    const finish = (s, x, y) => {
      if (!s) return;
      const dx = x - s.x, dy = y - s.y, dt = Date.now() - s.t;
      if (dt < 800 && Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        const now = Date.now();
        if (now - lastFire < 120) return;
        lastFire = now;
        if (dx < 0 && onNext) onNext();
        else if (dx > 0 && onPrev) onPrev();
      }
    };
    targetEl.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      pStart = { id: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now() };
    });
    targetEl.addEventListener('pointerup', e => {
      if (!pStart || e.pointerId !== pStart.id) return;
      const s = pStart; pStart = null;
      finish(s, e.clientX, e.clientY);
    });
    targetEl.addEventListener('pointercancel', e => {
      if (pStart && e.pointerId === pStart.id) pStart = null;
    });
    targetEl.addEventListener('touchstart', e => {
      if (e.target.closest('button') || !e.touches || !e.touches[0]) return;
      const t = e.touches[0];
      tStart = { id: t.identifier, x: t.clientX, y: t.clientY, t: Date.now() };
    }, { passive: true });
    targetEl.addEventListener('touchend', e => {
      if (!tStart || !e.changedTouches) return;
      let t = null;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === tStart.id) { t = e.changedTouches[i]; break; }
      }
      if (!t) return;
      const s = tStart; tStart = null;
      finish(s, t.clientX, t.clientY);
    }, { passive: true });
    targetEl.addEventListener('touchcancel', () => { tStart = null; }, { passive: true });
  }

  // ------------------------------------------------------------------ location / heading
  let pos = null;            // {lat, lon, acc}
  let displayPos = null;
  let heading = Number(params.get('heading') || 0);
  let lastFix = null, walkAnchor = null;
  let moving = false, lastMoveAt = 0;
  let glideFrom = null, glideTo = null, glideStartT = 0, glideDurMs = 1000, fixGapEmaMs = 1000, lastFixRealT = 0;
  let fixVel = { vLat: 0, vLon: 0, speed: 0, bearing: null, t: 0 };
  let smoothedSpeed = 0, travelBearing = null, lastTickT = 0;
  let lastHeroState = { angle: 'back', flip: false, gait: 'idle', speed: 0 };
  let smoothedRelDeg = null;
  let lastLoserLineIdx = -1;
  function pickLoserLine() {
    const list = (D.LOSER_LINES && D.LOSER_LINES.length) ? D.LOSER_LINES : D.WIN_LINES;
    if (list.length <= 1) return list[0] || '';
    let idx = Math.floor(rand() * list.length);
    if (idx === lastLoserLineIdx) idx = (idx + 1 + Math.floor(rand() * (list.length - 1))) % list.length;
    lastLoserLineIdx = idx;
    return list[idx];
  }
  let vibrateCount = 0, lastSpawnVibAt = 0;
  function vibrateShort(ms = 150) {
    vibrateCount++;
    const dur = Math.max(85, Math.min(400, Number(ms) || 150));
    try {
      if (NATIVE && window.Android && typeof window.Android.vibrate === 'function') { window.Android.vibrate(dur); return true; }
      if (navigator && typeof navigator.vibrate === 'function') return !!navigator.vibrate(dur);
    } catch (e) {}
    return false;
  }
  function geoBearing(a, b) {
    const la1 = a.lat * Math.PI / 180, la2 = b.lat * Math.PI / 180;
    const dLo = (b.lon - a.lon) * Math.PI / 180;
    const y = Math.sin(dLo) * Math.cos(la2);
    const x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dLo);
    return ((Math.atan2(y, x) * 180 / Math.PI) % 360 + 360) % 360;
  }
  let gameStarted = false;
  const WALK_MILESTONE_M = 500, WALK_MILESTONE_XP = 12, WALK_PART_MILE_M = 1609;
  function awardWalkDistance(d) {
    save.journal.km = Math.round((save.journal.km + d / 1000) * 1000) / 1000;
    dailyNote('walk', { m: d });
    save.walkXpM = (save.walkXpM || 0) + d;
    let steps = 0;
    while (save.walkXpM >= WALK_MILESTONE_M) { save.walkXpM -= WALK_MILESTONE_M; steps++; }
    if (steps > 0) {
      const bonus = boostXp(steps * WALK_MILESTONE_XP);
      gainXp(bonus, { raw: true });
      updateHud();
      const distLabel = isMetricUnits() ? (steps >= 2 ? `${(steps * 0.5).toFixed(1)} km` : `${steps * WALK_MILESTONE_M} m`) : fmtDist(steps * WALK_MILESTONE_M, { preferMiles: true, smallMiDec: 2 });
      toast(`🥾 Walked ${distLabel} · +${bonus} XP`, 'good');
      persist();
    }
    const ad = activeDrone();
    if (ad && ad.mon) {
      save.walkPartM = (save.walkPartM || 0) + d;
      let earnedParts = 0;
      while (save.walkPartM >= WALK_PART_MILE_M) { save.walkPartM -= WALK_PART_MILE_M; earnedParts++; }
      if (earnedParts > 0) {
        save.journal.walkParts = (save.journal.walkParts || 0) + earnedParts;   // Buddy Walker
        const total = addSpeciesParts(ad.mon, earnedParts);
        const pc = partsColorFor(ad.mon);
        for (let i = 0; i < earnedParts; i++) showCustomOrb('parts', pc.p, pc.a);
        const sp = monByNum(ad.mon);
        const spName = sp ? sp.name : ad.name;
        const partDistLabel = isMetricUnits() ? `${(earnedParts * WALK_PART_MILE_M / 1000).toFixed(1)} km` : `${earnedParts} mi`;
        toast(`📦 Walked ${partDistLabel} with ${ad.name} · +${earnedParts} ${spName} Parts (×${total})`, 'good');
        persist();
        refreshDroneViews();
      } else {
        persistLocal();
      }
    }
  }

  function onLocation(lat, lon, acc, speed, bearing, time) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    if (window.WSRegion) WSRegion.update(lat, lon, acc);   // which country (USA / Canada) the region drones may spawn in
    const now = Date.now();
    const effAcc = acc == null ? 25 : acc;
    const p = { lat, lon, acc: effAcc };
    const first = !pos;
    const hasSpeed = speed != null && Number.isFinite(speed) && speed >= 0;
    const hasBearing = bearing != null && Number.isFinite(bearing);

    // Real-fix distance / XP / parts stay strictly on raw GPS fixes
    const goodAcc = effAcc <= 35;
    if (!walkAnchor) {
      if (goodAcc) walkAnchor = Object.assign({ t: now, mt: perfNow() }, p);
    } else if (goodAcc) {
      const wd = distM(walkAnchor, p);
      // Fix #17: time between fixes comes from the steady (monotonic) clock, and the phone-reported speed can only
      // make it stricter: a GPS/spoofer saying "speed 0" while the fixes move fast no longer earns walking XP.
      const monoT = perfNow();
      const wdt = Math.max(0.5, (monoT - (walkAnchor.mt != null ? walkAnchor.mt : monoT - (now - walkAnchor.t))) / 1000);
      const calcV = wd / wdt;
      // Measured speed only counts with a few seconds of baseline (GPS wobble), with 50% slack for jumpy fixes.
      const wv = hasSpeed ? (wdt >= 3 ? Math.max(speed, calcV / 1.5) : speed) : calcV;
      const minStep = Math.max(4, Math.min(18, effAcc * 0.5));
      if (wd >= minStep && wd < 200 && wv <= D.WALK_MAX_MPS) {
        walkAnchor = Object.assign({ t: now, mt: monoT }, p);
        awardWalkDistance(wd);
      } else if (wd >= 200 || wv > D.WALK_MAX_MPS) {
        walkAnchor = Object.assign({ t: now, mt: monoT }, p);
      }
    }

    // Visual movement + accuracy jitter filter + smooth glide + light dead reckoning
    let acceptVisualMove = first;
    let instSpeed = hasSpeed ? speed : 0;
    let brg = hasBearing ? ((bearing % 360) + 360) % 360 : null;
    if (lastFix) {
      const d = distM(lastFix, p);
      const dt = Math.max(0.25, (now - lastFix.t) / 1000);
      const calcV = d / dt;
      if (!hasSpeed) instSpeed = calcV;
      // Accuracy-aware deadband: filter standing-still GPS wobble
      const jitterGate = Math.max(2.2, Math.min(12, effAcc * 0.42));
      const realMotion = (hasSpeed && speed >= 0.45 && effAcc <= 45 && d >= 0.4) || (d >= jitterGate && effAcc <= 45);
      const teleport = d > 1500;
      if (teleport || realMotion) {
        acceptVisualMove = true;
        if (d >= 1.2 && brg == null) brg = geoBearing(lastFix, p);
        const capSpeed = clamp(instSpeed, 0, Math.max(D.WALK_MAX_MPS * 2, 12));
        if (capSpeed >= 0.45 && !teleport) {
          moving = true; lastMoveAt = now;
          smoothedSpeed = smoothedSpeed > 0.1 ? (smoothedSpeed * 0.35 + capSpeed * 0.65) : capSpeed;
        }
        if (brg != null && (capSpeed >= 0.45 || d >= 1.5)) {
          travelBearing = brg;
          if (!heading) heading = brg;
        }
        if (!teleport && capSpeed >= 0.5 && effAcc <= 35 && travelBearing != null) {
          const rad = travelBearing * Math.PI / 180;
          const mPerLon = 111320 * Math.max(0.15, Math.cos(p.lat * Math.PI / 180));
          const drSpd = Math.min(capSpeed, 12);
          fixVel = {
            vLat: (drSpd * Math.cos(rad)) / 111320,
            vLon: (drSpd * Math.sin(rad)) / mPerLon,
            speed: drSpd, bearing: travelBearing, t: now
          };
        } else {
          fixVel = { vLat: 0, vLon: 0, speed: 0, bearing: travelBearing, t: now };
        }
      } else {
        // Jitter while stationary: keep glide target steady & bleed off speed
        smoothedSpeed *= 0.35;
        if (smoothedSpeed < 0.2) smoothedSpeed = 0;
        fixVel = { vLat: 0, vLon: 0, speed: 0, bearing: travelBearing, t: now };
      }
    } else if (hasSpeed && speed >= 0.45) {
      moving = true; lastMoveAt = now;
      smoothedSpeed = clamp(speed, 0, 12);
      if (brg != null) travelBearing = brg;
    }

    if (acceptVisualMove) {
      if (lastFixRealT > 0) {
        const rawGap = clamp(now - lastFixRealT, 250, 4000);
        fixGapEmaMs = fixGapEmaMs * 0.55 + rawGap * 0.45;
      }
      lastFixRealT = now;
      const fromPt = displayPos ? { lat: displayPos.lat, lon: displayPos.lon } : { lat: p.lat, lon: p.lon };
      if (distM(fromPt, p) > 1500) {
        glideFrom = { lat: p.lat, lon: p.lon };
        glideTo = { lat: p.lat, lon: p.lon };
        glideDurMs = 1;
        displayPos = { lat: p.lat, lon: p.lon };
      } else {
        glideFrom = fromPt;
        glideTo = { lat: p.lat, lon: p.lon };
        glideStartT = now;
        glideDurMs = clamp(fixGapEmaMs, 350, 2600);
      }
      lastFix = Object.assign({ t: now }, p);
      pos = p;
      if (first) onFirstFix();
      else onMoved();
    } else if (!pos) {
      pos = p;
      lastFix = Object.assign({ t: now }, p);
      onFirstFix();
    }
  }
  window.onNativeLocation = (lat, lon, acc, speed, bearing, time) => onLocation(lat, lon, acc, speed, bearing, time);
  window.onNativeHeading = deg => { heading = deg; };
  window.onNativePermission = ok => { if (ok) { hidePermission(); } else showPermission(true); };
  window.onNativeProvider = on => { if (!on) setBanner('Turn on Location (GPS) to play'); };
  window.onNativeReady = granted => { if (!granted && gameStarted) showPermission(false); };
  window.onNativeResume = () => { try { spiritVideoResume(); } catch (e) { } try { cosmicResume(); } catch (e) { } if (map) map.resize(); if (window.WhoopRadio) window.WhoopRadio.nativeResume(); if (window.WhoopSfx && WhoopSfx.wake) WhoopSfx.wake(); };

  function startBrowserGeo() {
    const mock = params.get('mock');
    if (mock) {
      const [la, lo] = mock.split(',').map(Number);
      setTimeout(() => onLocation(la, lo, 8, params.get('speed') ? Number(params.get('speed')) : 0, null, Date.now()), 50);
      const mSpd = params.get('speed') ? Number(params.get('speed')) : 0;
      if (params.get('walk') === '1') { moving = true; smoothedSpeed = Math.max(mSpd, 1.3); lastMoveAt = Date.now() + 1e9; }
      else if (mSpd >= 0.45) { moving = true; smoothedSpeed = mSpd; lastMoveAt = Date.now() + 1e9; }
      return;
    }
    if (!navigator.geolocation) { setBanner('No GPS available'); return; }
    navigator.geolocation.watchPosition(
      p => onLocation(p.coords.latitude, p.coords.longitude, p.coords.accuracy, p.coords.speed, p.coords.heading, p.timestamp),
      () => showPermission(true), { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
    window.addEventListener('deviceorientationabsolute', e => { if (e.alpha != null) heading = (360 - e.alpha) % 360; });
  }
  function startLocation() {
    if (NATIVE) {
      if (window.Android.hasLocationPermission()) { window.Android.startLocation(); }
      else showPermission(false);
    } else startBrowserGeo();
    setBanner('Finding your location…');
  }
  function setBanner(text) {
    const b = $('#status-banner');
    b.textContent = text || '';
    b.classList.toggle('hidden', !text);
  }
  let permEl = null;
  function showPermission(denied) {
    if (permEl) return;
    permEl = openLayer(`
      <div class="login-stage" style="justify-content:center;gap:18px;">
        <div style="font-size:44px;">📍</div>
        <div class="big-title" style="text-align:center;">Whoop Scout needs your location</div>
        <div class="muted" style="text-align:center;max-width:300px;line-height:1.4;">Your real walk moves your pilot on the map. Location is only used while the game is open (no background tracking).</div>
        ${denied ? '<div class="muted" style="color:#B45309;text-align:center;">Permission was denied. You can also enable it in Android Settings → Apps → Whoop Scout.</div>' : ''}
        <button class="btn-primary" id="perm-btn" style="width:80%;">Allow location</button>
      </div>`, { onClose: () => { permEl = null; } });
    $('#perm-btn', permEl).onclick = () => { if (NATIVE) window.Android.requestLocationPermission(); else startBrowserGeo(); };
  }
  function hidePermission() { if (permEl) { const idx = stack.findIndex(s => s.el === permEl); if (idx >= 0) { stack[idx].el.remove(); stack.splice(idx, 1); } permEl = null; refreshBagBar(); } }

  // ------------------------------------------------------------------ map
  let map = null, mapReady = false;
  const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
  async function initMap() {
    if (!window.maplibregl || !hasWebGL()) { mapFallback('This phone\'s WebView has no WebGL — the 3D map can\'t start. Spots still work below.'); return; }
    let style;
    try {
      const res = await fetch(STYLE_URL);
      style = await res.json();
    } catch (e) { mapFallback('Map needs internet (online-only). Check your connection.'); return; }
    // Quiet walking screen: drop every symbol layer (street names, place labels, POI icons).
    style.layers = style.layers.filter(l => l.type !== 'symbol');
    style.sky = { 'sky-color': '#9AD7FF', 'horizon-color': '#EAF6FF', 'fog-color': '#EAF6FF', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.85 };
    try {
      const camZoom0 = savedCamZoom();
      map = new maplibregl.Map({
        container: 'map', style,
        center: [pos.lon, pos.lat], zoom: camZoom0, pitch: pitchForZoom(camZoom0), minPitch: PITCH_MIN, maxPitch: PITCH_MAX, bearing: heading || 0,
        attributionControl: false, dragPan: false, dragRotate: false, touchPitch: false, keyboard: false,
        // CA-55: no world copies. With them on, MapLibre's marker smart-wrap parks far/off-screen markers at a stuck
        // screen spot (often up in the sky) instead of where project() says; markers must sit exactly on the ground.
        renderWorldCopies: false,
        doubleClickZoom: false, boxZoom: false, minZoom: ZMIN, maxZoom: ZMAX, fadeDuration: 0, preserveDrawingBuffer: true,   // idea 12: lets the map-style crossfade snapshot the previous look
        // t489: the map draws at most 2x pixels (min(devicePixelRatio, 2)) to save GPU/battery on 3x phones.
        // ?mapdpr=N overrides the cap for tests (e.g. ?mapdpr=3 for native sharpness on a 3x phone).
        pixelRatio: Math.min(window.devicePixelRatio || 1, Number(params.get('mapdpr')) > 0 ? Number(params.get('mapdpr')) : 2)
      });
    } catch (e) {
      // WebGL context refused / MapLibre failed to start (old or buggy GPU driver): keep the game alive with the spot list.
      map = null;
      mapFallback('The 3D map couldn\'t start on this device (' + esc(String(e && e.message || e).slice(0, 80)) + '). Spots still work below.');
      return;
    }
    // Pinch zooms around the hero (screen centre of the padded view); two-finger twist rotates. Tilt follows zoom
    // (CA-54: closer = lower, over-the-shoulder; farther = more top-down), see pitchForZoom().
    // (installDragRotate handles one-finger rotate, pinch-zoom/twist and wheel zoom itself.)
    map.touchZoomRotate.disable();
    map.scrollZoom.disable();
    // Legally required credit, kept tiny: a faint compact (i) in the corner that expands on tap.
    map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a>' }), 'bottom-right');
    installDragRotate();
    applyPadding();
    window.addEventListener('resize', () => { applyPadding(); map.resize(); });
    map.on('load', () => {
      mapReady = true;
      map.addSource('ring', { type: 'geojson', data: ringGeo() });
      map.addLayer({ id: 'ring-fill', type: 'fill', source: 'ring', paint: { 'fill-color': '#0EA5E9', 'fill-opacity': 0.12 } });
      map.addLayer({ id: 'ring-line', type: 'line', source: 'ring', paint: { 'line-color': '#0EA5E9', 'line-width': 3, 'line-opacity': 0.7, 'line-dasharray': [2, 1.5] } });
      syncEnv(true);
      renderSpots(); renderSpawns();
      map.on('zoom', updateMapPerspective);
      map.on('move', updateMapPerspective);
      cwInit();
      map.on('pitch', updateMapPerspective);
      map.on('moveend', spotVisibleSpawns);
      map.on('zoomend', spotVisibleSpawns);
      const attrib = document.querySelector('.maplibregl-ctrl-attrib');
      if (attrib) attrib.classList.remove('maplibregl-compact-show');
    });
    map.on('error', e => console.warn('map error', e && e.error && e.error.message));
  }
  function hasWebGL() {
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  }
  function applyPadding() { if (map) map.setPadding({ top: Math.round(window.innerHeight * 0.42), bottom: 0, left: 0, right: 0 }); }
  function mapFallback(msg) {
    $('#map-fallback').classList.remove('hidden');
    $('#map-fallback').innerHTML = `<div class="card" style="max-width:320px">${esc(msg)}<div class="muted" style="margin-top:8px;">Tap the 🎯 list to play nearby spots.</div></div>`;
  }
  function ringGeo() {
    const pts = [];
    const c = pos || { lat: 0, lon: 0 };
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const p = offsetLL(c.lat, c.lon, Math.cos(a) * D.REACH_M, Math.sin(a) * D.REACH_M);
      pts.push([p.lon, p.lat]);
    }
    return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [pts] } };
  }

  // camera + hero animation loop
  let shownBearing = 0, heroFrame = 0, lastFrameAt = 0, cameraBusy = false, camEaseLast = 0;
  // Map gestures, all handled here (MapLibre's own touch zoom/rotate is off):
  //  - one finger drag  -> rotate around the hero (Pokemon GO style); taps still reach markers
  //  - two fingers      -> pinch zooms, twist rotates (tilt follows zoom)
  //  - double-tap, hold the second tap and slide -> zoom (Pokemon GO style): slide down = closer, slide up = farther
  //  - mouse wheel      -> zoom (desktop preview)
  // Why custom: the camera follows the hero every frame with jumpTo(), and MapLibre's jumpTo() calls stop(),
  // which resets its built-in touch handlers mid-gesture — that's what killed pinch-zoom in v0.2/v0.3.
  let dragInfo = null, lastDragEnd = 0, pinch = null;
  const ZMIN = 16, ZMAX = 19.3;
  // CA-54 camera zoom = distance + tilt together. 17.4 / 62 deg is the classic view (unchanged); zooming in lowers
  // the camera toward the horizon (over the shoulder, never first person), zooming out tips it toward top-down
  // (but never flat). One curve so pinch, wheel and the double-tap slide all agree.
  const Z_DEFAULT = 17.4, PITCH_DEFAULT = 62, PITCH_MIN = 30, PITCH_MAX = 76;
  function pitchForZoom(z) {
    z = clamp(z, ZMIN, ZMAX);
    if (z <= Z_DEFAULT) return PITCH_DEFAULT - (Z_DEFAULT - z) / (Z_DEFAULT - ZMIN) * (PITCH_DEFAULT - PITCH_MIN);
    const u = (z - Z_DEFAULT) / (ZMAX - Z_DEFAULT);
    return PITCH_DEFAULT + (1 - (1 - u) * (1 - u)) * (PITCH_MAX - PITCH_DEFAULT);
  }
  function setCamZoom(z) {
    if (!map) return;
    z = clamp(z, ZMIN, ZMAX);
    map.jumpTo({ zoom: z, pitch: pitchForZoom(z) });
  }
  const CAM_ZOOM_KEY = 'ws_camZoom';
  function savedCamZoom() {
    const q = Number(params.get('camzoom'));
    if (params.has('camzoom') && Number.isFinite(q)) return clamp(q, ZMIN, ZMAX);
    try { const v = Number(localStorage.getItem(CAM_ZOOM_KEY)); if (localStorage.getItem(CAM_ZOOM_KEY) != null && Number.isFinite(v)) return clamp(v, ZMIN, ZMAX); } catch (e) { }
    return Z_DEFAULT;
  }
  let camZoomSaveT = 0;
  function persistCamZoom() {
    clearTimeout(camZoomSaveT);
    camZoomSaveT = setTimeout(() => { try { if (map) localStorage.setItem(CAM_ZOOM_KEY, map.getZoom().toFixed(3)); } catch (e) { } }, 300);
  }
  // Hero + map pieces grow when you zoom in. At or below the classic zoom the old sizes are kept exactly.
  const oldZoomK = z => clamp(1 + (z - Z_DEFAULT) * 0.12, 0.8, 1.24);
  function zoomInBoost(z) { return z > Z_DEFAULT ? (1 + (z - Z_DEFAULT) * 0.30) / oldZoomK(z) : 1; }
  function heroZoomK(z) { return z > Z_DEFAULT ? 1 + (z - Z_DEFAULT) * 0.36 : clamp(1 - (Z_DEFAULT - z) * 0.14, 0.78, 1); }
  // Double-tap-hold-slide zoom: the first tap must be short and still; the second press must come soon and nearby.
  const DTZ_GAP_MS = 320, DTZ_TAP_MS = 280, DTZ_NEAR_PX = 60, DTZ_START_PX = 8, DTZ_PER_PX = 0.011;
  let lastTap = null, dtZoom = null;
  function installDragRotate() {
    const root = $('#map');
    const pts = new Map();
    const two = () => { const v = [...pts.values()]; return [v[0], v[1]]; };
    const startPinch = () => {
      const [a, b] = two();
      pinch = { d0: Math.max(10, Math.hypot(b.x - a.x, b.y - a.y)), a0: Math.atan2(b.y - a.y, b.x - a.x), z0: map.getZoom(), b0: map.getBearing(), rot: false, off: 0 };
    };
    root.addEventListener('pointerdown', e => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const now = e.timeStamp || performance.now();   // event time, so a janky frame can't break a real double-tap
      if (pts.size === 1) {
        if (lastTap && now - lastTap.t < DTZ_GAP_MS && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < DTZ_NEAR_PX && !cameraBusy) {
          // second press of a double-tap: holding + sliding zooms (no spin). A plain quick double-tap does nothing new.
          dtZoom = { id: e.pointerId, y0: e.clientY, z0: map.getZoom(), on: false };
          dragInfo = null;
        } else {
          dtZoom = null;
          dragInfo = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, t0: now, x0: e.clientX, y0: e.clientY };
        }
        lastTap = null;
      }
      else { const wasGesturing = (dragInfo && dragInfo.moved >= 6) || (dtZoom && dtZoom.on); dragInfo = null; dtZoom = null; lastTap = null; if (pts.size === 2 && !cameraBusy) startPinch(); else if (wasGesturing) cwStopped(); }
    }, true);
    root.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (cameraBusy) return;
      if (pinch && pts.size >= 2) {
        const [a, b] = two();
        const d = Math.max(10, Math.hypot(b.x - a.x, b.y - a.y));
        let tw = (Math.atan2(b.y - a.y, b.x - a.x) - pinch.a0) * 180 / Math.PI;
        while (tw > 180) tw -= 360; while (tw < -180) tw += 360;
        setCamZoom(pinch.z0 + Math.log2(d / pinch.d0));
        // A little twist dead-zone so a plain pinch doesn't wobble the bearing.
        if (!pinch.rot && Math.abs(tw) > 10) { pinch.rot = true; pinch.off = tw; }
        if (pinch.rot) map.setBearing(pinch.b0 - (tw - pinch.off));
        lastDragEnd = Date.now();
        cwMoving();
        return;
      }
      if (dtZoom && e.pointerId === dtZoom.id) {
        const dy = e.clientY - dtZoom.y0;
        if (!dtZoom.on && Math.abs(dy) > DTZ_START_PX) { dtZoom.on = true; dtZoom.y0 = e.clientY; return; }
        if (dtZoom.on) { setCamZoom(dtZoom.z0 + dy * DTZ_PER_PX); lastDragEnd = Date.now(); cwMoving(); }
        return;
      }
      if (!dragInfo || e.pointerId !== dragInfo.id) return;
      const dx = e.clientX - dragInfo.x, dy = e.clientY - dragInfo.y;
      dragInfo.x = e.clientX; dragInfo.y = e.clientY;
      dragInfo.moved += Math.abs(dx) + Math.abs(dy);
      if (dragInfo.moved < 6) return;
      // drag direction relative to the hero decides spin direction (like turning a wheel)
      const heroY = window.innerHeight * 0.71;
      const vert = (e.clientX < window.innerWidth / 2 ? -1 : 1) * dy;
      const horiz = (e.clientY < heroY ? 1 : -1) * dx;
      map.setBearing(map.getBearing() - (horiz + vert) * 0.32);
      cwMoving();
    }, true);
    const end = e => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pinch && pts.size < 2) { pinch = null; lastDragEnd = Date.now(); persistCamZoom(); cwStopped(); }
      if (dtZoom && e.pointerId === dtZoom.id) { if (dtZoom.on) { lastDragEnd = Date.now(); persistCamZoom(); cwStopped(); } dtZoom = null; }
      if (dragInfo && e.pointerId === dragInfo.id) {
        if (dragInfo.moved >= 6) cwStopped();
        if (dragInfo.moved > 10) lastDragEnd = Date.now();
        // remember a short, still tap so a quick second press can start the double-tap slide zoom
        const still = Math.hypot(e.clientX - dragInfo.x0, e.clientY - dragInfo.y0) < 12 && dragInfo.moved < 12;
        const upAt = e.timeStamp || performance.now();
        lastTap = (e.type === 'pointerup' && still && upAt - dragInfo.t0 < DTZ_TAP_MS) ? { t: upAt, x: e.clientX, y: e.clientY } : null;
        dragInfo = null;
      }
    };
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', end, true);
    root.addEventListener('wheel', e => {
      e.preventDefault();
      if (!cameraBusy) { setCamZoom(map.getZoom() - e.deltaY * 0.0025); persistCamZoom(); cwMoving(); cwStopped(); }
    }, { passive: false });
  }
  const justDragged = () => Date.now() - lastDragEnd < 250;

  // Encounter entry: quick zoom into the tapped target, fade veil, then the place/fight screen.
  let entering = false, whiteoutResetTimer = null;
  function enterTarget(lat, lon, open, opts = {}) {
    if (entering) return;
    if (!map || !mapReady) { open(); return; }
    entering = true; cameraBusy = true;
    if (whiteoutResetTimer) { clearTimeout(whiteoutResetTimer); whiteoutResetTimer = null; }
    const k = SLOWMO, zoom0 = map.getZoom();
    map.easeTo({ center: [lon, lat], zoom: Math.min(ZMAX, zoom0 + 1.8), duration: 560 * k, easing: t => t * t * (3 - 2 * t) });
    const wf = $('#whiteout');
    wf.style.background = opts.color || '';
    wf.style.transition = `opacity ${300 * k}ms ease-in ${280 * k}ms`;
    wf.classList.add('on');
    setTimeout(() => {
      map.stop();
      map.jumpTo({ center: [displayPos.lon, displayPos.lat], zoom: zoom0, pitch: pitchForZoom(zoom0) });
      cameraBusy = false;
      updateMapPerspective();
      try { open(); } catch (e) { console.warn(e); }
      wf.style.transition = `opacity ${280 * k}ms ease-out`;
      wf.classList.remove('on');
      entering = false;
      if (opts.color) whiteoutResetTimer = setTimeout(() => { if (!entering) wf.style.background = ''; whiteoutResetTimer = null; }, Math.round(320 * k));
    }, 620 * k);
  }

  // ---- t488 perf helpers (no visual change)
  const RECENTRE_EPS_DEG = 9e-7;   // ~0.1 m
  const styleCache = new WeakMap();
  function setStyleIfChanged(el, prop, val) {
    if (!el) return;
    let c = styleCache.get(el);
    if (!c) { c = {}; styleCache.set(el, c); }
    if (c[prop] === val && el.style[prop] === val) return;
    c[prop] = val; el.style[prop] = val;
  }
  // True only when something opaque hides the whole map: the screensaver, or a full screen (not a sheet) whose own
  // background is fully opaque and whose fade-in has finished. Re-checked at most every 200 ms or on any screen change.
  var owCoveredShown = false;
  var coverCheckAt = -1e9, coverCheckGen = -1, coverCached = false, coverGen = 0;   // var: openLayer may run first
  function bumpCoverGen() { coverGen = (coverGen || 0) + 1; }
  function opaqueBackground(cs) {
    const col = cs.backgroundColor || '';
    const m = col.match(/rgba?\(([^)]+)\)/);
    const colorOpaque = m ? (m[1].split(',').length < 4 || Number(m[1].split(',')[3]) >= 1) : false;
    const img = cs.backgroundImage || 'none';
    if (img !== 'none') {
      if (!/^linear-gradient\(/.test(img) || /url\(/.test(img)) return colorOpaque;
      const alphas = (img.match(/rgba\([^)]+\)/g) || []).map(x => Number(x.slice(5, -1).split(',')[3]));
      if (/transparent/.test(img) || alphas.some(a => !(a >= 1))) return colorOpaque;
      return true;
    }
    return colorOpaque;
  }
  function computeCovered(nowMs) {
    const ss = document.getElementById('screensaver');
    if (ss && !ss.classList.contains('hidden')) return true;
    for (let i = stack.length - 1; i >= 0; i--) {
      const it = stack[i];
      if (!it || !it.el || it.opts.sheet) continue;
      const g = it.el.querySelector(':scope > .gscreen');
      if (!g || !g.isConnected) continue;
      if (nowMs - (it.openedAt || 0) < 450) continue;            // still fading in: map shows through
      const cs = getComputedStyle(g);
      if (cs.display === 'none' || cs.visibility !== 'visible' || Number(cs.opacity) < 1) continue;
      if (cs.position !== 'absolute' && cs.position !== 'fixed') continue;
      const r = g.getBoundingClientRect();
      if (r.left > 0.5 || r.top > 0.5 || r.right < window.innerWidth - 0.5 || r.bottom < window.innerHeight - 0.5) continue;
      if (opaqueBackground(cs)) return true;
    }
    return false;
  }
  function overworldCovered(t) {
    if (params.get('perfcover') === '0') return false;
    const nowMs = performance.now();
    if (coverCheckGen !== coverGen || nowMs - coverCheckAt > 200) {
      coverCheckGen = coverGen; coverCheckAt = nowMs;
      try { coverCached = computeCovered(nowMs); } catch (e) { coverCached = false; }
    }
    return coverCached;
  }
  function tick(t) {
    requestAnimationFrame(tick);
    if (!pos) return;
    const now = Date.now();
    const dtSec = lastTickT ? clamp((t - lastTickT) / 1000, 0.001, 0.1) : 0.016;
    lastTickT = t;

    let targetPos = pos;
    if (glideFrom && glideTo) {
      const u = clamp((now - glideStartT) / Math.max(1, glideDurMs), 0, 1);
      let drSec = 0;
      if (u >= 1 && fixVel.speed >= 0.5 && (now - fixVel.t) < 2800) {
        const overSec = Math.max(0, (now - (glideStartT + glideDurMs)) / 1000);
        // Capped light dead reckoning: smoothly tapers off so it never overshoots far
        drSec = 1.2 * (1 - Math.exp(-overSec / 0.85));
      }
      targetPos = {
        lat: glideFrom.lat + (glideTo.lat - glideFrom.lat) * u + fixVel.vLat * drSec,
        lon: glideFrom.lon + (glideTo.lon - glideFrom.lon) * u + fixVel.vLon * drSec
      };
    }

    if (!displayPos || distM(displayPos, targetPos) > 1500) {
      displayPos = { lat: targetPos.lat, lon: targetPos.lon };
    } else {
      const blend = 1 - Math.exp(-14 * dtSec);
      displayPos.lat += (targetPos.lat - displayPos.lat) * blend;
      displayPos.lon += (targetPos.lon - displayPos.lon) * blend;
    }

    if (map) shownBearing = map.getBearing();
    setStyleIfChanged($('#compass-needle'), 'transform', `rotate(${-shownBearing}deg)`);
    // t488 perf: while an opaque full screen (menu/fight) or the screensaver hides the map, skip the per-frame camera
    // work. displayPos keeps updating above, so the first uncovered frame snaps the map to exactly where it would be.
    // Audit perf: while an opaque screen covers the map, pause the looping marker animations (hover, snowman bob,
    // twinkles). They're invisible then, but still cost a style pass every frame. They pick up again when uncovered.
    const owCovered = !!map && overworldCovered(t);
    if (owCovered !== owCoveredShown) { owCoveredShown = owCovered; const mEl = document.getElementById('map'); if (mEl) mEl.classList.toggle('ow-covered', owCovered); }
    if (map && !owCovered) {
      // t488 perf: re-centre only when the camera is actually off (~0.1 m); an unchanged jumpTo still forced a full
      // map redraw plus move/moveend handlers on every frame.
      if (!cameraBusy) {
        const c = map.getCenter();
        if (Math.abs(c.lat - displayPos.lat) > RECENTRE_EPS_DEG || Math.abs(c.lng - displayPos.lon) > RECENTRE_EPS_DEG) {
          // idea 1: ease the follow camera toward the pilot (tau 0.55 s) so it starts and stops smoothly
          const nowE = performance.now();
          const dtE = camEaseLast ? Math.min(0.1, (nowE - camEaseLast) / 1000) : 0.016; camEaseLast = nowE;
          const kE = 1 - Math.exp(-dtE / 0.55);
          let la = c.lat + (displayPos.lat - c.lat) * kE, lo = c.lng + (displayPos.lon - c.lng) * kE;
          if (Math.abs(displayPos.lat - la) < RECENTRE_EPS_DEG && Math.abs(displayPos.lon - lo) < RECENTRE_EPS_DEG) { la = displayPos.lat; lo = displayPos.lon; }
          map.jumpTo({ center: [lo, la] });
        }
      }
      const pt = map.project([displayPos.lon, displayPos.lat]);
      const hero = $('#hero');
      const px = pt.x + 'px', py = pt.y + 'px';
      // CA-55: during the encounter fly-in the camera can pass the pilot; then project() mirrors the pilot into the sky.
      const heroSeen = skyVis(camSky(), displayPos.lon, displayPos.lat) > 0;
      setStyleIfChanged(hero, 'visibility', heroSeen ? '' : 'hidden');
      setStyleIfChanged(hero, 'left', px); setStyleIfChanged(hero, 'top', py);
      // CA-54: the pilot grows when zoomed in and shrinks a little zoomed out (scaled around the feet)
      const hk = heroZoomK(map.getZoom()), hkOn = Math.abs(hk - 1) > 0.002;
      setStyleIfChanged(hero, 'transform', hkOn ? `translate(-50%, -82%) scale(${hk.toFixed(3)})` : '');
      setStyleIfChanged(hero, 'transformOrigin', hkOn ? '50% 82%' : '');
      const bfx = $('#beacon-fx');
      if (bfx) {
        setStyleIfChanged(bfx, 'left', px); setStyleIfChanged(bfx, 'top', py);
        setStyleIfChanged(bfx, 'transform', hkOn ? `translate(-50%, -62%) scale(${hk.toFixed(3)})` : '');
        setStyleIfChanged(bfx, 'transformOrigin', hkOn ? '50% 62%' : '');
        setStyleIfChanged(bfx, 'visibility', heroSeen ? '' : 'hidden');
      }
      if (mapReady) maybeUpdateSpawnScales();
    } else if (!map) {
      const hero = $('#hero');
      const fxX = (window.innerWidth / 2) + 'px', fxY = (window.innerHeight * 0.72) + 'px';
      setStyleIfChanged(hero, 'left', fxX); setStyleIfChanged(hero, 'top', fxY);
      const bfx = $('#beacon-fx');
      if (bfx) { setStyleIfChanged(bfx, 'left', fxX); setStyleIfChanged(bfx, 'top', fxY); }
    }

    if (now - lastMoveAt > 2400) {
      moving = false;
      smoothedSpeed *= Math.exp(-4.5 * dtSec);
      if (smoothedSpeed < 0.15) smoothedSpeed = 0;
    }
    const gait = (!moving || smoothedSpeed < 0.45) ? 'idle' : (smoothedSpeed >= 2.2) ? 'run' : 'walk';
    const pilotFacing = (travelBearing != null && gait !== 'idle') ? travelBearing : heading;
    const targetRelDeg = ((pilotFacing - shownBearing) % 360 + 360) % 360;
    let orbitLerping = false;
    if (smoothedRelDeg == null || !Number.isFinite(smoothedRelDeg)) {
      smoothedRelDeg = targetRelDeg;
    } else {
      let angDelta = ((targetRelDeg - smoothedRelDeg + 540) % 360) - 180;
      if (Math.abs(angDelta) < 0.35) {
        smoothedRelDeg = targetRelDeg;
      } else {
        const angStep = angDelta * (1 - Math.exp(-16 * dtSec));
        smoothedRelDeg = ((smoothedRelDeg + angStep) % 360 + 360) % 360;
        orbitLerping = true;
      }
    }
    const overworldHidden = document.hidden || !!fight || (stack && stack.length > 0);
    lastHeroState = { gait, speed: smoothedSpeed, relDeg: smoothedRelDeg };

    if (!overworldHidden) {
      const cadenceMs = gait === 'run'
        ? clamp(95 - smoothedSpeed * 6, 58, 88)
        : gait === 'walk'
          ? clamp(155 - smoothedSpeed * 22, 95, 150)
          : 550;
      const frameDue = (t - lastFrameAt > cadenceMs);
      if (frameDue) {
        lastFrameAt = t;
        heroFrame = gait === 'idle' ? (heroFrame === 2 ? 5 : 2) : (heroFrame + 1) % 6;
        const c = $('#hero'), ctx = c.getContext('2d');
        if (ctx) {
          const dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 2));
          const px = Math.round(96 * dpr);
          if (c.width !== px || c.height !== px) { c.width = px; c.height = px; }
          ctx.save();
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, 96, 96);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          S.drawHeroWalkFrame(ctx, 48, 64, 76, heroFrame, save.gear, save.avatar, () => { lastFrameAt = 0; }, {
            angle: 'front', flip: false, gait, speedMps: smoothedSpeed
          });
          ctx.restore();
        }
      }
    }
    checkBeaconExpiry(now);
    checkStickTimeExpiry(now);
    drawBeaconFx(t, now, overworldHidden);
  }

  // ------------------------------------------------------------------ POIs (Overpass + deterministic fallback)
  let spots = [];
  let spotsCenter = null, spotsTileKey = null, fetchingSpots = false;
  let appliedStoreDay = null;  // t440u: merch designation follows the local calendar day
  const markers = new Map();
  const CACHE_KEY = 'whoopscout.tilecache.v4';
  // t488: cached map tiles expire after 6 h but were never deleted, so phone storage (shared with the local save) slowly
  // filled up. At startup drop expired/unreadable entries and keep only the newest 150 (a fresh one is re-fetched if needed).
  const TILE_CACHE_TTL_MS = 6 * 3600000, TILE_CACHE_KEEP = 150;
  function pruneTileCache() {
    try {
      const pre = CACHE_KEY + '.', now = Date.now(), live = [], drop = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || k.indexOf(pre) !== 0) continue;
        let t = 0;
        try { const raw = localStorage.getItem(k) || ''; const m = raw.match(/^\{"t":(\d+)/); t = m ? Number(m[1]) : Number((JSON.parse(raw) || {}).t) || 0; } catch (e) { t = 0; }
        if (!t || now - t >= TILE_CACHE_TTL_MS) drop.push(k); else live.push({ k, t });
      }
      live.sort((x, y) => y.t - x.t);
      for (const e of live.slice(TILE_CACHE_KEEP)) drop.push(e.k);
      for (const k of drop) localStorage.removeItem(k);
      return { removed: drop.length, kept: Math.min(live.length, TILE_CACHE_KEEP) };
    } catch (e) { return { removed: 0, kept: 0, error: String(e) }; }
  }
  const tileCachePruneResult = pruneTileCache();
  const SPOT_TILE_LAT = 0.006;   // ~670 m fixed world tile (3x3 = ~2 km coverage)
  const SPOT_TILE_LON = 0.008;
  const tileMemCache = new Map();
  // Audit fix: keep only the most recent tiles in memory (the 3x3 around the pilot is 9); older ones reload from localStorage.
  const TILE_MEM_MAX = 48;
  const tileMemPut = (k, v) => { tileMemCache.delete(k); tileMemCache.set(k, v); while (tileMemCache.size > TILE_MEM_MAX) tileMemCache.delete(tileMemCache.keys().next().value); };
  const spotTileOf = (lat, lon) => ({ tx: Math.floor(lon / SPOT_TILE_LON), ty: Math.floor(lat / SPOT_TILE_LAT) });
  const tileKey = (tx, ty) => `${tx}:${ty}`;
  const isGymTile = (tx, ty) => ((((tx + 2 * ty) % 5) + 5) % 5) === 0;
  const tileBounds = (tx, ty) => ({
    minLat: ty * SPOT_TILE_LAT,
    maxLat: (ty + 1) * SPOT_TILE_LAT,
    minLon: tx * SPOT_TILE_LON,
    maxLon: (tx + 1) * SPOT_TILE_LON
  });
  const OSM_TYPE_NAMES = {
    park: 'Park', playground: 'Playground', pitch: 'Sports Pitch', recreation_ground: 'Recreation Ground',
    library: 'Library', community_centre: 'Community Center', cafe: 'Café', post_office: 'Post Office',
    bus_stop: 'Bus Stop', station: 'Station', hobby: 'Clothing Store', electronics: 'Clothing Store',
    toys: 'Toy Shop', model: 'Model Shop', hardware: 'Hardware Store', electronics_repair: 'Repair Shop'
  };
  function osmTypeName(t) {
    const raw = t.leisure || t.amenity || t.shop || t.craft || (t.highway === 'bus_stop' ? 'bus_stop' : t.railway === 'station' ? 'station' : '');
    return OSM_TYPE_NAMES[raw] || (raw ? raw.replace(/_/g, ' ') : '');
  }
  function formatPoiLabel(name, typeName) {
    if (!name) return typeName || '';
    if (!typeName) return name;
    const nl = name.toLowerCase(), tl = typeName.toLowerCase();
    if (nl.includes(tl)) return name;
    if (tl === 'park' && nl.includes('park')) return name;
    if (tl === 'library' && nl.includes('library')) return name;
    if (tl === 'station' && (nl.includes('station') || nl.includes('stop'))) return name;
    return `${name} ${typeName}`;
  }
  function overpassBboxQuery(b) {
    const bb = `(${b.minLat.toFixed(5)},${b.minLon.toFixed(5)},${b.maxLat.toFixed(5)},${b.maxLon.toFixed(5)})`;
    return `[out:json][timeout:20];(
      nwr[leisure~"^(park|playground|pitch|recreation_ground)$"]${bb};
      nwr[amenity~"^(library|community_centre|cafe|post_office)$"]${bb};
      node[highway=bus_stop]${bb};
      nwr[railway=station]${bb};
      nwr[shop~"^(hobby|electronics|toys|model|hardware|sports|outdoor)$"]${bb};
      nwr[craft=electronics_repair]${bb};
    );out tags bb 250;`;
  }
  function parseOverpassElements(json) {
    const els = (json && json.elements) || [];
    const namedParks = [];
    for (const el of els) {
      const t = el.tags || {};
      if (t.name && el.bounds && (t.leisure === 'park' || t.leisure === 'recreation_ground')) {
        namedParks.push({ name: t.name, b: el.bounds });
      }
    }
    const out = [];
    for (const el of els) {
      const t = el.tags || {};
      let lat = el.lat, lon = el.lon, area = 0;
      if (el.bounds) {
        lat = (el.bounds.minlat + el.bounds.maxlat) / 2; lon = (el.bounds.minlon + el.bounds.maxlon) / 2;
        const h = distM({ lat: el.bounds.minlat, lon }, { lat: el.bounds.maxlat, lon });
        const w = distM({ lat, lon: el.bounds.minlon }, { lat, lon: el.bounds.maxlon });
        area = h * w;
      }
      if (lat == null || lon == null) continue;
      const id = `osm-${el.type}-${el.id}`;
      const pType = osmTypeName(t);
      let rawName = t.name || '';
      if (!rawName && (t.leisure === 'playground' || t.leisure === 'pitch')) {
        const parent = namedParks.find(pk => lat >= pk.b.minlat && lat <= pk.b.maxlat && lon >= pk.b.minlon && lon <= pk.b.maxlon);
        if (parent) rawName = parent.name;
      }
      let kind = null, label = formatPoiLabel(rawName, pType);
      if (t.leisure) { kind = 'battle'; label = label || 'Neighborhood Park'; }
      else if (t.shop || t.craft) { kind = 'shop'; label = rawName || pType || null; }
      else if (t.amenity || t.highway || t.railway) { kind = 'propstop'; label = label || pType || 'Prop-Stop'; }
      if (!kind) continue;
      const s = { id, kind, lat, lon, label, poiName: rawName || null, poiType: pType || null, osm: true };
      if (kind === 'battle') s.tier = area > 60000 ? 3 : area > 10000 ? 2 : 1;
      out.push(s);
    }
    return out;
  }
  function generatedTileSpots(tx, ty) {
    const b = tileBounds(tx, ty);
    const r = rngFrom(`${D.WORLD_SEED}|tile|${tx}|${ty}`);
    const place = () => ({
      lat: b.minLat + (0.14 + r() * 0.72) * (b.maxLat - b.minLat),
      lon: b.minLon + (0.14 + r() * 0.72) * (b.maxLon - b.minLon)
    });
    const out = [];
    const pk = place();
    const gym = isGymTile(tx, ty);
    out.push({ id: `gen-b-${tx}-${ty}`, kind: gym ? 'gym' : 'battle', lat: pk.lat, lon: pk.lon, label: gym ? 'Community Gym' : 'Community Field', tier: 1 + Math.floor(r() * 3), gen: true });
    for (let i = 0; i < 2; i++) {
      const p = place();
      out.push({ id: `gen-p-${tx}-${ty}-${i}`, kind: 'propstop', lat: p.lat, lon: p.lon, label: 'Corner Prop-Stop', gen: true });
    }
    if (r() < 0.85) { // CA-17: slightly more stores (was 0.65)
      const p = place();
      out.push({ id: `gen-s-${tx}-${ty}`, kind: 'shop', lat: p.lat, lon: p.lon, label: null, gen: true });
    }
    return out;
  }
  function decorateSpot(s) {
    const copy = Object.assign({}, s);
    const h = hash32(copy.id);
    if (copy.kind === 'shop') copy.label = copy.label || 'Clothing Store';
    if (copy.kind === 'shop') { const sk = storeKindFor(copy.id); if (sk !== 'shop') { copy.kind = sk; copy.shopLabel = copy.label; copy.label = storeLabelOf(sk); } }
    // Permanent spots (Dec 17): a Bando already saved in the spot registry (permBando) is always a Bando. noBando: stand-in
    // WORLD_SEED spots shown only until a tile's real places load (Overpass failed) never become Bandos, so no Bando can
    // appear there and then vanish.
    if (copy.kind === 'battle' && !copy.noBando && (copy.permBando || isBandoId(copy.id))) { copy.kind = 'bando'; copy.parkLabel = copy.label || null; copy.label = 'Bando'; }
    if (copy.kind === 'battle') { copy.label = copy.label || 'Battle Ground'; copy.tier = copy.tier || 1; }
    if (copy.kind === 'gym') { copy.leader = gymLeaderFor(copy).id; copy.label = copy.label || 'Gym'; copy.tier = copy.tier || 2; }
    return copy;
  }
  // opt.sticky: Set of saved Bando ids for this tile (always Bandos, never the tile's gym). opt.temp: stand-in tile
  // (no saved places yet and Overpass failed): WORLD_SEED spots without Bandos. Every spot is tagged with its tile.
  function resolveTileSpots(items, tx, ty, allowFallback, opt) {
    const sticky = (opt && opt.sticky instanceof Set) ? opt.sticky : null;
    const temp = !!(opt && opt.temp);
    const tk = tileKey(tx, ty);
    const seen = new Set();
    const clean = [];
    for (const raw of (items || [])) {
      if (!raw || !raw.id || seen.has(raw.id)) continue;
      seen.add(raw.id);
      clean.push(Object.assign({}, raw));
    }
    clean.sort((a, b) => String(a.id).localeCompare(String(b.id)));
    if (!clean.length) {
      if (!allowFallback) return [];
      return generatedTileSpots(tx, ty).map(g => {
        g.tile = tk;
        if (temp) { g.noBando = true; g.tempTile = true; }
        else if (sticky && sticky.has(g.id) && (g.kind === 'battle' || g.kind === 'gym')) { g.kind = 'battle'; g.label = 'Community Field'; g.permBando = true; }
        return decorateSpot(g);
      });
    }
    // Deterministic per-tile gym promotion: zero player-position dependence. A saved (permanent) Bando is never the gym.
    const parks = clean.filter(s => s.kind === 'battle' || s.kind === 'gym' || s.kind === 'bando');
    for (const p of parks) { p.kind = 'battle'; if (p.parkLabel !== undefined) { p.label = p.parkLabel; delete p.parkLabel; } if (sticky && sticky.has(p.id)) p.permBando = true; }
    const gymCands = parks.filter(p => !p.permBando);
    if (gymCands.length && isGymTile(tx, ty)) {
      gymCands.sort((a, b) => ((b.tier || 1) - (a.tier || 1)) || ((hash32(b.id + '|gym') - hash32(a.id + '|gym'))));
      gymCands[0].kind = 'gym';
    }
    for (const sp of clean) { sp.tile = tk; if (temp) { sp.noBando = true; sp.tempTile = true; } }
    for (const sp of clean) if (isRotatedStoreKind(sp.kind) || sp.kind === 'casino') { sp.kind = 'shop'; if (sp.shopLabel !== undefined) { sp.label = sp.shopLabel; delete sp.shopLabel; } }
    // CA-17: real-map tiles with no store get a deterministic extra store ~35% of the time
    if (!clean.some(s => s.kind === 'shop')) {
      const rs = rngFrom(`${D.WORLD_SEED}|xshop|${tx}|${ty}`);
      if (rs() < 0.35) {
        const b = tileBounds(tx, ty);
        clean.push({ id: `gen-xs-${tx}-${ty}`, kind: 'shop', lat: b.minLat + (0.18 + rs() * 0.64) * (b.maxLat - b.minLat), lon: b.minLon + (0.18 + rs() * 0.64) * (b.maxLon - b.minLon), label: null, gen: true, tile: tk });
      }
    }
    return clean.map(decorateSpot);
  }
  function enforceGymSpacing(allSpots) {
    const MIN_GYM_DIST_M = 500;
    const gyms = allSpots.filter(s => s.kind === 'gym').sort((a, b) => (hash32(b.id + '|prio') - hash32(a.id + '|prio')) || String(a.id).localeCompare(String(b.id)));
    const kept = [];
    for (const g of gyms) {
      if (kept.every(k => distM(k, g) >= MIN_GYM_DIST_M)) kept.push(g);
      else { g.kind = 'battle'; Object.assign(g, decorateSpot(g)); }
    }
    return allSpots;
  }
  // Item Exchange: about 1 in D.EXCHANGE.fieldShare small Community Fields (kind 'battle') is an Exchange instead. Stable per
  // field id (never the date or the player), so every pilot sees the same ones. Big Community Gyms ('gym') are never
  // converted. Bandos and event spots (NWC) are separate kinds and are never touched either.
  function isExchangeId(id) { const n = (D.EXCHANGE && D.EXCHANGE.fieldShare) || 0; return n > 0 && (hash32(String(id) + '|item-exchange') >>> 4) % n === 0; }
  function applyExchanges(list) {
    // Cluster rule (Heads): Community Fields within EXCHANGE.clusterM of each other (linked through neighbours) form a
    // cluster, and a cluster keeps at most ONE Exchange: the eligible field with the lowest hash. Fields outside any
    // cluster are unaffected. The cluster is worked out over the Community Fields in the loaded map area (the 3x3 tiles
    // around you, ~2 km), so a cluster that runs past the edge of that area can, rarely, keep a different one for a
    // player whose area is centred elsewhere; the edge of that area is normally off screen.
    const fields = list.filter(s => s.kind === 'battle');
    const R = Number(D.EXCHANGE && D.EXCHANGE.clusterM) || 0;
    const parent = fields.map((_, i) => i);
    const find = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
    const size = fields.map(() => 1);
    if (R > 0) for (let i = 0; i < fields.length; i++) for (let j = i + 1; j < fields.length; j++) {
      if (distM(fields[i], fields[j]) > R) continue;
      const a = find(i), b = find(j);
      if (a !== b) { parent[b] = a; size[a] += size[b]; }
    }
    const rank = s => hash32(String(s.id) + '|item-exchange-cluster');
    const keep = new Map();   // cluster root -> eligible field with the lowest hash
    fields.forEach((s, i) => {
      if (!isExchangeId(s.id)) return;
      const root = find(i);
      if (size[root] < 2) return;
      const cur = keep.get(root);
      if (!cur || rank(s) < rank(cur) || (rank(s) === rank(cur) && String(s.id) < String(cur.id))) keep.set(root, s);
    });
    fields.forEach((s, i) => {
      if (!isExchangeId(s.id)) return;
      const root = find(i);
      if (size[root] >= 2 && keep.get(root) !== s) return;
      s.kind = 'exchange'; s.fieldLabel = s.label; s.label = 'Item Exchange';
    });
    return list;
  }
  function finishSpots(list, here) {
    const anchor = here || pos || { lat: 40.7812, lon: -73.9665 };
    const { tx: tx0, ty: ty0 } = spotTileOf(anchor.lat, anchor.lon);
    if (!list || !list.length) {
      const union = [];
      for (let tx = tx0 - 1; tx <= tx0 + 1; tx++) {
        for (let ty = ty0 - 1; ty <= ty0 + 1; ty++) {
          union.push(...resolveTileSpots([], tx, ty, true));
        }
      }
      union.sort((a, b) => String(a.id).localeCompare(String(b.id)));
      const empty = applyExchanges(enforceGymSpacing(ensureNearbyMerch(union)));
      // NWC-EVENT (REMOVE-CLAUSE: event gym/shop pins injected into the map, 1 of 3 injectSpots calls)
      if (window.NWC && NWC.injectSpots) NWC.injectSpots(empty);
      injectSpecialSpots(empty, anchor);
      return empty;
    }
    const byTile = new Map();
    for (const raw of list) {
      const t = spotTileOf(raw.lat, raw.lon);
      const k = tileKey(t.tx, t.ty);
      if (!byTile.has(k)) byTile.set(k, { tx: t.tx, ty: t.ty, items: [] });
      byTile.get(k).items.push(raw);
    }
    const out = [];
    for (const grp of byTile.values()) {
      out.push(...resolveTileSpots(grp.items, grp.tx, grp.ty, false));
    }
    out.sort((a, b) => String(a.id).localeCompare(String(b.id)));
    enforceGymSpacing(out);
    ensureNearbyMerch(out);
    applyExchanges(out);
    // If a standalone synthetic list had parks only on non-gym tiles, promote 1 deterministic park.
    if (!out.some(s => s.kind === 'gym')) {
      const cands = out.filter(s => s.kind === 'battle').sort((a, b) => (hash32(b.id + '|gym') - hash32(a.id + '|gym')));
      if (cands[0]) {
        cands[0].kind = 'gym';
        Object.assign(cands[0], decorateSpot(cands[0]));
      }
    }
    // NWC-EVENT (REMOVE-CLAUSE: injectSpots call 2 of 3)
    if (window.NWC && NWC.injectSpots) NWC.injectSpots(out);
    injectSpecialSpots(out, anchor);
    return out;
  }
  function parseOverpass(json, here) {
    return finishSpots(parseOverpassElements(json), here);
  }
  // ------------------------------------------------------------------ Permanent map spots: shared spot registry (Dec 17)
  // Heads: every map spot stays where it was first placed, and every Bando is permanent.
  // The first good Overpass answer for a ~670 m tile is saved (raw OSM places, never the derived types) on the phone
  // (localStorage, REG_KEY) and in the shared Firestore registry mapTiles/{tx_ty} (via the Friends bridge). After that the
  // saved list is used instead of a fresh Overpass answer, so places never vanish or move, and every pilot gets the same
  // list. A tile Overpass confirms has no places is saved as src 'gen' (its WORLD_SEED spots are always the same).
  // Bandos: every Bando shown is saved with its tile (bandos list + a small never-pruned local index) and stays a Bando:
  // never the tile's gym, never dropped by the 22 m duplicate rule. Places found later are only ADDED, never removed.
  // Types are still worked out from the ids exactly as before, so existing Gyms/Fields/Bandos/stores keep their type.
  // Firestore is optional: not signed in, offline, or the new rules not deployed yet -> the phone copy alone is used.
  // ?nooverpass=1 (smokes) turns the registry off (plain WORLD_SEED spots, as before) unless &spotreg=1.
  const REG_KEY = 'whoopscout.spotreg.v1';
  const REG_BANDO_KEY = 'whoopscout.spotreg.bandos.v1';
  const REG_KEEP = 300;                      // phone copies kept (least recently used dropped; the shared copy keeps all)
  const REG_MAX_ITEMS = 400;                 // = the Firestore rules cap
  const REG_RECHECK_MS = 30 * 86400000;      // re-ask Overpass after 30 days and ADD any new places
  const REG_RECHECK_GEN_MS = 86400000;       // an "empty" tile is re-checked after a day
  const REG_REMOTE_TIMEOUT_MS = 5000;
  const REG_KINDS = ['battle', 'gym', 'bando', 'exchange', 'shop', 'merch', 'casino', 'propstop'];
  const regMem = new Map();                  // tileKey -> entry
  const regSyncState = new Map();            // tileKey -> 'busy' | 'done' (shared copy checked this session)
  const regRecheckBusy = new Set();
  let regBandoIdx = null;                    // { tileKey: [bando ids] }
  let regRemoteOffUntil = 0, regRemoteReason = '', regSaveCount = 0, regRebuildTimer = 0;
  const regOff = () => params.get('nooverpass') === '1' && params.get('spotreg') !== '1';
  const regTileId = tk => String(tk).replace(':', '_');
  const regTileXY = tk => { const m = /^(-?\d+)[:_](-?\d+)$/.exec(String(tk)); return m ? { tx: +m[1], ty: +m[2] } : null; };
  // Raw place -> compact saved form. Derived types (gym/bando/exchange, merch/casino) are saved as their base place.
  function regPack(sp) {
    let k = sp.kind, l = sp.label;
    if (k === 'gym' || k === 'bando' || k === 'exchange') { k = 'battle'; if (sp.parkLabel !== undefined) l = sp.parkLabel; else if (sp.fieldLabel !== undefined) l = sp.fieldLabel; }
    else if (k === 'casino' || isRotatedStoreKind(k)) { k = 'shop'; if (sp.shopLabel !== undefined) l = sp.shopLabel; }
    const o = { id: String(sp.id), k, la: Number(sp.lat), lo: Number(sp.lon) };
    if (l) o.l = String(l).slice(0, 120);
    if (sp.poiName) o.pn = String(sp.poiName).slice(0, 120);
    if (sp.poiType) o.pt = String(sp.poiType).slice(0, 60);
    if (sp.tier) o.ti = Math.max(1, Math.min(3, Math.floor(Number(sp.tier)) || 1));
    return o;
  }
  function regUnpack(o) {
    if (!o || typeof o.id !== 'string' || !o.id || !Number.isFinite(Number(o.la)) || !Number.isFinite(Number(o.lo))) return null;
    if (!['battle', 'shop', 'propstop'].includes(o.k)) return null;
    const sp = { id: o.id, kind: o.k, lat: Number(o.la), lon: Number(o.lo), label: o.l || null, poiName: o.pn || null, poiType: o.pt || null };
    if (o.id.startsWith('osm-')) sp.osm = true; else sp.gen = true;
    if (o.k === 'battle' && o.ti) sp.tier = o.ti;
    return sp;
  }
  function regNormalize(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const src = raw.src === 'osm' ? 'osm' : raw.src === 'gen' ? 'gen' : null;
    if (!src) return null;
    const seen = new Set(), items = [];
    for (const o of (Array.isArray(raw.items) ? raw.items : [])) {
      if (!o || typeof o.id !== 'string' || seen.has(o.id) || !regUnpack(o)) continue;
      seen.add(o.id);
      const c = { id: o.id, k: o.k, la: Number(o.la), lo: Number(o.lo) };
      if (o.l) c.l = String(o.l); if (o.pn) c.pn = String(o.pn); if (o.pt) c.pt = String(o.pt); if (o.ti) c.ti = Number(o.ti);
      items.push(c);
    }
    const bandos = [...new Set((Array.isArray(raw.bandos) ? raw.bandos : []).filter(x => typeof x === 'string' && x))].sort();
    return { v: 1, src: items.length ? 'osm' : src, items: items.slice(0, REG_MAX_ITEMS), bandos, t: Number(raw.t) || Date.now(), u: Number(raw.u) || 0 };
  }
  // Merge two copies of a tile. b (the shared copy) wins for a place both have, so every pilot gets the same coordinates.
  // Nothing is ever removed: places and Bandos are unions; a tile with any real place is 'osm'.
  function regMerge(a, b) {
    if (!a && !b) return null;
    if (!a || !b) return regNormalize(a || b);
    const items = new Map();
    for (const o of b.items) items.set(o.id, o);
    for (const o of a.items) if (!items.has(o.id) && items.size < REG_MAX_ITEMS) items.set(o.id, o);
    const list = [...items.values()].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
    const bandos = [...new Set([...b.bandos, ...a.bandos])].sort();
    return { v: 1, src: (list.length || a.src === 'osm' || b.src === 'osm') ? 'osm' : 'gen', items: list, bandos, t: Math.min(Number(a.t) || Infinity, Number(b.t) || Infinity, Date.now()), u: Math.max(Number(a.u) || 0, Number(b.u) || 0) };
  }
  function regSame(a, b) {
    if (!a || !b) return !a && !b;
    if (a.src !== b.src || a.items.length !== b.items.length || a.bandos.length !== b.bandos.length) return false;
    const ids = new Set(a.items.map(o => o.id));
    return b.items.every(o => ids.has(o.id)) && a.bandos.every((x, i) => x === b.bandos[i]);
  }
  function regLoadBandoIdx() {
    if (regBandoIdx) return regBandoIdx;
    try { const o = JSON.parse(localStorage.getItem(REG_BANDO_KEY) || '{}'); regBandoIdx = (o && typeof o === 'object' && !Array.isArray(o)) ? o : {}; } catch (e) { regBandoIdx = {}; }
    return regBandoIdx;
  }
  function regSaveBandoIdx() { try { localStorage.setItem(REG_BANDO_KEY, JSON.stringify(regLoadBandoIdx())); } catch (e) { } }
  function regStickyFor(tk, entry) {
    const idx = regLoadBandoIdx()[tk];
    return new Set([...(entry ? entry.bandos : []), ...(Array.isArray(idx) ? idx : [])]);
  }
  // One-time seed from the old 6 h tile cache, so the map a pilot is looking at today stays as it is (incl. its Bandos).
  function regFromOldCache(tx, ty) {
    try {
      const raw = JSON.parse(localStorage.getItem(`${CACHE_KEY}.${tx}.${ty}`) || 'null');
      if (!raw || !Array.isArray(raw.spots) || !raw.spots.length || Date.now() - raw.t >= TILE_CACHE_TTL_MS) return null;
      const items = raw.spots.filter(sp => sp && sp.id && !sp.special && REG_KINDS.includes(sp.kind)).map(regPack);
      const bandos = raw.spots.filter(sp => sp && sp.kind === 'bando').map(sp => String(sp.id));
      return regNormalize({ src: 'osm', items, bandos, t: raw.t });
    } catch (e) { return null; }
  }
  function regLoadLocal(tx, ty) {
    if (regOff()) return null;
    const k = tileKey(tx, ty);
    if (regMem.has(k)) return regMem.get(k);
    let e = null;
    try { e = regNormalize(JSON.parse(localStorage.getItem(`${REG_KEY}.${tx}.${ty}`) || 'null')); } catch (er) { e = null; }
    if (!e) { e = regFromOldCache(tx, ty); if (e) regSaveLocal(tx, ty, e); }
    if (e) regMem.set(k, e);
    return e;
  }
  function regPrune(keep) {
    try {
      const pre = REG_KEY + '.', live = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || k.indexOf(pre) !== 0) continue;
        const m = (localStorage.getItem(k) || '').match(/^{"u":(d+)/);
        live.push({ k, u: m ? Number(m[1]) : 0 });
      }
      if (live.length <= keep) return 0;
      live.sort((x, y) => y.u - x.u);
      const drop = live.slice(keep);
      for (const d of drop) { localStorage.removeItem(d.k); const xy = /.(-?d+).(-?d+)$/.exec(d.k); if (xy) regMem.delete(tileKey(+xy[1], +xy[2])); }
      return drop.length;
    } catch (e) { return 0; }
  }
  function regSaveLocal(tx, ty, e) {
    if (regOff() || !e) return;
    const k = tileKey(tx, ty);
    e.u = Date.now();
    regMem.set(k, e);
    if (e.bandos.length) {
      const idx = regLoadBandoIdx(), had = Array.isArray(idx[k]) ? idx[k] : [];
      const all = [...new Set([...had, ...e.bandos])].sort();
      if (all.length !== had.length) { idx[k] = all; regSaveBandoIdx(); }
    }
    const json = JSON.stringify({ u: e.u, v: 1, src: e.src, t: e.t, bandos: e.bandos, items: e.items });
    try { localStorage.setItem(`${REG_KEY}.${tx}.${ty}`, json); }
    catch (er) { regPrune(Math.floor(REG_KEEP / 2)); try { localStorage.setItem(`${REG_KEY}.${tx}.${ty}`, json); } catch (er2) { } }   // storage full: drop old far-away copies, retry once
    if (++regSaveCount % 20 === 0) regPrune(REG_KEEP);
  }
  // Saved tile -> map spots (same resolve as a fresh Overpass answer, plus the saved Bandos).
  function regResolve(e, tx, ty) {
    const tk = tileKey(tx, ty);
    const sticky = regStickyFor(tk, e);
    if (!e.items.length) return resolveTileSpots([], tx, ty, true, { sticky });
    const raw = e.items.map(regUnpack).filter(Boolean);
    const have = new Set(raw.map(sp => sp.id));
    // A Bando saved from the tile's WORLD_SEED spots (before real places were found there) stays too.
    for (const id of sticky) {
      if (have.has(id) || !id.startsWith('gen-')) continue;
      const g = generatedTileSpots(tx, ty).find(x => x.id === id);
      if (g) raw.push(Object.assign({}, g, { kind: 'battle', label: 'Community Field' }));
    }
    return resolveTileSpots(raw, tx, ty, true, { sticky });
  }
  // Stand-in for a tile with no saved places while they load / when Overpass failed: WORLD_SEED spots without Bandos.
  function regTempTile(tx, ty) { return resolveTileSpots([], tx, ty, true, { temp: true }); }
  // Save every Bando now on the map with its tile (permanent from now on).
  function regNoteBandos(list) {
    if (regOff() || !Array.isArray(list)) return 0;
    const add = new Map();
    for (const sp of list) {
      if (!sp || sp.kind !== 'bando' || sp.special || sp.tempTile || !sp.tile) continue;
      sp.permBando = true;
      const e = regMem.get(sp.tile);
      if (!e || e.bandos.includes(String(sp.id))) continue;
      if (!add.has(sp.tile)) add.set(sp.tile, []);
      add.get(sp.tile).push(String(sp.id));
    }
    for (const [tk, ids] of add) {
      const e = regMem.get(tk), xy = regTileXY(tk);
      if (!e || !xy) continue;
      e.bandos = [...new Set([...e.bandos, ...ids])].sort();
      regSaveLocal(xy.tx, xy.ty, e);
      if (regSyncState.get(tk) === 'done') regSyncState.delete(tk);   // push the new Bandos to the shared copy
      regSyncTile(xy.tx, xy.ty);
    }
    return add.size;
  }
  // Old name kept: the 3x3 load uses whatever is saved on the phone (no network).
  function loadCachedTile(tx, ty) {
    if (regOff()) return null;
    const e = regLoadLocal(tx, ty);
    return e ? regResolve(e, tx, ty).map(applyDailyMerch) : null;
  }
  // ---- shared copy (Firestore mapTiles/{tx_ty} through the Friends bridge; mock adapter in ?mockfriends=1)
  function regRemoteApi() {
    if (regOff() || Date.now() < regRemoteOffUntil) return null;
    const f = friendsApi;
    return (f && typeof f.mapTileGet === 'function' && typeof f.mapTilePut === 'function') ? f : null;
  }
  const regTimeout = (pr, ms) => Promise.race([Promise.resolve(pr).catch(e => ({ ok: false, reason: 'error', message: String(e && e.message || e) })), new Promise(r => setTimeout(() => r({ ok: false, reason: 'timeout' }), ms))]);
  function regRemoteFail(r) {
    const reason = (r && r.reason) || 'error';
    regRemoteReason = reason;
    // rules not deployed yet / signed out / offline: stop asking for a while; the phone copy carries on alone.
    regRemoteOffUntil = Date.now() + (reason === 'rules' ? 30 : 10) * 60000;
  }
  async function regRemoteGet(tk) {
    const f = regRemoteApi();
    if (!f) return null;
    const r = await regTimeout(f.mapTileGet(regTileId(tk)), REG_REMOTE_TIMEOUT_MS);
    if (!r || !r.ok) { regRemoteFail(r); return null; }
    return { entry: r.exists ? regNormalize(r.tile) : null };
  }
  async function regSyncTile(tx, ty) {
    const tk = tileKey(tx, ty);
    if (regSyncState.get(tk) || !regRemoteApi() || !regLoadLocal(tx, ty)) return false;
    regSyncState.set(tk, 'busy');
    let changed = false;
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        const g = await regRemoteGet(tk);
        if (!g) return false;
        const local = regLoadLocal(tx, ty), merged = regMerge(local, g.entry);
        if (!regSame(merged, local)) { regSaveLocal(tx, ty, merged); changed = true; }
        if (g.entry && regSame(merged, g.entry)) { regSyncState.set(tk, 'done'); return true; }
        const f = regRemoteApi();
        if (!f) return false;
        const put = await regTimeout(f.mapTilePut({ tile: regTileId(tk), src: merged.src, items: merged.items, ids: merged.items.map(o => o.id), bandos: merged.bandos, create: !g.entry }), REG_REMOTE_TIMEOUT_MS);
        if (put && put.ok) { regSyncState.set(tk, 'done'); return true; }
        // refused: someone else saved this tile first (the rules only allow adding) -> read it again and merge, once
        if (attempt || !put || put.reason !== 'rules') { regRemoteFail(put); return false; }
      }
      return false;
    } finally {
      if (regSyncState.get(tk) === 'busy') regSyncState.delete(tk);
      if (changed) regRebuildSoon(tk);
    }
  }
  function regSyncNearby() {
    if (!pos || !regRemoteApi()) return;
    const { tx: tx0, ty: ty0 } = spotTileOf(pos.lat, pos.lon);
    for (let tx = tx0 - 1; tx <= tx0 + 1; tx++) for (let ty = ty0 - 1; ty <= ty0 + 1; ty++) if (!regSyncState.get(tileKey(tx, ty))) regSyncTile(tx, ty);
  }
  function regRebuildSoon(tk) {
    if (!pos || !spotsTileKey) return;
    const xy = regTileXY(tk), c = spotTileOf(pos.lat, pos.lon);
    if (!xy || Math.abs(xy.tx - c.tx) > 1 || Math.abs(xy.ty - c.ty) > 1) return;
    clearTimeout(regRebuildTimer);
    regRebuildTimer = setTimeout(() => { if (!fetchingSpots) refreshSpots(true); }, 400);
  }
  const OVERPASS_MIRRORS = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://overpass.private.coffee/api/interpreter'
  ];
  // One tile from Overpass: { items } on a real answer (items may be empty = no places there), or null on failure.
  async function overpassTile(tx, ty) {
    const b = tileBounds(tx, ty);
    const body = 'data=' + encodeURIComponent(overpassBboxQuery(b));
    for (const url of OVERPASS_MIRRORS) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const ctl = new AbortController();
          const to = setTimeout(() => ctl.abort(), 16000);
          const res = await fetch(url, { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl.signal });
          clearTimeout(to);
          if (!res.ok) { if (attempt === 0 && (res.status === 429 || res.status >= 500)) continue; break; }
          const json = await res.json();
          // Overpass answers a timeout / overload with HTTP 200 + a "remark" and no elements: that is a failure, not "no places".
          if (!json || !Array.isArray(json.elements) || (json.remark && /error|timed out|out of memory/i.test(String(json.remark)))) { if (attempt === 0) continue; break; }
          const items = parseOverpassElements(json).filter(sp =>
            sp.lat >= b.minLat && sp.lat < b.maxLat && sp.lon >= b.minLon && sp.lon < b.maxLon
          );
          return { items };
        } catch (e) {
          if (attempt === 0) continue;
          console.warn('overpass tile failed', url, tx, ty, e && e.message);
        }
      }
    }
    return null;
  }
  // Re-ask Overpass for an old saved tile in the background and ADD any new places (never removes any).
  async function regRecheck(tx, ty) {
    const tk = tileKey(tx, ty);
    if (regRecheckBusy.has(tk)) return;
    regRecheckBusy.add(tk);
    try {
      const got = await overpassTile(tx, ty);
      const cur = regLoadLocal(tx, ty);
      if (!cur) return;
      const fresh = got ? regNormalize({ src: got.items.length ? 'osm' : 'gen', items: got.items.map(regPack), bandos: [], t: cur.t }) : null;
      const merged = fresh ? regMerge(fresh, cur) : cur;   // the saved copy wins for places both have
      merged.t = got ? Date.now() : cur.t;
      if (!got) return;
      const grew = !regSame(merged, cur);
      regSaveLocal(tx, ty, merged);
      if (grew) { if (regSyncState.get(tk) === 'done') regSyncState.delete(tk); regSyncTile(tx, ty); regRebuildSoon(tk); }
    } finally { regRecheckBusy.delete(tk); }
  }
  async function fetchTileSpots(tx, ty, noOverpass) {
    if (regOff()) return resolveTileSpots([], tx, ty, true);   // ?nooverpass=1 test mode: plain WORLD_SEED spots, as before
    const tk = tileKey(tx, ty);
    let e = regLoadLocal(tx, ty);
    if (!e) {   // not on this phone yet: another pilot may already have saved it
      const g = await regRemoteGet(tk);
      if (g && g.entry) { e = g.entry; regSaveLocal(tx, ty, e); regSyncState.set(tk, 'done'); }
    }
    if (e) {
      if (!noOverpass && Date.now() - (Number(e.t) || 0) > (e.src === 'gen' ? REG_RECHECK_GEN_MS : REG_RECHECK_MS)) regRecheck(tx, ty);
      regSyncTile(tx, ty);
      return regResolve(e, tx, ty).map(applyDailyMerch);
    }
    if (noOverpass) return regTempTile(tx, ty);
    const got = await overpassTile(tx, ty);
    if (!got) return regTempTile(tx, ty);   // Overpass down: stand-in spots (no Bandos), nothing saved, asked again next load
    e = regMerge(regLoadLocal(tx, ty), regNormalize({ src: got.items.length ? 'osm' : 'gen', items: got.items.map(regPack), bandos: [], t: Date.now() }));
    regSaveLocal(tx, ty, e);
    regSyncTile(tx, ty);
    return regResolve(e, tx, ty).map(applyDailyMerch);
  }
  function buildTileUnion(tx0, ty0, tileMap) {
    const seen = new Set();
    const union = [];
    for (let tx = tx0 - 1; tx <= tx0 + 1; tx++) {
      for (let ty = ty0 - 1; ty <= ty0 + 1; ty++) {
        // A tile whose places aren't loaded yet shows stand-in WORLD_SEED spots without Bandos (registry on), or the
        // plain WORLD_SEED spots in ?nooverpass=1 test mode (registry off), as before.
        const list = tileMap.get(tileKey(tx, ty)) || (regOff() ? resolveTileSpots([], tx, ty, true) : regTempTile(tx, ty));
        for (const s of list) {
          if (seen.has(s.id)) continue;
          seen.add(s.id);
          union.push(Object.assign({}, s));
        }
      }
    }
    union.sort((a, b) => String(a.id).localeCompare(String(b.id)));
    const deduped = [];
    for (const s of union) {
      // A saved (permanent) Bando is never dropped by the 22 m duplicate rule.
      if (!s.permBando && deduped.some(k => k.kind === s.kind && distM(k, s) < 22)) continue;
      deduped.push(applyDailyMerch(s));
    }
    const unionOut = applyExchanges(enforceGymSpacing(ensureNearbyMerch(deduped)));
    // NWC-EVENT (REMOVE-CLAUSE: injectSpots call 3 of 3)
    if (window.NWC && NWC.injectSpots) NWC.injectSpots(unionOut);
    injectSpecialSpots(unionOut);
    regNoteBandos(unionOut);   // every Bando shown is saved, so it stays a Bando from now on
    return unionOut;
  }
  async function refreshSpots(force) {
    if (!pos || fetchingSpots) return;
    const { tx: tx0, ty: ty0 } = spotTileOf(pos.lat, pos.lon);
    const tk = tileKey(tx0, ty0);
    if (!force && spotsTileKey === tk && spots.length) {
      if (appliedStoreDay !== storeDayId()) relabelShopsForStoreDay();
      return;
    }
    fetchingSpots = true;
    const noOv = params.get('nooverpass') === '1';
    const tileMap = new Map();
    const missing = [];
    for (let tx = tx0 - 1; tx <= tx0 + 1; tx++) {
      for (let ty = ty0 - 1; ty <= ty0 + 1; ty++) {
        const cached = loadCachedTile(tx, ty);
        if (cached) tileMap.set(tileKey(tx, ty), cached);
        else missing.push([tx, ty]);
      }
    }
    if (!spots.length || noOv || missing.length < 9) {
      spots = buildTileUnion(tx0, ty0, tileMap);
      spotsTileKey = tk;
      appliedStoreDay = storeDayId();
      spotsCenter = { lat: pos.lat, lon: pos.lon };
      renderSpots();
      spawnBucket = null;
      renderSpawns();
    }
    if (noOv || !missing.length) { fetchingSpots = false; return; }
    try {
      await Promise.all(missing.map(async ([tx, ty]) => {
        tileMap.set(tileKey(tx, ty), await fetchTileSpots(tx, ty, false));
      }));
      spots = buildTileUnion(tx0, ty0, tileMap);
      spotsTileKey = tk;
      appliedStoreDay = storeDayId();
      spotsCenter = { lat: pos.lat, lon: pos.lon };
      renderSpots();
      spawnBucket = null;
      renderSpawns();
    } finally {
      fetchingSpots = false;
    }
  }
  // NWC-EVENT (REMOVE-CLAUSE: drop the nwcgym and nwcshop keys)
  const PIN_SIZE = { battle: [58, 64], gym: [52, 96], shop: [62, 60], propstop: [56, 62], bando: [56, 58], merch: [62, 60], casino: [62, 60], exchange: [62, 120], nwcgym: [110, 200], nwcshop: [62, 60] };
  // ------------------------------------------------------------------ b43 Bando (t231u)
  // t440u: which clothing stores are Infinity Loops Merch rotates each local calendar day
  // (same layout for everyone on that day). ?storeday=N overrides the seed for tests.
  function storeDayId() {
    const raw = params.get('storeday');
    if (raw != null && raw !== '') {
      const n = Number(raw);
      if (Number.isFinite(n)) return String(Math.floor(n));
    }
    return localDateKey();
  }
  // pt904u: special spots (D.SPECIAL_SPOTS) that are a different landmark type each local calendar day. Picked from the
  // date only (never the player), so every pilot sees the same type on the same day. ?spotday=YYYY-MM-DD overrides the day for tests.
  const SPECIAL_LABELS = { exchange: 'Item Exchange', propstop: 'Prop-Stop', battle: 'Community Field', shop: 'Clothing Store', gym: 'Community Gym', bando: 'Bando', merch: 'Infinity Loops Merch', casino: 'Whoop Casino' };
  const SPECIAL_NEAR_M = 6000;   // only added to the map for players within this distance of the spot
  const SPECIAL_CLEAR_M = 22;    // a normal spot sitting right on top of it (same 22 m as the duplicate-spot rule) is left out so pins never stack
  function dayNumOfKey(key) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ''));
    return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000) : null;
  }
  function specialSpotDay() {
    const raw = params.get('spotday');
    return (raw && dayNumOfKey(raw) != null) ? raw : localDateKey();
  }
  function specialSpotKind(def, dayKey) {
    // fixed: '<kind>' = a permanent spot that is always that landmark type, on every date (no rotation).
    if (def && typeof def.fixed === 'string' && SPECIAL_LABELS[def.fixed]) return def.fixed;
    const rot = (def && Array.isArray(def.rotation)) ? def.rotation : [];
    if (!rot.length) return null;
    const d = dayNumOfKey(dayKey || specialSpotDay()), d0 = dayNumOfKey(def.startDay);
    if (d == null || d0 == null) return rot[0];
    const n = rot.length;
    return rot[(((d - d0) % n) + n) % n];
  }
  function specialSpotFor(def, dayKey) {
    const kind = specialSpotKind(def, dayKey);
    if (!kind) return null;
    // id carries the type, so each type keeps its own cooldown/stock state and the pin redraws when the type flips
    const s = { id: 'special-' + def.id + '-' + kind, kind, lat: def.lat, lon: def.lon, label: SPECIAL_LABELS[kind] || 'Prop-Stop', special: def.id };
    if (kind === 'battle') s.tier = 1;
    if (kind === 'gym') { s.tier = 2; s.leader = gymLeaderFor(s).id; }
    if (kind === 'bando') s.parkLabel = 'Community Field';
    if (kind === 'exchange') s.fieldLabel = 'Community Field';
    if (kind === 'merch' || kind === 'casino') s.shopLabel = 'Clothing Store';
    if (def && typeof def.icon === 'string') s.icon = def.icon;
    return s;
  }
  function injectSpecialSpots(list, here) {
    if (!Array.isArray(list)) return list;
    const anchor = here || pos;
    const add = [];
    for (const def of (D.SPECIAL_SPOTS || [])) {
      if (!def || !Number.isFinite(def.lat) || !Number.isFinite(def.lon)) continue;
      if (!anchor || !Number.isFinite(anchor.lat) || distM(anchor, def) > SPECIAL_NEAR_M) continue;
      const s = specialSpotFor(def);
      if (s) add.push(s);
    }
    const kept = list.filter(s => s && !s.special && !add.some(a => distM(a, s) < SPECIAL_CLEAR_M));
    kept.push(...add);
    list.length = 0;
    for (const s of kept) list.push(s);
    return list;
  }
  // Store rotation (Heads, Dec 17): at the player's local midnight every clothing store re-rolls which store it is that day,
  // from WS_DATA.STORE_ROTATION (weight = share of stores; same pick for every pilot: store id + local date). The pin never
  // moves, only the store type. Default list = Infinity Loops Merch 1 : Clothing Store 3, which is exactly the old
  // "1 in 4 Merch" roll (t239u/t440u), store for store. Holiday stores later: add an entry (optional from/to 'MM-DD').
  const STORE_ROTATION_DEFAULT = [{ kind: 'merch', weight: 1 }, { kind: 'shop', weight: 3 }];
  const STORE_LABELS = { shop: 'Clothing Store', merch: 'Infinity Loops Merch' };
  function storeLabelOf(kind) { return STORE_LABELS[kind] || SPECIAL_LABELS[kind] || 'Clothing Store'; }
  function storeRotationOn(e, day) {
    if (!e || (!e.from && !e.to)) return true;
    const m = /^\d{4}-(\d{2}-\d{2})$/.exec(String(day || ''));
    if (!m) return false;
    const md = m[1], from = String(e.from || '01-01'), to = String(e.to || '12-31');
    return from <= to ? (md >= from && md <= to) : (md >= from || md <= to);   // a window may wrap the new year (e.g. 12-20..01-02)
  }
  function storeRotation(day = storeDayId()) {
    const src = Array.isArray(D.STORE_ROTATION) && D.STORE_ROTATION.length ? D.STORE_ROTATION : STORE_ROTATION_DEFAULT;
    const list = src.filter(e => e && typeof e.kind === 'string' && e.kind !== 'casino' && Number(e.weight) > 0 && storeRotationOn(e, day))
      .map(e => ({ kind: e.kind, weight: Math.floor(Number(e.weight)) || 1 }));
    return list.some(e => e.kind === 'shop') ? list : list.concat([{ kind: 'shop', weight: 1 }]);
  }
  function isRotatedStoreKind(kind) { return kind === 'merch' || (kind !== 'shop' && kind !== 'casino' && (Array.isArray(D.STORE_ROTATION) ? D.STORE_ROTATION : STORE_ROTATION_DEFAULT).some(e => e && e.kind === kind)); }
  function storeKindFor(id, day = storeDayId()) {
    const rot = storeRotation(day);
    const total = rot.reduce((n, e) => n + e.weight, 0);
    let x = hash32(String(id) + '|il-merch|' + day) % total;
    for (const e of rot) { if (x < e.weight) return e.kind; x -= e.weight; }
    return 'shop';
  }
  function isMerchId(id) { return storeKindFor(id) === 'merch'; }
  function applyDailyMerch(s) {
    const copy = Object.assign({}, s);
    if (isRotatedStoreKind(copy.kind) || copy.kind === 'casino') {
      copy.kind = 'shop';
      if (copy.shopLabel !== undefined) { copy.label = copy.shopLabel; delete copy.shopLabel; }
    }
    if (copy.kind === 'shop') {
      const sk = storeKindFor(copy.id);
      if (sk !== 'shop') { copy.kind = sk; copy.shopLabel = copy.label; copy.label = storeLabelOf(sk); }
      else copy.label = copy.label || 'Clothing Store';
    }
    return applyCasino(copy);
  }
  // Whoop Casino (pt811u/pt815u): about 1 in 4 clothing stores is a Whoop Casino. Picked from the store's stable id only
  // (never the date or the player), so every pilot sees the same casinos. Infinity Loops Merch keeps priority: on a day a
  // store is Merch it stays Merch. Event stores (NWC pop-up) are never casinos. Only plain clothing stores ('shop') convert.
  function isCasinoId(id) { return (hash32(String(id) + '|whoop-casino') >>> 4) % 4 === 0; }
  function applyCasino(sp) {
    if (!sp || sp.kind !== 'shop' || sp.id === 'nwc-shop' || (window.NWC && NWC.isEventShop && NWC.isEventShop(sp)) || !isCasinoId(sp.id)) return sp;
    sp.shopLabel = sp.label;
    sp.kind = 'casino';
    sp.label = 'Whoop Casino';
    return sp;
  }
  // Fix E: the "always have an Infinity Loops Merch nearby" pick used to depend on which tiles were loaded around you,
  // so the same store flipped between a Clothing Store and Merch as you walked away and came back. Now it only looks at
  // the store's own map tile (always loaded whole): a tile with no daily Merch turns its first store into Merch on some
  // days (1 in 12 tiles per day). A store's look then depends only on its id, its tile and the local date.
  const MERCH_TILE_EXTRA = 12;   // ~1 in 12 merch-less tiles get one extra per day, so overall stays close to ~1 in 4 (measured 0.26 -> ~0.32)
  function ensureNearbyMerch(list) {
    if (!list || !list.length) return list;
    for (const s of list) if (s.kind === 'casino') { s.kind = 'shop'; if (s.shopLabel !== undefined) { s.label = s.shopLabel; delete s.shopLabel; } }
    const byTile = new Map();
    for (const s of list) {
      if (s.kind !== 'shop' && s.kind !== 'merch') continue;
      const t = spotTileOf(s.lat, s.lon), k = tileKey(t.tx, t.ty);
      if (!byTile.has(k)) byTile.set(k, []);
      byTile.get(k).push(s);
    }
    const day = storeDayId();
    for (const [k, grp] of byTile) {
      if (grp.some(s => s.kind === 'merch')) continue;
      if ((hash32(k + '|il-merch-tile|' + day) >>> 8) % MERCH_TILE_EXTRA !== 0) continue;
      grp.sort((a, b) => (hash32(String(a.id) + '|il-merch-pick|' + day) - hash32(String(b.id) + '|il-merch-pick|' + day)) || String(a.id).localeCompare(String(b.id)));
      const pick = grp[0];
      pick.shopLabel = pick.label;
      pick.kind = 'merch';
      pick.label = 'Infinity Loops Merch';
    }
    for (const s of list) applyCasino(s);
    return list;
  }
  function relabelShopsForStoreDay() {
    const day = storeDayId();
    if (appliedStoreDay === day) return false;
    spots = injectSpecialSpots(ensureNearbyMerch(spots.filter(s => !s.special).map(applyDailyMerch)));
    appliedStoreDay = day;
    renderSpots();
    spawnBucket = null;
    renderSpawns();
    return true;
  }
  function isBandoId(id) { return hash32(String(id) + '|bando') % 3 === 0; }   // ~1/3 of community battlegrounds
  function BANDO_MS() { return (D.BANDO && D.BANDO.refreshMs) || 12 * 3600 * 1000; }
  function bandoPhase(s) { return hash32(String(s.id) + '|bando-phase') % BANDO_MS(); }  // per-Bando stagger, deterministic
  function bandoBaseWindow(s, now = trustedNow()) {
    const ms = BANDO_MS(), ph = bandoPhase(s);
    const win = Math.floor((now + ph) / ms);
    return { win, nextAt: (win + 1) * ms - ph, startAt: win * ms - ph };
  }
  // t369u: after a search each Bando restocks after a RANDOM wait of 1-12 hours (rolled per search). Saves from before this
  // change (no bandoNextAt entry) keep their old fixed 12h window until it rolls over.
  const BANDO_MIN_WAIT_MS = 3600 * 1000;
  const bandoOverride = s => (save && save.bandoNextAt && save.bandoNextAt[s.id] != null) ? Number(save.bandoNextAt[s.id]) : null;
  function bandoWindow(s, now = trustedNow()) {
    const base = bandoBaseWindow(s, now);
    const ov = bandoOverride(s), n = (save && save.bandoN && save.bandoN[s.id]) || 0;
    return { win: base.win + '.' + n, nextAt: ov != null ? ov : base.nextAt, startAt: base.startAt };
  }
  function bandoSearchedNow(s, now = trustedNow()) {
    const ov = bandoOverride(s);
    if (ov != null) return now < ov;
    return !!(save && save.bandoSearched && save.bandoSearched[s.id] === bandoBaseWindow(s, now).win);
  }
  function bandoLoot(s, now = trustedNow()) {
    const { win } = bandoWindow(s, now);
    const r = rngFrom(`bando|${s.id}|${win}`);
    const cfg = D.BANDO;
    const n = pickWeighted(cfg.countWeights, r).n;
    const out = [];
    const pool = giftCardRegular() ? cfg.pool : cfg.pool.filter(p => p.k !== 'giftcard');   // snowman-only mode: no regular GiftCard drops
    for (let i = 0; i < n; i++) out.push(pickWeighted(pool, r).k);
    return { win, keys: out, r };
  }
  function localDateKey(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  // t229u: gym bosses rotate in deterministic 2-hour slots per gym (was once a day).
  // Adjacent slots never share a boss: even slots hash freely, odd slots pick from the
  // leaders whose boss group differs from both neighbours. Duos count as one boss group.
  const GYM_SLOT_MS = 2 * 3600 * 1000;
  const gymSlotOf = (t = Date.now()) => Math.floor(t / GYM_SLOT_MS);
  function bossGroupOf(l) { return l ? (l.duoWith ? [l.id, l.duoWith].sort().join('+') : l.id) : ''; }
  // pendingArt bosses stay out of the rotation and the badge count.
  // Buff Santa is seasonal (xmasOnly): he's in the rotation during the Dec 1–31 window (same xmasOn() gate as the rest
  // of the Xmas event) and leaves at local midnight on Jan 1, returning next December. The Mist stays year-round.
  // Off-season we only replace a gym that would have been Santa (other gyms keep their usual boss). Owned Santa Hats
  // and Sleigh Badges are never taken away.
  const allYearLeaders = () => (D.LEADERS || []).filter(l => !l.pendingArt);
  const leaderInSeason = l => !!(l && (!l.xmasOnly || (typeof xmasOn === 'function' && xmasOn())));
  const liveLeaders = () => allYearLeaders().filter(leaderInSeason);
  // Gym Bosses list + badge denominator: the in-season roster, plus any off-season boss this pilot has already earned
  // (so a Santa Hat / Sleigh Badge still has a card in January).
  function listedLeaders() {
    const live = liveLeaders();
    const have = new Set(live.map(l => l.id));
    const extra = [];
    if (save) {
      for (const l of allYearLeaders()) {
        if (have.has(l.id)) continue;
        if ((save.badges && save.badges[l.id]) || (l.cosmetic && Array.isArray(save.cosmetics) && save.cosmetics.includes(l.cosmetic))) extra.push(l);
      }
    }
    return live.concat(extra);
  }
  function gymEvenLeader(id, slot) {
    const year = allYearLeaders();
    const l = year[hash32(id + '|leader2h|' + slot) % year.length];
    if (leaderInSeason(l)) return l;
    const live = liveLeaders();
    return live[hash32(id + '|leader2h|offseason|' + slot) % live.length];
  }
  function gymPickExcluding(id, slot, groups) {
    const year = allYearLeaders();
    const poolYear = year.filter(l => !groups.includes(bossGroupOf(l)));
    const listYear = poolYear.length ? poolYear : year;
    const l = listYear[hash32(id + '|leader2h-odd|' + slot) % listYear.length];
    if (leaderInSeason(l)) return l;
    const live = liveLeaders();
    const pool = live.filter(x => !groups.includes(bossGroupOf(x)));
    const list = pool.length ? pool : live;
    return list[hash32(id + '|leader2h-odd|offseason|' + slot) % list.length];
  }
  function gymNaturalLeader(id, slot) {
    if (slot % 2 === 0) return gymEvenLeader(id, slot);
    return gymPickExcluding(id, slot, [bossGroupOf(gymEvenLeader(id, slot - 1)), bossGroupOf(gymEvenLeader(id, slot + 1))]);
  }
  function gymLeaderFor(s, d = new Date()) {
    const id = (s && s.id) || 'gym';
    const slot = gymSlotOf(d instanceof Date ? d.getTime() : Number(d) || Date.now());
    let leader = gymNaturalLeader(id, slot);
    // a freshly beaten boss never comes straight back at the same gym
    const lb = save && save.gymLastBeaten && save.gymLastBeaten[id];
    if (lb && slot > lb.slot && slot <= lb.slot + 2 && bossGroupOf(leader) === lb.group) {
      leader = gymPickExcluding(id, slot, [lb.group, bossGroupOf(gymNaturalLeader(id, slot - 1)), bossGroupOf(gymNaturalLeader(id, slot + 1))]);
    }
    return leader;
  }
  // Respawn ends exactly when the gym rotates to its next 2h slot (at least 45 min away),
  // so the overworld pill, the gym countdown and the boss change all share one clock.
  function gymRespawnAt(now = Date.now()) {
    let t = (gymSlotOf(now) + 1) * GYM_SLOT_MS;
    if (t - now < 45 * 60 * 1000) t += GYM_SLOT_MS;
    return t;
  }
  function duoPartnerOf(leader) {
    return (leader && leader.duoWith) ? (D.LEADERS.find(l => l.id === leader.duoWith) || null) : null;
  }
  function gymCooldownLeftMs(s) {
    return Math.max(0, ((save.gymCooldowns && save.gymCooldowns[s.id]) || 0) - Date.now());
  }
  function formatCooldownPill(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const sec = totalSec % 60;
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
    if (m > 0) return `${m}m ${String(sec).padStart(2, '0')}s`;
    return `${sec}s`;
  }
  function spotCooling(s) {
    if (s.kind === 'propstop') return (save.spinCooldowns[s.id] || 0) > Date.now();
    if (s.kind === 'battle') return (save.parkCooldowns[s.id] || 0) > Date.now();
    // NWC-EVENT (REMOVE-CLAUSE: 'nwcgym' kind in spotCooling)
    if (s.kind === 'gym' || s.kind === 'nwcgym') return gymCooldownLeftMs(s) > 0;
    if (s.kind === 'bando') return bandoSearchedNow(s);
    return false;
  }
  function syncMarkerCooldownVisual(el, s) {
    const cooling = spotCooling(s);
    const prev = el.dataset.cooling === '1';
    el.classList.toggle('cooldown', cooling);
    if (prev !== cooling) {
      el.dataset.cooling = cooling ? '1' : '0';
      const cv = el.querySelector('canvas');
      if (cv && S.drawMapPin) S.drawMapPin(cv, s.icon || s.kind, { cooling });
    }
  }
  function updateGymMarkerPills() {
    for (const s of spots) {
      // NWC-EVENT (REMOVE-CLAUSE: 'nwcgym' kind in the cooldown pill sweep)
      if (s.kind !== 'gym' && s.kind !== 'nwcgym') continue;
      const m = markers.get(s.id);
      if (!m) continue;
      const el = m.getElement();
      const pill = el.querySelector('.gym-cd-pill');
      const left = gymCooldownLeftMs(s);
      syncMarkerCooldownVisual(el, s);
      if (pill) {
        if (left > 0) {
          pill.textContent = formatCooldownPill(left);
          pill.classList.remove('hidden');
        } else {
          pill.classList.add('hidden');
        }
      }
    }
  }
  function renderSpots() {
    if (!map || !mapReady) return;
    const keep = new Set();
    for (const s of spots) {
      keep.add(s.id);
      let m = markers.get(s.id);
      // Dec 17: a spot whose type changed under the same id (a store flipping Clothing Store <-> Infinity Loops Merch at
      // local midnight) used to keep its old pin art until the marker was rebuilt. Rebuild it when the type changes.
      if (m && m.getElement().dataset.art !== String(s.icon || s.kind)) { m.remove(); markers.delete(s.id); m = null; }
      if (!m) {
        const [w, h] = PIN_SIZE[s.kind] || PIN_SIZE.propstop;
        const el = document.createElement('div');
        el.className = 'spot-marker kind-' + s.kind;
        el.dataset.art = String(s.icon || s.kind);
        el.style.width = w + 'px'; el.style.height = h + 'px';
        // Xmas update M: a few twinkling light dots over shops / merch / gyms during the event (CSS opacity only).
        const twinkle = (xmasOn() && (s.kind === 'shop' || s.kind === 'merch' || s.kind === 'gym')) ? '<span class="xmas-twinkle" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' : '';
        // NWC-EVENT (REMOVE-CLAUSE: 'nwcgym' branch of the gym cooldown pill in this marker template)
        el.innerHTML = `<div class="sm-dist"><canvas data-draw="mappin" data-kind="${s.icon || s.kind}" width="${w * 2}" height="${h * 2}" style="width:${w}px;height:${h}px"></canvas>${twinkle}${(s.kind === 'gym' || s.kind === 'nwcgym') ? '<div class="gym-cd-pill hidden"></div>' : ''}</div>`;
        el.dataset.cooling = spotCooling(s) ? '1' : '0';
        const pinCv = el.querySelector('canvas');
        if (pinCv && S.drawMapPin) S.drawMapPin(pinCv, s.icon || s.kind, { cooling: spotCooling(s) });
        el.addEventListener('click', ev => { ev.stopPropagation(); interactSpot(s.id); });
        m = new maplibregl.Marker({ element: el, anchor: 'bottom', pitchAlignment: 'viewport', rotationAlignment: 'viewport' }).setLngLat([s.lon, s.lat]).addTo(map);
        markers.set(s.id, m);
      }
      m.setLngLat([s.lon, s.lat]);
      syncMarkerCooldownVisual(m.getElement(), s);
    }
    updateGymMarkerPills();
    refreshItemBags();
    for (const [id, m] of markers) if (!id.startsWith('w:') && !id.startsWith('x:') && !keep.has(id)) { m.remove(); markers.delete(id); }
    renderSnowmen();
    updateMapPerspective();
  }

  // ------------------------------------------------------------------ Xmas event: snowmen (map loot spots)
  // Deterministic per map tile and per respawn window (same snowmen for everyone at the same time). Tap one in range:
  // it crumbles, disappears and pays out (items / Drone Parts / $H / sometimes a GoodBang GiftCard). Collected ids are
  // saved in save.snowmen { id: collectedAt } until their window rolls over.
  let snowmen = [], snowmenKey = '', snowBusy = false, snowForce = params.get('snowhere') === '1';
  const SNOW_PIN = [31, 35];   // half of the original 62×70; zoom/distance scale is applied like other map spots
  const snowCfg = () => (D.XMAS_EVENT && D.XMAS_EVENT.snowmen) || {};
  const snowRespawnMs = () => Number(snowCfg().respawnMs) || 6 * 3600 * 1000;
  function snowWindow(tx, ty, now = Date.now()) {
    const ms = snowRespawnMs(), ph = hash32(`snowphase|${tx}|${ty}`) % ms;
    const win = Math.floor((now + ph) / ms);
    return { win, nextAt: (win + 1) * ms - ph };
  }
  function snowmenForTile(tx, ty, now = Date.now(), avoid = []) {
    const C = snowCfg(), b = tileBounds(tx, ty);
    const { win, nextAt } = snowWindow(tx, ty, now);
    const r = rngFrom(`${D.WORLD_SEED}|snow|${tx}|${ty}|${win}`);
    const n = pickWeighted(C.countWeights || [{ n: 1, w: 1 }], r).n;
    const gap = Number(C.minSpotGapM) || 35, out = [];
    for (let i = 0; i < n; i++) {
      let p = null;
      for (let t = 0; t < 6; t++) {
        const c = { lat: b.minLat + (0.08 + r() * 0.84) * (b.maxLat - b.minLat), lon: b.minLon + (0.08 + r() * 0.84) * (b.maxLon - b.minLon) };
        p = c;
        if (avoid.concat(out).every(o => distM(o, c) >= gap)) break;
      }
      out.push({ id: `snow-${tx}-${ty}-${win}-${i}`, kind: 'snowman', lat: p.lat, lon: p.lon, nextAt });
    }
    return out;
  }
  function computeSnowmen(now = Date.now()) {
    if (!xmasOn() || !pos) return [];
    const { tx: tx0, ty: ty0 } = spotTileOf(pos.lat, pos.lon), out = [];
    for (let tx = tx0 - 1; tx <= tx0 + 1; tx++) for (let ty = ty0 - 1; ty <= ty0 + 1; ty++) out.push(...snowmenForTile(tx, ty, now, spots));
    // test switch: ?snowhere=1 (or __ws.forceSnowmanNear()) adds one snowman ~25 m from you for this respawn window
    if (snowForce) { const { win, nextAt } = snowWindow(tx0, ty0, now); out.push({ id: `snow-near-${tx0}-${ty0}-${win}`, kind: 'snowman', lat: pos.lat + 0.00016, lon: pos.lon + 0.00022, nextAt, near: true }); }
    return out.filter(sm => !(save.snowmen && save.snowmen[sm.id]));
  }
  function pruneSnowSave(now = Date.now()) {
    if (!save.snowmen) return;
    const keep = 2 * snowRespawnMs();
    for (const [id, t] of Object.entries(save.snowmen)) if (!(now - Number(t) < keep)) delete save.snowmen[id];
  }
  function renderSnowmen(force) {
    if (!map || !mapReady) return;
    const list = computeSnowmen();
    const key = list.map(x => x.id).join(',');
    if (!force && key === snowmenKey && list.every(x => markers.has('x:' + x.id))) { snowmen = list; return; }
    snowmen = list; snowmenKey = key;
    const keep = new Set();
    for (const sm of list) {
      const mk = 'x:' + sm.id; keep.add(mk);
      if (markers.has(mk)) continue;
      const [w, h] = SNOW_PIN;
      const el = document.createElement('div');
      el.className = 'spot-marker kind-snowman';
      el.dataset.snow = sm.id;
      el.style.width = w + 'px'; el.style.height = h + 'px';
      el.innerHTML = `<div class="sm-dist"><div class="snowman-pin"><img src="img/npc/snowman_gift.webp" alt="Snowman" draggable="false" /></div></div>`;
      el.addEventListener('click', ev => { ev.stopPropagation(); interactSnowman(sm.id); });
      const m = new maplibregl.Marker({ element: el, anchor: 'bottom', pitchAlignment: 'viewport', rotationAlignment: 'viewport' }).setLngLat([sm.lon, sm.lat]).addTo(map);
      markers.set(mk, m);
    }
    for (const [id, m] of markers) if (id.startsWith('x:') && !keep.has(id) && !m.getElement().classList.contains('crumbling')) { m.remove(); markers.delete(id); }
    updateMapPerspective();
  }
  function snowmanReward(sm) {
    const C = snowCfg();
    const r = rngFrom(`snowloot|${sm.id}`);
    const [b0, b1] = C.bux || [40, 140];
    const bux = Math.round(b0 + r() * (b1 - b0));
    const items = {};
    const rolls = pickWeighted(C.itemRolls || [{ n: 1, w: 1 }], r).n;
    for (let i = 0; i < rolls; i++) { const k = pickWeighted(C.itemPool || [{ k: 'glue', w: 1 }], r).k; items[k] = (items[k] || 0) + 1; }
    let parts = null;
    if (r() < (C.partsChance == null ? 0.6 : C.partsChance)) {
      // Xmas snowman Parts stay on the Gen 1 pool (num <= GEN1_LAST_NUM) so the event's rolls are unchanged by Gen 2
      const pool = MON.filter(m => m.num <= GEN1_LAST_NUM && !m.starter && (m.rarity === 'common' || m.rarity === 'uncommon' || m.rarity === 'rare'));
      // NWC-EVENT (KEEP: swapNwcOnly call, snowman drops)
      const m = regionRareSwap(swapNwcOnly(pool[Math.floor(r() * pool.length) % pool.length], pool, 'snow|' + sm.id), 'snow|' + sm.id);
      const [p0, p1] = C.parts || [2, 5];
      if (m) parts = { num: m.num, name: m.name, qty: p0 + Math.floor(r() * (p1 - p0 + 1)) };
    }
    if (r() < (Number(C.giftcardChance) || 0)) items.giftcard = (items.giftcard || 0) + 1;
    return { bux, items, parts };
  }
  function collectSnowman(id, now = Date.now()) {
    const sm = snowmen.find(x => x.id === id) || computeSnowmen(now).find(x => x.id === id);
    if (!sm || (save.snowmen && save.snowmen[id])) return null;
    const rw = snowmanReward(sm);
    save.snowmen = save.snowmen || {};
    save.snowmen[id] = now;
    pruneSnowSave(now);
    save.bux += rw.bux;
    if (Object.keys(rw.items).length) addItems(rw.items);
    if (rw.parts) addSpeciesParts(rw.parts.num, rw.parts.qty);
    save.journal.snowmen = (Number(save.journal.snowmen) || 0) + 1;
    persist(); updateHud();
    snowmen = snowmen.filter(x => x.id !== id);
    return Object.assign({ id }, rw);
  }
  function crumbleSnowmanMarker(id) {
    const m = markers.get('x:' + id);
    if (!m) return;
    const el = m.getElement();
    el.classList.add('crumbling');
    const pin = el.querySelector('.snowman-pin');
    if (pin) {
      const fx = document.createElement('div'); fx.className = 'snow-crumble-fx';
      for (let i = 0; i < 14; i++) {
        const c = document.createElement('i');
        const a = (i / 14) * Math.PI * 2, d = 26 + (i % 4) * 9;
        c.style.setProperty('--dx', `${Math.round(Math.cos(a) * d)}px`);
        c.style.setProperty('--dy', `${Math.round(Math.sin(a) * d * 0.6 + 18)}px`);
        c.style.setProperty('--s', `${8 + (i % 3) * 4}px`);
        c.style.animationDelay = `${(i % 5) * 25}ms`;
        fx.appendChild(c);
      }
      pin.appendChild(fx);
    }
    setTimeout(() => { m.remove(); markers.delete('x:' + id); }, 1100 * SLOWMO);
  }
  // After the crumble, rewards show as the normal left-side item orbs (same bubbles as Prop-Stops / walk Parts).
  // collectSnowman already added the $H / items / Parts to the save; this only displays them.
  function showBuxOrb(amount, delayIndex = 0) {
    if (levelUpShowing || !amount) return;
    const col = $('#orbs');
    if (!col) return;
    const orb = document.createElement('div');
    orb.className = 'item-orb item-orb-bux';
    orb.style.animationDelay = `${delayIndex * 110}ms`;
    orb.innerHTML = `<span class="orb-bux-amt">+${fmt(amount)}</span><span class="orb-bux-lab">$H</span>`;
    col.appendChild(orb);
    setTimeout(() => {
      orb.classList.add('pop');
      setTimeout(() => orb.remove(), 420);
    }, (3600 + Math.random() * 800) * SLOWMO);
  }
  function showSnowmanOrbs(res) {
    if (!res) return;
    if (res.bux) showBuxOrb(res.bux);
    if (res.items && Object.keys(res.items).length) showOrbs(res.items);
    if (res.parts && res.parts.qty) {
      const c = partsColorFor(res.parts.num);
      for (let i = 0; i < res.parts.qty; i++) showCustomOrb('parts', c.p, c.a);
    }
  }
  function interactSnowman(id, opts = {}) {
    if (snowBusy || (!opts.force && (justDragged() || stack.length))) return null;
    const sm = snowmen.find(x => x.id === id);
    if (!sm || (save.snowmen && save.snowmen[id])) return null;
    if (!opts.force && !reachable(sm.lat, sm.lon)) return null;
    snowBusy = true;
    crumbleSnowmanMarker(id);
    const res = collectSnowman(id);
    setTimeout(() => {
      snowBusy = false;
      if (!res) return;
      if (res.items && res.items.giftcard) playSfx('super');
      showSnowmanOrbs(res);
    }, (opts.delayMs != null ? opts.delayMs : 900) * SLOWMO);
    return res;
  }

  // ------------------------------------------------------------------ time of day & live weather
  let urlDemoTime = params.get('time') || null;
  let urlDemoWeather = params.get('weather') || null;
  let lastWeatherAt = 0, envPopoverOpen = false;
  function currentEnvState() {
    const dt = urlDemoTime || (save && save.settings && save.settings.demoTime) || 'auto';
    const dw = urlDemoWeather || (save && save.settings && save.settings.demoWeather) || 'auto';
    const fx = !(save && save.settings && save.settings.weatherFx === false);
    return E.computeState({ pos, demoTime: dt, demoWeather: dw, fxEnabled: fx, eventWeather: xmasEventWeather() });
  }
  // Xmas event switch: master = D.EVENTS.xmas.on (data.js; off beats every other flag). ?xmas=0 / ?xmas=1 override it for tests (never on live).
  // Then a Firebase flag (Android.xmasEventFlag / __xmasRemote), then the December window (or ignoreWindow on the test branch).
  function xmasRemoteFlag() {
    try {
      if (typeof window.__xmasRemote === 'string' && window.__xmasRemote !== '') return window.__xmasRemote;
      if (NATIVE && window.Android && typeof Android.xmasEventFlag === 'function') return String(Android.xmasEventFlag() || '');
    } catch (e) {}
    return '';
  }
  function persistXmasBoot(on) {
    try {
      const d = new Date((typeof trustedNow === 'function') ? trustedNow() : Date.now());
      const pad = n => (n < 10 ? '0' : '') + n;
      const day = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
      localStorage.setItem('ws-xmas-boot', JSON.stringify({ day, on: on ? 1 : 0 }));
    } catch (e) {}
  }
  function syncXmasClass() {
    const on = xmasOn();
    try { document.documentElement.classList.toggle('ws-xmas', on); } catch (e) {}
    persistXmasBoot(on);
    return on;
  }
  function setXmasRemote(v) { window.__xmasRemote = v == null ? '' : String(v); return syncXmasClass(); }
  function xmasOn() {
    const prev = testEventPreview();
    if (prev === 'golden') return false;     // Preview New Year's Day: the Xmas event has ended
    if (prev === 'xmasday') return true;     // Preview Xmas Day: Dec 25, event is on
    const remote = xmasRemoteFlag();
    const now = (typeof trustedNow === 'function') ? trustedNow() : Date.now();
    return window.wsXmasEventOn ? window.wsXmasEventOn({ remote, now }) : !!(D.EVENTS && D.EVENTS.xmas.on);
  }
  // Event rules (D.EVENTS.xmas.rules): the event value while the Xmas event is on, the normal value when it is off.
  // forceOn: tests / giftRollDrone's override. Turning EVENTS.xmas.on off restores every normal rule at once.
  function xmasRule(name, forceOn) {
    const r = D.EVENTS && D.EVENTS.xmas && D.EVENTS.xmas.rules && D.EVENTS.xmas.rules[name];
    if (!r) return undefined;
    return (forceOn != null ? forceOn : xmasOn()) ? r.event : r.normal;
  }
  // Refresh the loading-screen class once the full event helper (and any native remote flag) is available.
  try { syncXmasClass(); } catch (e) {}
  // ---- Golden Day loading art + launcher icon (art only; no gameplay). Same gate as the golden drones: goldenDayCtx() = Jan 1 on the
  // pilot's local calendar, judged with trustedNow(), master switch D.EVENTS.newyear.on, test preview / ?forcegolden=1 (never live).
  // known:false = phone without server time and nothing to say otherwise: leave the early (phone-date) guess alone and report nothing.
  function goldenDayDecision() {
    const master = !!(D.EVENTS && D.EVENTS.newyear && D.EVENTS.newyear.on);
    if (!D.GOLDEN_DAY || !master) return { on: false, known: true, master };
    if (goldenOverride()) return { on: !!goldenDayCtx(), known: true, master };
    if (CLOCK_GUARD && serverClockOffset() == null) return { on: false, known: false, master };
    return { on: !!goldenDayCtx(), known: true, master };
  }
  let goldenSynced = null;
  function persistGoldenBoot(on) {
    try {
      const d = new Date(trustedNow());
      const pad = n => (n < 10 ? '0' : '') + n;
      localStorage.setItem('ws-golden-boot', JSON.stringify({ day: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), on: on ? 1 : 0 }));
    } catch (e) {}
  }
  // Toggle html.ws-golden (loading screen art), save today's answer for the next cold start, and tell the native side so the
  // launcher icon / launch theme follow the same answer. Safe to call often: it only acts when the answer changes.
  function syncGoldenClass(force) {
    const g = goldenDayDecision();
    if (!g.known) return null;
    if (!force && goldenSynced === g.on) return g.on;
    goldenSynced = g.on;
    try { document.documentElement.classList.toggle('ws-golden', g.on); } catch (e) {}
    persistGoldenBoot(g.on);
    try { if (NATIVE && window.Android && typeof Android.goldenDayReport === 'function') Android.goldenDayReport(g.on, g.master); } catch (e) {}
    return g.on;
  }
  try { syncGoldenClass(true); } catch (e) {}
  // ---- Gen 2 loading art (Red Giant; art only). The default once Gen 2 is live: same gate as Gen 2 itself, isGen2Live()
  // (D.GEN2_RELEASE 2027-01-02T05:00:00Z on trusted/server time, the ws-gen2-live latch, ?gen2=1/0 on test builds only).
  // ?forcegen2=1/0 forces the art on/off on test builds only (never live). Golden Day wins over it in the CSS.
  // known:false = phone without server time and no latch: leave the early (phone-clock) guess alone and report nothing.
  function gen2SplashOverride() {
    const v = params.get('forcegen2');
    if ((v !== '1' && v !== '0') || !testHooksAllowed()) return null;
    return v === '1';
  }
  function gen2SplashDecision() {
    const fo = gen2SplashOverride();
    if (fo != null) return { on: fo, known: true };
    if (gen2Override() != null) return { on: !!isGen2Live(), known: true };
    try { if (localStorage.getItem(GEN2_LATCH_KEY) === '1') return { on: true, known: true }; } catch (e) {}
    if (CLOCK_GUARD && serverClockOffset() == null) return { on: false, known: false };
    return { on: !!isGen2Live(), known: true };
  }
  let gen2SplashSynced = null;
  function persistGen2Boot(on) {
    try {
      const d = new Date(trustedNow());
      const pad = n => (n < 10 ? '0' : '') + n;
      localStorage.setItem('ws-gen2-boot', JSON.stringify({ day: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), on: on ? 1 : 0 }));
    } catch (e) {}
  }
  // Toggle html.ws-gen2 (loading screen art), save the answer for the next cold start, and tell the native side so the launch
  // theme follows the same answer. Safe to call often: it only acts when the answer changes.
  function syncGen2Splash(force) {
    const g = gen2SplashDecision();
    if (!g.known) return null;
    if (!force && gen2SplashSynced === g.on) return g.on;
    gen2SplashSynced = g.on;
    try { document.documentElement.classList.toggle('ws-gen2', g.on); } catch (e) {}
    persistGen2Boot(g.on);
    try { if (NATIVE && window.Android && typeof Android.gen2SplashReport === 'function') Android.gen2SplashReport(g.on); } catch (e) {}
    return g.on;
  }
  try { syncGen2Splash(true); } catch (e) {}
  function xmasEventWeather() { return (xmasOn() && params.get('xmasweather') !== '0' && xmasRule('weather')) || null; }
  function closeEnvPopover() {
    envPopoverOpen = false;
    const pop = document.getElementById('env-popover');
    if (pop) pop.classList.add('hidden');
  }
  function renderEnvPopover(st) {
    const pop = document.getElementById('env-popover');
    if (!pop) return;
    if (!envPopoverOpen) { pop.classList.add('hidden'); return; }
    const s = st || currentEnvState();
    const sol = s.solar;
    const fmtT = d => d ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
    const sunLine = sol.polar === 'day' ? '24h Daylight' : sol.polar === 'night' ? '24h Night'
      : `Sunrise ${fmtT(sol.sunrise)} · Sunset ${fmtT(sol.sunset)}`;
    const wxBits = [];
    if (s.tempC != null) wxBits.push(fmtTempC(s.tempC));
    if (s.gustsKmh != null) wxBits.push(`Gusts ${fmtSpeedKmh(s.gustsKmh)}`);
    else if (s.windKmh != null) wxBits.push(`Wind ${fmtSpeedKmh(s.windKmh)}`);
    if (!wxBits.length && s.weatherSource === 'fallback') wxBits.push('Local clock');
    const boosted = activeBoostedNames(getSpawnContext(s));
    const boostLine = boosted.length ? `Boosted: ${boosted.slice(0, 3).join(', ')}` : '';
    pop.innerHTML = `<div class="env-pop-head">${E.renderEnvIcon(s)}<div><div class="env-pop-title">${esc(E.formatConditionTitle(s))}</div><div class="env-pop-sub">${esc(wxBits.join(' · ') || 'Active')}</div></div></div>
      <div class="env-pop-sub" style="margin-top:6px;">${esc(sunLine)}</div>
      ${boostLine ? `<div class="env-pop-sub" style="margin-top:3px;color:#0369A1;">${esc(boostLine)}</div>` : ''}
      ${s.demoOverride ? '<span class="env-pop-tag">Demo override</span>' : ''}`;
    pop.classList.remove('hidden');
  }
  // t488 perf: the per-frame fog follow reuses the time/weather state for up to 1 s (syncEnv always recomputes and
  // refreshes this cache, so settings/weather changes still apply immediately).
  let frameEnvCache = null, frameEnvAt = 0;
  function frameEnvState() {
    const now = Date.now();
    if (!frameEnvCache || now - frameEnvAt > 1000) { frameEnvCache = currentEnvState(); frameEnvAt = now; }
    return frameEnvCache;
  }
  // idea 12: soft transitions between day, night and weather map styles: snapshot the old look and fade it out over the new one.
  let envFadeSig = null, envFadeOv = null, envFadeSnap = false, envFadeT = 0;
  function envSigOf(st) { const w = st.weights; return w.day.toFixed(2) + ',' + w.dawn.toFixed(2) + ',' + w.dusk.toFixed(2) + ',' + w.night.toFixed(2) + '|' + st.weather + '|' + (st.windy ? 1 : 0); }
  function envFadeBefore(st, forceMap) {
    envFadeSnap = false;
    try {
      if (!map || !mapReady || !st || !st.weights) return;
      const sig = envSigOf(st);
      const changed = envFadeSig != null && sig !== envFadeSig;
      envFadeSig = sig;
      if (!changed || stack.length) return;
      const mc = map.getCanvas();
      if (!envFadeOv) { envFadeOv = document.createElement('canvas'); envFadeOv.id = 'pv-envfade'; envFadeOv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:9;opacity:0;'; document.getElementById('app').appendChild(envFadeOv); }
      const W = window.innerWidth, H = window.innerHeight, d = window.devicePixelRatio || 1;
      envFadeOv.width = W * d; envFadeOv.height = H * d;
      const g = envFadeOv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
      g.drawImage(mc, 0, 0, W, H);
      const hero = document.getElementById('hero'); if (hero) { const hr = hero.getBoundingClientRect(); try { g.drawImage(hero, hr.left, hr.top, hr.width, hr.height); } catch (e) { } }
      const wc = document.getElementById('weather-canvas'); if (wc) { try { g.drawImage(wc, 0, 0, W, H); } catch (e) { } }
      envFadeOv.style.transition = 'none'; envFadeOv.style.opacity = '1';
      envFadeSnap = true;
    } catch (e) { envFadeSnap = false; }
  }
  function envFadeAfter() {
    if (!envFadeSnap || !envFadeOv) return;
    envFadeSnap = false;
    const ov = envFadeOv;
    requestAnimationFrame(() => requestAnimationFrame(() => { ov.style.transition = 'opacity 1100ms ease-in-out'; ov.style.opacity = '0'; }));
  }
  function syncEnv(forceMap) {
    if (!E) return null;
    const st = currentEnvState();
    frameEnvCache = st; frameEnvAt = Date.now();
    envFadeBefore(st, forceMap);
    E.applyMapTheme(mapReady ? map : null, st, forceMap);
    envFadeAfter();
    if (E.updateDistanceFog) {
      const ref = displayPos || pos;
      let heroPt = null, ptch = 62;
      if (map && mapReady) {
        try {
          heroPt = cameraBusy ? { x: window.innerWidth * 0.5, y: window.innerHeight * 0.71 } : (ref ? map.project([ref.lon, ref.lat]) : null);
          ptch = map.getPitch();
        } catch (e) { }
      }
      E.updateDistanceFog(st, heroPt, ptch);
    }
    E.configureOverlay(st, { hidden: document.visibilityState === 'hidden', paused: stack.length > 0 });
    const btn = document.getElementById('hud-env');
    if (btn) btn.innerHTML = E.renderEnvIcon(st);
    cwSyncIcon(st);
    if (envPopoverOpen) renderEnvPopover(st);
    return st;
  }
  async function refreshWeather(force) {
    if (!pos || !E) return;
    lastWeatherAt = Date.now();
    await E.fetchWeather(pos, force, params.get('noweather') === '1');
    syncEnv();
    if (mapReady) renderSpawns();
  }


  // ------------------------------------------------------------------ compass / weather switch (top-left compass button)
  // While the player rotates, zooms, or drags the map the button shows the compass; about a second after they stop it
  // switches back to the weather icon. Programmatic walking / GPS follow never switches it to the compass.
  // The original separate weather icon (#hud-env) is hidden; its content is reused inside the compass button.
  let cwStillTimer = 0, cwBuilt = false, cwMapBound = null, cwMapUserActive = false;
  function cwBuild() {
    const c = document.getElementById('hud-compass'), env = document.getElementById('hud-env');
    if (!c || cwBuilt) return;
    cwBuilt = true;
    const svg = c.querySelector('svg');
    if (svg) { const cp = document.createElement('span'); cp.className = 'cw-layer cw-cp'; svg.remove(); cp.appendChild(svg); c.appendChild(cp); }
    const wx = document.createElement('span'); wx.className = 'cw-layer cw-wx'; wx.id = 'cw-wx';
    if (env) wx.innerHTML = env.innerHTML;
    c.appendChild(wx);
    c.classList.add('cw-still');
  }
  function cwSyncIcon(st) {
    cwBuild();
    const wx = document.getElementById('cw-wx');
    if (wx && E) { wx.innerHTML = E.renderEnvIcon(st || currentEnvState()); const sv = wx.querySelector('svg'); if (sv) { sv.setAttribute('width', '30'); sv.setAttribute('height', '30'); } }
    const pg = document.getElementById('cw-page');
    if (pg && pg.classList.contains('on')) renderWeatherBoostPage();
  }
  function cwMoving() {
    const c = document.getElementById('hud-compass'); if (!c) return;
    if (cwStillTimer) { clearTimeout(cwStillTimer); cwStillTimer = 0; }
    c.classList.remove('cw-still');
  }
  function cwStopped() {
    if (cwStillTimer) clearTimeout(cwStillTimer);
    cwStillTimer = setTimeout(() => { cwStillTimer = 0; const c = document.getElementById('hud-compass'); if (c) c.classList.add('cw-still'); }, 1000);
  }
  function cwInit() {
    cwBuild();
    cwSyncIcon();
    if (!map || cwMapBound === map) return;
    cwMapBound = map;
    // Only react to MapLibre events triggered directly by a user input event (originalEvent).
    // Custom touch/pointer/wheel gestures in installDragRotate() call cwMoving()/cwStopped() directly.
    // Programmatic walking / GPS follow (jumpTo/easeTo without originalEvent) must never show the compass.
    map.on('movestart', e => { if (e && e.originalEvent) { cwMapUserActive = true; cwMoving(); } });
    map.on('move', e => { if (e && e.originalEvent) { cwMapUserActive = true; cwMoving(); } });
    map.on('moveend', e => { if ((e && e.originalEvent) || cwMapUserActive) { cwMapUserActive = false; cwStopped(); } });
  }
  function weatherBoostPageEl() {
    let pg = document.getElementById('cw-page');
    if (pg) return pg;
    pg = document.createElement('div'); pg.id = 'cw-page';
    document.body.appendChild(pg);
    pg.addEventListener('click', ev => { if (ev.target.closest('.cw-x') || ev.target === pg) closeWeatherBoostPage(); });
    return pg;
  }
  function renderWeatherBoostPage() {
    const pg = weatherBoostPageEl();
    const s = currentEnvState();
    const sol = s.solar || {};
    const fmtT = d => d ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
    const sunLine = sol.polar === 'day' ? '24h Daylight' : sol.polar === 'night' ? '24h Night' : 'Sunrise ' + fmtT(sol.sunrise) + ' · Sunset ' + fmtT(sol.sunset);
    const wxBits = [];
    if (s.tempC != null) wxBits.push(fmtTempC(s.tempC));
    if (s.gustsKmh != null) wxBits.push('Gusts ' + fmtSpeedKmh(s.gustsKmh));
    else if (s.windKmh != null) wxBits.push('Wind ' + fmtSpeedKmh(s.windKmh));
    if (!wxBits.length && s.weatherSource === 'fallback') wxBits.push('Local clock');
    const ctx = getSpawnContext(s);
    const boosted = MON.filter(m => m.spawn && spawnWeight(m.spawn, ctx) > (m.spawn.w == null ? 1 : m.spawn.w));
    const names = activeBoostedNames(ctx);
    const shown = boosted.slice(0, 3);
    const icon = E ? E.renderEnvIcon(s) : '';
    pg.innerHTML = '<button class="cw-x" aria-label="Close">&#10005;</button>' +
      '<div class="cw-top">' + icon + '</div>' +
      '<h1>' + esc(E ? E.formatConditionTitle(s) : '') + '</h1>' +
      '<div class="cw-sub">' + esc(wxBits.join(' · ') || 'Active') + '</div>' +
      '<div class="cw-sun">' + esc(sunLine) + '</div>' +
      (names.length ? '<div class="cw-card"><div class="cw-h">' + esc('Boosted: ' + names.slice(0, 3).join(', ')) + '</div>' +
        '<div class="cw-row">' + shown.map(m => '<div class="cw-it"><img src="' + monSrc(m.num) + '" alt="" draggable="false"><div class="cw-nm">' + esc(m.name) + '</div><div class="cw-ty">' + esc(m.type || '') + '</div></div>').join('') + '</div></div>' : '') +
      (s.demoOverride ? '<span class="cw-demo">Demo override</span>' : '');
  }
  function openWeatherBoostPage() { const pg = weatherBoostPageEl(); renderWeatherBoostPage(); pg.classList.remove('close'); pg.classList.add('pre'); pg.classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => pg.classList.remove('pre'))); }
  function closeWeatherBoostPage() { const pg = document.getElementById('cw-page'); if (!pg || !pg.classList.contains('on')) return; pg.classList.add('close'); pg.classList.remove('on'); setTimeout(() => pg.classList.remove('close'), 300); }

  // ------------------------------------------------------------------ wild spawns (deterministic per window)
  const CELL_LAT = 0.0012, CELL_LON = 0.0016;
  let spawns = [];
  const bucketNow = () => Math.floor(Date.now() / (((D.SPAWN_BALANCE && D.SPAWN_BALANCE.bucketMinutes) || 10) * 60 * 1000));
  function getSpawnContext(st) {
    const s = st || (E ? currentEnvState() : { timeOfDay: 'day', weather: 'clear', windy: false, weatherTags: ['clear'] });
    return { timeOfDay: s.timeOfDay, weather: s.weather, windy: !!s.windy, weatherTags: s.weatherTags || [s.weather] };
  }
  const speciesEntry = item => typeof item === 'string' ? { name: item, w: 1 } : Object.assign({ w: 1 }, item);
  function spawnWeight(entry, ctx) {
    let w = entry.w == null ? 1 : entry.w;
    if (entry.spawnTimes && entry.spawnTimes.length) {
      if (entry.spawnTimes.includes(ctx.timeOfDay)) w *= (entry.timeBoost || 2.5);
      else if (entry.onlyTimes) w = 0;
    }
    if (entry.spawnWeather && entry.spawnWeather.length) {
      const tags = ctx.weatherTags || [ctx.weather];
      if (entry.spawnWeather.some(tag => tags.includes(tag))) w *= (entry.weatherBoost || 2.5);
      else if (entry.onlyWeather) w = 0;
    }
    return w;
  }
  // b23: Unified Shared Map — level-independent world spawn pool + deterministic per-player substitution when gated.
  function monMinLvl(m) {
    const e = m.spawn || {};
    const sb = D.SPAWN_BALANCE || {};
    const tier = (sb.tiers && sb.tiers[m.rarity]) || null;
    const minByNum = (sb.minLvlByNum && sb.minLvlByNum[m.num]) || 1;
    return Math.max(tier ? tier.minLvl : 1, e.minLvl || 1, minByNum, m.starter ? (sb.starterMinLvl || 10) : 1);
  }
  function monWorldWeight(m, ctx) {
    const e = m.spawn || { w: 1 };
    const sb = D.SPAWN_BALANCE || {};
    const tier = (sb.tiers && sb.tiers[m.rarity]) || null;
    const onlyTimes = (Array.isArray(sb.onlyTimesByNum) && sb.onlyTimesByNum.includes(m.num)) || !!e.onlyTimes;
    const baseW = tier ? tier.weight : (e.w == null ? 1 : e.w);
    const merged = Object.assign({}, e, { w: baseW, onlyTimes });
    let w = spawnWeight(merged, ctx);
    if (ctx && ctx.inPark && Array.isArray(sb.parkBiomeByNum) && sb.parkBiomeByNum.includes(m.num)) {
      w *= (sb.parkBoost || 1.8);
    }
    if (m.starter) w *= (sb.starterFactor || e.starterFactor || 0.25);
    else if (e.starterFactor) w *= e.starterFactor;
    if (isXmasSpecies(m.num)) w *= xmasRule('wildVariantWeightBoost');   // event 2 / normal 1 (D.EVENTS.xmas.rules)
    return w;
  }
  function activeBoostedNames(ctx) {
    if (MON.length) return MON.filter(m => spawnWeight(m.spawn, ctx) > m.spawn.w).map(m => m.name);
    const src = (D.SPAWN_TABLE && D.SPAWN_TABLE.length) ? D.SPAWN_TABLE : D.SPECIES;
    return src.map(speciesEntry).filter(e => spawnWeight(e, ctx) > (e.w == null ? 1 : e.w)).map(e => e.name);
  }
  function supercellWorldPool(sx, sy, bucket, envTag, ctx, inPark) {
    const sb = D.SPAWN_BALANCE || {};
    const cellCtx = Object.assign({}, ctx, { inPark });
    let pool = MON.map(m => ({ m, w: monWorldWeight(m, cellCtx) })).filter(e => e.w > 0);
    if (!pool.length) pool = MON.filter(m => m.rarity === 'common' && !m.starter).map(m => ({ m, w: 1 }));
    if (pool.length > 6) {
      const vr = rngFrom(`${D.WORLD_SEED}|var|${sx}|${sy}|${bucket}|${envTag}`);
      const keepN = Math.max(5, Math.round(pool.length * (sb.supercellKeepRatio || 0.58)));
      const rem = pool.slice(), picked = [];
      while (picked.length < keepN && rem.length) {
        const chosen = pickWeighted(rem, vr);
        picked.push(chosen);
        rem.splice(rem.indexOf(chosen), 1);
      }
      pool = picked;
    }
    return pool;
  }
  function substituteGatedMon(worldMon, cellPool, playerLvl, key, excludeNums) {
    let elig = cellPool.filter(e => playerLvl >= monMinLvl(e.m));
    if (!elig.length) {
      elig = MON.filter(m => !m.starter && playerLvl >= monMinLvl(m)).map(m => ({ m, w: 1 }));
    }
    if (!elig.length) elig = MON.filter(m => m.rarity === 'common' && !m.starter).map(m => ({ m, w: 1 }));
    if (excludeNums && excludeNums.size) {
      let fresh = elig.filter(e => !excludeNums.has(e.m.num));
      if (!fresh.length) {
        fresh = MON.filter(m => !m.starter && playerLvl >= monMinLvl(m) && !excludeNums.has(m.num)).map(m => ({ m, w: 1 }));
      }
      if (fresh.length) elig = fresh;
    }
    const sameType = elig.filter(e => e.m.type === worldMon.type);
    const subPool = sameType.length ? sameType : elig;
    const sr = rngFrom(`${key}|sub`);
    // NWC-EVENT (KEEP: swapNwcOnly call, wild pool)
    return swapNwcOnly(pickWeighted(subPool, sr).m, subPool.map(e => e.m), key);
  }
  const BEACON_BUBBLE_STEP_M = 30;
  // t477u: Beacon drones arrive in small waves every BEACON_WAVE_MS instead of one big crowd per 10-minute spawn
  // refresh. Each wave gets 1/BEACON_WAVES_PER_CYCLE of the old batch, so the total over the 30 minutes is unchanged.
  // Each wave's drones live one spawn refresh (10 min) from the wave start.
  const BEACON_WAVE_MS = (Number(D.BEACON_WAVE_MINUTES) || 2) * 60 * 1000;
  const BEACON_BUCKET_MS = () => ((D.SPAWN_BALANCE && D.SPAWN_BALANCE.bucketMinutes) || 10) * 60 * 1000;
  const BEACON_WAVES_PER_CYCLE = () => Math.max(1, Math.round(BEACON_BUCKET_MS() / BEACON_WAVE_MS));
  const BEACON_SLOT_MS = BEACON_WAVE_MS;
  const beaconSlotNow = (now = trustedNow()) => Math.floor(now / BEACON_SLOT_MS);
  const beaconWaveNow = beaconSlotNow;
  const beaconRemainingMs = (now = trustedNow()) => Math.max(0, (Number(save && save.beaconUntil) || 0) - now);
  const isBeaconActive = (now = trustedNow()) => beaconRemainingMs(now) > 0;
  function formatBeaconTimer(ms) {
    const tot = Math.max(0, Math.ceil(ms / 1000));
    const mm = String(Math.floor(tot / 60)).padStart(2, '0');
    const ss = String(tot % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }
  let beaconAnchor = null;
  let lastBeaconHudSec = -1;
  function updateBeaconHud(now = trustedNow()) {
    const pill = $('#hud-beacon'), tm = $('#hud-beacon-time');
    if (!pill || !tm) return;
    const rem = beaconRemainingMs(now);
    if (rem <= 0) {
      pill.classList.add('hidden');
      lastBeaconHudSec = -1;
      return;
    }
    const sec = Math.ceil(rem / 1000);
    pill.classList.remove('hidden');
    if (sec !== lastBeaconHudSec) {
      lastBeaconHudSec = sec;
      tm.textContent = formatBeaconTimer(rem);
    }
    matchStickPillToBeacon();
  }
  function checkBeaconExpiry(now = trustedNow()) {
    if (!save || !(Number(save.beaconUntil) > 0)) return false;
    if (now < Number(save.beaconUntil)) {
      updateBeaconHud(now);
      return false;
    }
    save.beaconUntil = 0;
    beaconAnchor = null;
    persist();
    updateBeaconHud(now);
    refreshItemBags();
    if (mapReady) renderSpawns();
    if (!params.get('shot')) toast('Beacon ran out', 'warn', 'beacon-expired');
    return true;
  }
  function activateBeacon(now = trustedNow()) {
    if (isBeaconActive(now)) return false;
    if (!save.items || (save.items.beacon || 0) <= 0) return false;
    save.items.beacon = Math.max(0, (save.items.beacon || 0) - 1);
    save.beaconUntil = now + (D.BEACON_DURATION_MS || (30 * 60 * 1000));
    beaconAnchor = pos ? { lat: pos.lat, lon: pos.lon } : null;
    persist();
    updateBeaconHud(now);
    refreshItemBags();
    if (mapReady) renderSpawns();
    playSfx('super');
    toast('Beacon active for 30:00! 3× local spawns', 'good', 'beacon-active');
    return true;
  }
  // ---- Stick Time (2x XP). Boost end time lives in save.stickTimeUntil so it survives restarts.
  let lastStickHudSec = -1, lastStickSolo = null, lastBeaconPillBox = null;
  // Stick Time pill is icon + MM:SS only, and must be the exact same width and height as the Beacon pill above it.
  function matchStickPillToBeacon() {
    const bc = $('#hud-beacon'), st = $('#hud-stick');
    if (!st) return;
    if (st.classList.contains('hidden')) {
      st.style.width = '';
      st.style.height = '';
      return;
    }
    if (bc && !bc.classList.contains('hidden')) {
      st.style.width = '';
      st.style.height = '';
      const r = bc.getBoundingClientRect();
      lastBeaconPillBox = { w: r.width, h: r.height };
    }
    if (lastBeaconPillBox) {
      st.style.boxSizing = 'border-box';
      st.style.width = lastBeaconPillBox.w + 'px';
      st.style.height = lastBeaconPillBox.h + 'px';
    }
  }
  function updateStickHud(now = trustedNow()) {
    const pill = $('#hud-stick'), tm = $('#hud-stick-time');
    if (!pill || !tm) return;
    const rem = stickTimeRemainingMs(now);
    if (rem <= 0) {
      pill.classList.add('hidden');
      lastStickHudSec = -1;
      matchStickPillToBeacon();
      return;
    }
    const sec = Math.ceil(rem / 1000);
    pill.classList.remove('hidden');
    const solo = !isBeaconActive(now);              // directly under the Beacon timer; takes the Beacon's spot when none is running
    if (solo !== lastStickSolo) { lastStickSolo = solo; pill.classList.toggle('solo', solo); }
    if (sec !== lastStickHudSec) {
      lastStickHudSec = sec;
      tm.textContent = formatBeaconTimer(rem);
    }
    matchStickPillToBeacon();
  }
  function checkStickTimeExpiry(now = trustedNow()) {
    if (!save || !(Number(save.stickTimeUntil) > 0)) return false;
    if (now < Number(save.stickTimeUntil)) {
      updateStickHud(now);
      return false;
    }
    save.stickTimeUntil = 0;
    persist();
    updateStickHud(now);
    refreshItemBags();
    if (!params.get('shot')) toast('Stick Time ran out', 'warn', 'stick-expired');
    return true;
  }
  function activateStickTime(now = trustedNow()) {
    if (!save.items || (save.items.stick || 0) <= 0) return false;
    save.items.stick = Math.max(0, (save.items.stick || 0) - 1);
    const dur = D.STICK_TIME_DURATION_MS || (30 * 60 * 1000);
    const base = Math.max(now, Number(save.stickTimeUntil) || 0);   // a second one while active stacks: +30 min on the clock
    save.stickTimeUntil = base + dur;
    persist();
    updateStickHud(now);
    refreshItemBags();
    playSfx('super');
    toast(`Stick Time! 2× XP for ${formatBeaconTimer(save.stickTimeUntil - now)}`, 'good', 'stick-active');
    return true;
  }
  function openStickTimeDialog() {
    const it = D.ITEMS.stick, qty = Number((save.items && save.items.stick) || 0);
    const rem = stickTimeRemainingMs();
    const dur = D.STICK_TIME_DURATION_MS || (30 * 60 * 1000);
    const status = rem > 0
      ? `Active now: ${formatBeaconTimer(rem)} left. Using another adds 30:00 (total ${formatBeaconTimer(rem + dur)}).`
      : 'Not active. Lasts 30:00 once you use it.';
    const html = `<div class="stick-dlg">
      <div class="stick-dlg-ic">${itemIcon('stick', 96)}</div>
      <div class="stick-dlg-rar">rare · ×${qty} in bag</div>
      <div class="big-title stick-dlg-title">Stick Time</div>
      <div class="stick-dlg-desc">${esc(it.desc)}</div>
      <div class="stick-dlg-line">⭐ Doubles XP from fights, walking, achievements and Robot Lady.</div>
      <div class="stick-dlg-status" id="stick-dlg-status">${esc(status)}</div>
      <div class="stick-dlg-btns"><button class="btn-ghost" data-close>Cancel</button><button class="btn-primary" id="stick-dlg-use">${rem > 0 ? 'Use & add 30 min' : 'Use Stick Time'}</button></div>
    </div>`;
    const el = openLayer(html, { sheet: true });
    el.dataset.stickDlg = '1';
    wireClose(el);
    hydrate(el);
    $('#stick-dlg-use', el).onclick = () => { if (activateStickTime()) { closeLayerEl(el); const top = stack[stack.length - 1]; if (top && top.el && top.el.dataset && top.el.dataset.itemBag === '1') closeTop(); } };
    return el;
  }
  // ---- GoodBang GiftCard: always orders 1 drone (uncommon..epic, shiny possible) that arrives 24 h later.
  const giftCardRegular = () => (xmasRule('giftcardSource') || 'regular') === 'regular';   // 'snowman' = event-only drops while the Xmas event is on; normal = regular (D.EVENTS.xmas.rules)
  function giftDelayMs() { return (D.GIFTCARD && D.GIFTCARD.delayMs) || 24 * 3600 * 1000; }
  function rollParkGiftDrop(rngFn = rand) {
    if (!giftCardRegular()) return null;
    const rate = Number(D.GIFTCARD && D.GIFTCARD.parkDropRate) || 0.01;
    return rngFn() < rate ? 'giftcard' : null;
  }
  // Rolls the mystery drone for one order. rarity first (weights from data.js), then a species of that rarity.
  function giftRollDrone(rng = rand, xmasOverride) {
    const W = (D.GIFTCARD && D.GIFTCARD.rarityWeights) || { uncommon: 50, rare: 36, epic: 14 };
    const tier = pickWeighted(['uncommon', 'rare', 'epic'].map(id => ({ k: id, w: Number(W[id]) || 0 })).filter(x => x.w > 0), rng).k;
    const xm = (xmasOverride != null ? !!xmasOverride : xmasOn());
    const XR = k => xmasRule(k, xm);   // event value while the Xmas event is on, normal value otherwise (D.EVENTS.xmas.rules)
    const variants = XR('giftcardVariantSpecies') || [];
    // Xmas: the variant species join their tier (a common one joins the uncommon tier) with extra weight.
    const pool = MON.filter(m => !m.starter && (m.rarity === tier || (tier === 'uncommon' && m.rarity === 'common' && variants.includes(m.num))))
      .map(m => ({ k: m, w: variants.includes(m.num) ? (Number(XR('giftcardVariantWeight')) || 1) : 1 }));
    // NWC-EVENT (KEEP: swapNwcOnly call, gift card)
    const m = regionRareSwap(swapNwcOnly((pool.length ? pickWeighted(pool, rng).k : null) || MON.find(x => !x.starter && x.rarity === tier), pool.map(e => e.k), 'giftcard|' + tier), () => 'giftcard|' + Math.random());   // not rng: a swap must never shift the shiny / sex / IV rolls after it
    const isVariant = variants.includes(m.num);
    const baseOdds = Number(D.GIFTCARD && D.GIFTCARD.shinyOdds) || shinyOdds();
    const odds = baseOdds / (isVariant ? (Number(XR('giftcardVariantShinyMult')) || 1) : (Number(XR('giftcardShinyMult')) || 1));
    const shiny = rng() * odds < 1;
    const sex = rng() < 0.5 ? 'f' : 'm';
    const ivs = [Math.floor(rng() * 12), Math.floor(rng() * 12), Math.floor(rng() * 12)];
    const fhp = D.GIFTCARD && D.GIFTCARD.fullHpChance != null ? Number(D.GIFTCARD.fullHpChance) : 0.5;
    const out = { mon: m.num, sex, shiny, ivs, rarity: m.rarity, fullHp: rng() < fhp };
    if (isVariant) out.xmasVariant = true;
    return out;
  }
  const giftMaxOrders = () => Number(D.GIFTCARD && D.GIFTCARD.maxOpenOrders) || 10;
  const formatHMS = ms => {
    const t = Math.max(0, Math.ceil(ms / 1000));
    return `${String(Math.floor(t / 3600)).padStart(2, '0')}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  };
  const giftBagSpace = () => !!(save.droneBag && save.droneBag.owned && bagCount() < save.droneBag.cap);
  function giftCardBlockReason() {
    if (!save.droneBag || !save.droneBag.owned) return 'You need a Drone Bag (Lv.5) to receive the package.';
    if (fight && !fight.over) return 'Use GoodBang GiftCard on the overworld map, not during a fight.';
    if ((save.giftOrders || []).length >= giftMaxOrders()) return `You already have ${giftMaxOrders()} GoodBang orders on the way. Wait for one to arrive first (your card is safe).`;
    return null;
  }
  function orderGiftCard(now = trustedNow(), rng = rand) {
    if (!save.items || (save.items.giftcard || 0) <= 0) return null;
    if (giftCardBlockReason()) return null;
    save.items.giftcard = Math.max(0, save.items.giftcard - 1);
    if (!Array.isArray(save.giftOrders)) save.giftOrders = [];
    const order = { id: `gb-${now.toString(36)}-${Math.floor(rng() * 1e6).toString(36)}`, orderedAt: now, readyAt: now + giftDelayMs(), drone: giftRollDrone(rng) };
    const buyLL = playerGeoLL();   // shop geotag: the player's spot when the order was placed (the drone arrives 24 h later)
    if (buyLL) { order.buyLat = Math.round(buyLL.lat * 1e4) / 1e4; order.buyLon = Math.round(buyLL.lon * 1e4) / 1e4; }
    save.giftOrders.push(order);
    persist();
    refreshItemBags();
    playSfx('buy');
    toast('GoodBang order placed! Your drone arrives in 24 hours ✈️', 'good', 'gb-ordered');
    return order;
  }
  let giftFullNoticed = false, giftArrivalEl = null;
  function deliverGiftOrder(o, now = trustedNow()) {
    save.giftOrders = save.giftOrders.filter(x => x.id !== o.id);
    const dd = o.drone;
    const d = makeMonDrone(dd.mon, { id: `d-${o.id}`, rarity: dd.rarity, sex: dd.sex, shiny: dd.shiny, ivs: dd.ivs, hp: dd.fullHp ? null : 0, origin: 'GoodBang', caughtAt: now, caughtPlace: 'GoodBang (from China)' });
    if (dd.xmasVariant) d.xmasVariant = true;
    if (dd.golden) d.golden = true;
    if (dd.fullHp) setDroneHp(d, droneStats(d).maxHp);   // arrived in perfect shape
    d.shopBought = true;
    if (geoLLOk(o.buyLat, o.buyLon)) { d.caughtLat = Number(o.buyLat); d.caughtLon = Number(o.buyLon); const g = geoCacheGet(d.caughtLat, d.caughtLon); if (g) d.caughtGeo = g; }
    save.drones.push(d);
    geoTagDrone(d);   // city looked up in the background
    const isNew = dexStateOf(dexKey(d.mon, false)) < 2;
    markDex(d.mon, true, d.shiny);
    if (d.xmasVariant) markDexXmas(d.mon, true, false);
    save.journal.giftDrones = (save.journal.giftDrones || 0) + 1;
    persist();
    giftFullNoticed = false;
    refreshDroneViews();
    return { drone: d, isNew };
  }
  // Called at launch, on resume and every second. Delivers at most one due order at a time, never mid-fight or over another screen.
  function checkGiftOrders(now = trustedNow()) {
    if (!gameStarted || !save || !Array.isArray(save.giftOrders) || !save.giftOrders.length) return null;
    if (giftArrivalEl && giftArrivalEl.isConnected) return null;
    if (fight && !fight.over) return null;
    const due = save.giftOrders.filter(o => o.readyAt <= now && !gen2Hidden(o.drone && o.drone.mon)).sort((a, b) => a.readyAt - b.readyAt);   // GEN2-LOCK: a Gen 2 order waits for the unlock
    if (!due.length) return null;
    if (!giftBagSpace()) {
      if (!giftFullNoticed) {
        giftFullNoticed = true;
        toast(`📦 Your GoodBang package arrived, but your Drone Bag is full (${bagCount()}/${save.droneBag.cap || 0}). Make room and it will be delivered.`, 'warn', 'gb-full');
      }
      return null;
    }
    if (levelUpShowing || stack.length || document.getElementById('dex-reveal') || document.getElementById('shiny-intro')) return null;
    const res = deliverGiftOrder(due[0], now);
    openGiftArrival(res.drone, res.isNew);
    return res;
  }
  // Debug only (reached through __ws by the smoke tests; there is no player-facing way to skip the wait).
  function giftDebugFastForward(id) {
    let n = 0;
    for (const o of save.giftOrders || []) if (!id || o.id === id) { o.readyAt = Date.now() - 1000; n++; }
    persist();
    return n;
  }
  function openGiftArrival(d, isNew, opts) {
    opts = opts || {};
    const prev = document.getElementById('gb-arrival');
    if (prev) prev.remove();
    const rar = rarityById(d.rarity), sp = monByNum(d.mon);
    const wrap = document.createElement('div');
    wrap.className = 'gb-arrive-wrap' + (d.shiny ? ' shiny' : '') + (d.golden ? ' golden' : '') + (opts.spirit ? ' spirit' : '');
    wrap.id = 'gb-arrival';
    wrap.innerHTML = `<div class="gb-arrive-sun"></div>
      <div class="gb-arrive-kicker">${opts.spirit ? '✨ Christmas Spirit delivery' : '✈️ GoodBang delivery'}</div>
      <div class="gb-arrive-title">${opts.spirit ? 'The Christmas Spirit left you a gift!' : 'Your GoodBang package arrived!'}</div>
      <div class="gb-arrive-stage" id="gb-stage">
        ${opts.spirit ? '<div class="gb-arrive-box gb-spirit-orb"></div>' : '<img class="gb-arrive-box" src="img/items/giftcard.webp" alt="" draggable="false">'}
        <div class="gb-arrive-mon" id="gb-mon">${droneArt(d, 190)}</div>
      </div>
      <div class="gb-arrive-banner" id="gb-banner">
        ${d.shiny ? '<div class="gb-arrive-shiny">✦ SHINY! ✦</div>' : ''}${d.golden ? '<div class="gb-arrive-shiny gb-arrive-golden">★ GOLDEN! ★</div>' : ''}
        <div class="gb-arrive-name">${esc(d.name)}${sexGlyph(d)}${variantPills(d)}${xmasPill(d)}${isNew ? '<span class="new-dex-badge">NEW</span>' : ''}</div>
        <div class="gb-arrive-sub"><span class="rarity-pill rarity-${esc(d.rarity)}">${esc(rar.label)}</span>${sp ? ` ${esc(sp.icon + ' ' + sp.type)}` : ''}</div>
        ${opts.spirit && Array.isArray(d.ivs) ? `<div class="gb-arrive-ivs">⭐ Christmas Spirit quality · IVs ${d.ivs.join(' · ')}</div>` : ''}
        <div class="gb-arrive-hp ${d.hp > 0 ? 'ok' : 'hurt'}">${d.hp > 0 ? '📦✨ Arrived in perfect shape! Full HP' : '📦💥 Took a beating in shipping. Repair before flying'}</div>
        <div class="gb-arrive-note">Added to your Drone Bag</div>
      </div>
      <div class="gb-arrive-tap" id="gb-tap">Tap anywhere to continue</div>`;
    document.body.appendChild(wrap);
    giftArrivalEl = wrap;
    const reveal = () => {
      if (wrap.classList.contains('open')) return;
      wrap.classList.add('open');
      playSfx(d.shiny ? 'shiny' : 'super');
      if (d.shiny) attachShinyTwinkles(wrap.querySelector('#gb-stage'));
      if (d.golden) attachShinyTwinkles(wrap.querySelector('#gb-stage'), { golden: true });
    };
    const timer = setTimeout(reveal, 900 * SLOWMO);
    let closed = false;
    wrap.onclick = () => {
      if (!wrap.classList.contains('open')) { clearTimeout(timer); reveal(); return; }
      if (closed) return; closed = true;
      wrap.remove(); giftArrivalEl = null;
      setTimeout(() => checkGiftOrders(), 400);
    };
    return wrap;
  }
  function giftOrdersHtml(now = trustedNow()) {
    const list = (save.giftOrders || []).slice().sort((a, b) => a.readyAt - b.readyAt);
    if (!list.length) return '';
    const full = !giftBagSpace();
    const rows = list.map((o, i) => {
      const rem = o.readyAt - now;
      const total = giftDelayMs();
      const pct = clamp(Math.round(100 * (1 - rem / total)), 0, 100);
      const sub = rem > 0 ? `Arrives in <b>${formatHMS(rem)}</b>` : (full ? `Arrived · Drone Bag full (${bagCount()}/${(save.droneBag && save.droneBag.cap) || 0}). Make room!` : 'Arriving…');
      return `<div class="gb-order${rem <= 0 ? ' due' : ''}" data-order="${esc(o.id)}"><div class="gb-order-ic">${itemIcon('giftcard', 34)}</div>
        <div class="gb-order-info"><div class="gb-order-title">GoodBang order${list.length > 1 ? ` #${i + 1}` : ''} · mystery drone</div><div class="gb-order-sub">${sub}</div>
        <div class="gb-order-bar"><i style="width:${pct}%"></i></div></div><span class="gb-order-plane">✈️</span></div>`;
    }).join('');
    // Xmas update G: a collapsible dropdown (closed by default) with the count in the header.
    return `<details class="gb-orders-drop"${giftOrdersOpen ? ' open' : ''}><summary class="gb-orders-head" id="gb-orders-head">📦 GoodBang orders (${list.length}/${giftMaxOrders()})<span class="gb-orders-caret">▾</span></summary>${rows}</details>`;
  }
  let giftOrdersOpen = false;
  function openGiftCardDialog() {
    const it = D.ITEMS.giftcard, qty = Number((save.items && save.items.giftcard) || 0);
    const pending = (save.giftOrders || []).length;
    const html = `<div class="stick-dlg gb-dlg">
      <div class="stick-dlg-ic gb-dlg-ic">${itemIcon('giftcard', 96)}</div>
      <div class="stick-dlg-rar gb-dlg-rar">rare · ×${qty} in bag</div>
      <div class="big-title stick-dlg-title">GoodBang GiftCard</div>
      <div class="stick-dlg-desc">${esc(it.desc)}</div>
      <div class="stick-dlg-line">✈️ Ordered from China through GoodBang. Takes 24 hours, even if the app is closed.</div>
      <div class="stick-dlg-line">🎲 Uncommon to Epic drone${xmasOn() ? ', with a boosted ✦ shiny chance for the Xmas event' : ', with the normal chance of a ✦ shiny'}. Up to ${giftMaxOrders()} orders at a time.</div>
      <div class="stick-dlg-status gb-dlg-status" id="gb-dlg-status">${pending ? `${pending} order${pending > 1 ? 's' : ''} on the way. Each card is its own order.` : 'No orders yet. The drone is a surprise.'}</div>
      <div class="stick-dlg-btns"><button class="btn-ghost" data-close>Cancel</button><button class="btn-primary" id="gb-dlg-use">Order a drone</button></div>
    </div>`;
    const el = openLayer(html, { sheet: true });
    el.dataset.giftDlg = '1';
    wireClose(el);
    hydrate(el);
    $('#gb-dlg-use', el).onclick = () => {
      const why = giftCardBlockReason();
      if (why) { toast(why, 'warn'); return; }
      if (orderGiftCard()) { closeLayerEl(el); const top = stack[stack.length - 1]; if (top && top.el && top.el.dataset && top.el.dataset.itemBag === '1') top.el._refresh && top.el._refresh(); }
    };
    return el;
  }
  let beaconBatches = [];                     // t332u: stored beacon drone batches {bucket, center, entries}
  const BEACON_BATCH_REUSE_M = 70;
  const beaconTrail = [];
  let beaconTrailLastT = 0;
  function drawBeaconFx(t, now, overworldHidden) {
    const c = $('#beacon-fx');
    if (!c) return;
    if (!gameStarted || overworldHidden || !isBeaconActive(now)) {
      if (!c.classList.contains('hidden')) c.classList.add('hidden');
      beaconTrail.length = 0;
      beaconTrailLastT = 0;
      return;
    }
    if (c.classList.contains('hidden')) c.classList.remove('hidden');
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(2, Math.max(1.5, window.devicePixelRatio || 2));
    const px = Math.round(240 * dpr);
    if (c.width !== px || c.height !== px) { c.width = px; c.height = px; }
    const sec = t * 0.001;
    // Randomized wandering figure-eight/orbital path around player avatar
    const ang = sec * 3.15 + Math.sin(sec * 0.93) * 1.55 + Math.cos(sec * 0.47) * 1.05;
    const rx = 52 + 24 * Math.sin(sec * 1.41 + 0.6) + 9 * Math.cos(sec * 2.71);
    const ry = 33 + 16 * Math.cos(sec * 1.17 - 0.4) + 7 * Math.sin(sec * 2.29);
    const bx = 120 + Math.cos(ang) * rx + Math.sin(sec * 3.2) * 8;
    const by = 104 + Math.sin(ang) * ry + Math.cos(sec * 2.6) * 7;
    if (!beaconTrailLastT || (t - beaconTrailLastT) >= 12) {
      beaconTrailLastT = t;
      beaconTrail.push({ x: bx, y: by, t });
      while (beaconTrail.length > 78 || (beaconTrail.length > 2 && (t - beaconTrail[0].t) > 1550)) beaconTrail.shift();
    }
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, 240, 240);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Long glowing neon green trail/streak behind buddy drone dot
    for (let i = 1; i < beaconTrail.length; i++) {
      const p0 = beaconTrail[i - 1], p1 = beaconTrail[i];
      const u = i / (beaconTrail.length - 1);
      const fade = Math.pow(u, 1.45);
      ctx.strokeStyle = `rgba(34, 197, 94, ${(0.28 * fade).toFixed(3)})`;
      ctx.lineWidth = 2.6 + 10.0 * u;
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();

      ctx.strokeStyle = `rgba(74, 222, 128, ${(0.62 * fade).toFixed(3)})`;
      ctx.lineWidth = 1.6 + 5.0 * u;
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();

      ctx.strokeStyle = `rgba(184, 255, 60, ${(0.98 * fade).toFixed(3)})`;
      ctx.lineWidth = 1.0 + 2.4 * u;
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
    }
    // Bright neon buddy dot + soft outer aura
    const grad = ctx.createRadialGradient(bx, by, 0.5, bx, by, 15);
    grad.addColorStop(0, 'rgba(236, 255, 176, 1)');
    grad.addColorStop(0.32, 'rgba(163, 255, 18, 0.95)');
    grad.addColorStop(0.65, 'rgba(34, 197, 94, 0.48)');
    grad.addColorStop(1, 'rgba(34, 197, 94, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(bx, by, 15, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#B8FF3C';
    ctx.strokeStyle = '#14532D';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(bx, by, 4.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(bx - 1, by - 1, 2.0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  const POI_SPAWN_KINDS = new Set(['propstop', 'gym', 'battle', 'shop', 'bando', 'merch', 'casino']);
  function spawnFitsBuffers(lat, lon, existingSpawns, poiSpots, poiBufM, droneBufM) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
    const pt = { lat, lon };
    for (const s of poiSpots) {
      if (distM(pt, s) < poiBufM) return false;
    }
    for (const sp of existingSpawns) {
      if (distM(pt, sp) < droneBufM) return false;
    }
    return true;
  }
  function nudgeWorldSpawnPos(lat, lon, existingSpawns, poiSpots, poiBufM, droneBufM, r) {
    if (spawnFitsBuffers(lat, lon, existingSpawns, poiSpots, poiBufM, droneBufM)) return { lat, lon };
    let anchor = { lat, lon };
    let baseAngle = r() * Math.PI * 2;
    let closestSpot = null, closestD = Infinity;
    for (const s of poiSpots) {
      const d = distM(anchor, s);
      if (d < poiBufM && d < closestD) { closestD = d; closestSpot = s; }
    }
    if (closestSpot) {
      anchor = { lat: closestSpot.lat, lon: closestSpot.lon };
      baseAngle = Math.atan2(lat - closestSpot.lat, lon - closestSpot.lon);
    }
    for (let attempt = 0; attempt < 12; attempt++) {
      const a = baseAngle + attempt * 0.523599;
      const rad = closestSpot ? (poiBufM + 4 + (attempt % 4) * 9) : (droneBufM + 4 + (attempt % 4) * 8);
      const pt = offsetLL(anchor.lat, anchor.lon, Math.cos(a) * rad, Math.sin(a) * rad);
      if (spawnFitsBuffers(pt.lat, pt.lon, existingSpawns, poiSpots, poiBufM, droneBufM)) return pt;
    }
    return null;
  }
  function computePoiSpawns(cx0, cy0, bucket, envTag, baseCtx, playerLvl, existingOut, poolCache, poiSpots, poiBufM, droneBufM, ph) {
    const sb = D.SPAWN_BALANCE || {};
    const rollsCfg = sb.poiSpawnRolls || {
      gym:      { max: 2, p1: 0.92, p2: 0.55 },
      battle:   { max: 2, p1: 0.88, p2: 0.45 },
      propstop: { max: 2, p1: 0.82, p2: 0.35 },
      shop:     { max: 2, p1: 0.78, p2: 0.30 }
    };
    const poiMaxDistM = sb.poiMaxDistM != null ? sb.poiMaxDistM : 76;
    const minRingM = poiBufM + 4;
    const visiblePois = poiSpots
      .filter(s => Math.abs(Math.floor(s.lon / CELL_LON) - cx0) <= 3 && Math.abs(Math.floor(s.lat / CELL_LAT) - cy0) <= 3)
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const added = [];
    for (const spot of visiblePois) {
      const cfg = rollsCfg[spot.kind];
      if (!cfg) continue;
      const r = rngFrom(`${D.WORLD_SEED}|poi|${spot.id}|${bucket}|${envTag}`);
      const r1 = r(), r2 = r();
      let n = 0;
      const phK = ph ? ph.spawnMult : 1;   // Hump Day PowerHour: x1.3 odds, capped at a sure thing
      if (r1 < Math.min(1, cfg.p1 * phK)) n++;
      if (n > 0 && cfg.max >= 2 && r2 < Math.min(1, cfg.p2 * phK)) n++;
      if (!n) continue;
      const scx = Math.floor(spot.lon / CELL_LON), scy = Math.floor(spot.lat / CELL_LAT);
      const sx = Math.floor(scx / 4), sy = Math.floor(scy / 4);
      const inPark = (baseCtx && 'inPark' in baseCtx)
        ? !!baseCtx.inPark
        : (spot.kind === 'battle' || spot.kind === 'gym' || spot.kind === 'bando' || poiSpots.some(s => (s.kind === 'battle' || s.kind === 'gym' || s.kind === 'bando') && distM(spot, s) <= 240));
      const pk = `${sx}:${sy}:${inPark ? 1 : 0}`;
      let cellPool = poolCache.get(pk);
      if (!cellPool) {
        cellPool = supercellWorldPool(sx, sy, bucket, envTag, baseCtx, inPark);
        poolCache.set(pk, cellPool);
      }
      const allPlaced = existingOut.concat(added);
      const baseAngle = r() * Math.PI * 2;
      for (let i = 0; i < n; i++) {
        const key = `poi:${spot.id}:${bucket}:${envTag}:${i}`;
        const worldMon = powerHourSwap(ph, key, pickWeighted(cellPool, r).m);
        const sex = r() < 0.5 ? 'm' : 'f';
        const ivs = [randInt(0, 15, r), randInt(0, 15, r), randInt(0, 15, r)];
        const lvlOff = randInt(-1, 2, r);
        let placedPt = null;
        for (let attempt = 0; attempt < 14; attempt++) {
          const angle = baseAngle + i * 2.094395 + attempt * 0.448799 + (r() - 0.5) * 0.35;
          const radM = minRingM + r() * Math.max(8, poiMaxDistM - minRingM) + (attempt >= 8 ? 14 : 0);
          const cand = offsetLL(spot.lat, spot.lon, Math.cos(angle) * radM, Math.sin(angle) * radM);
          if (spawnFitsBuffers(cand.lat, cand.lon, allPlaced, poiSpots, poiBufM, droneBufM)) {
            placedPt = cand;
            break;
          }
        }
        if (!placedPt || save.cleared[key]) continue;
        const m = playerLvl >= monMinLvl(worldMon) ? worldMon : substituteGatedMon(worldMon, cellPool, playerLvl, key);
        const entry = {
          key, lat: placedPt.lat, lon: placedPt.lon,
          rarity: m.rarity, species: m.name, mon: m.num,
          worldMon: worldMon.num, substituted: m.num !== worldMon.num,
          sex, ivs, lvlOff, seed: hash32(key),
          isPoiSpawn: true, poiId: spot.id, poiKind: spot.kind,
          spawnContext: { timeOfDay: baseCtx.timeOfDay, weather: baseCtx.weather, windy: baseCtx.windy }
        };
        added.push(entry);
        allPlaced.push(entry);
      }
    }
    return added;
  }
  function computeBeaconSpawns(bCenter, baseCtx, baseCount, envTag, playerLvl, existingOut = [], poiSpots = [], poiBufM = 28, droneBufM = 24, wave = beaconWaveNow()) {
    if (!bCenter) return [];
    const waveStart = wave * BEACON_WAVE_MS;
    const bucket = Math.floor(waveStart / BEACON_BUCKET_MS());
    const W = BEACON_WAVES_PER_CYCLE();
    const waveRes = ((wave % W) + W) % W;
    const expiresAt = waveStart + BEACON_BUCKET_MS();
    const cx = Math.floor(bCenter.lon / CELL_LON), cy = Math.floor(bCenter.lat / CELL_LAT);
    const inPark = (baseCtx && 'inPark' in baseCtx)
      ? !!baseCtx.inPark
      : spots.some(s => (s.kind === 'battle' || s.kind === 'gym' || s.kind === 'bando') && distM(bCenter, s) <= 240);
    const sx = Math.floor(cx / 4), sy = Math.floor(cy / 4);
    const cellPool = supercellWorldPool(sx, sy, bucket, envTag, baseCtx, inPark);
    // 2x bonus spawns on top of local baseline => ~3x spawn rate in moving bubble around player
    const extraCount = clamp(Math.round(Math.max(4, baseCount) * 2), 8, 28);
    const qLat = Math.round(bCenter.lat * 10000);
    const qLon = Math.round(bCenter.lon * 10000);
    const beaconSepM = Math.max(18, droneBufM - 4);
    const allPlaced = existingOut.slice();
    const out = [];
    for (let i = waveRes; i < extraCount; i += W) {   // t477u: this wave's share of the old 10-minute batch
      const bKey = `beacon:w${wave}:${qLat}:${qLon}:${i}`;
      const r = rngFrom(`${D.WORLD_SEED}|${bKey}|${envTag}`);
      const worldMon = powerHourSwap(powerHourLive(), bKey, pickWeighted(cellPool, r).m);
      const sex = r() < 0.5 ? 'm' : 'f';
      const ivs = [randInt(0, 15, r), randInt(0, 15, r), randInt(0, 15, r)];
      const lvlOff = randInt(-1, 2, r);
      if (save.cleared[bKey]) continue;
      const inside = (Math.floor(i / W) % 5) < 3;
      let pt = null;
      for (let attempt = 0; attempt < 24; attempt++) {
        const angle = i * 2.399963 + attempt * 0.261799 + (r() - 0.5) * 0.45;
        const radiusM = attempt >= 10
          ? (18 + r() * 76)
          : (inside ? (18 + r() * 38) : (62 + r() * 30));
        const sep = attempt >= 16 ? Math.max(15, beaconSepM - 4) : beaconSepM;
        const cand = offsetLL(bCenter.lat, bCenter.lon, Math.cos(angle) * radiusM, Math.sin(angle) * radiusM);
        if (spawnFitsBuffers(cand.lat, cand.lon, allPlaced, poiSpots, poiBufM, sep)) {
          pt = cand;
          break;
        }
      }
      if (!pt) continue;
      const m = playerLvl >= monMinLvl(worldMon) ? worldMon : substituteGatedMon(worldMon, cellPool, playerLvl, bKey);
      const entry = {
        key: bKey, lat: pt.lat, lon: pt.lon,
        rarity: m.rarity, species: m.name, mon: m.num,
        worldMon: worldMon.num, substituted: m.num !== worldMon.num,
        sex, ivs, lvlOff, seed: hash32(bKey), isBeacon: true, beaconWave: wave, expiresAt,
        spawnContext: { timeOfDay: baseCtx.timeOfDay, weather: baseCtx.weather, windy: baseCtx.windy }
      };
      out.push(entry);
      allPlaced.push(entry);
    }
    return out;
  }
  const forceEvoSpawn = params.get('evospawn') === '1';
  const wildEvoOdds = () => Math.max(1, Number((D.EVOLUTION && D.EVOLUTION.wildOdds) || 2000));
  function wildEvoRoll(sp) {
    if (!sp || !sp.mon || !evoOf(sp.mon)) return false;
    if (forceEvoSpawn) return true;
    return hash32(`${D.WORLD_SEED}|${sp.key}|evo`) % wildEvoOdds() === 0;
  }
  function computeSpawns(overrideCtx, overridePos) {
    const center = overridePos || pos;
    if (!center) return [];
    const sb = D.SPAWN_BALANCE || {};
    const poiBufM = sb.poiBufferM != null ? sb.poiBufferM : 28;
    const droneBufM = sb.droneBufferM != null ? sb.droneBufferM : 24;
    const patchMinR = sb.patchMinRadiusM != null ? sb.patchMinRadiusM : 28;
    const patchMaxR = sb.patchMaxRadiusM != null ? sb.patchMaxRadiusM : 58;
    const poiSpots = spots.filter(s => s && POI_SPAWN_KINDS.has(s.kind) && Number.isFinite(s.lat) && Number.isFinite(s.lon));
    const bucket = bucketNow();
    const baseCtx = overrideCtx || getSpawnContext();
    const envTag = `${baseCtx.timeOfDay}|${baseCtx.weather}${baseCtx.windy ? '|wind' : ''}`;
    const playerLvl = save.level || 1;
    const cx0 = Math.floor(center.lon / CELL_LON), cy0 = Math.floor(center.lat / CELL_LAT);
    const poolCache = new Map();
    const ph = (overrideCtx && overrideCtx.noPowerHour) ? null : powerHourLive();   // Hump Day PowerHour: featured species + x1.3 spawns while it is on
    const phCut = c => ph ? 1 - (1 - c) * ph.spawnMult : c;   // every non-empty outcome becomes spawnMult times as likely
    const zeroCut = phCut(sb.cellZeroCutoff != null ? sb.cellZeroCutoff : 0.936);
    const singleCut = phCut(sb.cellSingleCutoff != null ? sb.cellSingleCutoff : 0.957);
    const patch3Cut = phCut(sb.cellPatch3Cutoff != null ? sb.cellPatch3Cutoff : 0.986);
    const out = [];
    for (let cx = cx0 - 3; cx <= cx0 + 3; cx++) for (let cy = cy0 - 3; cy <= cy0 + 3; cy++) {
      const r = rngFrom(`${D.WORLD_SEED}|${cx}|${cy}|${bucket}|${envTag}`);
      const roll = r();
      const n = roll < zeroCut ? 0 : roll < singleCut ? 1 : roll < patch3Cut ? 3 : 4;
      if (!n) continue;
      const cellCenter = { lat: (cy + 0.5) * CELL_LAT, lon: (cx + 0.5) * CELL_LON };
      const inPark = (baseCtx && 'inPark' in baseCtx)
        ? !!baseCtx.inPark
        : spots.some(s => (s.kind === 'battle' || s.kind === 'gym' || s.kind === 'bando') && distM(cellCenter, s) <= 240);
      const sx = Math.floor(cx / 4), sy = Math.floor(cy / 4);
      const pk = `${sx}:${sy}:${inPark ? 1 : 0}`;
      let cellPool = poolCache.get(pk);
      if (!cellPool) {
        cellPool = supercellWorldPool(sx, sy, bucket, envTag, baseCtx, inPark);
        poolCache.set(pk, cellPool);
      }

      const rawLat = (cy + 0.18 + r() * 0.64) * CELL_LAT, rawLon = (cx + 0.18 + r() * 0.64) * CELL_LON;
      const patchCenter = nudgeWorldSpawnPos(rawLat, rawLon, out, poiSpots, poiBufM, droneBufM, r);
      const isPatch = n >= 3;
      const patchId = isPatch ? `patch:${cx}:${cy}:${bucket}:${envTag}` : null;
      const baseAngle = r() * Math.PI * 2;
      const usedWorldNums = new Set();
      const planned = [], plannedPts = [];
      for (let i = 0; i < n; i++) {
        const key = `${cx}:${cy}:${bucket}:${envTag}:${i}`;
        let availPool = isPatch ? cellPool.filter(e => !usedWorldNums.has(e.m.num)) : cellPool;
        if (!availPool.length) availPool = cellPool;
        const worldMon = powerHourSwap(ph, key, pickWeighted(availPool, r).m, isPatch ? usedWorldNums : null);
        if (isPatch) usedWorldNums.add(worldMon.num);
        const sex = r() < 0.5 ? 'm' : 'f';
        const ivs = [randInt(0, 15, r), randInt(0, 15, r), randInt(0, 15, r)];
        const lvlOff = randInt(-1, 2, r);
        let spaced = null;
        if (i === 0) {
          spaced = patchCenter;
        } else if (patchCenter) {
          const sector = baseAngle + (i - 1) * ((Math.PI * 2) / Math.max(1, n - 1));
          const span = Math.max(6, patchMaxR - patchMinR);
          for (let attempt = 0; attempt < 18; attempt++) {
            const ang = sector + (attempt % 6) * 0.36 * (attempt % 2 ? 1 : -1) + (r() - 0.5) * 0.42;
            const rad = patchMinR + ((attempt % 4) / 3) * (span * 0.65) + r() * (span * 0.35);
            const cand = offsetLL(patchCenter.lat, patchCenter.lon, Math.cos(ang) * rad, Math.sin(ang) * rad);
            if (spawnFitsBuffers(cand.lat, cand.lon, out.concat(plannedPts), poiSpots, poiBufM, droneBufM)) {
              spaced = cand;
              break;
            }
          }
        }
        if (spaced) plannedPts.push(spaced);
        planned.push({ key, worldMon, sex, ivs, lvlOff, spaced });
      }
      // Reserve all unlocked patch worldMons before running gated substitution so substitutes never collide with unlocked patch members
      const usedSubNums = new Set();
      if (isPatch) {
        for (const pl of planned) {
          if (pl.spaced && !save.cleared[pl.key] && playerLvl >= monMinLvl(pl.worldMon)) usedSubNums.add(pl.worldMon.num);
        }
      }
      const patchEntries = [];
      for (const pl of planned) {
        const { key, worldMon, sex, ivs, lvlOff, spaced } = pl;
        if (!spaced || save.cleared[key]) continue;
        const m = playerLvl >= monMinLvl(worldMon)
          ? worldMon
          : substituteGatedMon(worldMon, cellPool, playerLvl, key, isPatch ? usedSubNums : null);
        if (isPatch) usedSubNums.add(m.num);
        const entry = {
          key, lat: spaced.lat, lon: spaced.lon,
          rarity: m.rarity, species: m.name, mon: m.num,
          worldMon: worldMon.num, substituted: m.num !== worldMon.num,
          sex, ivs, lvlOff, seed: hash32(key),
          patchId,
          patchSize: isPatch ? n : 1,
          patchCenter: isPatch && patchCenter ? { lat: patchCenter.lat, lon: patchCenter.lon } : null,
          spawnContext: { timeOfDay: baseCtx.timeOfDay, weather: baseCtx.weather, windy: baseCtx.windy }
        };
        out.push(entry);
        patchEntries.push(entry);
      }
      if (isPatch) {
        const actual = patchEntries.length;
        for (const pe of patchEntries) {
          pe.patchSize = actual;
          if (actual <= 1) { pe.patchId = null; pe.patchCenter = null; }
        }
      }
    }
    const poiSpawns = computePoiSpawns(cx0, cy0, bucket, envTag, baseCtx, playerLvl, out, poolCache, poiSpots, poiBufM, droneBufM, ph);
    out.push(...poiSpawns);
    // t332u: beacon drones are no longer tied to the beacon timer. Each batch is generated once (while the beacon is on), is
    // stored, and then lasts until the normal spawn refresh (same natural timeout as every other wild drone) or until caught.
    if (overrideCtx && overrideCtx.ignoreBeacon) {
      // preview/test path: no beacon drones at all
    } else if (overridePos) {
      if (isBeaconActive()) out.push(...computeBeaconSpawns(overridePos, baseCtx, out.length, envTag, playerLvl, out, poiSpots, poiBufM, droneBufM));
    } else {
      // t477u: one small wave per BEACON_WAVE_MS while the Beacon is on; each wave lives 10 min from its start.
      const nowMs = Date.now();
      beaconBatches = beaconBatches.filter(b => b.expiresAt > nowMs);
      if (isBeaconActive(nowMs)) {
        const bCenter = beaconAnchor || center;
        const wave = beaconWaveNow(nowMs);
        if (!beaconBatches.some(b => b.wave === wave && distM(b.center, bCenter) <= BEACON_BATCH_REUSE_M)) {
          const placed = out.slice();
          for (const b of beaconBatches) placed.push(...b.entries);
          beaconBatches.push({ wave, bucket, expiresAt: wave * BEACON_WAVE_MS + BEACON_BUCKET_MS(), center: { lat: bCenter.lat, lon: bCenter.lon }, entries: computeBeaconSpawns(bCenter, baseCtx, out.length, envTag, playerLvl, placed, poiSpots, poiBufM, droneBufM, wave) });
        }
      }
      for (const b of beaconBatches) out.push(...b.entries);
    }
    // t318u: rare wild evolved forms. Each wild spawn of a species that has an evolution rolls 1 in EVOLUTION.wildOdds (2000)
    // to be its evolved form (evo art, +30% stats, MAX move via monEnemy). World-seeded per spawn key, so the marker, the
    // battle and every pilot agree. No evo for Infinity/Iso/Invertix. ?evospawn=1 forces every eligible wild spawn evolved.
    // t339u: wild evolved forms usually have poor stats (about 9 in 10 roll every IV 0-4), so walking a drone and evolving it
    // from the Drone Bag (guaranteed 12-15 IVs, see evolveDrone) is the better way to get a strong evolution.
    // Xmas variants: while the event is on, wild Peep / Teepug-u / Rahlie spawn as Xmas forms (rate from config, default all of them).
    if (xmasOn()) {
      const rate = Number(xmasRule('wildVariantRate'));
      for (const sp of out) if (sp && isXmasSpecies(sp.mon) && (rate >= 1 || hash32(`${D.WORLD_SEED}|${sp.key}|xmas`) / 0xFFFFFFFF < rate)) sp.xmasVariant = true;
    }
    for (const sp of out) if (sp && sp.mon && sp.evolved == null) {
      sp.evolved = wildEvoRoll(sp);
      if (sp.evolved && Array.isArray(sp.ivs) && hash32(`${D.WORLD_SEED}|${sp.key}|evoiv`) % 10 !== 0) {
        sp.ivs = sp.ivs.map((v, i) => hash32(`${D.WORLD_SEED}|${sp.key}|evoiv${i}`) % 5);
      }
    }
    // NWC-EVENT (KEEP: post-roll swap keeps #101 out of wild spawns after the event; the sp.nwcInject skips inside are REMOVE-CLAUSE, and the NWC.decorateSpawns call a few lines down is REMOVE-CLAUSE)
    // Bleedwing (#101) can be rolled by the regular wild pool (its spawn weight of 0 is overridden by the rare-tier
    // weight). Swap it for another species of the same rarity here, after every roll is made, so no other spawn moves.
    // The event's own ring spawns are added by NWC.decorateSpawns below, so they are untouched.
    for (const sp of out) {
      if (!sp || !isNwcOnlySpecies(sp.mon) || sp.nwcInject) continue;
      const alt = regularSpecies(MON.filter(m => !m.starter && m.rarity === sp.rarity));
      if (!alt.length) continue;
      const m = alt[hash32(`${D.WORLD_SEED}|${sp.key}|nwc-only-swap`) % alt.length];
      sp.mon = m.num; sp.species = m.name; sp.rarity = m.rarity;
    }
    // Region-locked drones (Screagle USA / Flannelbeaver Canada): swap in AFTER every roll, so no other spawn moves. Only a
    // regular rare spawn (never an evolved, Xmas, golden or event spawn) can become the region drone, with odds 1 in the number of
    // regular rare species, and only while this position is inside that country (offline outlines, 2 km border tolerance).
    // No fix, or any other country: nothing here changes. A region drone that ended up in a stored batch (Beacon) and no longer
    // matches this country is turned back into a regular rare.
    {
      const rc = window.WSRegion ? WSRegion.countryAt(center.lat, center.lon).country : null;
      for (const sp of out) {
        if (!sp || !sp.mon || sp.nwcInject) continue;
        if (isRegionSpecies(sp.mon)) {
          if (rc && REGION_DRONE_OF[rc] === Number(sp.mon)) continue;
          const alt = MON.filter(m => !m.starter && m.rarity === 'rare' && !isNwcOnlySpecies(m));
          if (!alt.length) continue;
          const m = alt[hash32(`${D.WORLD_SEED}|${sp.key}|region-undo`) % alt.length];
          sp.mon = m.num; sp.species = m.name; sp.rarity = m.rarity; delete sp.regionDrone;
          continue;
        }
        if (!rc || sp.rarity !== 'rare' || sp.evolved || sp.xmasVariant || sp.golden || (ph && Number(sp.mon) === ph.mon)) continue;   // the PowerHour's featured rare stays itself
        const base = monByNum(sp.mon);
        const m = regionRareSwap(base, `${D.WORLD_SEED}|${sp.key}|wild`, rc, playerLvl);
        if (m && m !== base) { sp.mon = m.num; sp.species = m.name; sp.rarity = m.rarity; sp.regionDrone = true; }
      }
    }
    // NWC-EVENT (REMOVE-CLAUSE: adds the event ring spawns, Red and WeBleed variant wild drones)
    if (window.NWC && NWC.decorateSpawns) NWC.decorateSpawns(out);
    return out;
  }
  const DETECT_RADIUS_M = 225, DETECT_REAR_FLOOR_M = 135, DETECT_HYSTERESIS_M = 25, DETECT_STATIONARY_R_M = 235;
  function activeDetectBearing() {
    if (travelBearing != null && Number.isFinite(travelBearing)) return travelBearing;
    return null;
  }
  function isSpawnDetected(sp, refPos = pos, moveBrg = activeDetectBearing(), sticky = false) {
    if (!refPos || !sp) return false;
    const d = distM(refPos, sp);
    const pad = sticky ? DETECT_HYSTERESIS_M : 0;
    if (moveBrg == null || !Number.isFinite(moveBrg)) return d <= (DETECT_STATIONARY_R_M + pad);
    const rad = moveBrg * Math.PI / 180;
    const tip = offsetLL(refPos.lat, refPos.lon, Math.sin(rad) * D.REACH_M, Math.cos(rad) * D.REACH_M);
    return distM(tip, sp) <= (DETECT_RADIUS_M + pad) || d <= (DETECT_REAR_FLOOR_M + pad);
  }
  let spawnBucket = null, spawnCell = null, spawnEnv = null, spawnLvl = null, spawnBeaconOn = false, spawnBeaconSlot = 0, spawnPh = '';
  let initialSpawnDone = false, prevDetectGroups = new Set(), seenDetectGroups = new Set();
  function renderSpawns() {
    if (!map || !mapReady) return;
    const cell = pos ? `${Math.floor(pos.lon / CELL_LON)}:${Math.floor(pos.lat / CELL_LAT)}` : '';
    const b = bucketNow();
    const ctx = getSpawnContext();
    const envTag = `${ctx.timeOfDay}|${ctx.weather}${ctx.windy ? '|wind' : ''}`;
    const pLvl = (save && save.level) || 1;
    const beaconOn = isBeaconActive();
    const bSlot = (beaconOn || beaconBatches.length) ? beaconSlotNow() : 0;   // t477u: also tick while old waves are still out
    const phSig = powerHourSig();   // Hump Day PowerHour on/off + species: the spawn list is rebuilt when it flips
    const movedBubble = beaconOn && pos && (!beaconAnchor || distM(pos, beaconAnchor) > BEACON_BUBBLE_STEP_M);
    if (b !== spawnBucket || cell !== spawnCell || envTag !== spawnEnv || pLvl !== spawnLvl || beaconOn !== spawnBeaconOn || bSlot !== spawnBeaconSlot || phSig !== spawnPh || movedBubble) {
      if (b !== spawnBucket || envTag !== spawnEnv) seenDetectGroups.clear();
      if (beaconOn && pos && (!beaconAnchor || distM(pos, beaconAnchor) > BEACON_BUBBLE_STEP_M)) beaconAnchor = { lat: pos.lat, lon: pos.lon };
      if (!beaconOn) beaconAnchor = null;
      spawns = computeSpawns(ctx);
      robotLady = rollRobotLady(spawns, `${b}|${(account && account.uid) || 'pilot'}`, b);
      spawnBucket = b; spawnCell = cell; spawnEnv = envTag; spawnLvl = pLvl; spawnBeaconOn = beaconOn; spawnBeaconSlot = bSlot; spawnPh = phSig;
    }

    // Forward-biased detection around the leading tip of the player's movement circle + patch cohesion
    const moveBrg = activeDetectBearing();
    const detectedPatchIds = new Set();
    for (const sp of spawns) {
      if (save.cleared[sp.key]) continue;
      if (sp.patchId && isSpawnDetected(sp, pos, moveBrg, prevDetectGroups.has(sp.patchId))) {
        detectedPatchIds.add(sp.patchId);
      }
    }
    const detectedSpawns = spawns.filter(sp => {
      if (save.cleared[sp.key]) return false;
      if (sp.patchId && detectedPatchIds.has(sp.patchId)) return true;
      return isSpawnDetected(sp, pos, moveBrg, prevDetectGroups.has(sp.key));
    });

    const keep = new Set();
    const activeGroups = new Set();
    for (const sp of detectedSpawns) {
      activeGroups.add(sp.patchId || sp.key);
      const id = 'w:' + sp.key;
      keep.add(id);
      // v0.8: shinies are NEVER shown on the overworld; show normal Male art until engaged.
      const overworldSex = sp.sex;
      const wantSrc = monSrc(sp.mon, overworldSex, false, sp.evolved, sp.xmasVariant);
      if (markers.has(id)) {
        const im = markers.get(id).getElement().querySelector('.wm-img');
        if (im && im.getAttribute('src') !== wantSrc) im.src = wantSrc;
        if (im) im.classList.toggle('grounded', !!(sp.evolved && evoOf(sp.mon) && evoOf(sp.mon).grounded));
        markers.get(id).getElement().classList.toggle('ph-feat', powerHourFeaturedMon(sp.mon));
        continue;
      }
      const el = document.createElement('div');
      el.className = 'whoop-marker mon-marker';
      el.dataset.mon = sp.mon;
      if (powerHourFeaturedMon(sp.mon)) el.classList.add('ph-feat');   // Hump Day PowerHour: glow on the featured species
      if (sp.patchId) el.dataset.patchId = sp.patchId;
      // v0.7/v0.8: MapLibre owns root transform; .wm-dist scales by distance/zoom; .wm-sway handles wind.
      el.innerHTML = `<div class="wm-dist"><div class="wm-sway"><img class="wm-img${sp.evolved && evoOf(sp.mon) && evoOf(sp.mon).grounded ? ' grounded' : ''}" src="${wantSrc}" alt="${esc(sp.species)}" draggable="false"></div></div>`;
      el.addEventListener('click', ev => { ev.stopPropagation(); interactSpawn(sp.key); });
      markers.set(id, new maplibregl.Marker({ element: el, anchor: 'bottom', pitchAlignment: 'viewport', rotationAlignment: 'viewport' }).setLngLat([sp.lon, sp.lat]).addTo(map));
    }
    for (const [id, m] of markers) if (id.startsWith('w:') && !keep.has(id)) { m.remove(); markers.delete(id); }
    renderRobotLady();

    if (!initialSpawnDone) {
      initialSpawnDone = true;
      prevDetectGroups = new Set(activeGroups);
      for (const gk of activeGroups) seenDetectGroups.add(gk);
    } else {
      let hasNewGroup = false;
      for (const gk of activeGroups) {
        if (!seenDetectGroups.has(gk)) {
          seenDetectGroups.add(gk);
          hasNewGroup = true;
        }
      }
      if (seenDetectGroups.size > 600) {
        seenDetectGroups.clear();
        for (const gk of activeGroups) seenDetectGroups.add(gk);
      }
      prevDetectGroups = activeGroups;
      // Fire ONE vibration per newly detected patch (or lone single drone), never once per patch member
      if (hasNewGroup && gameStarted && !params.has('shot') && Date.now() - lastSpawnVibAt > 350) {
        lastSpawnVibAt = Date.now();
        vibrateShort(150);
      }
    }
    updateSpawnScales();
    spotVisibleSpawns();
  }
  const WILD_SIZE_K = 0.62;   // t351u/t371u: wild drones drawn smaller on the overworld (was 0.5, nudged up a bit)
  function spawnScaleFor(sp, ref, zoom) {
    const d = distM(ref, sp);
    const t = clamp((d - 15) / 205, 0, 1);
    const distK = 1.28 - t * 0.66;                 // 15 m -> 1.28x, 60 m -> 1.13x, 220 m+ -> 0.62x
    const zoomK = clamp(1 + (zoom - 17.4) * 0.12, 0.8, 1.24);
    // t390u: evolved and mythic wild drones are drawn a bit larger than normal ones
    const sizeK = (sp.evolved ? 1.25 : 1) * (sp.rarity === 'mythic' ? 1.25 : 1);
    return { scale: clamp(distK * zoomK, 0.54, 1.42) * WILD_SIZE_K * sizeK * zoomInBoost(zoom), dist: d };
  }
  let lastScaleLat = 0, lastScaleLon = 0, lastScaleZ = 0, lastScaleB = 0, lastScaleP = 0;
  const SPAWN_SHOW_M = 480, SPAWN_HIDE_M = 540;
  const SPOT_MAX_M = 850, SPOT_SHOW_M = 780, SPOT_HIDE_M = 860;
  // NWC-EVENT (REMOVE-CLAUSE: drop nwcgym and nwcshop priorities)
  const SPOT_PRIO = { gym: 4, shop: 3, battle: 2, propstop: 1, nwcgym: 6, nwcshop: 5 };
  // CA-55: nothing on the ground may be drawn in the sky. MapLibre's project() mirrors points that are behind the
  // camera (w <= 0) to the upper half of the screen, and anything at or above the horizon line has no ground to stand on.
  // camSky() reads the camera once per update; skyVis() is 0 for those points (hide) and 1 for everything in front of
  // the camera and below the horizon. CA-56: there is deliberately NO distance/horizon fade here: far things in front
  // simply squeeze toward the horizon (that is real perspective) and must stay visible; the existing distance rules
  // and the screen fog already thin them out.
  function camSky() {
    const t = map.transform, pm = t.pixelMatrix;
    // Screen y of the TRUE horizon line (where the ground ends at infinity). MapLibre's getHorizon() carries a 0.85 safety factor
    // (it marks where its own sky/fog starts, below the real horizon), so using it directly hid real, far-away ground markers in
    // the strip between the two lines: at high zoom-in (pitch ~76) gyms/shops 700-860 m away sat right on that line and blinked
    // in and out with every tiny camera nudge (CA-57). Ground in front of the camera never projects above the true horizon.
    const tru = (typeof t._pitch === 'number' && t.cameraToCenterDistance) ? Math.tan(Math.PI / 2 - t._pitch) * t.cameraToCenterDistance : (t.getHorizon ? t.getHorizon() / 0.85 : 1e9);
    const hzY = t.height / 2 + (t.centerOffset ? t.centerOffset.y : 0) - tru;
    return { pm, ws: t.worldSize, hz: hzY };
  }
  // wasHidden: this thing was hidden by this test on the last update. A little hysteresis (SKY_HYST px) so a marker that is
  // right at the line can never flicker; a point that really is in front of the camera is never hidden by the horizon at all.
  const SKY_HYST = 6;
  function skyVis(cam, lon, lat, wasHidden) {
    const pm = cam.pm;
    const c = maplibregl.MercatorCoordinate.fromLngLat({ lng: lon, lat });
    const X = c.x * cam.ws, Y = c.y * cam.ws;
    const w = pm[3] * X + pm[7] * Y + pm[15];
    if (!(w > 0.001)) return 0;                        // behind the camera
    const py = (pm[1] * X + pm[5] * Y + pm[13]) / w;
    if (!Number.isFinite(py)) return 0;
    if (py < cam.hz - (wasHidden ? -SKY_HYST : SKY_HYST)) return 0;   // above the horizon line
    return 1;
  }
  function updateMapPerspective() {
    if (!map || !mapReady || !pos) return;
    const ref = displayPos || pos, z = map.getZoom(), b = map.getBearing(), ptch = map.getPitch();
    const sky = camSky();
    lastScaleLat = ref.lat; lastScaleLon = ref.lon; lastScaleZ = z; lastScaleB = b; lastScaleP = ptch;
    const zoomK = clamp(1 + (z - 17.4) * 0.12, 0.80, 1.24);

    // 1. Wild spawns: full opacity + perspective scale + depth zIndex + far hysteresis cull behind fog
    for (const sp of spawns) {
      const mk = markers.get('w:' + sp.key); if (!mk) continue;
      const el = mk.getElement(); if (!el) continue;
      const distEl = el.querySelector('.wm-dist'); if (!distEl) continue;
      const { scale, dist } = spawnScaleFor(sp, ref, z);
      const wasCulled = el.dataset.culled === '1';
      const farCulled = wasCulled ? (dist > SPAWN_SHOW_M) : (dist > SPAWN_HIDE_M);
      const vis = skyVis(sky, sp.lon, sp.lat, el.dataset.sky === '1');
      const culled = farCulled || vis <= 0;
      el.dataset.culled = farCulled ? '1' : '0';
      el.dataset.sky = vis <= 0 ? '1' : '0';
      el.style.display = culled ? 'none' : '';
      distEl.style.transform = `scale(${scale.toFixed(3)})`;
      distEl.style.opacity = vis >= 1 ? '1' : vis.toFixed(2);
      el.style.pointerEvents = (culled || vis < 0.35) ? 'none' : 'auto';
      el.style.zIndex = String(10000 - Math.round(dist));
      el.dataset.scale = scale.toFixed(3);
      el.dataset.opacity = culled ? '0' : (vis >= 1 ? '1' : vis.toFixed(2));
      el.dataset.dist = String(Math.round(dist));
    }

    // 1b. Robot Lady: perspective scale (t377u)
    if (robotLady) {
      const rmk = markers.get('rl:robotlady'), rel = rmk && rmk.getElement(), rd = rel && rel.querySelector('.rl-dist');
      if (rd) {
        const k = robotLadyScaleFor(robotLady, ref, z); rd.style.transform = `scale(${k.toFixed(3)})`; rel.dataset.scale = k.toFixed(3);
        const rv = skyVis(sky, robotLady.lon, robotLady.lat, rel.dataset.sky === '1');
        rel.dataset.sky = rv <= 0 ? '1' : '0';
        rel.style.display = rv <= 0 ? 'none' : '';
        rd.style.opacity = rv >= 1 ? '' : rv.toFixed(2);
        rel.style.pointerEvents = rv < 0.35 ? 'none' : '';
      }
    }

    // 2. Map spots (Gyms, Shops, Community Fields, Prop-Stops): full opacity (no rotation pop-in/out) + scale + depth zIndex + far hysteresis cull behind fog
    const items = [];
    for (const s of spots) {
      const mk = markers.get(s.id); if (!mk) continue;
      const el = mk.getElement(); if (!el) continue;
      const smDist = el.querySelector('.sm-dist'); if (!smDist) continue;
      const dist = distM(ref, s);
      items.push({ s, el, smDist, dist });
    }
    // Xmas snowmen use the same .sm-dist zoom/distance scale as Gyms, Fields and Prop-Stops (not a fixed pixel size)
    for (const sm of snowmen) {
      const mk = markers.get('x:' + sm.id); if (!mk) continue;
      const el = mk.getElement(); if (!el) continue;
      const smDist = el.querySelector('.sm-dist'); if (!smDist) continue;
      items.push({ s: sm, el, smDist, dist: distM(ref, sm) });
    }
    items.sort((a, b) => (a.dist - b.dist) || ((SPOT_PRIO[b.s.kind] || 0) - (SPOT_PRIO[a.s.kind] || 0)));
    for (const it of items) {
      const { el, smDist, dist, s } = it;
      const t = clamp((dist - 40) / (SPOT_MAX_M - 40), 0, 1);
      // A: keep distant Prop-Stops a bit larger so they stay readable through softer fog.
      const shrink = (STOP_LOOK === 'A' && s.kind === 'propstop') ? 0.46 : 0.64;
      const minS = (STOP_LOOK === 'A' && s.kind === 'propstop') ? 0.50 : 0.36;
      const scale = clamp((1.0 - t * shrink) * zoomK, minS, 1.15) * zoomInBoost(z);
      const wasCulled = el.dataset.culled === '1';
      // NWC-EVENT (REMOVE-CLAUSE: the giant red gym is never horizon-culled; delete nwcGym and its two uses on the next lines)
      const nwcGym = s && s.kind === 'nwcgym';
      const farCulled = nwcGym ? false : (wasCulled ? (dist > SPOT_SHOW_M) : (dist > SPOT_HIDE_M));
      const vis = nwcGym ? 1 : skyVis(sky, s.lon, s.lat, el.dataset.sky === '1');
      const culled = farCulled || vis <= 0;
      el.dataset.culled = farCulled ? '1' : '0';
      el.dataset.sky = vis <= 0 ? '1' : '0';
      el.style.display = culled ? 'none' : '';
      smDist.style.transform = `scale(${scale.toFixed(3)})`;
      smDist.style.opacity = vis >= 1 ? '1' : vis.toFixed(2);
      el.style.pointerEvents = (culled || vis < 0.35) ? 'none' : 'auto';
      el.style.zIndex = String(9000 - Math.round(dist));
      el.dataset.scale = scale.toFixed(3);
      el.dataset.opacity = culled ? '0' : (vis >= 1 ? '1' : vis.toFixed(2));
      el.dataset.dist = String(Math.round(dist));
      el.dataset.decluttered = '0';
    }

    // 3. Keep screen-space distance fog aligned with player position (or camera focal center while cameraBusy)
    if (E && E.updateDistanceFog) {
      try {
        const fogPt = cameraBusy ? { x: window.innerWidth * 0.5, y: window.innerHeight * 0.71 } : map.project([ref.lon, ref.lat]);
        E.updateDistanceFog(frameEnvState(), fogPt, ptch);
      } catch (e) { }
    }
  }
  const updateSpawnScales = updateMapPerspective;
  function maybeUpdateSpawnScales() {
    if (!map || !displayPos) return;
    const z = map.getZoom(), b = map.getBearing(), ptch = map.getPitch();
    if (Math.abs(z - lastScaleZ) > 0.02 || Math.abs(b - lastScaleB) > 0.5 || Math.abs(ptch - lastScaleP) > 0.5 || Math.abs(displayPos.lat - lastScaleLat) > 2e-6 || Math.abs(displayPos.lon - lastScaleLon) > 2e-6) {
      updateMapPerspective();
      spotVisibleSpawns();
    }
  }
  // v0.8 WhoopDex: only species rendered on the map inside the player's viewport become Spotted (silhouette).
  function spotVisibleSpawns() {
    if (!map || !mapReady || !pos || !gameStarted || stack.length) return;
    const W = window.innerWidth || 412, H = window.innerHeight || 915;
    let changed = false;
    const sky = camSky();
    for (const sp of spawns) {
      if (save.cleared[sp.key]) continue;
      if (!markers.has('w:' + sp.key)) continue;
      if (distM(pos, sp) > 350) continue;
      if (skyVis(sky, sp.lon, sp.lat) <= 0) continue;   // behind the camera / above the horizon isn't "seen"
      const pt = map.project([sp.lon, sp.lat]);
      if (!Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
      if (pt.x >= 0 && pt.x <= W && pt.y >= 55 && pt.y <= H - 8) {
        if (sp.evolved && evoOf(sp.mon) ? markDexEvo(sp.mon, false, false) : markDex(sp.mon, false, false)) changed = true;
        if (sp.xmasVariant && markDexXmas(sp.mon, false, !!(sp.evolved && evoOf(sp.mon)))) changed = true;
      }
    }
    if (changed) persist();
  }

  function onFirstFix() {
    setBanner('');
    if (!gameStarted) return;
    syncEnv();
    refreshWeather(false);
    initMap();
    refreshSpots(true);
  }
  function onMoved() {
    if (mapReady) {
      const src = map.getSource('ring'); if (src) src.setData(ringGeo());
      renderSpawns();
      updateSpawnScales();
    }
    refreshSpots(false);
    if (Date.now() - lastWeatherAt > 15 * 60 * 1000) refreshWeather(false);
  }
  setInterval(() => {
    syncEnv();
    if (Date.now() - lastWeatherAt > 15 * 60 * 1000) refreshWeather(false);
    if (spots.length && appliedStoreDay !== storeDayId()) relabelShopsForStoreDay();
    if (mapReady) { renderSpawns(); renderSpots(); }
    try { regSyncNearby(); } catch (e) { }   // permanent spots: check the shared copy of the tiles around you
  }, 30000);
  setInterval(() => {
    if (mapReady && save && save.gymCooldowns && Object.keys(save.gymCooldowns).length) updateGymMarkerPills();
    if (mapReady && save && save.bandoSearched && Object.keys(save.bandoSearched).length) {
      for (const s of spots) { if (s.kind !== 'bando') continue; const m = markers.get(s.id); if (m) syncMarkerCooldownVisual(m.getElement(), s); }
    }
    if (gameStarted && save && Number(save.beaconUntil) > 0) checkBeaconExpiry();
    if (gameStarted && save && Number(save.stickTimeUntil) > 0) checkStickTimeExpiry();
    if (gameStarted && save && save.giftOrders && save.giftOrders.length) checkGiftOrders();
    if (gameStarted && mapReady && xmasOn() && (Date.now() / 1000 | 0) % 20 === 0) renderSnowmen();
  }, 1000);

  // ------------------------------------------------------------------ interaction gate
  function isWithinReach(lat, lon) { return !!(save.settings.anyDistance || (pos && distM(pos, { lat, lon }) <= D.REACH_M)); }
  function reachable(lat, lon) {
    if (save.settings.anyDistance) return true;
    if (!pos) return false;
    const d = distM(pos, { lat, lon });
    if (d <= D.REACH_M) return true;
    toast(`Too far — walk closer (${fmtDist(d)})`, 'warn');
    return false;
  }
  function interactSpot(id) {
    const s = spots.find(x => x.id === id);
    if (!s || justDragged() || stack.length) return;
    // NWC-EVENT (REMOVE-CLAUSE: tapping the event gym and the event shop pin, 2 branches)
    if (window.NWC && NWC.isEventGym(s)) { NWC.openGym(s); return; }
    if (window.NWC && NWC.isEventShop(s)) {
      if (!reachable(s.lat, s.lon)) return;
      enterTarget(s.lat, s.lon, () => openShop(s));
      return;
    }
    if (!reachable(s.lat, s.lon)) return;
    if (s.kind === 'casino') {
      preloadArt(CASINO_PRELOAD_ART);
      enterTarget(s.lat, s.lon, () => openCasino(s), { color: '#12061f' });
      return;
    }
    enterTarget(s.lat, s.lon, () => ((s.kind === 'shop' || s.kind === 'merch') ? openShop(s) : s.kind === 'exchange' ? openExchange(s) : s.kind === 'propstop' ? openPropStop(s) : s.kind === 'gym' ? openGym(s) : s.kind === 'bando' ? openBando(s) : openBattleGround(s)));
  }
  const pilotSignature = name => (D.PILOT_SIGNATURES && name && D.PILOT_SIGNATURES[name]) || null;
  function choosePilot(sp) {
    if (sp.pilot) return sp.pilot;
    // t335u: some drones always come with a fixed pilot (Invertix -> Metal craft Fpv)
    const fixedPilot = D.MON_PILOTS && D.MON_PILOTS[sp.mon];
    if (fixedPilot && (D.PILOTS || []).includes(fixedPilot)) { sp.pilot = fixedPilot; return sp.pilot; }
    const r = rngFrom(sp.seed);
    const order = D.PILOTS.slice();
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    sp.pilot = order.find(n => !save.recentPilots.includes(n)) || order[0];
    return sp.pilot;
  }
  // ------------------------------------------------------------------ Robot Lady (rare overworld NPC)
  // Each spawn generation rolls D.ROBOT_LADY.chance (0.5%). On a hit she takes one wild-drone slot (that drone is
  // removed) with one of 3 looks, stable for that spawn. Tap: dialog -> big XP + Rare items -> she's gone.
  // Test switch: ?robotlady=1 (or __ws.forceRobotLady()) forces her into the next spawn generation.
  var robotLady = null, robotLadyForce = params.get('robotlady') === '1';
  // Fix #16 (Xmas update): ONE roll per spawn window (10 min) per pilot. The seed used to include the map cell, weather
  // and beacon slot, so walking/driving through new cells gave extra rolls. A claim also closes that whole window.
  function robotLadyWindowKey(bucket) { return 'robotlady-w:' + bucket; }
  function rollRobotLady(list, seedKey, bucket) {
    const C = D.ROBOT_LADY || { chance: 0.02 };
    if (!Array.isArray(list) || !list.length) return null;
    if (bucket != null && save.cleared[robotLadyWindowKey(bucket)] && !robotLadyForce) return null;
    const r = rngFrom('robotlady|' + seedKey);
    const hit = r() < C.chance;
    if (!hit && !robotLadyForce) return null;
    // forced: use the drone nearest the player so tests (and debug) can reach her
    let idx = Math.floor(r() * list.length) % list.length;
    if (robotLadyForce && pos) { let best = Infinity; list.forEach((sp, i) => { const dd = distM(pos, sp); if (dd < best && !save.cleared[sp.key]) { best = dd; idx = i; } }); }
    const sp = list[idx];
    const look = ['a', 'b', 'c'][Math.floor(r() * 3) % 3];
    const key = 'robotlady:' + sp.key;
    if (save.cleared[key]) return null;
    list.splice(idx, 1);                 // she takes that spawn slot
    return { key, lat: sp.lat, lon: sp.lon, look, bucket: bucket == null ? null : bucket };
  }
  function renderRobotLady() {
    const id = 'rl:robotlady';
    const rl = robotLady && !save.cleared[robotLady.key] ? robotLady : null;
    const cur = markers.get(id);
    if (cur && (!rl || cur._rlKey !== rl.key)) { cur.remove(); markers.delete(id); }
    if (!rl || markers.has(id)) return;
    const el = document.createElement('div');
    el.className = 'robot-lady-marker';
    el.innerHTML = `<div class="rl-dist"><img class="rl-img" src="img/npc/robot_lady_${rl.look}.webp" alt="Robot Lady" draggable="false"><div class="rl-spark">!</div></div>`;
    el.addEventListener('click', ev => { ev.stopPropagation(); interactRobotLady(); });
    const m = new maplibregl.Marker({ element: el, anchor: 'bottom', pitchAlignment: 'viewport', rotationAlignment: 'viewport' }).setLngLat([rl.lon, rl.lat]).addTo(map);
    m._rlKey = rl.key;
    markers.set(id, m);
    try { updateMapPerspective(); } catch (e) {}
  }
  // t377u: Robot Lady shrinks with distance (she was full size even far away). 1.0x up close -> 0.5x at 220 m+.
  function robotLadyScaleFor(rl, ref, zoom) {
    const t = clamp((distM(ref, rl) - 20) / 200, 0, 1);
    const zoomK = clamp(1 + (zoom - 17.4) * 0.12, 0.8, 1.24);
    return clamp((1 - t * 0.5) * zoomK, 0.4, 1.1) * zoomInBoost(zoom);
  }
  function robotLadyXp() { return (D.ROBOT_LADY && D.ROBOT_LADY.xp) || 5000; }   // flat XP from data.js
  function interactRobotLady() {
    const rl = robotLady;
    if (!rl || save.cleared[rl.key] || justDragged() || stack.length || !reachable(rl.lat, rl.lon)) return;
    openRobotLady(rl);
  }
  function openRobotLady(rl) {
    const C = D.ROBOT_LADY || {};
    const xp = boostXp(robotLadyXp());   // shown and awarded with Stick Time applied
    let claimed = false;
    const claim = () => {
      if (claimed) return; claimed = true;
      robotLadyForce = false;              // the debug switch is one-shot: once claimed she doesn't respawn
      save.cleared[rl.key] = Date.now();
      if (rl.bucket != null) save.cleared[robotLadyWindowKey(rl.bucket)] = Date.now();
      save.journal.robotLady = (save.journal.robotLady || 0) + 1;
      robotLady = null; renderRobotLady();
      // XP save fix: add the XP and the items first, then save once, so nothing sits unsaved in memory.
      gainXp(xp, { raw: true });
      playSfx('levelup');
      awardItems(Object.assign({}, C.items || { props: 2, beacon: 1, iron: 1, vtx: 1 }));
      persist();
      try { achCheck(); } catch (e) { /* ignore */ }
    };
    const html = `<div class="screen-pad rl-dialog" style="gap:10px;">
        <div class="clerk-card rl-card"><img class="rl-portrait" src="img/npc/robot_lady_${rl.look}_portrait.webp" alt="Robot Lady" draggable="false">
          <div class="speech-bubble"><div style="font-size:10px;font-weight:900;color:#7C3AED;">ROBOT LADY</div>
          <div class="rl-line" style="font-size:14px;font-weight:900;color:#1E293B;margin-top:2px;line-height:1.3;">"It's dangerous to go alone!! Taka taka take this!"</div></div></div>
        <div class="rl-gift">⚡ +${fmt(xp)} XP · ${Object.values(C.items || {}).reduce((t, q) => t + q, 0) || 5} Rare items</div>
        <button class="btn-primary" id="rl-take" style="background:linear-gradient(180deg,#A78BFA,#7C3AED);">🎁 Take it!</button>
      </div>`;
    // Fix #16: closing the dialog (X / back / tap outside) no longer claims. She stays on the map until you tap Take it.
    const el = openLayer(html, { sheet: true });
    $('#rl-take', el).onclick = () => { closeTop(); claim(); };
  }
  // ------------------------------------------------------------------ Daily Challenges (from Robot Lady)
  // One challenge per pilot per local day from D.DAILY_CHALLENGES.pool (seeded by pilot id + date, never yesterday's).
  // Local midnight is the reset: an unfinished challenge is replaced; a finished one that wasn't claimed yet moves to a
  // small "still to claim" list, so nothing earned is ever lost. The next one always drops at midnight, never 24 h after
  // a completion. Claiming (Robot Lady cutscene) pays a flat 1000 XP + the items and/or a boosted-rarity drone encounter.
  // Claims are one-shot (entry.claimed) and the day never rolls backwards, so a clock set back can't re-open a claim.
  // State lives in save.daily (part of the normal local + cloud save).
  const DC = () => D.DAILY_CHALLENGES || { xp: 1000, pool: [], thanks: [] };
  const DC_TYPES = ['LiPo', 'Digital', 'Brushless', 'Carbon', 'Analog'];
  const dcTypeIcon = t => { const m = MON.find(x => x.type === t); return (m && m.icon) || '⚙️'; };
  function dcDayKey(t) { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  function dcNextMidnight(t) { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime(); }
  const dcDef = id => (DC().pool || []).find(c => c.id === id) || null;
  function dcState() {
    if (!save.daily || typeof save.daily !== 'object' || Array.isArray(save.daily)) save.daily = {};
    const st = save.daily;
    if (typeof st.day !== 'string') st.day = '';
    if (!Array.isArray(st.backlog)) st.backlog = [];
    if (!Array.isArray(st.enc)) st.enc = [];
    if (st.cur && (typeof st.cur !== 'object' || !dcDef(st.cur.id))) st.cur = null;
    // pt721u: 3 challenges a day live in st.curs; st.cur mirrors the first one (older builds / older saves).
    if (st.curs !== undefined && !Array.isArray(st.curs)) delete st.curs;
    if (Array.isArray(st.curs)) st.curs = st.curs.filter(e => e && typeof e === 'object' && dcDef(e.id));
    return st;
  }
  function dcFriendsN() {
    const st = dcState();
    if (friendsSnap && friendsSnap.status === 'ready') st.friendsN = (friendsSnap.friends || []).length;
    return Number(st.friendsN) || 0;
  }
  function dcEligible(def) {
    if (!def) return false;
    if (def.minLvl && save.level < def.minLvl) return false;
    const drs = save.drones || [];
    if (def.need === 'friend') return dcFriendsN() >= 1 && drs.length >= 2;
    if (def.need === 'gym') return (save.items.props || 0) >= 1 || save.level >= 10;
    if (def.need === 'evolve') {
      const E = D.EVOLUTION || {}, need = E.parts || 100;
      if (save.level < (E.minLevel || 15)) return false;
      return drs.some(d => d && !d.evolved && evoOf(d.mon) && partsCount(d.mon) >= need * 0.6);
    }
    if (def.kind === 'catchType') return !!(save.droneBag && save.droneBag.owned);
    return true;
  }
  function dcUid() { return (account && account.uid) || (save.friends && save.friends.code) || 'pilot'; }
  const DC_PER_DAY = 3;   // pt721u: 3 daily challenges
  const dcMakeEntry = (def, day, r) => {
    const cur = { id: def.id, day, goal: def.goal, n: 0, done: 0, claimed: 0, look: ['a', 'b', 'c'][Math.floor(r() * 3) % 3] };
    if (/\{type\}/.test(def.text)) cur.type = DC_TYPES[Math.floor(r() * DC_TYPES.length) % DC_TYPES.length];
    return cur;
  };
  // Pick today's challenge: eligible pool minus yesterday's, seeded by pilot + day (same pick on every reload/phone).
  function dcPick(day, prevId) {
    const pool = (DC().pool || []).filter(dcEligible);
    const fresh = pool.filter(c => c.id !== prevId);
    const list = fresh.length ? fresh : pool;
    if (!list.length) return null;
    const r = rngFrom(`daily|${dcUid()}|${day}`);
    const def = list[Math.floor(r() * list.length) % list.length];
    return dcMakeEntry(def, day, r);
  }
  // pt721u: pick today's 3 challenges: distinct, seeded by pilot + day (same 3 on every reload/phone), avoiding
  // yesterday's challenges when enough others are eligible. keep = challenges already assigned today (a save from the
  // 1-a-day version keeps its challenge, with its progress, and gets the other slots filled).
  function dcPickMany(day, prevIds, keep = []) {
    const prev = new Set([].concat(prevIds || []).filter(Boolean));
    const out = keep.filter(Boolean).slice(0, DC_PER_DAY);
    const used = new Set(out.map(e => e.id));
    const pool = (DC().pool || []).filter(dcEligible).filter(c => !used.has(c.id));
    const fresh = pool.filter(c => !prev.has(c.id));
    const r = rngFrom(`daily3|${dcUid()}|${day}`);
    const order = list => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const cands = order(fresh).concat(order(pool.filter(c => prev.has(c.id))));
    for (const def of cands) {
      if (out.length >= DC_PER_DAY) break;
      if (used.has(def.id)) continue;
      used.add(def.id);
      out.push(dcMakeEntry(def, day, r));
    }
    return out;
  }
  const dcToday = st => (Array.isArray(st.curs) && st.curs.length) ? st.curs : (st.cur ? [st.cur] : []);
  // Make sure today has its 3 challenges; keep whatever is already assigned today.
  function dcTopUp(st) {
    if (Array.isArray(st.curs) && st.curs.length >= DC_PER_DAY) { st.cur = st.curs[0]; return; }
    const today = dcToday(st);
    const prevIds = Array.isArray(st.prevIds) ? st.prevIds : (st.prevId ? [st.prevId] : []);
    const before = today.length;
    st.curs = dcPickMany(st.day, prevIds, today);
    st.cur = st.curs[0] || null;
    if (st.curs.length !== before) persist();
  }
  // Roll the day over if needed. The stored day never goes backwards (clock set back = keep the current challenges).
  function dailyEnsure(now = trustedNow()) {
    if (!save || !gameStarted) return null;
    const st = dcState(), day = dcDayKey(now);
    if (st.day && day <= st.day && (st.cur || (st.curs && st.curs.length))) { dcTopUp(st); return st.cur; }
    const old = dcToday(st);
    for (const e of old) {
      if (e.done && !e.claimed) {
        st.backlog.push(e);
        if (st.backlog.length > 9) st.backlog = st.backlog.slice(-9);
      }
    }
    st.prevIds = old.map(e => e.id);
    st.prevId = st.prevIds[0] || st.prevId || '';
    st.day = day;
    st.curs = dcPickMany(day, st.prevIds);
    st.cur = st.curs[0] || null;
    persist();
    return st.cur;
  }
  function dcText(entry) {
    const def = dcDefOf(entry); if (!def) return '';
    let t = def.text.replace('{type}', entry.type || '');
    if (entry.w) { if (def.kind === 'walk' && isMetricUnits()) t = `Walk ${(def.goal / 1000).toFixed(1)} km (${Math.round(def.goal / 1609.344)} miles)`; return t; }
    if (def.kind === 'walk' && isMetricUnits()) t = 'Walk 3.2 km (2 miles)';
    return t;
  }
  function dcProgressText(entry) {
    const def = dcDefOf(entry) || {};
    if (entry.w && def.kind === 'walk') return `${fmtDist(Math.min(entry.n, entry.goal), { preferMiles: true, miDec: 2, smallMiDec: 2, kmDec: 2 })} / ${isMetricUnits() ? (def.goal / 1000).toFixed(1) + ' km' : Math.round(def.goal / 1609.344) + ' mi'}`;
    if (def.kind === 'walk') return `${fmtDist(Math.min(entry.n, entry.goal), { preferMiles: true, miDec: 2, smallMiDec: 2, kmDec: 2 })} / ${isMetricUnits() ? '3.2 km' : '2 mi'}`;
    return `${fmt(Math.min(entry.n, entry.goal))}/${fmt(entry.goal)}`;
  }
  const dcClaimable = () => { const st = dcState(); return dcToday(st).filter(e => e && e.done && !e.claimed).length + st.backlog.filter(e => e && e.done && !e.claimed).length + wcClaimable(); };
  // ------------------------------------------------------------------ Weekly Challenges (from Robot Lady)
  // 3 cards a week per pilot, picked from D.WEEKLY_CHALLENGES.pool (seeded by pilot id + week, so the same 3 on every reload/phone,
  // and never last week's when enough others are eligible). The week starts Monday 00:00 local. Progress reuses dailyNote().
  // Each card pays 5,000 XP + one rare item through Robot Lady's cutscene. Finishing all 3 unlocks a 4th "Weekly bonus" card
  // that pays Robot Lady's mystery drone (the same boosted-rarity encounter the dailies use, queued in save.daily.enc).
  // Finished-but-unclaimed cards move to save.weekly.backlog at rollover, so nothing earned is lost. The week never rolls back.
  // State: save.weekly = { week, cards, bonus, backlog, prevIds } (created lazily, so older saves are untouched).
  const WC = () => D.WEEKLY_CHALLENGES || { xp: 5000, perWeek: 3, pool: [], bonus: null };
  const WC_PER_WEEK = 3;
  function wcDef(id) { const w = WC(); return (w.bonus && w.bonus.id === id) ? w.bonus : ((w.pool || []).find(c => c.id === id) || null); }
  function dcDefOf(e) { return e ? (e.w ? wcDef(e.id) : dcDef(e.id)) : null; }
  function dcXpOf(def, e) { return (def && def.xp != null) ? Number(def.xp) || 0 : ((e && e.w) ? (Number(WC().xp) || 5000) : (Number(DC().xp) || 1000)); }
  // Hump Day PowerHour: the catch card is offered while the event is switched on (D.EVENTS.powerhour.on + D.POWER_HOUR), and a catch
  // counts only while powerHourLive() says it is live now (Wed 6-7 PM on the server-checked clock; the lead-in hour doesn't count).
  function powerHourOffered() { return !!(D.POWER_HOUR && D.EVENTS && D.EVENTS.powerhour && D.EVENTS.powerhour.on); }
  function powerHourNow() { try { return !!powerHourLive(); } catch (e) { return false; } }
  function wcWeekKey(t) { const d = new Date(t); const back = (d.getDay() + 6) % 7; return dcDayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - back, 12).getTime()); }
  function wcNextMonday(t) { const d = new Date(t); const back = (d.getDay() + 6) % 7; return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back + 7, 0, 0, 0, 0).getTime(); }
  function wcLeftText(now) { const ms = Math.max(0, wcNextMonday(now) - now), days = Math.floor(ms / 86400000); return (days ? days + 'd ' : '') + formatHMS(ms % 86400000); }
  function wcState() {
    if (!save.weekly || typeof save.weekly !== 'object' || Array.isArray(save.weekly)) save.weekly = {};
    const st = save.weekly;
    if (typeof st.week !== 'string') st.week = '';
    const ok = e => e && typeof e === 'object' && e.w && wcDef(e.id);
    st.cards = Array.isArray(st.cards) ? st.cards.filter(ok) : [];
    st.backlog = Array.isArray(st.backlog) ? st.backlog.filter(ok) : [];
    if (!st.bonus || !ok(st.bonus)) st.bonus = null;
    if (!Array.isArray(st.prevIds)) st.prevIds = [];
    return st;
  }
  const wcAll = () => { const st = wcState(); return st.cards.concat(st.bonus ? [st.bonus] : [], st.backlog); };
  const wcActive = () => wcState().cards.filter(e => e && !e.done);
  const wcClaimable = () => { try { return wcAll().filter(e => e && e.done && !e.claimed).length; } catch (e) { return 0; } };
  function wcEligible(def) {
    if (!def) return false;
    if (def.need === 'powerhour') return powerHourOffered();
    return dcEligible(def);
  }
  const wcMakeEntry = (def, week, r) => ({ w: 1, id: def.id, day: week, goal: def.goal, n: 0, done: 0, claimed: 0, look: ['a', 'b', 'c'][Math.floor(r() * 3) % 3] });
  function wcPick(week, prevIds, keep = []) {
    const prev = new Set([].concat(prevIds || []).filter(Boolean));
    const out = keep.filter(Boolean).slice(0, WC_PER_WEEK);
    const used = new Set(out.map(e => e.id));
    const pool = (WC().pool || []).filter(wcEligible).filter(c => !used.has(c.id));
    const fresh = pool.filter(c => !prev.has(c.id));
    const r = rngFrom(`weekly|${dcUid()}|${week}`);
    const order = list => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    for (const def of order(fresh).concat(order(pool.filter(c => prev.has(c.id))))) {
      if (out.length >= WC_PER_WEEK) break;
      if (used.has(def.id)) continue;
      used.add(def.id);
      out.push(wcMakeEntry(def, week, r));
    }
    return out;
  }
  function wcMakeBonus(week) { const b = WC().bonus; return b ? { w: 1, id: b.id, day: week, goal: WC_PER_WEEK, n: 0, done: 0, claimed: 0, look: 'c' } : null; }
  // The bonus card counts finished cards; returns true the moment it completes.
  function wcSyncBonus() {
    const st = wcState(); if (!st.bonus) return false;
    const n = Math.min(WC_PER_WEEK, st.cards.filter(e => e && e.done).length);
    st.bonus.n = n;
    if (!st.bonus.done && n >= WC_PER_WEEK && st.cards.length >= WC_PER_WEEK) { st.bonus.done = trustedNow(); return true; }
    return false;
  }
  // Roll the week over if needed (never backwards: a clock set back keeps the current cards).
  function weeklyEnsure(now = trustedNow()) {
    if (!save || !gameStarted) return null;
    const st = wcState(), week = wcWeekKey(now);
    if (st.week && week <= st.week) {
      if (st.cards.length >= WC_PER_WEEK && st.bonus) return st;
      st.cards = wcPick(st.week, st.prevIds, st.cards);
      if (!st.bonus) st.bonus = wcMakeBonus(st.week);
      wcSyncBonus(); persist(); return st;
    }
    for (const e of st.cards.concat(st.bonus ? [st.bonus] : [])) {
      if (e.done && !e.claimed) { st.backlog.push(e); if (st.backlog.length > 9) st.backlog = st.backlog.slice(-9); }
    }
    st.prevIds = st.cards.map(e => e.id);
    st.week = week;
    st.cards = wcPick(week, st.prevIds);
    st.bonus = wcMakeBonus(week);
    persist();
    return st;
  }
  // One-shot claim: 5,000 XP + the card's rare item, or (bonus card) Robot Lady's mystery drone. Null if not claimable.
  function weeklyClaim(entry) {
    const st = wcState();
    if (!entry || !entry.w || !entry.done || entry.claimed) return null;
    const def = wcDef(entry.id); if (!def) return null;
    entry.claimed = trustedNow();
    st.backlog = st.backlog.filter(e => e !== entry && !(e.day === entry.day && e.id === entry.id));
    const rw = def.reward || {};
    const items = Object.assign({}, rw.items || {});
    let enc = null;
    if (rw.encounter) {
      const dst = dcState();
      if (dst.enc.length < (Number(DC().maxPendingEncounters) || 3)) { enc = dcMakeEncounter(entry); dst.enc.push(enc); }
      else items.beacon = (items.beacon || 0) + 1;   // queue full: a Beacon instead, so the reward is never lost
    }
    const base = dcXpOf(def, entry);
    const xp = base > 0 ? boostXp(base) : 0;
    if (def.id !== (WC().bonus || {}).id) save.journal.weeklyChallenges = (Number(save.journal.weeklyChallenges) || 0) + 1;
    if (base > 0) gainXp(base);
    if (Object.keys(items).length) awardItems(items);
    persist();
    try { flushCloud('force'); } catch (e) { /* ignore */ }
    try { updateHud(); } catch (e) { /* ignore */ }
    dailyRefreshUi();
    return { xp, items, enc };
  }
  // Progress hooks. kind: 'hit' {tier} · 'battle' {win, type, rarity, etype} · 'flee' · 'walk' {m} · 'catch' {etype}
  // · 'evolve' · 'gift' · 'trade' · 'spin' · 'bando'
  function dailyNote(kind, info = {}) {
    try {
      dailyEnsure(); weeklyEnsure();
      const wlist = wcActive();
      const list = dcToday(dcState()).filter(e => e && !e.done).concat(wlist);
      if (!list.length) return;
      let changed = false, walkSave = false, completed = false, bonusDone = false, doneDaily = false, doneWeekly = false;
      for (const cur of list) {
      const def = dcDefOf(cur); if (!def) continue;
      const before = cur.n;
      const win = !!info.win, wild = info.type === 'wild';
      switch (def.kind) {
        // pt719u: battle challenges count wild encounters only; Gym and Community Field fights neither add nor break a streak.
        case 'perfectRow': if (kind === 'hit' && wild) cur.n = info.tier === 'perfect' ? cur.n + 1 : 0; break;
        case 'winRow': if (kind === 'battle' && wild) cur.n = win ? cur.n + 1 : 0; else if (kind === 'flee' && wild) cur.n = 0; break;
        case 'gymWin': if (kind === 'battle' && info.type === 'boss' && win) cur.n++; break;
        case 'gymBattle': if (kind === 'battle' && info.type === 'boss') cur.n++; break;
        case 'fieldWin': if (kind === 'battle' && info.type === 'park' && win) cur.n++; break;
        case 'wildWin': if (kind === 'battle' && wild && win) cur.n++; break;
        case 'beatType': if (kind === 'battle' && wild && win && info.etype === cur.type) cur.n++; break;
        case 'beatRare': if (kind === 'battle' && wild && win && D.RARITY.findIndex(r => r.id === info.rarity) >= 2) cur.n++; break;
        case 'catchType': if (kind === 'catch' && info.wild && info.etype === cur.type) cur.n++; break;   // pt720u: wild catches only
        case 'catchWild': if (kind === 'catch' && info.wild) cur.n++; break;   // pt721u: wild catches only
        case 'perfectHits': if (kind === 'hit' && wild && info.tier === 'perfect') cur.n++; break;   // pt721u: wild fights only
        case 'walk': if (kind === 'walk') cur.n = Math.round((cur.n + Math.max(0, Number(info.m) || 0)) * 10) / 10; break;
        // Weekly-only kinds: any battle win, any PERFECT in the ring, a wild catch during Power Hour
        case 'battleWin': if (kind === 'battle' && win) cur.n++; break;
        case 'perfectAny': if (kind === 'hit' && info.tier === 'perfect') cur.n++; break;
        case 'catchPH': if (kind === 'catch' && info.wild && powerHourNow()) cur.n++; break;
        default: if (kind === def.kind) cur.n++;
      }
      if (cur.n === before && def.kind !== 'perfectRow' && def.kind !== 'winRow') continue;
      changed = true;
      if (cur.n >= cur.goal) {
        cur.n = cur.goal; cur.done = trustedNow();
        completed = true;
        if (wlist.includes(cur)) doneWeekly = true; else doneDaily = true;
      } else if (def.kind !== 'walk' || Math.floor(cur.n / 250) !== Math.floor(before / 250)) walkSave = true;
      }
      if (wlist.length) { const bd = wcSyncBonus(); if (bd) { bonusDone = true; completed = true; } }
      if (completed) {
        persist();
        toast(bonusDone ? `🤖 All 3 weekly challenges done! Claim your mystery drone from Robot Lady` : `🤖 Challenge complete! Tap the Challenges button to claim from Robot Lady`, 'good', 'daily-done');
        if (doneDaily) showChallengeNotif('Daily Challenge Complete');
        if (doneWeekly || bonusDone) showChallengeNotif('Weekly Challenge Complete');
        try { playSfx('super'); } catch (e) { /* ignore */ }
      } else if (walkSave) persist();
      if (changed) dailyRefreshUi();
    } catch (e) { /* never break gameplay */ }
  }
  // Robot Lady's drone: boosted rarity (D.DAILY_CHALLENGES.encounterOdds), honoring the pilot-level tier gates,
  // NWC-EVENT (KEEP: comment about the Bleedwing exclusion in Robot Lady's roll; the code below uses swapNwcOnly/regularSpecies)
  // the NWC-only exclusion (Bleedwing #101) and the region-locked drones (same post-roll swap as everywhere else).
  function dailyRollEncounter(rng, lvl = save.level, country) {
    const O = DC().encounterOdds || { uncommon: 45, rare: 37, epic: 16.5, mythic: 1.5 };
    const tiers = ['uncommon', 'rare', 'epic', 'mythic'].map(id => {
      const pool = regularSpecies(MON).filter(m => !m.starter && m.rarity === id && monMinLvl(m) <= lvl);
      return { k: id, pool, w: pool.length ? (Number(O[id]) || 0) : 0 };
    }).filter(t => t.w > 0);
    let tier, pool;
    if (tiers.length) { const t = pickWeighted(tiers, rng); tier = t.k; pool = t.pool; }
    else { tier = 'common'; pool = regularSpecies(MON).filter(m => !m.starter && m.rarity === 'common'); }
    let m = pool[Math.floor(rng() * pool.length) % pool.length];
    const salt = Math.floor(rng() * 1e9);
    m = regionRareSwap(m, 'daily-enc|' + salt, country, lvl);
    return { mon: m.num, rarity: m.rarity, tier };
  }
  function dcMakeEncounter(entry) {
    const key = `${dcUid()}|${entry.day}|${entry.id}`;
    const r = rngFrom('daily-enc|' + key);
    const pick = dailyRollEncounter(r);
    return {
      key: 'daily:' + hash32(key).toString(36) + '-' + entry.day, mon: pick.mon, rarity: pick.rarity,
      sex: r() < 0.5 ? 'm' : 'f', ivs: [randInt(0, 15, r), randInt(0, 15, r), randInt(0, 15, r)], lvlOff: randInt(0, 2, r),
      shiny: hash32(key + '|shiny') % shinyOdds() === 0, at: trustedNow()
    };
  }
  // One-shot claim. Pays 1000 XP (flat), the items, and queues the encounter. Returns null if not claimable.
  function dailyClaim(entry) {
    const st = dcState();
    if (!entry || !entry.done || entry.claimed) return null;
    const def = dcDef(entry.id); if (!def) return null;
    entry.claimed = trustedNow();
    st.backlog = st.backlog.filter(e => e !== entry && !(e.day === entry.day && e.id === entry.id));
    const rw = def.reward || {};
    const items = Object.assign({}, rw.items || {});
    let enc = null;
    if (rw.encounter) {
      if (st.enc.length < (Number(DC().maxPendingEncounters) || 3)) { enc = dcMakeEncounter(entry); st.enc.push(enc); }
      else items.beacon = (items.beacon || 0) + 1;   // queue full: a Beacon instead, so the reward is never lost
    }
    save.journal.dailyChallenges = (Number(save.journal.dailyChallenges) || 0) + 1;
    // pt719u: Stick Time doubles every XP gain, including this reward. gainXp applies it once (not raw).
    const base = Number(DC().xp) || 1000;
    const xp = boostXp(base);   // the amount actually paid, for the toast
    gainXp(base);
    if (Object.keys(items).length) awardItems(items);
    persist();
    try { flushCloud('force'); } catch (e) { /* ignore */ }
    try { updateHud(); } catch (e) { /* ignore */ }
    dailyRefreshUi();
    return { xp, items, enc };
  }
  function dcEncSpawn(enc) {
    const here = pos || (map ? { lat: map.getCenter().lat, lon: map.getCenter().lng } : { lat: 0, lon: 0 });
    return { key: enc.key, lat: here.lat, lon: here.lon, rarity: enc.rarity, species: (monByNum(enc.mon) || {}).name, mon: enc.mon,
      sex: enc.sex, ivs: enc.ivs, lvlOff: enc.lvlOff, seed: hash32(enc.key), shiny: !!enc.shiny, pilot: enc.pilot || undefined, dailyEnc: enc.key };
  }
  // Start Robot Lady's drone fight. It stays queued until you beat it (a loss or a flee keeps it for later).
  // GEN2-LOCK: a queued Robot Lady drone that is Gen 2 (test builds) waits, kept in the save, until Gen 2 is live
  const dcEncList = st => (st.enc || []).filter(e => !gen2Hidden(e && e.mon));
  function dailyStartEncounter(key) {
    const st = dcState();
    const encs = dcEncList(st);
    const enc = encs.find(e => e.key === key) || encs[0];
    if (!enc) return false;
    if (fight && !fight.over) { toast('Finish your battle first', 'warn'); return false; }
    if (!canFight()) return false;
    closeAll();
    const sp = dcEncSpawn(enc);
    startWildFight(sp);
    if (sp.pilot && !enc.pilot) { enc.pilot = sp.pilot; persist(); }
    return true;
  }
  function dailyEncounterWon(sp) {
    if (!sp || !sp.dailyEnc) return;
    const st = dcState();
    st.enc = st.enc.filter(e => e.key !== sp.dailyEnc);
    dailyRefreshUi();
  }
  // ---- UI: floating button (bottom right of the map) + alert dot
  function dailyRefreshUi() {
    const b = document.getElementById('hud-daily');
    if (b) {
      b.classList.toggle('hidden', !(gameStarted && save && save.starterPicked));
      const dot = document.getElementById('hud-daily-dot');
      if (dot) dot.hidden = !(dcClaimable() > 0 || dcEncList(dcState()).length > 0);
    }
    // Repaint every open Challenges screen, not only the top layer: a claim happens inside Robot Lady's cutscene,
    // which sits on top of the Challenges screen, so the claimed card's button must update underneath it.
    for (const it of stack) if (it && it.el && it.el._dailyRefresh) it.el._dailyRefresh();
  }
  function dcRewardChips(def, entry) {
    const rw = def.reward || {};
    const items = Object.entries(rw.items || {}).map(([k, q]) => `<span class="ach-item r-${esc((D.ITEMS[k] || {}).rarity || 'common')}" title="${esc((D.ITEMS[k] || {}).name || k)}">${itemIcon(k, 18)}${q > 1 ? `×${q}` : ''}</span>`).join('');
    const xpBase = dcXpOf(def, entry);
    return `${xpBase > 0 ? `<span class="ach-xp">+${fmt(boostXp(xpBase))} XP</span>` : ''}${items}${rw.encounter ? '<span class="dc-enc-chip" title="A drone encounter with boosted Rare, Epic and Mythic odds">🎲 Drone encounter · rare odds up</span>' : ''}`;
  }
  function dcCard(entry, opts = {}) {
    const def = dcDefOf(entry); if (!def) return '';
    const pct = Math.max(0, Math.min(100, Math.round(100 * entry.n / Math.max(1, entry.goal))));
    const state = entry.claimed ? 'claimed' : entry.done ? 'done' : 'active';
    const icon = entry.type ? `${def.icon}${dcTypeIcon(entry.type)}` : def.icon;
    return `<div class="dc-card ${state}" data-dc="${esc(entry.day + '|' + entry.id)}">
      <div class="dc-card-top">
        <img class="dc-lady" src="img/npc/robot_lady_${esc(entry.look || 'a')}_portrait.webp" alt="Robot Lady" draggable="false">
        <div class="grow" style="min-width:0;">
          <div class="dc-kicker">${opts.kicker || (entry.w ? 'This week’s challenge' : 'Today’s challenge')} · Robot Lady</div>
          <div class="dc-title"><span class="dc-ic">${icon}</span>${esc(def.title)}</div>
          <div class="dc-text">${esc(dcText(entry))}</div>
        </div>
      </div>
      <div class="dc-bar"><div class="hp-track" style="height:9px;"><div class="hp-fill-player" style="width:${pct}%"></div></div><span class="dc-prog">${esc(dcProgressText(entry))}</span></div>
      <div class="ach-reward dc-reward">${dcRewardChips(def, entry)}</div>
      ${state === 'done' ? `<button class="btn-primary dc-claim" data-claim="${esc(entry.day + '|' + entry.id)}">🎁 Complete! Tap to claim from Robot Lady</button>` : ''}
      ${state === 'claimed' ? `<div class="dc-claimed">✓ Claimed · ${entry.w ? 'next challenges drop Monday at midnight' : 'next challenge drops at midnight'}</div>` : ''}
      ${state === 'active' && !opts.noBribe && !entry.w ? dcBribeBtn(entry) : ''}
    </div>`;
  }
  function dcFindEntry(ref) {
    const st = dcState();
    const all = dcToday(st).concat(st.backlog, wcAll()).filter(Boolean);
    return all.find(e => (e.day + '|' + e.id) === ref) || null;
  }
  // pt801u: Bribe Robot Lady. Spend 10,000 $H to swap ONE unfinished daily challenge for a new one, once per day.
  // The used reroll is saved as st.bribeDay = the daily day key it was used on, so it comes back when the dailies roll
  // over (same day key + trusted time as dailyEnsure). st.bribeGone[day] lists challenges that were swapped away today,
  // so a reroll never brings back a challenge already seen today.
  const DC_BRIBE_COST = 10000;
  const dcBribeUsed = st => !!st.bribeDay && !!st.day && st.bribeDay >= st.day;
  function dcBribeBtn(entry) {
    const st = dcState(), used = dcBribeUsed(st), poor = (Number(save.bux) || 0) < DC_BRIBE_COST;
    const off = used || poor;
    return `<button type="button" class="btn-primary dc-bribe" data-bribe="${esc(entry.day + '|' + entry.id)}"${off ? ' disabled' : ''}${used ? ' title="Already used today"' : poor ? ' title="Not enough $H"' : ''}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></svg></button>`;
  }
  function dcBribePick(st, old) {
    const gone = (st.bribeGone && Array.isArray(st.bribeGone[st.day])) ? st.bribeGone[st.day] : [];
    const skip = new Set(dcToday(st).concat(st.backlog).filter(Boolean).map(e => e.id).concat(gone, [old.id]));
    const pool = (DC().pool || []).filter(dcEligible).filter(c => !skip.has(c.id));
    if (!pool.length) return null;
    const r = Math.random;
    return dcMakeEntry(pool[Math.floor(r() * pool.length) % pool.length], old.day, r);
  }
  // Returns true if the reroll happened. Re-checks everything at confirm time.
  function dcBribe(ref) {
    dailyEnsure();
    const st = dcState();
    const cur = dcToday(st);
    const i = cur.findIndex(e => e && (e.day + '|' + e.id) === ref);
    if (i < 0) return false;
    const old = cur[i];
    if (old.done || old.claimed) return false;
    if (dcBribeUsed(st)) { toast('You already bribed Robot Lady today. Try again tomorrow!', 'warn'); return false; }
    if ((Number(save.bux) || 0) < DC_BRIBE_COST) { toast(`Not enough $H (need $H ${fmt(DC_BRIBE_COST)})`, 'warn'); return false; }
    const nu = dcBribePick(st, old);
    if (!nu) { toast('Robot Lady has no other challenges for you right now', 'warn'); return false; }
    save.bux -= DC_BRIBE_COST;
    if (!st.bribeGone || typeof st.bribeGone !== 'object' || Array.isArray(st.bribeGone)) st.bribeGone = {};
    for (const d of Object.keys(st.bribeGone)) if (d < st.day) delete st.bribeGone[d];
    st.bribeGone[st.day] = (Array.isArray(st.bribeGone[st.day]) ? st.bribeGone[st.day] : []).concat([old.id]);
    if (Array.isArray(st.curs) && st.curs.length) st.curs[i] = nu; else st.curs = cur.map((e, k) => k === i ? nu : e);
    st.cur = st.curs[0] || null;
    st.bribeDay = st.day;
    persist();
    try { updateHud(); } catch (e) { /* ignore */ }
    dailyRefreshUi();
    return true;
  }
  function dcBribeAsk(ref) {
    dailyEnsure();
    const st = dcState();
    const e = dcToday(st).find(x => x && (x.day + '|' + x.id) === ref);
    if (!e || e.done || e.claimed) return;
    if (dcBribeUsed(st)) { toast('You already bribed Robot Lady today. Try again tomorrow!', 'warn'); return; }
    if ((Number(save.bux) || 0) < DC_BRIBE_COST) { toast(`Not enough $H (need $H ${fmt(DC_BRIBE_COST)})`, 'warn'); return; }
    openConfirmModal({
      title: 'Bribe Robot Lady',
      message: `Bribe Robot Lady $H ${fmt(DC_BRIBE_COST)} for a new challenge?`,
      confirmLabel: 'Bribe', cancelLabel: 'Cancel',
      onConfirm: () => dcBribe(ref), swallowOpeningTap: true
    });
  }
  // Challenges screen. Built from sections so Weekly and Event challenges can slot in later; a section with nothing
  // in it is not drawn (no placeholder content).
  function openChallenges() {
    dailyEnsure(); weeklyEnsure();
    const html = `${header('🎯', 'Challenges', 'From Robot Lady', closeBtn, 'linear-gradient(135deg,#A78BFA,#7C3AED)')}
      <div class="screen-pad dc-pad" style="gap:10px;" id="dc-pad"></div>`;
    let timer = 0;
    const el = openLayer(html, { onClose: () => clearInterval(timer) });
    wireClose(el);
    const paint = () => {
      const st = dcState(), now = trustedNow();
      const left = Math.max(0, dcNextMidnight(now) - now);
      const sections = [
        { id: 'daily', title: '', sub: `New challenge in <b id="dc-left">${formatHMS(left)}</b>`,
          body: (dcToday(st).length ? dcToday(st).map(e => dcCard(e)).join('') : '<div class="dc-empty">Robot Lady is thinking up your next challenge…</div>')
            + st.backlog.filter(e => e && e.done && !e.claimed).map(e => dcCard(e, { kicker: 'Still to claim', noBribe: true })).join('') },
        { id: 'encounters', title: 'Robot Lady’s drones', sub: 'Waits here until you beat it',
          body: dcEncList(st).map(enc => {
            return `<div class="dc-enc-row"><div class="dc-enc-q">?</div><div class="grow"><div class="dc-title" style="font-size:14px;">A mystery drone is waiting</div><div class="dc-text">Rare odds boosted · sent by Robot Lady</div></div><button class="btn-primary dc-fly" data-fly="${esc(enc.key)}">⚔️ Fly it</button></div>`;
          }).join('') },
        { id: 'weekly', title: 'Weekly', sub: `New challenges in <b id="wc-left">${wcLeftText(now)}</b>`,
          body: (() => { const w = wcState(); if (!w.cards.length) return ''; return w.cards.map(e => dcCard(e, { noBribe: true })).join('') + (w.bonus ? dcCard(w.bonus, { noBribe: true, kicker: 'Weekly bonus' }) : '')
            + w.backlog.filter(e => e && e.done && !e.claimed).map(e => dcCard(e, { kicker: 'Still to claim', noBribe: true })).join(''); })() },
        { id: 'event', title: 'Event', body: '' }      // future: event challenges
      ];
      $('#dc-pad', el).innerHTML = sections.filter(s => s.body).map(s => `<div class="dc-section" data-section="${s.id}">
          <div class="dc-sec-head"><span class="dc-sec-title">${esc(s.title)}</span>${s.sub ? `<span class="dc-sec-sub">${s.sub}</span>` : ''}</div>${s.body}</div>`).join('')
        + '<button class="btn-ghost" data-close>Back</button>';
      hydrate($('#dc-pad', el));
      wireClose(el);
      el.querySelectorAll('[data-claim]').forEach(b => bindTap(b, () => { const e = dcFindEntry(b.dataset.claim); if (e) openRobotLadyCutscene(e); }));
      el.querySelectorAll('.dc-card.done').forEach(c => bindTap(c, ev => { if (ev && ev.target && ev.target.closest && ev.target.closest('[data-claim]')) return; const e = dcFindEntry(c.dataset.dc); if (e) openRobotLadyCutscene(e); }));
      el.querySelectorAll('[data-fly]').forEach(b => bindTap(b, () => dailyStartEncounter(b.dataset.fly)));
      el.querySelectorAll('[data-bribe]').forEach(b => bindTap(b, () => dcBribeAsk(b.dataset.bribe)));
    };
    paint();
    el._dailyRefresh = paint;
    timer = setInterval(() => {
      if (!el.isConnected) { clearInterval(timer); return; }
      const now = trustedNow(), st = dcState();
      if (dcDayKey(now) > st.day || wcWeekKey(now) > wcState().week) { dailyEnsure(now); weeklyEnsure(now); paint(); dailyRefreshUi(); return; }
      const lt = $('#dc-left', el); if (lt) lt.textContent = formatHMS(Math.max(0, dcNextMidnight(now) - now));
      const wt = $('#wc-left', el); if (wt) wt.textContent = wcLeftText(now);
    }, 1000);
    return el;
  }
  // ---- Robot Lady reward cutscene: she walks in, thanks you, hands over the XP + items (and the drone encounter).
  // Nothing is paid until you tap Take it / Fly it, so closing the app mid-scene loses nothing; then it pays once.
  function openRobotLadyCutscene(entry) {
    if (!entry || !entry.done || entry.claimed) return null;
    const def = dcDefOf(entry); if (!def) return null;
    const lines = DC().thanks || ['Thank you, pilot!'];
    const line = lines[hash32(entry.day + entry.id) % lines.length];
    const rw = def.reward || {};
    const chips = (dcXpOf(def, entry) > 0 ? [`<div class="dc-cut-chip xp" style="--d:0">⚡ +${fmt(boostXp(dcXpOf(def, entry)))} XP</div>`] : [])
      .concat(Object.entries(rw.items || {}).map(([k, q], i) => `<div class="dc-cut-chip" style="--d:${i + 1}">${itemIcon(k, 26)}<span>${esc((D.ITEMS[k] || {}).name || k)}${q > 1 ? ` ×${q}` : ''}</span></div>`))
      .concat(rw.encounter ? [`<div class="dc-cut-chip enc" style="--d:${Object.keys(rw.items || {}).length + 1}"><span class="dc-enc-q sm">?</span><span>Mystery drone · rare odds up</span></div>`] : []);
    const html = `<div class="dc-cut" id="dc-cut">
        <div class="dc-cut-rays"></div>
        <div class="dc-cut-head">🎯 ${esc(def.title)} · Complete!</div>
        <div class="dc-cut-stage"><img class="dc-cut-lady" src="img/npc/robot_lady_${esc(entry.look || 'a')}.webp" alt="Robot Lady" draggable="false"></div>
        <div class="dc-cut-bubble"><div class="dc-cut-name">ROBOT LADY</div><div class="dc-cut-line" id="dc-cut-line"></div></div>
        <div class="dc-cut-gifts">${chips.join('')}</div>
        <div class="dc-cut-btns">${rw.encounter
          ? '<button class="btn-primary dc-cut-go" id="dc-cut-fly">⚔️ Take it & fly the drone!</button><button class="btn-ghost dc-cut-later" id="dc-cut-take">Take it · fly the drone later</button>'
          : '<button class="btn-primary dc-cut-go" id="dc-cut-take">🎁 Take it!</button>'}</div>
      </div>`;
    const el = openLayer(html, { locked: true });
    el.classList.add('dc-cut-layer');
    try { playSfx('super'); } catch (e) { /* ignore */ }
    // typewriter line
    const ln = $('#dc-cut-line', el); let i = 0;
    const freeze = params.has('dcfreeze');
    if (freeze) ln.textContent = `“${line}”`;
    else { const tw = setInterval(() => { if (!el.isConnected) { clearInterval(tw); return; } i++; ln.textContent = `“${line.slice(0, i)}${i < line.length ? '' : '”'}`; if (i >= line.length) clearInterval(tw); }, 28 * SLOWMO); }
    let done = false;
    const finish = fly => {
      if (done) return; done = true;
      const got = entry.w ? weeklyClaim(entry) : dailyClaim(entry);
      closeLayerEl(el);
      if (!got) return;
      playSfx('levelup');
      toast(`🤖 Robot Lady: ${got.xp > 0 ? `+${fmt(got.xp)} XP` : 'Weekly bonus'}${got.enc ? (got.xp > 0 ? ' · ' : ': ') + 'a drone is on its way!' : ''}`, 'good');
      if (fly && got.enc) {
        // let any level-up medallion / rewards popup finish first
        const go = (n = 0) => { if ((levelUpShowing || document.getElementById('levelup-rewards') || levelQueue.length) && n < 120) { setTimeout(() => go(n + 1), 400); return; } dailyStartEncounter(got.enc.key); };
        setTimeout(go, 350);
      }
    };
    const t = $('#dc-cut-take', el); if (t) bindTap(t, () => finish(false));
    const f = $('#dc-cut-fly', el); if (f) bindTap(f, () => finish(true));
    return el;
  }
  setInterval(() => { try { if (gameStarted && save) { const st = dcState(), d = st.day, w0 = wcState().week; dailyEnsure(); weeklyEnsure(); if (dcState().day !== d || wcState().week !== w0) dailyRefreshUi(); } } catch (e) { /* ignore */ } }, 15000);
  function interactSpawn(key) {
    const sp = spawns.find(x => x.key === key);
    if (!sp || justDragged() || stack.length || !reachable(sp.lat, sp.lon)) return;
    if (!canFight()) return;
    enterTarget(sp.lat, sp.lon, () => startWildFight(sp));
  }

  // ------------------------------------------------------------------ fights
  let fight = null;
  function enemyStats(lvl, rm, mult = { hp: 1, dmg: 1, def: 1 }) {
    return {
      maxHp: Math.round((60 + 6.5 * (lvl - 1)) * rm * mult.hp),
      dmg: Math.round((13 + 1.2 * (lvl - 1)) * rm * mult.dmg),
      def: Math.round((8 + 0.8 * (lvl - 1)) * rm * mult.def)
    };
  }
  function canFight() {
    const team = teamDrones();
    if (!team.length) {
      toast('Your Battle Team is empty — add at least 1 whoop in Drone Bag', 'warn');
      return false;
    }
    const healthy = team.filter(d => droneStats(d).hp > 0);
    if (!healthy.length) {
      const lead = team.find(d => d.id === save.activeDroneId) || team[0];
      toast(`${lead.name} is crashed (0 HP) — repair your Battle Team`, 'warn');
      return false;
    }
    return true;
  }
  // Shiny: personal roll per pilot when the encounter opens. 1/4096, or 1/2048 on a 10+ wild-win streak ("Hot Pack").
  let forceShinyNext = params.get('forceshiny') === '1';
  function shinyOdds() {
    const base = (save.journal.streak || 0) >= 10 ? 2048 : 4096;
    // NWC-EVENT (REMOVE-CLAUSE: event-zone shiny multiplier; becomes `return base;`)
    return (window.NWC && NWC.shinyOdds) ? NWC.shinyOdds(base) : base;
  }
  const isNaturalShiny = sp => hash32(`${D.WORLD_SEED}|${sp.key}|${account ? account.uid : 'anon'}|shiny`) % shinyOdds() === 0;
  function shinyRoll(sp) {
    if (forceShinyNext) { forceShinyNext = params.get('forceshiny') === 'all'; return true; }
    return isNaturalShiny(sp);
  }
  function monEnemy(m, lvl, rm, mult, o = {}) {
    const k = monKf(m);
    const e = enemyStats(lvl, rm, { hp: k.hp * (mult ? mult.hp : 1), dmg: k.dmg * (mult ? mult.dmg : 1), def: k.def * (mult ? mult.def : 1) });
    const en = Object.assign({ name: o.name || m.name, lvl, rarity: o.rarity || m.rarity, mon: m.num, sex: o.sex || 'm', shiny: !!o.shiny, type: m.type }, e, { hp: e.maxHp });
    if (o.xmasVariant && isXmasSpecies(m.num)) en.xmasVariant = true;
    // NWC-EVENT (REMOVE-CLAUSE: event variant wild enemies; red/nwcVariant on enemies exist only during the event)
    if (o.nwcVariant) { en.nwcVariant = true; en.name = (window.NWC && NWC.speciesName) ? NWC.speciesName(m.num, true) : en.name; }
    if (o.red) en.red = true;
    if (o.golden) en.golden = true;
    if (o.evolved && evoOf(m.num)) {   // CA-24: spawns flagged evolved:true use the evolved form (+stats unless the caller already scaled them)
      en.evolved = true;
      if (!o.name) en.name = evoOf(m.num).name;
      if (o.evoBoost !== false) { const k2 = (D.EVOLUTION && D.EVOLUTION.statMult) || 1.3; en.maxHp = Math.round(en.maxHp * k2); en.hp = en.maxHp; en.dmg = Math.round(en.dmg * k2); en.def = Math.round(en.def * k2); }
    }
    en.moves = movesFor(en);
    return en;
  }
  function startWildFight(sp) {
    if (!canFight()) return;
    const pilot = choosePilot(sp);
    const lvl = clamp(save.level + sp.lvlOff, 1, D.MAX_LEVEL);
    const rm = rarityById(sp.rarity).m;
    const m = monByNum(sp.mon) || MON[0];
    if (sp.shiny == null) sp.shiny = shinyRoll(sp);
    // NWC-EVENT (REMOVE-CLAUSE: nwcVariant/red passed from the event spawn into the encounter)
    const wt = D.WILD_TOUGH || { hp: 1, dmg: 1 };   // balance: wild fights only (see data.js WILD_TOUGH)
    const enemy = monEnemy(m, lvl, rm, { hp: wt.hp || 1, dmg: wt.dmg || 1, def: 1 }, { rarity: sp.rarity, sex: sp.sex, shiny: sp.shiny, evolved: !!sp.evolved, xmasVariant: !!sp.xmasVariant, nwcVariant: !!sp.nwcVariant, red: !!sp.red, golden: (sp.nwcVariant || sp.red) ? false : goldenRoll(sp) });
    // t387u: wild mythics and wild evolved forms are tankier in the fight (extra HP only; damage, defense and caught stats unchanged).
    const toughK = (sp.evolved ? ((D.EVOLUTION && D.EVOLUTION.wildHpMult) || 1.4) : 1) * (sp.rarity === 'mythic' ? ((D.EVOLUTION && D.EVOLUTION.wildMythicHpMult) || 1.6) : 1);
    if (toughK !== 1) { enemy.maxHp = Math.round(enemy.maxHp * toughK); enemy.hp = enemy.maxHp; }
    const go = () => beginFight({ type: 'wild', spawn: sp, pilot, title: 'Wild Whoop Fight', enemy });
    if (enemy.golden) {
      // The roll is only made here (when the encounter opens), never for map markers. Wait (briefly) for the gold art so the reveal never flashes normal art.
      if (goldIntroBusy) return;
      goldIntroBusy = true;
      goldWithTimeout(monSrc(enemy.mon, enemy.sex, enemy.shiny, enemy.evolved, enemy.xmasVariant), 900).then(() => { goldIntroBusy = false; playGoldenIntro(enemy, go); });
    } else if (enemy.shiny) playShinyIntro(enemy, go); else playEncounterIntro(enemy, go);
  }
  // ---- v0.9 wild encounter zoom-in close-up -> zoom-out into fight scene (no shiny effects)
  function playEncounterIntro(e, done) {
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const el = document.createElement('div'); el.id = 'encounter-intro';
    el.innerHTML = `<div class="si-stage"><img class="si-mon mon-img" src="${monSrc(e.mon, e.sex, false, e.evolved, e.xmasVariant)}" alt=""></div>
      <div class="si-text">A wild ${esc(e.name)} appeared!</div>`;
    document.body.appendChild(el);
    const stage = $('.si-stage', el);
    const freeze = params.has('introfreeze') ? Number(params.get('introfreeze')) : -1;
    const t0 = performance.now(); let ended = false, last = 0;
    function end() { if (ended) return; ended = true; el.remove(); done(); }
    function frame(now) {
      if (ended) return;
      const t = freeze >= 0 ? freeze : (now - t0) / SLOWMO;
      last = t;
      let sc = 1;
      if (reduced) sc = 1;
      else if (t < 320) sc = 2.45;
      else if (t < 820) sc = 2.45 - 1.45 * ease.outBack((t - 320) / 500, 1.1);
      stage.style.transform = `scale(${sc})`;
      if (freeze < 0 && t >= (reduced ? 220 : 900)) { end(); return; }
      requestAnimationFrame(frame);
    }
    el.addEventListener('click', () => { if (last >= 300 && freeze < 0) end(); });
    requestAnimationFrame(frame);
  }
  // ---- v0.7 shiny encounter intro (MONSTERS.md §5.3): zoom in → white flash → swap to shiny → zoom out + sparkle ring → battle.
  const ease = {
    inCubic: x => x * x * x, outQuad: x => 1 - (1 - x) * (1 - x), outCubic: x => 1 - Math.pow(1 - x, 3), inQuad: x => x * x,
    outBack: (x, s = 1.70158) => 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2)
  };
  let shinyIntroEl = null, goldIntroBusy = false;
  function playGoldenIntro(e, done) { return playShinyIntro(e, done); }   // golden reveal = shiny reveal pipeline + gold sparkle explosion
  function playShinyIntro(e, done) {
    const isG = !!e.golden, isS = !!e.shiny;
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const el = document.createElement('div'); el.id = 'shiny-intro'; if (isG) el.className = 'golden';
    el.innerHTML = `<div class="si-vig"></div><div class="si-gold"></div><div class="si-gold-ring"></div><div class="si-stage"><img class="si-mon mon-img" src="${monSrc(e.mon, e.sex, false, e.evolved, e.xmasVariant)}" alt=""></div>
      <canvas class="si-fx"></canvas><div class="si-white"></div>${isG ? `<span class="si-pill si-pills">${isS ? '<span class="shiny-pill">✦ SHINY!</span>' : ''}<span class="golden-pill">★ GOLDEN!</span></span>` : '<span class="shiny-pill si-pill">✦ SHINY!</span>'}<div class="si-text">A wild ${isS ? '✦ shiny ' : ''}${isG ? '★ golden ' : ''}${esc(e.name)} swooped in!</div>`;
    document.body.appendChild(el); shinyIntroEl = el;
    const shinyBase = monSrc(e.mon, e.sex, isS, e.evolved, e.xmasVariant); if (S.monImage) S.monImage(shinyBase);
    const shinySrc = (isG && goldUrlOf(shinyBase)) || shinyBase;   // golden (or golden+shiny): the gold-mapped art; shiny-only: the shiny art
    const stage = $('.si-stage', el), mon = $('.si-mon', el), white = $('.si-white', el), gold = $('.si-gold', el), goldRing = $('.si-gold-ring', el), vig = $('.si-vig', el), pill = $('.si-pill', el), text = $('.si-text', el), cvs = $('.si-fx', el);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth, H = window.innerHeight; cvs.width = W * dpr; cvs.height = H * dpr;
    const cx = cvs.getContext('2d'); cx.scale(dpr, dpr);
    const freeze = isG && params.has('goldenfreeze') ? Number(params.get('goldenfreeze')) : params.has('shinyfreeze') ? Number(params.get('shinyfreeze')) : -1;
    const t0 = performance.now(); let swapped = false, chimed = false, ended = false, last = 0, twAttached = false;
    // Golden sparkle explosion: two waves of gold stars thrown outward from the drone (decelerating, slight drift), 14 of them big
    const gp = isG ? Array.from({ length: 44 }, (_, i) => ({ w: i < 26 ? 0 : 1, a: Math.random() * Math.PI * 2, d: 70 + Math.random() * 250, life: 760 + Math.random() * 560, r: (i % 3 === 0 ? 14 : 6) + Math.random() * (i % 3 === 0 ? 9 : 6), delay: Math.random() * 90, col: ['#FFF6D0', '#FFD24A', '#F5B015', '#FFE9A0'][i % 4], spin: (Math.random() - 0.5) * 3 })) : null;
    const lines = Array.from({ length: 18 }, (_, i) => ({ a: i / 18 * Math.PI * 2 + rand() * 0.2, d: 0.55 + rand() * 0.3 }));
    function star(x, y, r, a) {
      cx.save(); cx.translate(x, y); cx.rotate(a); cx.beginPath();
      for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * 0.28 : r; const an = i * Math.PI / 4; cx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
      cx.closePath(); cx.fill(); cx.restore();
    }
    function end() {
      if (ended) return; ended = true; el.remove(); shinyIntroEl = null; done();
      setTimeout(() => { document.querySelectorAll('#enemy-card .shiny-pill, #enemy-card .golden-pill').forEach(p => p.classList.add('pop')); }, 30);
    }
    function frame(now) {
      if (ended) return;
      const t = freeze >= 0 ? freeze : (now - t0) / SLOWMO;
      last = t;
      let sc = 1;
      if (reduced) sc = 1;
      else if (t < 80) sc = 1;
      else if (t < 450) sc = 1 + 1.4 * ease.inCubic((t - 80) / 370);
      else if (t < 640) sc = 2.4;
      else if (t < 1100) sc = 2.4 - 1.4 * ease.outBack((t - 640) / 460, 1.15);
      stage.style.transform = `scale(${sc})`;
      vig.style.opacity = reduced ? 0 : t < 80 ? 0 : t < 450 ? (t - 80) / 370 : t < 640 ? 1 : t < 1100 ? Math.max(0, 1 - (t - 640) / 460) : 0;
      let wa = 0;
      if (reduced) wa = t < 125 ? t / 125 : t < 250 ? 1 - (t - 125) / 125 : 0;
      else if (t >= 380 && t < 520) wa = ease.outQuad((t - 380) / 140);
      else if (t >= 520 && t < 640) wa = 1;
      else if (t >= 640 && t < 1000) wa = 1 - ease.outCubic((t - 640) / 360);
      white.style.opacity = wa;
      // Gold flash + expanding glow ring around the shiny drone
      if (gold) {
        const ga = t >= 500 && t < 660 ? ease.outQuad((t - 500) / 160) * 0.72
          : t >= 660 && t < 1120 ? (1 - ease.outCubic((t - 660) / 460)) * 0.72 : 0;
        gold.style.opacity = ga;
      }
      if (goldRing) {
        if (t >= 520 && t < 1180) {
          const rk = (t - 520) / 660;
          goldRing.style.opacity = rk < 0.25 ? rk / 0.25 : 1 - ease.outQuad((rk - 0.25) / 0.75);
          goldRing.style.transform = `scale(${0.45 + 1.45 * ease.outCubic(rk)})`;
        } else {
          goldRing.style.opacity = 0;
        }
      }
      if (!chimed && t >= (reduced ? 0 : 450)) { chimed = true; playSfx('shiny'); if (isG) setTimeout(() => { try { playSfx('super'); } catch (er) { } }, 260); }
      if (!swapped && t >= (reduced ? 120 : 520)) { swapped = true; mon.src = shinySrc; }
      // canvas: speed lines (80–450) and doubled primary sparkle ring + bold second burst
      cx.clearRect(0, 0, W, H);
      const ox = W / 2, oy = H * 0.44;
      if (!reduced && t >= 80 && t < 450) {
        const k = (t - 80) / 370; cx.strokeStyle = 'rgba(255,255,255,0.85)'; cx.lineWidth = 3; cx.lineCap = 'round';
        const R0 = Math.hypot(W, H) * 0.6;
        lines.forEach(l => { const r1 = R0 * (1 - k * l.d), r2 = r1 - R0 * 0.18; cx.beginPath(); cx.moveTo(ox + Math.cos(l.a) * r1, oy + Math.sin(l.a) * r1); cx.lineTo(ox + Math.cos(l.a) * Math.max(40, r2), oy + Math.sin(l.a) * Math.max(40, r2)); cx.stroke(); });
      }
      const spriteW = 150 * sc, rad = 0.65 * spriteW + 22;
      const rot = Math.max(0, t - 660) / 1000 * Math.PI / 5;
      // Burst 1: 24 bigger dual-orbit stars (double initial density)
      for (let i = 0; i < 24; i++) {
        const ti = reduced ? 200 : t - 660 - (i % 12) * 28;
        if (ti < 0 || ti >= 460) continue;
        const sz = ti < 160 ? 1.3 * ease.outBack(ti / 160) : 1.3 * (1 - ease.inQuad((ti - 160) / 300));
        const a = -Math.PI / 2 + i * (Math.PI / 12) + rot;
        const rOrb = rad + (i % 2 ? 22 : -6);
        cx.fillStyle = i % 2 ? '#FDE047' : '#FFFFFF';
        if (isG && !isS) cx.fillStyle = i % 2 ? '#FFD24A' : '#FFF6D0';
        cx.shadowColor = i % 2 ? 'rgba(251,191,36,0.85)' : 'rgba(255,244,180,0.75)';
        cx.shadowBlur = 14;
        star(ox + Math.cos(a) * rOrb, oy + Math.sin(a) * rOrb, (i % 2 ? 21 : 17) * Math.max(0, sz), rot * (i % 2 ? 1 : -1));
      }
      // Burst 2: second expanding celebratory burst of 20 gold & cyan stars
      for (let i = 0; i < 20; i++) {
        const ti = reduced ? 200 : t - 1020 - (i % 10) * 24;
        if (ti < 0 || ti >= 500) continue;
        const k2 = ti / 500;
        const sz = ti < 150 ? 1.35 * ease.outBack(ti / 150) : 1.35 * (1 - ease.inQuad((ti - 150) / 350));
        const a = -Math.PI / 2 + i * (Math.PI / 10) + Math.PI / 20 - rot * 0.8;
        const rExp = rad * (0.95 + 0.55 * ease.outCubic(k2));
        cx.fillStyle = i % 3 === 0 ? (isG && !isS ? '#FFF1B0' : '#BAE6FD') : (i % 2 ? '#FEF08A' : '#FBBF24');
        cx.shadowColor = 'rgba(253,224,71,0.9)';
        cx.shadowBlur = 16;
        star(ox + Math.cos(a) * rExp, oy + Math.sin(a) * rExp, (i % 2 ? 24 : 18) * Math.max(0, sz), -rot);
      }
      if (isG) {
        // Burst 3: the gold explosion. Wave 0 at the reveal (t=540), wave 1 with the second pop (t=1000).
        cx.shadowColor = 'rgba(245,176,21,0.95)'; cx.shadowBlur = 10;
        gp.forEach(q => {
          const ti = reduced ? (t >= 120 && t < 900 ? 300 : -1) : t - (q.w ? 1000 : 540) - q.delay;
          if (ti < 0 || ti >= q.life) return;
          const k = ti / q.life, dist = q.d * ease.outCubic(Math.min(1, k * 1.15)) * (q.w ? 0.75 : 1);
          const x = ox + Math.cos(q.a) * dist, y = oy + Math.sin(q.a) * dist + 26 * k * k;
          const sz = k < 0.18 ? ease.outBack(k / 0.18) : 1 - ease.inQuad((k - 0.18) / 0.82);
          cx.globalAlpha = Math.min(1, 1.4 * (1 - k));
          cx.fillStyle = q.col;
          star(x, y, q.r * Math.max(0, sz), q.spin * k * 2);
        });
        cx.globalAlpha = 1;
        // then the sparkles keep floating around the drone, like the shiny twinkles (gold; plus the shiny ones for golden+shiny)
        if (!twAttached && t >= (reduced ? 200 : 820)) {
          twAttached = true;
          attachShinyTwinkles(el, { golden: true, around: true, max: 12, every: 150 });
          if (isS) attachShinyTwinkles(el, { around: true, max: 8, every: 220 });
        }
      }
      cx.shadowBlur = 0;
      if (t >= 1700) {
        const k = Math.min(1, (t - 1700) / 200);
        const ps = k < 0.7 ? 1.1 * ease.outBack(k / 0.7) : 1.1 - 0.1 * ((k - 0.7) / 0.3);
        pill.style.transform = `translateX(-50%) scale(${ps})`; text.style.opacity = Math.min(1, (t - 1700) / 200);
      }
      if (freeze < 0 && t >= 2100) { end(); return; }
      requestAnimationFrame(frame);
    }
    el.addEventListener('click', () => { if (last >= 1100 && freeze < 0) end(); });   // taps ignored until 1,100 ms
    requestAnimationFrame(frame);
  }
  function beginFight(f) {
    const team = teamDrones();
    const d = team.find(x => x.id === save.activeDroneId && droneStats(x).hp > 0)
      || team.find(x => droneStats(x).hp > 0)
      || team[0]
      || activeDrone();
    if (d && d.id && save.activeDroneId !== d.id) save.activeDroneId = d.id;
    fight = Object.assign({ turn: 1, lipoTurns: 0, stunTurns: 0, meStun: 0, vtxUsed: false, karenUsed: false, over: false, log: 'Your move!', drone: d, sides: { me: {}, foe: {} }, lastMoves: {} }, f);
    noteEnemySeen(fight.enemy);
    fight.fullHpStart = team.length > 0 && team.every(x => { const st = droneStats(x); return st.hp >= st.maxHp; });   // Blackbox Says Otherwise
    if (window.WhoopRadio) window.WhoopRadio.setDuck(true);
    if (f.type !== 'friend') save.recentPilots = [f.pilot].concat(save.recentPilots.filter(n => n !== f.pilot)).slice(0, 3);   // a friend's name is not an NPC pilot
    if (f.type === 'wild') save.journal.pilotsMet[f.pilot] = (save.journal.pilotsMet[f.pilot] || 0) + 1;
    persist();
    renderFight();
  }
  // v0.4 battle screen: field on the top 3/4 (enemy small upper-right, your whoop big lower-left, seen from behind),
  // one rounded panel on the bottom 1/4 with your drone + FIGHT / ITEMS / FLEE.
  const UP_ITEMS = ['vtx', 'karen'];                       // flick UP: thrown at the enemy
  const DOWN_ITEMS = ['glue', 'iron', 'lipo'];    // flick DOWN: used on your own whoop
  const canSwapInBattle = () => save.level >= 5 && save.droneBag.owned;
  // Streak Heat (pt704u): flame meter on the fight screen showing the current win streak out of 10; 10+ = "Hot Props" (the
  // existing 10-win shiny boost, unchanged). Small milestone payouts once per streak, tracked by journal.streakHeatPaid
  // (highest milestone already paid in the current streak; reset to 0 whenever the streak resets on a loss or flee).
  const STREAK_HEAT_GOAL = 10;
  const STREAK_HEAT_MILESTONES = [{ at: 3, items: { props: 1 } }, { at: 5, items: { lipo: 1 } }];
  const streakHeatTop = s => STREAK_HEAT_MILESTONES.reduce((m, x) => (s >= x.at ? x.at : m), 0);
  function streakHeatPaid() {
    const j = save.journal;
    if (j.streakHeatPaid == null) j.streakHeatPaid = 0;   // fresh save (old saves are marked in normalizeSave)
    // A streak of 0 can never hold paid milestones.
    if (!(j.streak > 0)) j.streakHeatPaid = 0;
    return j.streakHeatPaid;
  }
  function streakHeatItemText(items) {
    return Object.entries(items).map(([k, q]) => `+${q} ${(D.ITEMS[k] && D.ITEMS[k].name) || k}`).join(', ');
  }
  function streakHeatOnWin() {
    const j = save.journal, s = j.streak || 0;
    let paid = streakHeatPaid();
    const got = [];
    for (const m of STREAK_HEAT_MILESTONES) {
      if (s >= m.at && paid < m.at) { addItems(m.items); paid = m.at; got.push(m); }
    }
    j.streakHeatPaid = paid;
    got.forEach((m, i) => setTimeout(() => toast(`🔥 ${m.at} wins in a row! ${streakHeatItemText(m.items)}`, 'good', 'streak-heat-' + m.at), 1400 + i * 2700));
  }
  function streakHeatHtml() {
    const s = Math.max(0, save.journal.streak || 0);
    const hot = s >= STREAK_HEAT_GOAL;
    const n = Math.min(s, STREAK_HEAT_GOAL);
    let segs = '';
    for (let i = 1; i <= STREAK_HEAT_GOAL; i++) segs += `<i class="${i <= n ? 'on' : ''}${STREAK_HEAT_MILESTONES.some(m => m.at === i) ? ' ms' : ''}"></i>`;
    const flame = `<svg class="f2-heat-flame" viewBox="0 0 24 28" aria-hidden="true"><path d="M12.5 1.5c.6 4.2-2.4 6.1-4.6 8.6C5.9 12.3 4.5 14.6 4.5 17.6c0 4.9 3.4 8.4 7.5 8.4s7.5-3.5 7.5-8.4c0-3.4-1.7-5.9-3.6-8.1-.3 1.6-1 2.8-2.2 3.6.6-4-.2-8-1.2-11.6z"/><path class="in" d="M12 14.2c.3 2.1-1.9 3-1.9 5.2 0 1.6 1 2.7 2.1 2.7s2.1-1.1 2.1-2.7c0-2.1-1.8-3.1-2.3-5.2z"/></svg>`;
    return `<div class="f2-heat${hot ? ' hot' : ''}" id="f2-heat" data-streak="${s}">${flame}<div class="f2-heat-body"><div class="f2-heat-txt">${hot ? 'Hot Props' : `${s}/${STREAK_HEAT_GOAL}`}</div><div class="f2-heat-segs">${segs}</div></div></div>`;
  }
  function fightHtml() {
    const f = fight, e = f.enemy, d = f.drone;
    const isBoss = f.type === 'boss';
    const hasSwap = canSwapInBattle();
    const leader = isBoss ? D.LEADERS.find(l => l.id === f.leaderId) : null;
    const partner = isBoss ? duoPartnerOf(leader) : null;
    const isFriendB = f.type === 'friend';
    const pilotObj = (!isBoss && !isFriendB && window.WS_PILOTS) ? window.WS_PILOTS.get(f.pilot) : null;
    if (isBoss && leader && S.pilotImage) {
      S.pilotImage(leader.bust); S.pilotImage(leader.full);
      if (partner) { S.pilotImage(partner.bust); S.pilotImage(partner.full); }
    } else if (pilotObj && S.pilotImage) { S.pilotImage(pilotObj.bust); S.pilotImage(pilotObj.full); }
    const portrait = (isBoss && partner)
      ? `<span class="f2-duo-portraits"><canvas data-draw="leader" data-id="${leader.id}" width="84" height="84" class="f2-portrait boss"></canvas><canvas data-draw="leader" data-id="${partner.id}" width="84" height="84" class="f2-portrait boss"></canvas></span>`
      : isBoss
        ? `<canvas data-draw="leader" data-id="${f.leaderId}" width="104" height="104" class="f2-portrait boss"></canvas>`
        : (isFriendB && friendLookOf(friendByUid(f.friendUid)))
          ? `<canvas data-draw="friendhero" data-uid="${esc(f.friendUid)}" width="104" height="104" class="f2-portrait"></canvas>`
          : `<canvas data-draw="pilot" data-name="${esc(f.pilot)}" width="104" height="104" class="f2-portrait"></canvas>`;
    const fullSrc = isBoss ? (leader && leader.full) : (pilotObj && pilotObj.full);
    const fullAlt = isBoss ? (leader && leader.name) : (pilotObj && pilotObj.name);
    const rivalFull = (isBoss && partner)
      ? `<img class="f2-rival-full duo-a" src="${esc(leader.full)}" alt="${esc(leader.name)}"/><img class="f2-rival-full duo-b" src="${esc(partner.full)}" alt="${esc(partner.name)}"/>`
      : (fullSrc ? `<img class="f2-rival-full" src="${esc(fullSrc)}" alt="${esc(fullAlt || '')}"/>` : '');
    const bossTitle = (isBoss && partner) ? (leader.duoName || `${leader.name} & ${partner.name}`) : (isBoss ? leader.name : f.pilot);
    const rar = rarityById(e.rarity);
    const sky = f.type === 'boss' ? 'boss' : (f.type === 'park' || f.type === 'gauntlet' || isFriendB) ? 'park' : 'wild';
    const pipsHtml = (f.enemyTeam && f.enemyTeam.length > 1)
      ? `<span class="f2-epips" id="f2-epips">${f.enemyTeam.map((tm, idx) => `<span class="f2-epip ${idx < (f.enemyIdx || 0) ? 'ko' : idx === (f.enemyIdx || 0) ? 'cur' : ''}"></span>`).join('')}</span>`
      : '';
    const theme = (isBoss && leader && leader.theme) ? ' ' + leader.theme : '';
    return `<div class="f2 ${sky}${theme}" id="f2">
      <div class="f2-field" id="f2-field">
        <div class="f2-hills"></div>
        ${rivalFull}
        <div class="f2-enemy-card" id="enemy-card">
          ${portrait}
          <div class="grow">
            <div class="row" style="justify-content:space-between;gap:4px;"><span class="f2-name">${esc(bossTitle)}${pipsHtml}${isFriendB && !f.rewarded ? '<span class="f2-practice-tag" id="f2-practice">PRACTICE</span>' : ''}</span>
              <span class="rarity-pill rarity-${rar.id === 'mythic' ? 'mythic' : rar.id}" id="f2-erarity" style="font-size:9px;">${isBoss ? `Boss ${((f.enemyIdx || 0) + 1)}/${(f.enemyTeam ? f.enemyTeam.length : 1)}` : rar.label} · Lv.${e.lvl}</span></div>
            <div class="f2-sub"><span id="f2-esub">${esc(e.name)}${sexGlyph(e)}${variantPills(e)}${xmasPill(e)}${e.mon && dexStateOf(dexKey(e.mon, e.evolved)) < 2 ? '<span class="new-dex-badge" id="f2-new-badge">NEW</span>' : ''}</span><span id="f2-ehp-txt"></span></div>
            <div class="hp-track"><div class="hp-fill-rival" id="f2-ehp"></div></div>
          </div>
        </div>
        ${isBoss ? `<div class="f2-quote">“${esc(leader.line)}”</div>` : ''}
        <div class="f2-pad enemy"></div>
        <div class="f2-enemy" id="f2-enemy"><div class="f2-ring"></div><div class="f2-bob${groundCls(e)}">${e.mon ? monImg(e, 128) : whoopCanvas(e.colors, 118, false, e.traits, true)}</div><div class="f2-stun hidden" id="f2-stun">⚡</div></div>
        <div class="f2-pad mine"></div>
        <div class="f2-mine" id="f2-mine"><div class="f2-bob slow${groundCls(d)}">${d.mon ? monImg(d, 230, { back: true }) : `<canvas data-draw="whoopback" data-spin="1" data-c='${JSON.stringify(d.colors)}' ${d.traits ? `data-t='${JSON.stringify(d.traits)}'` : ''} width="540" height="480" style="width:270px;height:240px"></canvas>`}</div></div>
        <canvas class="f2-fx-canvas" id="f2-fx-canvas" aria-hidden="true"></canvas>
        <div class="f2-hint hidden" id="f2-hint"></div>
        ${streakHeatHtml()}
      </div>
      <div class="f2-panel${hasSwap ? ' has-swap' : ''}">
        <div class="row" style="justify-content:space-between;gap:6px;">
          <span class="f2-myname" id="f2-myname"><span class="f2-mypilot">${esc(pilotDisplayName())} · </span>${esc(d.name)}${sexGlyph(d)} <span class="status-chip hidden" id="f2-lipo"></span></span>
          <span class="f2-hp-txt" id="f2-php-txt"></span>
        </div>
        <div class="hp-track f2-hpbar"><div class="hp-fill-player" id="f2-php"></div></div>
        ${hasSwap
          ? `<div class="f2-mid-row"><div class="stat-pills" id="f2-stats"></div><button class="f2-pill flee compact" data-cmd="flee">${isBoss ? 'FORFEIT' : 'FLEE'}</button></div>`
          : `<div class="stat-pills" id="f2-stats"></div>`}
        <div class="f2-pills">
          <button class="f2-pill fight" data-cmd="fight">FIGHT<span class="f2-last" id="f2-last"></span></button>
          <button class="f2-pill items" data-cmd="items">ITEMS</button>
          ${hasSwap
            ? `<button class="f2-pill swap" data-cmd="swap">SWAP</button>`
            : `<button class="f2-pill flee" data-cmd="flee">${isBoss ? 'FORFEIT' : 'FLEE'}</button>`}
        </div>
      </div>
      <div class="f2-pop hidden" id="f2-menu">${moveMenuHtml(d)}</div>
      <div class="f2-pop items hidden" id="f2-items"></div>
      <div class="f2-float hidden" id="f2-float"><div class="f2-arrow up">▲</div><div class="f2-big" id="f2-big"></div><div class="f2-arrow down">▼</div><button class="f2-x" id="f2-x">✕</button></div>
      <div class="f2-fx" id="f2-fx"></div>
      <div class="f2-ko hidden" id="f2-ko"><div class="f2-ko-card"><div style="font-size:34px;">💥</div><div class="f2-ko-title" id="f2-ko-title"></div><div class="f2-ko-sub" id="f2-ko-sub"></div><div class="f2-ko-btns" id="f2-ko-btns"></div></div></div>
    </div>`;
  }
  function renderFight() {
    try { preloadArt([monSrcOf(fight.drone), 'img/npc/robot_lady_b_portrait.webp']); } catch (e) { }
    cancelLaunchMotors();
    preloadBattleSounds();
    const el = openLayer(fightHtml(), { fight: true, bags: false, onClose: () => { stopAttackFx(); cancelLaunchMotors(); playSfx('buzzStop'); } });
    playSfx('launch');   // startup tones begin right as the fight screen opens
    timingRingOpen = false;
    const f = fight;
    f.el = el; f.move = rememberedMove();
    $('.gscreen', el).classList.add('f2-host');
    el.querySelectorAll('[data-cmd]').forEach(b => b.onclick = () => onCmd(b.dataset.cmd));
    el.querySelectorAll('[data-move]').forEach(b => b.onclick = () => chooseMove(b.dataset.move));
    $('#f2-enemy', el).onclick = () => onEnemyTap();
    $('#f2-field', el).addEventListener('click', ev => { if (fight && fight.mode === 'menu' && !ev.target.closest('.f2-pop')) setMode('target'); });
    $('#f2-x', el).onclick = () => setMode('target');
    installFlick($('#f2-big', el));
    const q = $('.f2-quote', el); if (q) setTimeout(() => q.classList.add('gone'), 3200);
    updateFightUi();
    setMode('target');
  }
  function moveMenuHtml(d) {
    return movesFor(d).map(m => `<button class="f2-move ${m.locked ? 'locked' : ''}" data-move="${m.idx}" ${m.locked ? 'aria-disabled="true"' : ''} title="${esc(m.locked ? m.name + ' — unlocks when evolved' : m.text)}"><span class="f2-move-ic">${m.locked ? '🔒' : m.icon}</span><span class="grow"><b>${esc(m.name)}<span class="pw">${m.pow || '—'}</span></b><small>${m.locked ? '🔒 Unlocks when evolved' : esc(m.tag)}</small></span>${m.locked ? '' : `<span class="f2-move-acc" title="Accuracy: lower accuracy means smaller Full and Perfect zones">🎯 ${Math.round((m.acc != null ? m.acc : 0.95) * 100)}%</span>`}</button>`).join('');
  }
  function rememberedMove() {
    const d = fight ? fight.drone : activeDrone();
    const list = movesFor(d);
    const idx = save && save.lastMove && Number.isInteger(save.lastMove[d.id]) ? save.lastMove[d.id] : 0;
    const m = list[idx];
    return (m && !m.locked) ? m : (list.find(x => !x.locked) || list[0]);
  }
  function moveShort(mv) { return mv.short || mv.name; }
  function paintMoveHint() {
    const f = fight; if (!f || !f.el) return;
    const mv = rememberedMove();
    const lab = fq('#f2-last'); if (lab) lab.textContent = `${mv.icon} ${moveShort(mv)}`;
    f.el.querySelectorAll('[data-move]').forEach(b => b.classList.toggle('on', Number(b.dataset.move) === mv.idx));
    const hint = fq('#f2-hint'); if (hint) hint.textContent = `Tap! ${mv.icon} ${moveShort(mv)}`;
  }
  const TIMING_CFG = { w: 280, h: 150, cx: 140, cy: 75, rT: 31, rM: 33 };
  function circleOverlapArea(d, r1, r2) {
    if (d >= r1 + r2) return 0;
    if (d <= Math.abs(r1 - r2)) return Math.PI * Math.min(r1, r2) ** 2;
    const a1 = r1 * r1 * Math.acos(clamp((d * d + r1 * r1 - r2 * r2) / (2 * d * r1), -1, 1));
    const a2 = r2 * r2 * Math.acos(clamp((d * d + r2 * r2 - r1 * r1) / (2 * d * r2), -1, 1));
    const a3 = 0.5 * Math.sqrt(Math.max(0, (-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2)));
    return Math.max(0, a1 + a2 - a3);
  }
  // Accuracy-scaled targeting: a move's accuracy shrinks the Full + Perfect zones (the Half zone / any-touch stays as is).
  // zone scale = move accuracy (1% per point under 100, floored at 75%) x a small enemy-debuff factor (see timingDebuffShrink).
  const ACC_RING = { floor: 0.75, perEffectMin: 0.05, perEffectMax: 0.10, perEffectK: 0.35, debuffCap: 0.12, minScale: 0.65 };
  function accZoneScale(acc) { const a = acc == null || isNaN(acc) ? 0.95 : Number(acc); return clamp(a, ACC_RING.floor, 1); }
  // Enemy accuracy-down on me (accDown) and enemy dodge-up (dodge) each shrink the zones 5-10% (0.35 x the effect's strength, clamped), capped at 12% together.
  function timingDebuffShrink(meSide, foeSide) {
    const one = v => v > 0 ? clamp(v * ACC_RING.perEffectK, ACC_RING.perEffectMin, ACC_RING.perEffectMax) : 0;
    const a = meSide ? modV(meSide, 'accDown') : 0, d = foeSide ? modV(foeSide, 'dodge') : 0;
    return Math.min(ACC_RING.debuffCap, one(a) + one(d));
  }
  function timingZoneScale(mv, meSide, foeSide) {
    const acc = mv ? (mv.acc != null ? mv.acc : (mv.fx && mv.fx.acc != null ? mv.fx.acc : 0.95)) : 0.95;
    return Math.max(ACC_RING.minScale, accZoneScale(acc) * (1 - timingDebuffShrink(meSide, foeSide)));
  }
  function overlapRatio(dist, rT, rM) {
    const targetArea = Math.PI * rT * rT;
    return targetArea > 0 ? clamp(circleOverlapArea(dist, rT, rM) / targetArea, 0, 1) : 0;
  }
  // Distance from target centre where the Full zone ends (overlap ratio = 0.5): ~27.5 px at the default rings.
  function timingFullDist(rT = TIMING_CFG.rT, rM = TIMING_CFG.rM) {
    let lo = 0, hi = rT + rM;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (overlapRatio(mid, rT, rM) > 0.5) lo = mid; else hi = mid; }
    return lo;
  }
  // zoneScale (default 1 = old behaviour): Perfect + Full are judged at dist / zoneScale, so both zones shrink by that factor; Half = any real touch.
  function evalTimingOverlap(dist, rT = TIMING_CFG.rT, rM = TIMING_CFG.rM, zoneScale = 1) {
    const real = overlapRatio(dist, rT, rM);
    const zs = zoneScale > 0 && zoneScale < 1 ? zoneScale : 1;
    const ratio = zs === 1 ? real : overlapRatio(dist / zs, rT, rM);
    if (ratio >= 0.9995) return { tier: 'perfect', mult: 1.5, label: 'PERFECT!', overlap: ratio };
    if (ratio > 0.5) return { tier: 'full', mult: 1, label: 'FULL HIT!', overlap: ratio };
    if (real > 0) return { tier: 'half', mult: 0.5, label: 'HALF HIT!', overlap: Math.min(ratio, 0.5) || real };
    return { tier: 'miss', mult: 0, label: 'MISS!', overlap: 0 };
  }
  function timingPatternForMove(mv) {
    const pow = Number(mv && mv.pow) || 0;
    if (pow <= 60) return { tier: 'gentle', label: 'Slow Sweep', speed: 1.55, rx: 106, ry: 0, kind: 'linear' };
    if (pow <= 88) return { tier: 'arc', label: 'Arc Sweep', speed: 2.25, rx: 106, ry: 36, kind: 'arc' };
    if (pow <= 104) return { tier: 'figure8', label: 'Figure-8', speed: 2.9, rx: 106, ry: 42, kind: 'fig8' };
    return { tier: 'weave', label: 'Pro Weave', speed: 3.55, rx: 104, ry: 42, kind: 'weave' };
  }
  function timingPosAt(pat, tSec, cfg = TIMING_CFG) {
    const ph = tSec * pat.speed;
    let dx = 0, dy = 0;
    if (pat.kind === 'linear') {
      dx = Math.cos(ph) * pat.rx;
    } else if (pat.kind === 'arc') {
      dx = Math.cos(ph) * pat.rx;
      dy = Math.sin(2 * ph) * pat.ry * 0.75;
    } else if (pat.kind === 'fig8') {
      dx = Math.cos(ph) * pat.rx;
      dy = Math.sin(2 * ph) * pat.ry;
    } else {
      const wph = ph + 0.9;
      dx = Math.sin(wph) * pat.rx * 0.74 + Math.sin(2 * wph) * pat.rx * 0.26;
      dy = Math.sin(2 * wph) * pat.ry * 0.68 + Math.sin(3 * wph) * pat.ry * 0.32;
    }
    return { x: cfg.cx + dx, y: cfg.cy + dy };
  }
  function openAttackTiming(mv, onLock) {
    const f = fight;
    timingRingOpen = true;
    if (!f || !f.el || f.over) return;
    const prev = fq('#f2-timing');
    if (prev) prev.remove();
    f.busy = true; setMode('idle'); updateFightUi();
    const pat = timingPatternForMove(mv);
    const { w, h, cx, cy, rT, rM } = TIMING_CFG;
    const zoneScale = timingZoneScale(mv, f.sides && f.sides.me, f.sides && f.sides.foe);
    const innerD = (timingFullDist(rT, rM) * zoneScale * 2).toFixed(1);
    const ov = document.createElement('div');
    ov.className = 'f2-timing';
    ov.id = 'f2-timing';
    ov.innerHTML = `<div class="f2-timing-stage" style="width:${w}px;height:${h}px;">
      <div class="f2-timing-target" id="f2-timing-target" style="left:${cx}px;top:${cy}px;width:${rT * 2}px;height:${rT * 2}px;">HIT<i class="f2-timing-inner" id="f2-timing-inner" style="width:${innerD}px;height:${innerD}px;"></i></div>
      <div class="f2-timing-mover" id="f2-timing-mover" style="left:${cx + pat.rx}px;top:${cy}px;width:${rM * 2}px;height:${rM * 2}px;"></div>
    </div>
    <div class="f2-timing-foot" id="f2-timing-foot"></div>`;
    f.el.querySelector('#f2').appendChild(ov);
    const mover = ov.querySelector('#f2-timing-mover');
    const foot = ov.querySelector('#f2-timing-foot');
    let raf = 0, locked = false, curPos = timingPosAt(pat, 0);
    const t0 = performance.now();
    const tickAnim = now => {
      if (locked || !ov.isConnected) return;
      const tSec = ((now - t0) / 1000) / Math.max(1, SLOWMO * 0.5 + 0.5);
      curPos = timingPosAt(pat, tSec);
      mover.style.left = curPos.x.toFixed(1) + 'px';
      mover.style.top = curPos.y.toFixed(1) + 'px';
      raf = requestAnimationFrame(tickAnim);
    };
    raf = requestAnimationFrame(tickAnim);
    const lockTap = ev => {
      if (ev) ev.stopPropagation();
      if (locked) return;
      locked = true;
      if (raf) cancelAnimationFrame(raf);
      const dist = Math.hypot(curPos.x - cx, curPos.y - cy);
      const res = evalTimingOverlap(dist, rT, rM, zoneScale);
      const pct = Math.round(res.overlap * 100);
      mover.classList.add(res.tier);
      foot.className = 'f2-timing-foot ' + res.tier;
      foot.textContent = res.tier === 'miss' ? 'MISS!' : `${res.label} (${pct}%)`;
      dailyNote('hit', { tier: res.tier, type: fight && fight.type });
      noteRingTap(res.tier);   // Prop Strike
      playSfx((res.tier === 'perfect' || res.tier === 'full') ? 'super' : res.tier === 'half' ? 'hit' : 'miss');
      setTimeout(() => {
        ov.remove();
        timingRingOpen = false;
        onLock(res);
      }, 360 * SLOWMO);
    };
    ov.addEventListener('pointerdown', lockTap);
    ov.addEventListener('click', lockTap);
  }
  // Prop Strike: misses in a row on your own attack ring (any other tap breaks the run).
  function noteRingTap(tier) {
    const j = save.journal;
    if (tier === 'miss') { j.ringMissRun = (j.ringMissRun || 0) + 1; if (j.ringMissRun > (j.bestRingMiss || 0)) j.bestRingMiss = j.ringMissRun; }
    else j.ringMissRun = 0;
  }
  function onEnemyTap() {
    const f = fight;
    if (!f || f.over || f.busy) return;
    if (f.mode === 'items' || f.mode === 'float') return;
    f.move = rememberedMove();
    openAttackTiming(f.move, timing => {
      if (!fight || fight.over) return;
      fight.busy = false;
      doAttack(timing);
    });
  }
  function fq(sel) { return fight && fight.el ? fight.el.querySelector(sel) : null; }
  function updateFightUi() {
    const f = fight; if (!f || !f.el) return;
    const e = f.enemy, ps = droneStats(f.drone), lipo = f.lipoTurns > 0;
    fq('#f2-ehp').style.width = Math.max(0, 100 * e.hp / e.maxHp) + '%';
    fq('#f2-ehp-txt').textContent = `HP ${Math.max(0, e.hp)}/${e.maxHp}`;
    fq('#f2-php').style.width = (100 * ps.hp / ps.maxHp) + '%';
    fq('#f2-php').classList.toggle('low', ps.hp / ps.maxHp < 0.3);
    fq('#f2-php-txt').textContent = `${ps.hp}/${ps.maxHp}`;
    fq('#f2-stats').innerHTML = `<span class="stat-pill">HP ${ps.hp}</span><span class="stat-pill dmg ${lipo ? 'boost' : ''}">DMG ${ps.dmg * (lipo ? 2 : 1)}</span><span class="stat-pill def ${lipo ? 'boost' : ''}">DEF ${ps.def * (lipo ? 2 : 1)}</span>`;
    const lc = fq('#f2-lipo'); lc.classList.toggle('hidden', !lipo); lc.textContent = `LiPo 2× · ${f.lipoTurns}`;
    fq('#f2-stun').classList.toggle('hidden', !(f.stunTurns > 0));
    f.el.querySelectorAll('[data-cmd]').forEach(b => b.disabled = !!f.busy || f.over);
    if (f.mode === 'items' && typeof renderFightItems === 'function') renderFightItems();
    refreshItemBags();
    paintMoveHint();
  }
  function setMode(m) {
    const f = fight; if (!f) return;
    f.mode = m;
    fq('#f2-menu').classList.toggle('hidden', m !== 'menu');
    fq('#f2-items').classList.toggle('hidden', m !== 'items');
    fq('#f2-float').classList.toggle('hidden', m !== 'float');
    fq('#f2-enemy').classList.toggle('targetable', m === 'target');
    fq('#f2-hint').classList.toggle('hidden', m !== 'target');
    f.el.querySelectorAll('[data-cmd]').forEach(b => b.classList.toggle('on', (m === 'menu' || m === 'target') ? b.dataset.cmd === 'fight' : (m === 'items' || m === 'float') ? b.dataset.cmd === 'items' : false));
  }
  function healthyReserveDrones() {
    const cur = fight ? fight.drone.id : save.activeDroneId;
    return teamDrones().filter(x => x.id !== cur && droneStats(x).hp > 0);
  }
  function onCmd(c) {
    const f = fight;
    if (!f || f.over || f.busy) return;
    if (c === 'flee') { endFightFlee(false); return; }
    if (c === 'fight') { setMode(f.mode === 'menu' ? 'target' : 'menu'); return; }
    if (c === 'items') { if (f.mode === 'items' || f.mode === 'float') setMode('idle'); else openFightItems(); return; }
    if (c === 'swap') {
      if (battleSwapOpen()) return;   // Tag-Team Swaps (pt706u): a double tap never stacks a second swap picker
      if (!healthyReserveDrones().length) { toast('No other healthy whoops to swap in!', 'warn'); return; }
      setMode('idle');
      openDroneBag(null, { battleSwap: true, forced: false });
    }
  }
  // Tag-Team Swaps (pt706u): a mid-fight swap (spentTurn) only goes through on the player's own turn (never during an attack,
  // enemy turn or KO animation) and only into a healthy Battle Team drone; the free swap after a crash only when the flying drone
  // is really crashed. Anything else (a stale swap picker, a double tap, a crashed or off-team pick) is ignored and returns false.
  const battleSwapOpen = () => stack.some(x => x && x.opts && x.opts.battleSwap);
  function swapDroneIntoFight(newDrone, spentTurn) {
    const f = fight; if (!f || f.over) return false;
    stopAttackFx();
    if (!newDrone || newDrone.id === f.drone.id || droneStats(newDrone).hp <= 0 || !teamDrones().some(x => x.id === newDrone.id)) return false;
    if (spentTurn ? (f.busy || droneStats(f.drone).hp <= 0) : droneStats(f.drone).hp > 0) return false;
    f.busy = true;
    save.activeDroneId = newDrone.id;
    f.drone = newDrone;
    f.sides.me = {}; f.lipoTurns = 0; f.meStun = 0;
    f.move = rememberedMove();
    persist(); updateHud(); drawHudPortrait();
    const mine = fq('#f2-mine');
    if (mine) {
      mine.classList.remove('down');
      mine.innerHTML = `<div class="f2-bob slow${groundCls(newDrone)}">${newDrone.mon ? monImg(newDrone, 230, { back: true }) : `<canvas data-draw="whoopback" data-spin="1" data-c='${JSON.stringify(newDrone.colors)}' ${newDrone.traits ? `data-t='${JSON.stringify(newDrone.traits)}'` : ''} width="540" height="480" style="width:270px;height:240px"></canvas>`}</div>`;
      hydrate(mine);
    }
    const nm = fq('#f2-myname'); if (nm) nm.innerHTML = `<span class="f2-mypilot">${esc(pilotDisplayName())} · </span>${esc(newDrone.name)}${sexGlyph(newDrone)} <span class="status-chip hidden" id="f2-lipo"></span>`;
    const menu = fq('#f2-menu');
    if (menu) {
      menu.innerHTML = moveMenuHtml(newDrone);
      menu.querySelectorAll('[data-move]').forEach(b => b.onclick = () => chooseMove(b.dataset.move));
    }
    const ko = fq('#f2-ko'); if (ko) ko.classList.add('hidden');
    playSfx('swap');
    fxText('mine', 'GO! ' + newDrone.name, 'boost');
    updateFightUi();
    if (spentTurn) { f.busy = true; setMode('idle'); setTimeout(() => enemyTurn(), 700 * SLOWMO); }
    else { f.busy = false; setMode('target'); }
    return true;
  }
  function showKoChoice() {
    const f = fight; if (!f || f.over) return;
    playSfx('faint');
    const ko = fq('#f2-ko'), healthy = healthyReserveDrones();
    if (!ko) { loseFight(); return; }
    fq('#f2-ko-title').textContent = `${f.drone.name} crashed!`;
    const btns = fq('#f2-ko-btns');
    if (healthy.length > 0) {
      fq('#f2-ko-sub').textContent = `Choose another healthy whoop (${healthy.length} ready) or flee the battle.`;
      btns.innerHTML = `<button class="btn-primary" id="ko-pick">🛸 Pick another whoop</button><button class="btn-danger" id="ko-flee">🏃 ${f.type === 'boss' ? 'Forfeit' : 'Flee'}</button>`;
      $('#ko-pick', btns).onclick = () => { ko.classList.add('hidden'); openDroneBag(null, { battleSwap: true, forced: true }); };
      $('#ko-flee', btns).onclick = () => endFightFlee(false);
    } else {
      fq('#f2-ko-sub').textContent = 'No healthy whoops left in your bag.';
      btns.innerHTML = `<button class="btn-primary btn-coral" id="ko-loss">Continue</button><button class="btn-danger" id="ko-flee">🏃 ${f.type === 'boss' ? 'Forfeit' : 'Flee'}</button>`;
      $('#ko-loss', btns).onclick = () => loseFight();
      $('#ko-flee', btns).onclick = () => endFightFlee(false);
    }
    ko.classList.remove('hidden');
  }
  function chooseMove(id) {
    const f = fight; if (!f || f.busy) return;
    const list = movesFor(f.drone);
    const idx = id === 'throttle' ? 0 : id === 'loop' ? 1 : Number(id);
    const mv = list[idx] || list[0];
    if (mv.locked) {
      const btn = f.el && f.el.querySelector(`[data-move="${mv.idx}"]`);
      if (btn) btn.animate([{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 240 });
      toast(`${mv.name} unlocks when ${f.drone.name} evolves!`, 'warn');
      return;
    }
    save.lastMove[f.drone.id] = mv.idx;
    f.move = mv;
    f.el.querySelectorAll('[data-move]').forEach(b => b.classList.toggle('on', Number(b.dataset.move) === mv.idx));
    persist();
    paintMoveHint();
    setMode('target');
  }
  function fxText(target, text, cls = '') {
    const host = fq('#f2-fx'), t = fq(target === 'enemy' ? '#f2-enemy' : '#f2-mine');
    if (!host || !t) return;
    const r = t.getBoundingClientRect(), hr = host.getBoundingClientRect();
    const n = document.createElement('div');
    n.className = 'f2-num ' + cls; n.textContent = text;
    n.style.left = (r.left - hr.left + r.width / 2) + 'px'; n.style.top = (r.top - hr.top + r.height * 0.25) + 'px';
    n.style.animationDuration = 1100 * SLOWMO + 'ms';
    host.appendChild(n); setTimeout(() => n.remove(), 1150 * SLOWMO);
  }
  function hitFx(which, crit, dmg) {
    // idea 10: screen shake scaled to damage, on every hit
    if (dmg != null) {
      const f2 = fq('#f2');
      if (f2) {
        const k = Math.min(1, Math.max(0, dmg) / 70), amp = 3 + 13 * k, kf = [], N = 8;
        for (let i = 0; i <= N; i++) { const d = 1 - i / N; kf.push({ transform: i === N ? 'none' : 'translate(' + ((i % 2 ? 1 : -1) * amp * d) + 'px, ' + ((i % 3 ? 1 : -1) * amp * 0.5 * d) + 'px)' }); }
        f2.animate(kf, { duration: (260 + 220 * k) * SLOWMO, easing: 'ease-out' });
      }
    }
    const el = fq(which === 'enemy' ? '#f2-enemy .f2-bob' : '#f2-mine .f2-bob');
    if (!el) return;
    el.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(3) saturate(0)' }, { filter: 'brightness(1)' }, { filter: 'brightness(2.4) saturate(0)' }, { filter: 'brightness(1)' }], { duration: 360 * SLOWMO });
    el.parentElement.animate([{ translate: '0 0' }, { translate: '-10px 2px' }, { translate: '9px -2px' }, { translate: '-6px 1px' }, { translate: '4px 0' }, { translate: '0 0' }], { duration: 380 * SLOWMO });
    if (crit || which === 'mine') fq('#f2').animate([{ transform: 'none' }, { transform: 'translate(-5px,3px)' }, { transform: 'translate(5px,-3px)' }, { transform: 'none' }], { duration: 260 * SLOWMO });
    const fieldEl = fq('#f2-field'), t = fq(which === 'enemy' ? '#f2-enemy' : '#f2-mine');
    const r = t.getBoundingClientRect(), fr = fieldEl.getBoundingClientRect();
    const b = document.createElement('div'); b.className = 'f2-burst';
    b.style.left = (r.left - fr.left + r.width / 2) + 'px'; b.style.top = (r.top - fr.top + r.height / 2) + 'px';
    b.style.animationDuration = 420 * SLOWMO + 'ms';
    fieldEl.appendChild(b); setTimeout(() => b.remove(), 450 * SLOWMO);
  }
  // Lunge: the attacker darts at the target and snaps back; onHit fires at the strike point.
  function lunge(who, onHit) {
    const el = fq(who === 'mine' ? '#f2-mine' : '#f2-enemy');
    const tgt = fq(who === 'mine' ? '#f2-enemy' : '#f2-mine');
    const a = el.getBoundingClientRect(), b = tgt.getBoundingClientRect();
    const dx = (b.left + b.width / 2) - (a.left + a.width / 2), dy = (b.top + b.height / 2) - (a.top + a.height / 2);
    const k = who === 'mine' ? 0.62 : 0.55, sc = who === 'mine' ? 0.72 : 1.45;
    const D_ = 560 * SLOWMO;
    el.animate([
      { transform: 'none', offset: 0 },
      { transform: `translate(${-dx * 0.06}px,${-dy * 0.06}px) scale(${who === 'mine' ? 1.04 : 0.95})`, offset: 0.22 },
      { transform: `translate(${dx * k}px,${dy * k}px) scale(${sc})`, offset: 0.5 },
      { transform: 'none', offset: 1 }
    ], { duration: D_, easing: 'ease-in-out' });
    setTimeout(onHit, D_ * 0.5);
  }
  function dmgCalc(atk, mult, def, critChance = 0.08) {
    const crit = rand() < critChance;
    const raw = atk * mult * (0.85 + rand() * 0.3) * (crit ? 1.5 : 1) - def * 0.5;
    return { dmg: Math.max(1, Math.round(raw)), crit };
  }
  // ---- v0.7 move engine: power, accuracy, type wheel and the common effects parsed from MONSTERS.md move text.
  const BEATS = { LiPo: 'Brushless', Brushless: 'Carbon', Carbon: 'Analog', Analog: 'Digital', Digital: 'LiPo' };
  function typeMult(a, d) { if (!a || !d) return 1; if (BEATS[a] === d) return 1.5; if (BEATS[d] === a) return 0.75; return 1; }
  const powMult = pow => 0.4 + pow / 85;           // 50 → ~1.0×, 90 → ~1.46×, 120 → ~1.81×
  const modV = (side, k) => (side[k] && side[k].t > 0 ? side[k].v : 0);
  const setMod = (side, k, v, t) => { side[k] = { v, t: t + 1 }; };   // +1: the current round's tick doesn't eat it
  function sideOf(who) { return fight.sides[who]; }
  function typeOf(who) { const f = fight; return who === 'me' ? (monOf(f.drone) || {}).type : (f.enemy.type || null); }
  function hpOf(who) { const f = fight; return who === 'me' ? droneStats(f.drone) : { hp: f.enemy.hp, maxHp: f.enemy.maxHp, dmg: f.enemy.dmg, def: f.enemy.def }; }
  function addHp(who, delta) {
    const f = fight;
    if (who === 'me') { const st = droneStats(f.drone); setDroneHp(f.drone, st.hp + delta); }
    else f.enemy.hp = clamp(Math.round(f.enemy.hp + delta), -9999, f.enemy.maxHp);
  }
  function healPulse(who) { if (who === 'me') healFx(); else { const m = fq('#f2-enemy .f2-bob'); if (m) m.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.5) drop-shadow(0 0 14px #4ADE80)' }, { filter: 'brightness(1)' }], { duration: 600 * SLOWMO }); } }
  // Applies one move from `who` ('me' | 'foe'). Returns nothing; updates HP / mods / fx text.
  function applyMove(who, mv0, timing) {
    const f = fight, tgt = who === 'me' ? 'foe' : 'me', A = sideOf(who), T = sideOf(tgt);
    let mv = mv0, fx = mv.fx || {};
    const tEl = tgt === 'foe' ? 'enemy' : 'mine', aEl = who === 'foe' ? 'enemy' : 'mine';
    if (fx.copy) {   // Blackbox Replay: copy the opponent's last move at full power
      const lastOpp = f.lastMoves[tgt];
      if (lastOpp && !lastOpp.fx.copy) { mv = lastOpp; fx = mv.fx || {}; fxText(aEl, `REPLAY: ${mv.short || mv.name}`, 'boost'); }
      else mv = Object.assign({}, mv, { pow: 60 }), fx = { acc: 1 };
    }
    f.lastMoves[who] = mv0;
    const tMult = timing && typeof timing.mult === 'number' ? timing.mult : 1;
    if (tMult === 0) {
      playSfx('miss');
      fxText(mv.pow > 0 ? tEl : aEl, 'MISS!', 'miss');
      return;
    }
    if (fx.once) { A.used = A.used || {}; if (A.used[mv.name]) { fxText(aEl, 'ALREADY USED', 'miss'); return; } A.used[mv.name] = 1; }
    const aSt = hpOf(who), tSt = hpOf(tgt);
    const lipo = who === 'me' && f.lipoTurns > 0 ? 2 : 1, lipoT = tgt === 'me' && f.lipoTurns > 0 ? 2 : 1;
    let landed = true;
    if (mv.pow > 0) {
      const acc = (mv.acc != null ? mv.acc : fx.acc != null ? fx.acc : 0.95);
      const hitP = acc >= 1 ? 1 : acc * (1 - modV(A, 'accDown')) * (1 - modV(T, 'dodge'));
      if (who === 'me' || rand() < hitP) {
        const tm = typeMult(typeOf(who), typeOf(tgt));
        const atk = aSt.dmg * lipo * (1 + modV(A, 'dmg')) * (1 - modV(A, 'dmgDown'));
        const def = tSt.def * lipoT * (1 + modV(T, 'def')) * (1 - modV(T, 'defDown')) * (1 - (fx.pierce || 0));
        const hits = fx.hits ? randInt(fx.hits[0], fx.hits[1]) : 1;
        let total = 0, anyCrit = false;
        for (let h = 0; h < hits; h++) {
          const r = dmgCalc(atk, powMult(mv.pow) * tm / (hits > 1 ? hits * 0.8 : 1), def, 0.08 + (fx.crit || 0));
          total += r.dmg; anyCrit = anyCrit || r.crit;
        }
        if (tMult !== 1) total = Math.max(1, Math.round(total * tMult));
        addHp(tgt, -total);
        hitFx(tEl, anyCrit || tMult === 1.5, total);
        playSfx(anyCrit ? 'crit' : (tgt === 'me' ? 'hurt' : 'strike'));
        const hitTag = tMult === 1.5 ? 'PERFECT ' : tMult === 0.5 ? 'HALF ' : '';
        fxText(tEl, (anyCrit ? 'CRIT ' : hitTag) + `−${total}` + (hits > 1 ? ` ×${hits}` : ''), (tgt === 'me' ? 'hurt ' : '') + (anyCrit || tMult === 1.5 ? 'crit' : ''));
        if (tm !== 1) { setTimeout(() => { playSfx(tm > 1 ? 'super' : 'resist'); fxText(tEl, tm > 1 ? 'SUPER EFFECTIVE!' : 'RESISTED', tm > 1 ? 'boost' : 'miss'); }, 220 * SLOWMO); }
        if (fx.drain) { addHp(who, Math.round(total * fx.drain)); }
        if (fx.recoil) { addHp(who, -Math.max(1, Math.round(total * fx.recoil))); }
        if (fx.stun && rand() < fx.stun * tMult) {
          if (tgt === 'foe') f.stunTurns = Math.max(f.stunTurns, fx.stunT || 1);
          else { f.meStun = Math.max(f.meStun, fx.stunT || 1); if (f.type === 'boss' || f.bossAi) f.bossStunCount = (f.bossStunCount || 0) + 1; }
          setTimeout(() => { playSfx('debuff'); fxText(tEl, 'STUNNED', 'stun'); }, 420 * SLOWMO);
        }
        if (fx.burn) { setMod(T, 'burn', fx.burn * tMult, fx.burnT || 3); setTimeout(() => { playSfx('burn'); fxText(tEl, 'BURN', 'crit'); }, 520 * SLOWMO); }
      } else {
        landed = false;
        playSfx('miss');
        fq(tgt === 'foe' ? '#f2-enemy' : '#f2-mine').animate([{ transform: 'none' }, { transform: `translate(${tgt === 'foe' ? 34 : -34}px,-8px)` }, { transform: 'none' }], { duration: 380 * SLOWMO });
        fxText(tEl, 'MISS', 'miss');
      }
    }
    if (!landed) return;
    if (fx.heal) { const before = hpOf(who).hp; addHp(who, Math.ceil(aSt.maxHp * fx.heal * tMult)); playSfx('heal'); fxText(aEl, `+${hpOf(who).hp - before}`, 'heal'); healPulse(who); }
    if (fx.clear) { if (who === 'me') f.meStun = 0; else f.stunTurns = 0; delete A.burn; delete A.dmgDown; delete A.defDown; delete A.accDown; }
    if (fx.wipe) { delete T.dmg; delete T.def; delete T.dodge; playSfx('debuff'); fxText(tEl, 'BUFFS WIPED', 'stun'); }
    if (fx.wish) {
      const r = randInt(0, 2);
      if (r === 0) { addHp(who, Math.ceil(aSt.maxHp * 0.3 * tMult)); playSfx('heal'); fxText(aEl, 'WISH: HEAL', 'heal'); healPulse(who); }
      else { setMod(A, r === 1 ? 'dmg' : 'def', 0.3 * tMult, 3); playSfx('buff'); fxText(aEl, r === 1 ? 'WISH: DMG ▲' : 'WISH: DEF ▲', 'boost'); }
    } else if (fx.up) {
      for (const [k, v] of Object.entries(fx.up)) setMod(A, k, v * tMult, fx.upT || 2);
      playSfx('buff');
      fxText(aEl, Object.keys(fx.up).map(k => k.toUpperCase() + ' ▲').join(' '), 'boost');
    }
    if (fx.down && (fx.downChance == null || rand() < fx.downChance)) {
      const map = { dmg: 'dmgDown', def: 'defDown', acc: 'accDown' };
      for (const [k, v] of Object.entries(fx.down)) setMod(T, map[k], v * tMult, fx.downT || 2);
      setTimeout(() => { playSfx('debuff'); fxText(tEl, Object.keys(fx.down).map(k => k.toUpperCase() + ' ▼').join(' '), 'stun'); }, 300 * SLOWMO);
    }
    if (fx.selfBurn) setMod(A, 'selfBurn', fx.selfBurn * tMult, fx.selfBurnT || 3);
  }
  // End of a full round: tick timers, apply burns.
  function roundTick() {
    const f = fight;
    for (const who of ['me', 'foe']) {
      const sd = sideOf(who);
      const st = hpOf(who);
      const burn = modV(sd, 'burn') + modV(sd, 'selfBurn');
      if (burn > 0 && st.hp > 0) { const dmg = Math.max(1, Math.round(st.maxHp * burn)); addHp(who, -dmg); playSfx('burn'); fxText(who === 'me' ? 'mine' : 'enemy', `🔥 −${dmg}`, 'crit'); }
      for (const k of Object.keys(sd)) if (sd[k] && typeof sd[k] === 'object' && 't' in sd[k]) { sd[k].t--; if (sd[k].t <= 0) delete sd[k]; }
    }
    void f;
  }
  function pickEnemyMove() {
    const f = fight, e = f.enemy;
    const rawList = e.moves && e.moves.length ? e.moves : [{ name: 'Tackle', short: 'Tackle', pow: 55, fx: { acc: 0.95 }, acc: 0.95 }];
    const unlocked = rawList.filter(m => !(m.lockedUntilEvo && !e.evolved));
    const list = unlocked.length ? unlocked : rawList;
    const foe = sideOf('foe'), meSide = sideOf('me'), hpFrac = e.hp / e.maxHp;

    if (f.type === 'boss' || f.bossAi || f.type === 'friend') {   // f.bossAi: Field Gauntlet champion uses the boss AI; friend battles: the friend's team is played by the gym boss AI
      const pSt = hpOf('me'), foeSt = hpOf('foe');
      const tm = typeMult(typeOf('foe'), typeOf('me'));
      const lipoT = f.lipoTurns > 0 ? 2 : 1;
      const atk = foeSt.dmg * (1 + modV(foe, 'dmg')) * (1 - modV(foe, 'dmgDown'));
      const scored = list.map(m => {
        const fx = m.fx || {};
        if (fx.once && foe.used && foe.used[m.name]) return 0;
        const acc = m.acc != null ? m.acc : fx.acc != null ? fx.acc : 0.95;
        if (fx.heal) {
          if (hpFrac < 0.40) return 14;
          if (hpFrac < 0.62) return 2.5;
          return 0.05;
        }
        if (m.pow > 0) {
          const def = pSt.def * lipoT * (1 + modV(meSide, 'def')) * (1 - modV(meSide, 'defDown')) * (1 - (fx.pierce || 0));
          const estDmg = Math.max(1, atk * powMult(m.pow) * tm - def * 0.5);
          let sc = (m.pow / 22) * acc * (fx.hits ? 1.15 : 1) * (m.sig ? 1.18 : 1);
          if (estDmg >= pSt.hp * 0.88) sc += 14 * acc;
          if (fx.stun) {
            if ((f.bossStunCount || 0) >= 2 || f.meStun > 0) sc *= 0.35;
            else sc += 4.5;
          }
          if (fx.burn && !modV(meSide, 'burn')) sc += 3.5;
          return Math.max(0.5, sc);
        }
        if (fx.up) {
          const alreadyUp = Object.keys(fx.up).some(k => modV(foe, k) > 0);
          if (alreadyUp) return 0.1;
          return hpFrac > 0.55 ? 7.5 : 1.5;
        }
        if (fx.down) {
          const alreadyDown = Object.keys(fx.down).some(k => modV(meSide, k === 'acc' ? 'accDown' : k + 'Down') > 0);
          return alreadyDown ? 0.1 : (hpFrac > 0.45 ? 4.5 : 1.2);
        }
        return 1.2;
      });
      const tot = scored.reduce((a, b) => a + b, 0);
      if (tot > 0) {
        let v = rand() * tot;
        for (let i = 0; i < list.length; i++) { if ((v -= scored[i]) < 0) return list[i]; }
      }
      return list[0];
    }

    const w = list.map(m => {
      const fx = m.fx || {};
      if (fx.once && foe.used && foe.used[m.name]) return 0;
      if (m.pow > 0) return 3 * (m.sig ? 1.3 : 1);
      if (fx.heal) return hpFrac < 0.5 ? 3.5 : 0.25;
      if (fx.up && Object.keys(fx.up).some(k => modV(foe, k) > 0)) return 0.2;
      return 1;
    });
    let tot = w.reduce((a, b) => a + b, 0), v = rand() * tot;
    for (let i = 0; i < list.length; i++) { if ((v -= w[i]) < 0) return list[i]; }
    return list[0];
  }
  function advanceBossEnemy() {
    const f = fight;
    if (!f || !f.enemyTeam || f.enemyIdx + 1 >= f.enemyTeam.length) { winFight(); return; }
    const leader = D.LEADERS.find(l => l.id === f.leaderId);
    setTimeout(() => { playSfx('faint'); const eEl = fq('#f2-enemy'); if (eEl) eEl.classList.add('down'); playSfx('buzzFall'); fxText('enemy', 'KO!', 'crit'); }, 220 * SLOWMO);
    setTimeout(() => {
      if (!fight || fight.over) return;
      f.enemyIdx++;
      const nxt = f.enemyTeam[f.enemyIdx];
      f.enemy = nxt;
      noteEnemySeen(nxt);
      f.sides.foe = {};
      f.stunTurns = 0;
      const eEl = fq('#f2-enemy');
      if (eEl) {
        eEl.classList.remove('down');
        const bob = eEl.querySelector('.f2-bob');
        if (bob) { bob.classList.toggle('grounded', isGrounded(nxt)); bob.innerHTML = nxt.mon ? monImg(nxt, 128) : whoopCanvas(nxt.colors, 118, false, nxt.traits, true); }
      }
      const er = fq('#f2-erarity');
      if (er && f.type === 'friend') { const nr = rarityById(nxt.rarity); er.className = `rarity-pill rarity-${nr.id}`; er.textContent = `${nr.label} · Lv.${nxt.lvl}`; }
      else if (er) er.textContent = `Boss ${f.enemyIdx + 1}/${f.enemyTeam.length} · Lv.${nxt.lvl}`;
      const es = fq('#f2-esub');
      if (es) es.innerHTML = `${esc(nxt.name)}${sexGlyph(nxt)}${variantPills(nxt)}`;
      const ep = fq('#f2-epips');
      if (ep) ep.innerHTML = f.enemyTeam.map((_, idx) => `<span class="f2-epip ${idx < f.enemyIdx ? 'ko' : idx === f.enemyIdx ? 'cur' : ''}"></span>`).join('');
      fxText('enemy', `${f.type === 'friend' ? f.friendName : leader ? leader.name : (f.foeName || 'Boss')} sends ${nxt.speciesName || nxt.name}!`, 'boost');
      roundTick();
      if (f.lipoTurns > 0) f.lipoTurns--;
      f.turn++; f.busy = false;
      persist(); updateFightUi();
      if (droneStats(f.drone).hp <= 0) { f.busy = true; updateFightUi(); markMineDown(); playSfx('buzzFall'); setTimeout(() => showKoChoice(), 700 * SLOWMO); return; }
      setMode('target');
    }, 980 * SLOWMO);
  }
  // Battle attack FX (10 approved shared templates in js/attack_fx.js): damaging moves play their category animation on
  // the #f2-fx-canvas overlay; projectiles replace the lunge with a small recoil, 'contact' keeps a snappy lunge. The
  // existing hit-flash / shake / damage pop / HP drop run from applyMove inside onHit, exactly at impact.
  function stopAttackFx() { const FX = window.WS_ATTACK_FX; if (FX && FX.isActive()) FX.stop(); }
  function attackFxKind(mv, who) {
    const FX = window.WS_ATTACK_FX;
    if (!FX || !mv || !(mv.pow > 0)) return null;
    try { const k = FX.kindForMove(mv, typeOf(who)); return FX.KINDS.includes(k) ? k : null; } catch (e) { return null; }
  }
  function playAttackAnim(who, mv, onHit) {
    const kind = attackFxKind(mv, who === 'mine' ? 'me' : 'foe');
    if (!kind) { playAttackSound('contact', LUNGE_HIT_AT); lunge(who, onHit); return; }
    let fired = false;
    const hit = () => { if (fired) return; fired = true; onHit(); };
    playAttackSound(kind);
    try { window.WS_ATTACK_FX.play({ who, kind, slowmo: SLOWMO, onHit: hit }); } catch (e) { hit(); }
  }
  function doAttack(timing) {
    const f = fight;
    if (!f || f.over || f.busy) return;
    const mv = f.move || rememberedMove();
    f.move = mv;
    f.busy = true; setMode('idle'); updateFightUi();
    if (timing && timing.mult === 0) {
      applyMove('me', mv, timing); updateFightUi(); afterPlayerAction();
      return;
    }
    playSfx('attack', typeOf('me')); playSfx('buzzAction', 1.7);
    if (mv.pow > 0) playAttackAnim('mine', mv, () => { applyMove('me', mv, timing); updateFightUi(); afterPlayerAction(); });
    else { fxText('mine', mv.short || mv.name, 'boost'); setTimeout(() => { applyMove('me', mv, timing); updateFightUi(); afterPlayerAction(); }, 260 * SLOWMO); }
  }
  function afterPlayerAction() {
    const f = fight;
    f.busy = true; updateFightUi(); persist();
    if (f.enemy.hp <= 0) {
      if (f.enemyTeam && f.enemyIdx + 1 < f.enemyTeam.length) { advanceBossEnemy(); return; }
      setTimeout(() => { playSfx('faint'); const e = fq('#f2-enemy'); if (e) e.classList.add('down'); playSfx('buzzFall'); }, 250 * SLOWMO);
      setTimeout(() => winFight(), 1100 * SLOWMO);
      return;
    }
    if (droneStats(f.drone).hp <= 0) { markMineDown(); playSfx('buzzFall'); setTimeout(() => showKoChoice(), 900 * SLOWMO); return; }
    setTimeout(() => enemyTurn(), 800 * SLOWMO);
  }
  function enemyTurn() {
    const f = fight;
    if (!f || f.over) return;
    const finish = () => {
      if (f.lipoTurns > 0) f.lipoTurns--;
      roundTick();
      f.turn++; f.busy = false;
      persist(); updateFightUi();
      if (f.enemy.hp <= 0) {
        f.busy = true; updateFightUi();
        if (f.enemyTeam && f.enemyIdx + 1 < f.enemyTeam.length) { advanceBossEnemy(); return; }
        setTimeout(() => { playSfx('faint'); const e = fq('#f2-enemy'); if (e) e.classList.add('down'); playSfx('buzzFall'); }, 150 * SLOWMO);
        setTimeout(() => winFight(), 1000 * SLOWMO);
        return;
      }
      if (droneStats(f.drone).hp <= 0) { f.busy = true; updateFightUi(); markMineDown(); playSfx('buzzFall'); setTimeout(() => showKoChoice(), 900 * SLOWMO); return; }
      if (f.meStun > 0) {  // your whoop is stunned: it loses this turn
        f.meStun--; f.busy = true; updateFightUi();
        fxText('mine', 'NO SIGNAL', 'stun');
        fq('#f2-mine').animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-6deg)' }, { transform: 'rotate(6deg)' }, { transform: 'rotate(0)' }], { duration: 500 * SLOWMO });
        setTimeout(() => enemyTurn(), 900 * SLOWMO);
        return;
      }
      setMode('target');
    };
    if (f.stunTurns > 0) {
      f.stunTurns--;
      fxText('enemy', 'NO SIGNAL', 'stun');
      fq('#f2-enemy').animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-8deg)' }, { transform: 'rotate(8deg)' }, { transform: 'rotate(0)' }], { duration: 500 * SLOWMO });
      setTimeout(finish, 600 * SLOWMO);
      return;
    }
    const mv = f.forceEnemyMove || pickEnemyMove();
    playSfx('attack', typeOf('foe')); playSfx('buzzAction', 1.25);
    if (mv.pow > 0) playAttackAnim('enemy', mv, () => { applyMove('foe', mv); updateFightUi(); setTimeout(finish, 420 * SLOWMO); });
    else { fxText('enemy', mv.short || mv.name, 'boost'); setTimeout(() => { applyMove('foe', mv); updateFightUi(); setTimeout(finish, 420 * SLOWMO); }, 260 * SLOWMO); }
  }
  // ITEMS: pick from the bag, then the item floats big; flick UP to throw at the enemy, DOWN to use on your whoop.
  function renderFightItems() {
    const f = fight;
    const box = fq('#f2-items');
    if (!f || !box) return;
    box.innerHTML = `<div class="f2-items-grid">${Object.entries(D.ITEMS).map(([k, it]) => {
      const usedUp = (k === 'vtx' && f.vtxUsed) || (k === 'karen' && f.karenUsed);
      const qty = Number((save.items && save.items[k]) || 0);
      const st = itemUsableState(k, 'fight');
      const cls = ['f2-item', qty > 0 ? '' : 'empty', st.usable ? '' : 'unusable', usedUp ? 'used' : ''].filter(Boolean).join(' ');
      return `<button class="${cls}" data-fitem="${k}" aria-disabled="${st.usable ? 'false' : 'true'}">
        <span class="qty-badge">${usedUp ? '1/fight' : `×${qty}`}</span>${itemIcon(k, 40)}<span class="f2-item-name">${esc(it.name.replace('Soldering ', ''))}</span>
        <span class="f2-dir ${UP_ITEMS.includes(k) ? 'up' : DOWN_ITEMS.includes(k) ? 'down' : ''}">${UP_ITEMS.includes(k) ? '▲' : DOWN_ITEMS.includes(k) ? '▼' : '—'}</span></button>`;
    }).join('')}</div>`;
    hydrate(box);
    box.querySelectorAll('[data-fitem]').forEach(b => b.onclick = () => {
      const k = b.dataset.fitem;
      const st = itemUsableState(k, 'fight');
      if (!st.usable) {
        b.animate([{ transform: 'none' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 260 });
        if (k === 'vtx' && f.vtxUsed) toast('Only 1 VTX Interruptor can be used per fight', 'warn');
        else if (k === 'karen' && f.karenUsed) toast('Only 1 Karen per fight', 'warn');
        else if (st.reason && k !== 'props' && (save.items[k] || 0) > 0) toast(st.reason, 'warn');
        return;
      }
      floatItem(k);
    });
  }
  function openFightItems() {
    renderFightItems();
    setMode('items');
  }
  function floatItem(k) {
    const f = fight; f.floatKey = k;
    const big = fq('#f2-big');
    big.innerHTML = itemIcon(k, 128); hydrate(big);
    big.style.transform = ''; big.className = 'f2-big';
    const fl = fq('#f2-float');
    fl.classList.toggle('want-up', UP_ITEMS.includes(k));
    fl.classList.toggle('want-down', DOWN_ITEMS.includes(k));
    setMode('float');
  }
  function itemBlockReason(k) {
    const f = fight, ps = droneStats(f.drone);
    if ((k === 'glue' || k === 'iron') && ps.hp >= ps.maxHp) return 'Full HP';
    if (k === 'lipo' && f.lipoTurns > 0) return 'Active';
    if (k === 'vtx' && f.vtxUsed) return '1 per fight';
    if (k === 'vtx' && f.stunTurns > 0) return 'Stunned';
    if (k === 'karen' && f.karenUsed) return '1 per fight';
    if (k === 'karen' && f.enemy && f.enemy.hp <= 1) return 'Too weak';
    return null;
  }
  function installFlick(big) {
    let g = null;
    big.addEventListener('pointerdown', e => {
      if (!fight || fight.mode !== 'float' || fight.busy) return;
      big.setPointerCapture(e.pointerId);
      g = { y0: e.clientY, y: e.clientY, t: performance.now(), samples: [] };
      big.style.transition = 'none';
    });
    big.addEventListener('pointermove', e => {
      if (!g) return;
      const now = performance.now();
      g.samples.push({ dy: e.clientY - g.y, dt: Math.max(1, now - g.t) }); if (g.samples.length > 5) g.samples.shift();
      g.y = e.clientY; g.t = now;
      big.style.transform = `translateY(${(e.clientY - g.y0) * 0.8}px)`;
    });
    const up = e => {
      if (!g) return;
      const total = e.clientY - g.y0, sm = g.samples;
      const v = sm.length ? sm.reduce((a, x) => a + x.dy, 0) / sm.reduce((a, x) => a + x.dt, 0) : 0;
      g = null;
      const dir = (total < -50 && v < -0.25) || total < -140 ? 'up' : (total > 50 && v > 0.25) || total > 140 ? 'down' : null;
      flick(dir);
    };
    big.addEventListener('pointerup', up); big.addEventListener('pointercancel', up);
  }
  function bounceBack(msg) {
    const big = fq('#f2-big');
    big.style.transition = `transform ${420 * SLOWMO}ms cubic-bezier(.3,1.8,.5,1)`; big.style.transform = 'translateY(0)';
    if (msg) { const h = fq('#f2-float'); const m = document.createElement('div'); m.className = 'f2-nope'; m.textContent = msg; h.appendChild(m); setTimeout(() => m.remove(), 1000); }
  }
  // dir: 'up' | 'down' | null. Wrong direction (or a weak flick) just bounces back.
  function flick(dir) {
    const f = fight; if (!f || f.mode !== 'float' || f.busy) return;
    const k = f.floatKey;
    const want = UP_ITEMS.includes(k) ? 'up' : 'down';
    if (dir !== want) { bounceBack(dir ? (want === 'up' ? '▲ Flick up' : '▼ Flick down') : null); return; }
    const why = itemBlockReason(k);
    if (why) { bounceBack(why); return; }
    f.busy = true; updateFightUi();
    if (want === 'up') playSfx('throw');
    const big = fq('#f2-big'), tgt = fq(want === 'up' ? '#f2-enemy' : '#f2-mine');
    const a = big.getBoundingClientRect(), b = tgt.getBoundingClientRect();
    const dx = (b.left + b.width / 2) - (a.left + a.width / 2), dy = (b.top + b.height / 2) - (a.top + a.height / 2);
    big.style.transition = 'none';
    const anim = big.animate([{ transform: big.style.transform || 'none', opacity: 1 },
      { transform: `translate(${dx}px,${dy}px) scale(${want === 'up' ? 0.3 : 0.45}) rotate(${want === 'up' ? 540 : -200}deg)`, opacity: 0.9 }],
      { duration: 480 * SLOWMO, easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'forwards' });
    anim.onfinish = () => {
      anim.cancel(); big.style.transform = '';
      setMode('idle');
      save.items[k]--;
      dailyNote('item');
      const ps = droneStats(f.drone);
      playSfx('item');
      if (k === 'karen') {
        f.karenUsed = true;
        save.journal.karenCalls = (save.journal.karenCalls || 0) + 1;
        karenFx(() => {
          if (!fight || fight !== f) return;
          const dmg = Math.floor(Math.max(0, f.enemy.hp) / 2);   // half of the enemy's CURRENT HP
          f.karenLast = { before: f.enemy.hp, dmg };
          addHp('foe', -dmg);
          hitFx('enemy'); playSfx('crit');
          fxText('enemy', `🚓 −${dmg}`, 'crit');
          updateFightUi();
          afterPlayerAction();
        });
        persist();
        return;
      }
      if (k === 'vtx') { f.vtxUsed = true; f.stunTurns = 3; hitFx('enemy'); playSfx('debuff'); fxText('enemy', 'STUNNED', 'stun'); }
      else if (k === 'lipo') { f.lipoTurns = 3; playSfx('buff'); fxText('mine', '2× POWER', 'boost'); healFx(); }
      else {
        const before = ps.hp;
        setDroneHp(f.drone, k === 'iron' ? ps.maxHp : Math.min(ps.maxHp, ps.hp + Math.ceil(ps.maxHp / 2)));
        playSfx('heal');
        fxText('mine', `+${droneStats(f.drone).hp - before}`, 'heal'); healFx();
      }
      updateFightUi();
      afterPlayerAction();
    };
  }
  // b43 Karen: an angry neighbour peeks out of a window across the street, on the phone to the police.
  function karenFx(done) {
    const field = fq('#f2-field');
    if (!field) { if (done) done(); return; }
    const w = document.createElement('div');
    w.className = 'karen-peek';
    w.innerHTML = `<div class="karen-window"><img src="img/bando/karen_portrait.webp" alt="Karen" draggable="false"></div><div class="karen-siren"></div>`;
    field.appendChild(w);
    playSfx('karen');
    const dur = 2100 * SLOWMO;
    const a = w.animate([
      { transform: 'translateX(130%) rotate(8deg)', opacity: 0, easing: 'cubic-bezier(.2,.9,.3,1.15)' },
      { transform: 'translateX(0) rotate(-3deg)', opacity: 1, offset: 0.2 },
      { transform: 'translateX(0) rotate(2deg)', opacity: 1, offset: 0.34 },
      { transform: 'translateX(0) rotate(-2deg)', opacity: 1, offset: 0.48 },
      { transform: 'translateX(0) rotate(0deg)', opacity: 1, offset: 0.8, easing: 'cubic-bezier(.5,0,.8,.4)' },
      { transform: 'translateX(130%) rotate(8deg)', opacity: 0 }
    ], { duration: dur, easing: 'linear', fill: 'forwards' });
    window.__karenPeek = w;
    let fired = false;
    const hit = () => { if (fired) return; fired = true; if (done) done(); };
    setTimeout(hit, dur * 0.55);          // police arrive while she is still yelling
    a.onfinish = () => { w.remove(); hit(); };
  }
  function healFx() {
    const m = fq('#f2-mine .f2-bob');
    m.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.5) drop-shadow(0 0 18px #4ADE80)' }, { filter: 'brightness(1)' }], { duration: 700 * SLOWMO });
    const fieldEl = fq('#f2-field'), t = fq('#f2-mine'), r = t.getBoundingClientRect(), fr = fieldEl.getBoundingClientRect();
    for (let i = 0; i < 10; i++) {
      const s = document.createElement('div'); s.className = 'f2-spark';
      s.style.left = (r.left - fr.left + r.width * (0.2 + rand() * 0.6)) + 'px'; s.style.top = (r.top - fr.top + r.height * (0.4 + rand() * 0.4)) + 'px';
      s.style.animationDelay = (i * 50 * SLOWMO) + 'ms'; s.style.animationDuration = 800 * SLOWMO + 'ms';
      fieldEl.appendChild(s); setTimeout(() => s.remove(), (900 + i * 50) * SLOWMO);
    }
  }
  function recordResult(win) {
    const j = save.journal;
    j.fights++;
    if (win) { j.wins++; j.streak++; j.bestStreak = Math.max(j.bestStreak, j.streak); streakHeatOnWin(); }
    else { j.losses++; j.streak = 0; j.streakHeatPaid = 0; }
    const df = fight;
    if (df) dailyNote('battle', { win: !!win, type: df.type, rarity: df.enemy && df.enemy.rarity, etype: df.enemy && df.enemy.type });
  }
  // v0.8 economy: wild wins always pay $H (common ~2.5x old conditional payout), and tough enemies
  // (higher level than your drone or higher rarity) award significantly more XP and $H.
  function wildRewards(enemy, playerLvl, r = rand) {
    const rIdx = Math.max(0, D.RARITY.findIndex(x => x.id === enemy.rarity));
    const lvlGap = Math.max(0, enemy.lvl - (playerLvl || 1));
    const rarXpMult = [1.0, 1.18, 1.4, 1.75, 2.2][rIdx] || 1;
    const rarBuxMult = [1.0, 1.45, 2.0, 2.9, 4.2][rIdx] || 1;
    const gapXpMult = 1 + lvlGap * 0.16;
    const gapBuxMult = 1 + lvlGap * 0.28;
    const xp = Math.round((18 + 2.2 * enemy.lvl + rIdx * 7) * rarXpMult * gapXpMult);
    const baseBux = 24 + Math.min(12, Math.floor(enemy.lvl * 0.5)) + Math.floor(r() * 9);
    const bux = Math.round(baseBux * rarBuxMult * gapBuxMult);
    const tough = lvlGap > 0 || rIdx >= 2;
    return { xp, bux, lvlGap, rIdx, tough };
  }
  function rollParkBeaconDrop(rngFn = rand) {
    const rate = Number(D.BEACON_DROP_RATE) || 0.025;
    return rngFn() < rate ? 'beacon' : null;
  }
  function rollParkScienceDrop(rngFn = rand) {
    const rate = Number(D.SCIENCE_WALL && D.SCIENCE_WALL.parkDropRate) || 0;
    return rngFn() < rate ? 'sciencewall' : null;
  }
  function rollParkStickDrop(rngFn = rand) {
    const rate = Number(D.STICK_TIME_DROP_RATE) || 0.01;
    return rngFn() < rate ? 'stick' : null;
  }
  function winFight() {
    const f = fight; if (!f || f.over) return;
    f.over = true; cancelLaunchMotors();
    if (window.WhoopRadio) window.WhoopRadio.setDuck(false);
    playSfx('buzzStop'); playSfx('win');
    if (f.type === 'friend') { friendBattleOver(f, true); return; }   // friend battle: its own small reward, no streak/journal fight count
    recordResult(true);
    if (f.type === 'bando') { bandoAmbushWon(f); return; }   // Bando Ambush: loot goes to the bag, no XP or $H
    if (f.type === 'gauntlet') { gauntletRoundWon(f); return; }   // Field Gauntlet: the pot grows, no per-fight XP or $H
    let xp, bux = 0, drop = null, rareDrop = null, tough = false, lvlGap = 0, partWon = null;
    const L = save.level;
    if (f.type === 'wild') {
      const rw = wildRewards(f.enemy, f.drone.lvl || L);
      xp = rw.xp; bux = rw.bux; tough = rw.tough; lvlGap = rw.lvlGap;
      save.cleared[f.spawn.key] = Date.now();
      if (f.spawn.dailyEnc) dailyEncounterWon(f.spawn);
      const rIdx = rw.rIdx;
      const prev = save.journal.rarest ? D.RARITY.findIndex(r => r.id === save.journal.rarest.rarity) : -1;
      if (rIdx > prev) save.journal.rarest = { name: f.enemy.name, rarity: f.enemy.rarity, pilot: f.pilot };
      if (f.enemy.shiny) save.journal.shiniesBeaten = (save.journal.shiniesBeaten || 0) + 1;
      // Xmas update: every wild win gives 1 Drone Part of that drone's species, buy it or not
      if (f.enemy.mon && (Number(D.WILD_WIN_PARTS) || 0) > 0) {
        const pq = (Number(D.WILD_WIN_PARTS) || 1) * powerHourPartsMult(f.enemy.mon);   // Hump Day PowerHour: x2 for the featured species only
        addSpeciesParts(f.enemy.mon, pq);
        const psp = monByNum(f.enemy.mon);
        partWon = { num: f.enemy.mon, qty: pq, name: psp ? psp.name : (f.enemy.speciesName || 'Drone') };
      }
    } else if (f.type === 'park') {
      xp = 75 + 16 * f.tier + Math.round(2.2 * L);
      bux = 60 * f.tier + randInt(10, 40);
      // t477u: LiPo drop halved (was 22% x 42% = 9.24% per win -> 4.62%); E6000 stays 22% x 58% = 12.76%.
      { const dr = rand(); if (dr < 0.1276) drop = 'glue'; else if (dr < 0.1276 + 0.0462) drop = 'lipo'; }
      rareDrop = rollParkBeaconDrop() || rollParkStickDrop() || rollParkGiftDrop() || rollParkScienceDrop();
      if (rareDrop === 'beacon') save.journal.wildBeacons = (save.journal.wildBeacons || 0) + 1;
      save.parkCooldowns[f.spot.id] = Date.now() + D.PARK_COOLDOWN_MS;
      save.journal.parkWins++;
    } else {
      xp = 240 + 8 * L;
      bux = 400 + 100 * f.tier + randInt(0, 100);
      const leader = D.LEADERS.find(l => l.id === f.leaderId);
      const partner = duoPartnerOf(leader);
      const rewardLeader = (partner && leader && save.badges[leader.id] && !save.badges[partner.id]) ? partner : leader;
      if (rewardLeader) {
        // MULTIPROPS: a boss with cosmetic2 grants it on a later win (badge already owned and cosmetic already owned), otherwise cosmetic.
        let rewardCos = rewardLeader.cosmetic;
        if (rewardLeader.cosmetic2 && save.badges[rewardLeader.id] && save.cosmetics.includes(rewardLeader.cosmetic) && !save.cosmetics.includes(rewardLeader.cosmetic2)) rewardCos = rewardLeader.cosmetic2;
        save.badges[rewardLeader.id] = Date.now();
        if (rewardCos && !save.cosmetics.includes(rewardCos)) save.cosmetics.push(rewardCos);
        f.rewardCosmetic = rewardCos;
        f.rewardLeaderId = rewardLeader.id;
      }
      if (f.spot && f.spot.id) {
        save.gymCooldowns = save.gymCooldowns || {};
        save.gymCooldowns[f.spot.id] = gymRespawnAt(Date.now());
        save.gymLastBeaten = save.gymLastBeaten || {};
        save.gymLastBeaten[f.spot.id] = { group: bossGroupOf(leader), slot: gymSlotOf(Date.now()) };
        renderSpots();
      }
      save.journal.bossWins++;
      if (leader && leader.duoWith) save.journal.duoWins = (save.journal.duoWins || 0) + 1;   // Duo Down
      if (rand() < 0.65) drop = rand() < 0.55 ? 'iron' : 'vtx';
    }
    // pt298u: a pilot's signature drop (Windchill Cap) on your first win against him, wild or Community Field
    const sigP = f.type !== 'boss' ? pilotSignature(f.pilot) : null;
    if (sigP && sigP.drop && D.COSMETICS[sigP.drop] && !save.cosmetics.includes(sigP.drop)) {
      save.cosmetics.push(sigP.drop); f.pilotDrop = sigP.drop;
      setTimeout(() => toast(`${f.pilot} tossed you his ${sigP.drop}! Wear it from Customize.`, 'good'), 900);
    }
    save.bux += bux;
    xp = boostXp(xp);
    gainXp(xp, { raw: true });
    const itemsWon = {};
    if (drop) itemsWon[drop] = 1;
    if (rareDrop) itemsWon[rareDrop] = 1;
    if (Object.keys(itemsWon).length) awardItems(itemsWon);
    if (rareDrop) playSfx('super');
    lastFight = { won: true, xp, bux, tough, lvlGap, items: itemsWon, rareDrop, part: partWon };
    persist();
    // Fix D: a boss win (badge + gear + big XP) goes to the cloud right away instead of after the 5 s quiet period.
    if (f.type === 'boss') { try { flushCloud('force'); } catch (e) { /* ignore */ } }
    closeTop({ instant: true });
    showWin({ xp, bux, drop, rareDrop, tough, lvlGap, part: partWon });
  }
  const sceneWhoop = e => (e.mon ? { img: monArtSrc(e), grounded: isGrounded(e) } : withTraits(e.colors, e.traits));
  function rewardChips(r) {
    return `<div class="compact-rewards">
      <span class="reward-icon-chip">⭐ +${fmt(r.xp)} XP</span>
      <span class="reward-icon-chip bux">🪙 +$H ${fmt(r.bux || 0)}</span>
      ${r.part ? `<span class="reward-icon-chip part" id="win-part-chip">${partsIcon(r.part.num, 16)} +${r.part.qty || 1} ${esc(r.part.name)} Part${(r.part.qty || 1) > 1 ? 's' : ''}</span>` : ''}
      ${r.tough ? `<span class="reward-icon-chip tough">🔥 Tough Bonus${r.lvlGap > 0 ? ` (+${r.lvlGap} Lv)` : ''}</span>` : ''}
      ${r.drop ? `<span class="reward-icon-chip">🎁 +1 ${esc(D.ITEMS[r.drop].name)}</span>` : ''}
      ${r.rareDrop ? `<span class="reward-icon-chip rare-drop">✨ RARE DROP! +1 ${esc(D.ITEMS[r.rareDrop].name)}</span>` : ''}
    </div>`;
  }
  function offerPrice(e) {
    const rar = rarityById(e.rarity);
    return Math.round(rar.price * (1 + (fight.spawn.ivs.reduce((a, b) => a + b, 0) / 45) * 0.3));
  }
  function showWin(r) {
    const f = fight;
    const isWild = f.type === 'wild';
    const isBoss = f.type === 'boss';
    const leader = isBoss ? D.LEADERS.find(l => l.id === f.leaderId) : null;
    const partner = isBoss ? duoPartnerOf(leader) : null;
    const rewardLeader = (isBoss && f.rewardLeaderId) ? (D.LEADERS.find(l => l.id === f.rewardLeaderId) || leader) : leader;
    const bossQuote = (isBoss && leader && leader.loserLines && leader.loserLines.length) ? leader.loserLines[Math.floor(rand() * leader.loserLines.length)] : '';
    const sigLines = !isBoss && pilotSignature(f.pilot) && pilotSignature(f.pilot).lines;
    const rewardCos = (isBoss && f.rewardCosmetic) || (rewardLeader && rewardLeader.cosmetic) || '';   // MULTIPROPS
    const baseLine = isBoss ? (bossQuote ? `${bossQuote} · 🏅 ${(rewardLeader && rewardLeader.badge) || ''} · 👕 ${rewardCos}` : `Badge earned: ${(rewardLeader && rewardLeader.badge) || ''} · 👕 Unlocked: ${rewardCos}!`)
      : (!isWild && sigLines && sigLines.length) ? sigLines[Math.floor(rand() * sigLines.length)]
      : (isWild && pilotSignature(f.pilot) && (pilotSignature(f.pilot).offerLines || []).length) ? pilotSignature(f.pilot).offerLines[Math.floor(rand() * pilotSignature(f.pilot).offerLines.length)]
      : isWild ? D.WIN_LINES[Math.floor(rand() * D.WIN_LINES.length)] : pickLoserLine();
    const line = f.pilotDrop ? `${baseLine} · 👕 Unlocked: ${f.pilotDrop}!` : baseLine;
    const who = (isBoss && partner) ? ((leader && leader.duoName) || `${leader && leader.name} & ${partner.name}`) : (isBoss ? (leader && leader.name) : f.pilot);
    const price = isWild ? offerPrice(f.enemy) : 0;
    const previewStats = isWild && f.enemy.mon
      ? droneStats(makeMonDrone(f.enemy.mon, { rarity: f.enemy.rarity, sex: f.enemy.sex, shiny: f.enemy.shiny, ivs: f.spawn.ivs }))
      : { maxHp: f.enemy.maxHp, dmg: f.enemy.dmg, def: f.enemy.def };
    const winStatsHtml = isWild ? (() => {
      const sp = monByNum(f.enemy.mon);
      const phys = droneSpecs(f.enemy);
      const mvs = (f.enemy.moves || []).slice(0, 4).map(m => `<span class="win-mv-chip">${m.icon || ''} ${esc(m.short || m.name)}</span>`).join('');
      return `<div class="win-stats-card" id="win-drone-stats">
        <div class="win-stats-head">
          <span>Lv.${f.enemy.lvl} ${sp ? `<span class="type-chip t-${sp.type}" style="font-size:9px;padding:1px 6px;">${sp.icon} ${sp.type}</span>` : ''}${sexGlyph(f.enemy)}${variantPills(f.enemy)}</span>
          <span class="muted">IVs ${f.spawn.ivs.join('/')}</span>
        </div>
        <div class="win-stat-grid">
          <div class="win-stat-pill"><b>${previewStats.maxHp}</b><span>HP</span></div>
          <div class="win-stat-pill"><b>${previewStats.dmg}</b><span>ATT</span></div>
          <div class="win-stat-pill"><b>${previewStats.def}</b><span>DEF</span></div>
        </div>
        <div class="win-specs-row" id="win-drone-specs">
          <span class="win-spec-chip">Size ${fmtSizeMm(phys.frameMm, { cmAbove: 100 })}</span>
          <span class="win-spec-chip">Props ${fmtSizeMm(phys.propMm)}</span>
          <span class="win-spec-chip">Wt ${fmtWeightG(phys.weightG)}</span>
          <span class="win-spec-chip">Top ${fmtSpeedKmh(phys.topSpeedKmh)}</span>
        </div>
        ${mvs ? `<div class="win-mv-row">${mvs}</div>` : ''}
      </div>`;
    })() : '';
    const bustCanvas = (isBoss && partner)
      ? `<span class="win-duo-busts"><canvas data-draw="leader" data-id="${leader.id}" width="88" height="88" class="win-pilot-bust"></canvas><canvas data-draw="leader" data-id="${partner.id}" width="88" height="88" class="win-pilot-bust"></canvas></span>`
      : isBoss
        ? `<canvas data-draw="leader" data-id="${f.leaderId}" width="88" height="88" class="win-pilot-bust"></canvas>`
        : `<canvas data-draw="pilot" data-name="${esc(f.pilot)}" width="88" height="88" class="win-pilot-bust"></canvas>`;
    const scene = (isBoss && partner)
      ? `<div style="display:flex;align-items:center;justify-content:center;gap:10px;padding:22px 12px;background:linear-gradient(180deg,#DBEAFE,#BEEBC2);"><canvas data-draw="leader" data-id="${leader.id}" width="240" height="240" style="width:118px;height:118px;border-radius:50%;border:3px solid #FFF;box-shadow:0 6px 16px rgba(15,23,42,0.16);"></canvas><canvas data-draw="leader" data-id="${partner.id}" width="240" height="240" style="width:118px;height:118px;border-radius:50%;border:3px solid #FFF;box-shadow:0 6px 16px rgba(15,23,42,0.16);"></canvas><div style="font-size:46px;">🏅</div></div>`
      : isBoss
        ? `<div style="display:flex;align-items:center;justify-content:center;gap:18px;padding:24px 14px;background:linear-gradient(180deg,#DBEAFE,#BEEBC2);"><canvas data-draw="leader" data-id="${f.leaderId}" width="312" height="312" style="width:156px;height:156px;border-radius:50%;border:3px solid #FFF;box-shadow:0 6px 16px rgba(15,23,42,0.16);"></canvas><div style="font-size:56px;">🏅</div></div>`
      : `<canvas data-draw="scene" data-spin="1" data-name="${esc(f.pilot)}" data-mode="offer" data-c='${JSON.stringify(sceneWhoop(f.enemy))}' width="640" height="440"></canvas>`;
    const html = `${header('⚡', 'You Won!', `Lv.${save.level}/90`, rewardChips(r), 'linear-gradient(135deg,#15803D,#0F766E)')}
      <div class="screen-pad" style="gap:12px;">
        <div class="outcome-stage win-stage-big">${scene}</div>
        ${r.rareDrop === 'beacon' ? `<div class="rare-drop-banner"><img src="img/items/beacon.webp" alt="Beacon" /><div><div class="rare-drop-kicker">✨ Extremely Rare Community Field Drop!</div><div class="rare-drop-title">+1 Beacon found!</div><div class="rare-drop-sub">Added to your Item Bag · 30 min 3× local spawns</div></div></div>` : ''}
        ${r.rareDrop === 'stick' ? `<div class="rare-drop-banner stick"><img src="img/items/stick_time.webp" alt="Stick Time" /><div><div class="rare-drop-kicker">✨ Extremely Rare Community Field Drop!</div><div class="rare-drop-title">+1 Stick Time found!</div><div class="rare-drop-sub">Added to your Item Bag · 30 min 2× XP</div></div></div>` : ''}
        ${r.rareDrop === 'sciencewall' ? `<div class="rare-drop-banner sciencewall">${itemIcon('sciencewall', 52)}<div><div class="rare-drop-kicker">✨ Rare Community Field Drop!</div><div class="rare-drop-title">+1 Science Wall found!</div><div class="rare-drop-sub">Added to your Item Bag · tear down a drone into 10 Parts</div></div></div>` : ''}
        ${r.rareDrop === 'giftcard' ? `<div class="rare-drop-banner giftcard"><img src="img/items/giftcard.webp" alt="GoodBang GiftCard" /><div><div class="rare-drop-kicker">✨ Extremely Rare Community Field Drop!</div><div class="rare-drop-title">+1 GoodBang GiftCard found!</div><div class="rare-drop-sub">Added to your Item Bag · orders a drone that arrives in 24 h</div></div></div>` : ''}
        ${isBoss && rewardLeader && rewardCos ? `<div class="boss-cosmetic-banner" style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:16px;border:2px solid #F59E0B;background:linear-gradient(135deg,#FEF3C7,#E0F2FE);box-shadow:0 4px 12px rgba(245,158,11,0.16);">${cosmeticIconHtml(rewardCos, 42)}<div><div class="rare-drop-kicker">★ GYM BOSS GEAR UNLOCKED</div><div class="rare-drop-title">${esc(rewardCos)}</div><div class="rare-drop-sub">${esc(rewardLeader.badge)} · Ready in your Pilot Wardrobe</div></div></div>` : ''}
        <div class="rival-quote-pill">${bustCanvas}<div class="grow"><div style="font-size:10px;font-weight:900;color:#0369A1;text-transform:uppercase;">${esc(who)}</div>
          <div style="font-size:15px;font-weight:900;color:#1E293B;">“${esc(line)}”</div></div>
          ${isWild ? `<span style="display:flex;flex-direction:column;align-items:flex-end;gap:3px;"><span class="rarity-pill rarity-${f.enemy.rarity}" style="font-size:10px;">${rarityById(f.enemy.rarity).label}</span><span style="font-size:11px;font-weight:900;color:#334155;white-space:nowrap;">${esc(f.enemy.name)}${sexGlyph(f.enemy)}${variantPills(f.enemy)}</span></span>` : ''}</div>

        <div class="win-bottom-wrap" style="margin-top:auto;">
          <div class="buy-popup-bubble hidden" id="buy-bubble"></div>
          ${isWild ? `${winStatsHtml}<div class="win-bal-row" id="win-bal">Your balance: <b>$H ${fmt(save.bux)}</b> · Offer: <b>$H ${fmt(price)}</b></div>
            <div class="win-pill-row">
              <button class="pill-buy-btn ${canBuyDrone() ? '' : 'locked-look'}" id="buy-btn"><span>${canBuyDrone() ? '' : '🔒 '}Buy</span><span class="pill-buy-price">$H ${price}</span></button>
              <button class="pill-no-btn" id="no-btn">No, Thanks</button></div>`
            : `<button class="btn-primary" style="width:100%;" id="no-btn">Continue</button>`}
        </div>
      </div>`;
    const el = openLayer(html, { bags: true, instant: true, onClose: () => { fight = null; renderSpawns(); renderSpots(); flushTradesAfterFight(); } });
    $('#no-btn', el).onclick = () => afterFightContinue();
    const buy = $('#buy-btn', el);
    if (buy) buy.onclick = () => tryBuyDrone(el, price);
  }
  // Wild catch geotag: a wild-caught drone's location line shows the city and state it was caught in ("Tulsa, OK")
  // instead of the nearby spot name. The catch point is saved on the drone (caughtLat/caughtLon); the city is looked up
  // in the background (OpenStreetMap Nominatim, Photon as a backup; both send CORS headers the WebView accepts) and
  // saved as caughtGeo. Lookups are cached per ~1 km grid square (0.01 deg) in localStorage, run one at a time, at most
  // one per 1.1 s, and a failed square waits 60 s before trying again. Offline or failed: the line keeps the old place text.
  // Shop/casino/starter/event/trade drones have no catch point, so they keep their shop/place name as before.
  const GEO_CACHE_KEY = 'ws.geoCache.v1', GEO_CACHE_MAX = 400, GEO_GAP_MS = 1100, GEO_RETRY_MS = 60000;
  const US_STATE_ABBR = { Alabama: 'AL', Alaska: 'AK', Arizona: 'AZ', Arkansas: 'AR', California: 'CA', Colorado: 'CO', Connecticut: 'CT', Delaware: 'DE', 'District of Columbia': 'DC', Florida: 'FL', Georgia: 'GA', Hawaii: 'HI', Idaho: 'ID', Illinois: 'IL', Indiana: 'IN', Iowa: 'IA', Kansas: 'KS', Kentucky: 'KY', Louisiana: 'LA', Maine: 'ME', Maryland: 'MD', Massachusetts: 'MA', Michigan: 'MI', Minnesota: 'MN', Mississippi: 'MS', Missouri: 'MO', Montana: 'MT', Nebraska: 'NE', Nevada: 'NV', 'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY', 'North Carolina': 'NC', 'North Dakota': 'ND', Ohio: 'OH', Oklahoma: 'OK', Oregon: 'OR', Pennsylvania: 'PA', 'Rhode Island': 'RI', 'South Carolina': 'SC', 'South Dakota': 'SD', Tennessee: 'TN', Texas: 'TX', Utah: 'UT', Vermont: 'VT', Virginia: 'VA', Washington: 'WA', 'West Virginia': 'WV', Wisconsin: 'WI', Wyoming: 'WY', 'Puerto Rico': 'PR' };
  let geoCache = null, geoChain = Promise.resolve(), geoLastAt = 0;
  const geoPending = new Map(), geoFailAt = new Map();
  function geoLLOk(lat, lon) {
    if (lat == null || lon == null || lat === '' || lon === '') return false;
    const a = Number(lat), b = Number(lon);
    return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180 && !(a === 0 && b === 0);
  }
  function geoGridKey(lat, lon) { return (Math.round(lat * 100) / 100).toFixed(2) + ',' + (Math.round(lon * 100) / 100).toFixed(2); }
  function geoCacheLoad() {
    if (geoCache) return geoCache;
    try { geoCache = JSON.parse(localStorage.getItem(GEO_CACHE_KEY) || '{}'); } catch (e) { geoCache = null; }
    if (!geoCache || typeof geoCache !== 'object' || Array.isArray(geoCache)) geoCache = {};
    return geoCache;
  }
  function geoCacheGet(lat, lon) {
    if (!geoLLOk(lat, lon)) return null;
    const v = geoCacheLoad()[geoGridKey(Number(lat), Number(lon))];
    return typeof v === 'string' && v ? v : null;
  }
  function geoCachePut(lat, lon, name) {
    const c = geoCacheLoad(), k = geoGridKey(lat, lon);
    delete c[k]; c[k] = name;
    const keys = Object.keys(c);
    if (keys.length > GEO_CACHE_MAX) keys.slice(0, keys.length - GEO_CACHE_MAX).forEach(x => { delete c[x]; });
    try { localStorage.setItem(GEO_CACHE_KEY, JSON.stringify(c)); } catch (e) { /* storage full: the memory cache still works */ }
  }
  // "Tulsa, OK" in the US (and "Toronto, ON" in Canada); "City, Region" elsewhere, or "City, Country" with no region.
  function geoFormat(city, regionCode, region, country, cc) {
    const clean = v => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, 40) : '');
    city = clean(city); regionCode = clean(regionCode); region = clean(region); country = clean(country); cc = clean(cc).toUpperCase();
    if (!city) return null;
    if (cc === 'US' || cc === 'CA') {
      const ab = regionCode || (cc === 'US' ? US_STATE_ABBR[region] : '');
      if (ab) return city + ', ' + ab;
    }
    if (region && region !== city) return city + ', ' + region;
    if (country && country !== city) return city + ', ' + country;
    return city;
  }
  async function geoFetchJson(url) {
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), 8000);
    try {
      const res = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } finally { clearTimeout(to); }
  }
  async function geoLookupNet(lat, lon) {
    const la = lat.toFixed(4), lo = lon.toFixed(4);
    try {
      const j = await geoFetchJson('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=' + la + '&lon=' + lo + '&zoom=13&addressdetails=1&accept-language=en');
      const a = j && j.address;
      if (a) {
        const m = /^([A-Z]{2})-([A-Z0-9]{1,3})$/.exec(String(a['ISO3166-2-lvl4'] || ''));
        const name = geoFormat(a.city || a.town || a.village || a.hamlet || a.municipality || a.suburb || a.county,
          m && (m[1] === 'US' || m[1] === 'CA') ? m[2] : '', a.state || a.province || a.region, a.country, a.country_code);
        if (name) return name;
      }
    } catch (e) { /* try the backup */ }
    try {
      const j = await geoFetchJson('https://photon.komoot.io/reverse?lat=' + la + '&lon=' + lo + '&lang=en');
      const pr = j && Array.isArray(j.features) && j.features[0] && j.features[0].properties;
      if (pr) {
        const name = geoFormat(pr.city || pr.town || pr.village || (pr.type === 'city' ? pr.name : '') || pr.county, '', pr.state, pr.country, pr.countrycode);
        if (name) return name;
      }
    } catch (e) { /* offline or both down */ }
    return null;
  }
  // City/state for a point: a cached grid square right away, otherwise one queued network lookup. Resolves null on failure.
  function geoResolve(lat, lon) {
    if (!geoLLOk(lat, lon)) return Promise.resolve(null);
    lat = Number(lat); lon = Number(lon);
    const hit = geoCacheGet(lat, lon);
    if (hit) return Promise.resolve(hit);
    const k = geoGridKey(lat, lon);
    if (geoPending.has(k)) return geoPending.get(k);
    if (Date.now() - (geoFailAt.get(k) || 0) < GEO_RETRY_MS) return Promise.resolve(null);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { geoFailAt.set(k, Date.now()); return Promise.resolve(null); }
    const p = geoChain.then(async () => {
      const again = geoCacheGet(lat, lon);
      if (again) return again;
      const wait = geoLastAt + GEO_GAP_MS - Date.now();
      if (wait > 0) await new Promise(r => setTimeout(r, wait));
      geoLastAt = Date.now();
      const name = await geoLookupNet(lat, lon);
      if (name) geoCachePut(lat, lon, name); else geoFailAt.set(k, Date.now());
      return name;
    }).catch(() => null).finally(() => { geoPending.delete(k); });
    geoChain = p.then(() => {}, () => {});
    geoPending.set(k, p);
    return p;
  }
  // Where a wild drone was caught. Drones caught before geotags have no saved point, but the wild spawn key in
  // their id still has it (world cell "d-<cx>-<cy>-<bucket>-<time>|..." or beacon "d-beacon-w<n>-<lat*1e4>-<lon*1e4>-<i>"),
  // and an old catch far from any spot saved "lat°, lon°" as its place.
  function wildCatchLL(d) {
    if (!d) return null;
    if (geoLLOk(d.caughtLat, d.caughtLon)) return { lat: Number(d.caughtLat), lon: Number(d.caughtLon) };
    const id = String(d.id || '');
    let m = /^d-(-?\d+)-(-?\d+)-\d+-[a-z]+\|/.exec(id);
    if (m) { const lat = (Number(m[2]) + 0.5) * CELL_LAT, lon = (Number(m[1]) + 0.5) * CELL_LON; if (geoLLOk(lat, lon)) return { lat, lon }; }
    m = /^d-beacon-w\d+-(-?\d+)-(-?\d+)-\d+$/.exec(id);
    if (m) { const lat = Number(m[1]) / 1e4, lon = Number(m[2]) / 1e4; if (geoLLOk(lat, lon)) return { lat, lon }; }
    m = /^(-?\d{1,2}(?:\.\d+)?)°, (-?\d{1,3}(?:\.\d+)?)°$/.exec(String(d.caughtPlace || ''));
    if (m && geoLLOk(m[1], m[2])) return { lat: Number(m[1]), lon: Number(m[2]) };
    return null;
  }
  // The player's current spot for a shop purchase geotag, else null.
  function playerGeoLL() { return pos && geoLLOk(pos.lat, pos.lon) ? { lat: Number(pos.lat), lon: Number(pos.lon) } : null; }
  // The text of the details page location line: a wild drone shows only its city/state ("Tulsa, OK"); a shop-bought drone
  // keeps its shop name with the city/state after " in " ("Whoop Casino in Tulsa, OK"), or just the shop name until known.
  function dronePlaceLine(d) {
    const base = (d && d.caughtPlace) || (d && d.starter ? 'Starter hangar' : (d && d.origin) || 'Unknown');
    const geo = droneGeoPlace(d);
    if (d && d.shopBought) return geo ? base + ' in ' + geo : base;
    return geo || base;
  }
  // The city/state to show for a wild drone right now (saved, or already in the cache), else null.
  function droneGeoPlace(d) {
    if (!d) return null;
    if (d.shopBought && !geoLLOk(d.caughtLat, d.caughtLon)) return null;   // shop drones bought before shop geotags have no spot
    if (typeof d.caughtGeo === 'string' && d.caughtGeo) return d.caughtGeo;
    const ll = wildCatchLL(d);
    return ll ? geoCacheGet(ll.lat, ll.lon) : null;
  }
  // Look up and save a wild drone's city/state in the background; onDone(name) runs once it is saved.
  function geoTagDrone(d, onDone) {
    if (!d || (typeof d.caughtGeo === 'string' && d.caughtGeo)) return;
    const ll = wildCatchLL(d);
    if (!ll) return;
    const id = d.id;
    geoResolve(ll.lat, ll.lon).then(name => {
      if (!name) return;
      const live = (save.drones || []).find(x => x && x.id === id);
      if (!live) return;
      if (live.caughtGeo !== name) { live.caughtGeo = name; persist(); }
      if (onDone) onDone(name);
    }).catch(() => { /* keep the old place text */ });
  }
  function canBuyDrone() { return !!save.droneBag.owned; }   // t352u: the Beginner Bag lets new pilots buy right away (no Lv.5 gate)
  function tryBuyDrone(el, price) {
    const bubble = $('#buy-bubble', el);
    const say = msg => { bubble.textContent = msg; bubble.classList.remove('hidden'); };
    if (!save.droneBag.owned) return say('You must own a Drone Bag');
    if (bagCount() >= save.droneBag.cap) return say(`Your Drone Bag is full (${bagCount()}/${save.droneBag.cap})`);
    if (save.bux < price) return say(`Not enough $H (need ${price})`);
    const f = fight, e = f.enemy, rm = rarityById(e.rarity).m, iv = f.spawn.ivs;
    save.bux -= price;
    playSfx('buy');
    void rm;
    const nearPlace = spots.slice().sort((a, b) => distM(f.spawn || pos, a) - distM(f.spawn || pos, b)).find(sp => sp.label && distM(f.spawn || pos, sp) < 600);
    const cPlace = nearPlace ? nearPlace.label : (f.spawn ? `${f.spawn.lat.toFixed(3)}°, ${f.spawn.lon.toFixed(3)}°` : 'Wild field');
    const cLL = f.spawn && geoLLOk(f.spawn.lat, f.spawn.lon) ? f.spawn : (pos && geoLLOk(pos.lat, pos.lon) ? pos : null);   // wild catch geotag
    const isNewDex = !!(e.mon && dexStateOf(dexKey(e.mon, e.evolved)) < 2);
    save.journal.catches = (save.journal.catches || 0) + 1;
    noteWildCatchWeather();
    dailyNote('catch', { etype: (monByNum(e.mon) || {}).type, wild: !!f && f.type === 'wild' });   // pt720u
    // NWC-EVENT (REMOVE-CLAUSE: nwcVariant/red/preview carried onto the caught drone; earned drones keep the saved flags)
    save.drones.push(makeMonDrone(e.mon, { id: 'd-' + f.spawn.key.replace(/:/g, '-'), rarity: e.rarity, sex: e.sex, shiny: e.shiny, ivs: iv, hp: 0, origin: f.pilot, caughtAt: Date.now(), caughtPlace: cPlace, caughtLat: cLL ? cLL.lat : undefined, caughtLon: cLL ? cLL.lon : undefined, caughtGeo: cLL ? geoCacheGet(cLL.lat, cLL.lon) || undefined : undefined, xmasVariant: !!(e.xmasVariant || (f.spawn && f.spawn.xmasVariant)), golden: !!e.golden, nwcVariant: !!(e.nwcVariant || (f.spawn && f.spawn.nwcVariant)), red: !!(e.red || (f.spawn && f.spawn.red)), preview: !!(window.NWC && NWC.isTest && NWC.isTest()), name: (e.nwcVariant || (f.spawn && f.spawn.nwcVariant)) && window.NWC && NWC.speciesName ? NWC.speciesName(e.mon, true) : undefined }));
    if (e.xmasVariant || (f.spawn && f.spawn.xmasVariant)) markDexXmas(e.mon, true, !!(e.evolved && evoOf(e.mon)));
    if (e.evolved && evoOf(e.mon)) { const nd = save.drones[save.drones.length - 1]; nd.evolved = true; nd.name = evoOf(e.mon).name; markDexEvo(e.mon, true, e.shiny); }
    else markDex(e.mon, true, e.shiny);
    persist();
    geoTagDrone(save.drones[save.drones.length - 1]);   // city/state looked up in the background; never holds up the catch
    toast(`${e.name} added to Drone Bag (Crashed — repair before flying)`, 'good');
    if (isNewDex) {
      try { preloadArt([monSrcOf(e)]); } catch (er) { }
      openDexUnlockReveal(e, () => openAfterFight({ instant: true }));
      closeTop({ instant: true });
    } else {
      afterFightContinue();
    }
  }
  function openDexUnlockReveal(e, onDone) {
    const prev = document.getElementById('dex-reveal');
    if (prev) prev.remove();
    const sp = monByNum(e.mon);
    const rar = rarityById(e.rarity);
    const isEvo = !!(e.evolved && evoOf(e.mon));
    const wrap = document.createElement('div');
    wrap.className = 'dex-reveal-wrap dd';
    wrap.id = 'dex-reveal';
    wrap.setAttribute('data-close', '1');
    const list = visibleDexList();
    const key = dexKey(e.mon, isEvo);
    let idx = list.findIndex(x => x.key === key);
    if (idx < 0) idx = 0;
    const start = Math.max(0, Math.min(idx - 3, list.length - 8));
    const around = list.slice(start, start + 8);
    const art = monImg({ mon: e.mon, sex: e.sex, shiny: e.shiny, golden: e.golden, evolved: e.evolved, name: e.name }, 210);
    const tileArt = monImg({ mon: e.mon, sex: e.sex, shiny: e.shiny, golden: e.golden, evolved: e.evolved, name: e.name }, 80);
    const grid = around.map(x => {
      const me = x.key === key;
      return '<div class="dd-tile' + (me ? ' hl' : '') + '"><span>' + pad3(x.dexNo) + '</span>' + (me ? tileArt : '') + '</div>';
    }).join('');
    wrap.innerHTML =
      '<div class="dd-bg"></div><div class="dd-ring dd-r3"></div><div class="dd-ring dd-r2"></div><div class="dd-ring dd-r1"></div><div class="dd-scan"></div>' +
      '<div class="dd-mon silhouette" id="dr-mon">' + art + '</div><div class="dd-flash"></div>' +
      '<div class="dd-title">REGISTERED TO DRONEDEX</div>' +
      '<div class="dd-name" id="dr-banner"><b>' + esc(String(e.name || '').toUpperCase()) + '</b><small>#' + dexNoStr(e.mon, isEvo) + ' &middot; ' + esc(rar.label) + (sp ? ' &middot; ' + esc(sp.type) : '') + '</small><span class="dd-added">' + esc(e.name) + ' added to DroneDex</span></div>' +
      '<div class="dd-grid">' + grid + '</div>' +
      '<div class="dd-tap" id="dr-tap"><i>Tap anywhere to continue</i></div>';
    document.body.appendChild(wrap);
    // idea 8: short hold on the silhouette before the flash, then the drone settles into its tile with a small bounce.
    const revealNow = () => {
      if (!wrap.isConnected || wrap.classList.contains('revealed')) return;
      wrap.classList.add('flash'); wrap.classList.add('revealed');
      { const dm = wrap.querySelector('#dr-mon'); if (dm) { dm.classList.remove('silhouette'); dm.classList.add('revealed'); } }
      playSfx('super');
    };
    const placeNow = () => { if (wrap.isConnected) wrap.classList.add('placed'); };
    const timer = setTimeout(revealNow, 2200 * SLOWMO);
    const timer2 = setTimeout(placeNow, 3800 * SLOWMO);
    let closed = false;
    wrap.onclick = () => {
      if (closed) return;
      closed = true;
      clearTimeout(timer); clearTimeout(timer2);
      wrap.remove();
      if (onDone) onDone();
    };
    return wrap;
  }
  function afterFightContinue() {
    closeTop({ instant: true });
    openAfterFight({ instant: true });
  }
  // After-fight screen: what you won + your whoop's HP + one Repair button (opens the repair-item popup).
  let lastFight = null;
  function openAfterFight(opts = {}) {
    const r = lastFight || { won: false, xp: 0, bux: 0, items: {} };
    const d = activeDrone();
    const keys = []; for (const [k, q] of Object.entries(r.items || {})) for (let i = 0; i < q; i++) keys.push(k);
    const loot = `${r.xp ? `<div class="af-loot xp"><b>+${fmt(r.xp)}</b><small>XP</small></div>` : ''}
      <div class="af-loot bux ${r.bux ? '' : 'none'}"><b>${r.bux ? '+' + fmt(r.bux) : '0'}</b><small>$H</small></div>
      ${keys.map(k => `<div class="af-loot item${k === 'beacon' ? ' rare-drop' : k === 'stick' ? ' rare-drop stick' : k === 'giftcard' ? ' rare-drop giftcard' : ''}">${itemIcon(k, 40)}</div>`).join('')}`;
    const html = `<div class="af-wrap">
      <div class="af-title ${r.won ? 'won' : 'lost'}">${r.won ? 'Victory!' : 'Crashed'}</div>
      <div class="af-loot-row">${loot}</div>
      <div class="af-drone" id="af-drone"></div>
      <div class="af-btns"><button class="btn-primary af-repair" id="af-repair">🔧 Repair</button><button class="btn-ghost" id="af-done">Continue</button></div>
    </div>`;
    const el = openLayer(html, { bags: false, instant: !!opts.instant, onClose: () => { renderSpawns(); } });
    const paint = () => {
      const st = droneStats(d), full = st.hp >= st.maxHp;
      $('#af-drone', el).innerHTML = `${droneArt(d, 120, st.hp <= 0)}
        <div class="af-dname">${esc(d.name)}${sexGlyph(d)}${variantPills(d)}</div>
        <div class="hp-track af-hp"><div class="hp-fill-player ${st.hp / st.maxHp < 0.3 ? 'low' : ''}" style="width:${100 * st.hp / st.maxHp}%"></div></div>
        <div class="af-hptxt">${st.hp <= 0 ? 'Crashed · ' : ''}HP ${st.hp}/${st.maxHp}</div>`;
      hydrate($('#af-drone', el));
      $('#af-repair', el).disabled = full;
      $('#af-repair', el).textContent = full ? '✓ Full HP' : '🔧 Repair';
    };
    paint();
    el._refresh = paint;
    $('#af-done', el).onclick = () => closeTop();
    $('#af-repair', el).onclick = () => openRepairPopup(d, paint);
    return el;
  }
  function openRepairPopup(d, after) {
    const html = `<div class="row" style="justify-content:space-between;"><div class="big-title">Repair</div>${closeBtn}</div>
      <div id="rp-body"></div>
      <button class="btn-ghost" data-close style="margin-top:6px;">Done</button>`;
    const el = openLayer(html, { sheet: true });
    wireClose(el);
    const render = () => {
      const st = droneStats(d), full = st.hp >= st.maxHp, crashed = st.hp <= 0;
      const pct = Math.round(100 * st.hp / st.maxHp);
      $('#rp-body', el).innerHTML = `
        <div class="rp-hp-card ${full ? 'full' : ''}">
          ${droneArt(d, 44, crashed)}
          <div class="grow">
            <div class="rp-hp-txt">${crashed ? 'Crashed · ' : full ? '✓ Full HP · ' : ''}HP ${st.hp}/${st.maxHp}</div>
            <div class="hp-track" style="margin-top:4px;"><div class="hp-fill-player ${st.hp / st.maxHp < 0.3 ? 'low' : ''}" style="width:${pct}%"></div></div>
          </div>
        </div>
        <div class="rp-grid">${['glue', 'iron'].map(k => `<button class="item-tile r-${D.ITEMS[k].rarity} ${!save.items[k] || full ? 'empty' : ''}" data-rp="${k}">
          <span class="qty-badge">×${save.items[k]}</span>${itemIcon(k, 52)}
          <div style="font-size:12px;font-weight:900;margin-top:3px;">${esc(D.ITEMS[k].name)}</div>
          <div class="muted" style="font-size:10px;">${k === 'glue' ? `+${Math.ceil(st.maxHp / 2)} HP` : 'Full heal'}</div></button>`).join('')}</div>`;
      hydrate($('#rp-body', el));
      el.querySelectorAll('[data-rp]').forEach(b => b.onclick = () => {
        const k = b.dataset.rp;
        if (!save.items[k] || droneStats(d).hp >= droneStats(d).maxHp) {
          b.animate([{ transform: 'none' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 260 });
          return;
        }
        if (applyRepair(d, k)) {
          if (after) after();
          if ((save.items.glue || 0) <= 0 && (save.items.iron || 0) <= 0) closeTop();
          else render();
        }
      });
    };
    render();
  }

  function loseFight() {
    const f = fight; if (!f || f.over) return;
    f.over = true; cancelLaunchMotors();
    if (window.WhoopRadio) window.WhoopRadio.setDuck(false);
    playSfx('defeat'); setTimeout(() => playSfx('lose'), 700);
    if (f.type === 'friend') { friendBattleOver(f, false); return; }
    lastFight = { won: false, xp: 0, bux: 0, items: {} };
    recordResult(false);
    if (f.fullHpStart) save.journal.fullHpLosses = (save.journal.fullHpLosses || 0) + 1;   // Blackbox Says Otherwise
    if (f.type === 'wild') save.cleared[f.spawn.key] = Date.now();
    if (f.type === 'bando') bandoAmbushLost(f);
    if (f.type === 'gauntlet') gauntletLost();
    persist();
    closeTop({ instant: true });
    const who = f.type === 'boss' ? D.LEADERS.find(l => l.id === f.leaderId).name : f.pilot;
    const loseBust = f.type === 'boss'
      ? `<canvas data-draw="leader" data-id="${f.leaderId}" width="88" height="88" class="win-pilot-bust"></canvas>`
      : `<canvas data-draw="pilot" data-name="${esc(f.pilot)}" width="88" height="88" class="win-pilot-bust"></canvas>`;
    const scene = f.type === 'boss'
      ? `<div style="display:flex;align-items:center;justify-content:center;gap:16px;padding:18px;background:linear-gradient(180deg,#FFE4E6,#BEEBC2);"><canvas data-draw="leader" data-id="${f.leaderId}" width="240" height="240" style="width:120px;height:120px;border-radius:50%;border:3px solid #FFF"></canvas>${droneArt(f.enemy, 90, false, true)}</div>`
      : `<canvas data-draw="scene" data-spin="1" data-name="${esc(f.pilot)}" data-mode="laugh" data-c='${JSON.stringify(sceneWhoop(f.enemy))}' width="640" height="440"></canvas>`;
    const html = `${header('💥', 'You Lost', esc(who), '<span class="soft-chip coral">0 HP · Crashed</span>', 'linear-gradient(135deg,#F43F5E,#F97316)')}
      <div class="screen-pad" style="gap:12px;">
        <div class="outcome-stage">${scene}</div>
        <div class="rival-quote-pill">${loseBust}<div class="grow"><div style="font-size:10px;font-weight:900;color:#E11D48;text-transform:uppercase;">${esc(who)}</div>
          <div style="font-size:16px;font-weight:900;color:#1E293B;">“${esc(D.LOSE_LINES[Math.floor(rand() * D.LOSE_LINES.length)])}”</div></div></div>
        <div class="win-bottom-wrap" style="margin-top:auto;"><button class="btn-primary btn-coral" style="width:100%;" id="cont-btn">Continue</button></div>
      </div>`;
    const el = openLayer(html, { bags: true, instant: true, onClose: () => { fight = null; renderSpawns(); flushTradesAfterFight(); } });
    $('#cont-btn', el).onclick = () => afterFightContinue();
  }
  function endFightFlee(forced) {
    const f = fight;
    if (!f) return;
    f.over = true; cancelLaunchMotors();
    if (window.WhoopRadio) window.WhoopRadio.setDuck(false);
    if (f.type === 'friend') { friendBattleOver(f, false, true); return; }   // forfeiting a friend battle counts as a loss
    save.journal.flees++;
    save.journal.streak = 0;
    save.journal.streakHeatPaid = 0;
    dailyNote('flee', { type: f.type });
    if (f.type === 'wild' && f.spawn && f.spawn.key) save.cleared[f.spawn.key] = Date.now();
    if (f.type === 'bando') bandoAmbushLost(f);
    if (f.type === 'gauntlet') gauntletLost();
    persist();
    closeTop();
    fight = null; setTimeout(flushTradesAfterFight, 0);
    if (f.type === 'wild') renderSpawns();
    toast(forced ? 'Fight paused — speed lock' : f.type === 'boss' ? 'Forfeited — the Props are spent' : 'You fled');
  }

  // ------------------------------------------------------------------ battle grounds & bosses
  function spotSubLabel(s, fallback) {
    if (s.osm && s.poiType) return `${s.poiType} · OpenStreetMap`;
    if (s.osm) return 'OpenStreetMap location';
    return `${fallback} · demo spot`;
  }
  function rollSpinCount() {
    const r = rand();
    return r < 0.50 ? 1 : r < 0.85 ? 2 : 3;
  }
  // t477u: LiPo weight halved 42 -> 21 (per-item LiPo chance 42% -> 26.6%).
  function rollPropStopHaul(n) {
    const keys = [];
    for (let i = 0; i < n; i++) keys.push(pickWeighted([{ k: 'props', w: 5 }, { k: 'lipo', w: 21 }, { k: 'glue', w: 42 }, { k: 'iron', w: 6 }, { k: 'vtx', w: 5 }]).k);
    return keys;
  }
  function bandoDronePool() {
    const L = Math.max(1, save.level || 1);
    const ok = MON.filter(m => !m.starter && ['common', 'uncommon', 'rare'].includes(m.rarity));
    const lvlOk = ok.filter(m => monMinLvl(m) <= L);
    return lvlOk.length ? lvlOk : ok.filter(m => m.rarity === 'common');
  }
  // Drone parts find (fix #8): 2-4 Parts of a random species. Old saves may still list 'drone' finds, which render below.
  function grantBandoDrone(s, r) {
    const pool = bandoDronePool();
    // NWC-EVENT (KEEP: swapNwcOnly call, Bando)
    const m = regionRareSwap(swapNwcOnly(pool[Math.floor(r() * pool.length)] || MON.find(x => !x.starter), pool, 'bando|' + ((s && s.id) || '')), () => 'bando|' + Math.floor(r() * 1e9), undefined, save.level || 1);
    // Fix #8 (Xmas update): Bandos never hand out whole drones any more, only Drone Parts of a random species
    // (2-4 Parts, enough to matter). This also removes the old duplicate-drone-id problem.
    const n = 2 + Math.floor(r() * 3);
    addSpeciesParts(m.num, n);
    markDex(m.num, false, false);
    return { type: 'parts', num: m.num, name: m.name, n };
  }
  // Bando Ambush (pt706u): a search can wake a hostile drone. The roll is seeded per Bando + search window (same idea as the
  // loot), so it can't be re-rolled by closing the screen, fleeing or killing the app. The search (and its 1-12 h cooldown) is
  // committed BEFORE the fight; the loot is only handed over on a win. Odds live in D.BANDO.ambush.
  let bandoAmbushMode = null;                       // test hook only: 'on' | 'off' | null (null = normal odds)
  let bandoUi = null;                               // the open Bando screen: { spotId, el, repaint(outcome) }
  function bandoAmbushRoll(s, now = trustedNow()) {
    const cfg = (D.BANDO && D.BANDO.ambush) || { chance: 0, bonusChance: 0, bonusPool: [] };
    const { win } = bandoWindow(s, now);
    const r = rngFrom(`bando-ambush|${s.id}|${win}`);
    let hit = r() < cfg.chance;
    const bonus = (r() < cfg.bonusChance && cfg.bonusPool.length) ? pickWeighted(cfg.bonusPool, r).k : null;
    if (bandoAmbushMode === 'on') hit = true; else if (bandoAmbushMode === 'off') hit = false;
    return { ambush: hit, bonus, win };
  }
  // Loot for a search: items go into `items`, drone-parts finds are granted right away (same r stream as before).
  function bandoCollect(s, keys, r) {
    const items = {}; const finds = [];
    for (const k of keys) {
      if (k === 'drone') finds.push(grantBandoDrone(s, r));
      else { items[k] = (items[k] || 0) + 1; finds.push({ type: 'item', k }); }
    }
    return { items, finds };
  }
  function bandoApplyItems(items) {
    if (Object.keys(items).length) addItems(items);
    if (items.beacon) save.journal.wildBeacons = (save.journal.wildBeacons || 0) + items.beacon;
  }
  // opts.hold: commit the search + cooldown but keep the loot back (Bando Ambush). Plain searchBando(s) is the old
  // behaviour; the Bando screen goes through startBandoSearch, which adds the ambush roll.
  function searchBando(s, now = trustedNow(), opts = {}) {
    if (bandoSearchedNow(s, now)) return null;
    const { win, keys, r } = bandoLoot(s, now);
    let items = {}; let finds = [];
    if (!opts.hold) { const c = bandoCollect(s, keys, r); items = c.items; finds = c.finds; }
    // t369u: random 1-12h restock wait (any amount of time 12h or less)
    save.bandoNextAt = save.bandoNextAt || {}; save.bandoN = save.bandoN || {};
    save.bandoN[s.id] = (save.bandoN[s.id] || 0) + 1;
    save.bandoNextAt[s.id] = now + BANDO_MIN_WAIT_MS + Math.floor(rand() * (BANDO_MS() - BANDO_MIN_WAIT_MS + 1));
    const curWin = bandoWindow(s, now).win;
    save.bandoSearched[s.id] = curWin;
    save.bandoLastFind = save.bandoLastFind || {};
    if (!opts.hold) save.bandoLastFind[s.id] = { win: curWin, finds };
    // keep the save small: drop records for windows that already rolled over (they no longer block anything)
    const ids = Object.keys(save.bandoSearched);
    if (ids.length > 300) for (const id of ids.slice(0, ids.length - 300)) { delete save.bandoSearched[id]; if (save.bandoLastFind) delete save.bandoLastFind[id]; if (save.bandoNextAt) delete save.bandoNextAt[id]; if (save.bandoN) delete save.bandoN[id]; }
    if (!opts.hold) bandoApplyItems(items);
    save.journal.bandoSearches = (save.journal.bandoSearches || 0) + 1;
    dailyNote('bando');
    persist(); updateHud(); renderSpots();
    if (opts.hold) return { win, finds: [], items: {}, held: { s, keys, r, curWin } };
    return { win, finds, items };
  }
  // What the Bando screen calls: normal search, or (on an ambush roll) a search whose loot is held for the fight.
  function startBandoSearch(s, now = trustedNow()) {
    const roll = bandoAmbushRoll(s, now);
    if (!roll.ambush) return searchBando(s, now);
    const res = searchBando(s, now, { hold: true });
    if (res) res.ambush = { bonus: roll.bonus };
    return res;
  }
  // The hostile drone: a common/uncommon/rare drone you could meet at your level (no event-only or region-locked species),
  // level = yours or +1, rarity stats like a wild one. Seeded per search so it is stable.
  function bandoAmbushFoe(s, win) {
    const r = rngFrom(`bando-foe|${s.id}|${win}`);
    // NWC-EVENT (KEEP: isNwcOnlySpecies filter keeps Bleedwing out of the Bando ambush drone, like the other pools)
    const pool = bandoDronePool().filter(m => !isNwcOnlySpecies(m) && !isRegionSpecies(m));
    const m = pool[Math.floor(r() * pool.length)] || MON.find(x => !x.starter);
    const lvl = clamp((save.level || 1) + (r() < 0.5 ? 0 : 1), 1, D.MAX_LEVEL);
    const sex = r() < 0.5 ? 'f' : 'm';
    const sp = { seed: `bando-pilot|${s.id}|${win}`, mon: m.num };
    const pilot = choosePilot(sp);
    const enemy = monEnemy(m, lvl, rarityById(m.rarity).m, null, { rarity: m.rarity, sex });
    return { enemy, pilot };
  }
  function bandoCanFightNow() { return teamDrones().some(d => droneStats(d).hp > 0); }
  function beginBandoAmbush(s, res) {
    const { enemy, pilot } = bandoAmbushFoe(s, res.held.curWin);
    beginFight({ type: 'bando', spot: s, bando: { held: res.held, bonus: res.ambush.bonus }, pilot, title: 'Bando Ambush', subtitle: `Hostile drone · Lv.${enemy.lvl}`, enemy });
  }
  // Win: hand over the held loot, plus the bonus find if one was rolled.
  function bandoAmbushWon(f) {
    const b = f.bando, h = b.held;
    save.journal.ambushWins = (save.journal.ambushWins || 0) + 1;   // Ambush Survivor
    const c = bandoCollect(h.s, h.keys, h.r);
    if (b.bonus) { c.items[b.bonus] = (c.items[b.bonus] || 0) + 1; c.finds.push({ type: 'item', k: b.bonus, bonus: true }); }
    bandoApplyItems(c.items);
    save.bandoLastFind = save.bandoLastFind || {};
    save.bandoLastFind[h.s.id] = { win: h.curWin, finds: c.finds };
    persist();
    closeTop();                                   // the fight screen; the Bando screen is underneath
    fight = null; setTimeout(flushTradesAfterFight, 0);
    renderSpawns(); renderSpots();
    playSfx('super');
    if (bandoUi && bandoUi.spotId === h.s.id) bandoUi.repaint('won');
    bandoFindToasts(c.finds);
  }
  // Lose or flee: the held loot is simply never handed over (the cooldown was committed when the search started).
  function bandoAmbushLost(f) {
    if (bandoUi && f.spot && bandoUi.spotId === f.spot.id) bandoUi.repaint('lost');
  }
  function bandoFindToasts(finds) {
    const drone = finds.find(f => f.type === 'drone');
    toast(`Bando: found ${finds.length} item${finds.length > 1 ? 's' : ''}${drone ? ` · ${drone.name} added to Drone Bag (Crashed — repair before flying)` : ''}`, 'good');
    if (finds.some(f => f.type === 'item' && f.k === 'karen')) toast('Ultra rare: Karen!', 'good');
  }
  function bandoFindHtml(f) {
    if (f.type === 'item') { const it = D.ITEMS[f.k]; return `<div class="bando-find r-${it.rarity}${f.bonus ? ' bonus' : ''}">${itemIcon(f.k, 44)}<b>${esc(it.name)}</b><small>${f.bonus ? 'ambush bonus' : it.rarity === 'ultra' ? 'ultra rare' : esc(it.rarity)}</small></div>`; }
    const sp = monByNum(f.num);
    const img = sp ? `<img src="${monSrc(f.num, f.sex || 'm', false, false, f.xmasVariant)}" alt="" style="width:44px;height:44px;object-fit:contain">` : partsIcon(f.num, 44);
    if (f.type === 'drone') return `<div class="bando-find r-drone">${img}<b>${esc(f.name)}</b><small>salvaged drone</small></div>`;
    return `<div class="bando-find r-parts">${partsIcon(f.num, 44)}<b>${f.n ? '×' + f.n + ' ' : ''}${esc(f.name)} Parts</b><small>drone parts</small></div>`;
  }
  // ------------------------------------------------------------------ Item Exchange (sell-only)
  function exchangePrice(k) { const v = Math.floor(Number(D.EXCHANGE && D.EXCHANGE.prices && D.EXCHANGE.prices[k])); return Number.isFinite(v) && v > 0 ? v : 0; }
  let exchangeBusy = false;
  // Sells qty of item k in ONE step. qty must be a whole number from 1 up to what the bag holds right now (re-read at the
  // moment of sale), so a stale screen, a double tap or a bad value can never sell what is not there or pay twice.
  function exchangeSell(k, qty) {
    if (exchangeBusy) return false;
    const q = qty === undefined ? 1 : qty;
    const price = exchangePrice(k), have = Math.floor(Number((save.items && save.items[k]) || 0));
    if (!D.ITEMS[k] || !price || !Number.isInteger(q) || q < 1 || q > have) return false;
    exchangeBusy = true;
    try {
      save.items[k] = have - q;
      save.bux = (Number(save.bux) || 0) + price * q;
      persist();
      try { updateHud(); } catch (e) { /* ignore */ }
      refreshItemBags();
    } finally { exchangeBusy = false; }
    playSfx('buy');
    toast('Sold ' + q + ' ' + D.ITEMS[k].name + ' for $H ' + fmt(price * q), 'good');
    return true;
  }
  // Quantity pop-up: number box with - / + / Max, live "Sell N X for $H total?" line. Same ghost-click guard as the Robot Lady
  // bribe: clicks are ignored until a new press starts inside the pop-up.
  function openExchangeQty(k, onSold) {
    const it = D.ITEMS[k], price = exchangePrice(k), have = Math.floor(Number((save.items && save.items[k]) || 0));
    if (!it || !price || have < 1) return null;
    const prev = document.getElementById('xch-modal'); if (prev) prev.remove();
    const wrap = document.createElement('div');
    wrap.className = 'ws-modal-backdrop'; wrap.id = 'xch-modal';
    wrap.innerHTML = '<div class="ws-modal-card" role="dialog" aria-modal="true">' +
      '<div class="ws-modal-title">Sell ' + esc(it.name) + '</div>' +
      '<div class="ws-modal-msg">You have ' + fmt(have) + ' · $H ' + fmt(price) + ' each</div>' +
      '<div class="xch-qty-row"><button type="button" class="btn-ghost xch-step" id="xch-minus" aria-label="Less">−</button>' +
      '<input type="number" id="xch-qty" class="xch-qty" inputmode="numeric" min="1" max="' + have + '" step="1" value="1" aria-label="How many to sell">' +
      '<button type="button" class="btn-ghost xch-step" id="xch-plus" aria-label="More">+</button>' +
      '<button type="button" class="btn-ghost xch-max" id="xch-max">Max</button></div>' +
      '<div class="ws-modal-msg xch-total" id="xch-total"></div>' +
      '<div class="ws-modal-btns"><button type="button" class="btn-ghost" id="xch-cancel">Cancel</button>' +
      '<button type="button" class="btn-primary" id="xch-sell">Sell</button></div></div>';
    document.body.appendChild(wrap);
    let pressedInside = false, done = false;
    wrap.addEventListener('pointerdown', () => { pressedInside = true; }, true);
    wrap.addEventListener('click', ev => { if (!pressedInside) { ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation(); } }, true);
    const inp = wrap.querySelector('#xch-qty'), sell = wrap.querySelector('#xch-sell'), tot = wrap.querySelector('#xch-total');
    // a valid quantity is a whole number from 1 to what you own; anything else (empty, 0, negative, decimal) reads as 0 = invalid
    const qtyOf = () => { const raw = String(inp.value).trim(); if (!/^[0-9]+$/.test(raw)) return 0; const n = Number(raw); return n >= 1 && n <= have ? n : 0; };
    const refresh = () => {
      const n = qtyOf();
      sell.disabled = !n;
      tot.textContent = n ? 'Sell ' + fmt(n) + ' ' + it.name + ' for $H ' + fmt(n * price) + ' total?' : 'Enter a whole number from 1 to ' + fmt(have);
    };
    const setQ = n => { inp.value = String(Math.max(1, Math.min(have, Math.floor(Number(n)) || 1))); refresh(); };
    // typing: anything over what you own snaps to Max right away; 0 / negative / decimal stay invalid (Sell greyed) until fixed or left
    inp.addEventListener('input', () => { const raw = String(inp.value).trim(); if (/^[0-9]+$/.test(raw) && Number(raw) > have) inp.value = String(have); refresh(); });
    const settle = () => { const raw = String(inp.value).trim(), v = Number(raw); setQ(raw !== '' && Number.isFinite(v) ? Math.floor(v) : 1); };
    inp.addEventListener('change', settle);
    inp.addEventListener('blur', () => { if (!qtyOf()) settle(); });
    wrap.querySelector('#xch-minus').onclick = () => setQ((qtyOf() || 1) - 1);
    wrap.querySelector('#xch-plus').onclick = () => setQ((qtyOf() || 0) + 1);
    wrap.querySelector('#xch-max').onclick = () => setQ(have);
    const dismiss = () => wrap.remove();
    wrap._dismiss = dismiss;   // Android Back (onNativeBack) closes just this pop-up
    wrap.onclick = ev => { if (ev.target === wrap) dismiss(); };
    wrap.querySelector('#xch-cancel').onclick = dismiss;
    sell.onclick = () => {
      if (done) return;
      const n = qtyOf(); if (!n) { refresh(); return; }
      done = true; dismiss();
      if (exchangeSell(k, n) && onSold) onSold();
    };
    refresh();
    return wrap;
  }
  function openExchange(s) {
    const html = `${header('<img src="img/locations/exchange.webp" alt="" style="height:30px;width:auto;display:block;">', 'Item Exchange', 'Sell bag items for $H', closeBtn, 'linear-gradient(135deg,#1E3A5F,#2563EB)')}
      <div class="screen-pad" style="gap:10px;">
        <div class="xch-bal">Your balance: <b id="xch-bux">$H ${fmt(save.bux)}</b></div>
        <div class="item-grid" id="xch-grid"></div>
        <button class="btn-ghost" data-close>Back</button>
      </div>`;
    const el = openLayer(html, {});
    wireClose(el);
    const paint = () => {
      if (!el.isConnected) return;
      const b = $('#xch-bux', el); if (b) b.textContent = '$H ' + fmt(save.bux);
      const rows = Object.entries(D.ITEMS).filter(([k]) => exchangePrice(k) > 0 && Number((save.items && save.items[k]) || 0) > 0);
      $('#xch-grid', el).innerHTML = rows.length ? rows.map(([k, it]) => `
          <div class="item-tile r-${it.rarity} xch-tile" data-xch="${k}">
            <div class="item-tile-icon">${itemIcon(k, 44)}</div>
            <div class="item-tile-info">
              <div class="item-tile-head"><span class="item-tile-name">${esc(it.name)}</span><span class="item-tile-rarity">${it.rarity === 'ultra' ? 'ultra rare' : esc(it.rarity)}</span></div>
              <div class="xch-price">$H ${fmt(exchangePrice(k))}</div>
            </div>
            <span class="qty-badge">×${Number(save.items[k]) || 0}</span>
          </div>`).join('') : '<div class="dc-empty">Your Item Bag is empty. Come back with something to sell!</div>';
      hydrate($('#xch-grid', el));
      el.querySelectorAll('[data-xch]').forEach(t => bindTap(t, () => {
        const k = t.dataset.xch;
        if (!D.ITEMS[k] || !(Number(save.items[k]) > 0)) { paint(); return; }
        openExchangeQty(k, paint);
      }));
    };
    paint();
    return el;
  }
  function openBando(s) {
    let tick = null;
    const html = `<div class="bando-screen" id="bando-screen">
        <div class="bando-bg"></div>
        <div class="bando-top">${closeBtn}<div class="bando-title"><div class="bando-name">Bando</div><div class="bando-sub">${esc(spotDistSuffix(s).replace(/^\s*·\s*/, ''))}</div></div></div>
        <div class="bando-light" id="bando-light"></div>
        <div class="bando-panel" id="bando-panel"></div>
      </div>`;
    const el = openLayer(html, { bags: true, onClose: () => { if (tick) { clearInterval(tick); tick = null; } if (bandoUi && bandoUi.el === el) bandoUi = null; } });
    wireClose(el);
    const panel = $('#bando-panel', el);
    let ambushNote = '';   // 'won' | 'lost' | '' : one line about this visit's ambush
    const paint = (justFound) => {
      const searched = bandoSearchedNow(s);
      const last = save.bandoLastFind && save.bandoLastFind[s.id];
      const curWin = bandoWindow(s).win;
      // t243u: finds are only shown right after the search; once you leave and come back the room is empty
      // (items were added to the bag at search time, so nothing is lost or re-collectable)
      const finds = (justFound && last && last.win === curWin) ? last.finds : null;
      if (!searched) {
        panel.innerHTML = `<button class="btn-primary bando-search-btn" id="bando-search">🔦 Search</button>`;
        $('#bando-search', el).onclick = doSearch;
      } else {
        panel.innerHTML = `${ambushNote === 'won' ? '<div class="bando-ambush-note won">Ambush beaten!</div>' : ambushNote === 'lost' ? '<div class="bando-ambush-note lost">Ambushed! The loot is gone.</div>' : ''}${finds && finds.length ? `<div class="bando-finds ${justFound ? 'pop' : ''}">${finds.map(bandoFindHtml).join('')}</div>` : ''}
          <div class="bando-searched" id="bando-searched">Searched · refreshes in <span id="bando-cd">${formatCooldownPill(bandoWindow(s).nextAt - trustedNow())}</span></div>`;
        hydrate(panel);
      }
    };
    const doSearch = () => {
      const btn = $('#bando-search', el); if (!btn || btn.disabled) return;
      btn.disabled = true; btn.textContent = 'Searching…';
      const light = $('#bando-light', el); if (light) light.classList.add('on');
      playSfx('buy');
      setTimeout(() => {
        if (!el.isConnected) return;
        const res = startBandoSearch(s);
        if (light) light.classList.remove('on');
        if (res && res.ambush) { playAmbush(res); return; }
        paint(true);
        if (res) bandoFindToasts(res.finds);
      }, 900 * SLOWMO);
    };
    // Bando Ambush: a short "hostile drone" beat, then the normal battle screen. Closing the screen here just forfeits the loot.
    const playAmbush = (res) => {
      panel.innerHTML = `<div class="bando-ambush" id="bando-ambush"><div class="bando-ambush-title">⚠️ AMBUSH!</div><div class="bando-ambush-sub">A hostile drone jumped you. Win to keep the loot.</div></div>`;
      el.classList.add('ambushed');
      playSfx('faint');
      setTimeout(() => {
        el.classList.remove('ambushed');
        if (!el.isConnected) return;
        if (!bandoCanFightNow()) { ambushNote = 'lost'; paint(false); toast('No healthy whoop to fight back — the loot is gone', 'warn'); return; }
        beginBandoAmbush(s, res);
      }, 1500 * SLOWMO);
    };
    bandoUi = { spotId: s.id, el, repaint: (outcome) => { ambushNote = outcome; paint(outcome === 'won'); } };
    paint(false);
    tick = setInterval(() => {
      if (!el.isConnected) return;
      const cd = $('#bando-cd', el);
      if (bandoSearchedNow(s)) { if (cd) cd.textContent = formatCooldownPill(bandoWindow(s).nextAt - trustedNow()); }
      else if (cd) paint(false); // refreshed while open
    }, 1000);
    return el;
  }
  // ------------------------------------------------------------------ Field Gauntlet (pt898u)
  // Entered at a Community Field (Battle Ground) for 1 Prop Set, up to D.GAUNTLET.runsPerDay runs a day (local calendar day,
  // trustedNow()). A run is 5 fights in a row that get harder each round; round 5 is a Field Champion squad (buildBossSquad +
  // the boss move AI) about 5 levels above you. Your whoops' HP carries over (nothing is healed between fights). After rounds
  // 1-4 you pick a Glue, a LiPo (added to the bag) or a bigger pot (+25%), then cash out (bank the pot) or keep going. Clearing
  // round 3 auto-banks half the pot (checkpoint). Losing or fleeing forfeits whatever is not banked. Banked = paid right away.
  // Clearing round 5 pays the pot + 2 Prop Sets + a small chance at a Science Wall or Stick Time; the first full clear also
  // earns an exclusive outfit piece, which stays OFF (D.GAUNTLET.outfit.enabled) until its art is approved: until then the
  // first clear is only remembered (outfitOwed) and the piece is handed over once it is switched on.
  // State: save.gauntlet (local + cloud save). Old saves simply have no save.gauntlet; gauntletState() fills it in.
  const GT = () => D.GAUNTLET || {};
  function gauntletState() {
    if (!save.gauntlet || typeof save.gauntlet !== 'object' || Array.isArray(save.gauntlet)) save.gauntlet = {};
    const st = save.gauntlet;
    if (typeof st.day !== 'string') st.day = '';
    st.runs = Math.max(0, Math.floor(Number(st.runs) || 0));
    st.clears = Math.max(0, Math.floor(Number(st.clears) || 0));
    st.firstClearAt = Number(st.firstClearAt) || 0;
    st.outfitOwed = !!st.outfitOwed;
    const today = dcDayKey(trustedNow());
    if (st.day !== today && today > st.day) { st.day = today; st.runs = 0; }   // never rolls backwards
    const r = st.run;
    if (r && (typeof r !== 'object' || !r.pot || !(r.round >= 1 && r.round <= gauntletRounds()))) st.run = null;
    // A run whose fight was cut off (app closed mid-fight) counts as a loss: the unbanked pot is gone.
    if (st.run && st.run.phase === 'fight' && !(fight && fight.type === 'gauntlet')) { st.run = null; st.lastEnd = 'lost'; }
    return st;
  }
  const gauntletRounds = () => Math.max(1, (GT().pots || []).length || 5);
  const gauntletRunsLeft = () => Math.max(0, (Number(GT().runsPerDay) || 3) - gauntletState().runs);
  function gauntletBaseLvl() {
    const teamLvls = teamDrones().map(d => Number(d.lvl) || save.level || 1);
    return Math.max(save.level || 1, ...teamLvls);   // same "your level" the Gym Boss squad is built from
  }
  function gauntletPayout(p) {
    const xp = boostXp(Math.max(0, Math.round(p.xp || 0)));
    const bux = Math.max(0, Math.round(p.bux || 0));
    if (bux) save.bux += bux;
    if (xp) gainXp(xp, { raw: true });
    return { xp, bux };
  }
  // Hand over the first-clear outfit piece once it is switched on (its art approved). Safe to call any time.
  function gauntletGrantOutfit() {
    // reads save.gauntlet directly (no gauntletState() side effects), so it is safe to call from updateHud()
    const st = save && save.gauntlet, o = GT().outfit || {};
    if (!st || typeof st !== 'object' || !st.outfitOwed || !o.enabled || !o.key) return false;
    if (!(D.CLOTHES_CATALOG || []).some(c => c.key === o.key)) return false;
    if (!Array.isArray(save.ownedClothes)) save.ownedClothes = [];
    if (!save.ownedClothes.includes(o.key)) save.ownedClothes.push(o.key);
    st.outfitOwed = false;
    persist();
    return true;
  }
  function gauntletFoe(run, round) {
    const sc = (GT().scaling || [])[round - 1] || { lvlOff: round - 1, rm: 1 + 0.08 * (round - 1), rarity: 'rare' };
    const lvl = clamp(gauntletBaseLvl() + (sc.lvlOff || 0), 1, D.MAX_LEVEL);
    const key = run.id + '|r' + round;
    const pool = MON.filter(m => !m.starter && m.rarity === sc.rarity);
    const pilot = D.PILOTS[hash32(key + 'pilot') % D.PILOTS.length];
    // NWC-EVENT (KEEP: swapNwcOnly call, Field Gauntlet foe)
    let m = swapNwcOnly(pool[hash32(key) % pool.length] || MON[0], pool, key);
    m = regionRareSwap(m, key);
    const enemy = monEnemy(m, lvl, sc.rm || 1, null, { rarity: sc.rarity, sex: hash32(key + 'sex') % 2 ? 'f' : 'm' });
    return { enemy, pilot };
  }
  function gauntletChampion(run) {
    const ch = GT().champion || {};
    const pilot = D.PILOTS[hash32(run.id + '|champ') % D.PILOTS.length];
    const leader = { id: 'gauntlet-champ|' + pilot, name: pilot, teamBuff: Number(ch.teamBuff) || 1 };
    // buildBossSquad's base level is (your level + 3 + min(2, tier)); tier 2 makes it your level + 5 (squad +4 / +5 / +7).
    const squad = buildBossSquad(leader, { id: run.id + '|champ', tier: 2 });
    return { squad, pilot };
  }
  function gauntletFight() {
    const st = gauntletState(), run = st.run;
    if (!run) return false;
    if (!canFight()) return false;
    const n = gauntletRounds(), r = run.round, spot = { id: run.spotId, label: run.spotLabel, tier: run.tier, kind: 'battle' };
    run.phase = 'fight';
    persist();
    closeAll();
    if (r >= n) {
      const { squad, pilot } = gauntletChampion(run);
      beginFight({ type: 'gauntlet', bossAi: true, foeName: pilot, gauntletRound: r, spot, tier: run.tier, pilot, title: 'Field Gauntlet · Final Round', subtitle: pilot + ' · Field Champion', enemyTeam: squad, enemyIdx: 0, enemy: squad[0], bossStunCount: 0 });
    } else {
      const { enemy, pilot } = gauntletFoe(run, r);
      beginFight({ type: 'gauntlet', gauntletRound: r, spot, tier: run.tier, pilot, title: 'Field Gauntlet · Round ' + r, subtitle: pilot, enemy });
    }
    toast('🏁 Field Gauntlet · ' + (r >= n ? 'Final Round: Field Champion!' : 'Round ' + r + '/' + n), 'good', 'gauntlet-round');
    return true;
  }
  function startGauntlet(s) {
    const st = gauntletState(), cost = Number(GT().entryCost) || 1, k = GT().entryItem || 'props';
    if (st.run) { gauntletResume(); return false; }
    if (gauntletRunsLeft() <= 0) { toast('No Field Gauntlet runs left today. Come back tomorrow!', 'warn'); return false; }
    if ((save.items[k] || 0) < cost) { toast('You need ' + cost + ' ' + D.ITEMS[k].name + ' to enter the Field Gauntlet', 'warn'); return false; }
    if (!canFight()) return false;
    save.items[k] -= cost;
    st.runs++;
    st.run = { id: s.id + '|' + st.day + '|' + st.runs, spotId: s.id, spotLabel: s.label || 'Community Field', tier: s.tier || 1, round: 1, phase: 'ready', pot: { xp: 0, bux: 0 }, banked: { xp: 0, bux: 0 }, startedAt: Date.now() };
    refreshItemBags();
    return gauntletFight();
  }
  // Win of one round (called from winFight; the fight screen is still open).
  function gauntletRoundWon(f) {
    const st = gauntletState(), run = st.run, cfg = GT(), n = gauntletRounds();
    if (run) run.phase = 'won';
    closeTop();
    fight = null; setTimeout(flushTradesAfterFight, 0);
    if (!run) { persist(); return; }
    const r = run.round, add = (cfg.pots || [])[r - 1] || { xp: 0, bux: 0 };
    run.pot.xp += add.xp; run.pot.bux += add.bux;
    let checkpoint = null;
    if (r === (Number(cfg.checkpointRound) || 3) && r < n) {
      const share = Number(cfg.checkpointShare) || 0.5;
      const part = { xp: Math.floor(run.pot.xp * share), bux: Math.floor(run.pot.bux * share) };
      run.pot.xp -= part.xp; run.pot.bux -= part.bux;
      checkpoint = gauntletPayout(part);
      run.banked.xp += checkpoint.xp; run.banked.bux += checkpoint.bux;
    }
    if (r >= n) { gauntletCleared(run); return; }
    run.phase = 'pick';
    run.checkpoint = checkpoint;
    persist(); updateHud();
    renderSpawns();
    openGauntletPick();
  }
  function gauntletEnd(why) {
    const st = gauntletState(), run = st.run;
    if (!run) return null;
    st.run = null; st.lastEnd = why;
    persist();
    return run;
  }
  // Lose or flee (from loseFight / endFightFlee): the unbanked pot is gone; banked rewards were already paid.
  function gauntletLost() {
    const run = gauntletEnd('lost');
    if (!run) return;
    const lost = run.pot.xp || run.pot.bux;
    setTimeout(() => toast('🏁 Field Gauntlet over' + (lost ? ' · unbanked pot lost (' + fmt(run.pot.xp) + ' XP, $H ' + fmt(run.pot.bux) + ')' : '') + (run.banked.xp || run.banked.bux ? ' · banked rewards kept' : ''), 'warn', 'gauntlet-lost'), 600);
  }
  function gauntletPick(k) {
    const st = gauntletState(), run = st.run;
    if (!run || run.phase !== 'pick') return false;
    if (k === 'pot') {
      const m = Number(GT().growPotMult) || 1.25;
      run.pot.xp = Math.round(run.pot.xp * m); run.pot.bux = Math.round(run.pot.bux * m);
    } else if (k === 'glue' || k === 'lipo') {
      addItems({ [k]: 1 });
    } else return false;
    run.picked = k;
    run.phase = 'cash';
    persist();
    return true;
  }
  function gauntletCashOut() {
    const st = gauntletState(), run = st.run;
    if (!run || run.phase !== 'cash') return null;
    const paid = gauntletPayout(run.pot);
    gauntletEnd('cashed');
    persist(); updateHud();
    return paid;
  }
  function gauntletContinue() {
    const st = gauntletState(), run = st.run;
    if (!run || run.phase !== 'cash') return false;
    run.round++;
    run.phase = 'ready';
    run.checkpoint = null; run.picked = null;
    persist();
    if (!gauntletFight()) { run.round--; run.phase = 'cash'; persist(); return false; }
    return true;
  }
  function gauntletCleared(run) {
    const st = gauntletState(), cfg = GT();
    const paid = gauntletPayout(run.pot);
    const items = Object.assign({}, cfg.clearItems || { props: 2 });
    let rare = null;
    if (rand() < (Number(cfg.clearRareChance) || 0)) { rare = pickWeighted(cfg.clearRarePool || [{ k: 'sciencewall', w: 1 }, { k: 'stick', w: 1 }]).k; items[rare] = (items[rare] || 0) + 1; }
    const first = !st.firstClearAt;
    st.clears++;
    if (first) { st.firstClearAt = Date.now(); st.outfitOwed = true; }
    gauntletEnd('cleared');
    awardItems(items);
    const outfit = first && gauntletGrantOutfit();
    persist(); updateHud(); renderSpawns();
    if (rare) playSfx('super');
    openGauntletClear({ paid, banked: run.banked, items, rare, first, outfit });
  }
  const gtPotTxt = p => '⭐ ' + fmt(p.xp || 0) + ' XP · 🪙 $H ' + fmt(p.bux || 0);
  function gauntletTeamHtml() {
    return '<div class="row" style="gap:6px;justify-content:center;flex-wrap:wrap;">' + teamDrones().map(d => {
      const s2 = droneStats(d);
      return '<div class="card" style="padding:6px 8px;align-items:center;min-width:88px;text-align:center;">' + droneArt(d, 44, s2.hp <= 0) +
        '<div style="font-size:10.5px;font-weight:900;">' + esc(d.name) + '</div><div class="hp-track" style="height:6px;"><div class="hp-fill-player ' + (s2.hp / s2.maxHp < 0.3 ? 'low' : '') + '" style="width:' + (100 * s2.hp / s2.maxHp) + '%"></div></div>' +
        '<div class="muted" style="font-size:9.5px;">HP ' + s2.hp + '/' + s2.maxHp + '</div></div>';
    }).join('') + '</div>';
  }
  function gauntletPipsHtml(doneRounds) {
    const n = gauntletRounds();
    let h = '';
    for (let i = 1; i <= n; i++) h += '<span style="display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;font-size:12px;font-weight:900;border:2px solid ' + (i <= doneRounds ? '#16A34A;background:#DCFCE7;color:#166534' : '#CBD5E1;background:#F8FAFC;color:#64748B') + ';">' + (i === n ? '👑' : i) + '</span>';
    return '<div class="row" id="gt-pips" style="gap:6px;justify-content:center;">' + h + '</div>';
  }
  function openGauntlet(s) {
    const st = gauntletState(), cfg = GT(), cost = Number(cfg.entryCost) || 1, k = cfg.entryItem || 'props';
    if (st.run) { gauntletResume(); return null; }
    const left = gauntletRunsLeft(), have = save.items[k] || 0;
    const total = (cfg.pots || []).reduce((a, p) => ({ xp: a.xp + p.xp, bux: a.bux + p.bux }), { xp: 0, bux: 0 });
    const ok = left > 0 && have >= cost;
    const html = '<div class="row" style="justify-content:space-between;"><div><div class="big-title">🏁 Field Gauntlet</div><div class="muted">' + esc(s.label || 'Community Field') + ' · 5 fights in a row</div></div>' + closeBtn + '</div>' +
      '<div class="card" id="gt-rules" style="padding:10px 12px;gap:4px;font-size:12px;">' +
        '<div>⚔️ <b>5 rounds</b>, each one tougher. Round 5 is the <b>Field Champion</b> squad.</div>' +
        '<div>❤️ Your whoops\' HP <b>carries over</b> between fights.</div>' +
        '<div>🎁 Between rounds pick a <b>' + esc(D.ITEMS.glue.name) + '</b>, a <b>' + esc(D.ITEMS.lipo.name) + '</b> or a <b>bigger pot</b>, then cash out or keep going.</div>' +
        '<div>🏦 Clearing round 3 banks half the pot. Lose and the rest is gone.</div>' +
        '<div>🏆 Clear all 5: pot (up to ' + gtPotTxt(total) + '+) + ' + ((cfg.clearItems || {}).props || 2) + ' ' + esc(D.ITEMS.props.name) + 's back, and a shot at a rare item.</div>' +
      '</div>' +
      gauntletPipsHtml(0) +
      '<button class="btn-primary btn-sky" id="gt-enter" ' + (ok ? '' : 'disabled') + '>🏁 Enter · ' + cost + ' ' + esc(D.ITEMS[k].name) + ' (you have ' + have + ')</button>' +
      '<div class="muted" id="gt-left" style="text-align:center;font-size:10.5px;">' + left + ' of ' + (Number(cfg.runsPerDay) || 3) + ' runs left today</div>';
    const el = openLayer(html, { sheet: true });
    el.id = 'gauntlet-entry';
    wireClose(el);
    $('#gt-enter', el).onclick = () => startGauntlet(s);
    return el;
  }
  function gauntletResume() {
    const run = gauntletState().run;
    if (!run) return;
    if (run.phase === 'pick') openGauntletPick();
    else if (run.phase === 'cash') openGauntletCash();
    else gauntletFight();
  }
  function openGauntletPick() {
    const run = gauntletState().run;
    if (!run) return null;
    const m = Number(GT().growPotMult) || 1.25;
    const grown = { xp: Math.round(run.pot.xp * m), bux: Math.round(run.pot.bux * m) };
    const tile = (k, icon, name, sub) => '<button class="item-tile" data-gt-pick="' + k + '" style="flex:1;min-width:0;padding:8px 4px;display:flex;flex-direction:column;align-items:center;gap:3px;">' + icon + '<b style="font-size:12px;">' + name + '</b><div class="muted" style="font-size:10px;">' + sub + '</div></button>';
    const html = '<div class="row" style="justify-content:space-between;"><div><div class="big-title">Round ' + run.round + ' cleared!</div><div class="muted">Field Gauntlet · pick one</div></div>' + closeBtn + '</div>' +
      gauntletPipsHtml(run.round) +
      (run.checkpoint ? '<div class="card" id="gt-checkpoint" style="padding:8px 12px;background:#ECFDF5;border-color:#86EFAC;font-size:12px;font-weight:800;color:#166534;">🏦 Checkpoint! Half the pot is banked: ' + gtPotTxt(run.checkpoint) + '</div>' : '') +
      '<div class="card" style="padding:8px 12px;font-size:12.5px;font-weight:900;text-align:center;">Pot: ' + gtPotTxt(run.pot) + '</div>' +
      '<div class="row" id="gt-pick" style="gap:8px;">' +
        tile('glue', itemIcon('glue', 40), esc(D.ITEMS.glue.name), '+1 to your bag') +
        tile('lipo', itemIcon('lipo', 40), esc(D.ITEMS.lipo.name), '+1 to your bag') +
        tile('pot', '<span style="font-size:32px;line-height:40px;">💰</span>', 'Bigger Pot', '+' + Math.round((m - 1) * 100) + '% → ' + fmt(grown.xp) + ' XP') +
      '</div>' + gauntletTeamHtml();
    const el = openLayer(html, { sheet: true });
    el.id = 'gauntlet-pick';
    wireClose(el);
    el.querySelectorAll('[data-gt-pick]').forEach(b => { b.onclick = () => { if (gauntletPick(b.getAttribute('data-gt-pick'))) { closeLayerEl(el); openGauntletCash(); } }; });
    return el;
  }
  function openGauntletCash() {
    const run = gauntletState().run;
    if (!run) return null;
    const n = gauntletRounds(), next = run.round + 1;
    const pickTxt = run.picked === 'pot' ? 'Pot grew!' : run.picked ? '+1 ' + esc(D.ITEMS[run.picked].name) + ' in your bag' : '';
    const html = '<div class="row" style="justify-content:space-between;"><div><div class="big-title">Cash out or keep going?</div><div class="muted">Field Gauntlet · ' + run.round + ' of ' + n + ' cleared' + (pickTxt ? ' · ' + pickTxt : '') + '</div></div>' + closeBtn + '</div>' +
      gauntletPipsHtml(run.round) +
      '<div class="card" style="padding:10px 12px;text-align:center;gap:2px;"><div class="muted" style="font-size:10.5px;font-weight:900;text-transform:uppercase;">Unbanked pot</div><div id="gt-pot" style="font-size:16px;font-weight:900;">' + gtPotTxt(run.pot) + '</div>' +
        (run.banked.xp || run.banked.bux ? '<div class="muted" style="font-size:10.5px;">Already banked: ' + gtPotTxt(run.banked) + '</div>' : '') + '</div>' +
      gauntletTeamHtml() +
      '<button class="btn-primary btn-coral" id="gt-next">⚔️ Keep going · ' + (next >= n ? 'Field Champion' : 'Round ' + next) + '</button>' +
      '<button class="btn-primary" id="gt-cash">🏦 Cash out · bank the pot</button>' +
      '<div class="muted" style="text-align:center;font-size:10.5px;">Lose the next fight and the unbanked pot is gone.</div>';
    const el = openLayer(html, { sheet: true });
    el.id = 'gauntlet-cash';
    wireClose(el);
    $('#gt-next', el).onclick = () => { gauntletContinue(); };
    $('#gt-cash', el).onclick = () => {
      const paid = gauntletCashOut();
      if (!paid) return;
      closeLayerEl(el);
      playSfx('buy');
      toast('🏦 Cashed out: +' + fmt(paid.xp) + ' XP · +$H ' + fmt(paid.bux), 'good', 'gauntlet-cash');
    };
    return el;
  }
  function openGauntletClear(r) {
    const o = GT().outfit || {};
    const itemTiles = Object.entries(r.items).map(([k, q]) => '<span class="reward-icon-chip' + (k === r.rare ? ' rare-drop' : '') + '">' + itemIcon(k, 16) + ' +' + q + ' ' + esc(D.ITEMS[k].name) + (q > 1 && k === 'props' ? 's' : '') + '</span>').join('');
    const html = header('🏆', 'Gauntlet Cleared!', 'Field Gauntlet · all 5 rounds', '', 'linear-gradient(135deg,#F59E0B,#16A34A)') +
      '<div class="screen-pad" id="gauntlet-clear" style="gap:12px;">' +
        gauntletPipsHtml(gauntletRounds()) +
        '<div class="card" style="padding:12px;text-align:center;gap:6px;"><div style="font-size:18px;font-weight:900;">You beat the Field Champion!</div>' +
          '<div class="compact-rewards" style="justify-content:center;"><span class="reward-icon-chip">⭐ +' + fmt(r.paid.xp) + ' XP</span><span class="reward-icon-chip bux">🪙 +$H ' + fmt(r.paid.bux) + '</span>' + itemTiles + '</div>' +
          (r.banked && (r.banked.xp || r.banked.bux) ? '<div class="muted" style="font-size:10.5px;">Banked earlier this run: ' + gtPotTxt(r.banked) + '</div>' : '') +
          (r.rare ? '<div style="font-size:12px;font-weight:900;color:#B45309;">✨ RARE DROP! ' + esc(D.ITEMS[r.rare].name) + '</div>' : '') +
        '</div>' +
        (r.outfit ? '<div class="card" style="padding:10px 12px;border-color:#F59E0B;background:#FFFBEB;font-size:12.5px;font-weight:900;">👕 First clear! Unlocked: ' + esc(o.name || '') + '</div>' : '') +
        '<div class="win-bottom-wrap" style="margin-top:auto;"><button class="btn-primary" style="width:100%;" id="gt-done">Continue</button></div>' +
      '</div>';
    const el = openLayer(html, { bags: true });
    el.id = 'gauntlet-clear-screen';
    $('#gt-done', el).onclick = () => closeLayerEl(el);
    return el;
  }
  function openBattleGround(s) {
    const cooling = spotCooling(s);
    const html = `<div class="row" style="justify-content:space-between;"><div><div class="big-title">${esc(s.label)}</div>
        <div class="muted">Battle Ground · Tier ${s.tier} · ${esc(spotSubLabel(s, 'Local Park'))}${esc(spotDistSuffix(s))}</div></div>${closeBtn}</div>
      <div class="spot-hero"><canvas data-draw="mappin" data-kind="battle" width="160" height="200" style="width:80px;height:100px"></canvas></div>
      <button class="btn-primary btn-coral" id="bg-duel" ${cooling ? 'disabled' : ''}>⚔️ NPC Duel ${cooling ? '· cooling down' : '· free'}</button>
      <div class="muted" style="text-align:center;font-size:10.5px;">Fight a local pilot. Gym leaders have their own spots.</div>
      <button class="btn-primary btn-sky" id="bg-gauntlet">🏁 Field Gauntlet${gauntletState().run ? ' · continue run' : ` · ${Number(GT().entryCost) || 1} ${esc(D.ITEMS[GT().entryItem || 'props'].name)}`}</button>`;
    const el = openLayer(html, { sheet: true });
    wireClose(el);
    $('#bg-gauntlet', el).onclick = () => { closeTop(); openGauntlet(s); };   // Field Gauntlet (pt898u)
    $('#bg-duel', el).onclick = () => {
      if (!canFight()) return;
      closeTop();
      const lvl = clamp(save.level + randInt(1, 2), 1, D.MAX_LEVEL);
      const { parkPilot, m } = parkDuelPick(s);
      const enemy = monEnemy(m, lvl, 1.12 * (1 + 0.08 * (s.tier - 1)), null, { rarity: 'rare', sex: hash32(s.id + 'sex') % 2 ? 'f' : 'm' });
      beginFight({ type: 'park', spot: s, tier: s.tier, pilot: parkPilot, title: `${s.label}`, subtitle: `Tier ${s.tier} · NPC Duel`, enemy });
    };
  }
  // Community Field duel: pilot + drone for this field and 10-min window
  function parkDuelPick(s, bucket = bucketNow()) {
    const pool = MON.filter(m => !m.starter && (m.rarity === 'uncommon' || m.rarity === 'rare'));
    const parkPilot = D.PILOTS[hash32(s.id + 'pilot' + bucket) % D.PILOTS.length];
    // pt298u: pilots with a signature team (Windchill) duel with one of their own species
    const sig = pilotSignature(parkPilot);
    const sigTeam = sig ? (sig.team || []).map(monByNum).filter(Boolean) : [];
    const duelKey = s.id + 'duel' + bucket;
    // NWC-EVENT (KEEP: swapNwcOnly call, NPC duel)
    let m = swapNwcOnly(sigTeam.length ? sigTeam[hash32(duelKey) % sigTeam.length] : pool[hash32(duelKey) % pool.length], pool, duelKey);
    if (!sigTeam.length) m = regionRareSwap(m, duelKey);
    return { parkPilot, m };
  }
  function buildBossSquad(leader, s) {
    const teamLvls = teamDrones().map(d => Number(d.lvl) || save.level || 1);
    const maxPlayerLvl = Math.max(save.level || 1, ...teamLvls);
    const baseLvl = clamp(maxPlayerLvl + 3 + Math.min(2, (s && s.tier) || 1), 1, D.MAX_LEVEL);
    const rarePool = MON.filter(m => !m.starter && m.rarity === 'rare');
    const epicPool = MON.filter(m => !m.starter && m.rarity === 'epic');
    const h = hash32(leader.id + '|' + ((s && s.id) || 'gym'));
    let m0 = rarePool[h % rarePool.length] || MON[0];
    let m1 = epicPool[(h + 3) % epicPool.length] || rarePool[(h + 5) % rarePool.length] || MON[1];
    if (m1.num === m0.num) m1 = epicPool[(h + 4) % epicPool.length] || MON[2];
    let m2 = epicPool[(h + 7) % epicPool.length] || MON[3];
    if (m2.num === m0.num || m2.num === m1.num) m2 = epicPool.find(x => x.num !== m0.num && x.num !== m1.num) || m2;
    // Bleedwing (#101) is rare, so the first squad slot could land on it. Swap it out without moving any other slot.
    // NWC-EVENT (KEEP: swapNwcOnly call, gym squad slot 0)
    m0 = swapNwcOnly(m0, rarePool, leader.id + '|' + ((s && s.id) || 'gym') + '|m0');
    // Region drone: in the USA / Canada the first (rare) squad slot is that country's region drone about as often as any other rare.
    m0 = regionRareSwap(m0, leader.id + '|' + ((s && s.id) || 'gym') + '|m0');
    // t277: bosses with a signature `team` always field the same three species (none use it since pt298u)
    if (Array.isArray(leader.team) && leader.team.length === 3) {
      const fixed = leader.team.map(n => MON.find(x => x.num === n));
      if (fixed.every(Boolean)) { m0 = fixed[0]; m1 = fixed[1]; m2 = fixed[2]; }
    }
    const buff = Number(leader.teamBuff) || 1;
    const specs = [
      { m: m0, lvl: clamp(baseLvl - 1, 1, D.MAX_LEVEL), mult: { hp: 1.55 * buff, dmg: 1.15 * buff, def: 1.15 * buff }, rarity: 'rare', evolved: false },
      { m: m1, lvl: baseLvl, mult: { hp: 1.80 * buff, dmg: 1.22 * buff, def: 1.20 * buff }, rarity: 'epic', evolved: false },
      { m: m2, lvl: clamp(baseLvl + 2, 1, D.MAX_LEVEL), mult: { hp: 2.20 * buff, dmg: 1.32 * buff, def: 1.28 * buff }, rarity: 'epic', evolved: true }
    ];
    const xmasNums = new Set(leader.teamXmas || []);
    return specs.map((sp, i) => {
      const sex = hash32(leader.id + 'sex' + i) % 2 ? 'f' : 'm';
      const evoName = sp.evolved && evoOf(sp.m.num) ? evoOf(sp.m.num).name : sp.m.name;
      const en = monEnemy(sp.m, sp.lvl, 1.15 + 0.05 * ((s && s.tier) || 1), sp.mult, {
        name: `${leader.name}'s ${evoName}`,
        rarity: sp.rarity,
        sex, evolved: sp.evolved, evoBoost: false,
        xmasVariant: xmasNums.has(sp.m.num) && isXmasSpecies(sp.m.num)
      });
      en.speciesName = evoName;
      en.evolved = sp.evolved && !!evoOf(sp.m.num);   // never mark a species with no evo form as evolved
      en.moves = movesFor(en);
      return en;
    });
  }
    let gymScreenSpot = null;
  const GYM_BOSS_PROP_COST = 3;   // big gym battle (Gym Boss) entry cost: 3 Spare Props (Prop Sets)
  function openGym(s, opts = {}) {
    const leader = (opts && opts.leaderId && D.LEADERS.find(l => l.id === opts.leaderId)) || gymLeaderFor(s);
    const partner = duoPartnerOf(leader);
    s.leader = leader.id;
    markLeaderMet(leader); if (partner) markLeaderMet(partner);
    const rewardLeader = (partner && save.badges[leader.id] && !save.badges[partner.id]) ? partner : leader;
    const won = partner ? (!!save.badges[leader.id] && !!save.badges[partner.id]) : !!save.badges[leader.id];
    // MULTIPROPS: once the first reward is owned, the gym screen previews the second one until that is owned too
    const previewCos = (rewardLeader.cosmetic2 && save.badges[rewardLeader.id] && save.cosmetics.includes(rewardLeader.cosmetic) && !save.cosmetics.includes(rewardLeader.cosmetic2)) ? rewardLeader.cosmetic2 : rewardLeader.cosmetic;
    const bossName = partner ? (leader.duoName || `${leader.name} & ${partner.name}`) : leader.name;
    const bossShort = partner ? 'Team Infinity Loops' : leader.name;
    const bossTitle = partner ? (leader.duoTitle || 'Team Infinity Loops Duo') : leader.title;
    const bossCoolMs = () => gymCooldownLeftMs(s);
    const respawning = bossCoolMs() > 0; // CA-17: defeated gym shows the respawn silhouette + countdown
    const bossSquad = buildBossSquad(leader, s);
    const bossAce = bossSquad[bossSquad.length - 1];
    const bossMonUrl = monSrc(bossAce.mon, bossAce.sex, false, bossAce.evolved, bossAce.xmasVariant);
    if (S.monImage) bossSquad.forEach(b => S.monImage(monSrc(b.mon, b.sex, false, b.evolved, b.xmasVariant)));
    const spinKey = s.id + ':spin';
    const cooling = () => (save.spinCooldowns[spinKey] || 0) > Date.now();
    const leftMin = () => Math.ceil(Math.max(0, (save.spinCooldowns[spinKey] || 0) - Date.now()) / 60000);
    const gymBusts = partner
      ? `<span class="gym-duo-busts"><canvas data-draw="leader" data-id="${leader.id}" width="96" height="96" style="width:48px;height:48px;border-radius:50%;border:2px solid #F59E0B;"></canvas><canvas data-draw="leader" data-id="${partner.id}" width="96" height="96" style="width:48px;height:48px;border-radius:50%;border:2px solid #F59E0B;"></canvas></span>`
      : `<canvas data-draw="leader" data-id="${leader.id}" width="112" height="112" style="width:56px;height:56px;border-radius:50%;border:2px solid #F59E0B;flex-shrink:0"></canvas>`;
    const html = `${header('🏆', s.label || 'Community Gym', `Tier ${s.tier} Gym · ${spotSubLabel(s, 'Community Gym')}${spotDistSuffix(s)}`, `<span class="soft-chip" style="background:#FEF3C7;color:#92400E;">Props ×${save.items.props}</span>`, 'linear-gradient(135deg,#7C3AED,#0EA5E9)')}
      <div class="screen-pad" style="gap:10px;">
        <div class="gym-scene-wrap">
          ${respawning
            ? `<canvas id="gym-scene-cvs" class="gym-respawn-scene" data-draw="gymscene" data-spin="1" data-leader="__respawn" width="720" height="400"></canvas>`
            : `<canvas id="gym-scene-cvs" data-draw="gymscene" data-spin="1" data-leader="${leader.id}" ${partner ? `data-partner="${partner.id}"` : ''} data-mon="${esc(bossMonUrl)}"${isGrounded(bossAce) ? ' data-grounded="1"' : ''} width="720" height="400"></canvas>`}
        </div>
        ${respawning ? `<div class="card gym-respawn-card" id="gym-respawn-card">
          <div class="gym-respawn-label">New Boss Approaching In:</div>
          <div class="gym-respawn-timer" id="gym-respawn-timer">${formatCooldownPill(bossCoolMs())}</div>
        </div>` : `<div class="card row" style="gap:10px;">
          ${gymBusts}
          <div class="grow">
            <div style="font-size:15px;font-weight:900;">${esc(bossName)}</div>
            <div class="muted">${esc(bossTitle)} · 3-Drone Squad (Lv.${bossSquad[0].lvl}–${bossAce.lvl})</div>
            <div class="muted" style="font-size:10.5px;margin-top:1px;">${bossSquad.map(b => esc(b.speciesName)).join(' · ')}</div>
            <div style="font-size:11px;font-weight:800;color:${won ? '#15803D' : '#64748B'};margin-top:3px;display:flex;align-items:center;flex-wrap:wrap;gap:2px;"><span>${won ? '★ ' : '🔒 '}${esc(rewardLeader.badge)} ·</span>${cosmeticIconHtml(previewCos, 22)}<span>${esc(previewCos)}</span></div>
          </div>
        </div>
        <button class="btn-primary btn-sky" id="bg-boss">🏆 Challenge ${esc(bossShort)} · Costs ${GYM_BOSS_PROP_COST} Spare Props (you have ${save.items.props})</button>`}
        <div class="gym-spin-card" id="gym-propstop">
          <div class="gym-mini-disc ${cooling() ? 'cooling' : ''}" id="gym-spin-disc"><img class="gym-ps-logo" src="img/locations/propstop-spin.webp" alt="Prop-Stop" draggable="false"></div>
          <div class="grow">
            <div class="gym-ps-title">Gym Prop-Stop</div>
            <div class="muted gym-ps-msg" id="gym-spin-msg">${cooling() ? `Cooling down · ${leftMin()} min` : 'Tap or spin for items & +20 XP'}</div>
          </div>
          <button class="use-btn gym-spin-btn${cooling() ? ' cooling' : ''}" id="gym-spin-btn" ${cooling() ? 'disabled aria-label="Prop-Stop cooling down"' : ''}>${cooling() ? GYM_SPIN_COOL_HTML : 'Spin'}</button>
        </div>
        <div class="muted" style="text-align:center;font-size:10.5px;">New Gym Leader every 2 hours · beat them to unlock their badge &amp; outfit!</div>
        <button class="btn-ghost" data-close>← Leave Gym</button>
      </div>`;
    let gymCdTimer = null;
    gymScreenSpot = s;
    const el = openLayer(html, { bags: true, onClose: () => { if (gymScreenSpot === s) gymScreenSpot = null; if (gymCdTimer) { clearInterval(gymCdTimer); gymCdTimer = null; } } });
    wireClose(el);
    ensureSpinLoop();
    const syncBossBtn = () => {
      if (respawning) {
        // same clock + formatter as the overworld gym-cd-pill
        const ms = bossCoolMs();
        const tEl = $('#gym-respawn-timer', el);
        if (tEl) tEl.textContent = formatCooldownPill(ms);
        if (ms <= 0 && stack.length && stack[stack.length - 1].el === el) { closeLayerEl(el); openGym(s); }
        return;
      }
      const btn = $('#bg-boss', el);
      if (!btn) return;
      const ms = bossCoolMs();
      btn.disabled = ms > 0;
      btn.textContent = ms > 0
        ? `⏳ Gym Closed · ${formatCooldownPill(ms)}`
        : `🏆 Challenge ${bossShort} · Costs ${GYM_BOSS_PROP_COST} Spare Props (you have ${save.items.props})`;
    };
    const syncGymSpin = () => {
      const sb = $('#gym-spin-btn', el);
      if (!sb) return;
      const cool = cooling();
      if (sb.classList.contains('cooling') !== cool) {
        setGymSpinBtn(sb, cool);
        const disc = $('#gym-spin-disc', el), msg = $('#gym-spin-msg', el);
        if (disc && !cool) disc.classList.remove('cooling');
        if (msg && !cool) msg.textContent = 'Tap or spin for items & +20 XP';
      }
    };
    gymCdTimer = setInterval(() => { syncBossBtn(); syncGymSpin(); }, 1000);
    const doGymSpin = () => {
      if (cooling()) { toast(`Cooling down (${leftMin()} min)`, 'warn'); return; }
      const keys = rollPropStopHaul(rollSpinCount());
      const got = {}; keys.forEach(k => got[k] = (got[k] || 0) + 1);
      const bux = rand() < 0.25 ? randInt(8, 18) : 0;
      save.spinCooldowns[spinKey] = Date.now() + D.SPIN_COOLDOWN_MS;
      save.journal.spins++;
      dailyNote('spin');
      if (bux) save.bux += bux;
      awardItems(got);
      gainXp(20);
      persist(); updateHud();
      playSfx('buy');
      const disc = $('#gym-spin-disc', el), btn = $('#gym-spin-btn', el), msg = $('#gym-spin-msg', el);
      if (disc) {
        disc.classList.add('spin-anim');
        setTimeout(() => { disc.classList.remove('spin-anim'); disc.classList.add('cooling'); }, 900);
      }
      if (btn) setGymSpinBtn(btn, true);
      const summary = Object.entries(got).map(([k, q]) => `${q}× ${D.ITEMS[k].name}`).join(', ');
      if (msg) msg.textContent = `+20 XP${bux ? ` · +$H ${bux}` : ''} · ${summary}`;
      toast(`Gym Prop-Stop: ${summary} (+20 XP)`, 'good');
    };
    const spinBtn = $('#gym-spin-btn', el);
    const spinDisc = $('#gym-spin-disc', el);
    if (spinBtn) spinBtn.onclick = doGymSpin;
    if (spinDisc) spinDisc.onclick = doGymSpin;
    if ($('#bg-boss', el)) $('#bg-boss', el).onclick = () => {
      if (bossCoolMs() > 0) { toast(`Gym closed for ${formatCooldownPill(bossCoolMs())}`, 'warn'); return; }
      if ((save.items.props || 0) < GYM_BOSS_PROP_COST) { toast(`You need ${GYM_BOSS_PROP_COST} Spare Props to start a boss fight (you have ${save.items.props || 0})`, 'warn'); return; }
      if (!canFight()) return;
      save.items.props -= GYM_BOSS_PROP_COST;
      persist();
      closeTop();
      const freshSquad = buildBossSquad(leader, s);
      markLeaderMet(leader, true); if (partner) markLeaderMet(partner, true);
      beginFight({ type: 'boss', spot: s, tier: s.tier, leaderId: leader.id, partnerId: partner ? partner.id : null, pilot: bossName, title: `Tier ${s.tier} Boss Battle!`, subtitle: `${bossName} · ${bossTitle}`, enemyTeam: freshSquad, enemyIdx: 0, enemy: freshSquad[0], bossStunCount: 0 });
    };
  }

  // t477u: the Gym Prop-Stop Spin button turns grey and shows the Prop-Stop logo while it cools down
  // (same grey look as the cooling Prop-Stop disc).
  const GYM_SPIN_COOL_HTML = '<img class="gym-spin-btn-logo" src="img/locations/propstop-spin.webp" alt="" draggable="false">';
  function setGymSpinBtn(btn, cool) {
    if (!btn) return;
    btn.disabled = !!cool;
    btn.classList.toggle('cooling', !!cool);
    if (cool) { btn.innerHTML = GYM_SPIN_COOL_HTML; btn.setAttribute('aria-label', 'Prop-Stop cooling down'); }
    else { btn.textContent = 'Spin'; btn.removeAttribute('aria-label'); }
  }
  // ------------------------------------------------------------------ prop-stop
  let propFling = null;
  function openPropStop(s) {
    const cooling = () => (save.spinCooldowns[s.id] || 0) > Date.now();
    const leftMin = () => Math.ceil(Math.max(0, (save.spinCooldowns[s.id] || 0) - Date.now()) / 60000);
    const html = `<div class="row" style="justify-content:space-between;"><div><div class="big-title">${esc(s.label)}</div><div class="muted">Prop-Stop · ${esc(spotSubLabel(s, 'Public Spot'))}${esc(spotDistSuffix(s))}</div></div>${closeBtn}</div>
      <div class="propstop-stage"><div style="font-size:18px;font-weight:900;">Swipe the prop!</div>
        <div class="spinner-disc swipe-disc ${cooling() ? 'cooling' : ''}" id="ps-disc"><div id="ps-prop" class="ps-prop"><img src="img/locations/propstop-spin.webp" alt="Prop-Stop" draggable="false" /></div><div class="swipe-hint" id="ps-hint">👆 ⟳</div></div>
        <div id="ps-result" class="ps-result">${cooling() ? `Cooling down · ${leftMin()} min` : 'Flick your finger across the prop'}</div></div>`;
    let finishTimer1 = 0, finishTimer2 = 0, autoCloseTimer = 0;
    const el = openLayer(html, { sheet: true, onClose: () => {
      if (st.raf) { cancelAnimationFrame(st.raf); st.raf = 0; }
      if (finishTimer1) { clearTimeout(finishTimer1); finishTimer1 = 0; }
      if (finishTimer2) { clearTimeout(finishTimer2); finishTimer2 = 0; }
      if (autoCloseTimer) { clearTimeout(autoCloseTimer); autoCloseTimer = 0; }
      propFling = null;
      if (!st.rewarded && st.armed && st.plan) {
        st.done = true;
        st.rewarded = true;
        const rect = disc ? disc.getBoundingClientRect() : null;
        while (bubbles.length < st.plan.keys.length) popBubble(bubbles.length, rect);
        popXpBubble(rect);
        const r = settleHaul();
        const col = $('#orbs'), cr = col ? col.getBoundingClientRect() : null, base = col ? col.children.length : 0;
        const k = SLOWMO;
        if (cr && bubbles.length) {
          bubbles.forEach((b, i) => {
            const br = b.getBoundingClientRect();
            const tx = cr.left - 3 - br.left, ty = cr.top - 3 + (base + i) * 63 - br.top;
            b.classList.add('flying');
            b.animate([
              { transform: 'translate(0,0) scale(1)' },
              { transform: `translate(${tx * 0.5}px,${ty * 0.5 - 30}px) scale(1.12)`, offset: 0.45 },
              { transform: `translate(${tx}px,${ty}px) scale(1)` }
            ], { duration: 280 * k, delay: i * 18 * k, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'forwards' });
          });
          setTimeout(() => bubbles.forEach(b => b.remove()), (290 + Math.max(0, bubbles.length - 1) * 18) * k);
        } else {
          bubbles.forEach(b => b.remove());
        }
        awardItems(r.got, true);
        gainXp(20);
        if (r.bux) toast(`Prop-Stop: +20 XP · +$H ${r.bux}`, 'good');
      } else {
        bubbles.forEach(b => b.remove());
        xpBubbles.forEach(b => b.remove());
      }
    } });
    wireClose(el);
    const disc = $('#ps-disc', el), prop = $('#ps-prop', el), out = $('#ps-result', el);
    const st = { angle: 0, w: 0, drag: null, raf: 0, last: 0, spun: 0, armed: false, done: false, rewarded: false, plan: null, spinT: 0, xpPopped: false };
    // v0.4: the haul is rolled when the swipe lands; one bubble pops out per item, evenly spaced over the spin.
    const bubbles = [], xpBubbles = [];
    const planHaul = () => {
      const keys = rollPropStopHaul(rollSpinCount());
      const T = Math.log(0.012 / Math.max(0.013, Math.abs(st.w))) / Math.log(0.9965) * (PSLOW ? SLOWMO : 1);
      st.plan = { keys, T, at: keys.map((_, i) => T * (i + 1) / (keys.length + 1)) };
      st.spinT = 0;
    };
    const popXpBubble = (rectOverride) => {
      if (st.xpPopped) return;
      st.xpPopped = true;
      const r = rectOverride || disc.getBoundingClientRect();
      const b = document.createElement('div');
      b.className = 'ps-xp-bubble';
      b.textContent = '⭐ +20 XP';
      b.style.left = (r.left + r.width / 2) + 'px';
      b.style.top = (r.top + r.height * 0.28) + 'px';
      b.style.animationDuration = `${1500 * SLOWMO}ms`;
      $('#flyer').appendChild(b);
      xpBubbles.push(b);
      setTimeout(() => b.remove(), 1550 * SLOWMO);
    };
    const popBubble = (i, rectOverride) => {
      popXpBubble(rectOverride);
      const k = st.plan.keys[i], it = D.ITEMS[k], n = st.plan.keys.length;
      const r = rectOverride || disc.getBoundingClientRect(), cxp = r.left + r.width / 2, cyp = r.top + r.height / 2;
      const ang = (-160 + (n === 1 ? 70 : (140 / (n - 1)) * i)) * Math.PI / 180;
      const rad = r.width / 2 + 34;
      const b = document.createElement('div');
      b.className = 'ps-bubble';
      b.style.left = (cxp + Math.cos(ang) * rad - 30) + 'px'; b.style.top = (cyp + Math.sin(ang) * rad * 0.9 - 30) + 'px';
      b.style.setProperty('--fx', `${-Math.cos(ang) * rad}px`); b.style.setProperty('--fy', `${-Math.sin(ang) * rad * 0.9}px`);
      b.style.animationDuration = `${520 * SLOWMO}ms, 2.2s`;
      b.innerHTML = itemIcon(k, 36);
      $('#flyer').appendChild(b); hydrate(b);
      bubbles.push(b);
    };
    const centre = () => { const r = disc.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    const angAt = (x, y) => { const c = centre(); return Math.atan2(y - c.y, x - c.x) * 180 / Math.PI; };
    const render = () => {
      prop.style.transform = `rotate(${st.angle}deg)`;
      prop.style.filter = Math.abs(st.w) > 0.9 ? 'blur(1.5px)' : Math.abs(st.w) > 0.45 ? 'blur(0.6px)' : 'none';
    };
    const loop = (t) => {
      const dt = Math.min(48, t - (st.last || t)); st.last = t;
      if (!st.drag) {
        st.angle += st.w * dt; st.spun += Math.abs(st.w * dt);
        if (st.plan) { st.spinT += dt; while (bubbles.length < st.plan.keys.length && st.spinT >= st.plan.at[bubbles.length]) popBubble(bubbles.length); }
        st.w *= Math.pow(0.9965, dt * (PSLOW ? 1 / SLOWMO : 1));
        if (Math.abs(st.w) < 0.012) {
          st.w = 0; render(); st.raf = 0; st.last = 0;
          if (st.armed && !st.done) finish();
          return;
        }
      }
      render();
      st.raf = requestAnimationFrame(loop);
    };
    const kick = () => { if (!st.raf) { st.last = 0; st.raf = requestAnimationFrame(loop); } };
    const fling = (w) => {
      st.w = clamp(w, -2.6, 2.6);
      if (Math.abs(st.w) > 0.22 && !st.done) {
        if (cooling()) out.textContent = `Cooling down · ${leftMin()} min`;
        else {
          if (!st.armed) planHaul();
          st.armed = true;
          out.textContent = '';
          disc.classList.add('cooling');
        }
      } else if (!st.done && !cooling()) out.textContent = 'Swipe faster!';
      $('#ps-hint', el).style.opacity = 0;
      kick();
    };
    propFling = fling;
    disc.addEventListener('pointerdown', e => {
      disc.setPointerCapture(e.pointerId);
      st.drag = { a: angAt(e.clientX, e.clientY), t: performance.now(), samples: [] };
      st.w = 0;
    });
    disc.addEventListener('pointermove', e => {
      if (!st.drag) return;
      const a = angAt(e.clientX, e.clientY), now = performance.now();
      let d = a - st.drag.a; if (d > 180) d -= 360; if (d < -180) d += 360;
      st.angle += d; st.drag.a = a;
      st.drag.samples.push({ d, dt: Math.max(1, now - st.drag.t) }); st.drag.t = now;
      if (st.drag.samples.length > 5) st.drag.samples.shift();
      render();
    });
    const up = (e) => {
      if (e && e.pointerId != null) { try { if (disc.hasPointerCapture(e.pointerId)) disc.releasePointerCapture(e.pointerId); } catch (_) {} }
      if (!st.drag) return;
      const sm = st.drag.samples; st.drag = null;
      const w = sm.length ? sm.reduce((a, x) => a + x.d, 0) / sm.reduce((a, x) => a + x.dt, 0) : 0;
      fling(w);
    };
    disc.addEventListener('pointerup', up); disc.addEventListener('pointercancel', up); disc.addEventListener('lostpointercapture', up);
    // Tap anywhere on the Prop-Stop sheet once armed (swipe landed) to close immediately
    const sheetEl = $('.sheet', el);
    if (sheetEl) {
      let quickPt = null;
      sheetEl.addEventListener('pointerdown', e => {
        if (!st.armed || e.target.closest('[data-close]')) { quickPt = null; return; }
        if (e.target.closest('#ps-disc') && !st.done) { quickPt = null; return; }
        quickPt = { id: e.pointerId, x: e.clientX, y: e.clientY };
      });
      sheetEl.addEventListener('pointerup', e => {
        if (!quickPt || e.pointerId !== quickPt.id) return;
        const dist = Math.hypot(e.clientX - quickPt.x, e.clientY - quickPt.y);
        quickPt = null;
        if (dist <= 28 && st.armed) { e.preventDefault(); closeLayerEl(el); }
      });
    }
    function settleHaul() {
      const keys = st.plan ? st.plan.keys : [];
      const got = {};
      keys.forEach(k => { got[k] = (got[k] || 0) + 1; });
      const bux = rand() < 0.30 ? randInt(8, 18) : 0;
      save.bux += bux;
      save.spinCooldowns[s.id] = Date.now() + D.SPIN_COOLDOWN_MS;
      save.journal.spins++;
      dailyNote('spin');
      persist(); renderSpots();
      return { keys, got, bux };
    }
    function finish() {
      st.done = true;
      const keys = st.plan ? st.plan.keys : [];
      while (bubbles.length < keys.length) popBubble(bubbles.length);
      popXpBubble();
      const { got, bux } = settleHaul();
      if (!st.rewarded) {
        st.rewarded = true;
        awardItems(got, true);
        gainXp(20);
      }
      disc.classList.add('cooling');
      out.textContent = bux ? `+20 XP · +$H ${bux}` : '+20 XP';
      // visual bubbles fly over to the orb stack, never blocking or delaying close
      const col = $('#orbs'), cr = col ? col.getBoundingClientRect() : null, base = col ? col.children.length : 0;
      const k = SLOWMO;
      finishTimer1 = setTimeout(() => {
        if (!el.isConnected || !cr) { bubbles.forEach(b => b.remove()); return; }
        bubbles.forEach((b, i) => {
          const r = b.getBoundingClientRect();
          const tx = cr.left - 3 - r.left, ty = cr.top - 3 + (base + i) * 63 - r.top;
          b.classList.add('flying');
          b.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${tx * 0.5}px,${ty * 0.5 - 40}px) scale(1.15)`, offset: 0.45 }, { transform: `translate(${tx}px,${ty}px) scale(1)` }],
            { duration: 700 * k, delay: i * 110 * k, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'forwards' });
        });
        finishTimer2 = setTimeout(() => {
          bubbles.forEach(b => b.remove());
        }, (700 + Math.max(0, bubbles.length - 1) * 110) * k + 20);
      }, 280 * k);
      autoCloseTimer = setTimeout(() => {
        if (el.isConnected) closeLayerEl(el);
      }, (1150 + Math.max(0, bubbles.length - 1) * 110) * k);
    }
  }

  // ------------------------------------------------------------------ clothing store
  const SHOP_WINDOW_MS = 3 * 3600 * 1000;
  const isClothOwned = (slot, id) => {
    if (D.CLOTHES_DEFAULTS && D.CLOTHES_DEFAULTS.includes(`${slot}:${id}`)) return true;
    return Array.isArray(save.ownedClothes) && save.ownedClothes.includes(`${slot}:${id}`);
  };
  // CA-17: every store has a deterministic specialty + its own carried subset of the catalog,
  // so neighbouring stores stock different things. Each 3h window rotates within that subset.
  const STORE_PROFILES = [
    { id: 'street',  name: 'Streetwear Shop',    mix: { top: 3, bottom: 2, shoe: 1, acc: 1 } },
    { id: 'sneaker', name: 'Sneaker Spot',       mix: { shoe: 3, bottom: 2, top: 1, hat: 1 } },
    { id: 'shades',  name: 'Hats & Shades',      mix: { hat: 3, eyewear: 3, acc: 1 } },
    { id: 'outfit',  name: 'Pilot Outfitters',   mix: { top: 2, bottom: 2, shoe: 1, hat: 1, eyewear: 1 } },
    { id: 'gear',    name: 'Gear & Accessories', mix: { acc: 3, eyewear: 2, hat: 1, top: 1 } }
  ];
  function storeProfile(s) { return STORE_PROFILES[hash32(String(s.id) + '|store-profile') % STORE_PROFILES.length]; }
  function storeCarried(s) {
    const cat = D.CLOTHES_CATALOG || [];
    const bySlot = {};
    // NWC-EVENT (KEEP: item.nwc keeps event clothes out of every regular store forever; they only came from raid drops and the pop-up shop)
    for (const item of cat) { if (item.merch || item.xmas || item.nwc || item.cosmic || item.reward || gen2ItemLocked(item) || isNewCloth(item)) continue; (bySlot[item.slot] = bySlot[item.slot] || []).push(item); }   // Northeast Whoop Champs items are sold only in the event pop-up shop; NEW CLOTHING is added on top (newClothStock) so existing stock is unchanged
    const out = {};
    for (const sl of Object.keys(bySlot)) {
      const list = bySlot[sl].slice().sort((a, b) => (hash32(s.id + '|carry|' + a.key) - hash32(s.id + '|carry|' + b.key)) || a.key.localeCompare(b.key));
      out[sl] = list.slice(0, Math.max(1, Math.ceil(list.length * 0.67)));
    }
    return out;
  }
  // NEW CLOTHING (pt737u): the new store items are stocked ON TOP of a store's normal stock, never instead of an existing
  // item, so every existing item keeps exactly the stores and days it had. A new item is carried by ~2/3 of the regular
  // stores whose profile sells its slot, and each carrying store stocks it on ~1/2 of days (store id + local date).
  const isNewCloth = item => !!(window.WS_PLAYER && Array.isArray(WS_PLAYER.NEW_CLOTHING) && WS_PLAYER.NEW_CLOTHING.some(n => n.slot === item.slot && n.id === item.id));
  function newClothStock(s, winId, profile) {
    const out = [];
    for (const it of (D.CLOTHES_CATALOG || [])) {
      if (!isNewCloth(it) || it.merch || gen2ItemLocked(it) || !(profile.mix[it.slot] > 0)) continue;   // GEN2-LOCK
      if (hash32(s.id + '|newcarry|' + it.key) % 3 === 0) continue;
      if (hash32(s.id + '|' + winId + '|newstock|' + it.key) % 2 === 0) continue;
      out.push(it);
    }
    return out;
  }
  // Fix E: stock is seeded by store id + the pilot's local date and only changes at local midnight (was every 3 hours).
  function shopInventory(s, now = Date.now()) {
    // NWC-EVENT (REMOVE-CLAUSE: the pop-up shop's stock)
    if (window.NWC && NWC.isEventShop(s)) return NWC.shopInventory(s, now);
    const day = new Date(now);
    const winId = params.get('storeday') ? storeDayId() : localDateKey(day);
    const midnight = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1, 0, 0, 0, 0).getTime();
    const nextInMs = Math.max(1000, midnight - now);
    if (s.kind === 'merch') {  // t239u: merch stores always carry the full (small) Infinity Loops & 90%er line
      const items = (D.CLOTHES_CATALOG || []).filter(x => x.merch && !gen2ItemLocked(x));   // GEN2-LOCK
      const stock = {}; for (const it of items) stock[it.key] = 1;
      return { winId, nextInMs, items, stock, profile: 'merch', profileName: 'Infinity Loops Merch', merch: true };
    }
    const r = rngFrom(`cshop|${s.id}|${winId}`);
    const profile = storeProfile(s);
    const carried = storeCarried(s);
    const picked = [];
    const seen = new Set();
    const pickOne = list => {
      const avail = (list || []).filter(x => !seen.has(x.key));
      if (!avail.length) return;
      const it = avail[Math.floor(r() * avail.length)];
      seen.add(it.key); picked.push(it);
    };
    for (const [sl, n] of Object.entries(profile.mix)) for (let i = 0; i < n; i++) pickOne(carried[sl]);
    // Xmas update I: during the event every clothing store also carries 1 winter style (same all day for that store).
    if (typeof xmasOn === 'function' && xmasOn()) pickOne((D.CLOTHES_CATALOG || []).filter(x => x.xmas && !gen2ItemLocked(x)));
    // GEN 2 COSMIC CLOTHING: every clothing store also carries 1 cosmic item a day, from the slots its profile sells. While Gen 2 is locked every cosmic entry is filtered out, so nothing is picked and the stock is exactly as before.
    pickOne((D.CLOTHES_CATALOG || []).filter(x => x.cosmic && !gen2ItemLocked(x) && profile.mix[x.slot] > 0));
    for (const it of newClothStock(s, winId, profile)) if (!seen.has(it.key)) { seen.add(it.key); picked.push(it); }   // NEW CLOTHING
    const stock = {};
    for (const it of picked) stock[it.key] = 1;
    return { winId, nextInMs, items: picked, stock, profile: profile.id, profileName: profile.name };
  }
  function clothingIconUrl(slot, id) {
    return `img/items/clothing/${slot}_${id}.webp`;
  }
  function cosmeticIconHtml(cosmeticName, size = 20) {
    const P = window.WS_PLAYER;
    const meta = P && P.COSMETIC_TO_LAYER && P.COSMETIC_TO_LAYER[cosmeticName];
    if (!meta) return '👕';
    return `<img src="${clothingIconUrl(meta.slot, meta.id)}" alt="${esc(cosmeticName)}" style="width:${size}px;height:${size}px;vertical-align:middle;border-radius:6px;background:#F1F5F9;border:1px solid #E2E8F0;object-fit:contain;margin-right:4px;flex-shrink:0;">`;
  }
  function formatRestock(ms) {
    const mins = Math.max(1, Math.ceil(ms / 60000));
    const h = Math.floor(mins / 60), m = mins % 60;
    return h ? `${h}h ${m}m` : `${m}m`;
  }
  // ------------------------------------------------------------------ Whoop Casino (pt811u/pt815u)
  // Slot machine: $H 2,500 a spin. ~1 in 8 spins is a drone hit (a real wild-pool drone, no Mythics, 3x the wild odds for
  // Rare / Epic, a flat 1 in 100 shiny chance, IVs 10-15), ~1 in 60 is a GoodBang GiftCard, every other spin pays back a small amount of $H plus
  // a little XP (normal XP path, so Stick Time doubling and level-ups apply). Pity: the 40th spin in a row without an Epic
  // is an Epic, then the count resets (save.casino.sinceEpic). The prize is saved the moment the lever drops; the XP is
  // granted when the reels stop (or when the screen is closed mid-spin). UI/animation: js/casino.js.
  const CASINO_COST = 2500, CASINO_PITY = 40;
  // Multi-set casino: 1 set of 3 rollers $H 2,500 (default), 2 sets / 6 rollers $H 4,500, 3 sets / 9 rollers $H 6,500.
  const CASINO_SET_COST = { 1: 2500, 2: 4500, 3: 6500 };
  const casinoSetsOf = m => (m === 2 || m === 3) ? m : 1;
  const casinoCostOf = m => CASINO_SET_COST[casinoSetsOf(m)];
  const CASINO_ODDS = { drone: 1 / 8, card: 1 / 60 };
  const CASINO_BOOST = 3;
  const CASINO_SHINY = 1 / 100;   // flat shiny chance per casino drone; streak and NWC multipliers do not apply
  // pt845u: new triples, taken out of the small-payout bucket (checked after drone / card, never on a pity spin)
  const CASINO_TRIPLE_ODDS = [['xp3', 1 / 100], ['stack3', 1 / 40], ['coin3', 1 / 100], ['cherry3', 1 / 60]];   // Heads picked proposal A (was 1/150, 1/60, 1/200, 1/100)
  const CASINO_CHERRY_POOL = [{ k: 'lipo', w: 15 }, { k: 'glue', w: 28 }, { k: 'iron', w: 8 }, { k: 'vtx', w: 7 }, { k: 'props', w: 6 }, { k: 'beacon', w: 2.49 }, { k: 'stick', w: 1.5 }, { k: 'sciencewall', w: 1.5 }, { k: 'giftcard', w: 1.5 }, { k: 'karen', w: 1 }];   // Bando loot weights minus Drone Parts
  let casinoUi = null, casinoForceNext = null;
  function casinoSpent() { const v = save.casino && typeof save.casino === 'object' ? Math.floor(Number(save.casino.spent)) : 0; return Number.isFinite(v) && v > 0 ? v : 0; }   // pt831u
  function casinoState() {
    if (!save.casino || typeof save.casino !== 'object') save.casino = { spins: 0, sinceEpic: 0, spent: 0 };
    return save.casino;
  }
  function casinoCanSpin(mult) {
    if ((Number(save.bux) || 0) < casinoCostOf(mult)) return 'bux';
    if (fight && !fight.over) return 'Finish the fight first';
    if (!save.droneBag || !save.droneBag.owned) return 'You must own a Drone Bag';
    if (bagCount() >= save.droneBag.cap && !casinoFullBagPull()) return 'Your Drone Bag is full (' + bagCount() + '/' + save.droneBag.cap + ')';
    return '';
  }
  const casinoFullBagPull = () => !!(D.CASINO && D.CASINO.fullBagPull);   // see data.js CASINO.fullBagPull
  // A real wild-pool drone: the regular species (no starters, no Mythics, no event-only), each weighted like a wild spawn
  // right now (time / weather), Rare and Epic weights x3, gated by pilot level like wild drones. forceEpic: pity.
  function casinoRollDrone(forceEpic, rng = rand) {
    const ctx = getSpawnContext();
    const base = regularSpecies(MON).filter(m => !m.starter && m.rarity !== 'mythic' && m.rarity !== 'legendary');
    const weigh = list => list.map(m => ({ k: m, w: monWorldWeight(m, ctx) * ((m.rarity === 'rare' || m.rarity === 'epic') ? CASINO_BOOST : 1) })).filter(e => e.w > 0);
    let pool = base.filter(m => save.level >= monMinLvl(m));
    if (forceEpic) pool = pool.filter(m => m.rarity === 'epic');
    let entries = weigh(pool);
    if (!entries.length) entries = weigh(forceEpic ? base.filter(m => m.rarity === 'epic') : base.filter(m => m.rarity === 'common'));
    if (!entries.length) entries = (forceEpic ? base.filter(m => m.rarity === 'epic') : base).map(m => ({ k: m, w: 1 }));
    let m = pickWeighted(entries, rng).k;
    if (!forceEpic) m = regionRareSwap(m, 'casino|' + Math.random(), undefined, save.level);
    const shiny = rng() < CASINO_SHINY;
    const sex = rng() < 0.5 ? 'f' : 'm';
    const ivs = [randInt(10, 15, rng), randInt(10, 15, rng), randInt(10, 15, rng)];
    return { mon: m.num, rarity: m.rarity, shiny, sex, ivs };
  }
  function casinoSpin(force, opt) {
    const cost = opt && opt.cost != null ? opt.cost : CASINO_COST;
    const why = opt && opt.skipCheck ? '' : casinoCanSpin();
    if (why) return { blocked: why === 'bux' ? 'Not enough $H (need $H ' + fmt(cost) + ')' : why };
    if (force == null && casinoForceNext && testHooksAllowed()) { force = casinoForceNext; casinoForceNext = null; }
    if (force && !testHooksAllowed()) force = null;
    const st = casinoState();
    save.bux -= cost;
    st.spins++; st.sinceEpic++;
    st.spent = (Math.floor(Number(st.spent)) > 0 ? Math.floor(Number(st.spent)) : 0) + cost;   // pt831u: lifetime $H spent at the casino
    let kind;
    if (force === 'drone' || force === 'epic' || force === 'card' || force === 'h') kind = force === 'epic' ? 'drone' : force;
    else if (st.sinceEpic >= CASINO_PITY) kind = 'drone';
    else {
      const r = rand(); kind = r < CASINO_ODDS.drone ? 'drone' : r < CASINO_ODDS.drone + CASINO_ODDS.card ? 'card' : 'h';
      if (kind === 'h') { let acc = CASINO_ODDS.drone + CASINO_ODDS.card; for (const [k, p] of CASINO_TRIPLE_ODDS) { acc += p; if (r < acc) { kind = k; break; } } }   // pt845u
    }
    const res = { kind, h: 0, xp: 0, xpShown: 0, syms: null, title: '', sub: '', capsule: 'plain', pity: false };
    if (kind === 'drone') {
      const pity = force === 'epic' || (force == null && st.sinceEpic >= CASINO_PITY);
      const dd = casinoRollDrone(pity);
      const now = Date.now();
      const d = makeMonDrone(dd.mon, { id: 'd-casino-' + now.toString(36) + '-' + Math.floor(rand() * 1e6).toString(36), rarity: dd.rarity, sex: dd.sex, shiny: dd.shiny, ivs: dd.ivs, origin: 'Whoop Casino', caughtAt: now, caughtPlace: 'Whoop Casino', shopBought: true });
      { const buyLL = playerGeoLL(); if (buyLL) { d.caughtLat = Math.round(buyLL.lat * 1e4) / 1e4; d.caughtLon = Math.round(buyLL.lon * 1e4) / 1e4; const g = geoCacheGet(d.caughtLat, d.caughtLon); if (g) d.caughtGeo = g; } }   // shop geotag
      setDroneHp(d, droneStats(d).maxHp);
      if (bagCount() >= (Number(save.droneBag.cap) || 0)) {
        // Full bag (only reachable when CASINO.fullBagPull is on): the drone is NOT in the bag, Dex or catch count. It waits in res
        // (pending) until casinoClaim puts it in once there is room, or is lost when the player spins again / leaves. The $H, spin
        // count and pity below are settled right here, exactly as for any other win (one pull = one roll, never re-rolled).
        res.bagFull = true; res.pending = true;
      } else {
        save.drones.push(d);
        geoTagDrone(d);   // city looked up in the background
        markDex(d.mon, true, d.shiny);
        save.journal.catches = (save.journal.catches || 0) + 1;
      }
      if (d.rarity === 'epic') st.sinceEpic = 0;
      res.drone = d; res.pity = pity;
      const sym = d.shiny ? 'shiny' : d.rarity === 'epic' ? 'epic' : d.rarity === 'rare' ? 'rare' : 'drone';
      res.syms = [sym, sym, sym];
      res.capsule = d.shiny ? 'shiny' : d.rarity === 'epic' ? 'epic' : d.rarity === 'rare' ? 'rare' : 'plain';
      res.title = (d.shiny ? '✦ ' : '') + esc(d.name) + '!';
      res.sub = esc(rarityById(d.rarity).label) + (d.shiny ? ' · Shiny' : '');
    } else if (kind === 'card') {
      save.items.giftcard = (save.items.giftcard || 0) + 1;
      res.syms = ['giftcard', 'giftcard', 'giftcard'];
      res.title = 'GoodBang GiftCard!';
    } else if (kind === 'xp3') {   // pt845u: 3 XP stars
      res.xp = 2000;
      res.syms = ['xp', 'xp', 'xp'];
      res.title = '+2,000 XP!';
    } else if (kind === 'stack3' || kind === 'coin3') {   // pt845u: 3 coin stacks = break-even, 3 large coins = profit
      res.h = kind === 'stack3' ? 2500 : 5000;
      save.bux += res.h;
      const cs = kind === 'stack3' ? 'coinstack' : 'coin';
      res.syms = [cs, cs, cs];
      res.title = '$H ' + fmt(res.h) + '!';
    } else if (kind === 'cherry3') {   // pt845u: 3 cherries = 1 random item
      const k = pickWeighted(CASINO_CHERRY_POOL).k;
      save.items[k] = (save.items[k] || 0) + 1;
      res.item = k;
      res.syms = ['cherry', 'cherry', 'cherry'];
      res.title = esc(D.ITEMS[k].name) + '!';
    } else {
      res.h = Math.round((150 + 1050 * Math.pow(rand(), 1.6)) / 10) * 10;   // $H 150-1,200, always under the cost
      res.xp = randInt(10, 50);
      save.bux += res.h;
      const fill = ['coin', 'coinstack', 'xp', 'cherry', 'drone', 'coin'];
      let sy = null;   // re-draw until the three symbols are not a triple (bounded: this loop can never spin forever)
      for (let tries = 0; tries < 64 && !sy; tries++) { const t = [0, 1, 2].map(() => fill[Math.floor(rand() * fill.length)]); if (!(t[0] === t[1] && t[1] === t[2])) sy = t; }
      res.syms = sy || ['coin', 'coinstack', 'xp'];
    }
    { const jn = save.journal;   // casino achievements: Cherry Picker (3 cherries), Jackpot Jockey (3 large coins), House Always Wins (a pull with no drone)
      if (kind === 'cherry3') jn.casinoCherries = (jn.casinoCherries || 0) + 1;
      if (kind === 'coin3') jn.casinoJackpots = (jn.casinoJackpots || 0) + 1;
      if (kind !== 'drone') jn.casinoNoDrone = (jn.casinoNoDrone || 0) + 1; }
    persist();
    updateHud();
    if (res.drone && !res.bagFull) refreshDroneViews();
    if (kind === 'card' || kind === 'cherry3') refreshItemBags();
    return res;
  }
  // Robustness wrapper for the screen: if a pull throws part-way, the machine unlocks, and when nothing was paid out yet the $H and the
  // counters are put back (a pull that already saved a prize is left alone, so nothing is ever refunded twice).
  function casinoSpinSafe(force) {
    const bux0 = save.bux, nd0 = Array.isArray(save.drones) ? save.drones.length : 0, items0 = JSON.stringify(save.items || {});
    const c0 = save.casino && typeof save.casino === 'object' ? { spins: save.casino.spins, sinceEpic: save.casino.sinceEpic, spent: save.casino.spent } : null;
    try { return casinoSpin(force); } catch (e) {
      console.warn('casino spin', e);
      try {
        if (save.bux === bux0 - CASINO_COST && save.drones.length === nd0 && JSON.stringify(save.items || {}) === items0) {
          save.bux = bux0;
          if (c0 && save.casino) { save.casino.spins = c0.spins; save.casino.sinceEpic = c0.sinceEpic; save.casino.spent = c0.spent; }
          persist();
        }
      } catch (e2) { }
      return { blocked: 'Something went wrong. Try again.' };
    }
  }
  // One pull at multiplier mult (1-3 sets of 3 rollers). The pull costs CASINO_SET_COST[mult]; every set of 3 rollers is its own
  // roll with the same odds, pity and prizes as a single pull, and pays out its own prize.
  function casinoSpinMulti(mult) {
    mult = casinoSetsOf(mult);
    const cost = casinoCostOf(mult);
    const why = casinoCanSpin(mult);
    if (why) return { blocked: why === 'bux' ? 'Not enough $H (need $H ' + fmt(cost) + ')' : why };
    const sets = [];
    for (let i = 0; i < mult; i++) {
      const r = casinoSpin(null, i === 0 ? { cost } : { cost: 0, skipCheck: true });
      if (r && r.blocked) { if (!sets.length) return r; break; }
      sets.push(r);
    }
    return { multi: true, mult, sets, h: sets.reduce((a, r) => a + (r.h || 0), 0) };
  }
  function casinoSpinMultiSafe(mult) {
    // Same refund as the old single-pull casinoSpinSafe: if the pull throws before paying anything, give the $H and counters back.
    const bux0 = save.bux, nd0 = Array.isArray(save.drones) ? save.drones.length : 0, items0 = JSON.stringify(save.items || {});
    const c0 = save.casino && typeof save.casino === 'object' ? { spins: save.casino.spins, sinceEpic: save.casino.sinceEpic, spent: save.casino.spent } : null;
    const cost = casinoCostOf(casinoSetsOf(mult));
    try { return casinoSpinMulti(mult); } catch (e) {
      console.warn('casino multi spin', e);
      try {
        if (save.bux === bux0 - cost && save.drones.length === nd0 && JSON.stringify(save.items || {}) === items0) {
          save.bux = bux0;
          if (c0 && save.casino) { save.casino.spins = c0.spins; save.casino.sinceEpic = c0.sinceEpic; save.casino.spent = c0.spent; }
          persist();
        }
      } catch (e2) { }
      return { blocked: 'Something went wrong. Try again.' };
    }
  }
  // Reels stopped (or the screen closed mid-spin): grant the XP through the normal path and announce the prize.
  function casinoReveal(res, quiet) {
    if (!res || res.revealed) return;
    res.revealed = true;
    if (res.multi) { (res.sets || []).forEach(r => casinoReveal(r, quiet)); return; }
    if (res.xp) { res.xpShown = boostXp(res.xp); gainXp(res.xp); }
    updateHud();
    if (quiet) {
      if (res.drone) casinoAnnounce(res);
      else if (res.kind === 'card') toast('GoodBang GiftCard added to your items', 'good');
      return;
    }
    // a drone win is announced when its capsule is tapped (casino.js), or when the screen closes / a new pull starts without a tap
    if (res.drone) { if (res.drone.shiny) playSfx('shiny'); }
    else if (res.kind === 'card') toast('GoodBang GiftCard added to your items', 'good');
  }
  function casinoAnnounce(res) {
    if (!res || !res.drone || res.announced) return;
    res.announced = true;
    if (res.bagFull && res.pending) { res.pending = false; res.lost = true; toast(res.drone.name + ' was lost: your Drone Bag was full', 'warn'); return; }   // spun again / left the casino without making room
    toast(res.drone.name + ' added to Drone Bag', 'good');
  }
  // Claim a drone that was won with a full bag (res.bagFull + res.pending). Only once, only while it is still pending, only with room.
  function casinoClaim(res) {
    if (!res || !res.drone || !res.bagFull || !res.pending || res.lost || res.claimed) return { ok: false, why: 'gone' };
    if (!save.droneBag || !save.droneBag.owned || bagCount() >= (Number(save.droneBag.cap) || 0)) return { ok: false, why: 'full' };
    res.pending = false; res.claimed = true; res.announced = true;
    if (!save.drones.some(x => x && x.id === res.drone.id)) {
      save.drones.push(res.drone);
      geoTagDrone(res.drone);
      markDex(res.drone.mon, true, res.drone.shiny);
      save.journal.catches = (save.journal.catches || 0) + 1;
    }
    persist();
    updateHud();
    refreshDroneViews();
    toast(res.drone.name + ' added to Drone Bag', 'good');
    return { ok: true };
  }
  // "Drone Bag is full" pop-up for a casino drone win. Clear Bag -> onClear, Cancel / tap outside / Android Back -> onCancel.
  // Same ghost-click guard as the Robot Lady bribe confirm and the Exchange quantity pop-up: clicks are ignored until a new
  // press starts inside the pop-up.
  function openCasinoBagFull(res, { onClear, onCancel } = {}) {
    const prev = document.getElementById('cas-full-modal'); if (prev) prev.remove();
    const cap = (save.droneBag && save.droneBag.cap) || 0;
    const wrap = document.createElement('div');
    wrap.className = 'ws-modal-backdrop'; wrap.id = 'cas-full-modal';
    wrap.innerHTML = '<div class="ws-modal-card" role="dialog" aria-modal="true">' +
      '<div class="ws-modal-title">Your Drone Bag is full</div>' +
      '<div class="ws-modal-msg">' + esc(res && res.drone ? res.drone.name : 'Your drone') + ' is waiting, but your bag is full (' + bagCount() + '/' + cap + '). Clear some space to take it. If you spin again or leave the casino, it is lost.</div>' +
      '<div class="ws-modal-btns"><button type="button" class="btn-ghost" id="cas-full-cancel">Cancel</button>' +
      '<button type="button" class="btn-primary" id="cas-full-clear">Clear Bag</button></div></div>';
    document.body.appendChild(wrap);
    let pressedInside = false, done = false;
    wrap.addEventListener('pointerdown', () => { pressedInside = true; }, true);
    wrap.addEventListener('click', ev => { if (!pressedInside) { ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation(); } }, true);
    const finish = cb => { if (done) return; done = true; wrap.remove(); if (cb) cb(); };
    const cancel = () => finish(onCancel);
    wrap._dismiss = cancel;   // Android Back (onNativeBack) closes just this pop-up
    wrap.onclick = ev => { if (ev.target === wrap) cancel(); };
    wrap.querySelector('#cas-full-cancel').onclick = cancel;
    wrap.querySelector('#cas-full-clear').onclick = () => finish(onClear);
    return wrap;
  }
  // Clear Bag: the game's own Drone Bag screen (tap to inspect, hold a tile for batch teardown) opened over the casino. Nothing is deleted
  // here; the player chooses what to release. When that screen closes, the casino is told so it can claim the waiting drone.
  function casinoOpenBag(res, afterClose) { openDroneBag(null, { afterClose: () => { try { if (afterClose) afterClose(); } catch (e) { console.warn('casino bag close', e); } } }); }
  // idea 7: preload art for the next screen so the first frame does not flash or pop in.
  const preloadedArt = {};
  function preloadArt(list) {
    for (const src of list) {
      if (preloadedArt[src]) continue;
      const im = new Image(); im.src = src; preloadedArt[src] = im;
      if (im.decode) im.decode().catch(() => {});
    }
  }
  const CASINO_PRELOAD_ART = ['img/casino/bg.webp', 'img/casino/machine_body_multi.webp', 'img/casino/btn_m1x_gold.webp', 'img/casino/btn_m1x_grey.webp', 'img/casino/btn_p1x_gold.webp', 'img/casino/btn_p1x_grey.webp', 'img/casino/reel_strip.webp', 'img/casino/lever_shaft.webp', 'img/casino/lever_ball.webp'];
  function openCasino(s) {
    if (!window.WSCasino) return null;
    preloadArt(CASINO_PRELOAD_ART);
    const html = '<div class="casino-screen" id="casino-screen"><div class="casino-top">' + closeBtn + '<span class="soft-chip bux casino-bux" id="cas-bux">$H ' + fmt(save.bux) + '</span></div></div>';
    let ui = null;
    // instant: true avoids the .pv-pre translateY(100%) slide-up tearing against the fading entry veil;
    // layerClass: 'casino-layer' keeps #layer.casino-open on from first paint until the close ghost is removed.
    const el = openLayer(html, { instant: true, layerClass: 'casino-layer', onClose: () => { if (ui) ui.destroy(); if (casinoUi === ui) casinoUi = null; } });
    wireClose(el);
    ui = window.WSCasino.mount(el, { cost: CASINO_COST, bux: () => Number(save.bux) || 0, canSpin: m => casinoCanSpin(m), spin: m => casinoSpinMultiSafe(m), costOf: m => casinoCostOf(m), reveal: (r, quiet) => { try { casinoReveal(r, quiet); } catch (e) { console.warn('casino reveal', e); } }, announce: casinoAnnounce, claim: casinoClaim, bagFull: openCasinoBagFull, openBag: casinoOpenBag, hasRoom: () => bagCount() < (Number(save.droneBag && save.droneBag.cap) || 0), art: d => monArtSrc(d), toast: m => toast(m, 'warn') });
    casinoUi = ui;
    return el;
  }
  function openShop(s) {
    const line = D.CLERK_LINES[hash32(s.id + '|' + storeDayId()) % D.CLERK_LINES.length];   // fix E: same clerk line all day
    const clerkIdx = 1 + (hash32(s.id) % 4);
    const inv = shopInventory(s);
    const rows = inv.items.map(it => {
      const owned = isClothOwned(it.slot, it.id);
      return `<div class="shop-row ${owned ? 'owned' : ''}" data-srow="${esc(it.key)}">
        <div class="slot-icon-box"><img class="cloth-icon-img" src="${clothingIconUrl(esc(it.slot), esc(it.id))}" alt="${esc(it.name)}"></div>
        <div class="grow"><div style="font-size:10px;font-weight:900;color:${owned ? '#15803D' : '#0369A1'};text-transform:uppercase;">${esc(it.cat)} · <span data-own="${esc(it.key)}">${owned ? 'in wardrobe' : 'style'}</span></div>
          <div style="font-size:13px;font-weight:900;">${esc(it.name)}</div><div class="muted" style="font-size:10.5px;">${esc(it.desc)}</div></div>
        <div data-action="${esc(it.key)}">${owned ? `<span class="sold-out-pill owned">OWNED ✓</span>` : `<button class="price-btn" data-buy-cloth="${esc(it.key)}">$H ${it.price}</button>`}</div>
      </div>`;
    }).join('');
    const bagHtml = () => {
      const next = nextBag();
      const curCfg = bagTierConfigFor(save);
      if (!next) {
        return `<div class="shop-row owned" id="shop-bag-row">
          <div class="slot-icon-box">${iconCanvas('dronebag', curCfg ? curCfg.packColor : '#FACC15', curCfg ? curCfg.packAccent : '#EC4899', 32, curCfg ? curCfg.fx : '')}</div>
          <div class="grow"><div style="font-size:10px;font-weight:900;color:#15803D;">DRONE BAG</div>
            <div style="font-size:13px;font-weight:900;">${esc(curCfg ? curCfg.name : 'Rainbow Master Bag')} · ${save.droneBag.cap} slots</div>
            <div class="muted" style="font-size:10.5px;">${bagCount()}/${save.droneBag.cap} slots</div></div>
          <span class="sold-out-pill owned">Sold out</span>
        </div>`;
      }
      const labelColor = next.packColor === '#F8FAFC' ? '#475569' : (next.packColor || '#7C3AED');
      return `<div class="shop-row ${next.locked ? 'locked' : ''}" id="shop-bag-row">
        <div class="slot-icon-box">${iconCanvas('dronebag', next.packColor || '#0EA5E9', next.packAccent || '#FACC15', 32, next.fx || '')}</div>
        <div class="grow"><div style="font-size:10px;font-weight:900;color:${labelColor};">DRONE BAG · LV.${next.level}</div>
          <div style="font-size:13px;font-weight:900;">${esc(next.name || 'Drone Bag')} · ${next.cap} slots</div>
          <div class="muted" style="font-size:10.5px;">${save.droneBag.owned ? `Now ${bagCount()}/${save.droneBag.cap} · ${next.tierLabel || 'New'} color!` : 'Unlocks at Lv.5 · Carry & collect whoops'}</div></div>
        <div>
          ${next.locked ? `<span class="lock-pill future">Lv.${next.level}</span>` : `<button class="price-btn" data-bag="1">$H ${fmt(next.price)}</button>`}
        </div>
      </div>`;
    };
    const clerkHtml = `<div class="clerk-card"><canvas data-draw="clerk" data-clerk="${clerkIdx}" width="172" height="172" style="width:86px;height:86px;border-radius:16px;border:2px solid #F59E0B;flex-shrink:0"></canvas>
          <div class="speech-bubble"><div style="font-size:10px;font-weight:900;color:#D97706;">CLOTHING CLERK</div>
          <div style="font-size:12px;font-weight:800;color:#1E293B;margin-top:2px;line-height:1.3;">"${esc(line)}"</div></div></div>`;
    const html = `<div class="shop-top-bar">${closeBtn}<span class="soft-chip bux" id="shop-bux">$H ${fmt(save.bux)}</span></div>
      <div class="screen-pad" style="gap:8px;padding-top:6px;">
        ${inv.merch ? `<div class="merch-banner" id="merch-banner"><img src="img/locations/merch_logo.webp" alt="Infinity Loops"><div class="merch-banner-sub">OFFICIAL MERCH · 90 PERCENTERS</div></div>` : clerkHtml}
        ${rows}${inv.merch ? '' : `<div id="shop-bag-slot">${bagHtml()}</div>`}
        <div class="shop-meta">${inv.merch ? 'Infinity Loops Merch · the full collection, always in stock' : `${esc(inv.profileName)} · rotating styles · refreshes in ${formatRestock(inv.nextInMs)}`}</div>
        <button class="btn-ghost" data-close>← Leave Store</button>
      </div>`;
    const el = openLayer(html, { bags: false });
    wireClose(el);
    if (inv.merch) { const gs = el.querySelector('.gscreen'); if (gs) gs.classList.add('merch-shop'); }
    // NWC-EVENT (REMOVE-CLAUSE: pop-up shop wiring, call 1 of 2)
    if (window.NWC && NWC.wireShop) NWC.wireShop(el, s);

    const wireBagBtn = () => {
      const bb = el.querySelector('[data-bag]');
      if (bb) bb.onclick = () => {
        if (purchaseNextBagTier()) refreshShopInPlace();
      };
      const tb = el.querySelector('[data-open-tiers]');
      if (tb) tb.onclick = () => openBagUpgrades({ onBought: () => refreshShopInPlace() });
    };
    const refreshShopInPlace = () => {
      const buxEl = $('#shop-bux', el);
      if (buxEl) buxEl.textContent = `$H ${fmt(save.bux)}`;
      for (const it of inv.items) {
        const owned = isClothOwned(it.slot, it.id);
        const ownEl = el.querySelector(`[data-own="${it.key}"]`);
        if (ownEl) ownEl.textContent = owned ? 'in wardrobe' : 'style';
        const row = el.querySelector(`[data-srow="${it.key}"]`);
        if (row) row.classList.toggle('owned', owned);
        if (owned) {
          const act = el.querySelector(`[data-action="${it.key}"]`);
          if (act) act.innerHTML = `<span class="sold-out-pill owned">OWNED ✓</span>`;
        }
      }
      const bagSlot = $('#shop-bag-slot', el);
      if (bagSlot) { bagSlot.innerHTML = bagHtml(); hydrate(bagSlot); wireBagBtn(); }
      // NWC-EVENT (REMOVE-CLAUSE: pop-up shop wiring, call 2 of 2)
      if (window.NWC && NWC.wireShop) NWC.wireShop(el, s);
    };
    el.querySelectorAll('[data-buy-cloth]').forEach(b => b.onclick = () => {
      const key = b.dataset.buyCloth;
      const it = inv.items.find(x => x.key === key);
      if (!it) return;
      if (isClothOwned(it.slot, it.id)) { toast('Already in your Outfit Changer!', 'warn'); return; }
      if (save.bux < it.price) { toast(`Not enough $H (need $H ${it.price})`, 'warn'); return; }
      save.bux -= it.price;
      save.ownedClothes = save.ownedClothes || [];
      if (!save.ownedClothes.includes(it.key)) save.ownedClothes.push(it.key);
      if (inv.merch || it.merch) save.journal.merchBuys = (save.journal.merchBuys || 0) + 1;
      playSfx('buy');
      toast(`Unlocked ${it.name} in Outfit Changer!`, 'good');
      persist();
      refreshShopInPlace();
    });
    wireBagBtn();
  }
  function nextBag() {
    const cur = save.droneBag.owned ? save.droneBag.cap : 0;
    const n = D.BAG_LADDER.find(b => b.cap > cur);
    if (!n) return null;
    return Object.assign({ locked: save.level < n.level }, n);
  }
  function purchaseNextBagTier() {
    const n = nextBag();
    if (!n) { toast('Drone Bag already at max Tier 18!', 'good'); return false; }
    if (n.locked) { toast(`Reach Pilot Lv.${n.level} to unlock ${n.name}.`, 'warn'); return false; }
    if (save.bux < n.price) { toast(`Need $H ${fmt(n.price)} for ${n.name}.`, 'warn'); return false; }
    save.bux -= n.price;
    save.droneBag.owned = true;
    save.droneBag.cap = n.cap;
    syncBagGear();
    persist();
    updateHud();
    if (window.WS_PLAYER) {
      window.WS_PLAYER.preloadCommon();
      window.WS_PLAYER.listLayers(save.avatar, save.gear).forEach(l => window.WS_PLAYER.loadLayer(l.key));
    }
    drawHudPortrait();
    lastFrameAt = 0;
    playSfx('buy');
    toast(`${n.name} · ${n.cap} slots! (${bagCount()}/${n.cap})`, 'good');
    return true;
  }
  function openBagUpgrades({ onBought = null } = {}) {
    const renderBody = () => {
      const curTier = bagTierFor(save);
      const curCfg = bagTierConfigFor(save);
      const next = nextBag();
      const heroAccent = curCfg ? (curCfg.packColor === '#F8FAFC' ? '#64748B' : curCfg.packColor) : '#64748B';
      const heroHtml = `<div class="bag-tier-hero" style="border-color:${heroAccent};">
        <div class="bag-tier-swatch" style="width:52px;height:52px;">${iconCanvas('dronebag', curCfg ? curCfg.packColor : '#CBD5E1', curCfg ? curCfg.packAccent : '#94A3B8', 40, curCfg ? curCfg.fx : '')}</div>
        <div class="grow" style="min-width:0;">
          <div style="font-size:10px;font-weight:900;color:${heroAccent};text-transform:uppercase;">${curCfg ? (curTier > 0 ? `CURRENT · TIER ${curTier}/18` : 'CURRENT · BEGINNER BAG') : 'NO DRONE BAG YET'}</div>
          <div style="font-size:15px;font-weight:1000;color:#0F172A;">${esc(curCfg ? curCfg.name : 'Unlocks at Pilot Lv.5')}</div>
          <div class="muted" style="font-size:11px;font-weight:800;">${save.droneBag.owned ? `${bagCount()}/${save.droneBag.cap} drones stored` : 'Buy Tier 1 at Lv.5 to collect drones'}</div>
        </div>
        ${next && !next.locked ? `<button type="button" class="price-btn" id="bt-buy-top">Buy T${next.tier}<br>$H ${fmt(next.price)}</button>`
          : next ? `<span class="lock-pill future">Next Lv.${next.level}</span>`
          : `<span class="sold-out-pill owned">MAXED ✓</span>`}
      </div>`;
      const cardsHtml = D.BAG_LADDER.map(t => {
        const isOwned = curTier >= t.tier;
        const isCurrent = curTier === t.tier;
        const isNext = next && next.tier === t.tier;
        const canBuyNow = isNext && !next.locked;
        const cls = isCurrent ? 'current' : isOwned ? 'owned' : canBuyNow ? 'next-avail' : 'locked';
        const fxBadge = t.fx && t.fx !== 'solid' ? `<span class="bag-tier-fx-pill ${t.fx}">${t.fx}</span>` : `<span class="bag-tier-fx-pill">Lv.${t.level}</span>`;
        const footRight = isCurrent ? `<span class="sold-out-pill owned">EQUIPPED</span>`
          : isOwned ? `<span class="sold-out-pill owned">OWNED ✓</span>`
          : canBuyNow ? `<button type="button" class="price-btn" data-buy-tier="${t.tier}" style="padding:4px 9px;font-size:11px;">$H ${fmt(t.price)}</button>`
          : `<span class="lock-pill future">Lv.${t.level} · $H ${fmt(t.price)}</span>`;
        return `<div class="bag-tier-card ${cls}" data-tier-card="${t.tier}">
          <div class="bag-tier-top">
            <div class="bag-tier-swatch">${iconCanvas('dronebag', t.packColor, t.packAccent, 32, t.fx)}</div>
            <div class="bag-tier-meta">
              <div class="bag-tier-num">TIER ${t.tier} · LV.${t.level}</div>
              <div class="bag-tier-name">${esc(t.tierLabel || t.name)}</div>
              <div class="bag-tier-cap">${t.cap} slots</div>
            </div>
          </div>
          <div class="bag-tier-foot">${fxBadge}${footRight}</div>
        </div>`;
      }).join('');
      return `${heroHtml}<div class="bag-tiers-grid">${cardsHtml}</div>`;
    };
    const headerCfg = bagTierConfigFor(save);
    const hdrGrad = headerCfg && headerCfg.fx === 'rainbow'
      ? 'linear-gradient(135deg,#EF4444,#F59E0B,#22C55E,#0EA5E9,#A855F7)'
      : headerCfg && headerCfg.packColor && headerCfg.packColor !== '#F8FAFC'
      ? `linear-gradient(135deg,${headerCfg.packColor},${headerCfg.packAccent || '#0EA5E9'})`
      : 'linear-gradient(135deg,#0EA5E9,#8B5CF6)';
    const html = `${header('🎒', 'Drone Bag Tiers', '18 tiers · Lv.5 to Lv.90 · Buy each upgrade with $H', `<span class="soft-chip bux" id="bt-bux">$H ${fmt(save.bux)}</span>`, hdrGrad)}
      <div class="screen-pad" style="gap:10px;">
        <div id="bt-body">${renderBody()}</div>
        <button class="btn-ghost" data-close>Back</button>
      </div>`;
    const el = openLayer(html, { bags: false });
    wireClose(el);
    const wire = () => {
      hydrate($('#bt-body', el));
      const buxEl = $('#bt-bux', el);
      if (buxEl) buxEl.textContent = `$H ${fmt(save.bux)}`;
      const doBuy = () => {
        if (purchaseNextBagTier()) {
          $('#bt-body', el).innerHTML = renderBody();
          wire();
          if (typeof onBought === 'function') onBought();
        }
      };
      const topBtn = $('#bt-buy-top', el);
      if (topBtn) topBtn.onclick = doBuy;
      el.querySelectorAll('[data-buy-tier]').forEach(b => { b.onclick = doBuy; });
    };
    wire();
    return el;
  }

  // ------------------------------------------------------------------ item bag / drone bag / repair
  function itemUsableState(k, ctx = 'map') {
    const qty = Number((save.items && save.items[k]) || 0);
    const it = D.ITEMS[k];
    if (qty <= 0) return { usable: false, reason: `No ${it ? it.name : k} — find them at Prop-Stops or battles.` };
    const inFight = ctx === 'fight' && !!(fight && !fight.over);
    if (inFight) {
      if (k === 'beacon') return { usable: false, reason: 'Use Beacon on the overworld map, not during a fight.' };
      if (k === 'stick') return { usable: false, reason: 'Use Stick Time on the overworld map, not during a fight.' };
      if (k === 'giftcard') return { usable: false, reason: 'Use GoodBang GiftCard on the overworld map, not during a fight.' };
      if (k === 'sciencewall') return { usable: false, reason: 'Use the Science Wall on the overworld map, not during a fight.' };
      if (k === 'props') return { usable: false, reason: 'Spend Prop Sets at a Community Gym.' };
      const blk = itemBlockReason(k);
      if (k === 'karen' && blk === '1 per fight') return { usable: false, reason: 'Karen already called the police this fight.' };
      if (blk === 'Full HP') return { usable: false, reason: `${fight.drone.name} is already at full HP.` };
      if (blk === 'Active') return { usable: false, reason: 'LiPo boost is already active.' };
      if (blk === '1 per fight') return { usable: false, reason: 'Only 1 VTX Interruptor can be used per fight.' };
      if (blk === 'Stunned') return { usable: false, reason: 'Enemy is already stunned.' };

      if (blk === 'Too weak') return { usable: false, reason: 'The enemy drone is barely flying already.' };
      return { usable: true, reason: null };
    }
    if (k === 'lipo' || k === 'vtx' || k === 'karen') {
      return { usable: false, reason: `${it.name} can only be used during a fight (🎒 Items).` };
    }
    if (k === 'glue' || k === 'iron') {
      const anyHurt = Array.isArray(save.drones) && save.drones.some(d => droneStats(d).hp < droneStats(d).maxHp);
      if (!anyHurt) return { usable: false, reason: 'All whoops are at full HP.' };
      return { usable: true, reason: null };
    }
    if (k === 'props') {
      const openGymSpot = spots.find(s => s.kind === 'gym' && isWithinReach(s.lat, s.lon) && !spotCooling(s));
      if (openGymSpot) return { usable: true, reason: null, gym: openGymSpot };
      const anyGymInReach = spots.some(s => s.kind === 'gym' && isWithinReach(s.lat, s.lon));
      return {
        usable: false,
        reason: anyGymInReach ? 'Nearby Community Gym is on cooldown.' : 'Move near an open Community Gym to spend 3 Prop Sets.'
      };
    }
    if (k === 'stick') return { usable: true, reason: null };
    if (k === 'sciencewall') {
      return (save.drones || []).some(canTearDownDrone) ? { usable: true, reason: null }
        : { usable: false, reason: 'No drone can be torn down right now (team, locked, active and starter drones are safe).' };
    }
    if (k === 'giftcard') { const why = giftCardBlockReason(); return why ? { usable: false, reason: why } : { usable: true, reason: null }; }   // stacks: using one while active adds 30 min
    if (k === 'beacon') {
      const rem = beaconRemainingMs();
      if (rem > 0) return { usable: false, reason: `Beacon is already active (${formatBeaconTimer(rem)} left).` };
      return { usable: true, reason: null };
    }
    return { usable: true, reason: null };
  }
  function refreshItemBags() {
    for (const layer of stack) {
      if (layer && layer.el && layer.el.dataset && layer.el.dataset.itemBag === '1' && typeof layer.el._refresh === 'function') {
        layer.el._refresh();
      }
    }
    if (fight && !fight.over && fight.mode === 'items') renderFightItems();
  }
  function openItemBag(ctx = 'map') {
    const liveCtx = () => (ctx === 'fight' || (fight && !fight.over)) ? 'fight' : 'map';
    const html = `<div class="row" style="justify-content:space-between;"><div><div class="big-title">Item Bag</div><div class="muted" id="ib-sub"></div></div>${closeBtn}</div>
      <div class="item-grid" id="ib-grid"></div>
      <div class="gb-orders" id="ib-orders"></div>
      <div class="muted" id="ib-hint" style="text-align:center;min-height:16px;"></div>`;
    let ibTimer = null, lastGridHtml = '';
    const el = openLayer(html, { sheet: true, onClose: () => { if (ibTimer) { clearInterval(ibTimer); ibTimer = null; } } });
    el.dataset.itemBag = '1';
    wireClose(el);
    const renderBag = () => {
      if (!el.isConnected) return;
      const curCtx = liveCtx();
      const inFight = curCtx === 'fight';
      const sub = $('#ib-sub', el);
      if (sub) sub.textContent = inFight ? 'In a fight: use ITEMS button to throw or heal' : 'Tap Beacon, Stick Time or GiftCard to use, Glue/Iron to repair, or Props at a Gym';
      const ordersBox = $('#ib-orders', el);
      if (ordersBox && !ordersBox._gbWired) { ordersBox._gbWired = true; ordersBox.addEventListener('toggle', e => { if (e.target && e.target.classList && e.target.classList.contains('gb-orders-drop')) { giftOrdersOpen = !!e.target.open; ordersBox.dataset.html = ''; } }, true); }
      if (ordersBox) { const oh = giftOrdersHtml(); if (oh !== ordersBox.dataset.html) { ordersBox.dataset.html = oh; ordersBox.innerHTML = oh; hydrate(ordersBox); } }
      const grid = $('#ib-grid', el);
      if (!grid) return;
      const gridHtml = Object.entries(D.ITEMS).map(([k, it]) => {
        const qty = Number((save.items && save.items[k]) || 0);
        const st = itemUsableState(k, curCtx);
        const cls = ['item-tile', `r-${it.rarity}`, qty > 0 ? '' : 'empty', st.usable ? '' : 'unusable'].filter(Boolean).join(' ');
        return `
          <div class="${cls}" data-item="${k}" aria-disabled="${st.usable ? 'false' : 'true'}">
            <div class="item-tile-icon">${itemIcon(k, 44)}</div>
            <div class="item-tile-info">
              <div class="item-tile-head"><span class="item-tile-name">${esc(it.name)}</span><span class="item-tile-rarity">${it.rarity === 'ultra' ? 'ultra rare' : esc(it.rarity)}</span></div>
              <div class="item-tile-desc">${esc(it.desc || '')}</div>
            </div>
            <span class="qty-badge">×${qty}</span>
          </div>`;
      }).join('');
      // t488 perf: the 1 s refresh only rebuilds the grid when a count or usable state actually changed.
      if (gridHtml === lastGridHtml && grid.childElementCount) return;
      lastGridHtml = gridHtml;
      grid.innerHTML = gridHtml;
      hydrate(grid);
      grid.querySelectorAll('[data-item]').forEach(t => t.onclick = () => {
        const k = t.dataset.item, it = D.ITEMS[k];
        const hint = $('#ib-hint', el);
        const cur = liveCtx();
        const st = itemUsableState(k, cur);
        if (!st.usable) {
          hint.textContent = st.reason || `${it.name} cannot be used right now.`;
          t.animate([{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 220 });
          return;
        }
        if (cur === 'fight') {
          hint.textContent = 'Use the ITEMS button in the fight.';
          return;
        }
        if (k === 'beacon') { if (activateBeacon()) closeTop(); }
        else if (k === 'stick') openStickTimeDialog();
        else if (k === 'giftcard') openGiftCardDialog();
        else if (k === 'sciencewall') { closeTop(); openScienceWallPick(); }
        else if (k === 'glue' || k === 'iron') { closeTop(); pickDroneToRepair(k); }
        else if (k === 'props' && st.gym) { closeTop(); openGym(st.gym); }
        else hint.textContent = `${it.name} is used during a fight (🎒 Items).`;
      });
    };
    el._refresh = renderBag;
    renderBag();
    ibTimer = setInterval(renderBag, 1000);
  }
  function isHurtDrone(d) { const st = droneStats(d); return st.hp < st.maxHp; }
  function pickDroneToRepair(key) {
    const hurt = save.drones.filter(isHurtDrone);
    if (!hurt.length) { toast('All your drones are at full health', 'good'); return; }   // t496: nothing consumed
    if (hurt.length === 1 || !save.droneBag.owned) { applyRepair(hurt.find(d => d.id === save.activeDroneId) || hurt[0], key); return; }
    openDroneBag(key);
  }
  function refreshDroneViews() {
    for (const layer of stack) {
      if (layer && layer.el && typeof layer.el._refresh === 'function') layer.el._refresh();
    }
    if (typeof drawHudPortrait === 'function') drawHudPortrait();
    if (typeof refreshItemBags === 'function') refreshItemBags();
  }
  function applyRepair(d, key) {
    if (isDronePendingTrade(d)) { toast('In a pending trade. Cancel it first.', 'warn'); return false; }   // fix #14
    if (!save.items[key]) { toast(`No ${D.ITEMS[key].name} left`, 'warn'); return false; }
    const st = droneStats(d);
    if (st.hp >= st.maxHp) { toast(`${d.name} is already at full HP`); return false; }
    save.items[key]--;
    save.journal.repairs = (save.journal.repairs || 0) + 1;   // Zip-Tie Engineer
    dailyNote('repair');
    setDroneHp(d, key === 'iron' ? st.maxHp : Math.min(st.maxHp, st.hp + Math.ceil(st.maxHp / 2)));
    persist();
    playSfx('heal');
    refreshDroneViews();
    toast(`${d.name}: ${droneStats(d).hp}/${st.maxHp} HP`, 'good');
    return true;
  }
  function openRepair(d, afterFight) {
    const html = `${header('🔧', 'Repair Your Whoop', afterFight ? `After fight · ${esc(d.name)}` : esc(d.name), `<span class="soft-chip lvl">LV.${save.level}/90</span>`, 'linear-gradient(135deg,#F59E0B,#EF4444)')}
      <div class="screen-pad" style="gap:10px;" id="rep-pad"></div>`;
    const el = openLayer(html, { bags: true });
    const render = () => {
      const st = droneStats(d), full = st.hp >= st.maxHp;
      $('#rep-pad', el).innerHTML = `
        <div class="card row" style="background:linear-gradient(135deg,#FFF7ED,#FFFFFF);border-color:#FED7AA;">
          ${droneArt(d, 84, st.hp <= 0)}
          <div class="grow"><div style="font-size:16px;font-weight:900;">${esc(d.name)}${sexGlyph(d)}${variantPills(d)}</div>
            <div style="font-size:12px;font-weight:800;color:${full ? '#15803D' : '#C2410C'};">${st.hp <= 0 ? 'Crashed · ' : full ? '✓ Full HP · ' : ''}HP ${st.hp} / ${st.maxHp}</div>
            <div class="hp-track" style="margin-top:6px;"><div class="hp-fill-rival" style="width:${100 * st.hp / st.maxHp}%;background:${full ? 'linear-gradient(90deg,#22C55E,#16A34A)' : 'linear-gradient(90deg,#FB923C,#F97316)'};"></div></div></div>
        </div>
        ${['glue', 'iron'].map(k => `<div class="item-row"><div class="slot-icon-box">${itemIcon(k, 36)}</div>
          <div class="grow"><div style="font-size:13px;font-weight:900;">${D.ITEMS[k].name} ×${save.items[k]}</div><div class="muted" style="font-size:11px;">${k === 'glue' ? `+${Math.ceil(st.maxHp / 2)} HP` : 'Full heal'} · consumed</div></div>
          <button class="use-btn" data-rep="${k}" ${save.items[k] && !full ? '' : 'disabled'}>Use</button></div>`).join('')}
        <button class="btn-ghost" data-close>${full ? 'Done' : 'Back'}</button>`;
      hydrate($('#rep-pad', el));
      wireClose(el);
      el.querySelectorAll('[data-rep]').forEach(b => b.onclick = () => {
        if (applyRepair(d, b.dataset.rep)) {
          if ((save.items.glue || 0) <= 0 && (save.items.iron || 0) <= 0) closeTop();
          else render();
        }
      });
    };
    render();
  }
  // t477u: a drone on the Battle Team or a Locked drone can't be torn down (single or batch), traded or gifted.
  function isDroneLocked(d) { return !!(d && d.locked === true); }
  function tearDownBlockReason(d) {
    if (!d) return "That drone can't be torn down.";
    if (d.id === save.activeDroneId || d.id === 'd-starter' || String(d.id).startsWith('d-starter-') || d.origin === 'Starter') return 'Active and starter drones cannot be torn down';
    if (isDronePendingTrade(d)) return 'In a pending trade';
    if (isDroneLocked(d)) return 'Locked. Unlock it on its details page first';
    if (isOnTeam(d.id)) return 'Remove from your Battle Team first';
    return '';
  }
  function canTearDownDrone(d) { return !!d && !tearDownBlockReason(d); }
  // Xmas update L: Science Wall. Pick a drone in the Drone Bag, confirm, and it is torn down into 10 Parts (not 1).
  // Same teardown rules as a normal teardown; counts toward Science Waller.
  function scienceWallBlock(d) {
    const why = tearDownBlockReason(d);
    if (!why) return null;
    const code = /Battle Team/.test(why) ? 'team' : /Locked/.test(why) ? 'locked' : /pending/i.test(why) ? 'pending' : 'active';
    return { code, message: why };
  }
  function openScienceWallPick() {
    if (!(Number(save.items.sciencewall) > 0)) { toast('No Science Wall left', 'warn'); return; }
    if (!save.droneBag.owned) { toast('You need a Drone Bag to pick a drone', 'warn'); return; }
    const parts = Number(D.SCIENCE_WALL && D.SCIENCE_WALL.parts) || 10;
    openDroneBag(null, { tradePick: {
      title: 'Science Wall',
      sub: `Pick a whoop to tear down into ${parts} Parts`,
      blockFor: scienceWallBlock,
      onPick: d => scienceWallConfirm(d)
    } });
  }
  function scienceWallConfirm(d, onDone) {
    const parts = Number(D.SCIENCE_WALL && D.SCIENCE_WALL.parts) || 10;
    const sp = d && d.mon ? monByNum(d.mon) : null;
    const spLabel = sp ? sp.name : (d && d.name) || 'Drone';
    openConfirmModal({
      title: 'Are you sure?',
      message: `Science Wall ${d.name} into ${parts}× ${spLabel} Parts? This whoop is gone for good and 1 Science Wall is used.`,
      confirmLabel: 'Science Wall it',
      cancelLabel: 'Cancel',
      danger: true,
      onConfirm: () => { const r = scienceWallTearDown(d); if (r && r.ok) closeTop(); if (onDone) onDone(r); }
    });
  }
  function scienceWallTearDown(d) {
    const parts = Number(D.SCIENCE_WALL && D.SCIENCE_WALL.parts) || 10;
    if (!(Number(save.items.sciencewall) > 0)) { toast('No Science Wall left', 'warn'); return { ok: false, why: 'none' }; }
    const why = tearDownBlockReason(d);
    if (why || !save.drones.includes(d)) { toast(why || 'That whoop is no longer in your bag.', 'warn'); return { ok: false, why: why || 'gone' }; }
    save.items.sciencewall--;
    save.drones = save.drones.filter(x => x !== d);
    save.journal.teardowns = (save.journal.teardowns || 0) + 1;
    noteTeardownDay(1);
    dailyNote('teardown');
    save.journal.scienceWalls = (save.journal.scienceWalls || 0) + 1;
    removeFromTeam(d.id);
    let total = 0;
    if (d.mon) total = addSpeciesParts(d.mon, parts);
    gainXp(8);
    persist();
    refreshDroneViews();
    playSfx('super');
    if (d.mon) {
      const pc = partsColorFor(d.mon);
      showCustomOrb('parts', pc.p, pc.a);
      const sp = monByNum(d.mon);
      toast(`🧪 Science Walled ${d.name} · +${parts} ${sp ? sp.name : ''} Parts (×${total})`, 'good');
    } else toast(`🧪 Science Walled ${d.name}`, 'good');
    return { ok: true, parts: d.mon ? parts : 0, total };
  }
  function setDroneLocked(d, on) {
    if (!d) return false;
    if (on && isDronePendingTrade(d)) { toast('In a pending trade. Cancel it first.', 'warn'); return isDroneLocked(d); }
    if (on) d.locked = true; else delete d.locked;
    persist();
    return isDroneLocked(d);
  }
  // opts.golden: gold-colored stars (own layer, so a golden+shiny drone can carry both). opts.around: float around the drone at the
  // overlay's stage point instead of the details-card area. opts.max / opts.every: density.
  function attachShinyTwinkles(box, opts) {
    if (!box) return null;
    opts = opts || {};
    const kind = opts.golden ? 'g' : 's';
    const prev = box.querySelector(`.shiny-twinkle-layer[data-k="${kind}"]`);
    if (prev) prev.remove();
    const layer = document.createElement('div');
    layer.className = 'shiny-twinkle-layer' + (opts.golden ? ' golden' : '');
    layer.dataset.k = kind;
    box.appendChild(layer);
    const maxN = opts.max || 6;
    const spawnStar = () => {
      if (!layer.isConnected) return;
      if (layer.children.length >= maxN) return;
      const st = document.createElement('span');
      st.className = 'shiny-twinkle-star';
      const x = opts.around ? 50 + (Math.random() * 2 - 1) * 38 : 18 + Math.random() * 64;
      const y = opts.around ? 44 + (Math.random() * 2 - 1) * 24 : 12 + Math.random() * 54;
      const sz = 11 + Math.round(Math.random() * (opts.around ? 18 : 12));
      const dur = (1.05 + Math.random() * 0.65).toFixed(2) + 's';
      st.style.left = x.toFixed(1) + '%';
      st.style.top = y.toFixed(1) + '%';
      st.style.setProperty('--sz', sz + 'px');
      st.style.setProperty('--dur', dur);
      st.addEventListener('animationend', () => st.remove(), { once: true });
      layer.appendChild(st);
    };
    spawnStar();
    setTimeout(spawnStar, 140);
    setTimeout(spawnStar, 280);
    const iv = setInterval(() => {
      if (!layer.isConnected) { clearInterval(iv); return; }
      spawnStar();
    }, opts.every || 380);
    return () => { clearInterval(iv); layer.remove(); };
  }
  // ------------------------------------------------------------------ CA-24 evolution (player action)
  // Rule (D.EVOLUTION): Pilot Lv.minLevel+ and `parts` of that species' Parts. One-way. Keeps nickname, buddy,
  // team slot, IVs, sex, shiny. Evolved: stats x statMult, Special 2 unlocks as a MAX signature move.
  function evolveStatus(d) {
    const E = D.EVOLUTION || {}, ev = d && d.mon ? evoOf(d.mon) : null, sp = monOf(d);
    if (!ev || !sp) return { hidden: true };
    const need = E.parts || 100, minLvl = E.minLevel || 15, have = partsCount(d.mon);
    const out = { name: ev.name, baseName: sp.name, parts: need, have, ok: false, why: '' };
    if (d.evolved) return Object.assign(out, { why: 'Already evolved' });
    if (isDronePendingTrade(d)) return Object.assign(out, { why: 'In a pending trade. Cancel it first.' });   // fix #14
    if (fight) return Object.assign(out, { why: 'Finish your battle first' });
    if (save.level < minLvl) return Object.assign(out, { why: `Unlocks at Pilot Lv.${minLvl} · walk with it or tear down extras to collect Parts` });
    if (have < need) return Object.assign(out, { why: `Walk with it or tear down extras` });
    out.ok = true; return out;
  }
  function askEvolve(d, after) {
    const ev = evolveStatus(d); if (!ev.ok) { toast(ev.why, 'warn'); return; }
    openConfirmModal({
      title: `Evolve ${d.name}?`,
      message: `${d.name} will grow up into something new: about +${Math.round((((D.EVOLUTION && D.EVOLUTION.statMult) || 1.3) - 1) * 100)}% HP, DMG and DEF and a new MAX signature move. Uses ${ev.parts} ${ev.baseName} Parts. This can't be undone.`,
      confirmLabel: '✨ Evolve', cancelLabel: 'Not yet',
      onConfirm: () => evolveDrone(d, after)
    });
  }
  // Can Evolve sort: species has an evolution, not evolved yet, enough Parts, Pilot level reached, not in a pending trade.
  function canEvolveNow(d) {
    if (!d || !d.mon || d.evolved) return false;
    const E = D.EVOLUTION || {}, ev = evoOf(d.mon);
    if (!ev || !monOf(d)) return false;
    if (isDronePendingTrade(d)) return false;
    if (save.level < (E.minLevel || 15)) return false;
    return partsCount(d.mon) >= (E.parts || 100);
  }
  function evolveDrone(d, after) {
    const ev = evolveStatus(d); if (!ev.ok) return false;
    const sp = monOf(d), before = Object.assign({}, d);
    const oldMax = droneStats(d).maxHp;
    save.parts[d.mon] = Math.max(0, partsCount(d.mon) - ev.parts);
    // WeBleed variants: the default name is "WeBleed <species>", so it follows to "WeBleed <evolved form>"; nicknames stay.
    if ((d.nwcVariant || d.red) && window.NWC && NWC.speciesName && d.name === NWC.speciesName(d.mon, true, false)) d.name = NWC.speciesName(d.mon, true, true);
    else if (d.name === sp.name) d.name = ev.name;     // keep nicknames; default name follows the species
    d.evolved = true; d.evolvedAt = Date.now();
    // t339u: evolving from the Drone Bag always gives a strong evolution: every IV is lifted to at least 12 (random 12-15).
    if (!sp.starter && Array.isArray(d.ivs) && d.ivs.length === 3) {
      d.ivs = d.ivs.map(v => Math.max(Number(v) || 0, randInt(12, 15)));
      d.base = baseFromIvs(d.ivs, rarityById(d.rarity || sp.rarity).m, monKf(sp));
    }
    const newMax = droneStats(d).maxHp;
    d.hp = Math.min(newMax, Math.round((Number(d.hp) || 0) * newMax / Math.max(1, oldMax)));
    markDexEvo(d.mon, true, d.shiny);              // t316u: the evolved form's own Dex entry is now owned
    if (d.xmasVariant) markDexXmas(d.mon, true, true);
    noteEvolution(); achSchedule();
    persist(); refreshDroneViews();
    playEvolution(before, d, () => { if (after) after(); });
    return true;
  }
  // Universal evolution animation: shake (intensifying) -> white light covers -> art swaps under the light ->
  // light fades to the evolved silhouette -> the real artwork fills in. ?evofreeze=shake|light|sil|reveal holds a stage.
  function playEvolution(from, to, done) {
    const freeze = params.get('evofreeze');
    const el = document.createElement('div'); el.id = 'evo-anim'; el.className = 'evo-anim st-start';
    el.innerHTML = `<div class="evo-stage"><div class="evo-glow"></div><img class="evo-img" src="${(() => { const b = monSrc(from.mon, from.sex, from.shiny, false, from.xmasVariant, from); return (to.golden && goldUrlOf(b)) || b; })()}" alt="">
      <div class="evo-ball"></div></div><div class="evo-text">What? ${esc(from.name)} is evolving!</div>`;
    document.body.appendChild(el);
    const img = $('.evo-img', el), txt = $('.evo-text', el);
    const newSrc = monSrc(to.mon, to.sex, to.shiny, true, to.xmasVariant, to);
    const pre = new Image(); pre.src = newSrc;
    if (to.golden) { goldPrepare(newSrc); goldPrepare(monSrc(from.mon, from.sex, from.shiny, false, from.xmasVariant, from)); }   // golden stays golden: art ready before the swap
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const T = reduced ? { shake: 300, cover: 300, hold: 200, fade: 400, fill: 400, end: 900 } : { shake: 1800, cover: 650, hold: 450, fade: 1500, fill: 1100, end: 1600 };
    let t = 0; const at = [];
    const step = (ms, name, fn) => { t += ms; at.push({ t, name, fn }); };
    const stage = name => { el.className = 'evo-anim st-' + name; el.dataset.stage = name; };
    stage('shake');
    step(T.shake, 'light', () => stage('light'));
    step(T.cover, 'swap', () => { img.src = (to.golden && goldUrlOf(newSrc)) || newSrc; img.classList.add('sil'); stage('covered'); });
    step(T.hold, 'sil', () => stage('sil'));
    step(T.fade, 'reveal', () => { stage('reveal'); img.classList.remove('sil'); });
    step(T.fill, 'done', () => { stage('done'); playSfx('levelup'); txt.innerHTML = `${esc(from.name)} evolved into <b>${esc(speciesLabel(to))}</b>!`; });
    step(T.end, 'close', () => { el.remove(); if (done) done(); });
    const order = ['shake', 'light', 'sil', 'reveal'];
    let i = 0;
    const next = () => {
      if (i >= at.length) return;
      const cur = at[i], wait = cur.t - (i ? at[i - 1].t : 0);
      if (freeze && order.indexOf(freeze) >= 0 && el.dataset.stage === freeze) return; // test hold
      setTimeout(() => { if (!el.isConnected) return; cur.fn(); i++; next(); }, wait);
    };
    next();
    return el;
  }
  // "Grade this drone": Robot Lady slides in from the right, line 1, tap, line 2 (the grade), tap, she slides back out.
  const GRADE_IN_MS = 300, GRADE_OUT_MS = 280;
  function openGradeDrone(host, d, detailEl = null) {
    if (!host || !d || host.querySelector('#gd-ov') || (detailEl && detailEl.querySelector('#gd-ov'))) return null;
    const ov = document.createElement('div');
    ov.className = 'gd-ov'; ov.id = 'gd-ov'; ov.dataset.state = 'entering';
    ov.innerHTML = '<div class="gd-dim"></div><div class="gd-stage"><img class="gd-lady" src="img/npc/robot_lady_b.webp" alt="Robot Lady" draggable="false"><div class="tut-card gd-card"><div class="tut-line" id="gd-line"></div></div></div>';
    host.appendChild(ov);
    const line = ov.querySelector('#gd-line');
    let gradeD = d;   // IV swipe: the drone Robot Lady is grading right now (changes when the player swipes)
    ov._gradeShow = nd => {   // called after the Drone Detail behind her repaints to another drone
      if (!nd) return;
      gradeD = nd;
      if (ov.dataset.state === 'line2') {
        const gv = droneIvs(gradeD);
        line.textContent = 'Judging by my scans, this drone is a ' + droneGrade(gradeD) + '/100. HP ' + gv[0] + ', DMG ' + gv[1] + ', DEF ' + gv[2];
      }
    };
    line.textContent = 'Wow ' + pilotDisplayName() + ', that\'s some drone you got there. Let me have a look.';
    void ov.offsetWidth;   // commit the off-screen start so the slide-in runs
    ov.classList.add('in');
    setTimeout(() => { if (ov.dataset.state === 'entering') ov.dataset.state = 'line1'; }, GRADE_IN_MS);
    // IV swipe: horizontal swipe on the open IV checker steps to the next/previous drone, same direction, order and wrap
    // as the Drone Detail swipe. The checker stays open; the detail behind and her line 2 readout update in place.
    let swipeClick = false;   // set by a swipe, cleared when the next press starts, so only the click right after the swipe is ignored
    let pressPt = null, touchPt = null;
    ov.addEventListener('pointerdown', e => { swipeClick = false; pressPt = { x: e.clientX, y: e.clientY }; }, true);
    ov.addEventListener('pointerup', e => {   // a drag that is not a horizontal swipe (e.g. vertical) is not a tap either
      if (pressPt && Math.hypot(e.clientX - pressPt.x, e.clientY - pressPt.y) > 28) swipeClick = true;
      pressPt = null;
    }, true);
    ov.addEventListener('pointercancel', () => { pressPt = null; }, true);
    ov.addEventListener('touchstart', e => {
      if (!e.touches || !e.touches[0]) return;
      swipeClick = false;
      touchPt = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }, { capture: true, passive: true });
    ov.addEventListener('touchend', e => {
      if (touchPt && e.changedTouches && e.changedTouches[0] && Math.hypot(e.changedTouches[0].clientX - touchPt.x, e.changedTouches[0].clientY - touchPt.y) > 28) swipeClick = true;
      touchPt = null;
    }, { capture: true, passive: true });
    ov.addEventListener('touchcancel', () => { touchPt = null; }, { capture: true, passive: true });
    if (detailEl) {
      const step = dir => {
        const st = ov.dataset.state;
        if ((st !== 'line1' && st !== 'line2') || typeof detailEl._ddStep !== 'function') return;
        swipeClick = true;
        detailEl._ddStep(dir);
      };
      installHorizontalSwipe(ov, () => step(-1), () => step(1));
    }
    bindTap(ov, () => {
      if (swipeClick) { swipeClick = false; return; }   // the click that follows a swipe must not advance/close her
      const st = ov.dataset.state;
      if (st === 'line1') {
        ov.dataset.state = 'line2';
        const gv = droneIvs(gradeD);
        line.textContent = 'Judging by my scans, this drone is a ' + droneGrade(gradeD) + '/100. HP ' + gv[0] + ', DMG ' + gv[1] + ', DEF ' + gv[2];
      } else if (st === 'line2') {
        ov.dataset.state = 'leaving';
        ov.classList.remove('in'); ov.classList.add('out');
        setTimeout(() => { ov.dataset.state = 'gone'; if (ov.parentNode) ov.parentNode.removeChild(ov); }, GRADE_OUT_MS);
      }
    });
    return ov;
  }
  // Level arc (visual style from the feature/level-arc prototype): thin light semicircle over the drone image on the detail page.
  // 240x122 viewBox, radius 116 around the sprite centre; scaled by CSS (.dd-level-arc). The glowing dot and the fill follow the drone level.
  const ARC_C = { x: 120, y: 122, r: 116 };
  function arcPoint(frac) {
    const a = Math.PI * (1 - Math.max(0, Math.min(1, frac)));
    return { x: +(ARC_C.x + ARC_C.r * Math.cos(a)).toFixed(2), y: +(ARC_C.y - ARC_C.r * Math.sin(a)).toFixed(2) };
  }
  const arcFrac = lvl => Math.max(0, Math.min(1, (lvl - 1) / (PU_HARD - 1)));
  function levelArcSvg(lvl) {
    const f = arcFrac(lvl), p = arcPoint(f);
    const fill = f > 0.002 ? '<path class="dd-level-arc-fill" id="dd-level-arc-fill" d="M 4 122 A 116 116 0 0 1 ' + p.x + ' ' + p.y + '" fill="none"/>' : '<path class="dd-level-arc-fill" id="dd-level-arc-fill" d="" fill="none"/>';
    return '<svg class="dd-level-arc" id="dd-level-arc" viewBox="0 0 240 122" aria-hidden="true" focusable="false">'
      + '<path class="dd-level-arc-track" d="M 4 122 A 116 116 0 0 1 236 122" fill="none"/>'
      + fill
      + '<circle class="dd-level-arc-halo" id="dd-level-arc-halo" cx="' + p.x + '" cy="' + p.y + '" r="9"/>'
      + '<circle class="dd-level-arc-dot" id="dd-level-arc-dot" cx="' + p.x + '" cy="' + p.y + '" r="5.5"/></svg>';
  }
  // Compact Power Up button, shown near the top of the detail page (right above the Max HP / DMG / DEF tiles) so the
  // level arc, drone, Lv badge and stats stay in view when it is tapped. Only one Power Up button exists.
  function powerUpCardHtml(d) {
    if (!d || !d.mon) return '';
    const ps = powerUpStatus(d);
    let label, cls = '';
    if (ps.code === 'max') { label = 'MAX'; }
    else {
      label = '↑ Power Up <span class="dd-pu-cost">' + partsIcon(d.mon, 16) + ' ' + ps.cost + '</span>';
      if (ps.ok) cls = ' ready';
    }
    const why = ps.ok || ps.code === 'max' ? '' : ' title="' + esc(ps.why) + '"';
    return '<div class="dd-pu-card dd-pu-top" id="dd-pu-card"><button type="button" class="btn-primary dd-pu-btn' + cls + '" id="dd-powerup" ' + (ps.ok ? '' : 'disabled') + ' data-code="' + ps.code + '"' + why + '>' + label + '</button></div>';
  }
  function openDroneDetail(d, opts = {}) {
    if (d && gen2Hidden(d.mon)) return null;   // GEN2-LOCK
    const hostEl = opts.inPlaceEl || null;
    const el = hostEl || openLayer('<div class="dd-host"></div>', { bags: false });
    const gscreen = el.querySelector('.gscreen');

    const paintDetail = (curD, dir = 0) => {
      // IV swipe: keep an open Robot Lady IV checker alive across the repaint (gscreen.innerHTML is replaced below).
      const gdKeep = el.querySelector('#gd-ov');
      if (gdKeep) gdKeep.remove();
      const sp = monOf(curD), moves = movesFor(curD), rar = rarityById(curD.rarity);
      const baseList = (Array.isArray(opts.listIds) && opts.listIds.length)
        ? opts.listIds
        : sortDrones(save.drones).map(x => x.id);
      const liveIds = baseList.filter(id => save.drones.some(x => x.id === id));
      if (!liveIds.includes(curD.id)) liveIds.unshift(curD.id);
      const curIdx = liveIds.indexOf(curD.id);
      const stepDrone = stepDir => {
        if (liveIds.length < 2) return;
        const nextIdx = (curIdx + stepDir + liveIds.length) % liveIds.length;
        const nextD = save.drones.find(x => x.id === liveIds[nextIdx]);
        if (nextD) paintDetail(nextD, stepDir);
      };
      const caughtStr = curD.caughtAt ? new Date(curD.caughtAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Earlier';
      const placeStr = dronePlaceLine(curD);
      const sexSymbol = curD.sex === 'f' ? '<span class="sexg f">♀</span>' : curD.sex === 'm' ? '<span class="sexg m">♂</span>' : '';
      const sexWord = curD.sex === 'f' ? 'Female' : curD.sex === 'm' ? 'Male' : '—';
      const moveRows = moves.map(mv => {
        const mType = mv.type || (sp && sp.type) || 'Neutral';
        return `<div class="dex-move-row ${mv.sig ? 'sig' : ''} ${mv.locked ? 'locked' : ''}">
          <span style="font-size:18px;">${mv.locked ? '🔒' : mv.icon}</span>
          <div class="grow">
            <div style="font-size:12.5px;font-weight:900;">${esc(mv.name)} <span class="type-chip t-${esc(mType)}" style="font-size:9px;padding:1px 6px;">${esc(mType)}</span>${mv.locked ? '<span class="mv-lock-chip">🔒 Evolves</span>' : ''}</div>
            <div class="muted" style="font-size:10.5px;">${mv.locked ? 'Unlocks when evolved · ' : ''}${esc(mv.text || mv.tag || '')}</div>
          </div>
          <span class="soft-chip" style="font-size:10px;">${mv.pow ? 'POW ' + mv.pow : 'Status'}</span>
        </div>`;
      }).join('');
      const rightChip = curD.mon
        ? `<button type="button" class="soft-chip sky" id="dd-dex-jump" style="cursor:pointer;border:none;font-weight:900;">#${dexNoStr(curD.mon, curD.evolved)} Dex →</button>`
        : `<span class="soft-chip lvl">LV.${save.level}/90</span>`;
      const slideCls = dir > 0 ? 'swipe-anim-next' : dir < 0 ? 'swipe-anim-prev' : '';
      if (dir !== 0 && gscreen) gscreen.classList.add('no-fade');
      gscreen.innerHTML = `${header('🛸', curD.name, `${sp ? '#' + dexNoStr(sp.num, curD.evolved) + ' · ' : ''}${curD.evolved && sp && evoOf(sp.num) ? esc(evoOf(sp.num).name) + ' · ' : ''}${rar.label}`, rightChip, 'linear-gradient(135deg,#8B5CF6,#0EA5E9)')}
        <div class="screen-pad ${slideCls}" style="gap:10px;" id="dd-pad">
          <div class="dd-hero" id="dd-hero-box"></div>
          ${liveIds.length > 1 ? `<div class="dd-swipe-hint">Swipe left or right · ${curIdx + 1} / ${liveIds.length}</div>` : ''}
          <div class="dd-pu-card dd-pu-top" id="dd-pu-card"></div>
          <div class="dd-stats" id="dd-stats-box"></div>
          <div class="dd-specs" id="dd-specs-box"></div>
          <div class="card dd-details" style="font-size:12.5px;line-height:1.6;">
            <div class="card-title">DETAILS</div>
            <div id="dd-sex-row">${sexSymbol} ${sexWord}</div>
            <div><b>Bought at:</b> <span id="dd-place" data-did="${esc(curD.id)}">${esc(placeStr)}</span></div>
            <div id="dd-walk-row"></div>
            <div class="muted" style="font-size:11px;">${esc(caughtStr)}</div>
          </div>
          <div class="card">
            <div class="card-title" style="margin-bottom:6px;">Moves</div>
            <div class="dex-move-list">${moveRows}</div>
          </div>
          <div class="dd-team-row">
            <button type="button" class="dd-team-btn" id="dd-team"></button>
            <button type="button" class="dd-lock-btn" id="dd-lock" aria-pressed="false"></button>
          </div>
          <div class="dd-actions">
            <button class="btn-primary" id="dd-repair" style="background:linear-gradient(180deg,#FBBF24,#EA580C);">🔧 Repair</button>
            <button class="btn-primary btn-sky" id="dd-fly">✈️ Fly</button>
            <button class="btn-danger" id="dd-tear">♻ Teardown</button>
          </div>
          <div class="dd-block-note hidden" id="dd-block-note"></div>
          <div class="dd-evo-card" id="dd-evo-card"></div>
          <button class="btn-ghost" data-close>← Back to Drone Bag</button>
        </div>
        <button class="dd-grade-btn" id="dd-grade" type="button" title="Grade this drone" aria-label="Grade this drone"><span class="dd-grade-clip"><img class="dd-grade-face" src="img/npc/robot_lady_b_portrait.webp" alt="" draggable="false" /></span></button>`;
      wireClose(el);
      const gradeBtn = $('#dd-grade', gscreen);
      if (gradeBtn) bindTap(gradeBtn, () => openGradeDrone(gscreen, curD, el));
      el._ddStep = stepDrone;
      const renderDynamic = () => {
        const st = droneStats(curD), crashed = st.hp <= 0, active = curD.id === save.activeDroneId;
        const pct = Math.round(100 * st.hp / st.maxHp);
        const partsTl = curD.mon
          ? `<div class="parts-chip dd-parts-tl" id="dd-parts-chip">${partsIcon(curD.mon, 22)}<span><b>${esc(sp ? sp.name : curD.name)} Parts</b> <span id="dd-parts-qty">×${partsCount(curD.mon)}</span></span></div>`
          : '';
        const navArrows = liveIds.length > 1
          ? `<button type="button" class="dd-swipe-arrow prev" id="dd-prev" aria-label="Previous drone">‹</button><button type="button" class="dd-swipe-arrow next" id="dd-next" aria-label="Next drone">›</button>`
          : '';
        // NWC-EVENT (KEEP-SLIM: drone detail hero uses NWC.cornerBadges for the Red/Shiny/Golden corner logo; inline the logic, keep the red logo for earned drones)
        $('#dd-hero-box', el).innerHTML = `
          <div class="dd-tl">
            <div class="dd-rarity r-${esc(rar.id)}" id="dd-rarity-lbl">${esc(rar.label)}</div>
            ${partsTl}
          </div>
          ${(window.NWC && NWC.cornerBadges) ? NWC.cornerBadges(curD) : (curD.shiny ? '<span class="shiny-corner-logo' + (curD.golden ? ' with-golden' : '') + '" title="Shiny">✦</span>' : '') + (curD.golden ? '<span class="golden-corner-logo" title="Golden">★</span>' : '')}
          ${navArrows}
          <div class="dd-art-wrap">${curD.mon ? levelArcSvg(droneLevel(curD)) : ''}${droneArt(curD, 196, crashed)}</div>
          <div class="dd-namebox">
            <div class="dd-name">${isDroneLocked(curD) ? '<span class="dd-lock-ic" id="dd-name-lock" title="Locked">🔒</span>' : ''}${esc(curD.name)}</div>
            <span class="dd-type-lvl">${sp ? `<span class="type-chip dd-type-sm t-${sp.type}">${sp.icon} ${sp.type}</span>` : ''}${curD.mon ? '<span class="dd-lvl-badge" id="dd-lvl-badge">Lv. ' + fmtLvl(droneLevel(curD)) + '</span>' : ''}</span>
          </div>
          <div style="width:100%;max-width:260px;">
            <div class="row" style="justify-content:space-between;font-size:11px;font-weight:900;color:${crashed ? '#C2410C' : '#15803D'};margin-bottom:3px;">
              <span>${crashed ? 'Crashed · 0/' + st.maxHp : 'HP ' + st.hp + '/' + st.maxHp}</span>
              <span>XP ${fmt(save.xp)}/${fmt(xpNeed(save.level))}</span>
            </div>
            <div class="hp-track"><div class="hp-fill-player" style="width:${pct}%"></div></div>
          </div>`;
        $('#dd-stats-box', el).innerHTML = `
          <div class="dd-stat"><b>${st.maxHp}</b><span>Max HP</span></div>
          <div class="dd-stat"><b>${st.dmg}</b><span>DMG</span></div>
          <div class="dd-stat"><b>${st.def}</b><span>DEF</span></div>`;
        const phys = droneSpecs(curD);
        const specsBox = $('#dd-specs-box', el);
        if (specsBox) specsBox.innerHTML = `
          <div class="dd-spec"><b>${fmtSizeMm(phys.frameMm, { cmAbove: 100 })}</b><span>Frame</span></div>
          <div class="dd-spec"><b>${fmtSizeMm(phys.propMm)}</b><span>Props</span></div>
          <div class="dd-spec"><b>${fmtWeightG(phys.weightG)}</b><span>Weight</span></div>
          <div class="dd-spec"><b>${fmtSpeedKmh(phys.topSpeedKmh)}</b><span>Top Spd</span></div>`;
        const walkRow = $('#dd-walk-row', el);
        if (walkRow) walkRow.innerHTML = curD.mon
          ? `<b>Buddy Walk:</b> ${fmtDist(save.walkPartM || 0, { preferMiles: true, smallMiDec: 2 })} / ${isMetricUnits() ? '1.6 km' : '1.0 mi'} (next Part)`
          : '';
        // Wild catch geotag: a wild drone with no saved city yet gets it looked up now; the line updates if this drone is still shown.
        geoTagDrone(curD, () => { const pl = $('#dd-place', el); if (pl && pl.dataset.did === String(curD.id)) pl.textContent = dronePlaceLine(curD); });
        const repBtn = $('#dd-repair', el), flyBtn = $('#dd-fly', el), tearBtn = $('#dd-tear', el), teamBtn = $('#dd-team', el);
        if (teamBtn) {
          const onT = isOnTeam(curD.id);
          const slotIdx = onT ? save.battleTeam.indexOf(curD.id) + 1 : 0;
          const cnt = (save.battleTeam || []).length;
          teamBtn.classList.toggle('on', onT);
          teamBtn.textContent = onT ? `✓ On Battle Team (Slot ${slotIdx}/${BATTLE_TEAM_MAX}) · Tap to Remove` : `＋ Add to Battle Team (${cnt}/${BATTLE_TEAM_MAX})`;
        }
        if (repBtn) repBtn.disabled = st.hp >= st.maxHp;
        if (flyBtn) { flyBtn.disabled = active; flyBtn.textContent = active ? '✓ Flying' : '✈️ Fly'; }
        const tearWhy = tearDownBlockReason(curD);
        if (tearBtn) tearBtn.disabled = !!tearWhy;
        const lockBtn = $('#dd-lock', el);
        if (lockBtn) {
          const lk = isDroneLocked(curD);
          lockBtn.classList.toggle('on', lk);
          lockBtn.setAttribute('aria-pressed', String(lk));
          lockBtn.innerHTML = lk ? '🔒 Locked' : '🔓 Lock';
          lockBtn.title = lk ? 'Locked: can\'t be traded, gifted or torn down. Tap to unlock.' : 'Lock to protect from trade, gift and teardown';
        }
        const noteEl = $('#dd-block-note', el);
        if (noteEl) {
          const why = tearWhy && !/Active and starter/.test(tearWhy) ? (isDroneLocked(curD) ? '🔒 Locked: can\'t be traded, gifted or torn down.' : '⚔️ On your Battle Team: remove it from the team to tear down, trade or gift.') : '';
          noteEl.textContent = why;
          noteEl.classList.toggle('hidden', !why);
        }
        const pq = $('#dd-parts-qty', el); if (pq && curD.mon) pq.textContent = `×${partsCount(curD.mon)}`;
        const puCard = $('#dd-pu-card', el);
        if (puCard) {
          puCard.outerHTML = powerUpCardHtml(curD) || '<div class="dd-pu-card" id="dd-pu-card"></div>';
          { const pc2 = $('#dd-pu-card', el); if (pc2) hydrate(pc2); }
          const pb = $('#dd-powerup', el);
          if (pb) pb.onclick = () => {
            const fromFrac = arcFrac(droneLevel(curD));
            const res = powerUpDrone(curD);
            if (!res.ok) { toast(res.why || 'Cannot power up', 'warn'); renderDynamic(); return; }
            playSfx('buff');
            refreshDroneViews();
            renderDynamic();
            // Slide the arc dot from where it was to the new level.
            const p0 = arcPoint(fromFrac);
            for (const id of ['#dd-level-arc-dot', '#dd-level-arc-halo']) { const c = $(id, el); if (c) { c.setAttribute('cx', p0.x); c.setAttribute('cy', p0.y); } }
            const fl = $('#dd-level-arc-fill', el); if (fl && fromFrac > 0.002) fl.setAttribute('d', 'M 4 122 A 116 116 0 0 1 ' + p0.x + ' ' + p0.y);
            const p1 = arcPoint(arcFrac(res.to));
            requestAnimationFrame(() => requestAnimationFrame(() => {
              for (const id of ['#dd-level-arc-dot', '#dd-level-arc-halo']) { const c = $(id, el); if (c) { c.setAttribute('cx', p1.x); c.setAttribute('cy', p1.y); c.classList.add('bump'); setTimeout(() => c.classList.remove('bump'), 500); } }
              const f2 = $('#dd-level-arc-fill', el); if (f2) f2.setAttribute('d', 'M 4 122 A 116 116 0 0 1 ' + p1.x + ' ' + p1.y);
            }));
            const badge = $('#dd-lvl-badge', el); if (badge) { badge.classList.add('bump'); setTimeout(() => badge.classList.remove('bump'), 600); }
            if (Math.floor(res.to) > Math.floor(res.from)) {   // idea 6: small pulse when a level is reached
              const a = $('#dd-level-arc', el); if (a) { a.classList.remove('pv-pulse'); void a.getBoundingClientRect(); a.classList.add('pv-pulse'); }
              for (const id of ['#dd-level-arc-dot', '#dd-level-arc-halo']) { const c = $(id, el); if (c) { c.classList.remove('pv-dp'); void c.getBoundingClientRect(); c.classList.add('pv-dp'); } }
            }
            el.querySelectorAll('.dd-stat').forEach(t => { t.classList.remove('pu-flash'); void t.offsetWidth; t.classList.add('pu-flash'); });
          };
        }
        const evoCard = $('#dd-evo-card', el);
        if (evoCard) {
          const ev = evolveStatus(curD);
          evoCard.innerHTML = ev.hidden ? '' : curD.evolved
            ? `<div class="dd-evo-done">✨ Evolved form · ${esc(speciesLabel(curD))}</div>`
            : `<button class="btn-primary dd-evo-btn${ev.ok ? ' ready' : ''}" id="dd-evolve" ${ev.ok ? '' : 'disabled'}>✨ Evolve${ev.ok ? '' : ` <span class="dd-evo-count" id="dd-evo-count">${Math.min(ev.have, ev.parts)}/${ev.parts} Parts</span>`}</button>
               <div class="dd-evo-req ${ev.ok ? 'ok' : ''}">${ev.ok ? `Ready! Uses ${ev.parts} ${esc(ev.baseName)} Parts · one-way` : esc(ev.why)}</div>`;
          const eb = $('#dd-evolve', evoCard);
          if (eb) eb.onclick = () => askEvolve(curD, () => { paintDetail(curD, 0); });
        }
        const ddBox = $('#dd-hero-box', el);
        hydrate(ddBox);
        if (curD.shiny) attachShinyTwinkles(ddBox);
        if (curD.golden) attachShinyTwinkles(ddBox, { golden: true });
        const pBtn = $('#dd-prev', el), nBtn = $('#dd-next', el);
        if (pBtn) pBtn.onclick = ev => { ev.stopPropagation(); stepDrone(-1); };
        if (nBtn) nBtn.onclick = ev => { ev.stopPropagation(); stepDrone(1); };
      };
      renderDynamic();
      el._refresh = renderDynamic;
      installHorizontalSwipe($('#dd-pad', el), () => stepDrone(-1), () => stepDrone(1));
      const dexJump = $('#dd-dex-jump', el);
      if (dexJump && curD.mon) {
        dexJump.onclick = () => {
          const bagMonOrder = liveIds.map(id => {
            const item = save.drones.find(x => x.id === id);
            return item && item.mon ? dexKey(item.mon, item.evolved) : null;
          }).filter(Boolean);
          openDexEntry(dexKey(curD.mon, curD.evolved), bagMonOrder.length ? bagMonOrder : visibleDexList().map(x => x.key));
        };
      }
      const teamBtn = $('#dd-team', el);
      if (teamBtn) teamBtn.onclick = () => {
        const res = toggleTeamMember(curD.id);
        if (!res.full && !res.blocked) toast(res.onTeam ? `${curD.name} added to Battle Team!` : `${curD.name} removed from Battle Team`, res.onTeam ? 'good' : '');
      };
      const lockBtnEl = $('#dd-lock', el);
      if (lockBtnEl) lockBtnEl.onclick = () => {
        const wasLocked = isDroneLocked(curD);
        const now = setDroneLocked(curD, !wasLocked);
        if (now === wasLocked) return;   // t511: blocked (pending trade), setDroneLocked already explained why
        toast(now ? `🔒 ${curD.name} locked` : `🔓 ${curD.name} unlocked`, now ? 'good' : '');
        refreshDroneViews();
        renderDynamic();
      };
      const repBtn = $('#dd-repair', el);
      if (repBtn) repBtn.onclick = () => openRepair(curD, false);
      const flyBtn = $('#dd-fly', el);
      if (flyBtn) flyBtn.onclick = () => {
        if (isDronePendingTrade(curD)) { toast('In a pending trade. Cancel it first.', 'warn'); return; }   // fix #14
        save.activeDroneId = curD.id; persist(); refreshDroneViews();
        toast(`${curD.name} is now your active whoop!`, 'good');
        closeTop();
      };
      if (gdKeep) {   // IV swipe: put her back on top, unchanged, and point her readout at the new drone
        gscreen.appendChild(gdKeep);
        if (typeof gdKeep._gradeShow === 'function') gdKeep._gradeShow(curD);
      }
      const tearBtn = $('#dd-tear', el);
      if (tearBtn) tearBtn.onclick = () => {
        const spLabel = sp ? sp.name : curD.name;
        openConfirmModal({
          title: `Teardown for ${curD.name} Parts?`,
          message: curD.mon
            ? `Recycle ${curD.name} for 1× ${spLabel} Parts (saved for evolutions). This whoop is gone for good.`
            : `Recycle ${curD.name}? This whoop is gone for good.`,
          confirmLabel: 'Teardown',
          cancelLabel: 'Cancel',
          danger: true,
          onConfirm: () => {
            const why = tearDownBlockReason(curD);   // fix #5/#14: re-check at confirm time (a trade may have started meanwhile)
            if (why || !save.drones.includes(curD)) { toast(why || 'That whoop is no longer in your bag.', 'warn'); return; }
            save.drones = save.drones.filter(x => x !== curD);
            save.journal.teardowns = (save.journal.teardowns || 0) + 1;
            noteTeardownDay(1);
            dailyNote('teardown');
            removeFromTeam(curD.id);
            if (curD.mon) {
              const total = addSpeciesParts(curD.mon, 1);
              const pc = partsColorFor(curD.mon);
              persist(); closeTop(); refreshDroneViews();
              showCustomOrb('parts', pc.p, pc.a);
              toast(`♻️ Tore down ${curD.name} · +1 ${spLabel} Parts (×${total})`, 'good');
            } else {
              persist(); closeTop(); refreshDroneViews();
              toast('Recycled for spare parts');
            }
            gainXp(8); persist();
          }
        });
      };
    };

    paintDetail(d, 0);
  }
  const DRONE_SORT_MODES = [
    { id: 'recent', short: 'New', badge: '🕒', label: 'Recently caught' },
    { id: 'az', short: 'A–Z', badge: 'AZ', label: 'A–Z by name' },
    { id: 'dex', short: 'Dex #', badge: '#', label: 'Dex # ascending' },
    { id: 'rarity', short: 'Rarity', badge: '★', label: 'Rarity (rarest first)' },
    { id: 'hp', short: 'HP', badge: '♥', label: 'Overall HP (highest first)' },
    { id: 'evolved', short: 'Evolved', badge: '⚡', label: 'Evolved only (highest HP first)' },
    { id: 'canevolve', short: 'Can Evolve', badge: '<svg class="db-sort-evo-ico" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" style="display:block"><rect x="2.4" y="16.2" width="5.4" height="5.4" rx="1.5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-width="2"/><rect x="13.2" y="9.6" width="8.4" height="8.4" rx="2.2" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-width="2"/><path d="M6.2 12.6 C7.6 8.4 9.6 6.2 13.4 5.2" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-width="2.2"/><path d="M10.4 3.6 L14.2 5 L12.6 8.6" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-width="2.2"/></svg>', label: 'Can Evolve only (enough Parts, highest HP first)' }
  ];
  const RARITY_RANK = { mythic: 5, legendary: 5, epic: 4, rare: 3, uncommon: 2, common: 1 };
  const AZ_COLLATOR = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
  function sortDrones(list, mode = (save.settings && save.settings.droneSort) || 'recent') {
    // Xmas update K: 'evolved' shows ONLY evolved drones, highest overall HP first.
    if (mode === 'evolved') { list = list.filter(d => d && d.evolved); mode = 'hp'; }
    // 'canevolve' shows ONLY drones that can evolve right now: same check as the Evolve button (evolveStatus),
    // minus the in-battle block (you can't evolve mid-battle, but the bag's battle swap still lists them).
    if (mode === 'canevolve') { list = list.filter(d => canEvolveNow(d)); mode = 'hp'; }
    const indexed = list.map((d, i) => ({ d, i }));
    indexed.sort((a, b) => {
      if (mode === 'az') {
        // t511: full name A-Z (case/accent-insensitive, natural), so same-name drones sit together;
        // then OVERALL (max) health high to low, regardless of current HP / crashed; then current HP, then id
        const cmp = AZ_COLLATOR.compare(a.d.name || '', b.d.name || '');
        if (cmp) return cmp;
        const sa = droneStats(a.d), sb = droneStats(b.d);
        return ((sb.maxHp || 0) - (sa.maxHp || 0))
          || ((sb.hp || 0) - (sa.hp || 0))
          || String(a.d.id || '').localeCompare(String(b.d.id || ''))
          || (a.i - b.i);
      }
      if (mode === 'dex') {
        const cmp = (a.d.mon || 999) - (b.d.mon || 999);
        return cmp || (a.d.name || '').localeCompare(b.d.name || '') || (a.i - b.i);
      }
      if (mode === 'rarity') {
        const ra = RARITY_RANK[String(a.d.rarity || 'common').toLowerCase()] || 0;
        const rb = RARITY_RANK[String(b.d.rarity || 'common').toLowerCase()] || 0;
        return (rb - ra) || ((a.d.mon || 999) - (b.d.mon || 999)) || (a.d.name || '').localeCompare(b.d.name || '') || (a.i - b.i);
      }
      if (mode === 'hp') {
        const ha = droneStats(a.d).maxHp || 0;
        const hb = droneStats(b.d).maxHp || 0;
        return (hb - ha) || ((a.d.mon || 999) - (b.d.mon || 999)) || (a.d.name || '').localeCompare(b.d.name || '') || (a.i - b.i);
      }
      const ta = a.d.caughtAt || 0, tb = b.d.caughtAt || 0;
      return (tb - ta) || (b.i - a.i);
    });
    return indexed.map(x => x.d);
  }
  // t505: Drone Bag tile names render big (CSS 16px); a name that doesn't fit its tile shrinks to fit (min 10px).
  // One batched read pass then one write pass per render (no per-frame work, no layout thrash).
  const TILE_NAME_MAX = 16, TILE_NAME_MIN = 10;
  function fitTileNames(root) {
    const els = Array.from(root.querySelectorAll('.dt-name-tx'));
    if (!els.length) return;
    const jobs = [];
    for (const n of els) {
      const cw = n.clientWidth, sw = n.scrollWidth;
      if (cw > 0 && sw > cw) jobs.push([n, Math.max(TILE_NAME_MIN, Math.floor(TILE_NAME_MAX * (cw / sw) * 0.96 * 10) / 10)]);
    }
    for (const [n, px] of jobs) n.style.fontSize = px + 'px';
    if (!root._fitFontsHook && document.fonts && document.fonts.status === 'loading') {
      root._fitFontsHook = true;   // web fonts changed the text width after first paint: refit once
      document.fonts.ready.then(() => {
        if (!root.isConnected) return;
        root.querySelectorAll('.dt-name-tx').forEach(n => { n.style.fontSize = ''; });
        fitTileNames(root);
      }).catch(() => {});
    }
  }
  function openDroneBag(repairKey, swapOpts) {
    const bSwap = !!(swapOpts && swapOpts.battleSwap);
    const forced = !!(swapOpts && swapOpts.forced);
    const pickBuddy = !!(swapOpts && swapOpts.pickBuddy);   // CA-23: opened from the Character screen's buddy picture
    const tp = (swapOpts && swapOpts.tradePick) || null;    // t496: trade / gift picker ({ title, sub, blockFor(d), onPick(d), incoming })
    let selectMode = false;
    let teamEditMode = false;
    const selected = new Set();
    let suppressClickId = null;
    const subText = () => tp ? (tp.sub || 'Pick a whoop') : pickBuddy ? 'Tap a whoop to make it your buddy'
      : bSwap ? (forced ? 'Pick a healthy Battle Team whoop to continue' : 'Pick a Battle Team whoop to swap in (uses 1 turn)')
      : repairKey ? `Tap a whoop to use ${D.ITEMS[repairKey].name} (×${save.items[repairKey] || 0})`
      : teamEditMode ? 'Tap whoops to add/remove from your 3-drone Battle Team'
      : selectMode ? 'Tap drones to select · active & starter stay safe'
      : 'Tap to inspect · hold a tile for batch teardown';
    const curSort = () => (save.settings && DRONE_SORT_MODES.some(m => m.id === save.settings.droneSort)) ? save.settings.droneSort : 'recent';
    const sortButtons = DRONE_SORT_MODES.map(m =>
      `<button type="button" class="db-sort-opt ${curSort() === m.id ? 'active' : ''}" data-sort="${m.id}" title="${esc(m.label)}">${m.badge}</button>`
    ).join('');
    const tierCfg = bagTierConfigFor(save);
    const hdrColor = tp ? 'linear-gradient(135deg,#8B5CF6,#F97316)' : tierCfg && tierCfg.fx === 'rainbow'
      ? 'linear-gradient(135deg,#EF4444,#F59E0B,#22C55E,#0EA5E9,#A855F7)'
      : tierCfg && tierCfg.packColor && tierCfg.packColor !== '#F8FAFC'
      ? `linear-gradient(135deg,${tierCfg.packColor},${tierCfg.packAccent || '#0EA5E9'})`
      : 'linear-gradient(135deg,#64748B,#0EA5E9)';
    const chipBg = tierCfg && tierCfg.packColor !== '#F8FAFC' ? 'rgba(255,255,255,0.92)' : '#F1F5F9';
    const chipFg = tierCfg && tierCfg.packColor !== '#F8FAFC' ? '#0F172A' : '#334155';
    const tierBadgeBtn = '';   // t329u: removed (Tiers stay reachable from the shop)
    const bagCompact = !bSwap && !repairKey && !pickBuddy && !tp;
    const html = `${(bagCompact ? (h => h.replace('class="sub-header"', 'class="sub-header compact"')) : (h => h))(header(bagCompact ? '' : (tp ? ICON_FRIENDS : '🛸'), tp ? (tp.title || 'Pick a whoop') : pickBuddy ? 'Pick Buddy' : bSwap ? 'Swap Whoop' : (tierCfg ? tierCfg.name : 'Drone Bag'), bagCompact ? '' : subText(), `<div style="display:flex;align-items:center;gap:6px;">${tierBadgeBtn}<span class="soft-chip" id="db-cap-chip" style="background:${chipBg};color:${chipFg};font-size:13px;font-weight:900;">${bagCount()}/${save.droneBag.cap || 1}</span></div>`, hdrColor))}
      <div class="screen-pad" style="gap:10px;">
        ${tp && tp.incoming ? `<div class="trade-offer-card" id="trade-their-offer">
          <div class="friends-me-label">They offered</div>
          <div class="trade-offer-row">${droneArt(tp.incoming, 56)}<div class="grow"><div class="friends-name">${esc(tp.incoming.name || 'Whoop')}${variantPills(tp.incoming)}</div>
            <div class="friends-sub">${esc(tradeLabel(tp.incoming))}</div></div></div>
        </div>` : ''}
        ${!bSwap && !repairKey && !pickBuddy && !tp ? '<div class="db-team-bar" id="db-team-bar"></div>' : ''}
        <div class="db-sort-bar">
          <button type="button" class="db-sort-btn" id="db-sort-btn" aria-expanded="false"></button>
          <div class="db-sort-tray" id="db-sort-tray">${sortButtons}</div>
        </div>
        <div class="db-select-bar hidden" id="db-select-bar">
          <div style="font-size:12.5px;font-weight:1000;color:#991B1B;" id="db-sel-count">0 selected</div>
          <div style="display:flex;gap:6px;align-items:center;">
            <button type="button" class="btn-ghost" id="db-sel-all" style="padding:5px 9px;font-size:11px;">Select All</button>
            <button type="button" class="btn-ghost" id="db-sel-cancel" style="padding:5px 9px;font-size:11px;">Cancel</button>
          </div>
        </div>
        <div class="drone-grid" id="db-grid"></div>
        <button class="btn-ghost" data-close>Back</button>
      </div>
      <button type="button" class="btn-danger db-tear-fab hidden" id="db-sel-tear" disabled>♻ Teardown</button>`;
    const el = openLayer(html, { bags: false, battleSwap: bSwap, onClose: () => { if (swapOpts && swapOpts.afterClose) swapOpts.afterClose(); if (bSwap && forced && fight && !fight.over && droneStats(fight.drone).hp <= 0) { const ko = fq('#f2-ko'); if (ko) ko.classList.remove('hidden'); } } });
    wireClose(el);
    const tbBtn = $('#db-tiers-btn', el);
    if (tbBtn) tbBtn.onclick = () => openBagUpgrades({ onBought: () => { closeTop(); openDroneBag(repairKey, swapOpts); } });
    let trayOpen = false;
    const syncSelectBar = () => {
      for (const id of Array.from(selected)) {
        const dr = save.drones.find(x => x.id === id);
        if (!canTearDownDrone(dr)) selected.delete(id);
      }
      const bar = $('#db-select-bar', el);
      const cnt = $('#db-sel-count', el);
      const tear = $('#db-sel-tear', el);
      const allBtn = $('#db-sel-all', el);
      if (bar) bar.classList.toggle('hidden', !selectMode);
      const padEl = $('.screen-pad', el);
      if (padEl) padEl.classList.toggle('db-selecting', selectMode);
      if (cnt) cnt.textContent = `${selected.size} selected`;
      if (tear) {
        tear.classList.toggle('hidden', !selectMode);
        tear.disabled = selected.size === 0;
        tear.textContent = selected.size ? `♻ Teardown (${selected.size})` : '♻ Teardown';
      }
      if (allBtn) {
        const eligible = save.drones.filter(canTearDownDrone);
        const allPicked = eligible.length > 0 && eligible.every(d => selected.has(d.id));
        allBtn.textContent = allPicked ? 'Clear' : 'Select All';
      }
    };
    // Keep the bag scroller where it was across rebuilds (background refreshDroneViews,
    // entering/leaving select mode, sort changes). Toggling a tile must not jump the list.
    let bagScrollRaf = 0;
    const bagPad = () => $('.screen-pad', el);
    const withBagScroll = fn => {
      const pad = bagPad();
      const y = pad ? pad.scrollTop : 0;
      if (bagScrollRaf) { cancelAnimationFrame(bagScrollRaf); bagScrollRaf = 0; }
      try { fn(); } finally {
        if (pad) pad.scrollTop = y;
        bagScrollRaf = requestAnimationFrame(() => { bagScrollRaf = 0; if (pad) pad.scrollTop = y; });
      }
    };
    const paintTileSelect = (tile, isSel) => {
      if (!tile) return;
      tile.classList.toggle('selected', !!isSel);
      const check = tile.querySelector('.dt-check');
      if (check && !tile.classList.contains('unselectable')) check.textContent = isSel ? '✓' : '';
    };
    const syncTileSelections = () => {
      const grid = $('#db-grid', el);
      if (grid) {
        grid.querySelectorAll('[data-tile]').forEach(tile => {
          const d = save.drones.find(x => x.id === tile.dataset.tile);
          paintTileSelect(tile, selectMode && canTearDownDrone(d) && selected.has(tile.dataset.tile));
        });
      }
      syncSelectBar();
    };
    const syncSortUi = () => {
      const mode = curSort();
      const meta = DRONE_SORT_MODES.find(m => m.id === mode) || DRONE_SORT_MODES[0];
      const btn = $('#db-sort-btn', el), tray = $('#db-sort-tray', el);
      if (btn) { btn.textContent = `⇅ Sort · ${meta.short}`; btn.classList.toggle('open', trayOpen); btn.setAttribute('aria-expanded', String(trayOpen)); }
      if (tray) {
        tray.classList.toggle('open', trayOpen);
        if (trayOpen) {
          const active = tray.querySelector('.db-sort-opt.active') || tray.querySelector('.db-sort-opt[data-sort="evolved"]');
          // Only move the chip tray sideways. scrollIntoView can yank the bag's vertical scroller.
          if (active) requestAnimationFrame(() => {
            const tRect = tray.getBoundingClientRect(), cRect = active.getBoundingClientRect(), pad = 8;
            if (cRect.left < tRect.left + pad) tray.scrollLeft += cRect.left - tRect.left - pad;
            else if (cRect.right > tRect.right - pad) tray.scrollLeft += cRect.right - tRect.right + pad;
          });
        }
      }
      el.querySelectorAll('.db-sort-opt').forEach(o => o.classList.toggle('active', o.dataset.sort === mode));
    };
    // Keep horizontal swipes on the chip tray from being stolen by the bag's vertical scroller.
    const sortTray = $('#db-sort-tray', el);
    if (sortTray && !sortTray._panBound) {
      sortTray._panBound = true;
      let startX = 0, startY = 0, horiz = null;
      sortTray.addEventListener('touchstart', ev => {
        const t = ev.touches[0];
        if (!t) return;
        startX = t.clientX; startY = t.clientY; horiz = null;
      }, { passive: true });
      sortTray.addEventListener('touchmove', ev => {
        if (!sortTray.classList.contains('open') || ev.touches.length !== 1) return;
        const t = ev.touches[0];
        const dx = t.clientX - startX, dy = t.clientY - startY;
        if (horiz == null && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) horiz = Math.abs(dx) >= Math.abs(dy);
        if (horiz) ev.stopPropagation();
      }, { passive: true });
    }
    const renderTeamBar = () => {
      const bar = $('#db-team-bar', el);
      if (!bar) return;
      const team = teamDrones();
      bar.classList.toggle('editing', teamEditMode);
      const slotsHtml = [0, 1, 2].map(idx => {
        const d = team[idx];
        if (!d) {
          return `<div class="db-team-slot" data-team-slot="${idx}"><span class="db-team-slot-num">#${idx + 1}</span><span class="db-team-empty">＋ Empty</span></div>`;
        }
        const crashed = droneStats(d).hp <= 0;
        return `<div class="db-team-slot filled ${crashed ? 'crashed' : ''}" data-team-slot="${idx}" data-team-id="${d.id}">
          <span class="db-team-slot-num">#${idx + 1}</span>
          <button type="button" class="db-team-slot-x" data-team-rm="${d.id}" aria-label="Remove ${esc(d.name)}">×</button>
          <div>${droneArt(d, 34, crashed)}</div>
          <div class="db-team-slot-name">${esc(d.name)}</div>
        </div>`;
      }).join('');
      bar.innerHTML = `<div class="db-team-head">
        <span class="db-team-title">⚔️ Battle Team (${team.length}/${BATTLE_TEAM_MAX})</span>
        <button type="button" class="db-team-edit-btn ${teamEditMode ? 'on' : ''}" id="db-team-edit-btn">${teamEditMode ? 'Done' : 'Edit Team'}</button>
      </div>
      <div class="db-team-slots">${slotsHtml}</div>`;
      hydrate(bar);
      const editBtn = $('#db-team-edit-btn', bar);
      if (editBtn) editBtn.onclick = () => { selectMode = false; selected.clear(); teamEditMode = !teamEditMode; renderTiles(); };
      bar.querySelectorAll('[data-team-rm]').forEach(x => x.onclick = ev => {
        ev.stopPropagation();
        toggleTeamMember(x.dataset.teamRm);
      });
      bar.querySelectorAll('[data-team-slot]').forEach(slot => slot.onclick = () => {
        if (!slot.dataset.teamId) {
          teamEditMode = true; selectMode = false; selected.clear(); renderTiles();
        } else if (!teamEditMode) {
          const dr = save.drones.find(x => x.id === slot.dataset.teamId);
          if (dr) openDroneDetail(dr, { listIds: team.map(x => x.id) });
        }
      });
    };
    const renderTiles = () => {
      withBagScroll(() => {
      // t496: heal items (glue / iron) only list drones that are below full health
      const sourcePool = bSwap ? teamDrones() : (repairKey ? save.drones.filter(isHurtDrone) : save.drones);
      const sortMode = ((curSort() === 'evolved' || curSort() === 'canevolve') && (bSwap || repairKey)) ? 'hp' : curSort();   // never hide team/repair picks
      const sorted = sortDrones(sourcePool, sortMode);
      const sortedIds = sorted.map(x => x.id);
      const subEl = $('.sub-subtitle', el), capEl = $('#db-cap-chip', el);
      if (subEl) subEl.textContent = subText();
      if (capEl) capEl.textContent = `${bagCount()}/${save.droneBag.cap || 1}`;
      renderTeamBar();
      syncSelectBar();
      const grid = $('#db-grid', el);
      if (repairKey && !sorted.length) {
        grid.innerHTML = `<div class="db-empty" id="db-empty"><div class="db-empty-ico">💚</div><div class="db-empty-t">All your drones are at full health</div><div class="db-empty-s">Nothing to repair right now. Your ${esc(D.ITEMS[repairKey].name)} is safe.</div></div>`;
        syncSortUi();
        return;
      }
      if (sortMode === 'evolved' && !sorted.length) {
        grid.innerHTML = `<div class="db-empty" id="db-empty"><div class="db-empty-ico">⚡</div><div class="db-empty-t">No evolved drones yet</div><div class="db-empty-s">Evolve a whoop and it shows up here. Pick another sort to see your whole bag.</div></div>`;
        syncSortUi();
        return;
      }
      if (sortMode === 'canevolve' && !sorted.length) {
        grid.innerHTML = `<div class="db-empty" id="db-empty"><div class="db-empty-ico">✨</div><div class="db-empty-t">No drones ready to evolve</div><div class="db-empty-s">Collect enough Parts for a drone and it shows up here. Pick another sort to see your whole bag.</div></div>`;
        syncSortUi();
        return;
      }
      grid.innerHTML = sorted.map(d => {
        const st = droneStats(d), crashed = st.hp <= 0, active = bSwap && fight ? d.id === fight.drone.id : d.id === save.activeDroneId;
        const pct = Math.round(100 * st.hp / st.maxHp);
        const swapAttr = bSwap && !active && !crashed ? `data-swap="${d.id}"` : '';
        const fixAttr = repairKey ? `data-fix="${d.id}"` : '';
        const onT = isOnTeam(d.id);
        const teamIdx = onT ? save.battleTeam.indexOf(d.id) + 1 : 0;
        const eligible = canTearDownDrone(d);
        const isSel = selectMode && eligible && selected.has(d.id);
        let tpBlock = null;
        if (tp) tpBlock = tp.blockFor ? tp.blockFor(d) : null;
        const unSelCls = (selectMode && !eligible) || tpBlock ? 'unselectable' : '';
        const blockWhy = tp ? (tpBlock ? tpBlock.message : '') : (selectMode && !eligible ? tearDownBlockReason(d) : '');
        const whyShort = tp ? ({ team: 'On Team', locked: 'Locked', last: 'Last drone', pending: 'Pending', shiny: 'Shiny', golden: 'Golden', mythic: 'Mythic', active: 'Active' }[tpBlock && tpBlock.code] || 'Blocked')
          : (/Battle Team/.test(blockWhy) ? 'On Team' : /Locked/.test(blockWhy) ? 'Locked' : 'Active');
        const corner = d.shiny || d.golden || selectMode || (onT && !bSwap);   // t505: corner badge present -> keep the name clear of it
        // NWC-EVENT (KEEP-SLIM: drone tile uses NWC.cornerBadges, same as the detail screen)
        return `<button type="button" class="drone-tile ${corner ? 'has-corner' : ''} ${active ? 'active' : ''} ${onT ? 'on-team' : ''} ${crashed ? 'crashed' : ''} ${isSel ? 'selected' : ''} ${unSelCls}" data-tile="${d.id}" ${swapAttr} ${fixAttr}${tp && tpBlock ? ' disabled aria-disabled="true"' : ''}${blockWhy ? ` title="${esc(blockWhy)}"` : ''}>
          ${selectMode ? `<span class="dt-check">${isSel ? '✓' : (eligible ? '' : '🔒')}</span>` : (onT && !bSwap ? `<span class="dt-team-badge">T${teamIdx}</span>` : '')}
          ${(window.NWC && NWC.cornerBadges) ? NWC.cornerBadges(d) : (d.shiny ? '<span class="shiny-corner-logo' + (d.golden ? ' with-golden' : '') + '" title="Shiny">✦</span>' : '') + (d.golden ? '<span class="golden-corner-logo" title="Golden">★</span>' : '')}
          <div class="dt-name">${isDroneLocked(d) ? '<span class="dt-lock" title="Locked">🔒</span>' : ''}<span class="dt-name-tx">${esc(d.name || 'Whoop')}</span></div>
          <div class="dt-art">${droneArt(d, 58, crashed, false, true)}</div>
          ${blockWhy ? `<span class="dt-why">${whyShort}</span>` : ''}
          <div class="dt-hp">
            <div class="hp-track" style="height:5px;"><div class="hp-fill-player" style="width:${pct}%"></div></div>
            <div class="dt-hp-txt">${st.hp}/${st.maxHp}</div>
          </div>
        </button>`;
      }).join('');
      hydrate(grid);
      fitTileNames(grid);
      grid.querySelectorAll('[data-tile]').forEach(b => {
        const id = b.dataset.tile;
        if (!bSwap && !repairKey && !pickBuddy && !tp) {
          let holdTimer = null, sx = 0, sy = 0;
          const clearHold = () => { if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } };
          b.addEventListener('pointerdown', ev => {
            if (ev.button && ev.button !== 0) return;
            sx = ev.clientX; sy = ev.clientY;
            clearHold();
            holdTimer = setTimeout(() => {
              holdTimer = null;
              suppressClickId = id;
              selectMode = true;
              const dr = save.drones.find(x => x.id === id);
              if (canTearDownDrone(dr)) selected.add(id);
              else toast(tearDownBlockReason(dr) || 'That drone cannot be selected', 'warn');
              renderTiles();
            }, 460);
          });
          b.addEventListener('pointermove', ev => {
            if (holdTimer && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 10) clearHold();
          });
          b.addEventListener('pointerup', clearHold);
          b.addEventListener('pointercancel', clearHold);
        }
        b.onclick = () => {
          if (suppressClickId === id) { suppressClickId = null; return; }
          const d = save.drones.find(x => x.id === id);
          if (!d) return;
          if (tp) {
            const why = (tp.blockFor && tp.blockFor(d));
            if (why) { toast(why.message, 'warn'); return; }
            tp.onPick(d);
            return;
          }
          if (selectMode) {
            if (!canTearDownDrone(d)) { toast(tearDownBlockReason(d) || 'That drone cannot be torn down', 'warn'); return; }
            if (selected.has(d.id)) selected.delete(d.id); else selected.add(d.id);
            paintTileSelect(b, selected.has(d.id));
            syncSelectBar();
            return;
          }
          if (teamEditMode) {
            const res = toggleTeamMember(d.id);
            if (!res.full && !res.blocked) toast(res.onTeam ? `${d.name} added to Battle Team!` : `${d.name} removed from Battle Team`, res.onTeam ? 'good' : '');
            return;
          }
          if (pickBuddy) {
            if (d.id === save.activeDroneId) { toast(`${d.name} is already your buddy`); closeTop(); return; }
            if (isDronePendingTrade(d)) { toast('In a pending trade. Cancel it first.', 'warn'); return; }   // fix #14
            save.activeDroneId = d.id; persist(); refreshDroneViews();
            toast(`${d.name} is now your buddy!`, 'good');
            closeTop();
            return;
          }
          if (bSwap) {
            if (fight && d.id === fight.drone.id) { toast('Already flying!'); return; }
            if (droneStats(d).hp <= 0) { toast('Crashed — needs repair!', 'warn'); return; }
            closeTop(); swapDroneIntoFight(d, !forced);
          } else if (repairKey) {
            applyRepair(d, repairKey);
          } else {
            openDroneDetail(d, { listIds: sortedIds });
          }
        };
      });
      syncSortUi();
      });
    };
    el._refresh = renderTiles;
    $('#db-sel-cancel', el).onclick = () => { selectMode = false; selected.clear(); renderTiles(); };
    $('#db-sel-all', el).onclick = () => {
      const eligible = save.drones.filter(canTearDownDrone);
      const allPicked = eligible.length > 0 && eligible.every(d => selected.has(d.id));
      selected.clear();
      if (!allPicked) eligible.forEach(d => selected.add(d.id));
      syncTileSelections();
    };
    $('#db-sel-tear', el).onclick = () => {
      let targets = save.drones.filter(d => selected.has(d.id) && canTearDownDrone(d));
      if (!targets.length) return;
      let n = targets.length;
      openConfirmModal({
        title: `Teardown ${n} ${n === 1 ? 'drone' : 'drones'} for Parts?`,
        message: `Each drone gives 1 Parts box of its species. Torn-down drones are gone for good.`,
        confirmLabel: 'Teardown',
        cancelLabel: 'Cancel',
        danger: true,
        onConfirm: () => {
          targets = targets.filter(d => save.drones.includes(d) && canTearDownDrone(d));   // fix #5/#14: re-check at confirm time
          if (!targets.length) { toast('Nothing left to tear down.', 'warn'); return; }
          n = targets.length;
          save.journal.teardowns = (save.journal.teardowns || 0) + n;
          noteTeardownDay(n);
          for (let i = 0; i < n; i++) dailyNote('teardown');
          const rmIds = new Set(targets.map(d => d.id));
          save.drones = save.drones.filter(d => !rmIds.has(d.id));
          for (const id of rmIds) removeFromTeam(id);
          const orbShown = new Set();
          let partsGained = 0;
          for (const td of targets) {
            if (td.mon) {
              addSpeciesParts(td.mon, 1);
              partsGained++;
              if (!orbShown.has(td.mon)) {
                orbShown.add(td.mon);
                const pc = partsColorFor(td.mon);
                showCustomOrb('parts', pc.p, pc.a);
              }
            }
          }
          gainXp(8 * n);
          selectMode = false;
          selected.clear();
          persist();
          refreshDroneViews();
          toast(`♻️ Tore down ${n} ${n === 1 ? 'drone' : 'drones'} · +${partsGained} Parts`, 'good');
        }
      });
    };
    $('#db-sort-btn', el).onclick = () => { trayOpen = !trayOpen; syncSortUi(); };
    el.querySelectorAll('.db-sort-opt').forEach(o => o.onclick = () => {
      save.settings.droneSort = o.dataset.sort;
      trayOpen = false;
      syncSortUi();
      persist();
      renderTiles();
    });
    renderTiles();
    return el;
  }

  // ------------------------------------------------------------------ flying whoops: keep the 4 props spinning (fight + floating win/lose)
  let spinRaf = 0;
  function paintSpinCanvas(c, t) {
    const kind = c.dataset.draw;
    const opts = JSON.parse(c.dataset.c || '{}');
    if (c.dataset.sad) opts.happy = false;
    const down = c.closest && c.closest('.down');
    opts.spin = down ? null : t * 0.052; // ~8 rev/s
    const tr = c.dataset.t ? JSON.parse(c.dataset.t) : {};
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    const sz = Math.min(c.width, c.height);
    if (kind === 'whoopback') S.drawWhoopBack(ctx, c.width / 2, c.height * 0.5, sz * (tr.wings ? 0.66 : 0.82), opts, tr);
    else if (kind === 'whoop') {
      if (c.dataset.t) S.drawMonsterWhoop(ctx, c.width / 2, c.height / 2 + sz * 0.04, sz * (tr.wings ? 0.7 : 0.8), opts, tr);
      else S.drawCritterWhoop(ctx, c.width / 2, c.height / 2, sz * 0.92, opts);
    } else if (kind === 'scene') {
      S.drawWildPilotScene(c, c.dataset.name, c.dataset.mode, 0, c.dataset.c ? JSON.parse(c.dataset.c) : null, t);
    } else if (kind === 'gymscene') {
      S.drawGymScene(c, c.dataset.leader, c.dataset.mon || '', t, c.dataset.partner || '');
    }
  }
  function ensureSpinLoop() {
    if (spinRaf) return;
    const loop = (t) => {
      const els = document.querySelectorAll('canvas[data-spin]');
      if (!els.length) { spinRaf = 0; return; }
      els.forEach(c => { try { paintSpinCanvas(c, t); } catch (e) { } });
      spinRaf = requestAnimationFrame(loop);
    };
    spinRaf = requestAnimationFrame(loop);
  }

  // ------------------------------------------------------------------ item orbs (the ONLY item-received notice)
  let orbHold = [];
  function addItems(obj) { for (const [k, q] of Object.entries(obj)) save.items[k] = (save.items[k] || 0) + q; persist(); refreshItemBags(); }
  function awardItems(obj, arrived) {
    addItems(obj);
    if (levelUpShowing) { orbHold.push(obj); return; }
    showOrbs(obj, arrived);
  }
  function showCustomOrb(kind, primary, accent) {
    if (levelUpShowing) return;
    const col = $('#orbs');
    if (!col) return;
    const orb = document.createElement('div');
    orb.className = 'item-orb arrived';
    orb.innerHTML = iconCanvas(kind, primary, accent, 34);
    col.appendChild(orb); hydrate(orb);
    setTimeout(() => {
      orb.classList.add('pop');
      setTimeout(() => orb.remove(), 420);
    }, 3600 * SLOWMO);
  }
  function showOrbs(obj, arrived) {
    const col = $('#orbs');
    const keys = []; for (const [k, q] of Object.entries(obj)) for (let i = 0; i < q; i++) keys.push(k);
    keys.slice(0, 9).forEach((k, i) => {
      const it = D.ITEMS[k];
      const orb = document.createElement('div');
      orb.className = 'item-orb' + (arrived ? ' arrived' : '');
      orb.style.animationDelay = `${i * 110}ms`;
      orb.innerHTML = it.img ? itemIcon(k, 34) : iconCanvas(it.icon, it.p, it.a, 34);
      col.appendChild(orb); hydrate(orb);
      setTimeout(() => {
        orb.classList.add('pop');
        setTimeout(() => orb.remove(), 420);
      }, (3600 + Math.random() * 800) * SLOWMO);
    });
  }

  // ------------------------------------------------------------------ level-up medallion
  let levelUpShowing = false;
  const levelQueue = [];
  function queueLevelUp(from, to, reward) {
    addItems(reward);
    const last = levelQueue[levelQueue.length - 1];
    if (last && !last.started) { last.to = to; for (const [k, q] of Object.entries(reward)) last.reward[k] = (last.reward[k] || 0) + q; }
    else levelQueue.push({ from, to, reward: Object.assign({}, reward) });
    if (!levelUpShowing) setTimeout(nextLevelUp, 250);
  }
  function nextLevelUp() {
    if (levelUpShowing) return;
    const lu = levelQueue.shift();
    if (!lu) return;
    lu.started = true; levelUpShowing = true;
    const k = SLOWMO;
    const wrap = $('#levelup');
    // Timeline (~4.8 s): medallion pops (0–0.6 s) · old number wobbles & glows (1.3 s) · the new GOLDEN number
    // blasts through from behind and the old one breaks into chunky shards (2.0 s) · confetti · tap to close from
    // 3.9 s · auto-close at 4.8 s. No drawn crack lines.
    wrap.innerHTML = `<div class="lu-backdrop"></div><div class="lu-rays"></div>
      <div class="lu-center">
        <div class="lu-title">LEVEL UP!</div>
        <div class="lu-medal" style="animation-duration:${620 * k}ms">
          <div class="lu-ring"></div>
          <canvas class="lu-prop" width="360" height="360"></canvas>
          <div class="lu-glow"></div>
          <div class="lu-num gold">${lu.to}</div>
          <div class="lu-num old">${lu.from}</div>
          <div class="lu-shards"></div>
        </div>
        <div class="lu-sub">Pilot Level ${lu.to} / ${D.MAX_LEVEL}</div>
      </div>
      <div class="lu-confetti"></div>`;
    playSfx('levelup');
    S.drawPartIcon($('.lu-prop', wrap), 'props', { primary: '#FFF1A8', accent: '#FBBF24' });
    wrap.classList.remove('hidden', 'charge', 'burst');
    const old = $('.lu-num.old', wrap), gold = $('.lu-num.gold', wrap);
    // 1) brief wobble + glow (no crack lines)
    setTimeout(() => {
      wrap.classList.add('charge');
      old.animate([
        { transform: 'none', filter: 'brightness(1)' },
        { transform: 'translate(-5px,2px) rotate(-2.5deg) scale(1.05)', filter: 'brightness(1.35) drop-shadow(0 0 12px #FDE047)' },
        { transform: 'translate(5px,-2px) rotate(2.5deg) scale(1.08)', filter: 'brightness(1.7) drop-shadow(0 0 22px #FDE047)' },
        { transform: 'translate(-3px,1px) rotate(-1deg) scale(1.04)', filter: 'brightness(1.45) drop-shadow(0 0 14px #FDE047)' },
        { transform: 'scale(1.06)', filter: 'brightness(1.9) drop-shadow(0 0 28px #FFF)' }
      ], { duration: 700 * k, easing: 'ease-in-out' });
    }, 1300 * k);
    // 2) blow-through: gold number punches forward from behind, old number shatters into chunky shards
    setTimeout(() => {
      wrap.classList.add('burst');
      old.style.visibility = 'hidden';
      const shardsBox = $('.lu-shards', wrap);
      const N = 7, cx = 50, cy = 54;
      for (let i = 0; i < N; i++) {
        const a0 = (i / N) * Math.PI * 2 + (rand() - 0.5) * 0.06;
        const a1 = ((i + 1) / N) * Math.PI * 2 + (rand() - 0.5) * 0.06;
        const ma = (a0 + a1) / 2;
        const inner = 5 + rand() * 7, r0 = 68 + rand() * 18, r1 = 68 + rand() * 18, jag = 36 + rand() * 22;
        const pIn = [cx + Math.cos(ma) * inner, cy + Math.sin(ma) * inner];
        const p0 = [cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0];
        const pJ = [cx + Math.cos(ma) * (jag + 18), cy + Math.sin(ma) * (jag + 18)];
        const p1 = [cx + Math.cos(a1) * r1, cy + Math.sin(a1) * r1];
        const sh = document.createElement('div');
        sh.className = 'lu-num shard'; sh.textContent = lu.from;
        sh.style.clipPath = `polygon(${pIn[0]}% ${pIn[1]}%, ${p0[0]}% ${p0[1]}%, ${pJ[0]}% ${pJ[1]}%, ${p1[0]}% ${p1[1]}%)`;
        sh.style.transformOrigin = `${cx + Math.cos(ma) * 16}% ${cy + Math.sin(ma) * 16}%`;
        shardsBox.appendChild(sh);
        const dist = 140 + rand() * 180, rz = (rand() - 0.5) * 380, sc = 1.9 + rand() * 0.8;
        const ox = Math.cos(ma), oy = Math.sin(ma);
        sh.animate([
          { transform: 'translate(0,0) rotate(0) scale(1)', opacity: 1, filter: 'blur(0px) brightness(1.15)', easing: 'ease-out' },
          { transform: `translate(${ox * 16}px,${oy * 16}px) rotate(${rz * 0.08}deg) scale(1.12)`, opacity: 1, filter: 'blur(0.3px) brightness(1.55)', offset: 0.16, easing: 'cubic-bezier(.3,.6,.5,1)' },
          { transform: `translate(${ox * dist * 0.5}px,${oy * dist * 0.5}px) rotate(${rz * 0.5}deg) scale(${1 + (sc - 1) * 0.55})`, opacity: 0.92, filter: 'blur(1.5px) brightness(1.15)', offset: 0.55 },
          { transform: `translate(${ox * dist}px,${oy * dist + 70}px) rotate(${rz}deg) scale(${sc})`, opacity: 0, filter: 'blur(3.2px) brightness(1)' }
        ], { duration: (1400 + rand() * 500) * k, easing: 'linear', fill: 'forwards' });
      }
      gold.animate([
        { transform: 'translateZ(-200px) scale(.25)', opacity: 0, filter: 'blur(6px) brightness(2)' },
        { transform: 'translateZ(60px) scale(1.45)', opacity: 1, filter: 'blur(0) brightness(1.6)', offset: 0.45 },
        { transform: 'translateZ(0) scale(.94)', opacity: 1, filter: 'brightness(1.1)', offset: 0.75 },
        { transform: 'translateZ(0) scale(1)', opacity: 1, filter: 'none' }
      ], { duration: 900 * k, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'forwards' });
      const box = $('.lu-confetti', wrap);
      const colors = ['#FACC15', '#F97316', '#22C55E', '#38BDF8', '#F472B6', '#A78BFA', '#FFFFFF'];
      for (let i = 0; i < 90; i++) {
        const c = document.createElement('i');
        const a = rand() * Math.PI * 2, d = 140 + rand() * 260;
        c.style.setProperty('--x', `${Math.cos(a) * d}px`);
        c.style.setProperty('--y', `${Math.sin(a) * d - 60}px`);
        c.style.setProperty('--r', `${randInt(-540, 540)}deg`);
        c.style.background = colors[i % colors.length];
        c.style.animationDuration = `${(1600 + rand() * 1000) * k}ms`;
        c.style.animationDelay = `${(i % 3) * 90 * k}ms`;
        if (i % 3 === 0) c.style.borderRadius = '50%';
        box.appendChild(c);
      }
    }, 2000 * k);
    const close = () => {
      if (!levelUpShowing || wrap.dataset.closing) return;
      wrap.classList.add('hidden'); wrap.classList.remove('burst', 'charge'); wrap.innerHTML = ''; wrap.onclick = null;
      levelUpShowing = false;
      showOrbs(lu.reward);
      const held = orbHold; orbHold = []; held.forEach(showOrbs);
      if (lu.from < 5 && lu.to >= 5) toast('Drone Bag Tier 1 unlocked at Clothing Stores!', 'good');
      const step = D.BAG_LADDER.find(b => b.level > lu.from && b.level <= lu.to && b.level > 5);
      if (step) toast(`Drone Bag Tier ${step.tier} (${step.cap} slots) unlocked!`, 'good');
      openLevelRewardsPopup(lu, () => {
        if (levelQueue.length) setTimeout(nextLevelUp, 250);
      });
    };
    setTimeout(() => { wrap.onclick = close; }, 3900 * k);
    setTimeout(close, 4800 * k);
  }
  function closeLevelRewardsPopup() {
    const ov = $('#levelup-rewards');
    if (ov) ov.remove();
  }
  function openLevelRewardsPopup(lu, onDone = null) {
    closeLevelRewardsPopup();
    const reward = (lu && lu.reward) || {};
    const order = ['karen', 'beacon', 'iron', 'vtx', 'props', 'glue', 'lipo'];
    const entries = Object.entries(reward)
      .filter(([, q]) => q > 0)
      .sort((a, b) => (order.indexOf(a[0]) === -1 ? 99 : order.indexOf(a[0])) - (order.indexOf(b[0]) === -1 ? 99 : order.indexOf(b[0])));
    if (!entries.length) { if (onDone) onDone(); return null; }
    const from = Number(lu.from) || save.level - 1;
    const to = Number(lu.to) || save.level;
    let isMilestone = false;
    for (let L = from + 1; L <= to; L++) { if (L % 5 === 0) { isMilestone = true; break; } }
    const rowsHtml = entries.map(([k, q]) => {
      const it = D.ITEMS[k] || { name: k, rarity: 'common' };
      const isRare = it.rarity === 'rare';
      return `<div class="lu-reward-row ${isRare ? 'rare' : ''}" data-reward-item="${esc(k)}">
        <div class="lu-reward-ic">${itemIcon(k, 34)}</div>
        <div class="lu-reward-info">
          <div class="lu-reward-name">${esc(it.name)}</div>
          <div class="lu-reward-rar">${esc(it.rarity || 'common')}</div>
        </div>
        <div class="lu-reward-qty">×${q}</div>
      </div>`;
    }).join('');
    const ov = document.createElement('div');
    ov.id = 'levelup-rewards';
    ov.className = 'lu-rewards-overlay';
    ov.innerHTML = `<div class="lu-rewards-card ${isMilestone ? 'milestone' : ''}">
      <div class="lu-rewards-head">
        <span class="lu-rewards-badge">${isMilestone ? `★ Level ${to} Milestone Bonus` : `Level ${to} Rewards`}</span>
        <div class="lu-rewards-title">${from + 1 < to ? `Levels ${from + 1}–${to} Reached!` : `Reached Pilot Lv.${to}!`}</div>
        <div class="lu-rewards-sub">${isMilestone ? 'Rare gear mixed in every 5 levels!' : 'Added directly to your Item Bag.'}</div>
      </div>
      <div class="lu-rewards-list">${rowsHtml}</div>
      <button type="button" class="btn-primary" id="lu-rewards-claim" style="width:100%;font-size:15px;">Awesome! Claim Items</button>
    </div>`;
    document.getElementById('app').appendChild(ov);
    hydrate(ov);
    const done = () => { closeLevelRewardsPopup(); if (onDone) onDone(); };
    $('#lu-rewards-claim', ov).onclick = done;
    ov.onclick = ev => { if (ev.target === ov) done(); };
    return ov;
  }

  // ------------------------------------------------------------------ t258u achievements
  // Icons are inline SVG (clean vector, no image files).
  var ICON_TROPHY = '<svg class="ic-svg" width="26" height="26" viewBox="0 0 48 48" aria-hidden="true"><path d="M14 10H7.5c0 7 3 10.5 8 11.5M34 10h6.5c0 7-3 10.5-8 11.5" fill="none" stroke="#B45309" stroke-width="3" stroke-linecap="round"/><path d="M13 5h22v11c0 8-5 13.5-11 13.5S13 24 13 16z" fill="#FACC15" stroke="#B45309" stroke-width="2.2" stroke-linejoin="round"/><path d="M17.5 8.5v7c0 4 1.6 7 4 8.6" fill="none" stroke="#FEF9C3" stroke-width="2.4" stroke-linecap="round"/><path d="M24 11.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" fill="#FFFBEB"/><rect x="20.5" y="29" width="7" height="6.5" fill="#EAB308" stroke="#B45309" stroke-width="2"/><rect x="14" y="35" width="20" height="8" rx="2.5" fill="#92400E" stroke="#78350F" stroke-width="2"/><rect x="19" y="37.6" width="10" height="2.6" rx="1.2" fill="#FDE68A"/></svg>';
  var ICON_ARM_CURL = '<svg class="ic-svg" width="28" height="28" viewBox="0 0 48 48" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><g transform="translate(24 24) scale(0.9) rotate(-40) translate(-24 -24)"><rect x="8" y="21.6" width="32" height="4.8" rx="2" fill="#B45309" stroke="#78350F" stroke-width="1.6"/><rect x="8.5" y="14" width="5.5" height="20" rx="2.4" fill="#94A3B8" stroke="#475569" stroke-width="1.6"/><rect x="34" y="14" width="5.5" height="20" rx="2.4" fill="#94A3B8" stroke="#475569" stroke-width="1.6"/><rect x="2.5" y="10.5" width="7.5" height="27" rx="3" fill="#94A3B8" stroke="#475569" stroke-width="2"/><rect x="38" y="10.5" width="7.5" height="27" rx="3" fill="#94A3B8" stroke="#475569" stroke-width="2"/><path d="M5 15v9" stroke="#E2E8F0" stroke-width="1.6" stroke-linecap="round"/><path d="M40.5 15v9" stroke="#E2E8F0" stroke-width="1.6" stroke-linecap="round"/></g></svg>';
  var ICON_FRIENDS = '<svg class="ic-svg" width="26" height="26" viewBox="0 0 48 48" aria-hidden="true"><circle cx="18" cy="15" r="7" fill="#7DD3FC" stroke="#0369A1" stroke-width="2"/><path d="M6.5 36.5c1.2-8 6-12 11.5-12s10.3 4 11.5 12" fill="#BAE6FD" stroke="#0369A1" stroke-width="2" stroke-linecap="round"/><circle cx="33" cy="16.5" r="6" fill="#FDBA74" stroke="#C2410C" stroke-width="2"/><path d="M26 36.5c1-6.5 4.8-10 9-10 4.4 0 8.4 3.4 9.5 10" fill="#FED7AA" stroke="#C2410C" stroke-width="2" stroke-linecap="round"/></svg>';
  // Weather / time achievements: a wild catch counts for the weather shown on the map and the local hour at that moment.
  function noteWildCatchWeather() {
    try {
      const j = save.journal, w = (currentEnvState() || {}).weather;
      if (w === 'thunderstorm' || w === 'rain' || w === 'heavy_rain' || w === 'drizzle') j.stormCatches = (j.stormCatches || 0) + 1;   // Storm Chaser
      else if (w === 'fog') j.fogCatches = (j.fogCatches || 0) + 1;     // Fog of War
      else if (w === 'snow') j.snowCatches = (j.snowCatches || 0) + 1;  // Snow Day
      if (new Date(trustedNow()).getHours() === 3) j.nightCatches = (j.nightCatches || 0) + 1;   // Night Owl: the 3 AM hour
    } catch (err) { /* never block a catch */ }
  }
  // Yard Sale: teardowns in one local day (resets when the day changes).
  function noteTeardownDay(n) {
    const j = save.journal, k = dcDayKey(trustedNow());
    if (j.teardownDayKey !== k) { j.teardownDayKey = k; j.teardownDayN = 0; }
    j.teardownDayN = (j.teardownDayN || 0) + n;
    if (j.teardownDayN > (j.bestTeardownDay || 0)) j.bestTeardownDay = j.teardownDayN;
  }
  // Dex helpers for the achievements: base species only (evolved forms are their own Dex entries), Gen 2 stays out until it is live.
  const achBaseDex = () => DEX_LIST.filter(e => !e.evo && !gen2Hidden(e.num));
  const achDexAllList = () => achBaseDex().filter(e => !isNwcOnlySpecies(e.num));   // "every species": the Event-only drone is not required
  const achBossRoster = () => allYearLeaders().filter(l => !l.xmasOnly);         // every year-round boss (seasonal Santa is not required)
  const achEvoTypes = () => { const t = new Set(); achBaseDex().forEach(e => { if (evoOf(e.num)) { const m = monByNum(e.num); if (m && m.type) t.add(m.type); } }); return t; };
  // Goal for a few achievements follows the game (new drones / bosses / types raise it), others use the fixed goal in data.js.
  function achGoal(a) {
    if (a.goalDyn === 'dexAll') return achDexAllList().length || a.goal;
    if (a.goalDyn === 'bossAll') return achBossRoster().length || a.goal;
    if (a.goalDyn === 'evoTypes') return achEvoTypes().size || a.goal;
    return a.goal;
  }
  function achStat(key) {
    const j = save.journal || {};
    if (key === 'km') return Number(j.km) || 0;
    if (key === 'hemmingson') return (j.pilotsMet && Object.keys(j.pilotsMet).some(n => n.toLowerCase() === 'hemmingsonfpv' && j.pilotsMet[n] > 0)) ? 1 : 0;
    if (key === 'evolves') return Math.max(Number(j.evolves) || 0, (save.drones || []).filter(d => d && d.evolved).length);
    if (key === 'dexOwned') return DEX_LIST.filter(e => !gen2Hidden(e.num) && dexStateOf(e.key) >= 2).length;   // GEN2-LOCK   // t316u: evo entries count too
    if (key === 'shinies') return Object.keys(save.dexShiny || {}).filter(k => !gen2Hidden(k)).length;   // GEN2-LOCK
    if (key === 'bossWins') return Math.max(Number(j.bossWins) || 0, Object.keys(save.badges || {}).length);
    if (key === 'level') return save.level || 1;
    if (key === 'multiprops') return (save.badges && save.badges.multiprops) ? 1 : 0;   // MULTIPROPS: first win
    if (key === 'skittles') return (save.badges && save.badges.skittles) ? 1 : 0;   // SKITTLES: first win
    if (key === 'casinoSpent') return casinoSpent();   // pt831u: Big Spender
    if (key === 'dexSpecies') return achBaseDex().filter(e => dexStateOf(e.key) >= 2).length;                       // Dex: species owned
    if (key === 'dexAll') return achDexAllList().filter(e => dexStateOf(e.key) >= 2).length;                        // Gotta Fly 'Em All
    if (key === 'shinyFemale') return (Number(j.shinyFemale) > 0 || (save.drones || []).some(d => d && d.shiny && d.sex === 'f')) ? 1 : 0;
    if (key === 'evoTypes') {                                                                                       // Full Send Family: types with an owned evolved form
      const got = new Set(); DEX_LIST.forEach(e => { if (e.evo && !gen2Hidden(e.num) && dexStateOf(e.key) >= 2) { const m = monByNum(e.num); if (m && m.type) got.add(m.type); } });
      return got.size;
    }
    if (key === 'evoShiny') return (DEX_LIST.some(e => e.evo && !gen2Hidden(e.num) && dexStateOf(e.key) >= 2 && dexShinyOf(e.key)) || (save.drones || []).some(d => d && d.evolved && d.shiny)) ? 1 : 0;
    if (key === 'bossAll') return achBossRoster().filter(l => save.badges && save.badges[l.id]).length;            // Badge Collector
    if (key === 'duoWins') return Math.max(Number(j.duoWins) || 0, (save.badges && (save.badges.heads || save.badges.og)) ? 1 : 0);   // Duo Down (backfills from the badges)
    if (key === 'screagle') return dexStateOf('102') >= 2 ? 1 : 0;                                                  // Patriot
    if (key === 'flannelbeaver') return dexStateOf('103') >= 2 ? 1 : 0;                                             // Hoser
    return Number(j[key]) || 0;
  }
  const achUnlockedCount = () => D.ACHIEVEMENTS.filter(a => save.achievements && save.achievements.unlocked[a.id]).length;
  // Future evolution code should call this once per evolution.
  function noteEvolution() { save.journal.evolves = (save.journal.evolves || 0) + 1; persist(); dailyNote('evolve'); }
  var achTimer = null; // var: persist() can run during boot before this line
  // FEATURES.achievements follows the build channel (on: test/dev, off: live until v1)
  function achOn() { return !!(D && D.FEATURES && D.FEATURES.achievements); }
  function achSchedule() { if (achTimer) return; achTimer = setTimeout(() => { achTimer = null; achCheck(); }, 60); }
  // Automated test boots (autologin/shot/fresh/...) leave achievements off unless ?ach=1, so older smoke tests keep exact XP/item counts.
  const ACH_OFF = ['shot', 'starter', 'fresh', 'seedlegacy', 'autologin'].some(k => params.has(k)) && params.get('ach') !== '1';
  function achCheck() {
    if (!achOn() || !save || !save.achievements || !gameStarted || ACH_OFF) return [];
    if (!(Number(save.journal.shinyFemale) > 0) && (save.drones || []).some(d => d && d.shiny && d.sex === 'f')) save.journal.shinyFemale = 1;   // remembered even if she is torn down later
    if (fight && !fight.over) return [];          // never interrupt a battle: checked again after it ends
    if (needsStarter()) return [];
    const A = save.achievements, backfill = !!A.needsBackfill, now = Date.now();
    const got = D.ACHIEVEMENTS.filter(a => !A.unlocked[a.id] && achStat(a.stat) >= achGoal(a));
    A.needsBackfill = false;
    if (!got.length) { if (backfill) persistLocal(); return []; }
    let xp = 0; const items = {};
    for (const a of got) {
      A.unlocked[a.id] = now;
      if (backfill) A.backfilled[a.id] = now;
      xp += a.reward.xp || 0;
      for (const [k, q] of Object.entries(a.reward.items || {})) items[k] = (items[k] || 0) + q;
    }
    // banners: one per achievement; a big backfill shows the first two and a "+N more" banner
    const names = got.map(a => a.name);
    if (names.length > 3) achBanner(names.slice(0, 2).concat([`+${names.length - 2} more achievements`]));
    else achBanner(names);
    playSfx('levelup');
    persist();
    awardItems(items);
    if (xp) gainXp(xp);
    updateHud();
    refreshDroneViews();
    return got.map(a => a.id);
  }
  var achQueue = [], achShowing = false, achShownLog = [];
  function achBanner(names) {
    for (const n of names) achQueue.push(n);
    if (!achShowing) achNextBanner();
  }
  function achNextBanner() {
    const host = $('#ach-banners');
    const name = achQueue.shift();
    if (!host || name == null) { achShowing = false; return; }
    achShowing = true;
    achShownLog.push({ name, t: Date.now() }); if (achShownLog.length > 30) achShownLog.shift();
    const b = document.createElement('div');
    b.className = 'ach-banner';
    b.setAttribute('role', 'status');
    b.innerHTML = `<span class="ach-banner-ic">${ICON_TROPHY}</span><b class="ach-banner-name">${esc(name)}</b><span class="ach-banner-go">›</span>`;
    b.setAttribute('role', 'button'); b.setAttribute('aria-label', `${name}: open Achievements`);
    b.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); achBannerTap(b); });
    host.appendChild(b);
    requestAnimationFrame(() => requestAnimationFrame(() => b.classList.add('in')));
    setTimeout(() => {
      b.classList.remove('in'); b.classList.add('out');
      setTimeout(() => { b.remove(); achNextBanner(); }, 380);
    }, 3200 * SLOWMO);
  }
  // t323u: tapping an achievement banner opens the Achievements screen. One tap only (banner disarms itself, the rest of
  // the banner queue is dropped since the screen lists them, and openLayer's ghost-tap guard swallows a follow-up tap).
  // During a battle (fight set, including its win/lose screen) the screen is queued and opens once the fight is closed.
  let achOpenPending = null;
  function achDismissBanners() {
    achQueue.length = 0;
    const host = $('#ach-banners');
    if (host) host.querySelectorAll('.ach-banner').forEach(x => { x.classList.remove('in'); x.classList.add('out'); x.style.pointerEvents = 'none'; setTimeout(() => x.remove(), 380); });
    setTimeout(() => { achShowing = false; }, 400);
  }
  function achOpenScreenSafe() {
    if (document.querySelector('#ach-pad')) return;   // already on the Achievements screen
    openAchievements();
  }
  function achBannerTap(b) {
    if (!achOn() || !b || b.dataset.tapped) return;
    b.dataset.tapped = '1';
    achDismissBanners();
    if (fight) {
      if (!achOpenPending) {
        toast('🏆 Achievements will open after this battle');
        achOpenPending = setInterval(() => { if (fight) return; clearInterval(achOpenPending); achOpenPending = null; setTimeout(achOpenScreenSafe, 450); }, 400);
      }
      return;
    }
    achOpenScreenSafe();
  }
  function achProgressText(a) {
    const v = achStat(a.stat), goal = achGoal(a);
    if (a.stat === 'km') {
      if (isMetricUnits()) return `${Math.min(v, goal).toFixed(v < 10 ? 2 : 1)} / ${goal} km`;
      const mi = v * 0.621371, gmi = goal * 0.621371;
      return `${Math.min(mi, gmi).toFixed(mi < 10 ? 2 : 1)} / ${gmi.toFixed(gmi < 100 ? 1 : 0)} mi`;
    }
    return `${fmt(Math.min(v, goal))} / ${fmt(goal)}`;
  }
  function openAchievements() {
    const html = `${header(ICON_TROPHY, 'Achievements', 'Rewards for exploring, battling & walking', `<span class="soft-chip bux" id="ach-count">${achUnlockedCount()}/${D.ACHIEVEMENTS.length}</span>`, 'linear-gradient(135deg,#F59E0B,#EA580C)')}
      <div class="screen-pad" style="gap:8px;" id="ach-pad"></div>`;
    const el = openLayer(html);
    const paint = () => {
      const A = save.achievements;
      const rows = D.ACHIEVEMENTS.map(a => {
        const on = !!A.unlocked[a.id];
        const v = achStat(a.stat), goalN = achGoal(a), pct = Math.max(0, Math.min(100, Math.round(100 * v / goalN)));
        const showBar = !on && goalN > 1;
        const reward = `<span class="ach-xp">+${fmt(a.reward.xp)} XP</span>` + Object.entries(a.reward.items || {}).map(([k, q]) => `<span class="ach-item r-${esc((D.ITEMS[k] || {}).rarity || 'common')}" title="${esc((D.ITEMS[k] || {}).name || k)}">${itemIcon(k, 18)}${q > 1 ? `×${q}` : ''}</span>`).join('');
        const when = on ? new Date(A.unlocked[a.id]).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
        return `<div class="ach-row ${on ? 'on' : 'locked'}" data-ach="${a.id}">
          <div class="ach-ic">${on ? ICON_TROPHY : '<span class="ach-lock">🔒</span>'}</div>
          <div class="grow" style="min-width:0;">
            <div class="ach-name">${esc(a.name)}</div>
            <div class="ach-text">${esc(a.text)}</div>
            ${showBar ? `<div class="ach-bar"><div class="hp-track" style="height:6px;"><div class="hp-fill-player" style="width:${pct}%"></div></div><span>${achProgressText(a)}</span></div>` : ''}
            <div class="ach-reward">${reward}</div>
          </div>
          ${on ? `<span class="ach-done">✓ ${esc(when)}</span>` : ''}
        </div>`;
      }).join('');
      $('#ach-pad', el).innerHTML = `${rows}<button class="btn-ghost" data-close>Back</button>`;
      hydrate($('#ach-pad', el));
      wireClose(el);
      const c = $('#ach-count', el); if (c) c.textContent = `${achUnlockedCount()}/${D.ACHIEVEMENTS.length}`;
    };
    paint();
    el._refresh = paint;
    return el;
  }


  // ------------------------------------------------------------------ friends (t344u)
  function tradingConfig() {
    return Object.assign({ blockShiny: false, blockGolden: false, blockMythic: false, blockLastDrone: true, serverless: true, expireDays: 7 }, (D && D.TRADING) || {});
  }
  function tradeExpireMs() {
    const days = Number(tradingConfig().expireDays);
    return ((Number.isFinite(days) && days > 0) ? days : 7) * 24 * 60 * 60 * 1000;
  }
  function isTradeExpired(t) {
    if (!t) return false;
    const created = Number(t.createdAtMs || (t.payload && t.payload.createdAtMs) || 0);
    return created > 0 && (Date.now() - created) > tradeExpireMs();
  }
  function isGiftRequest(r) {
    return !!(r && (r.gift || (r.payload && r.payload.gift)));
  }
  function isMythicDrone(d) { return !!(d && String(d.rarity || '').toLowerCase() === 'mythic'); }
  // t511: a drone that is part of a trade still waiting on someone (our own offer/reply, or a reply we have to confirm)
  // is "Pending": it can't be offered elsewhere, torn down, locked or added to the Battle Team.
  function pendingTradeDroneIds() {
    const ids = new Set();
    const snap = (typeof friendsSnap !== 'undefined' && friendsSnap) || {};
    (snap.outgoingTrades || []).forEach(r => { const d = r && r.payload && r.payload.drone; if (d && d.id && !isTradeExpired(r)) ids.add(d.id); });
    (snap.requests || []).forEach(r => {
      const o = r && r.status === 'pending' && r.payload && r.payload.counter && r.payload.offered;
      if (o && o.id && !isTradeExpired(r)) ids.add(o.id);
    });
    // Fix #5: until the Friends lists have loaded (offline, slow start), the drones we offered or replied with stay
    // protected from our own memory of the offer, so they can't be torn down/traded away while the trade can still finish.
    if (!friendsListsLoaded() && save && save.friends && save.friends.outgoingOffers) {
      const applied = new Set(save.friends.appliedTradeIds || []);
      for (const [tid, o] of Object.entries(save.friends.outgoingOffers)) {
        if (!o || !o.drone || !o.drone.id || applied.has(tid)) continue;
        if (o.at && Date.now() - o.at > tradeExpireMs()) continue;
        ids.add(o.drone.id);
      }
    }
    return ids;
  }
  function isDronePendingTrade(d) { return !!(d && d.id && pendingTradeDroneIds().has(d.id)); }
  // Shared trade gate. Shinies and Mythics are allowed while blockShiny / blockMythic
  // are false (Heads's decision). The only rule that blocks a trade is last-drone.
  function tradeBlockReason(d, list) {
    const cfg = tradingConfig();
    const bag = Array.isArray(list) ? list : ((save && Array.isArray(save.drones)) ? save.drones : []);
    if (!d) return { code: 'missing', message: "That drone can't be traded." };
    if (cfg.blockLastDrone !== false && bag.length <= 1) {
      return { code: 'last', message: "That's your last drone, so it can't be traded." };
    }
    if (isDronePendingTrade(d)) return { code: 'pending', message: 'Offer pending' };
    if (isDroneLocked(d)) return { code: 'locked', message: 'Locked. Unlock it first' };
    if (isOnTeam(d.id)) return { code: 'team', message: 'Remove from your Battle Team first' };
    if (cfg.blockShiny && d.shiny) return { code: 'shiny', message: "Shiny drones can't be traded." };
    if (cfg.blockGolden && d.golden) return { code: 'golden', message: "Golden drones can't be traded." };
    if (cfg.blockMythic && isMythicDrone(d)) return { code: 'mythic', message: "Mythic drones can't be traded." };
    return null;
  }
  function canTradeDrone(d, list) { return !tradeBlockReason(d, list); }
  function tradeBlockNote(d, list) { const r = tradeBlockReason(d, list); return r ? r.message : ''; }


  function tradeLabel(d) {
    if (!d) return 'a drone';
    const iv = Array.isArray(d.ivs) ? `IVs ${d.ivs.join('/')}` : '';
    const bits = [d.name || 'Whoop'];
    if (d.shiny) bits.push('Shiny');
    if (d.golden) bits.push('Golden');
    if (isMythicDrone(d)) bits.push('Mythic');
    else if (d.rarity) bits.push(String(d.rarity));
    if (iv) bits.push(iv);
    return bits.join(' · ');
  }
  function cloneDrone(d) {
    try { return JSON.parse(JSON.stringify(d)); } catch (e) { return d; }
  }
  function preferReducedMotion() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }
  function rememberOutgoingOffer(tradeId, friend, drone, gift) {
    if (!tradeId || !save) return;
    const fs = ensureFriendsSave();
    fs.outgoingOffers = fs.outgoingOffers || {};
    fs.outgoingOffers[tradeId] = {
      friendName: (friend && (friend.name || friend.handle)) || '',
      friendUid: (friend && friend.uid) || '',
      drone: drone ? cloneDrone(drone) : null,
      gift: !!gift,
      at: Date.now()
    };
    const ids = Object.keys(fs.outgoingOffers);
    if (ids.length > 24) {
      ids.sort((a, b) => (fs.outgoingOffers[a].at || 0) - (fs.outgoingOffers[b].at || 0));
      ids.slice(0, ids.length - 24).forEach(id => { delete fs.outgoingOffers[id]; });
    }
    try { persistLocal(); } catch (e) { /* ignore */ }
  }
  function outgoingOfferMemory(tradeId) {
    if (!tradeId || !save || !save.friends || !save.friends.outgoingOffers) return null;
    return save.friends.outgoingOffers[tradeId] || null;
  }
  function resolveTradePeerName(result) {
    if (!result) return '';
    const direct = result.friendName || result.peerName || result.fromName || result.toName
      || (result.friend && (result.friend.name || result.friend.handle));
    if (direct && String(direct).trim()) return String(direct).trim();
    const mem = outgoingOfferMemory(result.tradeId);
    if (mem && mem.friendName) return mem.friendName;
    const uid = result.friendUid || result.peerUid || result.fromUid || result.toUid || (mem && mem.friendUid);
    if (uid && friendsSnap && Array.isArray(friendsSnap.friends)) {
      const f = friendsSnap.friends.find(x => x && x.uid === uid);
      if (f && (f.name || f.handle)) return f.name || f.handle;
    }
    return '';
  }
  function resolveGivenDrone(result, givenId) {
    if (result && result.given && typeof result.given === 'object') return cloneDrone(result.given);
    const id = givenId || (result && (result.givenId || result.give)) || null;
    if (id && save && Array.isArray(save.drones)) {
      const inBag = save.drones.find(d => d && d.id === id);
      if (inBag) return cloneDrone(inBag);
    }
    const mem = outgoingOfferMemory(result && result.tradeId);
    if (mem && mem.drone) return cloneDrone(mem.drone);
    if (id) return { id: id, name: 'a whoop' };
    return null;
  }
  function markTradeConfirmed(tradeId) {
    if (!tradeId) return;
    const fs = ensureFriendsSave();
    fs.confirmedTradeIds = fs.confirmedTradeIds || [];
    if (!fs.confirmedTradeIds.includes(tradeId)) {
      fs.confirmedTradeIds.push(tradeId);
      // Fix #1: keep the full list (it used to keep only the last 80, so older trades could replay).
      try { persistLocal(); } catch (e) { /* ignore */ }
    }
  }
  function tradeWasConfirmed(tradeId) {
    return !!(tradeId && save && save.friends && (save.friends.confirmedTradeIds || []).includes(tradeId));
  }

  function isPreResetTradeResult(result) {
    if (!save) return false;
    if (save.resetIgnoreTrades) return true;
    const resetAt = Number(save.resetAtMs) || 0;
    if (!resetAt) return false;
    const created = Number(result && (result.createdAtMs || result.createdAt)) || 0;
    return created > 0 && created < resetAt;
  }
  // Fix #2: a drone that arrives by trade/gift is checked and repaired before it goes in the bag. A broken one
  // (unknown species, missing stats, junk values) used to crash the Drone Bag.
  function sanitizeIncomingDrone(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const sp = monByNum(raw.mon);
    if (!sp) return null;
    let d;
    try { d = JSON.parse(JSON.stringify(raw)); } catch (e) { return null; }
    const num = (v, lo, hi, dflt) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt; };
    d.mon = sp.num;
    d.id = String(d.id || '').replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 64) || ('d-trade-' + Date.now().toString(36));
    d.species = typeof d.species === 'string' ? d.species.slice(0, 32) : sp.name;
    d.name = typeof d.name === 'string' && d.name.trim() ? d.name.slice(0, 24) : sp.name;
    d.sex = d.sex === 'f' ? 'f' : 'm';
    d.shiny = !!d.shiny;
    if (d.golden) d.golden = true; else delete d.golden;
    d.evolved = !!d.evolved && !!evoOf(sp.num);
    if (!d.evolved) delete d.evolved;
    if (d.xmasVariant && isXmasSpecies(sp.num)) d.xmasVariant = true; else delete d.xmasVariant;
    if (!D.RARITY.some(r => r.id === d.rarity)) d.rarity = sp.rarity;
    const iv = Array.isArray(d.ivs) ? d.ivs : [];
    d.ivs = [0, 1, 2].map(i => Math.round(num(iv[i], 0, 15, 8)));
    const b = d.base && typeof d.base === 'object' ? d.base : null;
    const okBase = b && ['hp', 'dmg', 'def'].every(k => Number.isFinite(Number(b[k])) && Number(b[k]) > 0 && Number(b[k]) < 5000);
    if (sp.starter) d.starter = true; else delete d.starter;
    d.base = okBase ? { hp: Number(b.hp), dmg: Number(b.dmg), def: Number(b.def) } : makeMonDrone(sp.num, { ivs: d.ivs, rarity: d.rarity }).base;
    d.hp = Math.round(num(d.hp, 0, 100000, d.base.hp));
    d.caughtAt = num(d.caughtAt, 0, Date.now() + 86400000, Date.now());
    if (d.caughtPlace != null && typeof d.caughtPlace !== 'string') d.caughtPlace = '';
    if (geoLLOk(d.caughtLat, d.caughtLon)) { d.caughtLat = Number(d.caughtLat); d.caughtLon = Number(d.caughtLon); } else { delete d.caughtLat; delete d.caughtLon; }
    if (typeof d.caughtGeo === 'string' && d.caughtGeo.trim()) d.caughtGeo = d.caughtGeo.trim().slice(0, 64); else delete d.caughtGeo;
    if (d.shopBought === true) d.shopBought = true; else delete d.shopBought;
    if (d.origin != null && typeof d.origin !== 'string') d.origin = 'Trade';
    delete d.locked;
    { const lv = Number(d.lvl); if (d.lvl != null && Number.isFinite(lv) && lv >= 1) d.lvl = Math.min(PU_HARD, Math.max(1, snapHalf(lv))); else d.lvl = pilotLvlNow(); }
    try { droneStats(d); } catch (e) { return null; }
    return d;
  }
  function applyCompletedTrade(result) {
    if (!result || !result.ok || !save) return { ok: false, reason: 'missing' };
    const tradeId = result.tradeId || '';
    const fs = ensureFriendsSave();
    if (tradeId && (fs.appliedTradeIds || []).includes(tradeId)) {
      return { ok: true, already: true, tradeId, gift: !!result.gift, friendName: resolveTradePeerName(result) };
    }
    if (isPreResetTradeResult(result)) {
      if (tradeId) {
        fs.appliedTradeIds = fs.appliedTradeIds || [];
        if (!fs.appliedTradeIds.includes(tradeId)) fs.appliedTradeIds.push(tradeId);
        fs.confirmedTradeIds = fs.confirmedTradeIds || [];
        if (!fs.confirmedTradeIds.includes(tradeId)) fs.confirmedTradeIds.push(tradeId);
        try { persist(); } catch (e) { /* ignore */ }
      }
      return { ok: true, already: true, ignored: true, tradeId, gift: !!result.gift, friendName: resolveTradePeerName(result) };
    }
    const givenId = result.givenId || result.give || null;
    const givenDrone = resolveGivenDrone(result, givenId);
    const rawIncoming = result.received || result.receive || null;
    let incoming = rawIncoming ? sanitizeIncomingDrone(rawIncoming) : null;
    if (rawIncoming && !incoming) {
      // Fix #2: the drone that came over is broken. Record the trade as done so it never replays, and say so.
      try { toast('A drone sent to you was damaged in transit and could not be added.', 'warn'); } catch (e) { /* ignore */ }
      if (!givenId) {
        if (tradeId) { fs.appliedTradeIds = fs.appliedTradeIds || []; if (!fs.appliedTradeIds.includes(tradeId)) fs.appliedTradeIds.push(tradeId); persist(); }
        return { ok: true, already: true, broken: true, tradeId, gift: !!result.gift, friendName: resolveTradePeerName(result) };
      }
    }
    // Gifts: the sender only has givenId (nothing comes back). Never read incoming.id when incoming is null —
    // that TypeError blanked the Friends screen (header + "0") every time it opened after a gift was accepted.
    if (!incoming && !givenId) return { ok: false, reason: 'missing', message: 'No drone came back from that trade.' };
    if (givenId) {
      save.drones = (save.drones || []).filter(d => d && d.id !== givenId);
      if (save.activeDroneId === givenId) save.activeDroneId = (save.drones[0] && save.drones[0].id) || (incoming && incoming.id) || null;
      if (Array.isArray(save.battleTeam)) save.battleTeam = save.battleTeam.filter(id => id !== givenId);
    }
    if (incoming) {
      delete incoming.locked;
      if ((save.drones || []).some(d => d && d.id === incoming.id)) {
        incoming.id = 'd-trade-' + Date.now().toString(36);
      }
      if (!Array.isArray(save.drones)) save.drones = [];
      save.drones.push(incoming);
      if (!save.activeDroneId && incoming.id) save.activeDroneId = incoming.id;
      if (incoming.mon) {
        markDex(incoming.mon, true, incoming.shiny);
        if (incoming.evolved) markDexEvo(incoming.mon, true, incoming.shiny);
        if (incoming.xmasVariant) markDexXmas(incoming.mon, true, !!incoming.evolved);
      }
    }
    if (givenId && !result.gift && incoming) dailyNote('trade');
    else if (givenId && result.gift && !incoming) dailyNote('gift');
    if (result.tradeRevision) save.tradeRevision = Math.max(Number(save.tradeRevision) || 0, Number(result.tradeRevision) || 0);
    else save.tradeRevision = (Number(save.tradeRevision) || 0) + 1;
    if (tradeId) {
      fs.appliedTradeIds = fs.appliedTradeIds || [];
      if (!fs.appliedTradeIds.includes(tradeId)) fs.appliedTradeIds.push(tradeId);
      // Fix #1: the applied list is never trimmed any more (trimming to 80 let old trade results apply twice).
      if (fs.outgoingOffers && fs.outgoingOffers[tradeId]) delete fs.outgoingOffers[tradeId];
    }
    persist();
    try { refreshDroneViews(); } catch (e) { /* ignore */ }
    try { updateHud(); } catch (e) { /* ignore */ }
    return {
      ok: true,
      received: incoming || null,
      given: givenDrone || null,
      gift: !!result.gift,
      tradeId,
      friendName: resolveTradePeerName(result),
      already: !!result.already
    };
  }

  let tradeCompleteQueue = [];
  let tradeCompleteShowing = false;
  let tradeCompleteTimer = null;

  function tradeDroneCardHtml(d, size) {
    if (!d) return '';
    try {
      const flair = (d.shiny ? ' shiny' : '') + (d.golden ? ' golden' : '') + (isMythicDrone(d) ? ' mythic' : '');
      return `<div class="trade-done-col${flair}">${droneArt(d, size || 72)}<div class="friends-name">${esc(tradeLabel(d))}${variantPills(d)}</div></div>`;
    } catch (e) {
      return `<div class="trade-done-col"><div class="friends-name">${esc((d && (d.name || 'a whoop')) || 'a whoop')}</div></div>`;
    }
  }
  function tradeSparkleHtml(d) {
    if (!d) return '';
    const kind = isMythicDrone(d) ? ' mythic' : (d.golden ? ' golden' : (d.shiny ? ' shiny' : ''));
    return `<span class="trade-sparkles${kind}" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>`;
  }
  function confirmCompletedTrade(info) {
    if (!info || !info.ok || info.already) return;
    const tradeId = info.tradeId || '';
    if (tradeId && tradeWasConfirmed(tradeId)) return;
    if (!info.received && !info.given) return;
    if (tradeId) markTradeConfirmed(tradeId);
    tradeCompleteQueue.push({
      received: info.received || null,
      given: info.given || null,
      gift: !!info.gift,
      friendName: info.friendName || resolveTradePeerName(info) || '',
      tradeId
    });
    pumpTradeCompleteQueue();
  }
  function pumpTradeCompleteQueue() {
    if (tradeCompleteShowing && document.getElementById('trade-complete-modal')) return;
    tradeCompleteShowing = false;
    let next = tradeCompleteQueue.shift();
    while (next && next.received && gen2Hidden(next.received.mon)) next = tradeCompleteQueue.shift();   // GEN2-LOCK: kept in the save, not shown
    if (!next) return;
    tradeCompleteShowing = true;
    showTradeComplete(next.received, next.given, next.gift, next.friendName, next.tradeId);
  }
  function showTradeComplete(received, given, gift, friendName, tradeId) {
    try {
      const prev = document.getElementById('trade-complete-modal');
      if (prev) prev.remove();
      if (tradeCompleteTimer) { clearTimeout(tradeCompleteTimer); tradeCompleteTimer = null; }
      const friend = (friendName && String(friendName).trim()) || 'your friend';
      const giftRecv = !!(gift && received && !given);
      const giftSend = !!(gift && given && !received);
      const title = giftRecv ? "It's a gift!" : (giftSend ? 'Gift sent!' : 'Trade complete!');
      const headline = giftRecv
        ? `${friend} gifted you ${tradeLabel(received) || 'a whoop'}`
        : (giftSend
          ? `You gifted ${tradeLabel(given) || 'a whoop'} to ${friend}`
          : (received ? `You received ${tradeLabel(received)}` : 'Trade complete!'));
      const gaveLine = (!giftRecv && given) ? `You gave ${tradeLabel(given)}` : '';
      const withLine = (!gift && friendName) ? `with ${friend}` : '';
      const reduced = preferReducedMotion();
      const wrap = document.createElement('div');
      wrap.className = 'ws-modal-backdrop trade-complete-modal' + (reduced ? ' is-final' : ' is-anim');
      wrap.id = 'trade-complete-modal';
      if (tradeId) wrap.setAttribute('data-trade-id', tradeId);
      wrap.setAttribute('data-phase', reduced ? 'done' : 'anim');
      if (gift) wrap.setAttribute('data-gift', giftRecv ? 'recv' : (giftSend ? 'send' : '1'));
      const givenActor = given ? `<div class="trade-complete-actor is-given${given.shiny ? ' shiny' : ''}${given.golden ? ' golden' : ''}${isMythicDrone(given) ? ' mythic' : ''}" id="trade-done-given-actor">${tradeDroneCardHtml(given, 88)}</div>` : '';
      const gotActor = received ? `<div class="trade-complete-actor is-received${received.shiny ? ' shiny' : ''}${received.golden ? ' golden' : ''}${isMythicDrone(received) ? ' mythic' : ''}" id="trade-done-got-actor">${tradeDroneCardHtml(received, 88)}${tradeSparkleHtml(received)}</div>` : '';
      const summaryGiven = given ? `<div class="trade-done-col${given.shiny ? ' shiny' : ''}${given.golden ? ' golden' : ''}${isMythicDrone(given) ? ' mythic' : ''}"><div class="friends-me-label">${giftSend ? 'You gifted' : 'You gave'}</div>${droneArt(given, 72)}<div class="friends-name">${esc(tradeLabel(given))}</div>${giftSend ? `<div class="trade-done-to">to ${esc(friend)}</div>` : ''}</div>` : '';
      const summaryGot = received ? `<div class="trade-done-col${received.shiny ? ' shiny' : ''}${received.golden ? ' golden' : ''}${isMythicDrone(received) ? ' mythic' : ''}"><div class="friends-me-label">${giftRecv ? 'You received' : 'You received'}</div>${droneArt(received, 72)}<div class="friends-name">${esc(tradeLabel(received))}</div>${giftRecv ? `<div class="trade-done-to">from ${esc(friend)}</div>` : ''}</div>` : '';
      const arrow = (given && received) ? '<div class="trade-done-arrow">⇄</div>' : '';
      wrap.innerHTML = `<div class="ws-modal-card trade-complete" role="dialog" aria-labelledby="trade-done-title" aria-modal="true">
      <div class="ws-modal-title" id="trade-done-title">${esc(title)}</div>
      ${withLine ? `<div class="trade-complete-sub" id="trade-done-sub">${esc(withLine)}</div>` : ''}
      <div class="trade-complete-stage" id="trade-done-stage">${givenActor}${gotActor}</div>
      <div class="trade-complete-summary" id="trade-done-summary">
        <div class="trade-done-headline" id="trade-done-headline">${esc(headline)}</div>
        ${gaveLine && !giftSend ? `<div class="trade-done-subline" id="trade-done-gave">${esc(gaveLine)}</div>` : ''}
        <div class="trade-done-row">${summaryGiven}${arrow}${summaryGot}</div>
      </div>
      <div class="ws-modal-btns trade-complete-btns"><button type="button" class="btn-primary" id="trade-done-ok">Nice</button></div>
    </div>`;
      document.body.appendChild(wrap);
      const finishAnim = () => {
        if (tradeCompleteTimer) { clearTimeout(tradeCompleteTimer); tradeCompleteTimer = null; }
        wrap.classList.remove('is-anim');
        wrap.classList.add('is-final');
        wrap.setAttribute('data-phase', 'done');
      };
      const dismiss = () => {
        if (tradeCompleteTimer) { clearTimeout(tradeCompleteTimer); tradeCompleteTimer = null; }
        if (wrap.parentNode) wrap.remove();
        tradeCompleteShowing = false;
        pumpTradeCompleteQueue();
      };
      const ok = wrap.querySelector('#trade-done-ok');
      if (ok) ok.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); if (wrap.getAttribute('data-phase') !== 'done') finishAnim(); else dismiss(); };
      wrap.onclick = ev => {
        if (ev.target === wrap) {
          if (wrap.getAttribute('data-phase') !== 'done') finishAnim();
          else dismiss();
          return;
        }
        if (wrap.getAttribute('data-phase') !== 'done' && ev.target && ev.target.id !== 'trade-done-ok') finishAnim();
      };
      if (!reduced) {
        const dur = 2500 * (typeof SLOWMO === 'number' ? SLOWMO : 1);
        tradeCompleteTimer = setTimeout(finishAnim, dur);
      }
      return wrap;
    } catch (e) {
      console.warn('showTradeComplete', e);
      tradeCompleteShowing = false;
      try { toast('Trade complete!', 'good'); } catch (e2) { /* ignore */ }
      pumpTradeCompleteQueue();
      return null;
    }
  }

  function openTradePicker(opts) {
    opts = opts || {};
    const friend = opts.friend || {};
    const incoming = opts.incoming || (opts.request && opts.request.payload && opts.request.payload.drone) || null;
    const mode = opts.mode || (opts.request ? 'accept' : 'offer');
    const friendName = friend.name || (opts.request && opts.request.fromName) || 'your friend';
    const title = mode === 'accept' ? 'Reply to trade' : (mode === 'gift' ? 'Gift' : 'Trade');
    const sub = mode === 'accept'
      ? `Pick a whoop to send ${esc(friendName)}`
      : (mode === 'gift' ? `Pick a whoop to gift ${esc(friendName)}` : `Pick a whoop to offer or gift ${esc(friendName)}`);
    // t496: use the current Drone Bag (tiles, sort, lazy images, lock/team visuals) in pick mode.
    return openDroneBag(null, { tradePick: {
      title, sub,
      incoming,
      blockFor: d => tradeBlockReason(d, (save && save.drones) || []),
      onPick: d => confirmTradeChoice(mode, friend, opts.request, d, incoming)
    } });
  }

  async function submitOffer(friend, mine, gift) {
    if (!friendsApi || !friendsApi.offerTrade) { toast('Trading is not available right now', 'warn'); return; }
    const live = mine && (save.drones || []).find(d => d && d.id === mine.id);   // fix #5
    if (!live || tradeBlockReason(live)) { toast((live && tradeBlockNote(live)) || 'That whoop is no longer in your bag.', 'warn'); return; }
    const r = await friendsApi.offerTrade(friend.uid, cloneDrone(mine), (save.drones || []).slice(), { gift: !!gift });
    if (r && r.ok) {
      if (r.tradeId) rememberOutgoingOffer(r.tradeId, friend, mine, gift);
      toast(gift ? `Gifted ${mine.name} to ${(friend && friend.name) || 'your friend'}. Waiting for them to accept.` : `Offered ${mine.name} to ${(friend && friend.name) || 'your friend'}`, 'good');
      try { closeTop(); } catch (e) { /* ignore */ }
      applyFriendsSnapshot();
    } else toast((r && r.message) || 'Could not send that offer', 'warn');
  }
  function confirmTradeChoice(mode, friend, request, mine, incoming) {
    const friendName = (friend && friend.name) || (request && request.fromName) || 'your friend';
    if (mode === 'gift') {
      openConfirmModal({
        title: 'Gift this whoop?',
        message: `${friendName} will get ${tradeLabel(mine)}, and nothing is asked back.`,
        confirmLabel: 'Gift',
        onConfirm: () => submitOffer(friend, mine, true)
      });
      return;
    }
    if (mode === 'accept') {
      // t511: replying only PROPOSES the swap. It stays "waiting for the offerer to confirm" until they accept.
      openConfirmModal({
        title: 'Send your reply?',
        message: `Offer ${tradeLabel(mine)} for ${tradeLabel(incoming)}? ${friendName} gets to confirm first, and nothing swaps until they do.`,
        confirmLabel: 'Send reply',
        onConfirm: async () => {
          if (!friendsApi || !friendsApi.replyTrade) { toast('Trading is not available right now', 'warn'); return; }
          const liveR = mine && (save.drones || []).find(d => d && d.id === mine.id);   // fix #5
          if (!liveR || tradeBlockReason(liveR)) { toast((liveR && tradeBlockNote(liveR)) || 'That whoop is no longer in your bag.', 'warn'); return; }
          const r = await friendsApi.replyTrade(request.id, cloneDrone(mine), (save.drones || []).slice());
          if (r && r.ok) {
            if (r.tradeId) rememberOutgoingOffer(r.tradeId, { uid: request.fromUid, name: friendName }, mine, false);   // fix #5
            toast(`Reply sent. Waiting for ${friendName} to confirm.`, 'good');
            try { closeTop(); } catch (e) { /* ignore */ }
            applyFriendsSnapshot();
          } else toast((r && r.message) || 'Could not send that reply', 'warn');
        }
      });
    } else {
      openTradeSendModal(friend, mine);
    }
  }
  function openTradeSendModal(friend, mine) {
    const prev = document.getElementById('ws-confirm-modal');
    if (prev) prev.remove();
    const friendName = (friend && friend.name) || 'your friend';
    const wrap = document.createElement('div');
    wrap.className = 'ws-modal-backdrop';
    wrap.id = 'ws-confirm-modal';
    wrap.innerHTML = `<div class="ws-modal-card" role="dialog" aria-modal="true">
      <div class="ws-modal-title">Send to ${esc(friendName)}?</div>
      <div class="ws-modal-msg">${esc(tradeLabel(mine))} can be a trade (they pick a whoop to send back) or a gift (they just get it).</div>
      <div class="ws-modal-btns">
        <button type="button" class="btn-ghost" id="ws-modal-cancel">Cancel</button>
        <button type="button" class="btn-ghost" id="ws-modal-gift">Gift this whoop</button>
        <button type="button" class="btn-primary" id="ws-modal-confirm">Send trade offer</button>
      </div>
    </div>`;
    document.body.appendChild(wrap);
    const dismiss = () => wrap.remove();
    wrap.onclick = ev => { if (ev.target === wrap) dismiss(); };
    wrap.querySelector('#ws-modal-cancel').onclick = dismiss;
    wrap.querySelector('#ws-modal-confirm').onclick = () => { dismiss(); submitOffer(friend, mine, false); };
    wrap.querySelector('#ws-modal-gift').onclick = () => { dismiss(); submitOffer(friend, mine, true); };
    return wrap;
  }


  function ensureFriendsSave() {
    if (!save.friends || typeof save.friends !== 'object') {
      save.friends = { code: '', handle: '', handleClaimed: false, seenRequestIds: [], appliedTradeIds: [], confirmedTradeIds: [], outgoingOffers: {} };
    }
    if (!Array.isArray(save.friends.seenRequestIds)) save.friends.seenRequestIds = [];
    if (!Array.isArray(save.friends.appliedTradeIds)) save.friends.appliedTradeIds = [];
    if (!Array.isArray(save.friends.confirmedTradeIds)) save.friends.confirmedTradeIds = [];
    if (!save.friends.outgoingOffers || typeof save.friends.outgoingOffers !== 'object' || Array.isArray(save.friends.outgoingOffers)) save.friends.outgoingOffers = {};
    if (!Array.isArray(save.friends.seenDeclinedIds)) save.friends.seenDeclinedIds = [];
    if (!Number.isFinite(Number(save.tradeRevision))) save.tradeRevision = 0;
    return save.friends;
  }
  function isPreResetOffer(r) {
    if (!r || !save) return false;
    const isTrade = (r.type === 'trade' || r.kind === 'trade' || !!(r.payload && r.payload.drone));
    if (!isTrade) return false;
    const resetAt = Number(save.resetAtMs) || 0;
    const created = Number(r.createdAtMs || (r.payload && r.payload.createdAtMs)) || 0;
    if (save.resetIgnoreTrades) return true;
    return !!(resetAt && created > 0 && created < resetAt);
  }
  function friendsPending() {
    return (friendsSnap.requests || []).filter(r => r && r.status !== 'accepted' && r.status !== 'declined' && r.status !== 'cancelled' && !isTradeExpired(r) && !isPreResetOffer(r)
      && !gen2ReqHidden(r));   // GEN2-LOCK
  }
  function friendsPendingCount() { return friendsPending().length; }
  function friendsListsLoaded() {
    if (!friendsSnap) return false;
    if (friendsSnap.status === 'loading') return false;
    if (friendsSnap.friendsLoaded === false || friendsSnap.listsLoaded === false) return false;
    return friendsSnap.status === 'ready';
  }
  function friendsIsLoading() {
    if (!friendsSnap) return true;
    if (friendsSnap.status === 'loading') return true;
    if (friendsSnap.friendsLoaded === false || friendsSnap.listsLoaded === false) return true;
    return false;
  }
  function friendsBtnSub() {
    if (friendsIsLoading()) return 'Loading…';
    const n = friendsPendingCount();
    if (n === 1) return '1 new request';
    if (n > 1) return n + ' new requests';
    if (friendsSnap.status !== 'ready') return 'Add friends';
    const f = (friendsSnap.friends || []).length;
    return f ? (f + ' friend' + (f === 1 ? '' : 's')) : 'Add friends';
  }
  function refreshFriendsChrome() {
    const dot = document.getElementById('pl-friends-dot');
    if (dot) dot.hidden = !friendsDotOn();
    const hudDot = document.getElementById('hud-friends-dot');
    if (hudDot) hudDot.hidden = !friendsDotOn();
    const boardDot = document.getElementById('fr-board-dot');   // t766u
    if (boardDot) boardDot.hidden = !boardCardFellOff();
    const sub = document.querySelector('#pl-friends small');
    if (sub) sub.textContent = friendsBtnSub();
  }
  function friendsInitial(c) {
    const n = String((c && (c.name || c.handle)) || '?').trim();
    return (n.charAt(0) || '?').toUpperCase();
  }
  function markRequestsSeen(ids) {
    const fs = ensureFriendsSave();
    const have = new Set(fs.seenRequestIds);
    let added = false;
    for (const id of ids) {
      if (id && !have.has(id)) { fs.seenRequestIds.push(id); have.add(id); added = true; }
    }
    if (fs.seenRequestIds.length > 80) fs.seenRequestIds = fs.seenRequestIds.slice(-80);
    if (added) persistLocal();
  }
  function friendsBannerFor(req) {
    const name = req.fromName || 'A pilot';
    if (req.type === 'present') return `🎁 ${name} sent you a present! +$H ${req.bux || 0}`;
    if (req.type === 'battle') return req.won ? `⚔️ ${name} beat your team` : `⚔️ Your team held against ${name}!`;
    if (req.type === 'trade' && req.payload && req.payload.counter) return name + ' replied to your trade. Tap to confirm';
    if (req.type === 'trade' && isGiftRequest(req)) return name + ' is gifting you a drone';
    if (req.type === 'trade') return name + ' sent a trade request';
    return name + ' sent a friend request';
  }
  // GEN2-LOCK: a trade/gift carrying a Gen 2 drone (from a test build) is not shown while Gen 2 is hidden
  const gen2ReqHidden = r => !!(r && r.payload && (gen2Hidden(r.payload.drone && r.payload.drone.mon) || gen2Hidden(r.payload.offered && r.payload.offered.mon)));
  function showFriendsBanner(req) {
    if (gen2ReqHidden(req)) return;
    friendsBannerQueue.push(req);
    if (!friendsBannerShowing) friendsNextBanner();
  }
  function friendsNextBanner() {
    const host = $('#ach-banners');
    const req = friendsBannerQueue.shift();
    if (!host || !req) { friendsBannerShowing = false; return; }
    friendsBannerShowing = true;
    const b = document.createElement('div');
    b.className = 'ach-banner friends-banner';
    b.id = 'friends-banner';
    b.setAttribute('role', 'status');
    b.innerHTML = `<span class="ach-banner-ic">${ICON_FRIENDS}</span><b class="ach-banner-name">${esc(friendsBannerFor(req))}</b><span class="ach-banner-go">›</span>`;
    b.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); b.dataset.tapped = '1'; openFriends({ openRequest: req }); });
    host.appendChild(b);
    requestAnimationFrame(() => requestAnimationFrame(() => b.classList.add('in')));
    setTimeout(() => {
      b.classList.remove('in'); b.classList.add('out');
      setTimeout(() => { b.remove(); friendsBannerShowing = false; friendsNextBanner(); }, 380);
    }, 3200 * (typeof SLOWMO === 'number' ? SLOWMO : 1));
  }
  function maybeToastNewRequests() {
    if (!friendsBannersReady) return;
    const fresh = friendsPending().filter(r => r.id && !(save.friends && (save.friends.seenRequestIds || []).includes(r.id)));
    if (!fresh.length) return;
    markRequestsSeen(fresh.map(r => r.id));
    fresh.forEach(r => showFriendsBanner(r));
  }
  function enableFriendsBanners() {
    friendsBannersReady = true;
    maybeToastNewRequests();
  }
  async function copyText(text) {
    const s = String(text || '');
    if (!s) return false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(s); return true; }
    } catch (e) { /* fall through */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = s; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove();
      return ok;
    } catch (e) { return false; }
  }
  async function maybeAutoClaimHandle() {
    if (!friendsApi || friendsSnap.status !== 'ready') return;
    const fs = ensureFriendsSave();
    if (fs.handleClaimed && fs.handle) return;
    const name = sanitizePilotName((save && save.pilotName) || (account && account.name) || '');
    const v = window.WhoopFriends && window.WhoopFriends.isValidHandle(name, sanitizePilotName);
    if (!v || !v.ok) return;
    try {
      const r = await friendsApi.claimHandle(v.name);
      if (r && r.ok) {
        fs.handle = r.handle || v.name;
        fs.handleClaimed = true;
        persist();
        refreshFriendsChrome();
      }
      // If taken, leave the display name alone and let the Friends screen explain.
    } catch (e) { /* still playable without a claimed name */ }
  }
  function absorbPreResetTrades() {
    if (!save || !save.resetIgnoreTrades || !friendsListsLoaded()) return;
    const fs = ensureFriendsSave();
    fs.appliedTradeIds = fs.appliedTradeIds || [];
    fs.confirmedTradeIds = fs.confirmedTradeIds || [];
    const done = (friendsSnap && friendsSnap.completedTrades) || [];
    for (const t of done) {
      const id = t && t.tradeId;
      if (!id) continue;
      if (!fs.appliedTradeIds.includes(id)) fs.appliedTradeIds.push(id);
      if (!fs.confirmedTradeIds.includes(id)) fs.confirmedTradeIds.push(id);
    }
    const pending = [].concat(friendsSnap.requests || [], friendsSnap.outgoingTrades || []);
    for (const req of pending) {
      if (!req || !req.id || !isPreResetOffer(req)) continue;
      try {
        if (friendsApi && friendsApi.decline) friendsApi.decline(req.id);
      } catch (e) { /* never crash */ }
    }
    save.resetIgnoreTrades = false;
    try { persist(); } catch (e) { /* ignore */ }
  }
  function applyFriendsSnapshot() {
    if (!friendsApi) return;
    friendsSnap = friendsApi.snapshot() || friendsSnap;
    const fs = ensureFriendsSave();
    const prof = friendsSnap.profile;
    if (prof && prof.code && !fs.code) { fs.code = prof.code; persistLocal(); }
    if (prof && prof.handle && fs.handleClaimed && !fs.handle) fs.handle = sanitizePilotName(prof.handle);
    // Native: the sweep is two server queries, so it runs once per start / screen open (sweepFriendsOnce), not on every update.
    // The in-memory mock sweeps locally and cheaply, so it keeps sweeping on every snapshot.
    if (friendsApi.kind !== 'native') { try { if (friendsApi.sweepExpired) friendsApi.sweepExpired(); } catch (e) { /* ignore */ } }
    try { absorbPreResetTrades(); } catch (e) { console.warn('absorbPreResetTrades', e); }
    const done = friendsSnap.completedTrades || [];
    // Fix #11: a trade that finishes while you are in a fight waits until the fight is over (it could pull the
    // drone you are flying out of the bag mid-fight). winFight/loseFight/flee call applyFriendsSnapshot again.
    const fightBusy = !!(fight && !fight.over);
    for (const t of done) {
      if (!t || !t.tradeId) continue;
      if ((fs.appliedTradeIds || []).includes(t.tradeId)) continue;
      if (fightBusy) { tradesWaitingForFight = true; continue; }
      try {
        const applied = applyCompletedTrade({
          ok: true,
          tradeId: t.tradeId,
          givenId: t.givenId || t.give,
          received: t.received || t.receive,
          given: t.given,
          gift: !!t.gift,
          friendName: t.friendName || t.peerName || t.fromName || t.toName,
          friendUid: t.friendUid || t.peerUid || t.fromUid || t.toUid,
          tradeRevision: t.tradeRevision,
          createdAtMs: t.createdAtMs || t.createdAt,
          already: !!t.already
        });
        if (applied && applied.ok && !applied.already) confirmCompletedTrade(applied);
      } catch (e) { console.warn('applyCompletedTrade', e); }
    }
    try { noticeDeclinedTrades(); } catch (e) { console.warn('noticeDeclinedTrades', e); }
    try { ackOldTradeResults(done); } catch (e) { /* ignore */ }
    try { receivePresents(); } catch (e) { console.warn('receivePresents', e); }
    try { receiveBattleResults(); } catch (e) { console.warn('receiveBattleResults', e); }
    maybeToastNewRequests();
    try { boardCheckMine(false); } catch (e) { /* ignore */ }   // t766u: is my board card still up?
    refreshFriendsChrome();
  }
  let tradesWaitingForFight = false;
  // Fix #11: called when a fight ends; applies any trade that landed during it.
  function flushTradesAfterFight() {
    if (!tradesWaitingForFight) return;
    tradesWaitingForFight = false;
    try { applyFriendsSnapshot(); } catch (e) { /* ignore */ }
  }
  // Fix #1: once a trade result has been applied AND is 2+ days old, delete the server copy so it can never replay
  // (needs the tradeResults delete rule). Each id is asked once per session; old builds simply skip this.
  const ackedTradeIds = new Set();
  function ackOldTradeResults(done) {
    if (!friendsApi || !friendsApi.ackResult || !save || !save.friends) return;
    const applied = new Set(save.friends.appliedTradeIds || []);
    const cutoff = Date.now() - 2 * 86400000;
    for (const t of done || []) {
      const id = t && t.tradeId;
      if (!id || !applied.has(id) || ackedTradeIds.has(id)) continue;
      const at = Number(t.createdAtMs || 0);
      if (at && at > cutoff) continue;
      ackedTradeIds.add(id);
      try { friendsApi.ackResult(id); } catch (e) { /* ignore */ }
    }
  }
  // t511: tell the sender when a trade they sent (offer, or their reply) was declined. The first snapshot after
  // this ships only seeds the "already seen" list, so old declined offers never pop up.
  function noticeDeclinedTrades() {
    if (!friendsSnap || friendsSnap.declinedLoaded === false || !Array.isArray(friendsSnap.declinedTrades)) return;
    if (!friendsListsLoaded()) return;
    const fs = ensureFriendsSave();
    const seen = new Set(fs.seenDeclinedIds);
    const fresh = friendsSnap.declinedTrades.filter(r => r && r.id && !seen.has(r.id));
    if (!fresh.length) { if (!fs.declinedBaseline) { fs.declinedBaseline = true; persistLocal(); } return; }
    fresh.forEach(r => seen.add(r.id));
    fs.seenDeclinedIds = Array.from(seen).slice(-120);
    const baseline = !!fs.declinedBaseline;
    fs.declinedBaseline = true;
    persistLocal();
    if (!baseline) return;
    fresh.forEach(r => {
      const who = r.toName || 'Your friend';
      toast(r.payload && r.payload.counter ? `${who} declined your reply. Your whoop is free again.` : `${who} declined your trade. Your whoop is free again.`, 'warn');
    });
    try { refreshDroneViews(); } catch (e) { /* ignore */ }
  }
  // t477u: the public "look" a friend sees: avatar + outfit colors/worn cosmetics, plus the buddy drone and badge count
  // for the read-only friend Character screen. Stored on profiles/{uid}.look (needs 'look' in the profiles rules).
  function friendLookPayload() {
    if (!save) return null;
    const g = save.gear || {};
    const worn = {};
    for (const [k, v] of Object.entries(g.worn || {})) if (typeof v === 'string' && v) worn[k] = v.slice(0, 48);
    const gear = { bagTier: Number(g.bagTier) || 0, worn };
    for (const k of ['hatColor', 'goggleColor', 'hoodieColor', 'packColor', 'packAccent']) if (typeof g[k] === 'string') gear[k] = g[k].slice(0, 16);
    let buddy = null;
    try {
      const ad = activeDrone();
      if (ad && ad.mon) buddy = { mon: Number(ad.mon) || 0, name: String(ad.name || '').slice(0, 24), shiny: !!ad.shiny, ...(ad.golden ? { golden: true } : {}), evolved: !!ad.evolved, rarity: String(ad.rarity || '').slice(0, 12), sex: ad.sex === 'f' ? 'f' : 'm' };
    } catch (e) { buddy = null; }
    const look = { v: 1, avatar: Object.assign({}, save.avatar || {}), gear, badges: Object.keys(save.badges || {}).length };
    if (buddy) look.buddy = buddy;
    return look;
  }
  let friendsSyncTimer = null;
  function maybeSyncFriendsProfile() {
    if (!friendsApi || !friendsApi.syncProfile || !save || !account) return;
    let look = null, lookKey = '';
    try { look = friendLookPayload(); lookKey = JSON.stringify(look); } catch (e) { look = null; }
    const key = pilotDisplayName() + '|' + save.level + '|' + ((account && account.photo) || '') + '|' + lookKey;
    if (key === lastFriendsSyncKey) return;
    lastFriendsSyncKey = key;
    // Debounced so tapping through the customizer sends one profile write, not one per tap.
    if (friendsSyncTimer) clearTimeout(friendsSyncTimer);
    friendsSyncTimer = setTimeout(() => {
      friendsSyncTimer = null;
      try { friendsApi.syncProfile({ name: pilotDisplayName(), level: save.level, photo: (account && account.photo) || '', look: friendLookPayload() }); } catch (e) { /* ignore */ }
    }, params.get('mockfriends') === '1' ? 50 : 2500);
  }
  function startFriendsService() {
    if (friendsApi) return;
    const F = window.WhoopFriends;
    if (!F || !F.create) {
      friendsSnap = { status: 'unavailable', profile: null, friends: [], requests: [], message: 'Friends is not available right now.' };
      return;
    }
    let offline = false;
    try { offline = NATIVE ? !!(window.Android.isOnline && !window.Android.isOnline()) : (typeof navigator !== 'undefined' && navigator.onLine === false); } catch (e) { offline = false; }
    try {
      friendsApi = F.create({
        params,
        sanitize: sanitizePilotName,
        account: account || null,
        level: save && save.level,
        native: !!(NATIVE && window.Android && typeof window.Android.friendsStart === 'function'),
        offline,
        profile: { uid: account && account.uid, name: (typeof pilotDisplayName === 'function' && save) ? pilotDisplayName() : '', level: (save && save.level) || 1, photo: (account && account.photo) || '', look: (() => { try { return friendLookPayload(); } catch (e) { return null; } })() }
      });
    } catch (e) {
      friendsApi = null;
      friendsSnap = { status: 'unavailable', profile: null, friends: [], requests: [], message: 'Friends is not available right now.' };
      return;
    }
    applyFriendsSnapshot();
    try { friendsUnsub = friendsApi.onChange(() => { applyFriendsSnapshot(); warmFriendIcons(); }); } catch (e) { friendsUnsub = null; }
    sweepFriendsOnce(true);
    warmFriendIcons();
    const prof = friendsSnap.profile;
    if (prof && prof.code) { ensureFriendsSave().code = prof.code; persistLocal(); }
    maybeAutoClaimHandle();
    if (friendsApi.syncProfile) {
      try { friendsApi.syncProfile({ name: pilotDisplayName(), level: save.level, photo: (account && account.photo) || '', look: friendLookPayload() }); } catch (e) { /* ignore */ }
    }
  }
  function findFriendsRequest(id) {
    if (!id) return null;
    return (friendsSnap.requests || []).find(x => x && x.id === id)
      || (friendsSnap.outgoingTrades || []).find(x => x && x.id === id)
      || null;
  }
  function acceptIncomingGift(req) {
    const offered = req && req.payload && req.payload.drone;
    openConfirmModal({
      title: 'A gift for you!',
      message: `${(req && req.fromName) || 'A friend'} is gifting you ${tradeLabel(offered)}. Accept it?`,
      confirmLabel: 'Accept gift',
      onConfirm: async () => {
        if (!friendsApi || !friendsApi.acceptTrade) { toast('Trading is not available right now', 'warn'); return; }
        const r = await friendsApi.acceptTrade(req.id, null, (save.drones || []).slice());
        if (r && r.ok) {
          const applied = applyCompletedTrade(r);
          if (applied.ok) {
            confirmCompletedTrade({
              ok: true,
              tradeId: applied.tradeId || r.tradeId,
              received: applied.received || r.received || r.receive,
              given: null,
              gift: true,
              friendName: applied.friendName || (req && req.fromName) || ''
            });
            applyFriendsSnapshot();
          } else toast((applied && applied.message) || 'Gift arrived, but your bag could not be updated.', 'warn');
        } else toast((r && r.message) || 'Could not accept that gift', 'warn');
      }
    });
  }
  // t511: the offerer's confirmation screen. B replied with a drone; nothing swaps until the offerer taps Accept here.
  function openTradeConfirm(req) {
    if (gen2ReqHidden(req)) return false;   // GEN2-LOCK
    const reply = req && req.payload && req.payload.drone;           // what they would send us
    const offered = req && req.payload && req.payload.offered;        // what we would give
    const friendName = (req && req.fromName) || 'your friend';
    const mine = offered && (save.drones || []).find(d => d && d.id === offered.id);
    const giveD = mine || offered;
    const card = (label, d) => `<div class="trade-offer-card trade-confirm-card">
        <div class="friends-me-label">${label}</div>
        <div class="trade-offer-row">${droneArt(d, 72)}<div class="grow"><div class="friends-name">${esc(d.name || 'Whoop')}${variantPills(d)}</div>
          <div class="friends-sub">${esc(tradeLabel(d))}</div></div></div>
      </div>`;
    const html = `${header(ICON_FRIENDS, 'Confirm trade', `${esc(friendName)} chose a whoop to send you`, '', 'linear-gradient(135deg,#8B5CF6,#F97316)')}
      <div class="screen-pad" style="gap:10px;" id="trade-confirm-pad">
        ${giveD ? card('You give', giveD) : ''}
        <div class="trade-confirm-arrow" aria-hidden="true">⇅</div>
        ${reply ? card('You get', reply) : ''}
        <div class="muted" style="text-align:center;font-size:12px;">Nothing swaps until you accept. Decline keeps your whoop.</div>
        <button type="button" class="btn-primary" id="trade-confirm-accept">Accept trade</button>
        <button type="button" class="btn-ghost" id="trade-confirm-decline">Decline</button>
        <button type="button" class="btn-ghost" data-close>Back</button>
      </div>`;
    const el = openLayer(html);
    hydrate($('#trade-confirm-pad', el));
    wireClose(el);
    const acceptBtn = $('#trade-confirm-accept', el), declineBtn = $('#trade-confirm-decline', el);
    if (!giveD || !reply) { acceptBtn.disabled = true; }
    acceptBtn.onclick = async () => {
      if (acceptBtn.disabled) return;
      // Fix #5: look again right now. The whoop may have left the bag since this screen opened.
      const stillMine = offered && (save.drones || []).find(d => d && d.id === offered.id);
      if (!mine || !stillMine) { toast('That whoop is no longer in your bag, so this trade can\'t go through. Decline it.', 'warn'); return; }
      if (isTradeExpired(req)) { toast('That offer is more than 7 days old, so it expired.', 'warn'); return; }
      if (!friendsApi || !friendsApi.acceptTrade) { toast('Trading is not available right now', 'warn'); return; }
      acceptBtn.disabled = true; declineBtn.disabled = true;
      const r = await friendsApi.acceptTrade(req.id, null, (save.drones || []).slice());
      if (r && r.ok) {
        const applied = applyCompletedTrade(r);
        if (applied.ok) {
          try { closeTop(); } catch (e) { /* ignore */ }
          confirmCompletedTrade({
            ok: true,
            tradeId: applied.tradeId || r.tradeId,
            received: applied.received || r.received || r.receive,
            given: applied.given || mine,
            gift: false,
            friendName: applied.friendName || friendName
          });
          applyFriendsSnapshot();
        } else { toast((applied && applied.message) || 'Trade finished, but your bag could not be updated.', 'warn'); }
      } else {
        acceptBtn.disabled = false; declineBtn.disabled = false;
        toast((r && r.message) || 'Could not complete that trade', 'warn');
      }
    };
    declineBtn.onclick = async () => {
      if (!friendsApi || !friendsApi.decline) return;
      acceptBtn.disabled = true; declineBtn.disabled = true;
      const r = await friendsApi.decline(req.id);
      if (r && r.ok) {
        toast(`Trade declined. ${giveD ? giveD.name : 'Your whoop'} stays with you.`);
        try { closeTop(); } catch (e) { /* ignore */ }
        applyFriendsSnapshot();
      } else { acceptBtn.disabled = false; declineBtn.disabled = false; toast((r && r.message) || 'Could not decline', 'warn'); }
    };
    return el;
  }
  function openIncomingOffer(req) {
    if (gen2ReqHidden(req)) return false;   // GEN2-LOCK
    if (!req) { toast('That offer is no longer available.', 'warn'); return false; }
    if (isTradeExpired(req)) { toast('That offer is more than 7 days old, so it expired.', 'warn'); return false; }
    const live = findFriendsRequest(req.id) || req;
    if (live.type && live.type !== 'trade') return false;
    if (isTradeExpired(live)) { toast('That offer is more than 7 days old, so it expired.', 'warn'); return false; }
    const gone = live.status && live.status !== 'pending' && live.status !== 'open';
    if (gone || (req.id && !findFriendsRequest(req.id) && live === req && req.type === 'trade')) {
      toast('That offer is no longer available.', 'warn');
      return false;
    }
    const current = findFriendsRequest(req.id) || live;
    if (current.type !== 'trade') return false;
    const friend = { uid: current.fromUid, name: current.fromName };
    if (current.payload && current.payload.counter) { openTradeConfirm(current); return true; }
    if (isGiftRequest(current)) { acceptIncomingGift(current); return true; }
    openTradePicker({ mode: 'accept', friend, request: current, incoming: current.payload && current.payload.drone });
    return true;
  }
  function friendsRequestRowHtml(r) {
    const trade = r.type === 'trade';
    const gift = trade && isGiftRequest(r);
    const counter = trade && !!(r.payload && r.payload.counter);
    const offered = trade && r.payload && r.payload.drone;
    const sub = counter
      ? `Would send ${offered ? tradeLabel(offered) : 'a whoop'}`
      : gift
      ? `${r.fromName || 'A friend'} is gifting you a drone`
      : (trade ? (offered ? tradeLabel(offered) : 'Wants to trade') : 'Wants to be friends');
    const accept = gift
      ? `<button type="button" class="btn-primary" data-gift-accept="${esc(r.id)}">Accept</button>`
      : (trade
        ? `<button type="button" class="btn-primary" data-trade-accept="${esc(r.id)}">${counter ? 'Review' : 'Accept'}</button>`
        : `<button type="button" class="btn-primary" data-accept="${esc(r.id)}">Accept</button>`);
    const art = offered ? `<div class="friends-trade-art">${droneArt(offered, 48)}</div>` : `<div class="friends-av">${esc(friendsInitial(r.fromName ? { name: r.fromName } : r))}</div>`;
    return `<div class="friends-req${trade ? ' trade' : ''}${gift ? ' gift' : ''}" data-req="${esc(r.id)}">
      ${art}
      <div class="grow" style="min-width:0;"><div class="friends-type">${gift ? 'Gift' : (counter ? 'Trade reply' : (trade ? 'Trade request' : 'Friend request'))}</div>
        <div class="friends-name">${esc(r.fromName || 'Pilot')}</div><div class="friends-sub">${esc(sub)}</div></div>
      <div class="friends-actions">${accept}<button type="button" class="btn-ghost" data-decline="${esc(r.id)}">Decline</button></div>
    </div>`;
  }
  function friendsOutgoingRowHtml(r) {
    const offered = r.payload && r.payload.drone;
    const gift = isGiftRequest(r);
    const counter = !!(r.payload && r.payload.counter);
    return `<div class="friends-req trade outgoing${gift ? ' gift' : ''}${counter ? ' counter' : ''}" data-out="${esc(r.id)}">
      ${offered ? `<div class="friends-trade-art">${droneArt(offered, 48)}</div>` : '<div class="friends-av">⇄</div>'}
      <div class="grow" style="min-width:0;"><div class="friends-type">${gift ? 'Gift waiting' : (counter ? 'Waiting for their confirmation' : 'Waiting for reply')}</div>
        <div class="friends-name">${esc(r.toName || 'Friend')}</div>
        <div class="friends-sub">${esc(offered ? (counter ? 'You offered ' : '') + tradeLabel(offered) : (gift ? 'Gift sent' : 'Trade offer sent'))}</div></div>
      <div class="friends-actions">${friendsApi && friendsApi.kind === 'mock' && !counter ? `<button type="button" class="btn-primary" data-sim-accept="${esc((r.payload && r.payload.tradeId) || '')}">Friend replies</button>` : ''}<button type="button" class="btn-ghost" data-decline="${esc(r.id)}">Cancel</button></div>
    </div>`;
  }
  // t477u: friend look (headshot + read-only Character screen). Falls back to the first letter when a friend
  // has not published a look yet (older app, or profiles rules not yet allowing 'look').
  function friendLookOf(f) {
    const lk = f && f.look;
    if (!lk || typeof lk !== 'object' || !lk.avatar || typeof lk.avatar !== 'object') return null;
    const P = window.WS_PLAYER;
    const gear = (lk.gear && typeof lk.gear === 'object') ? lk.gear : {};
    const safeGear = { bagTier: Math.max(0, Math.min(18, Number(gear.bagTier) || 0)), worn: (gear.worn && typeof gear.worn === 'object') ? gear.worn : {} };
    for (const k of ['hatColor', 'goggleColor', 'hoodieColor', 'packColor', 'packAccent']) if (typeof gear[k] === 'string' && /^#[0-9a-f]{3,8}$/i.test(gear[k])) safeGear[k] = gear[k];
    let avatar = lk.avatar;
    try { if (P && P.normalizeAvatar) avatar = P.normalizeAvatar(lk.avatar, safeGear); } catch (e) { return null; }
    let buddy = null;
    const b = lk.buddy;
    if (b && typeof b === 'object' && Number(b.mon) > 0 && monByNum(Number(b.mon)) && !gen2Hidden(b.mon)) {   // GEN2-LOCK
      buddy = { id: 'friend-buddy', mon: Number(b.mon), name: String(b.name || '').slice(0, 24) || monByNum(Number(b.mon)).name, shiny: !!b.shiny, ...(b.golden ? { golden: true } : {}), evolved: !!b.evolved, rarity: String(b.rarity || ''), sex: b.sex === 'f' ? 'f' : 'm' };
    }
    return { avatar, gear: safeGear, buddy, badges: Math.max(0, Number(lk.badges) || 0) };
  }
  // ---- Friends list perf: sweep once, draw head icons one at a time from a cache
  let lastFriendsSweepAt = 0;
  function sweepFriendsOnce(force) {
    if (!friendsApi || !friendsApi.sweepExpired) return;
    const now = Date.now();
    if (!force && now - lastFriendsSweepAt < 20000) return;
    lastFriendsSweepAt = now;
    try { friendsApi.sweepExpired(); } catch (e) { /* ignore */ }
  }
  // Finished icons are kept (key = look + size), so reopening the list or a re-paint costs one cheap copy per friend.
  const friendIconCache = new Map();
  const friendIconQueue = [];   // { c: canvas|null, lk, sig, size } - c null = pre-render only
  let friendIconTimer = 0;
  const FRIEND_ICON_CACHE_MAX = 240;
  function friendIconSig(lk, size) { return size + '|' + JSON.stringify(lk.avatar) + '|' + JSON.stringify(lk.gear); }
  function blitFriendIcon(c, icon) {
    const x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, c.width, c.height);
    x.drawImage(icon, 0, 0);
  }
  function drawFriendHeadshot(c, lk) {
    const P = window.WS_PLAYER;
    if (!P || !P.renderBustIcon) { S.drawPilotPortrait(c, lk.gear, lk.avatar, () => S.drawPilotPortrait(c, lk.gear, lk.avatar)); return; }
    const sig = friendIconSig(lk, c.width);
    if (c._iconSig === sig && c._iconDone) return;   // this canvas already shows exactly this outfit
    c._iconSig = sig; c._iconDone = false;
    const cached = friendIconCache.get(sig);
    if (cached) {
      friendIconCache.delete(sig); friendIconCache.set(sig, cached);   // keep it fresh in the LRU
      blitFriendIcon(c, cached); c._iconDone = true; c._iconHas = true;
      return;
    }
    // Not ready yet: keep whatever the canvas already shows; a brand-new canvas gets an empty round icon, never a bare body.
    if (!c._iconHas) { try { P.paintBustPlaceholder(c, lk.avatar, lk.gear); } catch (e) { /* ignore */ } c._iconHas = true; }
    const q = friendIconQueue.find(e => e.c === c);
    if (q) { q.lk = lk; q.sig = sig; q.size = c.width; } else friendIconQueue.push({ c, lk, sig, size: c.width });
    kickFriendIcons(0);
  }
  function warmFriendIcons() {
    // Prepare icons for every friend whose look is known, in the background, so the list is already dressed when opened.
    const P = window.WS_PLAYER;
    if (!P || !P.renderBustIcon || !friendsSnap) return;
    const list = (friendsSnap.friends || []).slice(0, 60);
    let added = 0;
    for (const f of list) {
      let lk = null;
      try { lk = friendLookOf(f); } catch (e) { lk = null; }
      if (!lk) continue;
      const sig = friendIconSig(lk, 88);
      if (friendIconCache.has(sig) || friendIconQueue.some(e => e.sig === sig)) continue;
      friendIconQueue.push({ c: null, lk, sig, size: 88 });
      added++;
    }
    if (added) kickFriendIcons(400);
  }
  function kickFriendIcons(delay) {
    if (friendIconTimer) return;
    friendIconTimer = setTimeout(pumpFriendIcons, delay);
  }
  function pumpFriendIcons() {
    friendIconTimer = 0;
    const P = window.WS_PLAYER;
    if (!P || !friendIconQueue.length) return;
    // Visible rows first, then off-screen rows, then background pre-renders.
    const vh = window.innerHeight || 800;
    const rank = e => {
      if (!e.c) return 2;
      if (!e.c.isConnected) return 3;
      const r = e.c.getBoundingClientRect();
      return (r.bottom > -60 && r.top < vh + 60) ? 0 : 1;
    };
    const t0 = performance.now();
    let did = 0, waiting = false, foregroundWaiting = false;
    for (let guard = 0; guard < 200 && friendIconQueue.length; guard++) {
      if (did && performance.now() - t0 > 10) break;   // a few at a time; let taps and animation through
      const ranked = friendIconQueue.map(e => ({ e, r: rank(e) })).sort((a, b) => a.r - b.r);
      // dead canvases (screen closed / row replaced) are dropped; their icons will be requested again by the new canvas
      let dropped = false;
      for (const x of ranked) if (x.r === 3) { friendIconQueue.splice(friendIconQueue.indexOf(x.e), 1); dropped = true; }
      if (dropped) continue;
      let pick = null;
      for (const x of ranked) {
        let ready = false;
        try { ready = P.bustReady(x.e.lk.avatar, x.e.lk.gear); } catch (err) { friendIconQueue.splice(friendIconQueue.indexOf(x.e), 1); dropped = true; break; }
        if (ready) { pick = x.e; break; }
        waiting = true;
        if (x.r < 2) foregroundWaiting = true;
      }
      if (dropped) continue;
      if (!pick) break;
      // Background pre-renders only run when nothing visible is waiting and the game is not busy.
      if (!pick.c && (foregroundWaiting || (fight && !fight.over))) { waiting = true; break; }
      try {
        let icon = friendIconCache.get(pick.sig);
        if (!icon) {
          icon = document.createElement('canvas');
          icon.width = icon.height = pick.size;
          P.renderBustIcon(icon, pick.lk.avatar, pick.lk.gear);
          friendIconCache.set(pick.sig, icon);
          while (friendIconCache.size > FRIEND_ICON_CACHE_MAX) friendIconCache.delete(friendIconCache.keys().next().value);
        }
        // everyone waiting for this exact outfit gets it now
        for (let i = friendIconQueue.length - 1; i >= 0; i--) {
          const e = friendIconQueue[i];
          if (e.sig !== pick.sig) continue;
          friendIconQueue.splice(i, 1);
          if (e.c && e.c.isConnected && e.c._iconSig === e.sig) { blitFriendIcon(e.c, icon); e.c._iconDone = true; e.c._iconHas = true; }
        }
        did++;
        if (!pick.c) break;   // background pre-render: one per slot
      } catch (err) {
        console.warn('friend icon', err);
        const i = friendIconQueue.indexOf(pick); if (i >= 0) friendIconQueue.splice(i, 1);
      }
    }
    if (friendIconQueue.length) kickFriendIcons(did ? (friendIconQueue.every(e => !e.c) ? 140 : 16) : (waiting ? 90 : 16));
  }
  if (window.WS_PLAYER && window.WS_PLAYER.onLoadAny) window.WS_PLAYER.onLoadAny(() => { if (friendIconQueue.length && !friendIconTimer) kickFriendIcons(30); });
  function friendByUid(uid) { return (friendsSnap.friends || []).find(x => x && x.uid === uid) || null; }
  function friendAvatarHtml(f, size = 44) {
    const lk = friendLookOf(f);
    if (!lk) return `<div class="friends-av">${esc(friendsInitial(f))}</div>`;
    return `<div class="friends-av friends-av-look"><canvas data-draw="friendhero" data-uid="${esc(f.uid)}" width="${size * 2}" height="${size * 2}" style="width:${size}px;height:${size}px;"></canvas></div>`;
  }
  // ---- Xmas update A: daily friend presents
  function presentCfg() { return Object.assign({ cooldownMs: 86400000, bux: [15, 45], itemRolls: [{ n: 1, w: 1 }], itemPool: [{ k: 'glue', w: 1 }] }, D.FRIEND_PRESENT || {}); }
  function presentLastSentMs(uid) {
    const srv = friendsSnap && friendsSnap.presentSentAt && Number(friendsSnap.presentSentAt[uid]) || 0;
    const loc = save && save.friends && save.friends.presentSentAt && Number(save.friends.presentSentAt[uid]) || 0;
    return Math.max(srv, loc);
  }
  function presentCooldownLeftMs(uid, now = Date.now()) {
    const last = presentLastSentMs(uid);
    return last ? Math.max(0, last + presentCfg().cooldownMs - now) : 0;
  }
  function presentReward(id) {
    const C = presentCfg();
    const r = rngFrom('present|' + id);
    const [b0, b1] = C.bux;
    const bux = Math.round(b0 + r() * (b1 - b0));
    const items = {};
    const rolls = pickWeighted(C.itemRolls, r).n;
    for (let i = 0; i < rolls; i++) { const k = pickWeighted(C.itemPool, r).k; items[k] = (items[k] || 0) + 1; }
    return { bux, items };
  }
  function presentBtnHtml(f) {
    const left = presentCooldownLeftMs(f.uid);
    const label = left > 0 ? formatCooldownPill(left).replace(/\s\d+s$/, '') : 'Send';
    return `<button type="button" class="friend-present-btn${left > 0 ? ' cooling' : ''}" data-present="${esc(f.uid)}" ${left > 0 ? 'aria-disabled="true"' : ''} title="${left > 0 ? 'Present sent. You can send another when the timer runs out.' : 'Send a daily present'}" aria-label="Send ${esc(f.name || 'friend')} a present"><span class="fp-ic">🎁</span><small>${esc(label)}</small></button>`;
  }
  let presentSending = false;
  async function sendFriendPresent(uid, onDone) {
    if (presentSending) return;
    if (!friendsApi || !friendsApi.sendPresent) { toast('Presents need the latest update.', 'warn'); return; }
    const f = friendByUid(uid);
    if (!f) { toast('You can only send presents to friends.', 'warn'); return; }
    const left = presentCooldownLeftMs(uid);
    if (left > 0) { toast(`You can send ${f.name || 'them'} another present in ${formatCooldownPill(left)}.`); return; }
    presentSending = true;
    let r = null;
    try { r = await friendsApi.sendPresent(uid); } finally { presentSending = false; }
    if (r && r.ok) {
      const fs = ensureFriendsSave();
      fs.presentSentAt = fs.presentSentAt || {};
      fs.presentSentAt[uid] = Date.now();
      persistLocal();
      playSfx('buy');
      toast(`🎁 Present sent to ${f.name || 'your friend'}!`, 'good');
    } else toast((r && r.message) || 'Could not send that present.', 'warn');
    if (onDone) onDone();
  }
  // Receiving: every present addressed to us is opened once (ids are remembered in the save), shown as left-side
  // item bubbles with a banner, then removed from the server.
  function receivePresents() {
    if (!friendsSnap || !Array.isArray(friendsSnap.presents) || !friendsSnap.presents.length || !save) return;
    if (fight && !fight.over) { tradesWaitingForFight = true; return; }
    const fs = ensureFriendsSave();
    fs.claimedPresentIds = Array.isArray(fs.claimedPresentIds) ? fs.claimedPresentIds : [];
    const have = new Set(fs.claimedPresentIds);
    let got = 0;
    for (const p of friendsSnap.presents) {
      if (!p || !p.id) continue;
      if (have.has(p.id)) { try { friendsApi.claimPresent && friendsApi.claimPresent(p.id); } catch (e) { /* ignore */ } continue; }
      const rw = presentReward(p.id);
      have.add(p.id); fs.claimedPresentIds.push(p.id);
      save.bux += rw.bux;
      save.journal.presentsReceived = (Number(save.journal.presentsReceived) || 0) + 1;
      if (fs.claimedPresentIds.length > 400) fs.claimedPresentIds = fs.claimedPresentIds.slice(-400);
      awardItems(rw.items, true);
      try { showBuxOrb(rw.bux, got); } catch (e) { /* ignore */ }
      showFriendsBanner({ id: 'present-' + p.id, type: 'present', fromName: p.fromName || 'A friend', bux: rw.bux, items: rw.items });
      got++;
      try { friendsApi.claimPresent && friendsApi.claimPresent(p.id); } catch (e) { /* ignore */ }
    }
    if (got) { persist(); updateHud(); playSfx('buy'); }
  }
  // ---- Friend battles (async). You fight a saved copy of a friend's 3-drone Battle Team (battleTeam/{uid}), played by
  // the gym boss AI. Their drones are rebuilt here from species + IVs (+ evolved) at their level, capped at their profile
  // level, and every drone goes through sanitizeIncomingDrone; stored stats are never used. One REWARDED battle per friend
  // every 24 h (server-checked claim battleSent/{me}/to/{friend}, like presents); after that, practice battles with no rewards.
  function friendBattleCfg() { return Object.assign({ cooldownMs: 86400000, winXp: [30, 3], winBux: [50, 1], lossXpShare: 0.34 }, D.FRIEND_BATTLE || {}); }
  function friendBattleSupported() {
    return !!(friendsApi && typeof friendsApi.battleTeamGet === 'function' && (typeof friendsApi.battleSupported !== 'function' || friendsApi.battleSupported()));
  }
  function battleLastMs(uid) {
    const srv = friendsSnap && friendsSnap.battleSentAt && Number(friendsSnap.battleSentAt[uid]) || 0;
    const loc = save && save.friends && save.friends.battleSentAt && Number(save.friends.battleSentAt[uid]) || 0;
    return Math.max(srv, loc);
  }
  function battleCooldownLeftMs(uid, now = Date.now()) {
    const last = battleLastMs(uid);
    return last ? Math.max(0, last + friendBattleCfg().cooldownMs - now) : 0;
  }
  function friendBattleRewards(won, L = save.level) {
    const C = friendBattleCfg(), lv = Math.max(1, Number(L) || 1);
    const winXp = Math.round(C.winXp[0] + C.winXp[1] * lv);
    return won ? { xp: winXp, bux: Math.round(C.winBux[0] + C.winBux[1] * lv) } : { xp: Math.round(winXp * C.lossXpShare), bux: 0 };
  }
  // The level their drones fight at: the snapshot's level, never above the friend's profile level (or ours if that is unknown).
  function friendBattleLevel(docLevel, profileLevel) {
    const a = Math.floor(Number(docLevel)) || 0, b = Math.floor(Number(profileLevel)) || 0;
    const cap = b > 0 ? b : Math.max(1, save.level || 1);
    return clamp(Math.min(a > 0 ? a : cap, cap), 1, D.MAX_LEVEL);
  }
  function friendBattleDrone(raw, lvl) {
    const d = sanitizeIncomingDrone(raw);
    if (!d || !d.mon || gen2Hidden(d.mon)) return null;
    const sp = monByNum(d.mon);
    if (!sp) return null;
    const L = clamp(Math.floor(Number(lvl)) || 1, 1, D.MAX_LEVEL);
    const base = makeMonDrone(sp.num, { ivs: d.ivs, rarity: d.rarity }).base;   // never the stored base/stats
    const k = statScale(L) * evoMult(d);
    const maxHp = Math.max(1, Math.round(base.hp * k));
    const evoName = d.evolved && evoOf(sp.num) ? evoOf(sp.num).name : sp.name;
    const e = { name: d.name || evoName, speciesName: evoName, lvl: L, rarity: d.rarity, mon: sp.num, sex: d.sex, shiny: !!d.shiny, type: sp.type,
      maxHp, hp: maxHp, dmg: Math.round(base.dmg * k), def: Math.round(base.def * k), ivs: d.ivs.slice() };
    if (d.evolved) e.evolved = true;
    if (d.golden) e.golden = true;
    if (d.xmasVariant) e.xmasVariant = true;
    e.moves = movesFor(e);
    return e;
  }
  function friendBattleSquad(doc, profileLevel) {
    if (!doc || !Array.isArray(doc.team)) return [];
    const L = friendBattleLevel(doc.level, profileLevel);
    return doc.team.slice(0, 3).map(raw => friendBattleDrone(raw, L)).filter(Boolean);
  }
  // What friends fight: species, nickname, sex, rarity, IVs and the look flags of the 3 Battle Team whoops, plus our level.
  // No stats and no moves (both are rebuilt from the species on the other phone).
  function battleTeamSnapshot() {
    const ids = Array.isArray(save.battleTeam) ? save.battleTeam : [];
    const team = ids.map(id => (save.drones || []).find(d => d && d.id === id)).filter(d => d && d.mon && !gen2Hidden(d.mon)).slice(0, 3).map(d => {
      const o = { mon: Number(d.mon), name: String(d.name || '').slice(0, 24), sex: d.sex === 'f' ? 'f' : 'm', shiny: !!d.shiny, rarity: String(d.rarity || ''), ivs: droneIvs(d) };
      if (d.evolved) o.evolved = true;
      if (d.golden) o.golden = true;
      if (d.xmasVariant) o.xmasVariant = true;
      return o;
    });
    return { v: 1, level: Math.max(1, Math.floor(Number(save.level) || 1)), team };
  }
  let lastBattleTeamKey = '', battleTeamTimer = null, battleTeamRetryAt = 0;
  function maybeSyncBattleTeam() {
    if (!friendsApi || !save || !account || !friendBattleSupported() || typeof friendsApi.battleTeamSave !== 'function') return;
    if (Date.now() < battleTeamRetryAt) return;
    let key = '';
    try { key = JSON.stringify(battleTeamSnapshot()); } catch (e) { return; }
    if (key === lastBattleTeamKey) return;
    lastBattleTeamKey = key;
    if (battleTeamTimer) clearTimeout(battleTeamTimer);
    battleTeamTimer = setTimeout(() => {
      battleTeamTimer = null;
      let snap;
      try { snap = battleTeamSnapshot(); } catch (e) { return; }
      Promise.resolve(friendsApi.battleTeamSave(snap)).then(r => {
        if (r && r.ok) return;
        lastBattleTeamKey = '';                                // try again later (rules not deployed yet, offline...)
        battleTeamRetryAt = Date.now() + 10 * 60000;
      }).catch(() => { lastBattleTeamKey = ''; battleTeamRetryAt = Date.now() + 10 * 60000; });
    }, params.get('mockfriends') === '1' ? 50 : 2500);
  }
  // Results of rewarded battles friends fought against our team: one notice each, then removed from the server.
  function receiveBattleResults() {
    if (!friendsSnap || !Array.isArray(friendsSnap.battleResults) || !friendsSnap.battleResults.length || !save) return;
    if (fight && !fight.over) { tradesWaitingForFight = true; return; }
    const fs = ensureFriendsSave();
    fs.seenBattleResultIds = Array.isArray(fs.seenBattleResultIds) ? fs.seenBattleResultIds : [];
    const have = new Set(fs.seenBattleResultIds);
    let got = 0;
    for (const r of friendsSnap.battleResults) {
      if (!r || !r.id) continue;
      if (!have.has(r.id)) {
        have.add(r.id); fs.seenBattleResultIds.push(r.id);
        showFriendsBanner({ id: 'battle-' + r.id, type: 'battle', fromName: r.fromName || 'A friend', won: !!r.won });
        got++;
      }
      try { friendsApi.claimBattleResult && friendsApi.claimBattleResult(r.id); } catch (e) { /* ignore */ }
    }
    if (fs.seenBattleResultIds.length > 400) fs.seenBattleResultIds = fs.seenBattleResultIds.slice(-400);
    if (got) persistLocal();
  }
  function battleBtnHtml(f) {
    if (!friendBattleSupported()) return '';
    const practice = battleCooldownLeftMs(f.uid) > 0;
    return `<button type="button" class="friend-battle-btn${practice ? ' practice' : ''}" data-battle="${esc(f.uid)}" title="${practice ? 'Practice battle (no rewards)' : 'Battle their team'}" aria-label="Battle ${esc(f.name || 'friend')}"><span class="fp-ic">⚔️</span><small>${practice ? 'Practice' : 'Battle'}</small></button>`;
  }
  const FRIEND_BATTLE_RULES_MSG = "Friend battles aren't switched on yet. Try again soon.";
  let friendBattleLoading = false;
  async function openFriendBattle(uid) {
    if (friendBattleLoading || (fight && !fight.over)) return null;
    if (!friendBattleSupported()) { toast('Friend battles need the latest update.', 'warn'); return null; }
    const f = friendByUid(uid);
    if (!f) { toast('You can only battle friends.', 'warn'); return null; }
    const nm = f.name || f.handle || 'Pilot';
    const html = `${header('⚔️', `Battle ${esc(nm)}`, 'Friend Battle', '', 'linear-gradient(135deg,#7C3AED,#F97316)')}
      <div class="screen-pad" style="gap:10px;" id="fb-pad"><div class="friends-offline" id="fb-loading">Loading ${esc(nm)}'s Battle Team…</div>
        <button type="button" class="btn-ghost" data-close>← Back to Friends</button></div>`;
    const el = openLayer(html);
    el.id = el.id || 'fb-layer';
    wireClose(el);
    const pad = $('#fb-pad', el);
    const bindBack = () => pad.querySelectorAll('[data-close]').forEach(b => bindTap(b, () => closeLayerEl(el)));
    const showMsg = (id, msg) => { pad.innerHTML = `<div class="friends-offline" id="${id}">${esc(msg)}</div><button type="button" class="btn-ghost" data-close>← Back to Friends</button>`; bindBack(); };
    friendBattleLoading = true;
    let res = null, prof = null;
    try {
      [res, prof] = await Promise.all([
        Promise.resolve(friendsApi.battleTeamGet(uid)).catch(() => null),
        friendsApi.getProfile ? Promise.resolve(friendsApi.getProfile(uid)).catch(() => null) : Promise.resolve(null)
      ]);
    } finally { friendBattleLoading = false; }
    if (!el.isConnected) return null;
    if (!res || !res.ok) {
      if (res && res.reason === 'rules') showMsg('fb-unavailable', FRIEND_BATTLE_RULES_MSG);
      else if (res && res.reason === 'unavailable') showMsg('fb-unavailable', res.message || 'Friend battles need the latest update.');
      else showMsg('fb-unavailable', "Couldn't load their Battle Team. Check your connection and try again.");
      return el;
    }
    const profLvl = prof && prof.ok && Number(prof.level) > 0 ? Number(prof.level) : (Number(f.profileLevel) || Number(f.level) || 0);
    const theirs = res.exists ? friendBattleSquad(res, profLvl) : [];
    if (!theirs.length) { showMsg('fb-noteam', `${nm} hasn't set up a Battle Team yet. It shows up after they open the latest version.`); return el; }
    const usable = d => d && droneStats(d).hp > 0 && !isDronePendingTrade(d);
    let picks = (Array.isArray(save.battleTeam) ? save.battleTeam : []).map(id => (save.drones || []).find(d => d && d.id === id)).filter(usable).map(d => d.id).slice(0, 3);
    let starting = false;
    const card = (d, lvl, extra = '') => `<div class="fb-card r-${esc(d.rarity || 'common')}">${droneArt(d, 56)}<b>${esc(d.name)}${sexGlyph(d)}</b><small>${esc(rarityById(d.rarity).label)} · Lv.${lvl}</small>${variantPills(d)}${extra}</div>`;
    const paint = () => {
      const left = battleCooldownLeftMs(uid);
      const rewarded = left <= 0;
      const rw = friendBattleRewards(true);
      const mine = [0, 1, 2].map(i => {
        const d = picks[i] && (save.drones || []).find(x => x && x.id === picks[i]);
        if (!d) return `<button type="button" class="fb-card fb-slot empty" data-fb-slot="${i}"><span class="fb-plus">+</span><small>Pick a whoop</small></button>`;
        const st = droneStats(d);
        return `<button type="button" class="fb-slot" data-fb-slot="${i}">${card(d, save.level, `<small class="fb-hp">HP ${st.hp}/${st.maxHp}</small>`)}</button>`;
      }).join('');
      pad.innerHTML = `
        <div class="fb-mode ${rewarded ? 'rewarded' : 'practice'}" id="fb-mode">${rewarded
          ? `Rewarded battle (1 per friend per day): win for +${fmt(rw.xp)} XP and +$H ${fmt(rw.bux)}.`
          : `Practice battle · no rewards. Your next rewarded battle with ${esc(nm)} is in ${formatCooldownPill(left)}.`}</div>
        <div class="friends-section-title">${esc(nm)}'s team</div>
        <div class="fb-team" id="fb-their">${theirs.map(e => card(e, e.lvl)).join('')}</div>
        <div class="friends-section-title">Your team <small class="muted">(tap to change)</small></div>
        <div class="fb-team" id="fb-mine">${mine}</div>
        <button type="button" class="btn-primary" id="fb-go" ${picks.length ? '' : 'disabled'}>⚔️ ${rewarded ? 'Battle!' : 'Practice battle'}</button>
        <button type="button" class="btn-ghost" data-close>← Back to Friends</button>`;
      hydrate(pad);
      bindBack();
      pad.querySelectorAll('[data-fb-slot]').forEach(b => b.onclick = () => {
        const i = Number(b.dataset.fbSlot);
        openDroneBag(null, { tradePick: {
          title: 'Pick a whoop',
          sub: `Pick a whoop to battle ${nm}'s team`,
          blockFor: d => (!d.mon ? { code: 'missing', message: "That whoop can't fly in friend battles." }
            : droneStats(d).hp <= 0 ? { code: 'crashed', message: 'That whoop is crashed. Repair it first.' }
            : isDronePendingTrade(d) ? { code: 'pending', message: 'In a pending trade. Cancel it first.' }
            : (picks.includes(d.id) && picks[i] !== d.id) ? { code: 'team', message: 'Already picked for this battle.' } : null),
          onPick: d => { const next = picks.slice(); next[i] = d.id; picks = next.filter(Boolean).slice(0, 3); closeTop(); paint(); }
        } });
      });
      const go = $('#fb-go', pad);
      if (go) go.onclick = () => startFriendBattle();
    };
    async function startFriendBattle() {
      if (starting || (fight && !fight.over)) return;
      const ids = picks.map(id => (save.drones || []).find(d => d && d.id === id)).filter(usable).map(d => d.id).slice(0, 3);
      if (!ids.length) { toast('Pick at least one healthy whoop.', 'warn'); return; }
      starting = true;
      let rewarded = false, claimAtMs = 0;
      try {
        if (battleCooldownLeftMs(uid) <= 0) {
          const r = await Promise.resolve(friendsApi.battleStart(uid)).catch(() => null);
          if (r && r.ok) {
            rewarded = true; claimAtMs = Number(r.claimAtMs) || 0;
            const fs = ensureFriendsSave();
            fs.battleSentAt = fs.battleSentAt || {};
            fs.battleSentAt[uid] = Date.now();
            persistLocal();
          } else toast(r && r.reason === 'cooldown' ? "Today's rewarded battle is used up, so this is a practice battle." : "Couldn't start a rewarded battle, so this is a practice battle.", 'warn');
        }
      } finally { starting = false; }
      if (!el.isConnected || (fight && !fight.over)) return;
      const squad = friendBattleSquad(res, profLvl);
      if (!squad.length) return;
      closeLayerEl(el);
      friendTeamIds = ids;
      beginFight({ type: 'friend', friendUid: uid, friendName: nm, rewarded, claimAtMs, pilot: nm, title: `Battle ${nm}`,
        subtitle: rewarded ? 'Friend Battle' : 'Practice battle', enemyTeam: squad, enemyIdx: 0, enemy: squad[0], bossStunCount: 0 });
    }
    paint();
    el._fbPaint = paint;
    return el;
  }
  function friendBattleOver(f, won, fled) {
    friendTeamIds = null;
    let xp = 0, bux = 0;
    if (f.rewarded) {
      const rw = friendBattleRewards(won);
      bux = rw.bux;
      save.bux += bux;
      xp = boostXp(rw.xp);
      gainXp(xp, { raw: true });
      if (won) save.journal.friendBattlesWon = (Number(save.journal.friendBattlesWon) || 0) + 1;
      try { if (friendsApi && friendsApi.battleResult) Promise.resolve(friendsApi.battleResult({ toUid: f.friendUid, toName: f.friendName, won: !!won, claimAtMs: f.claimAtMs })).catch(() => {}); } catch (e) { /* ignore */ }
    }
    lastFight = { won: !!won, xp, bux, items: {} };
    persist();
    closeTop();   // the fight screen
    const nm = f.friendName || 'Friend';
    const title = won ? `You beat ${nm}'s team!` : `${nm}'s team held!`;
    const html = `${header(won ? '🏆' : '💥', won ? 'You Won' : 'You Lost', esc(nm), f.rewarded ? '<span class="soft-chip sky">Friend Battle</span>' : '<span class="soft-chip">Practice battle</span>', won ? 'linear-gradient(135deg,#7C3AED,#0EA5E9)' : 'linear-gradient(135deg,#F43F5E,#F97316)')}
      <div class="screen-pad" style="gap:12px;">
        <div class="outcome-stage fb-outcome">${(f.enemyTeam || []).map(e => droneArt(e, 76, !!won)).join('')}</div>
        <div class="fb-result-title" id="fb-result-title">${esc(title)}</div>
        ${f.rewarded ? rewardChips({ xp, bux }) : '<div class="fb-mode practice" id="fb-result-practice">Practice battle · no rewards</div>'}
        <div class="win-bottom-wrap" style="margin-top:auto;"><button class="btn-primary" style="width:100%;" id="fb-cont">Continue</button></div>
      </div>`;
    const el = openLayer(html, { bags: true, onClose: () => { fight = null; renderSpawns(); flushTradesAfterFight(); } });
    $('#fb-cont', el).onclick = () => closeTop();
    if (fled) toast('You forfeited the friend battle', 'warn');
    return el;
  }
  function friendsRowHtml(f) {
    const pending = (friendsSnap.outgoingTrades || []).some(r => r.toUid === f.uid);
    const nm = f.name || f.handle || 'Pilot';
    return `<div class="friends-row" data-friend="${esc(f.uid)}">
      <button type="button" class="friends-who" data-friend-view="${esc(f.uid)}" aria-label="View ${esc(nm)}">${friendAvatarHtml(f)}<span class="friends-name">${esc(nm)}</span></button>
      ${presentBtnHtml(f)}
      ${battleBtnHtml(f)}
      <div class="friends-actions"><button type="button" class="btn-primary" data-trade="${esc(f.uid)}" ${pending ? 'disabled title="Offer already pending"' : ''}>${pending ? 'Pending' : 'Trade'}</button><button type="button" class="btn-ghost" data-remove="${esc(f.uid)}">Remove</button></div>
    </div>`;
  }
  // t477u: read-only Character screen for a friend (their look, name, buddy and badge count).
  function openFriendCharacter(uid) {
    const f = friendByUid(uid);
    if (!f) { toast('That pilot is no longer on your friends list', 'warn'); return null; }
    const lk = friendLookOf(f);
    const nm = f.name || f.handle || 'Pilot';
    const handle = f.handle && f.handle !== nm ? `@${f.handle}` : '';
    const seen = (window.WhoopFriends && window.WhoopFriends.fmtLastSeen(f.lastSeenAtMs)) || '';
    // t481u: last recorded level, from the live profiles/{uid}.level (hydrated or freshly read below); hidden if unknown.
    const knownLvl = Number(f.profileLevel) > 0 ? Math.floor(Number(f.profileLevel)) : 0;
    const lvlSpan = `<span class="fc-level${knownLvl ? '' : ' hidden'}" id="fc-level">${knownLvl ? `Level ${knownLvl}` : ''}</span> `;
    const subBits = ['Friend'];
    if (handle) subBits.push(esc(handle));
    if (lk) subBits.push(`${lk.badges}/${listedLeaders().length} badges`);
    const stage = lk
      ? `<div class="pilot-stage friend-stage" id="friend-stage">
          ${lk.buddy ? `<div class="pilot-buddy friend-buddy">${droneArt(lk.buddy, 56)}<span class="pilot-buddy-lbl">${esc(lk.buddy.name)}</span></div>` : ''}
          <canvas id="friend-herofull" data-draw="friendfull" data-uid="${esc(f.uid)}" width="600" height="800" style="width:282px;height:376px;"></canvas>
        </div>`
      : `<div class="friend-nolook"><div class="friends-av friend-nolook-av">${esc(friendsInitial(f))}</div><div class="muted">${esc(nm)} hasn't shared their look yet. It shows up once they open the latest version.</div></div>`;
    const html = `${header('🧢', nm, lvlSpan + subBits.join(' · '), '', 'linear-gradient(135deg,#0EA5E9,#F97316)')}
      <div class="screen-pad" style="gap:10px;" id="friend-char-pad">
        ${stage}
        ${seen ? `<div class="muted friend-seen">Last seen ${esc(seen)}</div>` : ''}
        <button type="button" class="btn-primary" id="fc-trade">Trade with ${esc(nm)}</button>
        <button type="button" class="btn-ghost" data-close>← Back to Friends</button>
      </div>`;
    const el = openLayer(html);
    wireClose(el);
    const tb = $('#fc-trade', el);
    if (tb) tb.onclick = () => openTradePicker({ mode: 'offer', friend: f });
    if (friendsApi && friendsApi.getProfile) {
      Promise.resolve(friendsApi.getProfile(uid)).then(r => {
        if (!r || !r.ok || !el.isConnected) return;
        const lv = Number(r.level);
        const live = friendByUid(uid);
        if (live && lv > 0) { live.level = lv; live.profileLevel = lv; }
        const lvEl = $('#fc-level', el);
        if (lvEl) {
          lvEl.textContent = lv > 0 ? `Level ${Math.floor(lv)}` : '';
          lvEl.classList.toggle('hidden', !(lv > 0));
        }
        if (live && r.look && typeof r.look === 'object' && JSON.stringify(r.look) !== JSON.stringify(live.look || null)) {
          live.look = r.look;
          const stage = $('#friend-stage', el); if (stage) hydrate(stage);
        }
      }).catch(() => { /* keep whatever we had */ });
    }
    return el;
  }
  function friendsUnavailableText() {
    if (friendsSnap.message) return friendsSnap.message;
    if (friendsSnap.status === 'offline') return 'Friends needs an internet connection. Your friends list will show up when you are back online.';
    if (friendsSnap.status === 'guest') return 'Sign in to add friends.';
    return 'Friends is not available right now. Check your connection, or try again after an update.';
  }

  let lastFriendLookRefreshAt = 0;
  function refreshFriendLooks() {
    // t477u: native re-reads friends' profiles (names + looks) after each profile sync; at most once a minute here.
    if (!friendsApi || !friendsApi.syncProfile || friendsApi.kind !== 'native' || !save || !account) return;
    if (Date.now() - lastFriendLookRefreshAt < 60000) return;
    lastFriendLookRefreshAt = Date.now();
    try { friendsApi.syncProfile({ name: pilotDisplayName(), level: save.level, photo: (account && account.photo) || '', look: friendLookPayload() }); } catch (e) { /* ignore */ }
  }
  // Updates the Friends screen in place: rows (and sections) whose markup did not change keep their DOM node, so their
  // painted head icons stay on screen and nothing flickers. Returns true when nothing changed at all.
  function morphKey(n) {
    const d = n.dataset || {};
    if (d.friend) return 'f:' + d.friend;
    if (d.req) return 'r:' + d.req;
    if (d.out) return 'o:' + d.out;
    return n.id ? '#' + n.id : null;
  }
  function morphChildren(dst, src) {
    const olds = Array.from(dst.children);
    const byKey = new Map();
    const keyless = [];
    for (const o of olds) { const k = morphKey(o); if (k) byKey.set(k, o); else keyless.push(o); }
    const next = [];
    const used = new Set();
    for (const n of Array.from(src.children)) {
      const html = n.outerHTML;
      const k = morphKey(n);
      let hit = null;
      if (k) hit = byKey.get(k) || null;
      else hit = keyless.find(o => !used.has(o) && o._srcHtml === html) || null;
      if (hit && !used.has(hit)) {
        if (hit._srcHtml === html) { used.add(hit); next.push(hit); continue; }
        if (k && (k === '#friends-list' || k === '#friends-requests' || k === '#friends-outgoing')) {
          morphChildren(hit, n); hit._srcHtml = html; used.add(hit); next.push(hit); continue;
        }
      }
      n._srcHtml = html;
      next.push(n);
    }
    next.forEach((n, i) => { if (dst.children[i] !== n) dst.insertBefore(n, dst.children[i] || null); });
    while (dst.children.length > next.length) dst.removeChild(dst.lastElementChild);
    // whitespace-only text nodes between elements are not needed (the containers are flex/block)
    Array.from(dst.childNodes).forEach(x => { if (x.nodeType === 3) dst.removeChild(x); });
  }
  function morphFriendsPad(pad, html) {
    if (pad._lastHtml === html) return true;
    pad._lastHtml = html;
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    morphChildren(pad, tmp);
    return false;
  }
  // ---- t766u Pilot Board: a cork board of pinned pilot cards (profile pic, name, level) on board/{uid}.
  // One card per pilot; a card falls off after D.PILOT_BOARD.cardDays (7) days and can be re-pinned any number of times.
  // Expiry is only "list cards pinned in the last 7 days", so nothing has to be cleaned up on the server.
  function boardCfg() { return Object.assign({ cardDays: 7, batch: 6, fetchLimit: 60, recheckMs: 30 * 60000, cacheMs: 60000 }, D.PILOT_BOARD || {}); }
  function boardCardLifeMs() { return boardCfg().cardDays * 86400000; }
  const boardState = { pinnedAtMs: 0, known: false, checkedAt: 0, checking: false, list: null, listAt: 0 };
  const boardCardsByUid = new Map();
  const boardSent = new Set();
  // My own card fell off (pinned before, now 7+ days old) and I haven't answered the re-pin popup for this card yet.
  function boardCardFellOff() {
    if (!boardState.known || !boardState.pinnedAtMs) return false;
    if (trustedNow() - boardState.pinnedAtMs < boardCardLifeMs()) return false;
    return !(save && save.friends && Number(save.friends.boardAckAt) === boardState.pinnedAtMs);
  }
  function friendsDotOn() { return !!friendsPendingCount() || boardCardFellOff(); }
  function boardCheckMine(force) {
    if (!friendsApi || !friendsApi.boardMine || boardState.checking) return;
    if (!friendsSnap || friendsSnap.status !== 'ready') return;
    if (!force && boardState.checkedAt && Date.now() - boardState.checkedAt < boardCfg().recheckMs) return;
    boardState.checking = true;
    boardState.checkedAt = Date.now();
    Promise.resolve(friendsApi.boardMine()).then(r => {
      boardState.checking = false;
      if (!r || !r.ok) return;
      boardState.known = true;
      boardState.pinnedAtMs = Number(r.pinnedAtMs) || 0;
      refreshFriendsChrome();
      boardSyncPinBtn();
    }).catch(() => { boardState.checking = false; });
  }
  // pt791u: my card is pinned and under 7 days old.
  function boardCardActive() {
    return !!(boardState.known && boardState.pinnedAtMs && trustedNow() - boardState.pinnedAtMs < boardCardLifeMs());
  }
  function boardSyncPinBtn() {
    const b = document.getElementById('board-pin');
    if (b) b.disabled = boardCardActive();
  }
  function boardMyUid() { return (friendsSnap && friendsSnap.profile && friendsSnap.profile.uid) || (account && account.uid) || ''; }
  async function boardLoad(force) {
    if (!force && boardState.list && Date.now() - boardState.listAt < boardCfg().cacheMs) return { ok: true };
    const cutoff = trustedNow() - boardCardLifeMs();
    let r = null;
    try { r = await friendsApi.boardList({ cutoffMs: cutoff, limit: boardCfg().fetchLimit }); } catch (e) { r = null; }
    if (!r || !r.ok) return r || { ok: false };
    boardState.list = (r.cards || []).filter(c => c && c.uid && Number(c.pinnedAtMs) > cutoff);
    boardState.listAt = Date.now();
    return { ok: true };
  }
  // A random batch from the recent cards, never me and never someone who is already my friend.
  function boardBatch() {
    const me = boardMyUid();
    const mine = new Set((friendsSnap.friends || []).map(f => f && f.uid));
    const cutoff = trustedNow() - boardCardLifeMs();
    const pool = (boardState.list || []).filter(c => c.uid !== me && !mine.has(c.uid) && Number(c.pinnedAtMs) > cutoff);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const batch = pool.slice(0, boardCfg().batch);
    boardCardsByUid.clear();
    batch.forEach(c => boardCardsByUid.set(c.uid, c));
    return batch;
  }
  const BOARD_ROT = [-2.2, 1.6, -1, 2.1, -1.8, 1.2];
  const BOARD_PINS = ['#EF4444', '#0EA5E9', '#F97316', '#22C55E', '#A855F7', '#FACC15'];
  function boardCardHtml(c, i) {
    const av = friendLookOf(c)
      ? `<div class="friends-av friends-av-look"><canvas data-draw="boardhero" data-uid="${esc(c.uid)}" width="116" height="116" style="width:58px;height:58px;"></canvas></div>`
      : `<div class="friends-av">${esc(friendsInitial(c))}</div>`;
    const sent = boardSent.has(c.uid);
    return `<div class="pb-card" style="--rot:${BOARD_ROT[i % 6]}deg;--pin:${BOARD_PINS[i % 6]}"><span class="pb-pin"></span>${av}
      <div class="friends-name">${esc(String(c.name || 'Pilot'))}</div><div class="friends-sub">Lv. ${Math.max(1, Math.floor(Number(c.level) || 1))}</div>
      <button type="button" class="btn-primary" data-board-add="${esc(c.uid)}" ${sent ? 'disabled' : ''}>${sent ? 'Pending' : 'Add'}</button></div>`;
  }
  async function boardAdd(b) {
    const c = boardCardsByUid.get(b.dataset.boardAdd);
    if (!c || !friendsApi) return;
    if (!c.code) { toast('Could not send a request to this pilot', 'warn'); return; }
    b.disabled = true;
    let r = null;
    try { r = await friendsApi.sendRequest(c.code, 'friend'); } catch (e) { r = null; }
    if (r && r.ok) {
      boardSent.add(c.uid);
      b.textContent = 'Pending';
      if (r.accepted) { toast(r.message || 'They already asked you, so you are friends now!', 'good'); try { applyFriendsSnapshot(); } catch (e) { /* ignore */ } }
      else toast('Friend request sent', 'good');
    } else if (r && r.reason === 'pending') {
      boardSent.add(c.uid);
      b.textContent = 'Pending';
      toast(r.message || 'Request already sent', 'warn');
    } else { b.disabled = false; toast((r && r.message) || 'Could not send the request', 'warn'); }
  }
  async function boardPinMine(btn) {
    if (!friendsApi || !friendsApi.boardPin) { toast(friendsUnavailableText(), 'warn'); return; }
    if (btn) btn.disabled = true;
    let r = null;
    try { r = await friendsApi.boardPin({ name: pilotDisplayName(), level: (save && save.level) || 1, look: friendLookPayload() }); } catch (e) { r = null; }
    if (r && r.ok) {
      boardState.known = true;
      boardState.pinnedAtMs = Number(r.pinnedAtMs) || trustedNow();
      toast('Card pinned', 'good');
      refreshFriendsChrome();
      boardSyncPinBtn();
    }
    if (btn && !boardCardActive()) btn.disabled = false;
    if (!(r && r.ok)) toast((r && r.message) || 'Could not pin your card', 'warn');
  }
  function boardRepinPopup() {
    const prev = document.getElementById('board-repin-modal');
    if (prev) prev.remove();
    const wrap = document.createElement('div');
    wrap.className = 'ws-modal-backdrop';
    wrap.id = 'board-repin-modal';
    wrap.innerHTML = `<div class="ws-modal-card" role="dialog" aria-modal="true">
      <div class="ws-modal-title">Oops! Your card fell off after 7 days, would you like to re-pin it?</div>
      <div class="ws-modal-btns">
        <button type="button" class="btn-ghost" id="board-repin-no">Not now</button>
        <button type="button" class="btn-primary" id="board-repin-yes">Re-pin</button>
      </div>
    </div>`;
    document.body.appendChild(wrap);
    const notNow = () => {
      wrap.remove();
      const fs = ensureFriendsSave();
      fs.boardAckAt = boardState.pinnedAtMs;
      persistLocal();
      refreshFriendsChrome();
    };
    wrap.onclick = ev => { if (ev.target === wrap) notNow(); };
    wrap.querySelector('#board-repin-no').onclick = notNow;
    wrap.querySelector('#board-repin-yes').onclick = () => { wrap.remove(); boardPinMine(null); };
    return wrap;
  }
  function openPilotBoard() {
    startFriendsService();
    const html = `${header(ICON_FRIENDS, 'Pilot Board', '', '', 'linear-gradient(135deg,#0EA5E9,#F97316)')}
      <div class="screen-pad" style="gap:10px;" id="board-pad">
        <div class="pb-board"><div class="pb-grid" id="board-grid"></div></div>
        <div class="pb-bar"><button type="button" class="btn-primary" id="board-pin">Pin my card</button><button type="button" class="btn-ghost" id="board-refresh" aria-label="Refresh" title="Refresh">↻</button></div>
        <button type="button" class="btn-ghost" data-close>Back</button>
      </div>`;
    const el = openLayer(html);
    wireClose(el);
    const grid = $('#board-grid', el);
    const paintGrid = msg => {
      if (msg != null) { grid.innerHTML = `<div class="pb-msg" id="board-msg">${esc(msg)}</div>`; return; }
      const batch = boardBatch();
      if (!batch.length) { grid.innerHTML = '<div class="pb-msg" id="board-msg">No cards pinned right now.</div>'; return; }
      grid.innerHTML = batch.map(boardCardHtml).join('');
      hydrate(grid);
      grid.querySelectorAll('[data-board-add]').forEach(b => { b.onclick = () => boardAdd(b); });
    };
    const load = async force => {
      if (!friendsApi || !friendsApi.boardList || !friendsSnap || friendsSnap.status !== 'ready') { paintGrid(friendsUnavailableText()); return; }
      if (!boardState.list) paintGrid('Loading…');
      const r = await boardLoad(force);
      if (!el.isConnected) return;
      if (!r || !r.ok) { paintGrid((r && r.message) || "Couldn't load the board. Try again."); return; }
      paintGrid();
    };
    load(false);
    $('#board-refresh', el).onclick = () => load(false);
    $('#board-pin', el).onclick = ev => boardPinMine(ev.currentTarget);
    if (boardCardFellOff()) boardRepinPopup();
    boardSyncPinBtn();
    boardCheckMine(true);
    return el;
  }
  function openFriends(opts) {
    opts = opts || {};
    startFriendsService();
    sweepFriendsOnce(true);
    refreshFriendLooks();
    let pendingOpen = opts.openRequest || (opts.openRequestId ? { id: opts.openRequestId } : null);
    const myCode = () => (friendsSnap.profile && friendsSnap.profile.code) || (save.friends && save.friends.code) || '';
    const myHandle = () => (save.friends && save.friends.handle) || (friendsSnap.profile && friendsSnap.profile.handle) || '';
    const claimed = () => !!(save.friends && save.friends.handleClaimed && myHandle());
    const html = `${header(ICON_FRIENDS, 'Friends', 'Add pilots by unique name or friend code', `<span class="soft-chip bux" id="friends-count"></span>`, 'linear-gradient(135deg,#0EA5E9,#F97316)')}
      <div class="screen-pad" style="gap:10px;" id="friends-pad"></div>`;
    const el = openLayer(html);
    const pad = $('#friends-pad', el);
    const paint = () => {
      if (pad._painting) return;
      pad._painting = true;
      const count = $('#friends-count', el);
      let meName = '';
      let same = false;   // nothing on screen changed since the last paint
      try {
        try { applyFriendsSnapshot(); } catch (e) { console.warn('friends snapshot', e); }
        const loaded = friendsListsLoaded();
        const loading = friendsIsLoading();
        const nFriends = (friendsSnap.friends || []).length;
        if (count) count.textContent = loaded ? String(nFriends) : '…';
        const reqs = friendsPending();
        const ready = friendsSnap.status === 'ready' && loaded;
        meName = claimed() ? myHandle() : pilotDisplayName();
        let body = '';
        body += `<div class="friends-me">
        <div class="friends-me-row"><div class="grow"><div class="friends-me-label">Your name</div><div class="friends-me-val">${esc(meName || '—')}</div></div>
          <button type="button" class="btn-ghost friends-copy" id="fr-copy-name">Copy</button></div>
        <div class="friends-me-row"><div class="grow"><div class="friends-me-label">Your friend code</div><div class="friends-me-val" id="fr-my-code">${esc(myCode() || '—')}</div></div>
          <button type="button" class="btn-ghost friends-copy" id="fr-copy-code">Copy</button></div>
      </div>`;
        if (loading) {
          body += `<div class="friends-offline" id="friends-loading">Loading your friends…</div>`;
          body += `<button type="button" class="btn-primary" id="fr-add">Add Friend</button>`;
        } else if (!ready) {
          body += `<div class="friends-offline" id="friends-unavailable">${esc(friendsUnavailableText())}</div>`;
          body += `<button type="button" class="btn-primary" id="fr-add">Add Friend</button>`;
        } else {
          if (!claimed()) {
            const v = window.WhoopFriends && window.WhoopFriends.isValidHandle(pilotDisplayName(), sanitizePilotName);
            body += `<div class="friends-hint" id="friends-claim-hint">${v && v.ok
              ? `“${esc(v.name)}” is not yet reserved for search. Claim it so friends can find you by name, or just share your code.`
              : 'Pick a unique pilot name (3+ letters) to be found by search, or share your friend code. Your current name will not be changed unless you claim a new one.'}</div>
            <button type="button" class="btn-primary" id="fr-claim" ${v && v.ok ? '' : 'disabled'}>${v && v.ok ? `Claim “${esc(v.name)}”` : 'Set a name in Customize first'}</button>`;
          }
          if (reqs.length) {
            body += `<div class="friends-section-title" id="friends-requests-title">Requests</div><div id="friends-requests">`;
            body += reqs.map(r => {
              try { return friendsRequestRowHtml(r); }
              catch (e) {
                console.warn('friends request row', e);
                return `<div class="friends-req" data-req="${esc((r && r.id) || '')}"><div class="grow"><div class="friends-name">${esc((r && r.fromName) || 'Pilot')}</div><div class="friends-sub">Couldn't show this request.</div></div></div>`;
              }
            }).join('');
            body += `</div>`;
          }
          const outgoing = friendsSnap.outgoingTrades || [];
          if (outgoing.length) {
            body += `<div class="friends-section-title" id="friends-outgoing-title">Outgoing trades</div><div id="friends-outgoing">`;
            body += outgoing.map(r => {
              try { return friendsOutgoingRowHtml(r); }
              catch (e) {
                console.warn('friends outgoing row', e);
                return `<div class="friends-req trade outgoing" data-out="${esc((r && r.id) || '')}"><div class="grow"><div class="friends-name">${esc((r && r.toName) || 'Friend')}</div><div class="friends-sub">Couldn't show this offer.</div></div></div>`;
              }
            }).join('');
            body += `</div>`;
          }
          const list = friendsSnap.friends || [];
          if (list.length) {
            body += `<div class="friends-section-title">Friends</div><div id="friends-list">`;
            body += list.map(f => {
              try { return friendsRowHtml(f); }
              catch (e) {
                console.warn('friends row', e);
                return `<div class="friends-row" data-friend="${esc((f && f.uid) || '')}"><div class="grow"><div class="friends-name">${esc((f && (f.name || f.handle)) || 'Pilot')}</div></div></div>`;
              }
            }).join('');
            body += `</div>`;
          } else {
            body += `<div class="friends-empty" id="friends-empty">No friends yet. Add one by unique name or friend code.</div>`;
          }
          body += `<button type="button" class="btn-ghost" id="fr-board">Pilot Board<span class="friends-dot" id="fr-board-dot"${boardCardFellOff() ? '' : ' hidden'}></span></button>`;
          body += `<button type="button" class="btn-primary" id="fr-add">Add Friend</button>`;
        }
        body += `<button type="button" class="btn-ghost" data-close>Back</button>`;
        same = morphFriendsPad(pad, body);
      } catch (e) {
        console.warn('friends paint', e);
        pad._lastHtml = null;
        if (count && !friendsListsLoaded()) count.textContent = '…';
        pad.innerHTML = `<div class="friends-me"><div class="friends-me-row"><div class="grow"><div class="friends-me-label">Friends</div><div class="friends-me-val">Couldn't show everything just now.</div></div></div></div>
          <div class="friends-offline" id="friends-unavailable">Your friends are still here. Close this screen and try again, or add a friend below.</div>
          <button type="button" class="btn-primary" id="fr-add">Add Friend</button>
          <button type="button" class="btn-ghost" data-close>Back</button>`;
      }
      if (!same) try {
        hydrate(pad);
        wireClose(el);
        const copyName = $('#fr-copy-name', pad);
        if (copyName) copyName.onclick = async () => { if (await copyText(meName || pilotDisplayName())) toast('Name copied', 'good', 'fr-copy'); };
        const copyCode = $('#fr-copy-code', pad);
        if (copyCode) copyCode.onclick = async () => { if (await copyText(myCode())) toast('Friend code copied', 'good', 'fr-copy'); };
        const boardBtn = $('#fr-board', pad);
        if (boardBtn) boardBtn.onclick = () => openPilotBoard();
        const claim = $('#fr-claim', pad);
        if (claim) claim.onclick = async () => {
          const v = window.WhoopFriends.isValidHandle(pilotDisplayName(), sanitizePilotName);
          if (!v.ok) { toast(v.message || 'Pick a different name', 'warn'); return; }
          const r = await friendsApi.claimHandle(v.name);
          if (r && r.ok) {
            const fs = ensureFriendsSave();
            fs.handle = r.handle || v.name;
            fs.handleClaimed = true;
            persist();
            toast('Name claimed', 'good');
            applyFriendsSnapshot();
            paint();
          } else toast((r && r.message) || 'Could not claim that name', 'warn');
        };
        pad.querySelectorAll('[data-accept]').forEach(b => b.onclick = async () => {
          const r = await friendsApi.accept(b.dataset.accept);
          if (r && r.ok) { toast('Friend added', 'good'); applyFriendsSnapshot(); paint(); }
          else toast((r && r.message) || 'Could not accept', 'warn');
        });
        pad.querySelectorAll('[data-trade-accept]').forEach(b => b.onclick = () => {
          const req = findFriendsRequest(b.dataset.tradeAccept);
          if (!req) { toast('That trade is no longer available', 'warn'); return; }
          openIncomingOffer(req);
        });
        pad.querySelectorAll('[data-gift-accept]').forEach(b => b.onclick = () => {
          const req = findFriendsRequest(b.dataset.giftAccept);
          if (!req) { toast('That gift is no longer available', 'warn'); return; }
          openIncomingOffer(req);
        });
        pad.querySelectorAll('[data-trade]').forEach(b => b.onclick = () => {
          const f = (friendsSnap.friends || []).find(x => x.uid === b.dataset.trade);
          if (!f) return;
          openTradePicker({ mode: 'offer', friend: f });
        });
        pad.querySelectorAll('[data-friend-view]').forEach(b => b.onclick = () => openFriendCharacter(b.dataset.friendView));
        pad.querySelectorAll('[data-sim-accept]').forEach(b => b.onclick = async () => {
          if (!friendsApi || !friendsApi.simulatePeerAccept) return;
          const r = await friendsApi.simulatePeerAccept(b.dataset.simAccept, null, (save.drones || []).slice());
          if (r && r.ok && r.countered) {   // t511: the friend replied; the offerer (us) must confirm
            toast('Your friend replied. Open the reply to confirm or decline.', 'good');
            applyFriendsSnapshot(); paint();
            return;
          }
          if (r && r.ok) {
            const applied = applyCompletedTrade(r);
            if (applied.ok) {
              confirmCompletedTrade({
                ok: true,
                tradeId: applied.tradeId || r.tradeId,
                received: applied.received || r.received || r.receive,
                given: applied.given || r.given,
                gift: !!(applied.gift || (r && r.gift)),
                friendName: applied.friendName || r.friendName || r.toName || r.fromName || ''
              });
              applyFriendsSnapshot();
              paint();
            } else toast((applied && applied.message) || 'Trade finished, but your bag could not be updated.', 'warn');
          } else toast((r && r.message) || 'Friend could not accept', 'warn');
        });
        pad.querySelectorAll('[data-decline]').forEach(b => b.onclick = async () => {
          const r = await friendsApi.decline(b.dataset.decline);
          if (r && r.ok) { applyFriendsSnapshot(); paint(); }
          else toast((r && r.message) || 'Could not decline', 'warn');
        });
        pad.querySelectorAll('[data-present]').forEach(b => b.onclick = () => sendFriendPresent(b.dataset.present, () => paint()));
        pad.querySelectorAll('[data-battle]').forEach(b => b.onclick = () => openFriendBattle(b.dataset.battle));
        pad.querySelectorAll('[data-remove]').forEach(b => b.onclick = () => {
          const uid = b.dataset.remove;
          const f = (friendsSnap.friends || []).find(x => x.uid === uid);
          openConfirmModal({
            title: 'Remove friend?',
            message: `Remove ${f && f.name ? f.name : 'this pilot'} from your friends list?`,
            confirmLabel: 'Remove',
            onConfirm: async () => {
              const r = await friendsApi.remove(uid);
              if (r && r.ok) { applyFriendsSnapshot(); paint(); }
              else toast((r && r.message) || 'Could not remove', 'warn');
            }
          });
        });
        pad.querySelectorAll('[data-block]').forEach(b => b.onclick = () => {
          const uid = b.dataset.block;
          const f = (friendsSnap.friends || []).find(x => x.uid === uid);
          openConfirmModal({
            title: 'Block this pilot?',
            message: `You will be unfriended, and they will not be able to send you requests.`,
            confirmLabel: 'Block',
            danger: true,
            onConfirm: async () => {
              const r = await friendsApi.block(uid);
              if (r && r.ok) { toast(`Blocked ${f && f.name ? f.name : 'pilot'}`, 'good'); applyFriendsSnapshot(); paint(); }
              else toast((r && r.message) || 'Could not block', 'warn');
            }
          });
        });
        const add = $('#fr-add', pad);
        if (add) add.onclick = () => openAddFriend(() => paint());
      } catch (e) { console.warn('friends wire', e); try { wireClose(el); } catch (e2) {} }
      pad._painting = false;
      if (pendingOpen && pendingOpen.type === 'battle') pendingOpen = null;   // a battle notice just opens Friends
      if (pendingOpen && friendsListsLoaded()) {
        const req = pendingOpen;
        pendingOpen = null;
        setTimeout(() => { try { openIncomingOffer(req); } catch (e) { toast('That offer is no longer available.', 'warn'); } }, 0);
      }
    };
    pad._paint = paint;
    paint();
    el._refresh = paint;
    if (friendsApi && friendsApi.onChange) {
      const off = friendsApi.onChange(() => { if (pad.isConnected && !pad._painting) paint(); });
      const prev = el._onClose;
      el._onClose = () => { try { if (off) off(); } catch (e) {} if (prev) prev(); };
    }
    return el;
  }


  function openAddFriend(onDone) {
    if (document.getElementById('friends-add-modal')) return;
    const wrap = document.createElement('div');
    wrap.className = 'ws-modal-backdrop';
    wrap.id = 'friends-add-modal';
    wrap.innerHTML = `<div class="ws-modal-card" role="dialog" aria-modal="true" aria-labelledby="fr-add-title">
      <div class="ws-modal-title" id="fr-add-title">Add Friend</div>
      <div class="ws-modal-msg">Enter their unique pilot name or friend code (for example WS-7K4M2Q).</div>
      <input class="friends-add-input" id="fr-add-q" type="text" maxlength="24" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Name or WS-XXXXXX" />
      <div class="friends-add-err" id="fr-add-err"></div>
      <div class="ws-modal-btns">
        <button type="button" class="btn-ghost" id="fr-add-cancel">Cancel</button>
        <button type="button" class="btn-primary" id="fr-add-send">Send Request</button>
      </div>
    </div>`;
    document.body.appendChild(wrap);
    const inp = wrap.querySelector('#fr-add-q');
    const err = wrap.querySelector('#fr-add-err');
    const dismiss = () => { wrap.remove(); if (onDone) onDone(); };
    wrap.onclick = ev => { if (ev.target === wrap) dismiss(); };
    wrap.querySelector('#fr-add-cancel').onclick = dismiss;
    let sending = false;   // Xmas update F: a double tap can't send the same request twice
    const send = async () => {
      if (sending) return;
      const q = inp.value.trim();
      err.textContent = '';
      if (!friendsApi) { err.textContent = friendsUnavailableText(); return; }
      sending = true;
      const sendBtn = wrap.querySelector('#fr-add-send');
      if (sendBtn) sendBtn.disabled = true;
      let r = null;
      try { r = await friendsApi.sendRequest(q, 'friend'); } finally { sending = false; if (sendBtn) sendBtn.disabled = false; }
      if (r && r.ok && r.accepted) { toast(r.message || 'They already asked you, so you are friends now!', 'good'); dismiss(); try { applyFriendsSnapshot(); } catch (e) { /* ignore */ } }
      else if (r && r.ok) { toast('Friend request sent', 'good'); dismiss(); }
      else err.textContent = (r && r.message) || 'Could not send that request.';
    };
    wrap.querySelector('#fr-add-send').onclick = send;
    inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') send(); });
    setTimeout(() => inp.focus(), 50);
    return wrap;
  }


  // ------------------------------------------------------------------ pilot / wardrobe / repair hub
  function drawHudPortrait() {
    const c = $('#hud-portrait'); if (c) S.drawPilotPortrait(c, save.gear, save.avatar, () => S.drawPilotPortrait(c, save.gear, save.avatar));
  }
  function openPilot() {
    const btn = (id, icon, label, sub, extra = '') => `<button class="pilot-btn" id="${id}"><span class="pilot-btn-ic">${icon}</span><span class="pilot-btn-tx"><b>${label}</b><small>${sub}</small></span>${extra}</button>`;
    const renderBuddyHtml = () => {
      const ad = activeDrone();
      const crashed = droneStats(ad).hp <= 0;
      return `${droneArt(ad, 56, crashed)}<span class="pilot-buddy-lbl">${esc(ad.name)}</span>`;
    };
    // NWC-EVENT (KEEP: pilot-screen badge for pilots who cleared the raid; save.badges.nwc2027 + img/nwc/badge-event.webp)
    const nwcBadge = (save.badges && save.badges.nwc2027) ? '<img class="nwc-badge" src="img/nwc/badge-event.webp" alt="Northeast Whoop Champs" title="Northeast Whoop Champs 2027">' : '';
    const html = `${header('🧢', pilotDisplayName(), `Pilot · Lv.${save.level}/90 · <span class="bux-text">$H ${fmt(save.bux)}</span>`, `${nwcBadge}<span class="soft-chip bux">${Object.keys(save.badges).length}/${listedLeaders().length} badges</span>`, 'linear-gradient(135deg,#0EA5E9,#22C55E)')}
      <div class="screen-pad" style="gap:10px;">
        <div class="pilot-stage" id="pilot-stage">
          <div class="pilot-buddy${isGrounded(activeDrone()) ? ' grounded' : ''}" id="pilot-buddy">${renderBuddyHtml()}</div>
          <canvas id="pilot-herofull" data-draw="herofull" width="600" height="800" style="width:282px;height:376px;"></canvas>
          <div class="pilot-xp"><div class="hud-xp-track"><div class="hud-xp-fill" id="pilot-xp-fill" style="width:${save.level >= D.MAX_LEVEL ? 100 : Math.round(100 * save.xp / xpNeed(save.level))}%"></div></div>
            <div class="muted" id="pilot-xp-txt" style="font-size:10.5px;margin-top:3px;">XP ${save.xp} / ${xpNeed(save.level)} · flying ${esc(activeDrone().name)}</div>
            <div class="pilot-walk-line" id="pilot-walk-txt"></div></div>
        </div>
        <div class="pilot-grid">
          ${btn('pl-outfit', '👕', 'Customize', 'Look & Wardrobe')}
          ${btn('pl-friends', ICON_FRIENDS, 'Friends', friendsBtnSub(), `<span class="friends-dot" id="pl-friends-dot"${friendsDotOn() ? '' : ' hidden'}></span>`)}
          ${btn('pl-journal', '📖', 'Journal', `${save.journal.fights} fights`)}
          ${btn('pl-leaders', ICON_ARM_CURL, 'Gym Leaders', `${Object.keys(save.badges).length}/${listedLeaders().length} badges`)}
          ${achOn() ? btn('pl-ach', ICON_TROPHY, 'Achievements', `${achUnlockedCount()}/${D.ACHIEVEMENTS.length} unlocked`) : (save.droneBag.owned ? btn('pl-bag', '\u{1F6F8}', 'Drone Bag', `${bagCount()}/${save.droneBag.cap}`) : '')}
        </div>
        <button class="btn-ghost" data-close>Back to Map</button>
      </div>`;
    const el = openLayer(html);
    wireClose(el);
    const paintWalk = () => {
      const wt = $('#pilot-walk-txt', el);
      if (!wt) return;
      const xpGoal = isMetricUnits() ? '500 m' : fmtDist(WALK_MILESTONE_M, { preferMiles: true, smallMiDec: 2 });
      const partGoal = isMetricUnits() ? '1.6 km' : '1.0 mi';
      const xpCur = fmtDist(save.walkXpM || 0, { preferMiles: true, smallMiDec: 2 });
      const partCur = fmtDist(save.walkPartM || 0, { preferMiles: true, smallMiDec: 2 });
      const totStr = isMetricUnits() ? `${save.journal.km.toFixed(2)} km` : `${(save.journal.km * 0.621371).toFixed(2)} mi`;
      wt.textContent = `Walk: ${totStr} · XP ${xpCur}/${xpGoal} · Parts ${partCur}/${partGoal}`;
    };
    paintWalk();
    el._refresh = () => {
      const stage = $('#pilot-stage', el);
      const buddy = $('#pilot-buddy', el);
      if (buddy) { buddy.classList.toggle('grounded', isGrounded(activeDrone())); buddy.innerHTML = renderBuddyHtml(); hydrate(buddy); }
      if (stage) hydrate(stage);
      const hName = $('.sub-title', el); if (hName) hName.textContent = pilotDisplayName();
      const fill = $('#pilot-xp-fill', el), txt = $('#pilot-xp-txt', el);
      if (fill) fill.style.width = `${save.level >= D.MAX_LEVEL ? 100 : Math.round(100 * save.xp / xpNeed(save.level))}%`;
      if (txt) txt.textContent = `XP ${save.xp} / ${xpNeed(save.level)} · flying ${activeDrone().name}`;
      paintWalk();
      const achSub = $('#pl-ach small', el); if (achSub) achSub.textContent = `${achUnlockedCount()}/${D.ACHIEVEMENTS.length} unlocked`;
      const bagSub = $('#pl-bag small', el); if (bagSub) bagSub.textContent = `${bagCount()}/${save.droneBag.cap}`;
      const frSub = $('#pl-friends small', el); if (frSub) frSub.textContent = friendsBtnSub();
      const frDot = $('#pl-friends-dot', el); if (frDot) frDot.hidden = !friendsDotOn();
    };
    $('#pl-outfit', el).onclick = () => openCustomizer();
    const frb = $('#pl-friends', el); if (frb) frb.onclick = () => openFriends();
    $('#pl-journal', el).onclick = () => openJournal();
    $('#pl-leaders', el).onclick = () => openLeaders();
    const achb = $('#pl-ach', el); if (achb) achb.onclick = () => openAchievements();
    const bagb = $('#pl-bag', el); if (bagb) bagb.onclick = () => openDroneBag();
    const buddyEl = $('#pilot-buddy', el); if (buddyEl) bindTap(buddyEl, () => openDroneBag(null, { pickBuddy: true }));
  }

  function promptAvatarSetup() {
    const html = `<div style="padding:8px 4px;display:flex;flex-direction:column;gap:12px;text-align:center;">
      <div style="display:flex;justify-content:center;"><canvas data-draw="hero" width="160" height="160" style="width:88px;height:88px;border-radius:50%;box-shadow:0 6px 18px rgba(15,23,42,.15);"></canvas></div>
      <div style="font-size:18px;font-weight:900;color:#0F172A;">Create Your Pilot Look!</div>
      <div class="muted" style="font-size:13px;line-height:1.4;">Whoop Scout now has a full anime character customizer — pick your body, face, hair, accessories, and wardrobe. Your existing outfit has been carried over!</div>
      <button class="btn-primary" id="ap-go">Customize Pilot</button>
      <button class="btn-ghost" id="ap-keep">Keep Current Look</button>
    </div>`;
    const el = openLayer(html, { sheet: true });
    $('#ap-go', el).onclick = () => { closeTop(); openCustomizer({ onboarding: true, onDone: () => maybePromptBeaconGift() }); };
    $('#ap-keep', el).onclick = () => { save.avatarSet = true; persist(); closeTop(); toast('You can customize anytime under Pilot!', 'good'); maybePromptBeaconGift(); };
    return el;
  }

  function openWardrobe(opts = {}) { return openCustomizer(Object.assign({ tab: 'clothes', clothCat: 'top' }, opts)); }
  function openCustomizer(opts = {}) {
    const P = window.WS_PLAYER;
    if (!P) return;
    save.gear.worn = save.gear.worn || {};
    save.avatar = P.resolveAvatar(save.avatar, save.gear);
    let activeTab = opts.tab || 'body';
    let clothCat = opts.clothCat || 'top';

    const TABS = [
      { id: 'body', label: 'Body' },
      { id: 'face', label: 'Face' },
      { id: 'hair', label: 'Hair' },
      { id: 'gear', label: 'Gear' },
      { id: 'clothes', label: 'Clothes' }
    ];
    const CLOTH_CATS = [
      { id: 'top', label: 'Tops' },
      { id: 'bottom', label: 'Bottoms' },
      { id: 'shoe', label: 'Shoes' },
      { id: 'hat', label: 'Hats' },
      { id: 'pack', label: 'Packs' }
    ];

    const syncFromAvatar = () => {
      const a = save.avatar;
      save.gear.hoodieColor = a.topColor;
      save.gear.hatColor = a.hatColor;
      save.gear.packColor = a.packColor;
      const topMeta = P.TOPS.find(t => t.id === a.top);
      const hatMeta = P.HATS.find(h => h.id === a.hat);
      const eyeMeta = P.EYEWEAR.find(e => e.id === a.eyewear);
      const packMeta = P.PACKS.find(p => p.id === a.pack);
      save.gear.worn.top = (topMeta && topMeta.cosmetic) ? topMeta.cosmetic : null;
      save.gear.worn.hat = (hatMeta && hatMeta.cosmetic) ? hatMeta.cosmetic : null;
      save.gear.worn.eyewear = (eyeMeta && eyeMeta.cosmetic) ? eyeMeta.cosmetic : null;
      save.gear.worn.pack = (packMeta && packMeta.cosmetic) ? packMeta.cosmetic : null;
    };

    const html = `${header('🧢', opts.onboarding ? 'Create Pilot' : 'Customize Pilot', 'Live anime preview', opts.onboarding ? '' : closeBtn, 'linear-gradient(135deg,#0EA5E9,#8B5CF6)')}
      <div class="screen-pad" style="gap:9px;">
        <div class="cust-stage">
          <canvas id="cust-full" class="cust-preview-full" width="414" height="552"></canvas>
          <div class="cust-side-col">
            <canvas id="cust-bust" class="cust-preview-bust" width="246" height="246"></canvas>
            <button type="button" class="cust-rand-btn" id="cust-rand">🎲 Randomize</button>
          </div>
        </div>
        <div class="cust-tabs" id="cust-tabs">
          ${TABS.map(t => `<button type="button" class="cust-tab ${activeTab === t.id ? 'on' : ''}" data-ctab="${t.id}">${t.label}</button>`).join('')}
        </div>
        <div id="cust-body"></div>
        <button class="btn-primary" id="cust-done">${opts.onboarding ? 'Save Pilot Look' : 'Done'}</button>
      </div>`;
    const el = openLayer(html, {});
    wireClose(el);

    const cfPreview = $('#cust-full', el);
    const drawPreviews = () => {
      const cb = $('#cust-bust', el);
      if (cfPreview) {
        const xf = cfPreview.getContext('2d');
        if (xf) {
          xf.clearRect(0, 0, cfPreview.width, cfPreview.height);
          P.composeFull(xf, 0, 0, cfPreview.width, cfPreview.height, save.avatar, save.gear, drawPreviews, { shadow: true, angle: 'front', flip: false });
        }
      }
      if (cb) {
        const xb = cb.getContext('2d');
        if (xb) {
          xb.clearRect(0, 0, cb.width, cb.height);
          P.composeBust(xb, cb.width / 2, cb.height / 2, cb.width / 2 - 2, save.avatar, save.gear, drawPreviews);
        }
      }
    };

    const drawThumbs = () => {
      const a = save.avatar;
      const g = a.body;
      el.querySelectorAll('canvas[data-thumb]').forEach(cv => {
        const kind = cv.dataset.thumb;
        const val = cv.dataset.val;
        const paint = () => {
          const cx = cv.getContext('2d');
          cx.clearRect(0, 0, cv.width, cv.height);
          if (kind === 'face') {
            P.renderThumbnail(cv, `body_${g}`, a.skin, [156, 24, 288, 288], paint);
            const rec = P.loadLayer(`face_${g}_${val}`, paint);
            if (rec.loaded) cx.drawImage(rec.img, 156, 24, 288, 288, 0, 0, cv.width, cv.height);
          } else if (kind === 'beard') {
            P.renderThumbnail(cv, 'body_m', a.skin, [156, 56, 288, 288], paint);
            if (val !== 'none') P.renderThumbnail(cv, `beard_${val}`, a.hairColor, [156, 56, 288, 288], paint);
          } else if (kind === 'hair') {
            if (val === 'bald') {
              P.renderThumbnail(cv, `body_${g}`, a.skin, [148, 8, 304, 304], paint);
            } else {
              const hMeta = P.HAIRSTYLES.find(h => h.id === val);
              const tCol = (val === 'hoodup' && P.resolveHoodColor) ? P.resolveHoodColor(a, save.gear) : a.hairColor;
              if (hMeta && hMeta.back) P.renderThumbnail(cv, `hair_${val}_back`, tCol, [128, 0, 344, 344], paint);
              P.renderThumbnail(cv, `hair_${val}_front`, tCol, [128, 0, 344, 344], paint);
            }
          }
        };
        paint();
      });
    };

    const commit = (reRenderBody = false) => {
      save.avatar = P.normalizeAvatar(save.avatar, save.gear);
      syncFromAvatar();
      persist();
      refreshDroneViews();
      drawHudPortrait();
      lastFrameAt = 0;
      drawPreviews();
      if (reRenderBody) renderBody();
      else drawThumbs();
    };

    const swatchRow = (key, colors) => `<div class="swatch-row">${colors.map(c =>
      `<button type="button" class="swatch ${save.avatar[key].toUpperCase() === c.toUpperCase() ? 'on' : ''}" data-sw="${key}" ${key === 'topColor' ? 'data-g="hoodieColor"' : ''} data-c="${c}" style="background:${c}"></button>`).join('')}</div>`;

    const renderBody = () => {
      const a = save.avatar;
      const bodyEl = $('#cust-body', el);
      let out = '';

      if (activeTab === 'body') {
        const curName = save.pilotName || '';
        const cntLen = (curName || defaultPilotName()).length;
        out = `<div class="card cust-name-card"><div class="card-title-row"><label class="card-title" for="cust-pilot-name">Pilot Name</label><span class="muted" id="cust-name-cnt" style="font-size:10.5px;">${cntLen}/16</span></div>
          <div class="cust-name-row"><input type="text" id="cust-pilot-name" class="cust-name-input" maxlength="16" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" placeholder="${esc(defaultPilotName())}" value="${esc(curName)}" /></div>
          <div class="muted" style="font-size:10px;margin-top:4px;">1–16 chars · letters, numbers, spaces &amp; punctuation</div></div>
          <div class="card"><div class="card-title">Body Type</div>
          <div class="cust-body-row">${P.BODIES.map(b =>
            `<button type="button" class="cust-body-btn ${a.body === b.id ? 'on' : ''}" data-set="body" data-v="${b.id}"><span>${b.icon}</span><span>${b.label}</span></button>`).join('')}</div></div>
          <div class="card"><div class="card-title">Skin Tone</div>${swatchRow('skin', P.SKIN_TONES.map(s => s.hex))}</div>
          <div class="card"><div class="card-title">Portrait Backdrop</div>${swatchRow('bg', P.BG_PASTELS)}</div>`;
      } else if (activeTab === 'face') {
        out = `<div class="card"><div class="card-title">Expression (${P.FACES.length})</div>
          <div class="cust-grid">${P.FACES.map(f =>
            `<button type="button" class="cust-item ${a.face === f.id ? 'on' : ''}" data-set="face" data-v="${f.id}"><canvas class="cust-thumb" data-thumb="face" data-val="${f.id}" width="128" height="128"></canvas><span class="cust-item-lbl">${f.label}</span></button>`).join('')}</div></div>`;
        if (a.body === 'm') {
          out += `<div class="card"><div class="card-title">Facial Hair</div>
            <div class="cust-grid">${P.FACIAL_HAIR.map(b =>
              `<button type="button" class="cust-item ${a.beard === b.id ? 'on' : ''}" data-set="beard" data-v="${b.id}"><canvas class="cust-thumb" data-thumb="beard" data-val="${b.id}" width="128" height="128"></canvas><span class="cust-item-lbl">${b.label}</span></button>`).join('')}</div></div>`;
        }
      } else if (activeTab === 'hair') {
        out = `<div class="card"><div class="card-title">Hair Color</div>${swatchRow('hairColor', P.HAIR_COLORS.map(c => c.hex))}</div>
          <div class="card"><div class="card-title">Hairstyles (${P.HAIRSTYLES.length})</div>
          <div class="cust-grid">${P.HAIRSTYLES.map(h =>
            `<button type="button" class="cust-item ${a.hair === h.id ? 'on' : ''}" data-set="hair" data-v="${h.id}"><canvas class="cust-thumb" data-thumb="hair" data-val="${h.id}" width="128" height="128"></canvas><span class="cust-item-lbl">${h.label}</span></button>`).join('')}</div></div>`;
      } else if (activeTab === 'gear') {
        const ownedEye = P.EYEWEAR.filter(ew => ew.cosmetic || isClothOwned('eyewear', ew.id));
        const ownedAcc = P.TOGGLE_ACCESSORIES.filter(t => isClothOwned('acc', t.key));
        out = `<div class="card"><div class="card-title">Eyewear &amp; Boss Specs</div>
          <div class="cust-grid">${ownedEye.map(ew => {
            const locked = ew.cosmetic && !save.cosmetics.includes(ew.cosmetic);
            const on = a.eyewear === ew.id;
            return `<button type="button" class="cust-item ${ew.cosmetic ? `leader cosmetic-btn ${locked ? '' : 'unlocked'} ${on ? 'equipped' : ''}` : ''} ${on ? 'on' : ''}" ${ew.cosmetic ? `data-cos="${esc(ew.cosmetic)}"` : ''} data-set="eyewear" data-v="${ew.id}" ${locked ? 'disabled' : ''}>
              ${ew.cosmetic ? `<span class="cust-badge">${locked ? '🔒' : '★'}</span>` : ''}
              ${ew.id === 'none' ? `<span style="font-size:20px;line-height:50px;">🚫</span>` : `<img class="cust-thumb" src="${clothingIconUrl('eyewear', ew.id)}" alt="${esc(ew.label)}">`}
              <span class="cust-item-lbl">${esc(ew.label)}</span></button>`;
          }).join('')}</div><div class="muted" style="font-size:10.5px;margin-top:6px;">Buy more eyewear at Clothing Stores!</div></div>
          <div class="card"><div class="card-title">FPV Gear &amp; Accessories (tap to toggle)</div>
          <div class="cust-toggles">${ownedAcc.map(t =>
            `<button type="button" class="cust-toggle ${a[t.key] ? 'on' : ''}" data-tog="${t.key}"><img src="${clothingIconUrl('acc', t.key)}" alt="${esc(t.label)}"><span>${t.label}</span></button>`).join('')}</div>
          <div class="muted" style="font-size:10.5px;margin-top:6px;">More accessories available at Clothing Stores!</div></div>`;
      } else if (activeTab === 'clothes') {
        out = `<div class="cust-subtabs">${CLOTH_CATS.map(cc =>
          `<button type="button" class="cust-subtab ${clothCat === cc.id ? 'on' : ''}" data-ccat="${cc.id}">${cc.label}</button>`).join('')}</div>`;
        if (clothCat === 'top') {
          const curTop = P.TOPS.find(t => t.id === a.top);
          const visTops = P.TOPS.filter(t => t.cosmetic || isClothOwned('top', t.id));
          if (!curTop || curTop.tintable) out += `<div class="card"><div class="card-title">Top Color</div>${swatchRow('topColor', P.CLOTHING_COLORS.top)}</div>`;
          out += `<div class="card"><div class="card-title">Tops &amp; Boss Jackets</div><div class="cust-grid">${visTops.map(t => {
            const locked = t.cosmetic && !save.cosmetics.includes(t.cosmetic);
            return `<button type="button" class="cust-item ${t.cosmetic ? `leader cosmetic-btn ${locked ? '' : 'unlocked'} ${a.top === t.id ? 'equipped' : ''}` : ''} ${a.top === t.id ? 'on' : ''}" ${t.cosmetic ? `data-cos="${esc(t.cosmetic)}"` : ''} data-set="top" data-v="${t.id}" ${locked ? 'disabled' : ''}>
              ${t.cosmetic ? `<span class="cust-badge">${locked ? '🔒' : '★'}</span>` : ''}
              <img class="cust-thumb" src="${clothingIconUrl('top', t.id)}" alt="${esc(t.label)}">
              <span class="cust-item-lbl">${esc(t.label)}</span></button>`;
          }).join('')}</div><div class="muted" style="font-size:10.5px;margin-top:6px;">Buy more tops at Clothing Stores! Beat Gym Bosses for exclusives.</div></div>`;
        } else if (clothCat === 'bottom') {
          const bots = P.BOTTOMS.filter(b => b.bodies.includes(a.body) && isClothOwned('bottom', b.id));
          out += `<div class="card"><div class="card-title">Bottom Color</div>${swatchRow('bottomColor', P.CLOTHING_COLORS.bottom)}</div>
            <div class="card"><div class="card-title">Bottoms</div><div class="cust-grid">${bots.map(b =>
              `<button type="button" class="cust-item ${a.bottom === b.id ? 'on' : ''}" data-set="bottom" data-v="${b.id}"><img class="cust-thumb" src="${clothingIconUrl('bottom', b.id)}" alt="${esc(b.label)}"><span class="cust-item-lbl">${esc(b.label)}</span></button>`).join('')}</div><div class="muted" style="font-size:10.5px;margin-top:6px;">Buy more bottoms at Clothing Stores!</div></div>`;
        } else if (clothCat === 'shoe') {
          const shoes = P.SHOES.filter(sh => isClothOwned('shoe', sh.id));
          // Keep the Shoe Color picker for other shoes; fixed-color event shoes simply ignore the tint.
          // NWC-EVENT (KEEP: customizer tile shows only for pilots who own the socks)
          const sockTile = isClothOwned('acc', 'nwcSocks') ? `<button type="button" class="cust-item ${a.nwcSocks ? 'on' : ''}" data-tog="nwcSocks"><img class="cust-thumb" src="${clothingIconUrl('acc', 'nwcSocks')}" alt="WeBleed Socks"><span class="cust-item-lbl">WeBleed Socks</span></button>` : '';
          out += `<div class="card"><div class="card-title">Shoe Color</div>${swatchRow('shoeColor', P.CLOTHING_COLORS.shoe)}</div>
            <div class="card"><div class="card-title">Footwear</div><div class="cust-grid">${shoes.map(sh =>
              `<button type="button" class="cust-item ${a.shoe === sh.id ? 'on' : ''}" data-set="shoe" data-v="${sh.id}"><img class="cust-thumb" src="${clothingIconUrl('shoe', sh.id)}" alt="${esc(sh.label)}"><span class="cust-item-lbl">${esc(sh.label)}</span></button>`).join('')}${sockTile}</div><div class="muted" style="font-size:10.5px;margin-top:6px;">Buy more shoes at Clothing Stores!</div></div>`;
        } else if (clothCat === 'hat') {
          const curHat = P.HATS.find(h => h.id === a.hat);
          const hats = P.HATS.filter(h => (h.cosmetic && (!h.bossOnly || save.cosmetics.includes(h.cosmetic))) || isClothOwned('hat', h.id));
          if (curHat && curHat.tintable) out += `<div class="card"><div class="card-title">Hat Color</div>${swatchRow('hatColor', P.CLOTHING_COLORS.hat)}</div>`;
          // NWC-EVENT (KEEP: customizer tile shows only for pilots who own the sweatband)
          const sweatTile = isClothOwned('acc', 'nwcSweatband') ? `<button type="button" class="cust-item ${a.nwcSweatband ? 'on' : ''}" data-tog="nwcSweatband"><img class="cust-thumb" src="${clothingIconUrl('acc', 'nwcSweatband')}" alt="WeBleed Sweatband"><span class="cust-item-lbl">WeBleed Sweatband</span></button>` : '';
          out += `<div class="card"><div class="card-title">Hats &amp; Boss Headwear</div><div class="cust-grid">${hats.map(h => {
            const locked = h.cosmetic && !save.cosmetics.includes(h.cosmetic);
            return `<button type="button" class="cust-item ${h.cosmetic ? `leader cosmetic-btn ${locked ? '' : 'unlocked'} ${a.hat === h.id ? 'equipped' : ''}` : ''} ${a.hat === h.id ? 'on' : ''}" ${h.cosmetic ? `data-cos="${esc(h.cosmetic)}"` : ''} data-set="hat" data-v="${h.id}" ${locked ? 'disabled' : ''}>
              ${h.cosmetic ? `<span class="cust-badge">${locked ? '🔒' : '★'}</span>` : ''}
              ${h.id === 'none' ? `<span style="font-size:20px;line-height:50px;">🚫</span>` : `<img class="cust-thumb" src="${clothingIconUrl('hat', h.id)}" alt="${esc(h.label)}">`}
              <span class="cust-item-lbl">${esc(h.label)}</span></button>`;
          }).join('')}${sweatTile}</div><div class="muted" style="font-size:10.5px;margin-top:6px;">Buy more hats at Clothing Stores!</div></div>`;
        } else if (clothCat === 'pack') {
          if (a.pack === 'default') out += `<div class="card"><div class="card-title">Backpack Color</div>${swatchRow('packColor', P.CLOTHING_COLORS.pack)}</div>`;
          out += `<div class="card"><div class="card-title">Backpacks</div><div class="cust-grid">${P.PACKS.map(pk => {
            const locked = pk.cosmetic && !save.cosmetics.includes(pk.cosmetic);
            return `<button type="button" class="cust-item ${pk.cosmetic ? `leader cosmetic-btn ${locked ? '' : 'unlocked'} ${a.pack === pk.id ? 'equipped' : ''}` : ''} ${a.pack === pk.id ? 'on' : ''}" ${pk.cosmetic ? `data-cos="${esc(pk.cosmetic)}"` : ''} data-set="pack" data-v="${pk.id}" ${locked ? 'disabled' : ''}>
              ${pk.cosmetic ? `<span class="cust-badge">${locked ? '🔒' : '★'}</span>` : ''}
              ${pk.id === 'none' ? `<span style="font-size:20px;line-height:50px;">🚫</span>` : `<img class="cust-thumb" src="${clothingIconUrl('pack', pk.id)}" alt="${esc(pk.label)}">`}
              <span class="cust-item-lbl">${esc(pk.label)}</span></button>`;
          }).join('')}</div></div>`;
        }
      }
      bodyEl.innerHTML = out;

      bodyEl.querySelectorAll('[data-ccat]').forEach(b => b.onclick = () => { clothCat = b.dataset.ccat; renderBody(); });
      bodyEl.querySelectorAll('[data-sw]').forEach(b => b.onclick = () => {
        save.avatar[b.dataset.sw] = b.dataset.c;
        if (b.dataset.sw === 'packColor') save.avatar.customPackColor = true;
        bodyEl.querySelectorAll(`[data-sw="${b.dataset.sw}"]`).forEach(x => x.classList.toggle('on', x === b));
        commit(false);
      });
      bodyEl.querySelectorAll('[data-set]').forEach(b => b.onclick = () => {
        const k = b.dataset.set;
        const v = k === 'face' ? Number(b.dataset.v) : b.dataset.v;
        if (['top', 'bottom', 'shoe', 'hat', 'eyewear', 'pack'].includes(k)) {
          if (b.dataset.cos) { if (!save.cosmetics.includes(b.dataset.cos)) return; }
          else if (!isClothOwned(k, v)) return;
        }
        if (b.dataset.cos && save.avatar[k] === v) {
          save.avatar[k] = k === 'top' ? 'pullover_hoodie' : k === 'hat' ? 'cap_fwd' : k === 'pack' ? 'default' : 'none';
        } else {
          save.avatar[k] = v;
        }
        // NWC-EVENT (KEEP: hat and WeBleed sweatband stay exclusive)
        if (k === 'hat' && v && v !== 'none') save.avatar.nwcSweatband = false;
        const reRender = (k === 'body' || k === 'top' || k === 'hat' || k === 'pack' || k === 'eyewear');
        commit(reRender);
        if (!reRender) bodyEl.querySelectorAll(`[data-set="${k}"]`).forEach(x => x.classList.toggle('on', x === b));
      });
      bodyEl.querySelectorAll('[data-tog]').forEach(b => b.onclick = () => {
        const k = b.dataset.tog;
        if (!isClothOwned('acc', k)) return;
        save.avatar[k] = !save.avatar[k];
        // NWC-EVENT (KEEP: same exclusivity, sweatband side)
        if (k === 'nwcSweatband' && save.avatar.nwcSweatband) save.avatar.hat = 'none';
        b.classList.toggle('on', save.avatar[k]);
        commit(k === 'nwcSweatband');
      });
      const nameInp = $('#cust-pilot-name', bodyEl);
      const nameCnt = $('#cust-name-cnt', bodyEl);
      if (nameInp) {
        nameInp.oninput = () => {
          const filtered = nameInp.value.replace(/[^a-zA-Z0-9 ._\-'!]/g, '').slice(0, 16);
          if (nameInp.value !== filtered) nameInp.value = filtered;
          const clean = sanitizePilotName(filtered);
          save.pilotName = clean;
          if (nameCnt) nameCnt.textContent = `${(clean || defaultPilotName()).length}/16`;
        };
        nameInp.onchange = () => {
          const clean = sanitizePilotName(nameInp.value);
          nameInp.value = clean;
          save.pilotName = clean;
          if (nameCnt) nameCnt.textContent = `${(clean || defaultPilotName()).length}/16`;
          persist();
          refreshDroneViews();
          updateHud();
        };
        nameInp.onfocus = () => {
          setTimeout(() => {
            try { nameInp.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
            catch (e) { try { nameInp.scrollIntoView(false); } catch (_) {} }
          }, 220);
        };
        nameInp.onkeydown = e => {
          if (e.key === 'Enter') { e.preventDefault(); nameInp.blur(); }
        };
      }
      drawThumbs();
    };

    el.querySelectorAll('[data-ctab]').forEach(b => b.onclick = () => {
      activeTab = b.dataset.ctab;
      el.querySelectorAll('[data-ctab]').forEach(x => x.classList.toggle('on', x === b));
      renderBody();
    });
    $('#cust-rand', el).onclick = () => {
      save.avatar = P.randomAvatar(save.avatar.body, save.ownedClothes, save.cosmetics);
      commit(true);
      toast('Randomized look!', 'good');
    };
    $('#cust-done', el).onclick = () => {
      const nameInp = $('#cust-pilot-name', el);
      if (nameInp) {
        const clean = sanitizePilotName(nameInp.value);
        nameInp.value = clean;
        save.pilotName = clean;
      }
      save.avatarSet = true;
      commit(false);
      closeTop();
      updateHud();
      if (typeof opts.onDone === 'function') opts.onDone();
    };

    drawPreviews();
    renderBody();
    return el;
  }
  function openRepairHub() {
    const rows = save.drones.map(d => {
      const st = droneStats(d), crashed = st.hp <= 0, full = st.hp >= st.maxHp;
      return `<div class="item-row drone-row ${crashed ? 'crashed' : ''}">${droneArt(d, 50, crashed)}
        <div class="grow"><div style="font-size:13px;font-weight:900;">${esc(d.name)}${sexGlyph(d)}${variantPills(d)}</div>
          <div style="font-size:11px;font-weight:800;color:${crashed ? '#C2410C' : full ? '#15803D' : '#B45309'};">${crashed ? 'Crashed · ' : ''}HP ${st.hp}/${st.maxHp}</div>
          <div class="hp-track" style="margin-top:4px;"><div class="hp-fill-player" style="width:${100 * st.hp / st.maxHp}%"></div></div></div>
        <div style="display:flex;flex-direction:column;gap:4px;">
          <button class="use-btn" data-hub="glue" data-d="${d.id}" ${full || !save.items.glue ? 'disabled' : ''}>Glue ×${save.items.glue}</button>
          <button class="use-btn" style="background:#E0F2FE;color:#0369A1;" data-hub="iron" data-d="${d.id}" ${full || !save.items.iron ? 'disabled' : ''}>Iron ×${save.items.iron}</button></div></div>`;
    }).join('');
    const html = `${header('🔧', 'Repair Bench', 'Glue: half heal · Soldering Iron: full heal', '', 'linear-gradient(135deg,#F59E0B,#EF4444)')}
      <div class="screen-pad" style="gap:8px;">${rows}<button class="btn-ghost" data-close>Back</button></div>`;
    const el = openLayer(html);
    wireClose(el);
    el.querySelectorAll('[data-hub]').forEach(b => b.onclick = () => {
      const d = save.drones.find(x => x.id === b.dataset.d);
      if (applyRepair(d, b.dataset.hub)) { closeTop(); openRepairHub(); }
    });
  }

  // ------------------------------------------------------------------ journal / leaders / settings
  function dexXmasWrap(num, evolved, shiny, size) {
    return `<div class="dex-xmas-wrap" style="position:relative;text-align:center;padding:4px 8px;">${monImg({ mon: num, sex: 'm', shiny: !!shiny, evolved: !!evolved, name: '', xmasVariant: true }, size)}<div class="xmas-pill" style="position:static;display:inline-block;margin-top:2px;">🎄 ${shiny ? 'XMAS SHINY' : 'XMAS'}</div></div>`;
  }
  function dexCard() {
    const dexShown = visibleDexList();
    const owned = dexShown.filter(e => dexStateOf(e.key) >= 2).length, seen = dexShown.filter(e => dexStateOf(e.key) >= 1).length;
    const shinies = dexShown.filter(e => dexStateOf(e.key) >= 2 && dexShinyOf(e.key)).length;
    const xmasN = dexShown.filter(e => dexXmasOf(e.key) >= 2).length;
    const cells = dexShown.map(e => {
      const st = dexStateOf(e.key), cls = (st >= 2 ? 'owned' : st === 1 ? 'seen' : 'unseen') + (e.evo ? ' evo' : '');
      const nm = dexNameOf(e), no = pad3(e.dexNo);
      const hasX = dexXmasOf(e.key) >= 1;
      const title = st >= 2 ? nm : st === 1 ? `#${no} · Spotted` : `#${no} · Unknown`;
      const body = st === 0
        ? `<span class="dex-q">?</span>`
        : monImg({ mon: e.num, sex: 'm', shiny: false, evolved: e.evo, name: st >= 2 ? nm : '', xmasVariant: hasX }, 48);
      return `<button type="button" class="dex-cell ${cls}" data-dex="${e.key}" title="${esc(title)}"><span class="dex-n">${no}</span>${st >= 2 && dexShinyOf(e.key) ? '<span class="dex-s">✦</span>' : ''}${dexXmasOf(e.key) >= 2 ? '<span class="dex-x">🎄</span>' : ''}${body}</button>`;
    }).join('');
    return `<div class="card" id="whoopdex"><div class="card-title-row"><span class="card-title">WhoopDex</span><span class="muted">${owned}/${dexShown.length} owned · ${seen} spotted · ✦ ${shinies}${xmasN ? ' · 🎄 ' + xmasN : ''}</span></div><div class="dex-grid">${cells}</div></div>`;
  }
  function dexEvoRow(m) {
    const ev = evoOf(m.num), E = D.EVOLUTION || {};
    if (!ev) return m.evo ? `<div class="muted" style="font-size:10.5px;">${esc(m.evo)}</div>` : '';
    const evoSt = dexStateOf('e' + m.num), seen = evoSt >= 1;
    return `<div class="dex-evo-row${seen ? ' seen' : ''}" data-dex-go="e${m.num}" style="cursor:pointer;">${monImg({ mon: m.num, sex: 'm', shiny: false, evolved: true, name: ev.name }, 56, { cls: seen ? '' : 'evo-sil' })}
      <div><div style="font-size:12px;font-weight:900;color:#0F172A;">Evolves into ${seen ? esc(ev.name) : '???'} <span class="muted">#${dexNoStr(m.num, true)} →</span></div>
      <div class="muted" style="font-size:10.5px;">Pilot Lv.${E.minLevel || 15}+ · ${E.parts || 100} ${esc(m.name)} Parts${evoSt >= 2 ? ' · ✓ Registered' : ''}</div></div></div>`;
  }
  // Evolved form's own Dex entry body (t316u): same layout as a base entry, evo art, "Evolves from", MAX move.
  function dexEvoBody(m, st, shiny) {
    const ev = evoOf(m.num), E = D.EVOLUTION || {}, no = dexNoStr(m.num, true);
    const evoD = { mon: m.num, sex: 'm', shiny: false, evolved: true, name: ev.name };
    const fromRow = `<div class="dex-evo-row seen" data-dex-go="${m.num}" style="cursor:pointer;">${monImg({ mon: m.num, sex: 'm', shiny: false, name: m.name }, 56)}
      <div><div style="font-size:12px;font-weight:900;color:#0F172A;">Evolves from ${dexStateOf(String(m.num)) >= 1 ? esc(m.name) : '???'} <span class="muted">#${dexNoStr(m.num, false)} ←</span></div>
      <div class="muted" style="font-size:10.5px;">Pilot Lv.${E.minLevel || 15}+ · ${E.parts || 100} ${esc(m.name)} Parts · one-way</div></div></div>`;
    if (st === 0) return `<div class="dex-detail-hero unknown"><div class="dex-detail-q">?</div>
          <div style="font-size:16px;font-weight:1000;color:#334155;">#${no} · Unknown</div>
          <div class="muted" style="text-align:center;">An evolved form. Evolve your own (Pilot Lv.${E.minLevel || 15}+ and ${E.parts || 100} Parts) to reveal it.</div></div>`;
    if (st === 1) return `<div class="dex-detail-hero spotted">${monImg(Object.assign({}, evoD, { name: '', xmasVariant: dexXmasOf('e' + m.num) >= 1 }), 128)}
          <div style="font-size:16px;font-weight:1000;color:#334155;">#${no} · Spotted</div>
          <div class="muted" style="text-align:center;">You met one in battle. Evolve your own to unlock its name, lore &amp; moves.</div></div>`;
    const rar = rarityById(m.rarity), mult = Math.round(((E.statMult || 1.3) - 1) * 100);
    const phys = droneSpecs({ mon: m.num, rarity: m.rarity, species: ev.name, name: ev.name, evolved: true });
    const mvs = movesFor({ mon: m.num, evolved: true });
    const ownedXmas = dexXmasOf('e' + m.num) >= 2;
    const seenXmas = dexXmasOf('e' + m.num) >= 1;
    return `<div class="dex-detail-hero owned">
            <div style="display:flex;align-items:center;justify-content:center;gap:14px;flex-wrap:wrap;">
              ${monImg(evoD, 124)}
              ${shiny ? `<div class="dex-shiny-wrap" style="position:relative;text-align:center;padding:4px 8px;">${monImg(Object.assign({}, evoD, { shiny: true }), 96)}<div class="shiny-pill" style="position:static;display:inline-block;margin-top:2px;">✦ SHINY</div></div>` : ''}
              ${ownedXmas ? dexXmasWrap(m.num, true, false, 96) : ''}
              ${ownedXmas && shiny ? dexXmasWrap(m.num, true, true, 96) : ''}
            </div>
            <div style="font-size:19px;font-weight:1000;color:#0F172A;">#${no} ${esc(ev.name)}</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;">
              <span class="type-chip t-${m.type}">${m.icon} ${m.type}</span>
              <span class="rarity-pill rarity-${rar.id}">${rar.label}</span>
              <span class="soft-chip" style="background:#EDE9FE;color:#6D28D9;font-size:10px;">✨ Evolved${ev.grounded ? ' · Grounded' : ''}</span>
            </div>
            <div style="font-size:12.5px;font-weight:700;color:#334155;text-align:center;line-height:1.4;margin-top:2px;">${esc(ev.desc || '')}</div>
            ${fromRow}
            <div class="win-specs-row" id="dex-specs-row" style="margin-top:2px;">
              <span class="win-spec-chip">+${mult}% HP · DMG · DEF</span>
              <span class="win-spec-chip">Size ${fmtSizeMm(phys.frameMm, { cmAbove: 100 })}</span>
              <span class="win-spec-chip">Top ${fmtSpeedKmh(phys.topSpeedKmh)}</span>
            </div>
          </div>
          <div class="card-title" style="margin-top:4px;">Moves</div>
          <div class="dex-move-list">${mvs.map(mv => `<div class="dex-move-row ${mv.sig ? 'sig' : ''}">
            <span style="font-size:20px;width:28px;text-align:center;">${mv.icon || m.icon}</span>
            <div class="grow"><div style="font-size:13px;font-weight:900;color:#0F172A;">${esc(mv.name)} ${mv.sig ? '<span class="soft-chip" style="background:#FEF3C7;color:#B45309;font-size:9px;padding:1px 5px;">★ Signature</span>' : ''}</div>
              <div class="muted" style="font-size:11px;">${esc(mv.text || mv.tag || '')}</div></div>
            <span class="soft-chip" style="font-size:10.5px;">${mv.pow ? 'POW ' + mv.pow : 'Utility'}</span>
          </div>`).join('')}</div>`;
  }
  function openDexEntry(num, listOrder, opts = {}) {
    if (gen2Hidden(String(num).replace(/^e/, ''))) return null;   // GEN2-LOCK
    // t316u: entries are Dex keys ("N" base, "eN" evolved form); plain species numbers still work.
    const order = ((Array.isArray(listOrder) && listOrder.length) ? listOrder : visibleDexList().map(x => x.key)).map(dexKeyOf).filter(k => DEX_BY_KEY[k] && !gen2Hidden(DEX_BY_KEY[k].num));
    const el = opts.inPlaceEl || openLayer('<div class="dex-host"></div>', { bags: false });
    const gscreen = el.querySelector('.gscreen');

    const paintDex = (curKeyIn, dir = 0) => {
      const curKey = dexKeyOf(curKeyIn), ent = DEX_BY_KEY[curKey]; if (!ent) return;
      const m = monByNum(ent.num); if (!m) return;
      const curNum = m.num;
      const curIdx = Math.max(0, order.indexOf(curKey));
      const stepDex = stepDir => {
        if (order.length < 2) return;
        const nextIdx = (curIdx + stepDir + order.length) % order.length;
        paintDex(order[nextIdx], stepDir);
      };
      const st = dexStateOf(curKey);
      const hasShiny = st >= 2 && dexShinyOf(curKey);
      const hasXmas = dexXmasOf(curKey) >= 1;
      const ownedXmas = dexXmasOf(curKey) >= 2;
      const no = pad3(ent.dexNo), entName = dexNameOf(ent);
      let body;
      if (ent.evo) body = dexEvoBody(m, st, hasShiny);
      else if (st === 0) {
        body = `<div class="dex-detail-hero unknown"><div class="dex-detail-q">?</div>
          <div style="font-size:16px;font-weight:1000;color:#334155;">#${no} · Unknown</div>
          <div class="muted" style="text-align:center;">Spot this whoop on the overworld map to reveal its silhouette.</div></div>`;
      } else if (st === 1) {
        body = `<div class="dex-detail-hero spotted">${monImg({ mon: m.num, sex: 'm', shiny: false, name: '', xmasVariant: hasXmas }, 128)}
          <div style="font-size:16px;font-weight:1000;color:#334155;">#${no} · Spotted</div>
          <div class="muted" style="text-align:center;">Defeat and buy this whoop from a pilot after a battle to unlock its name, lore &amp; moves.</div></div>`;
      } else {
        const rar = rarityById(m.rarity);
        const phys = droneSpecs({ mon: m.num, rarity: m.rarity, species: m.name, name: m.name });
        body = `<div class="dex-detail-hero owned">
            <div style="display:flex;align-items:center;justify-content:center;gap:14px;flex-wrap:wrap;">
              ${monImg({ mon: m.num, sex: 'm', shiny: false, name: m.name }, 124)}
              ${hasShiny ? `<div class="dex-shiny-wrap" style="position:relative;text-align:center;padding:4px 8px;">${monImg({ mon: m.num, sex: 'm', shiny: true, name: m.name }, 96)}<div class="shiny-pill" style="position:static;display:inline-block;margin-top:2px;">✦ SHINY</div></div>` : ''}
              ${ownedXmas ? dexXmasWrap(m.num, false, false, 96) : ''}
              ${ownedXmas && hasShiny ? dexXmasWrap(m.num, false, true, 96) : ''}
            </div>
            <div style="font-size:19px;font-weight:1000;color:#0F172A;">#${no} ${esc(m.name)}</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:center;">
              <span class="type-chip t-${m.type}">${m.icon} ${m.type}</span>
              <span class="rarity-pill rarity-${rar.id}">${rar.label}</span>
              ${ownedXmas ? '<span class="xmas-pill">🎄 XMAS variant</span>' : ''}
            </div>
            <div style="font-size:12.5px;font-weight:700;color:#334155;text-align:center;line-height:1.4;margin-top:2px;">${esc(m.desc)}</div>
            ${dexEvoRow(m)}
            <div class="win-specs-row" id="dex-specs-row" style="margin-top:2px;">
              <span class="win-spec-chip">Size ${fmtSizeMm(phys.frameMm, { cmAbove: 100 })}</span>
              <span class="win-spec-chip">Props ${fmtSizeMm(phys.propMm)}</span>
              <span class="win-spec-chip">Wt ${fmtWeightG(phys.weightG)}</span>
              <span class="win-spec-chip">Top ${fmtSpeedKmh(phys.topSpeedKmh)}</span>
            </div>
            <div class="parts-chip" style="margin-top:4px;" id="dex-parts-chip">${partsIcon(m.num, 30)}<span><b>${esc(m.name)} Parts:</b> <span id="dex-parts-qty">×${partsCount(m.num)}</span></span></div>
          </div>
          <div class="card-title" style="margin-top:4px;">Moves</div>
          <div class="dex-move-list">${m.moves.map(mv => `<div class="dex-move-row ${mv.sig ? 'sig' : ''} ${mv.lockedUntilEvo ? 'locked' : ''}">
            <span style="font-size:20px;width:28px;text-align:center;">${mv.lockedUntilEvo ? '🔒' : (mv.icon || m.icon)}</span>
            <div class="grow"><div style="font-size:13px;font-weight:900;color:#0F172A;">${esc(mv.name)} ${mv.sig ? '<span class="soft-chip" style="background:#FEF3C7;color:#B45309;font-size:9px;padding:1px 5px;">★ Signature</span>' : ''}${mv.lockedUntilEvo ? '<span class="mv-lock-chip">🔒 Unlocks on evo</span>' : ''}</div>
              <div class="muted" style="font-size:11px;">${mv.lockedUntilEvo ? 'Special 2 · unlocks when evolved — ' : ''}${esc(mv.text)}</div></div>
            <span class="soft-chip" style="font-size:10.5px;">${mv.pow ? 'POW ' + mv.pow : 'Utility'}</span>
          </div>`).join('')}</div>`;
      }
      const navBtns = order.length > 1
        ? `<button type="button" class="dd-swipe-arrow prev" id="dex-prev" aria-label="Previous species">‹</button><button type="button" class="dd-swipe-arrow next" id="dex-next" aria-label="Next species">›</button>`
        : '';
      const slideCls = dir > 0 ? 'swipe-anim-next' : dir < 0 ? 'swipe-anim-prev' : '';
      if (dir !== 0 && gscreen) gscreen.classList.add('no-fade');
      gscreen.innerHTML = `${header('📖', st >= 2 ? entName : '#' + no, st >= 2 ? (ent.evo ? 'WhoopDex Entry · Evolved Form' : 'WhoopDex Entry') : st === 1 ? 'Spotted Silhouette' : 'Unknown Whoop')}
        <div class="screen-pad ${slideCls}" style="gap:10px;" id="dex-pad">
          <div style="position:relative;">${navBtns}${body}</div>
          ${order.length > 1 ? `<div class="dd-swipe-hint">Swipe left or right · ${curIdx + 1} / ${order.length}</div>` : ''}
          <button class="btn-ghost" data-close>Back</button>
        </div>`;
      hydrate(gscreen);
      if (hasShiny) attachShinyTwinkles($(".dex-shiny-wrap", gscreen));
      wireClose(el);
      installHorizontalSwipe($('#dex-pad', el), () => stepDex(-1), () => stepDex(1));
      const pBtn = $('#dex-prev', el), nBtn = $('#dex-next', el);
      if (pBtn) pBtn.onclick = () => stepDex(-1);
      if (nBtn) nBtn.onclick = () => stepDex(1);
      gscreen.querySelectorAll('[data-dex-go]').forEach(b => { b.onclick = () => { const k = b.dataset.dexGo; if (order.indexOf(k) < 0) order.splice(curIdx + (k[0] === 'e' ? 1 : 0), 0, k); paintDex(k, k[0] === 'e' ? 1 : -1); }; });
    };

    paintDex(num, 0);
  }
  function openJournal() {
    const j = save.journal;
    const rate = j.fights ? Math.round(100 * j.wins / j.fights) : 0;
    const html = `${header('📖', 'Encounter Journal', 'Fights, wins & records', `<span class="soft-chip sky">${j.fights} Fights</span>`, 'linear-gradient(135deg,#0EA5E9,#6366F1)')}
      <div class="screen-pad" style="gap:9px;">
        <div class="kpi-3col"><div class="kpi-box"><div class="kpi-num" style="color:#16A34A;">${rate}%</div><div class="kpi-lbl">Win Rate</div></div>
          <div class="kpi-box"><div class="kpi-num" style="color:#0284C7;">${j.wins} / ${j.losses}</div><div class="kpi-lbl">Wins / Losses</div></div>
          <div class="kpi-box"><div class="kpi-num" style="color:#F97316;">${j.bestStreak} 🔥</div><div class="kpi-lbl">Best Streak</div></div></div>
        <div class="kpi-3col"><div class="kpi-box"><div class="kpi-num">${j.flees}</div><div class="kpi-lbl">Flees</div></div>
          <div class="kpi-box"><div class="kpi-num">${j.spins}</div><div class="kpi-lbl">Prop Spins</div></div>
          <div class="kpi-box"><div class="kpi-num" id="j-walk-num">${isMetricUnits() ? j.km.toFixed(2) : (j.km * 0.621371).toFixed(2)}</div><div class="kpi-lbl" id="j-walk-lbl">${isMetricUnits() ? 'km Walked' : 'mi Walked'}</div></div></div>
        <div class="kpi-3col"><div class="kpi-box"><div class="kpi-num" id="j-casino-spent" style="color:#BE185D;">$H ${fmt(casinoSpent())}</div><div class="kpi-lbl">$H at Casino</div></div>
          <div class="kpi-box"><div class="kpi-num" id="j-friend-wins" style="color:#7C3AED;">${fmt(Number(j.friendBattlesWon) || 0)}</div><div class="kpi-lbl">Friend Battles Won</div></div></div>
        <div class="kpi-2col"><div class="kpi-box" style="text-align:left;padding:9px 12px;"><div class="kpi-lbl">RAREST OPPONENT</div>
            <div style="font-size:13px;font-weight:900;color:#B45309;">${j.rarest ? '★ ' + esc(j.rarest.name) : '—'}</div><div class="muted" style="font-size:10.5px;">${j.rarest ? rarityById(j.rarest.rarity).label + ' · ' + esc(j.rarest.pilot) : 'Win a wild fight'}</div></div>
          <div class="kpi-box" style="text-align:left;padding:9px 12px;"><div class="kpi-lbl">BATTLE RECORD</div>
            <div style="font-size:13px;font-weight:900;color:#7C3AED;">${j.parkWins} park · ${j.bossWins} boss</div><div class="muted" style="font-size:10.5px;">${Object.keys(save.badges).length} / ${listedLeaders().length} badges</div></div></div>
        ${dexCard()}
        <div class="card"><div class="card-title-row"><span class="card-title">${esc(pilotDisplayName())} · Pilot Card</span><span class="muted">Lv.${save.level}/90 · <span class="bux-text">$H ${fmt(save.bux)}</span></span></div>
          <div class="muted">XP ${save.xp} / ${xpNeed(save.level)} to next level · Cosmetics: ${save.cosmetics.length ? save.cosmetics.map(esc).join(', ') : 'none yet'}</div>
          <div class="muted" id="j-walk-prog" style="margin-top:4px;"></div></div>
        <button class="btn-ghost" data-close>Back to Map</button>
      </div>`;
    const el = openLayer(html);
    wireClose(el);
    const paintJournalWalk = () => {
      const numEl = $('#j-walk-num', el), lblEl = $('#j-walk-lbl', el), progEl = $('#j-walk-prog', el);
      if (numEl) numEl.textContent = isMetricUnits() ? j.km.toFixed(2) : (j.km * 0.621371).toFixed(2);
      if (lblEl) lblEl.textContent = isMetricUnits() ? 'km Walked' : 'mi Walked';
      if (progEl) {
        const xpGoal = isMetricUnits() ? '500 m' : fmtDist(WALK_MILESTONE_M, { preferMiles: true, smallMiDec: 2 });
        const partGoal = isMetricUnits() ? '1.6 km' : '1.0 mi';
        progEl.textContent = `XP walk: ${fmtDist(save.walkXpM || 0, { preferMiles: true, smallMiDec: 2 })} / ${xpGoal} · Parts walk: ${fmtDist(save.walkPartM || 0, { preferMiles: true, smallMiDec: 2 })} / ${partGoal} · Speed cap: ${fmtSpeedKmh(D.WALK_MAX_MPS * 3.6)}`;
      }
    };
    paintJournalWalk();
    el._refresh = paintJournalWalk;
    el.querySelectorAll('[data-dex]').forEach(b => b.onclick = () => openDexEntry(b.dataset.dex, visibleDexList().map(e => e.key)));
  }
  function markLeaderMet(L, faced) {
    if (!L || !L.id) return;
    if (L.silhouette && !faced) return;   // MULTIPROPS: a silhouette boss is only revealed once you start a fight with him (or beat him)
    save.leadersMet = save.leadersMet || {};
    if (!save.leadersMet[L.id]) { save.leadersMet[L.id] = Date.now(); persist(); }
  }
  const leaderMet = L => !!(save.badges[L.id] || (save.leadersMet && save.leadersMet[L.id]));
  function openLeaders() {
    const cards = listedLeaders().map(L => {
      const won = !!save.badges[L.id];
      if (!leaderMet(L)) return `<div class="card row leader-unmet" style="padding:8px 9px;gap:8px;"><span class="leader-sil-wrap">${L.silhouette ? `<img class="leader-sil-img" src="${L.silhouette}" alt="" draggable="false" style="width:44px;height:44px;border-radius:50%;display:block;border:1.5px solid #CBD5E1;box-sizing:border-box">` : `<canvas class="leader-sil" data-draw="leader" data-id="${L.id}" width="88" height="88" style="width:44px;height:44px;border-radius:50%;border:1.5px solid #CBD5E1;flex-shrink:0"></canvas><b class="leader-sil-q">?</b>`}</span>
        <div class="grow"><div style="font-size:16px;font-weight:1000;color:#334155;">?</div><div class="muted" style="font-size:9.5px;">?</div>
        <span style="font-size:9px;font-weight:900;padding:1px 6px;border-radius:999px;color:#64748B;background:#F1F5F9">🔒 ?</span></div></div>`;
      return `<div class="card row" style="padding:8px 9px;gap:8px;"><canvas data-draw="leader" data-id="${L.id}" width="88" height="88" style="width:44px;height:44px;border-radius:50%;border:1.5px solid #CBD5E1;flex-shrink:0"></canvas>
        <div class="grow"><div style="font-size:12px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(L.name)}</div><div class="muted" style="font-size:9.5px;">${esc(L.title)}</div>
        <span style="font-size:9px;font-weight:900;padding:1px 6px;border-radius:999px;${won ? 'color:#15803D;background:#DCFCE7' : 'color:#64748B;background:#F1F5F9'}">${won ? '★' : '🔒'} ${esc(L.badge.replace(' Badge', ''))}</span></div></div>`;
    }).join('');
    const html = `${header('🏆', 'FPV Gym Bosses', 'Find them at Community Gyms', `<span class="soft-chip bux">${Object.keys(save.badges).length} / ${listedLeaders().length}</span>`, 'linear-gradient(135deg,#F59E0B,#EF4444)')}
      <div class="screen-pad" style="gap:8px;"><div class="card" style="padding:8px 12px;background:#FFFBEB;border-color:#FDE68A;font-size:12px;font-weight:800;color:#92400E;">🌀 A boss fight costs <b>${GYM_BOSS_PROP_COST} Prop Sets</b>. You have ${save.items.props}.</div>
        <div class="badge-grid">${cards}</div>
        <div class="muted" style="text-align:center;font-size:9.5px;">Gym Leaders rotate every 2 hours across community gyms · beat each to unlock their outfit!</div>
        <button class="btn-ghost" data-close>Back to Map</button></div>`;
    wireClose(openLayer(html));
  }
  let radioPaint = null;
  function startRadio() {
    const R_ = window.WhoopRadio; if (!R_ || radioStarted) return;
    radioStarted = true;
    R_.onChange(() => { if (radioPaint) radioPaint(); });
    R_.init({ enabled: save.settings.radio && params.get('noradio') !== '1', volume: save.settings.radioVol, toast: params.get('noradiotoast') !== '1' });
  }
  let radioStarted = false;
  function openSettings() {
    const ver = NATIVE ? window.Android.appVersion() : 'web';
    const tg = (id, on) => `<button class="toggle ${on ? 'on' : ''}" id="${id}"></button>`;
    // NWC-EVENT (REMOVE-CLAUSE: this Settings template includes ${NWC.settingsHtml()} inside the Test events card, plus NWC.wireSettings(el) further down in the same function)
    const html = `${header('⚙️', 'Settings', 'Whoop Scout demo ' + esc(ver))}
      <div class="screen-pad" style="gap:9px;">
        <div class="card account-card"><div class="card-title">Account</div>
          <div class="row" style="margin-top:8px;gap:10px;">
            ${account && account.photo ? `<img class="acct-photo" src="${esc(account.photo)}" referrerpolicy="no-referrer" alt=""/>` : `<div class="acct-photo acct-initial">${esc(((account && (account.name || account.email)) || '?').trim().charAt(0).toUpperCase())}</div>`}
            <div class="grow" style="min-width:0;"><div style="font-size:14px;font-weight:900;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc((account && account.name) || 'Google account')}</div>
              <div class="muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc((account && account.email) || '')}</div></div>
            <span class="soft-chip" style="background:#E8F0FE;color:#1A73E8;font-size:10px;">Google</span>
          </div>
          <div class="muted" id="st-cloud" style="margin-top:9px;font-size:11.5px;">${cloudStatusHtml()}</div>
          <button class="btn-ghost" id="st-signout" style="margin-top:9px;width:100%;">Sign out</button></div>
        <div class="card" id="st-units-card"><div class="card-title">📏 Units</div>
          <div class="units-seg" style="margin-top:8px;">
            <button type="button" class="units-btn ${!isMetricUnits() ? 'on' : ''}" id="st-units-freedom" data-units="freedom">Freedom Units</button>
            <button type="button" class="units-btn ${isMetricUnits() ? 'on' : ''}" id="st-units-commie" data-units="commie">Commie Units</button>
          </div>
          <div class="muted" id="st-units-desc" style="margin-top:6px;font-size:11px;">${isMetricUnits() ? 'Metric: km/m, km/h, °C, kg/g, cm/mm' : 'US customary: mi/ft, mph, °F, lb/oz, inches'}</div>
        </div>
        <div class="card" id="st-radio-card"><div class="card-title">📻 8-bit Radio</div>
          <div class="row" style="margin-top:8px;"><div class="grow"><div style="font-size:13px;font-weight:900;">Radio</div><div class="muted">Heads' Infinity Loops 8-bit station · free-to-use tracks streamed from archive.org</div></div>${tg('st-radio', save.settings.radio)}</div>
          <div class="radio-ctrl"><span style="font-size:14px;">🔈</span><input type="range" id="st-radio-vol" min="0" max="100" step="1" value="${Math.round(save.settings.radioVol * 100)}"><span style="font-size:14px;">🔊</span><button class="radio-btn" id="st-radio-next">⏭ Next</button></div>
          <div class="radio-now" id="st-radio-now"></div></div>
        <div class="card" id="st-sfx-card"><div class="card-title">🔊 Sound Effects</div>
          <div class="row" style="margin-top:8px;"><div class="grow"><div style="font-size:13px;font-weight:900;">Battle &amp; UI SFX</div><div class="muted">Prop buzz, launch whoosh, hits &amp; hurts, burns, Karen's siren, items, level-ups &amp; shiny chimes</div></div>${tg('st-sfx', save.settings.sfx)}</div>
          <div class="radio-ctrl"><span style="font-size:14px;">🔈</span><input type="range" id="st-sfx-vol" min="0" max="100" step="1" value="${Math.round(save.settings.sfxVol * 100)}"><span style="font-size:14px;">🔊</span><button class="radio-btn" id="st-sfx-test" style="background:#F97316;">▶ Test</button></div></div>
        <div class="card" id="st-map-card"><div class="card-title">Map &amp; Gameplay</div>
          <div class="row" style="margin-top:8px;"><div class="grow"><div style="font-size:13px;font-weight:900;">Screensaver button</div><div class="muted">Adds a sun button on the map to black out the screen while keeping GPS &amp; walking XP active</div></div>${tg('st-screensaver', save.settings.screensaver)}</div>
          <div class="row" style="margin-top:12px;" id="st-night-row"><div class="grow"><div style="font-size:13px;font-weight:900;">🌙 Night mode</div><div class="muted">Dark screens, popups and menus. Art and the map stay the same. Saved on this phone.</div></div>${tg('st-night', nightModeOn())}</div>
          <div class="row" style="margin-top:12px;" id="st-any-row"><div class="grow"><div style="font-size:13px;font-weight:900;">Tap anything at any distance</div><div class="muted" id="st-any-desc">Couch testing: ignore the ${fmtDist(D.REACH_M)} range</div></div>${tg('st-any', save.settings.anyDistance)}</div>
          <div class="muted" style="margin-top:10px;line-height:1.4;">Map: drag with one finger (or twist two fingers) to rotate · pinch to zoom · tap the compass for north-up.</div></div>
        ${testHooksAllowed() ? `<div class="card" id="st-test-events-card"><div class="card-title">🧪 Test events</div>
          <div class="muted" style="margin-top:4px;line-height:1.4;">This test build only — never shown in a live release. Rewards (the gift items, the Spirit drone, golden drones) are saved to your <b>real cloud save</b>.</div>
          <div class="row" style="margin-top:12px;" id="st-preview-xmas-row"><div class="grow"><div style="font-size:13px;font-weight:900;">Preview Xmas Day</div><div class="muted">Pretend today is Dec 25. The golden light stays out so you can tap it, and the gift box can appear.</div></div>${tg('st-preview-xmas', testEventPreview() === 'xmasday')}</div>
          <div class="row" style="margin-top:12px;" id="st-preview-nyd-row"><div class="grow"><div style="font-size:13px;font-weight:900;">Preview New Year's Day</div><div class="muted">Pretend today is Jan 1. Golden drones can appear; odds are raised to 1 in 3 while this preview is on so you can actually see one.</div></div>${tg('st-preview-nyd', testEventPreview() === 'golden')}</div>
          ${(window.NWC && NWC.settingsHtml) ? NWC.settingsHtml() : ''}
        </div>` : ''}
        <div class="card"><div class="card-title">Safety</div><div class="muted" style="line-height:1.4;margin-top:4px;">Never play while driving — play only on foot or as a passenger. Watch where you walk; public places only.</div></div>
        <div class="card"><div class="card-title">Credits &amp; map data</div><div class="muted" style="line-height:1.5;margin-top:4px;">
          Map data © <b>OpenStreetMap contributors</b>, available under the Open Database License (ODbL) — openstreetmap.org/copyright<br/>
          Vector tiles © <b>OpenMapTiles</b> (openmaptiles.org) · hosted by <b>OpenFreeMap</b> (openfreemap.org)<br/>
          Map renderer: <b>MapLibre GL JS</b> (BSD-3-Clause)<br/>
          Places: OSM data via the <b>Overpass API</b><br/>
          Spots marked "demo spot" are generated when few real places are found. The small ⓘ in the map corner shows the same credits.</div></div>
        <div class="card" id="st-tutorial-card"><div class="card-title">🎓 Tutorial</div>
          <div class="row" style="margin-top:8px;"><div class="grow"><div style="font-size:13px;font-weight:900;">Robot Lady's tour</div><div class="muted">Replay the quick how-to-play walkthrough</div></div><button class="btn-ghost pn-open-btn" id="st-tutorial">Replay</button></div></div>
        <div class="card" id="st-patch-card"><div class="card-title">📰 Patch Notes</div>
          <div class="row" style="margin-top:8px;"><div class="grow"><div style="font-size:13px;font-weight:900;">What's New in ${esc(/^\d/.test(APP_VERSION) ? APP_VERSION : (D.PATCH_NOTES ? D.PATCH_NOTES.version : ''))}</div><div class="muted">See everything that changed in this update</div></div><button class="btn-ghost pn-open-btn" id="st-patch">Patch Notes</button></div></div>
        <div class="card" id="st-storage-card"><div class="card-title">🧹 Storage</div>
          <div class="muted" style="margin-top:6px;line-height:1.4;">Clears leftover update files this app downloaded to its own cache.</div>
          <button class="btn-ghost" id="st-cleanup" style="margin-top:9px;width:100%;">Clean up storage</button>
          ${NATIVE ? '<button class="btn-ghost" id="st-downloads" style="margin-top:8px;width:100%;">Open Downloads folder</button>' : ''}
          <div class="muted" id="st-cleanup-status" style="margin-top:8px;font-size:11.5px;"></div>
          <div class="muted" style="margin-top:6px;line-height:1.4;font-size:11.5px;">Old APKs you downloaded in a browser stay in your Downloads folder — this can't remove those. Open Files and delete WhoopScout.apk / WhoopScout-test.apk (and copies like WhoopScout-test (1).apk).</div></div>
        <button class="btn-ghost" id="st-reset" style="color:#B91C1C;">Reset progress</button>
        <button class="btn-primary" data-close>Done</button>
      </div>`;
    const el = openLayer(html, { onClose: () => { radioPaint = null; } });
    wireClose(el);
    el.querySelectorAll('[data-units]').forEach(b => b.onclick = () => {
      save.settings.units = b.dataset.units === 'commie' ? 'commie' : 'freedom';
      el.querySelectorAll('[data-units]').forEach(x => x.classList.toggle('on', x === b));
      const desc = $('#st-units-desc', el);
      if (desc) desc.textContent = isMetricUnits() ? 'Metric: km/m, km/h, °C, kg/g, cm/mm' : 'US customary: mi/ft, mph, °F, lb/oz, inches';
      const anyDesc = $('#st-any-desc', el);
      if (anyDesc) anyDesc.textContent = `Couch testing: ignore the ${fmtDist(D.REACH_M)} range`;
      persist();
      syncEnv();
      stack.forEach(s => s.el && s.el !== el && s.el._refresh && s.el._refresh());
    });
    const anyBtn = $('#st-any', el);
    const nightBtn = $('#st-night', el);
    if (nightBtn) nightBtn.onclick = e => { const on = !nightModeOn(); setNightMode(on); e.currentTarget.classList.toggle('on', on); };
    const previewXmasBtn = $('#st-preview-xmas', el), previewNydBtn = $('#st-preview-nyd', el);
    const bindPreview = (btn, kind) => {
      if (!btn) return;
      btn.onclick = e => {
        const on = testEventPreview() !== kind;
        setTestEventPreview(on ? kind : '');
        if (previewXmasBtn) previewXmasBtn.classList.toggle('on', testEventPreview() === 'xmasday');
        if (previewNydBtn) previewNydBtn.classList.toggle('on', testEventPreview() === 'golden');
        const msg = !on ? 'Event preview off — reloading…' : (kind === 'xmasday' ? 'Xmas Day preview on — reloading…' : "New Year's Day preview on — reloading…");
        toast(msg, 'good', 'test-event');
        setTimeout(() => location.reload(), 450);
      };
    };
    bindPreview(previewXmasBtn, 'xmasday');
    bindPreview(previewNydBtn, 'golden');
    // NWC-EVENT (REMOVE-CLAUSE: event test controls wiring)
    if (window.NWC && NWC.wireSettings) NWC.wireSettings(el);
    if (anyBtn) anyBtn.onclick = e => { save.settings.anyDistance = !save.settings.anyDistance; e.target.classList.toggle('on', save.settings.anyDistance); persist(); };
    $('#st-screensaver', el).onclick = e => { save.settings.screensaver = !save.settings.screensaver; e.target.classList.toggle('on', save.settings.screensaver); persist(); updateHud(); };
    const paintRadio = () => {
      const r = window.WhoopRadio ? window.WhoopRadio.state() : null, now = $('#st-radio-now', el);
      if (!now) return;
      const label = !r || !r.enabled ? 'Radio off' : r.status === 'tap' ? 'Tap anywhere to start the radio' : r.status === 'offline' ? 'Radio offline · retrying soon' : r.current ? r.current.title + ' · ' + r.current.artist : 'Tuning in…';
      now.innerHTML = `<span>${r && r.enabled ? (r.status === 'playing' ? '♪' : '…') : '⏸'}</span><span class="rn-t" id="st-radio-title">${esc(label)}</span><span class="muted" style="font-size:10px;">${r ? fmt(r.trackCount) + ' tracks' : ''}</span>`;
      $('#st-radio-next', el).disabled = !(r && r.enabled);
    };
    paintRadio();
    radioPaint = paintRadio;
    $('#st-radio', el).onclick = e => { save.settings.radio = !save.settings.radio; e.target.classList.toggle('on', save.settings.radio); persist(); if (window.WhoopRadio) window.WhoopRadio.setEnabled(save.settings.radio); paintRadio(); };
    $('#st-radio-vol', el).oninput = e => { save.settings.radioVol = clamp(Number(e.target.value) / 100, 0, 1); if (window.WhoopRadio) window.WhoopRadio.setVolume(save.settings.radioVol); };
    $('#st-radio-vol', el).onchange = () => persist();
    $('#st-radio-next', el).onclick = () => { if (window.WhoopRadio) window.WhoopRadio.next(); paintRadio(); };
    $('#st-sfx', el).onclick = e => { save.settings.sfx = !save.settings.sfx; e.target.classList.toggle('on', save.settings.sfx); persist(); if (window.WhoopSfx) window.WhoopSfx.setEnabled(save.settings.sfx); if (save.settings.sfx) playSfx('buy'); };
    $('#st-sfx-vol', el).oninput = e => { save.settings.sfxVol = clamp(Number(e.target.value) / 100, 0, 1); if (window.WhoopSfx) window.WhoopSfx.setVolume(save.settings.sfxVol); };
    $('#st-sfx-vol', el).onchange = () => { persist(); playSfx('buy'); };
    $('#st-sfx-test', el).onclick = () => { playSfx('launch'); setTimeout(() => { playSfx('buzzAction', 1.7); playSfx('attack', 'Brushless'); }, 450); setTimeout(() => playSfx('strike'), 650); setTimeout(() => playSfx('buzzStop'), 1500); };

    $('#st-signout', el).onclick = () => openConfirmModal({
      title: 'Sign out of Whoop Scout?',
      message: 'Your pilot stays saved to your account.',
      confirmLabel: 'Sign out',
      cancelLabel: 'Cancel',
      onConfirm: () => signOutNow()
    });
    $('#st-patch', el).onclick = () => openPatchNotes();
    $('#st-tutorial', el).onclick = () => startTutorial();
    const cleanupStatus = $('#st-cleanup-status', el);
    const cleanupBtn = $('#st-cleanup', el);
    if (cleanupBtn) cleanupBtn.onclick = () => {
      if (!NATIVE || !window.Android || typeof window.Android.cleanupStorage !== 'function') {
        if (cleanupStatus) cleanupStatus.textContent = 'Storage cleanup is only available in the Android app.';
        return;
      }
      try {
        const r = JSON.parse(window.Android.cleanupStorage() || '{}');
        if (cleanupStatus) cleanupStatus.textContent = r.message || (r.freedBytes > 0 ? ('Freed ' + r.freedLabel + '.') : 'No leftover update files to remove.');
      } catch (e) {
        if (cleanupStatus) cleanupStatus.textContent = 'Could not clean up storage.';
      }
    };
    const dlBtn = $('#st-downloads', el);
    if (dlBtn) dlBtn.onclick = () => {
      try { if (window.Android && window.Android.openDownloads) window.Android.openDownloads(); } catch (e) { }
    };
    $('#st-reset', el).onclick = () => openConfirmModal({
      title: 'Reset all progress?',
      message: 'This erases your local progress and overwrites your cloud save.',
      confirmLabel: 'Reset',
      cancelLabel: 'Cancel',
      danger: true,
      onConfirm: () => {
        // The one deliberate overwrite: keep a copy of the old pilot first, mark the blank save as an intended reset (so it may
        // replace the cloud copy and survives a reload even if the upload is still in flight), and drop the rotating backups
        // so the old pilot is not quietly restored.
        const keepOwner = save.ownerUid;
        try { if (account) { safeSet(preResetKey(account.uid), JSON.stringify({ t: Date.now(), save })); clearBackups(account.uid); } } catch (e) { }
        save = defaultSave(); save.ownerUid = keepOwner; save.resetIntentAt = Date.now(); persist(); flushCloud('force');
        setTimeout(() => location.reload(), 900);
      }
    });
  }

  // ------------------------------------------------------------------ sign-in (required) + boot
  const G_LOGO = '<svg width="20" height="20" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
  let loginEl = null, loadTimer = null, signingIn = false;
  function hideBootSplash() {
    const el = document.getElementById('boot-splash');
    if (el) el.classList.add('hidden');
  }
  function showLogin(statusText) {
    const ver = NATIVE ? window.Android.appVersion() : 'web';
    const html = `<div class="title-screen">
        <div class="title-logo">
          <div class="title-edition">90 PERCENTERS EDITION</div>
          <div class="title-word">WHOOP<br/>SCOUT</div>
          <div class="title-tag">Walk · Battle · Collect Micro FPV</div>
        </div>
        <div class="title-bottom">
          <div class="title-loadbar hidden" id="login-loadbar" aria-hidden="true"><div class="title-loadbar-fill"></div></div>
          <button class="gsi-btn" id="login-btn">${G_LOGO}<span>Sign in with Google</span></button>
          <div class="title-status" id="login-status"></div>
          <div class="title-fine">Your pilot is saved to your Google account.<br/>${ver === 'web' ? 'web preview' : 'v' + esc(ver)} · Online game · © OpenStreetMap contributors</div>
        </div>
      </div>`;
    loginEl = openLayer(html, { instant: true, onClose: () => { loginEl = null; } });
    hideBootSplash();
    $('#login-btn', loginEl).onclick = () => beginSignIn();
    if (statusText) setLoginStatus(statusText, true);
  }
  function setLoginStatus(text, busy, isError) {
    if (!loginEl) return;
    const st = $('#login-status', loginEl), btn = $('#login-btn', loginEl), bar = $('#login-loadbar', loginEl);
    st.innerHTML = text ? `${busy ? '<span class="mini-spin"></span>' : ''}${esc(text)}` : '';
    st.classList.toggle('err', !!isError);
    btn.disabled = !!busy;
    btn.classList.toggle('busy', !!busy);
    if (bar) bar.classList.toggle('hidden', !busy);
  }
  function beginSignIn() {
    if (signingIn) return;
    signingIn = true;
    setLoginStatus('Signing in…', true);
    try { Cloud.signIn(); } catch (e) { signingIn = false; setLoginStatus('Sign-in is not available here', false, true); }
  }
  window.onNativeAuth = (userJson) => {
    signingIn = false;
    let u = null; try { u = typeof userJson === 'string' ? JSON.parse(userJson) : userJson; } catch (e) { }
    if (!u || !u.uid) { setLoginStatus('Sign-in failed. Please try again.', false, true); return; }
    onSignedIn(u);
  };
  window.onNativeAuthError = (code, msg) => {
    signingIn = false;
    if (code === 'cancelled') { setLoginStatus('Sign-in cancelled', false); return; }
    setLoginStatus(code === 'unavailable' ? 'Google sign-in isn\'t available on this phone (needs Google Play services).' : 'Couldn\'t sign in. Check your connection and try again.', false, true);
    console.warn('sign-in error', code, msg);
  };
  function onSignedIn(user) {
    if (gameBooted && account && account.uid === user.uid) return;   // already running on this account
    account = user;
    if (!loginEl) showLogin();
    setLoginStatus('Loading your pilot…', true);
    cloudReady = false; reconciling = false; cloudRetryN = 0;
    clearTimeout(loadTimer);
    loadTimer = setTimeout(() => window.onNativeCloudLoad('offline', null, 0, 'timeout'), Number(params.get('loadtimeout')) || 12000);
    Cloud.load();
  }
  // Which copy wins when both phone and cloud exist. Same reset epoch: MORE PROGRESS wins, never just the newer timestamp
  // (a restamped old phone save used to beat a newer cloud save). Only an explicit reset (resetIntentAt) may replace a bigger save.
  function decideSave(local, cloud, cloudTs) {
    const curEp = currentResetEpoch();
    const lOk = !!(local && epochOf(local) >= curEp), cOk = !!(cloud && epochOf(cloud) >= curEp);
    if (lOk && !cOk) return { chosen: local, push: true, why: 'local' };
    if (cOk && !lOk) return { chosen: cloud, push: false, why: 'cloud', loser: null };
    if (lOk && cOk) {
      if (local.resetIntentAt && Number(local.resetIntentAt) > Number(cloudTs || 0)) return { chosen: local, push: true, why: 'reset' };
      const ls = progressScore(local), cs = progressScore(cloud);
      if (cs > ls) { carryOver(cloud, local); return { chosen: cloud, push: false, why: 'cloud-ahead', loser: local }; }
      if (ls > cs) return { chosen: local, push: true, why: 'local-ahead' };
      if ((local.updatedAt || 0) > Number(cloudTs || 0)) return { chosen: local, push: true, why: 'tie-local' };
      carryOver(cloud, local);
      return { chosen: cloud, push: false, why: 'tie-cloud', loser: null };
    }
    // Neither is on the current reset epoch (the old 1.0 wipe path). A brand-new pilot only appears here when the cloud
    // answered "no save exists" (status none) and there is no local copy; callers never get here on a timeout or error.
    return { chosen: applyResetIfNeeded(local || cloud || defaultSave()), push: true, why: 'wipe' };
  }
  // Things the other copy knows that must not be lost when the cloud copy is adopted: achievement unlocks and cooldown timers.
  function carryOver(chosen, other) {
    if (!other || chosen === other) return;
    if (other.achievements && chosen.achievements) {
      const A = chosen.achievements, M = other.achievements;
      A.unlocked = A.unlocked || {}; A.backfilled = A.backfilled || {};
      Object.keys(M.unlocked || {}).forEach(id => { if (!A.unlocked[id]) A.unlocked[id] = M.unlocked[id]; });
      Object.keys(M.backfilled || {}).forEach(id => { if (!A.backfilled[id]) A.backfilled[id] = M.backfilled[id]; });
      if (!M.needsBackfill) A.needsBackfill = false;
    }
    // Field Gauntlet: runs used today and the first clear are never lost when the other copy is adopted
    if (other.gauntlet && typeof other.gauntlet === 'object') {
      const G = (chosen.gauntlet && typeof chosen.gauntlet === 'object') ? chosen.gauntlet : (chosen.gauntlet = {}), O = other.gauntlet;
      if (O.day && O.day === G.day) G.runs = Math.max(Number(G.runs) || 0, Number(O.runs) || 0);
      else if (O.day && !(G.day >= O.day)) { G.day = O.day; G.runs = Number(O.runs) || 0; }
      if (O.firstClearAt && !G.firstClearAt) { G.firstClearAt = O.firstClearAt; G.outfitOwed = G.outfitOwed || !!O.outfitOwed; }
    }
    for (const ck of ['spinCooldowns', 'parkCooldowns', 'gymCooldowns']) {
      chosen[ck] = chosen[ck] || {};
      for (const [id, ts] of Object.entries(other[ck] || {})) chosen[ck][id] = Math.max(Number(chosen[ck][id]) || 0, Number(ts) || 0);
    }
  }
  function noteCloudAhead(loser) {
    if (loser && progressScore(loser) > 0) { try { toast('Loaded your newer cloud save. The older copy on this phone was kept as a backup.', 'good', 'save-cloud-ahead'); } catch (e) { } }
  }
  window.onNativeCloudLoad = (status, stateJson, cloudTs, msg) => {
    if (!account) return;
    let cloud = null;
    if (status === 'ok') {
      // A cloud doc we cannot read is an error, never "no save": it must not trigger a new pilot or an overwrite.
      try { const raw = stateJson ? JSON.parse(stateJson) : null; if (raw && typeof raw === 'object') delete raw.resetIntentAt; if (isPlausibleSave(raw)) cloud = normalizeSave(raw); } catch (e) { cloud = null; }
      if (!cloud) { status = 'error'; msg = 'Cloud save could not be read'; }
    }
    const real = status === 'ok' || status === 'none';   // only these two mean the cloud actually answered
    if (!gameBooted) { bootFromCloud(status, cloud, cloudTs, msg, real); return; }
    if (cloudReady) return;                              // nothing is waiting for a cloud answer
    reconcileCloud(status, cloud, cloudTs, msg, real);
  };
  function bootFromCloud(status, cloud, cloudTs, msg, real) {
    const cand = pickLocalCandidate(account.uid);
    lastLoadStatus = status;
    if (!real) {
      if (!cand.local) {
        // Never invent a pilot while the cloud copy might exist. Keep trying; the pilot is safe in the cloud.
        setLoginStatus(status === 'denied' ? 'Signing in to your cloud save… retrying' : 'Can\'t reach your cloud save yet. Retrying… (your progress is safe)', true);
        scheduleCloudRetry();
        return;
      }
      clearTimeout(loadTimer);
      finishBoot(cand.local, { cand, status, msg, cloudReady: false });   // play on the last-good phone copy; uploads stay off
      return;
    }
    clearTimeout(loadTimer);
    cloudKnown = cloud ? { score: progressScore(cloud), epoch: epochOf(cloud) } : null;
    const d = decideSave(cand.local, cloud, cloudTs);
    if (d.chosen === cloud) cloud.updatedAt = Number(cloudTs) || cloud.updatedAt;
    finishBoot(d.chosen, { cand, status, msg, cloudReady: true, push: d.push, loser: d.loser, why: d.why, fromCloud: d.chosen === cloud });
  }
  function finishBoot(chosen, o) {
    const cand = o.cand;
    chosen.ownerUid = account.uid;
    if (!chosen.updatedAt) chosen.updatedAt = Date.now();
    if (o.loser) saveConflictCopy(o.loser, o.why);
    save = chosen; saveLoaded = true; lastBackupAt = 0;
    try { gen2SweepDrones(); } catch (e) { }   // GEN2-LOCK
    applyTestHooks();
    persistLocal();
    if (cand && cand.migrated) { try { localStorage.removeItem(LEGACY_KEY); } catch (e) { } }
    try {
      if (cand && cand.recovered && cand.damaged) toast('Your save file on this phone was damaged. Restored it from a backup.', 'good', 'save-recovered');
      else if (cand && cand.damaged && o.fromCloud) toast('Your save file on this phone was damaged. Loaded your cloud save instead.', 'good', 'save-recovered');
      else if (cand && cand.damaged) toast('Your save file on this phone was damaged and no backup was found. A copy was kept for rescue.', 'warn', 'save-recovered');
    } catch (e) { }
    noteCloudAhead(o.loser);
    gameBooted = true;
    cloudReady = !!o.cloudReady;
    if (cloudReady) { cloudRetryN = 0; clearTimeout(cloudRetryTimer); setCloudStatus('synced', o.msg); }
    else { setCloudStatus(o.status === 'offline' ? 'offline' : (o.status === 'denied' ? 'denied' : 'error'), o.msg); scheduleCloudRetry(); }
    if (o.push) flushCloud('force');
    if (loginEl) closeTop();
    drawHudPortrait();
    startGame();
    if (localSaveFailing) reportLocalSaveFailure(true);
  }
  // The game is already running on the phone copy and a real cloud answer has now arrived (or the cloud asked us to re-check).
  function reconcileCloud(status, cloud, cloudTs, msg, real) {
    lastLoadStatus = status;
    if (!real) { setCloudStatus(status === 'denied' ? 'denied' : status === 'offline' ? 'offline' : 'error', msg); scheduleCloudRetry(); return; }
    if (stack.length || (fight && !fight.over)) {   // do not swap the save under an open screen or a fight
      clearTimeout(reconcileDeferTimer);
      reconcileDeferTimer = setTimeout(() => { if (account && !cloudReady) reconcileCloud(status, cloud, cloudTs, msg, real); }, 2500);
      return;
    }
    cloudKnown = cloud ? { score: progressScore(cloud), epoch: epochOf(cloud) } : null;
    const prev = save;
    const d = decideSave(prev, cloud, cloudTs);
    cloudReady = true; cloudRetryN = 0; clearTimeout(cloudRetryTimer); lastLoadStatus = status;
    if (d.chosen !== prev) {
      if (d.loser) saveConflictCopy(d.loser, d.why);
      if (d.chosen === cloud) d.chosen.updatedAt = Number(cloudTs) || d.chosen.updatedAt;
      d.chosen.ownerUid = account.uid;
      save = d.chosen; try { gen2SweepDrones(); } catch (e) { } persistLocal(); updateHud(); drawHudPortrait(); if (mapReady) renderSpots();
      noteCloudAhead(d.loser);
    }
    setCloudStatus('synced');
    if (d.push) flushCloud('force');
  }
  function signOutNow() {
    const done = () => { try { Cloud.signOut(); } catch (e) { } account = null; location.reload(); };
    flushCloud('force');
    const t0 = Date.now();
    (function wait() { if (cloudStatus !== 'pending' || Date.now() - t0 > 3000) done(); else setTimeout(wait, 150); })();
  }
  function applyTestHooks() {
    if (params.get('lvl')) {
      save.level = clamp(Number(params.get('lvl')), 1, 90);
      save.lastRewardedLevel = save.level;
    }
    if (params.get('bag') === '1') { save.droneBag = { owned: true, cap: D.BAG_LADDER[0].cap }; syncBagGear(save); }
    if (params.get('any') === '1') save.settings.anyDistance = true;
    if (params.get('bux')) save.bux = Number(params.get('bux'));
  }

  // ------------------------------------------------------------------ v0.7 starter picker
  const needsStarter = () => !save.starterPicked && !save.drones.some(d => d.starter && d.mon);
  function pickStarter(num) {
    const fresh = !hasProgress(save) && save.drones.length === 1 && save.drones[0].id === 'd-starter';
    const d = makeMonDrone(num, { id: 'd-starter-' + pad3(num), origin: 'Starter', sex: rand() < 0.5 ? 'm' : 'f', ivs: [10, 10, 10], caughtAt: Date.now(), caughtPlace: 'Starter hangar' });
    d.hp = 1e6; setDroneHp(d, 1e6);
    save.drones = save.drones.filter(x => !(x && x.id === 'd-starter' && !x.mon));   // t353u: never keep the legacy Loop-75 placeholder
    if (fresh || !save.drones.length) { save.drones = [d]; save.battleTeam = [d.id]; }
    else {
      save.drones.push(d);
      if (!Array.isArray(save.battleTeam)) save.battleTeam = [];
      save.battleTeam = save.battleTeam.filter(id => id !== 'd-starter');
      if (!save.battleTeam.length) save.battleTeam.push(d.id);
    }
    save.activeDroneId = d.id; save.starterPicked = true;
    markDex(num, true, false);
    persist(); updateHud(); drawHudPortrait();
    return d;
  }
  function openStarterPicker(onDone) {
    const starters = MON.filter(m => m.starter);
    let sel = null;
    const card = m => `<button class="sp-card" data-pick="${m.num}">
        ${monImg({ mon: m.num, sex: 'm', name: m.name }, 96)}
        <div style="min-width:0;"><div class="sp-name">${esc(m.name)} <span class="type-chip t-${m.type}">${m.icon} ${m.type}</span></div>
          <div class="sp-desc">${esc(m.desc)}</div>
          <div class="sp-moves">${m.moves.map(x => `<span class="${x.sig ? 'sig' : ''}" title="${esc(x.text)}">${x.sig ? '★ ' : ''}${esc(x.name)}${x.pow ? ' · ' + x.pow : ''}</span>`).join('')}</div>
          <div class="muted" style="font-size:9.5px;margin-top:3px;">Starter · evolutions coming later</div></div></button>`;
    const html = `<div class="sp-wrap" id="starter-picker">
        <div class="sp-title">Pick your starter whoop</div>
        <div class="sp-sub">Your first micro FPV partner. Choose one.</div>
        <div class="sp-cards">${starters.map(card).join('')}</div>
        <button class="btn-primary sp-go" id="sp-go" disabled>Choose a starter</button>
      </div>`;
    const el = openLayer(html, { locked: true, bags: false });
    el.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => {
      sel = Number(b.dataset.pick);
      el.querySelectorAll('[data-pick]').forEach(x => x.classList.toggle('sel', x === b));
      const m = monByNum(sel); const go = $('#sp-go', el); go.disabled = false; go.textContent = `I choose ${m.name}!`;
    });
    $('#sp-go', el).onclick = () => {
      if (!sel) return;
      const d = pickStarter(sel);
      closeTop();
      toast(`${d.name} joined your party!`, 'good');
      if (onDone) onDone(d);
    };
    return el;
  }
  function continueAfterWelcome() {
    if (needsStarter()) {
      const auto = Number(params.get('starter'));
      if (auto >= 1 && auto <= 3) {
        pickStarter(auto);
        setTimeout(() => maybePromptBeaconGift(), 250);
      } else {
        openStarterPicker(() => {
          if (!save.avatarSet) openCustomizer({ onboarding: true, onDone: () => maybePromptBeaconGift() });
          else maybePromptBeaconGift();
        });
      }
    } else if (!save.avatarSet && !params.get('shot') && !params.get('starter') && !params.get('fresh') && !params.get('seedlegacy') && !params.get('autologin')) {
      setTimeout(() => { if (!save.avatarSet && !stack.length) promptAvatarSetup(); else maybePromptBeaconGift(); }, 450);
    } else {
      setTimeout(() => maybePromptBeaconGift(), 350);
    }
  }
  function startGame() {
    hideBootSplash();
    gameStarted = true;
    achSchedule();
    try { startFriendsService(); } catch (e) { console.warn('friends start', e); }
    setTimeout(() => { try { enableFriendsBanners(); } catch (e) { } }, 500);
    if (window.WhoopSfx) window.WhoopSfx.init({ enabled: save.settings.sfx && params.get('nosfx') !== '1', volume: save.settings.sfxVol });
    startRadio();
    startCosmicPoll();
    if (save && save.resetNoticePending) justWipedForLaunch = true;
    const goWelcome = () => {
      if (needsWelcome()) openWelcome(() => continueAfterWelcome());
      else continueAfterWelcome();
    };
    const goNotes = () => {
      if (shouldShowLaunchPatchNotes()) openPatchNotes({ onClose: goWelcome });
      else goWelcome();
    };
    const goLaunch = () => {
      if (save && save.resetNoticePending) openResetNotice({ onClose: goNotes });
      else goNotes();
    };
    if (!maybePlaySpiritVideos(goLaunch)) goLaunch();   // Spirit news videos play first, then the normal launch pop-ups
    $('#hud').classList.remove('hidden');
    checkBeaconExpiry(); checkStickTimeExpiry(); setTimeout(() => checkGiftOrders(), 1500); updateHud(); updateBeaconHud(); updateStickHud(); refreshBagBar(); syncEnv();
    if (pos) onFirstFix(); else startLocation();
    if (testEventPreview() === 'xmasday') setTimeout(() => { try { xmasDayTick(); } catch (e) {} }, 700);
    if (!NATIVE && !navigator.onLine) setBanner('Whoop Scout needs internet');
    if (NATIVE && !window.Android.isOnline()) setBanner('Whoop Scout needs internet');
  }
  function boot() {
    // item bag icon
    $('#btn-itembag').innerHTML = `<svg width="26" height="26" viewBox="0 0 28 28" fill="none"><path d="M9 10V8a5 5 0 0 1 10 0v2" stroke="#1E293B" stroke-width="2.4" stroke-linecap="round"/><rect x="4.5" y="10" width="19" height="14" rx="5" fill="#F59E0B" stroke="#1E293B" stroke-width="2.2"/><path d="M4.5 14.5h19" stroke="#1E293B" stroke-width="2"/><rect x="11.5" y="13" width="5" height="4" rx="1.2" fill="#FEF3C7" stroke="#1E293B" stroke-width="1.6"/></svg>`;
    updateDroneBagAppearance();
    $('#btn-itembag').onclick = () => openItemBag(fight && !fight.over ? 'fight' : 'map');
    $('#btn-dronebag').onclick = () => openDroneBag();
    let ssOpenedAt = 0;
    const setScreensaver = (on) => {
      const ov = $('#screensaver');
      if (!ov) return;
      if (on) {
        ssOpenedAt = Date.now();
        ov.classList.remove('hidden');
        bumpCoverGen();
        if (NATIVE && window.Android.setScreensaver) window.Android.setScreensaver(true);
      } else {
        ov.classList.add('hidden');
        if (NATIVE && window.Android.setScreensaver) window.Android.setScreensaver(false);
        bumpCoverGen();
      }
    };
    const ssBtn = $('#btn-screensaver');
    if (ssBtn) ssBtn.onclick = () => setScreensaver(true);
    const ssOv = $('#screensaver');
    if (ssOv) {
      ssOv.addEventListener('click', () => { if (Date.now() - ssOpenedAt > 180) setScreensaver(false); });
      ssOv.addEventListener('dblclick', () => setScreensaver(false));
    }
    $('#btn-settings').onclick = () => openSettings();
    $('#hud-compass').onclick = () => {
      const c = $('#hud-compass');
      if (c && c.classList.contains('cw-still')) { openWeatherBoostPage(); return; }   // showing the weather icon: open the weather boost page
      if (map) { map.easeTo({ bearing: 0, duration: 400 }); cwMoving(); cwStopped(); }
    };
    if (E) E.attachCanvas($('#weather-canvas'));
    $('#hud-env').onclick = ev => { ev.stopPropagation(); envPopoverOpen = !envPopoverOpen; renderEnvPopover(); };
    document.addEventListener('click', ev => { if (envPopoverOpen && !ev.target.closest('#env-popover') && !ev.target.closest('#hud-env')) closeEnvPopover(); });
    cwInit();
    // idea 2: short press-down scale and a light click on HUD buttons
    (() => {
      const sel = '#hud-compass,#btn-itembag,#btn-dronebag,#btn-settings,#btn-pilot';
      const clear = () => document.querySelectorAll('.pv-press').forEach(e => e.classList.remove('pv-press'));
      document.addEventListener('pointerdown', ev => {
        const el = ev.target && ev.target.closest && ev.target.closest(sel);
        if (!el) return;
        el.classList.add('pv-press');
        playSfx('casinoTick');
      }, { capture: true, passive: true });
      document.addEventListener('pointerup', clear, { capture: true, passive: true });
      document.addEventListener('pointercancel', clear, { capture: true, passive: true });
    })();
    $('#btn-pilot').onclick = () => openPilot();
    const hdBtn = $('#hud-daily');
    if (hdBtn) hdBtn.onclick = ev => { if (ev) ev.stopPropagation(); if (!stack.length) openChallenges(); };
    const hb = $('#hud-beacon');
    if (hb) hb.onclick = () => {
      const rem = beaconRemainingMs();
      if (rem > 0) toast(`Beacon active: ${formatBeaconTimer(rem)} left (3× local spawns)`, 'good', 'beacon-status');
    };
    const hs = $('#hud-stick');
    if (hs) hs.onclick = () => {
      const rem = stickTimeRemainingMs();
      if (rem > 0) toast(`Stick Time active: ${formatBeaconTimer(rem)} left (2× XP)`, 'good', 'stick-status');
    };
    drawHudPortrait();

    window.addEventListener('online', () => setBanner(''));
    window.addEventListener('offline', () => setBanner('Whoop Scout needs internet'));
    // debug/test hooks for headless screenshots
    requestAnimationFrame(tick);
    // Sign-in is required. A remembered Firebase session skips straight to loading the pilot.
    const u = params.get('shot') === 'login' ? null : Cloud.user();
    if (u && u.uid) onSignedIn(u); else showLogin();
    if (params.get('shot')) setTimeout(runShot, Number(params.get('shotdelay') || 4500));
  }

  // Screenshot scenarios (headless Chromium with mocked GPS)
  window.__ws = { specialSpotKind, specialSpotFor, injectSpecialSpots, specialSpotDay, openExchange, openExchangeQty, exchangeSell, exchangePrice, applyExchanges, isExchangeId, openCasino, casinoSpin, casinoReveal, casinoAnnounce, casinoClaim, openCasinoBagFull, casinoRollDrone, casinoCanSpin, isCasinoId, applyCasino, get casinoUi() { return casinoUi; }, CASINO_COST, CASINO_PITY, casinoForce: (k) => { casinoForceNext = testHooksAllowed() ? (k || null) : null; return casinoForceNext; }, dcBribe, dcBribeUsed: () => dcBribeUsed(dcState()), droneGrade, dailyEnsure, dailyNote, dailyClaim, weeklyEnsure, weeklyClaim, wcWeekKey, wcNextMonday, wcPick, wcEligible, wcSyncBonus, powerHourNow, get weekly() { return wcState(); }, dailyRollEncounter, dailyStartEncounter, openChallenges, openRobotLadyCutscene, dailyRefreshUi, dcDayKey, dcNextMidnight, dcPick, dcPickMany, dcEligible, get daily() { return dcState(); }, testHooksAllowed, testEventPreview, setTestEventPreview, xmasFlipGyms, listedLeaders, allYearLeaders, leaderInSeason, xmasFlipWatch, xmasDayCtx, xmasDayWindow, xmasDayRollDrone, xmasDayTick, xmasDayTap, openXmasGift, maybePromptXmasGift, get xmasDayLightOn() { return !!xdLight; }, get xmasDayBusy() { return xdBusy; }, get markers() { return markers; }, camSky, skyVis, pitchForZoom, setCamZoom, heroZoomK, zoomInBoost, camZoomRange: { min: ZMIN, max: ZMAX, def: Z_DEFAULT }, monSrc, monSrcOf, monArtSrc, isXmasSpecies, xmasSpecies, setXmasRemote, xmasRemoteFlag, syncGoldenClass, goldenDayDecision, syncGen2Splash, gen2SplashDecision, liveLeaders, markDexXmas, dexXmasOf, xmasInWindow: window.wsXmasInWindow, ensureNearbyMerch, giftCardBlockReason, giftOrdersHtml, orderGiftCard, trustedNow, get giftMaxOrders() { return giftMaxOrders(); }, nightModeOn, setNightMode, openScienceWallPick, scienceWallConfirm, scienceWallTearDown, rollParkScienceDrop, get snowmen() { return snowmen; }, forceSnowmanNear() { snowForce = true; renderSnowmen(true); return snowmen.find(x => x.near) || null; }, computeSnowmen, snowmenForTile, snowWindow, snowmanReward, collectSnowman, interactSnowman, renderSnowmen, showSnowmanOrbs, showBuxOrb, xmasOn, xmasEventWeather, openRepairPopup, choosePilot, get save() { return save; }, achBanner, get achOpenPending() { return !!achOpenPending; }, get fightRef() { return fight; }, DEX_LIST, dexNoOf, dexStateOf, markDexEvo, spotVisibleSpawns, wildEvoRoll, wildEvoOdds, computeSpawns, renderSpawns, parkDuelPick, pilotSignature, openLeaders, normalizeSave, rollRobotLady, markLeaderMet: id => markLeaderMet(D.LEADERS.find(l => l.id === id)), leaderMet: id => leaderMet(D.LEADERS.find(l => l.id === id) || {}), get robotLady() { return robotLady; }, forceRobotLady() { robotLadyForce = true; spawnBucket = null; renderSpawns(); return robotLady; }, robotLadyXp, interactRobotLady, powerUpStatus, powerUpDrone, droneLevel, droneSoftCap, powerUpCost, migrateDroneLevels, evolveStatus, evolveDrone, playEvolution, evoMove, speciesLabel, droneStats, winFight, achCheck, achStat, openAchievements, noteEvolution, get achBanners() { return { queue: achQueue.slice(), showing: achShowing, log: achShownLog.slice() }; }, openBando, searchBando, bandoWindow, bandoSearchedNow, bandoLoot, isBandoId, karenFx, decorateSpot, updateHud, formatCooldownPill, gymCooldownLeftMs, storeProfile, generatedTileSpots, resolveTileSpots, storeDayId, isMerchId, applyDailyMerch, closeTop, get spots() { return spots; }, get spawns() { return spawns; }, gainXp, awardItems, openPilot, openRepairHub, openWardrobe, closeAll, pilotDisplayName, sanitizePilotName, get propFling() { return propFling; }, openShop, openPropStop, openBattleGround, openGym, openItemBag, itemUsableState, updateFightUi, openDroneBag, openDroneDetail, openJournal, openSettings, sortDrones, finishSpots, refreshDroneViews, applyRepair, get fight() { return fight; }, get map() { return map; }, xpNeed, parseOverpass, shopInventory, rollPropStopHaul, onLocation, flick, onCmd, chooseMove, doAttack, floatItem, openAfterFight, advanceBossEnemy, get env() { return currentEnvState(); }, getSpawnContext, computeSpawns, spawnWeight, monWorldWeight, monMinLvl, spotTileOf, refreshSpots, syncEnv, refreshWeather, getOverlaySnapshot: () => E && E.getOverlaySnapshot(), setDemoEnv: (t, w) => { urlDemoTime = null; urlDemoWeather = null; if (t) save.settings.demoTime = t; if (w) save.settings.demoWeather = w; persist(); const st = syncEnv(true); renderSpawns(); return st; }, computeSolar: E && E.computeSolar, mapWeatherCode: E && E.mapWeatherCode,


    // v0.7 hooks
    MON: MON_ALL, MON_POOL: MON, regionRareSwap, regionCountryNow, REGION_DRONE_OF, isRegionSpecies, grantBandoDrone, monSrc, movesFor, makeMonDrone, pickStarter, openStarterPicker, needsStarter, startWildFight, shinyOdds, playShinyIntro, enemyTurn, applyMove, afterPlayerAction,
    forceShiny: (on = true) => { forceShinyNext = !!on; return forceShinyNext; }, sanitizeIncomingDrone, deliverGiftOrder, goldenDayCtx, goldenRoll, goldenRollKey, goldenOdds, powerHourCtx, powerHourLive, powerHourPick, powerHourPool, powerHourPartsMult, powerHourFeaturedMon, powerHourTick, powerHourBannerText, isoWeekOf, goldPrepare, goldUrlOf, playGoldenIntro, localDayCtx, forceGolden: (on = true) => { forceGoldenNext = !!on; return forceGoldenNext; }, get goldCacheSize() { return Object.keys(goldCache).length; }, get goldFailCount() { return Object.keys(goldFail).length; }, get shinyIntro() { return shinyIntroEl; }, get radio() { return window.WhoopRadio; }, get sfx() { return window.WhoopSfx; }, wildRewards, updateSpawnScales, isNaturalShiny, swapDroneIntoFight, spotVisibleSpawns, openDexEntry, renderSpawns,
    // v0.9.2 hooks
    awardWalkDistance, partsCount, addSpeciesParts, partsColorFor, bagTierFor, syncBagGear, normalizeSave, drawHudPortrait, gymLeaderFor, gymCooldownLeftMs, localDateKey, gymSlotOf, gymNaturalLeader, gymRespawnAt, bossGroupOf, canTearDownDrone, openDexUnlockReveal, renderSpots, get markers() { return markers; }, pruneTileCache, get tileCachePruneResult() { return tileCachePruneResult; },
    // v0.9.3 hooks
    teamDrones, isOnTeam, toggleTeamMember, canFight, circleOverlapArea, evalTimingOverlap, accZoneScale, timingDebuffShrink, timingZoneScale, timingFullDist, ACC_RING, timingPatternForMove, timingPosAt, TIMING_CFG, openAttackTiming, openCustomizer, promptAvatarSetup,
    isMetricUnits, fmtDist, fmtSpeedKmh, fmtTempC, fmtWeightG, fmtSizeMm, droneSpecs, WALK_MILESTONE_M, WALK_PART_MILE_M,
    get displayPos() { return displayPos; }, get heroState() { return lastHeroState; }, get heroMode() { return '2d'; }, get orbitState() { return { smoothedRelDeg, yawRad: null, paused: false }; }, get pickLoserLine() { return pickLoserLine; }, isClothOwned, buildBossSquad, pickEnemyMove, vibrateShort, get vibrateCount() { return vibrateCount; }, get shownBearing() { return shownBearing; }, isSpawnDetected, activeDetectBearing, get smoothedSpeed() { return smoothedSpeed; }, get walkAnchor() { return walkAnchor; }, updateMapPerspective, rollSpinCount,
    openBeaconGift, maybePromptBeaconGift, openWelcome, grantBeginnerBundle, needsWelcome, openPatchNotes, maybePromptPatchNotes, patchNotesPending, openResetNotice, currentResetEpoch, saveNeedsReset, applyResetIfNeeded, epochOf, RESET_BACKUP_KEY, get APP_VERSION() { return APP_VERSION; }, orderGiftCard, checkGiftOrders, giftDebugFastForward, giftRollDrone, giftOrdersHtml, openGiftCardDialog, openGiftArrival, rollParkGiftDrop, formatHMS, get giftArrivalOpen() { return !!(giftArrivalEl && giftArrivalEl.isConnected); }, activateStickTime, stickTimeRemainingMs, isStickTimeActive, checkStickTimeExpiry, updateStickHud, boostXp, openStickTimeDialog, rollParkStickDrop, activateBeacon, beaconRemainingMs, isBeaconActive, checkBeaconExpiry, updateBeaconHud, formatBeaconTimer, rollParkBeaconDrop,
    BEACON_DROP_RATE: D.BEACON_DROP_RATE, BEACON_DURATION_MS: D.BEACON_DURATION_MS,
    get beaconAnchor() { return beaconAnchor; },
    bagTierConfigFor, mapCapToNearestTier, openBagUpgrades, purchaseNextBagTier, nextBag,
    openLevelRewardsPopup, closeLevelRewardsPopup, computePoiSpawns, computeBeaconSpawns, beaconWaveNow, BEACON_WAVE_MS, BEACON_WAVES_PER_CYCLE, get beaconBatches() { return beaconBatches; }, isDroneLocked, setDroneLocked, tearDownBlockReason, setGymSpinBtn,
    openFriends, openFriendCharacter, friendLookOf, friendLookPayload, openAddFriend, startFriendsService, enableFriendsBanners, openIncomingOffer,
    get friendsSnap() { return friendsSnap; },
    get friendsApi() { return friendsApi; },
    friendsPending, friendsPendingCount, friendsBtnSub, friendsListsLoaded, friendsIsLoading,
    friendsInjectRequest: (opts) => friendsApi && friendsApi.injectRequest && friendsApi.injectRequest(opts),
    friendsInjectTradeRequest: (opts) => friendsApi && friendsApi.injectTradeRequest && friendsApi.injectTradeRequest(opts),
    friendsInjectCompletedResult: (opts) => friendsApi && friendsApi.injectCompletedResult && friendsApi.injectCompletedResult(opts),
    applyCompletedTrade, confirmCompletedTrade, showTradeComplete, rememberOutgoingOffer,
    get tradeCompleteQueue() { return tradeCompleteQueue.slice(); },
    get tradeCompleteShowing() { return tradeCompleteShowing; },
    openTradePicker, openTradeConfirm, isDronePendingTrade, pendingTradeDroneIds, noticeDeclinedTrades, toggleTeamMember, tradeLabel, tradeBlockReason, canTradeDrone, tradeBlockNote, isMythicDrone, tradingConfig,
    simulatePeerAccept: (tradeId, drone) => friendsApi && friendsApi.simulatePeerAccept && friendsApi.simulatePeerAccept(tradeId, drone, (save && save.drones) || []),
    STOP_LOOK, STOP_LOOK_DEFAULT };
  Object.assign(window.__ws, { openFriendBattle, friendBattleSquad, friendBattleDrone, friendBattleLevel, friendBattleRewards, battleTeamSnapshot, maybeSyncBattleTeam, receiveBattleResults, battleCooldownLeftMs, friendBattleSupported, openFriendsScreen: o => openFriends(o) });
  Object.defineProperty(window.__ws, 'friendTeamIds', { get() { return friendTeamIds ? friendTeamIds.slice() : null; } });

  if (typeof window.wsTrustedNow !== 'function') window.wsTrustedNow = () => trustedNow();
  // NWC-EVENT (REMOVE-CLAUSE: hands the game API to nwc.js, incl. the openRepairHub/isDronePendingTrade hooks added for the raid)
  if (window.NWC && NWC.attach) NWC.attach({
    testHooksAllowed, trustedNow, toast, persist, openLayer, closeTop, closeAll,
    getPos: () => pos, getSave: () => save, distM, hash32,
    makeMonDrone, markDex, refreshDroneViews, refreshSpots, renderSpawns, renderSpots,
    droneArt, droneStats, movesFor, pilotDisplayName, isClothOwned, drawHudPortrait: typeof drawHudPortrait === 'function' ? drawHudPortrait : null,
    account: () => account,
    clockTrusted: () => !CLOCK_GUARD || (typeof serverClockOffset === 'function' && serverClockOffset() != null),
    formatCooldownPill, gymCooldownLeftMs, updateGymMarkerPills,
    timingPosAt, evalTimingOverlap, timingPatternForMove, TIMING_CFG,
    playSfx, attachShinyTwinkles,
    openRepairHub, isDronePendingTrade,
    openItemBag   // NWC-EVENT (REMOVE-CLAUSE: pt699u raid-lobby Item bag button)
  });
  // Permanent spots / store rotation test hooks (smoke_permanent_spots).
  window.__ws.spotReg = {
    REG_KEY, REG_BANDO_KEY, regOff, regPack, regUnpack, regNormalize, regMerge, regSame, regLoadLocal, regSaveLocal, regResolve,
    regTempTile, regNoteBandos, regSyncTile, regSyncNearby, regRemoteGet, overpassTile, fetchTileSpots, loadCachedTile,
    buildTileUnion, relabelShopsForStoreDay, renderSpots, storeKindFor, storeRotation, storeLabelOf, isRotatedStoreKind,
    parseOverpassElements, tileKey, tileBounds, isGymTile, enforceGymSpacing, applyExchanges,
    get state() { return { offUntil: regRemoteOffUntil, reason: regRemoteReason, sync: Object.fromEntries(regSyncState), mem: regMem.size, bandoIdx: regLoadBandoIdx() }; },
    get friendsApi() { return friendsApi; },
    get appliedStoreDay() { return appliedStoreDay; },
    reset() { regMem.clear(); regSyncState.clear(); regBandoIdx = null; regRemoteOffUntil = 0; regRemoteReason = ''; }
  };


  // ------------------------------------------------------------------ Robot Lady tutorial (pt724u)
  // Brief interactive tour narrated by Robot Lady. New pilots get it once, right after the welcome/Beginner Bundle and the
  // starter + look setup. Skip is on every step; Settings has a Replay button. save.tutorial: '' (never) | 'pending' | 'done' | 'skipped'.
  // Every step points at a real piece of UI (spotlight ring) and moves on with a tap. Nothing here changes game state except save.tutorial.
  let tutorialEl = null, tutorialStep = 0, tutorialTimer = 0, tutorialOpenedPilot = null, tutorialAt = 0, tutorialSteps = [], tutorialQueued = false, tutorialScrolled = -1;
  const TUT_ART = 'img/tutorial/robot_lady_tut_';
  const TUT_POSES = ['greet', 'point', 'excited', 'think', 'thumbsup', 'mystery'];
  // How many challenges a day Robot Lady hands out (follows the Challenges code, so the line is always true).
  const tutChallengesPerDay = () => (typeof DC_PER_DAY === 'number' && DC_PER_DAY > 0 ? DC_PER_DAY : 1);
  function tutVisible(el, strict) {
    if (!el || !el.isConnected) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return null;
    const vw = innerWidth, vh = innerHeight;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const m = strict ? 70 : 6;   // map markers must be clear of the HUD edges; fixed HUD buttons only need to be on screen
    if (cx < 8 || cx > vw - 8 || cy < m || cy > vh - m) return null;
    return r;
  }
  // First on-screen element that matches (map markers come and go, so these steps fall back to a plain dim when none is in view).
  const tutFirst = (sel, inner) => () => {
    const hero = tutVisible(document.getElementById('hero'));
    const hx = hero ? hero.left + hero.width / 2 : innerWidth / 2, hy = hero ? hero.top + hero.height / 2 : innerHeight / 2;
    let best = null, bd = 1e9;
    for (const m of document.querySelectorAll(sel)) {
      if (m.style.display === 'none') continue;
      const el = (inner && m.querySelector(inner)) || m;
      const r = tutVisible(el, true);
      if (!r) continue;
      const d = Math.hypot(r.left + r.width / 2 - hx, r.top + r.height / 2 - hy);
      if (d < bd) { bd = d; best = el; }
    }
    return best;
  };
  const tutById = (...ids) => () => {
    for (const id of ids) { const el = document.getElementById(id); if (tutVisible(el)) return el; }
    for (const id of ids) { const el = document.getElementById(id); const r = el && el.isConnected ? el.getBoundingClientRect() : null; if (r && r.width > 4 && r.height > 4) return el; }   // laid out but scrolled off (Pilot screen on a short phone)
    return null;
  };
  function tutBuildSteps() {
    const reach = fmtDist(D.REACH_M);
    const per = tutChallengesPerDay();
    const xp = fmt(Number((D.DAILY_CHALLENGES || {}).xp) || 1000);
    return [
      { pose: 'greet', text: "Hey, pilot! Glad you showed up. I'm Robot Lady, and I'll give you the quick tour. Tap Skip anytime if you'd rather fly solo. You can replay this from Settings." },
      { pose: 'point', target: tutById('hero'), round: true, text: "This is your real neighborhood. Walk around and wild whoops pop up on the map. Get within " + reach + " and tap one to meet it." },
      { pose: 'point', target: tutFirst('.whoop-marker', '.wm-img'), text: "Tap a wild whoop to start a battle. Pick a move, then tap when the timing is right. Nail it for a PERFECT hit, worth 1.5x damage." },
      { pose: 'excited', text: "Keep winning and your Streak Heat flame meter climbs. 3 wins in a row earns a Prop Set, and 5 earns a LiPo. Hit 10 and you're on Hot Props!" },
      { pose: 'thumbsup', text: "Beat a wild whoop and its pilot may offer you the drone. Tap Buy and spend $H to add it to your Drone Bag. Your Beginner Bag lets you start buying right away." },
      { pose: 'point', screen: 'pilot', target: tutById('pl-journal'), text: "Every whoop you spot or catch goes in your dex, inside the Journal on your Pilot screen. Spot one on the map to reveal its silhouette, then catch it to fill in the real thing." },
      { pose: 'point', target: tutById('btn-dronebag'), round: true, text: "Your Battle Team holds up to 3 drones. Open your Drone Bag to pick your favorites and keep them repaired." },
      { pose: 'point', text: "Mid-fight, tap SWAP on your turn to tag in another healthy drone from your Battle Team." },
      { pose: 'greet', target: tutFirst('.spot-marker.kind-battle', 'canvas'), text: "Community Fields are Battle Grounds where you can fight a local pilot for free." },
      { pose: 'excited', screen: 'pilot', target: tutById('pl-leaders'), text: "Community Gyms are home to the FPV Gym Bosses. A boss fight costs 3 Prop Sets, and leaders rotate every 2 hours. Beat one to earn their badge and unlock their outfit!" },
      { pose: 'mystery', text: "Psst... one boss on the Gym Bosses list is only a silhouette. Who could that be? You'll have to face him to find out. Some say he's a long lost Infinity Loops member." },
      { pose: 'think', target: tutFirst('.spot-marker.kind-bando', 'canvas'), text: "Search a Bando for loot, but watch out! Sometimes a hostile drone wakes up and ambushes you. Beat it to keep the loot, and you might score a bonus find." },
      { pose: 'point', target: tutById('btn-itembag'), round: true, text: "Swipe the prop at a Prop-Stop to flick out items for your Item Bag. Clothing stores sell outfits and Drone Bag upgrades for $H, and walking earns XP and Parts too." },
      { pose: 'excited', target: tutById('hud-stick', 'btn-itembag'), round: true, text: "Stick Time is a rare find. Use it and it doubles all XP you earn for 30 minutes. Use another while it's running and you get 30 more." },
      { pose: 'greet', target: tutById('hud-daily'), round: true, text: "Tap my face for your Challenges. You get " + (per > 1 ? per + ' new ones' : 'a new one') + " every day, and they reset at midnight. Finish one for " + xp + " XP plus items or a special drone encounter." },
      { pose: 'thumbsup', screen: 'pilot', target: tutById('pl-ach'), text: "Achievements track your big moments and pay out XP and items. Find them on your Pilot screen." },
      { pose: 'thumbsup', target: tutById('btn-settings'), round: true, last: true, text: "That's the tour! You can replay it anytime from Settings. It's dangerous to go alone!! Taka taka take this!" }
    ];
  }
  function tutClosePilot() {
    const el = tutorialOpenedPilot;
    tutorialOpenedPilot = null;
    if (el && el.isConnected) closeLayerEl(el);
  }
  function tutLayout() {
    const el = tutorialEl; if (!el) return;
    const st = tutorialSteps[tutorialStep]; if (!st) return;
    const spot = $('.tut-spot', el), dim = $('.tut-dim', el);
    const tgt = st.target ? st.target() : null;
    let r = tgt ? tutVisible(tgt) : null;
    // A Pilot-screen button that sits below the fold: scroll it into view once (the list scrolls on short phones).
    if (!r && tgt && st.screen && tutorialScrolled !== tutorialStep && tgt.isConnected) {
      tutorialScrolled = tutorialStep;
      try { tgt.scrollIntoView({ block: 'center' }); } catch (e) { }
      r = tutVisible(tgt);
    }
    let top = false;
    if (r) {
      const pad = st.round ? 7 : 6;
      spot.hidden = false;
      spot.style.left = (r.left - pad) + 'px'; spot.style.top = (r.top - pad) + 'px';
      spot.style.width = (r.width + pad * 2) + 'px'; spot.style.height = (r.height + pad * 2) + 'px';
      spot.style.borderRadius = st.round ? '50%' : '16px';
      top = (r.top + r.height / 2) > innerHeight * 0.5;
    } else spot.hidden = true;
    dim.classList.toggle('off', !!r);
    el.classList.toggle('at-top', top);
    el.dataset.target = r ? '1' : '0';
  }
  function tutRender() {
    const el = tutorialEl; if (!el) return;
    const st = tutorialSteps[tutorialStep]; if (!st) return;
    // Pilot-screen steps open the real Pilot screen (and close it again when the tour moves on).
    if (st.screen === 'pilot') {
      if (!(tutorialOpenedPilot && tutorialOpenedPilot.isConnected)) {
        closeAll();
        openPilot();
        tutorialOpenedPilot = stack.length ? stack[stack.length - 1].el : null;
      }
    } else if (tutorialOpenedPilot) tutClosePilot();
    const lady = $('.tut-lady', el);
    lady.classList.remove('pop'); void lady.offsetWidth;
    lady.src = TUT_ART + st.pose + '.webp';
    lady.classList.add('pop');
    $('.tut-line', el).textContent = st.text;
    $('.tut-bar-fill', el).style.width = Math.round(100 * (tutorialStep + 1) / tutorialSteps.length) + '%';
    const nx = $('.tut-next', el);
    nx.textContent = st.last ? "Let's go!" : 'Next';
    nx.classList.toggle('go', !!st.last);
    el.dataset.step = String(tutorialStep);
    el.dataset.pose = st.pose;
    tutLayout();
    setTimeout(tutLayout, 260); setTimeout(tutLayout, 700);   // the Pilot screen fades in; re-aim once it has settled
  }
  function tutAdvance() {
    if (!tutorialEl || performance.now() - tutorialAt < 260) return;
    tutorialAt = performance.now();
    if (tutorialStep >= tutorialSteps.length - 1) { endTutorial('done'); return; }
    tutorialStep++;
    tutRender();
  }
  function endTutorial(state) {
    if (!tutorialEl) return false;
    clearInterval(tutorialTimer); tutorialTimer = 0;
    tutorialEl.remove(); tutorialEl = null;
    tutClosePilot();
    if (save) { save.tutorial = state === 'done' ? 'done' : 'skipped'; persist(); }
    return true;
  }
  function startTutorial() {
    if (!save || tutorialEl) return false;
    closeAll();
    tutorialSteps = tutBuildSteps();
    tutorialStep = 0; tutorialScrolled = -1; tutorialAt = performance.now();
    TUT_POSES.forEach(p => { const im = new Image(); im.src = TUT_ART + p + '.webp'; });
    const el = document.createElement('div');
    el.id = 'tut'; el.className = 'tut';
    el.innerHTML = '<div class="tut-dim"></div><div class="tut-spot" hidden></div>'
      + '<div class="tut-stage"><img class="tut-lady" alt="Robot Lady" draggable="false">'
      + '<div class="tut-card"><button type="button" class="tut-skip" id="tut-skip">Skip</button>'
      + '<div class="wl-who">ROBOT LADY</div><div class="tut-line"></div>'
      + '<div class="tut-foot"><div class="tut-bar"><div class="tut-bar-fill"></div></div><button type="button" class="tut-next" id="tut-next">Next</button></div></div></div>';
    document.getElementById('app').appendChild(el);
    tutorialEl = el;
    el.addEventListener('click', e => { if (e.target.closest('#tut-skip')) return; tutAdvance(); });
    $('#tut-skip', el).addEventListener('click', e => { e.stopPropagation(); endTutorial('skipped'); });
    tutorialTimer = setInterval(tutLayout, 150);
    tutRender();
    return true;
  }
  // Auto-start for brand-new pilots (save.tutorial === 'pending'), once nothing else is on screen.
  function maybeStartTutorial(tries = 0) {
    if (!save || save.tutorial !== 'pending' || tutorialEl || !gameStarted) return false;
    if (tutorialQueued && tries === 0) return false;
    if (stack.length || (fight && !fight.over) || needsStarter()) {
      if (tries < 40) { tutorialQueued = true; setTimeout(() => { tutorialQueued = false; maybeStartTutorial(tries + 1); }, 1500); }
      return false;
    }
    tutorialQueued = true;
    setTimeout(() => {
      tutorialQueued = false;
      if (save && save.tutorial === 'pending' && !tutorialEl && !stack.length && !(fight && !fight.over)) startTutorial();
      else maybeStartTutorial(tries + 1);
    }, 700);
    return true;
  }


  // ------------------------------------------------------------------ Cosmic Invasion intro (Gen 2 cutscene)
  // Plays once per pilot: save.cosmicIntroSeen. The flag is saved BEFORE the scene starts, so a crash or force-close mid-scene can never loop it.
  // Waits until nothing else is on screen (welcome, patch notes, Beacon gift, starter/look setup, Robot Lady's tour, fights, popups), then covers
  // the game in a locked layer: no close button, Back does nothing. The only failsafe is the stuck-scene watchdog inside cutscene_cosmic.js (it never closes
  // the scene while a dialog waits for a tap). Pauses while the app is in the background.
  // Test builds only: ?cosmicintro=1 lets it run in tests that suppress popups; ?cosmicspeed=N plays faster; ?cosmicfs=MS shortens the watchdog's stuck time.
  let cosmicEl = null, cosmicHandle = null, cosmicIdle = 0, cosmicPollTimer = 0;
  function cosmicBlocked() {
    if (!save || !gameStarted || !window.WhoopCosmic || cosmicEl) return true;
    if (save.cosmicIntroSeen) return true;
    if (!gen2LiveState) return true;                                                     // GEN2-LOCK: only once Gen 2 is live
    const suppressed = params.get('shot') || params.get('starter') || params.get('fresh') || params.get('seedlegacy') || params.get('autologin');
    if (suppressed && !(params.get('cosmicintro') === '1' && testHooksAllowed())) return true;
    if (document.visibilityState === 'hidden' || !mapReady) return true;
    if (stack.length || (fight && !fight.over) || needsStarter()) return true;
    if (!suppressed && !save.welcomed && !save.beginnerBundleClaimed) return true;      // welcome screen still to come
    if (tutorialEl || tutorialQueued || save.tutorial === 'pending') return true;      // new pilots: after Robot Lady's tour
    if (levelUpShowing || levelQueue.length || achShowing || achQueue.length || shinyIntroEl || goldIntroBusy || xdBusy || giftArrivalEl) return true;
    if (document.getElementById('levelup-rewards') || document.getElementById('dex-reveal') || document.getElementById('shiny-intro') || document.getElementById('encounter-intro')) return true;
    return false;
  }
  // Called once a second. Needs 2 quiet checks in a row so it never slips into the short gap between two popups.
  function maybePlayCosmicIntro() {
    if (cosmicBlocked()) { cosmicIdle = 0; return false; }
    if (++cosmicIdle < 2) return false;
    cosmicIdle = 0;
    return openCosmicIntro();
  }
  function cosmicPause() {
    if (!cosmicEl) return;
    if (cosmicHandle) cosmicHandle.pause();
  }
  function cosmicResume() {
    if (!cosmicEl) return;
    if (cosmicHandle) cosmicHandle.resume();
  }
  function endCosmicIntro() {
    const el = cosmicEl; if (!el) return false;
    cosmicEl = null;
    const h = cosmicHandle; cosmicHandle = null;
    try { if (h) h.destroy(); } catch (e) { /* ignore */ }
    closeLayerEl(el);
    return true;
  }
  function openCosmicIntro() {
    if (!save || cosmicEl || !window.WhoopCosmic) return false;
    save.cosmicIntroSeen = true; persist(); persistLocal();             // flag first: even a crash right now can't replay it
    const el = openLayer('<div class="cc-root"></div>', { locked: true, onClose: () => { if (cosmicEl === el) { cosmicEl = null; try { if (cosmicHandle) cosmicHandle.destroy(); } catch (e) { } cosmicHandle = null; } } });
    el.classList.add('cc-layer');
    cosmicEl = el;
    const testMs = testHooksAllowed() ? Number(params.get('cosmicfs')) : 0;
    try {
      const sp = testHooksAllowed() ? Number(params.get('cosmicspeed')) : 0;
      cosmicHandle = window.WhoopCosmic.play({ root: el.querySelector('.cc-root'), speed: sp > 0 ? sp : 1, stuckMs: testMs > 0 ? testMs : 0, onDone: () => endCosmicIntro() });
    } catch (e) { console.warn('cosmic intro', e); endCosmicIntro(); return false; }
    return true;
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') cosmicPause(); else cosmicResume(); });
  function startCosmicPoll() { if (!cosmicPollTimer) cosmicPollTimer = setInterval(() => { try { maybePlayCosmicIntro(); } catch (e) { console.warn('cosmic poll', e); } }, 1000); }

  // t342u: first-run Robot Lady welcome + Beginner Bundle (once). ?welcome=1 forces the screen for tests.
  function beginnerBundleItems() {
    return Object.assign({}, (D.BEGINNER_BUNDLE && D.BEGINNER_BUNDLE.items) || { lipo: 1, glue: 2, iron: 1, beacon: 1 });
  }
  function needsWelcome() {
    if (!save) return false;
    if (params.get('welcome') === '1') return true;
    const suppressed = params.get('shot') || params.get('starter') || params.get('fresh') || params.get('seedlegacy') || params.get('autologin');
    if (suppressed) return false;
    return !save.welcomed && !save.beginnerBundleClaimed;
  }
  function grantBeginnerBundle() {
    if (!save || save.beginnerBundleClaimed) return false;
    const bag = D.BEGINNER_BAG || { cap: 70, name: 'Beginner Bag' };
    save.droneBag = save.droneBag || { owned: false, cap: 0 };
    if (!save.droneBag.owned) {
      save.droneBag.owned = true;
      save.droneBag.cap = bag.cap;
    } else {
      save.droneBag.cap = Math.max(Number(save.droneBag.cap) || 0, bag.cap);
    }
    save.bagPlus20T324 = true;
    save.bagPlus50 = true;
    syncBagGear(save);
    addItems(beginnerBundleItems());
    save.beginnerBundleClaimed = true;
    save.welcomed = true;
    // They already received a Beacon in the bundle, so skip the follow-up Heads gift.
    save.beaconGiftClaimed = true;
    if (!save.tutorial) save.tutorial = 'pending';   // pt724u: Robot Lady's tour runs once after onboarding
    persist();
    updateHud();
    refreshBagBar();
    if (typeof updateDroneBagAppearance === 'function') updateDroneBagAppearance();
    return true;
  }
  function welcomeLootHtml() {
    const bag = D.BEGINNER_BAG || { cap: 70, name: 'Beginner Bag', packColor: '#94A3B8', packAccent: '#E2E8F0', fx: 'solid' };
    const items = beginnerBundleItems();
    const rows = [
      { icon: iconCanvas('dronebag', bag.packColor || '#94A3B8', bag.packAccent || '#E2E8F0', 34, bag.fx || ''), name: bag.name || 'Beginner Bag', qty: bag.cap + ' slots' }
    ];
    for (const [k, q] of Object.entries(items)) {
      const it = D.ITEMS[k];
      if (!it || !q) continue;
      rows.push({ icon: itemIcon(k, 34), name: it.name, qty: '×' + q });
    }
    return rows.map(r => `<div class="wl-loot-row">${r.icon}<div class="grow"><div class="wl-loot-name">${esc(r.name)}</div></div><div class="wl-loot-qty">${esc(String(r.qty))}</div></div>`).join('');
  }
  function renderWelcomeReceipt(el, onDone) {
    const host = el.querySelector('.gscreen') || el;
    host.innerHTML = `<div class="wl-wrap" id="welcome-bundle">
        <div class="wl-badge">Beginner Bundle</div>
        <div class="wl-title">All yours!</div>
        <div class="clerk-card rl-card"><img class="rl-portrait" src="img/npc/robot_lady_a_portrait.webp" alt="Robot Lady" draggable="false">
          <div class="speech-bubble"><div class="wl-who">ROBOT LADY</div>
          <div class="rl-line">"It's dangerous to go alone!! Taka taka take this!"</div></div></div>
        <div class="wl-loot">${welcomeLootHtml()}</div>
        <button class="btn-primary wl-claim" id="wl-continue">Let's go!</button>
      </div>`;
    hydrate(host);
    const go = $('#wl-continue', el);
    if (go) go.onclick = () => { closeTop(); if (onDone) onDone(); };
  }
  function openWelcome(onDone) {
    const already = !!save.beginnerBundleClaimed;
    const html = already
      ? `<div class="wl-wrap" id="welcome-screen"></div>`
      : `<div class="wl-wrap" id="welcome-screen">
        <div class="wl-badge">New Pilot</div>
        <div class="wl-title">Welcome to Whoop Scout</div>
        <div class="wl-stage"><img class="wl-lady" src="img/npc/robot_lady_a.webp" alt="Robot Lady" draggable="false"></div>
        <div class="clerk-card rl-card"><img class="rl-portrait" src="img/npc/robot_lady_a_portrait.webp" alt="Robot Lady" draggable="false">
          <div class="speech-bubble"><div class="wl-who">ROBOT LADY</div>
          <div class="rl-line">"Hey, pilot! Glad you showed up. Here's the short version:"</div></div></div>
        <div class="wl-lines">
          <div class="wl-line">Walk with your micro whoop and catch wild drones on the map.</div>
          <div class="wl-line">Battle other pilots, spin Prop-Stops, and take on gym bosses.</div>
          <div class="wl-line">Collect Parts as you walk, then evolve your favorite whoops.</div>
        </div>
        <button class="btn-primary wl-claim" id="wl-claim">🎁 Claim Beginner Bundle</button>
      </div>`;
    const el = openLayer(html, { locked: true, bags: false });
    if (already) {
      renderWelcomeReceipt(el, onDone);
      return el;
    }
    const btn = $('#wl-claim', el);
    if (btn) btn.onclick = () => {
      if (btn.disabled) return;
      btn.disabled = true;
      grantBeginnerBundle();
      playSfx && playSfx('super');
      renderWelcomeReceipt(el, onDone);
    };
    return el;
  }
  function openBeaconGift() {
    const html = `<div class="bgift-wrap" id="beacon-gift-screen">
      <div class="bgift-badge">Free Update Gift</div>
      <div class="bgift-title">Heads brought you a Beacon!</div>
      <div class="bgift-stage">
        <div class="bgift-glow"></div>
        <img class="bgift-heads" src="img/bosses/heads-beacon-gift.webp" alt="Heads offering a glowing Beacon" draggable="false" />
      </div>
      <div class="bgift-card">
        <div class="bgift-point"><span>⚡</span><span><b>30-min boost:</b> Attracts <b>3× more drones</b> within and around your circle, following you as you move.</span></div>
        <div class="bgift-point"><span>📡</span><span><b>Local to you:</b> Your buddy drone only boosts your own spawns — other players aren’t affected.</span></div>
        <div class="bgift-point"><span>🏆</span><span><b>Rare field drops:</b> More Beacons can rarely drop from winning <b>Community Field</b> battles.</span></div>
      </div>
      <button class="bgift-claim" id="bgift-claim"><img src="img/items/beacon.webp" alt="" /><span>Claim Free Beacon (+1)</span></button>
    </div>`;
    const el = openLayer(html, { locked: true, bags: false });
    $('#bgift-claim', el).onclick = () => {
      if (save.beaconGiftClaimed) { closeTop(); return; }
      save.beaconGiftClaimed = true;
      awardItems({ beacon: 1 });
      playSfx('super');
      closeTop();
      toast('Claimed +1 Beacon! Open your Item Bag to use it.', 'good', 'beacon-gift-claimed');
      setTimeout(() => maybePromptXmasGift(), 400);
    };
    return el;
  }
  function patchNotesPending() {
    const N = D.PATCH_NOTES;
    return !!(N && save && save.lastSeenVersion !== APP_VERSION);
  }
  function shouldShowLaunchPatchNotes() {
    if (!gameStarted || !save || !patchNotesPending()) return false;
    // After the 1.0.0 wipe, the patch-notes popup is the main first-launch screen,
    // even in autologin / starter smoke boots (unless ?shot= is on).
    if (justWipedForLaunch) return params.get('shot') !== '1';
    const suppressed = params.get('shot') || params.get('starter') || params.get('fresh') || params.get('seedlegacy') || params.get('autologin');
    if (suppressed && params.get('patchnotes') !== '1') return false;
    return true;
  }
  function openResetNotice(opts = {}) {
    const html = `<div class="rn-wrap" id="reset-notice">
      <div class="rn-card">
        <div class="rn-badge">Whoop Scout 1.0</div>
        <div class="rn-title">Welcome to Whoop Scout 1.0!</div>
        <div class="rn-body">Your character has been reset for the new version.</div>
        <button class="btn-primary" id="rn-ok">Continue</button>
      </div>
    </div>`;
    const clear = () => { if (save && save.resetNoticePending) { save.resetNoticePending = false; persist(); } };
    const el = openLayer(html, { bags: false, onClose: () => { clear(); if (opts.onClose) opts.onClose(); } });
    const host = el && el.querySelector('.gscreen'); if (host) host.classList.add('pn-host');
    const btn = el && $('#rn-ok', el);
    if (btn) btn.onclick = () => { try { playSfx && playSfx('buy'); } catch (e) {} closeTop(); };
    return el;
  }
  function openPatchNotes(opts = {}) {
    const N = D.PATCH_NOTES; if (!N) return null;
    const ver = /^\d/.test(APP_VERSION) ? APP_VERSION : N.version;
    const html = `<div class="pn-wrap" id="patch-notes">
      <div class="pn-card">
        <div class="pn-head">
          <div class="pn-badge">Update</div>
          <div class="pn-title">What's New in ${esc(ver)}</div>
          <div class="pn-sub">Here's what changed since your last visit</div>
        </div>
        <div class="pn-body" id="pn-body">
          ${(() => {
            // 1.0.1: players wiped on this launch (coming from 0.9.x) also get the full 1.0.0 notes underneath.
            const older = (justWipedForLaunch && D.PATCH_NOTES_1_0_0 && D.PATCH_NOTES_1_0_0 !== N) ? D.PATCH_NOTES_1_0_0 : null;
            return older ? N.sections.concat([{ icon: '🚀', title: `Also new in ${older.version}`, bullets: [] }], older.sections) : N.sections;
          })().map(sec => `<div class="pn-sec"><div class="pn-sec-title"><span class="pn-ic">${sec.icon}</span>${esc(sec.title)}</div>
            <ul class="pn-list">${(sec.bullets || []).map(b => `<li>${esc(b)}</li>`).join('')}</ul></div>`).join('')}
        </div>
        <button class="btn-primary pn-close" id="pn-close">Close</button>
      </div>
    </div>`;
    const markSeen = () => { if (save && save.lastSeenVersion !== APP_VERSION) { save.lastSeenVersion = APP_VERSION; persist(); } };
    const el = openLayer(html, { bags: false, onClose: () => { markSeen(); if (opts.onClose) opts.onClose(); } });
    const host = el.querySelector('.gscreen'); if (host) host.classList.add('pn-host');
    $('#pn-close', el).onclick = () => { playSfx && playSfx('buy'); closeTop(); };
    markSeen();
    return el;
  }
  function maybePromptPatchNotes(after) {
    if (!gameStarted || !save || !patchNotesPending()) return false;
    const suppressed = params.get('shot') || params.get('starter') || params.get('fresh') || params.get('seedlegacy') || params.get('autologin');
    if (suppressed && params.get('patchnotes') !== '1') return false;
    if (stack.length || (fight && !fight.over) || needsStarter()) return false;
    openPatchNotes({ onClose: after });
    return true;
  }
  function maybePromptBeaconGift() {
    if (maybePromptPatchNotes(() => setTimeout(() => maybePromptBeaconGift(), 250))) return true;
    if (!gameStarted || !save) return false;
    if (save.beaconGiftClaimed) { const xg = maybePromptXmasGift(); maybeStartTutorial(); return xg; }   // hidden Xmas Day gift box comes after the patch notes and the Beacon gift; then Robot Lady's tour (new pilots)
    const suppressed = params.get('shot') || params.get('starter') || params.get('fresh') || params.get('seedlegacy') || params.get('autologin');
    if (suppressed && params.get('beacongift') !== '1') { const xg = maybePromptXmasGift(); maybeStartTutorial(); return xg; }
    if (stack.length || (fight && !fight.over) || needsStarter()) return false;
    openBeaconGift();
    return true;
  }
  // ------------------------------------------------------------------ Xmas Day surprise (hidden; not in the patch notes)
  // Dec 25 only (the pilot's local calendar day, judged with trustedNow()). Strict: with the clock guard on (the phone) and no
  // server time known, it is OFF. One gift box + one Spirit drone per account per year: save.xmasDay[year] = { gift, spirit }.
  // The Spirit (a golden light) is out for one 15-min window inside every clock hour (start = seeded hash of uid+year+hour, so a
  // restart can't reroll it) until it is tapped or local midnight. ?xmasday=1 forces the day on (browser and test builds only).
  function xmasDayOverride() {
    if (testEventPreview() === 'xmasday') return true;
    if (params.get('xmasday') !== '1') return false;
    return testHooksAllowed();
  }
  // Shared "single local calendar day" gate (Xmas Day, Golden Day): ON only on cfg.month/day of the pilot's local calendar, judged with
  // the server-checked trustedNow(); hard OFF when the phone has no server time (CLOCK_GUARD). Returns { year, dayStart, dayEnd } or null.
  function localDayCtx(cfg, now, ov) {
    now = now == null ? trustedNow() : now;
    if (!ov && CLOCK_GUARD && serverClockOffset() == null) return null;      // unknown server time: hard off
    const d = new Date(now);
    if (!ov && !((d.getMonth() + 1) === cfg.month && d.getDate() === cfg.day)) return null;
    const y = d.getFullYear(), m = d.getMonth(), dd = d.getDate();
    return { year: String(y), dayStart: new Date(y, m, dd).getTime(), dayEnd: new Date(y, m, dd + 1).getTime() };
  }
  // ====================================================================================================================
  // HUMP DAY POWERHOUR: weekly event. Every Wednesday 6:00-7:00 PM on the pilot's own local calendar (D.POWER_HOUR), judged with the
  // server-checked trustedNow() exactly like Golden Day (localDayCtx): moving the phone clock can't start it, and with no server
  // time on the phone (CLOCK_GUARD) it is hard OFF. Switch: D.EVENTS.powerhour.on. One featured species per ISO week, picked
  // from D.WORLD_SEED + the ISO year/week, so every phone gets the same one with no server. During the hour: about featuredShare
  // of wild spawns are that species, total wild spawns x spawnMult, wild wins over it give partsMult x the normal Parts, a banner
  // names it and its map markers glow. From leadMin before the start, a countdown banner shows instead.
  // Optional Firebase override, same public doc as the Xmas flag (config/xmasEvent): powerHourSpecies = a Dex number (any rarity),
  // powerHourSkip = true skips the event. Both arrive through Android.powerHourFlag() (JSON); window.__phRemote does it in tests.
  // ====================================================================================================================
  function isoWeekOf(y, m, d) {   // local calendar date -> ISO 8601 { year, week }
    const t = new Date(Date.UTC(y, m, d));
    const dow = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - dow);
    const y0 = Date.UTC(t.getUTCFullYear(), 0, 1);
    return { year: t.getUTCFullYear(), week: Math.ceil(((t.getTime() - y0) / 86400000 + 1) / 7) };
  }
  function powerHourRemote() {
    try {
      let raw = window.__phRemote;
      if (raw == null && NATIVE && window.Android && typeof Android.powerHourFlag === 'function') raw = Android.powerHourFlag();
      if (raw == null || raw === '') return {};
      const o = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return { species: Number(o.species) || 0, skip: o.skip === true || o.skip === 1 || o.skip === '1' };
    } catch (e) { return {}; }
  }
  // Never featured: starters, Mythics, region drones, NWC/WeBleed-only drones, the three Xmas-variant species, species without an
  // evolution, and Gen 2 species before their launch (judged at the event's own day, and never while Gen 2 is hidden).
  function powerHourEligible(m, ms) {
    if (!m || !evoOf(m.num) || m.starter || m.rarity === 'mythic') return false;
    if (isRegionSpecies(m) || isNwcOnlySpecies(m) || isXmasSpecies(m.num)) return false;
    if (isGen2Num(m) && (ms < gen2LiveAtMs() || gen2Hidden(m))) return false;
    return true;
  }
  function powerHourPool(rare, ms) {
    const rar = rare ? ['rare'] : ['common', 'uncommon'];
    return MON_ALL.filter(m => rar.includes(m.rarity) && powerHourEligible(m, ms));
  }
  // Pure + deterministic: same ISO year + week => the same species number on every phone (null if the pool is empty).
  function powerHourPick(isoYear, week, ms) {
    const P = D.POWER_HOUR, rare = (Number(P.rareEvery) || 4) > 0 && week % (Number(P.rareEvery) || 4) === 0;
    const pool = powerHourPool(rare, ms == null ? Date.UTC(isoYear, 0, 4 + (week - 1) * 7, 12) : ms);
    if (!pool.length) return null;
    return pool[hash32(`${D.WORLD_SEED}|powerhour|${isoYear}-W${week}|${rare ? 'rare' : 'std'}`) % pool.length].num;
  }
  // ctx for "now" when the event's day is today and now is inside [start - lead, end): { active, mon, msToStart, msLeft, ... }; else null.
  function powerHourCtx(now) {
    const P = D.POWER_HOUR;
    if (!P || !(D.EVENTS && D.EVENTS.powerhour && D.EVENTS.powerhour.on)) return null;   // master switch: EVENTS.powerhour.on
    now = now == null ? trustedNow() : now;
    if (CLOCK_GUARD && serverClockOffset() == null) return null;                          // unknown server time: hard off (like Golden Day)
    const d = new Date(now);
    if (d.getDay() !== P.day) return null;
    const y = d.getFullYear(), mo = d.getMonth(), dd = d.getDate();
    const start = new Date(y, mo, dd, P.startHour, 0, 0, 0).getTime(), end = new Date(y, mo, dd, P.endHour, 0, 0, 0).getTime();
    const lead = start - (Number(P.leadMin) || 60) * 60000;
    if (now < lead || now >= end) return null;
    const rm = powerHourRemote();
    if (rm.skip) return null;                                                             // Firebase: skip this week
    const iw = isoWeekOf(y, mo, dd);
    let mon = null;
    if (rm.species && powerHourEligible(monByNum(rm.species), now)) mon = rm.species;     // Firebase: species override
    if (mon == null) mon = powerHourPick(iw.year, iw.week, now);
    if (mon == null) return null;
    return { active: now >= start, mon, isoYear: iw.year, week: iw.week, rare: iw.week % (Number(P.rareEvery) || 4) === 0, start, end, lead,
      msToStart: Math.max(0, start - now), msLeft: Math.max(0, end - now),
      featuredShare: Number(P.featuredShare) || 0, spawnMult: Number(P.spawnMult) || 1, partsMult: Number(P.partsMult) || 1 };
  }
  function powerHourLive(now) { const c = powerHourCtx(now); return c && c.active ? c : null; }
  function powerHourSig(now) { const c = powerHourLive(now); return c ? String(c.mon) : ''; }
  function powerHourFeaturedMon(num, now) { const c = powerHourLive(now); return !!c && Number(num) === c.mon; }
  function powerHourPartsMult(num, now) { const c = powerHourLive(now); return c && Number(num) === c.mon ? Math.max(1, c.partsMult) : 1; }
  // Wild spawn roll: about featuredShare of spawns become the featured species (own seeded hash, so no other roll moves).
  function powerHourSwap(ph, key, worldMon, used) {
    if (!ph || !worldMon || worldMon.num === ph.mon) return worldMon;
    if (used && used.has(ph.mon)) return worldMon;                                         // a patch never holds the same species twice
    if (hash32(`${D.WORLD_SEED}|ph-feat|${key}`) % 1000 >= Math.round(ph.featuredShare * 1000)) return worldMon;
    return monByNum(ph.mon) || worldMon;
  }
  // Banner text. An undiscovered species is shown the way the Dex shows it: no name until you own one ("???").
  function powerHourBannerText(c, now) {
    if (!c) return '';
    const nm = D.POWER_HOUR.name;
    if (!c.active) return `${nm} starts in ${formatBeaconTimer(c.msToStart)}`;
    const m = monByNum(c.mon);
    return `${nm}: ${m && dexStateOf(String(m.num)) >= 2 ? m.name : '???'}`;
  }
  // Keep the whole banner text (countdown time included) visible on narrow phones: the pill may use the free width beside it
  // (clear of the Beacon / Stick Time pills when those overlap it), and only if that is still not enough the font shrinks a little.
  let phFitSig = '';
  function fitPowerHourBanner(el) {
    if (el.classList.contains('hidden')) return;
    const host = el.offsetParent || el.parentElement;
    const hw = host.clientWidth;
    const hr = host.getBoundingClientRect();
    const top = el.offsetTop, bot = top + el.offsetHeight;
    let rightEdge = hw - 8;
    for (const id of ['hud-beacon', 'hud-stick']) {
      const o = document.getElementById(id);
      if (!o || o.classList.contains('hidden')) continue;
      const r = o.getBoundingClientRect();
      if (r.width > 0 && r.bottom - hr.top > top && r.top - hr.top < bot) rightEdge = Math.min(rightEdge, r.left - hr.left - 6);
    }
    const leftEdge = 8, avail = Math.max(40, rightEdge - leftEdge);
    const sig = [el.textContent, hw, Math.round(avail), el.className].join('|');
    if (sig === phFitSig && el.dataset.phFit === '1') return;
    phFitSig = sig;
    el.dataset.phFit = '1';
    el.style.fontSize = ''; el.style.left = ''; el.style.transform = ''; el.style.maxWidth = '';
    el.style.maxWidth = 'none';
    const need = el.scrollWidth + 2;
    if (need <= hw - 150) { el.style.maxWidth = ''; return; }          // fits the normal centered pill: unchanged look
    el.style.maxWidth = Math.ceil(Math.min(need, avail)) + 'px';
    const w = Math.min(need, avail);
    const left = Math.max(leftEdge, Math.min((hw - w) / 2, rightEdge - w));
    el.style.left = Math.round(left) + 'px';
    el.style.transform = 'none';
    if (need > avail) {
      const base = parseFloat(getComputedStyle(el).fontSize) || 11.5;
      let fs = base;
      for (let i = 0; i < 24 && el.scrollWidth > el.clientWidth && fs > 8; i++) { fs = Math.max(8, fs - 0.25); el.style.fontSize = fs + 'px'; }
    }
  }
  let phLastText = null, phLastLive = null;
  function powerHourTick() {
    const el = document.getElementById('ph-banner');
    if (!el) return;
    const c = (gameStarted && save) ? powerHourCtx() : null;
    const txt = powerHourBannerText(c);
    const live = !!(c && c.active);
    if (txt !== phLastText || live !== phLastLive) {
      phLastText = txt; phLastLive = live;
      el.textContent = txt;
      el.classList.toggle('hidden', !txt);
      el.classList.toggle('live', live);
    }
    fitPowerHourBanner(el);
    if (mapReady && powerHourSig() !== spawnPh) renderSpawns();
  }
  function xmasDayCtx(now) {
    const X = D.XMAS_DAY;
    if (!X || !(D.EVENTS && D.EVENTS.xmas.on)) return null;   // master switch: EVENTS.xmas.on
    return localDayCtx(X, now, xmasDayOverride());
  }
  const xdFlag = (ctx, k) => !!(save && save.xmasDay && save.xmasDay[ctx.year] && save.xmasDay[ctx.year][k]);
  function xdSetFlag(ctx, k) {
    if (!save.xmasDay || typeof save.xmasDay !== 'object') save.xmasDay = {};
    if (!save.xmasDay[ctx.year] || typeof save.xmasDay[ctx.year] !== 'object') save.xmasDay[ctx.year] = {};
    save.xmasDay[ctx.year][k] = true;
    persist();
  }
  const xdUid = () => (account && account.uid) || (save && save.playerId) || 'anon';
  // The Spirit window of the clock hour containing `now`: 15 min that starts at a seeded point inside the hour (so it fits in
  // the hour) and is clamped to local midnight.
  function xmasDayWindow(now, ctx, uid) {
    const X = D.XMAS_DAY;
    now = now == null ? trustedNow() : now;
    ctx = ctx || xmasDayCtx(now);
    if (!ctx) return null;
    const d = new Date(now);
    // Settings preview: skip the hourly 15-min windows and keep the light out all day so it can be tapped immediately.
    if (testEventPreview() === 'xmasday') return { hour: d.getHours(), start: ctx.dayStart, end: ctx.dayEnd, active: now >= ctx.dayStart && now < ctx.dayEnd };
    const hs = new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()).getTime();
    const he = new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + 1).getTime();
    const slackS = Math.max(0, Math.floor((he - hs - X.windowMs) / 1000));
    const off = hash32(`xmasday|${uid || xdUid()}|${ctx.year}|${d.getHours()}`) % (slackS + 1);
    const start = hs + off * 1000, end = Math.min(start + X.windowMs, he, ctx.dayEnd);
    return { hour: d.getHours(), start, end, active: now >= start && now < end };
  }
  function xmasDayRollDrone(rng = rand) {
    const X = D.XMAS_DAY, sp = X.species;
    const mon = sp[Math.min(sp.length - 1, Math.floor(rng() * sp.length))];
    const m = monByNum(mon);
    return { mon, sex: rng() < 0.5 ? 'f' : 'm', shiny: true, xmasVariant: true, rarity: m.rarity, fullHp: true,
      ivs: [randInt(X.ivMin, X.ivMax, rng), randInt(X.ivMin, X.ivMax, rng), randInt(X.ivMin, X.ivMax, rng)] };
  }
  function deliverXmasSpirit(dd, ctx, now = trustedNow()) {
    const d = makeMonDrone(dd.mon, { id: `d-xmas-spirit-${ctx.year}`, rarity: dd.rarity, sex: dd.sex, shiny: true, ivs: dd.ivs, origin: 'Christmas Spirit', caughtAt: now, caughtPlace: 'The Christmas Spirit (Dec 25)' });
    d.xmasVariant = true;
    setDroneHp(d, droneStats(d).maxHp);
    if (save.drones.some(x => x.id === d.id)) d.id += '-' + Date.now().toString(36);
    save.drones.push(d);
    const isNew = dexStateOf(dexKey(d.mon, false)) < 2;
    markDex(d.mon, true, true);
    markDexXmas(d.mon, true, false);
    refreshDroneViews();
    return { drone: d, isNew };
  }
  const xdBagFull = () => !!(save.droneBag && save.droneBag.owned && bagCount() >= save.droneBag.cap);   // no bag at all: deliver anyway
  function xdBlocked() {
    return !!(stack.length || (fight && !fight.over) || levelUpShowing || xdBusy || giftArrivalEl
      || document.getElementById('dex-reveal') || document.getElementById('shiny-intro') || document.getElementById('gb-arrival'));
  }
  // ---- the golden light: a canvas over the map sky (trail + glowing star) and a big invisible tap target that follows it
  let xdBusy = false, xdLight = null, xdLaunchAt = performance.now();
  function xdPos(t, W, H) {
    const yMin = Math.max(112, H * 0.13), yMax = Math.max(yMin + 60, H * 0.34);
    const x = W * (0.5 + 0.43 * Math.sin(t * 0.36 + 0.6) + 0.04 * Math.sin(t * 1.3));
    const y = yMin + (yMax - yMin) * (0.5 + 0.5 * Math.sin(t * 0.83 + 1.2) * 0.8 + 0.12 * Math.sin(t * 2.1));
    return { x, y: Math.min(yMax, Math.max(yMin, y)) };
  }
  function xdStarPath(c, r, spikes, inner) {
    c.beginPath();
    for (let i = 0; i < spikes * 2; i++) { const rr = i % 2 ? r * inner : r, a = i * Math.PI / spikes - Math.PI / 2; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    c.closePath();
  }
  function startXmasLight() {
    if (xdLight) return;
    const host = $('#hud') && $('#hud').parentNode; if (!host) return;
    const W = window.innerWidth, H = window.innerHeight, bandH = Math.round(H * 0.46), dpr = Math.min(2, window.devicePixelRatio || 1);
    const wrap = document.createElement('div'); wrap.id = 'xd-light'; wrap.className = 'xd-light';
    const cvs = document.createElement('canvas'); cvs.width = Math.round(W * dpr); cvs.height = Math.round(bandH * dpr); cvs.style.height = bandH + 'px';
    const tap = document.createElement('div'); tap.className = 'xd-tap'; tap.setAttribute('role', 'button'); tap.setAttribute('aria-label', 'Golden light');
    wrap.appendChild(cvs); wrap.appendChild(tap); host.appendChild(wrap);
    const c = cvs.getContext('2d'); c.scale(dpr, dpr);
    const L = { wrap, tap, trail: [], sparks: [], t0: performance.now(), raf: 0, alive: true, last: 0 };
    xdLight = L;
    requestAnimationFrame(() => wrap.classList.add('on'));
    const onTap = ev => { if (ev) { ev.preventDefault(); ev.stopPropagation(); } xmasDayTap(); };
    tap.addEventListener('pointerdown', onTap);
    const frame = now => {
      if (!L.alive) return;
      L.raf = requestAnimationFrame(frame);
      const t = (now - L.t0) / 1000, p = xdPos(t, W, H);
      tap.style.transform = `translate(${(p.x - 52).toFixed(1)}px, ${(p.y - 52).toFixed(1)}px)`;
      L.trail.push({ x: p.x, y: p.y, t });
      while (L.trail.length && t - L.trail[0].t > 1.9) L.trail.shift();
      if (now - L.last > 70 && L.sparks.length < 26) { L.last = now; L.sparks.push({ x: p.x + (Math.random() - 0.5) * 16, y: p.y + (Math.random() - 0.5) * 16, vx: (Math.random() - 0.5) * 14, vy: 6 + Math.random() * 16, t, life: 0.9 + Math.random() * 0.9, s: 2.2 + Math.random() * 3.6 }); }
      c.clearRect(0, 0, W, bandH);
      c.globalCompositeOperation = 'lighter';
      // tapered, fading ribbon
      const tr = L.trail;
      for (let i = 1; i < tr.length; i++) {
        const a = tr[i - 1], b = tr[i], k = i / tr.length;
        c.lineCap = 'round';
        c.strokeStyle = `rgba(255,196,60,${(0.07 + 0.2 * k * k).toFixed(3)})`; c.lineWidth = 4 + 18 * k;
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
        c.strokeStyle = `rgba(255,243,176,${(0.1 + 0.8 * k * k).toFixed(3)})`; c.lineWidth = 1 + 4.4 * k;
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      }
      // drifting sparkles shed by the light
      L.sparks = L.sparks.filter(s => t - s.t < s.life);
      for (const s of L.sparks) {
        const age = (t - s.t) / s.life, x = s.x + s.vx * (t - s.t), y = s.y + s.vy * (t - s.t);
        c.save(); c.translate(x, y); c.rotate(age * 3); c.fillStyle = `rgba(255,240,170,${(1 - age).toFixed(2)})`;
        xdStarPath(c, s.s * (1 - age * 0.4), 4, 0.25); c.fill(); c.restore();
      }
      // the light: soft halo, hot core, slow-turning rays, pulsing
      const pulse = 1 + 0.12 * Math.sin(t * 5.2), R = 15 * pulse;
      const halo = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, R * 4.2);
      halo.addColorStop(0, 'rgba(255,236,150,.95)'); halo.addColorStop(0.28, 'rgba(255,196,60,.5)'); halo.addColorStop(1, 'rgba(255,170,30,0)');
      c.fillStyle = halo; c.beginPath(); c.arc(p.x, p.y, R * 4.2, 0, 7); c.fill();
      c.save(); c.translate(p.x, p.y); c.rotate(t * 0.5);
      c.fillStyle = 'rgba(255,226,120,.85)'; xdStarPath(c, R * 2.7, 4, 0.13); c.fill();
      c.rotate(Math.PI / 4); c.fillStyle = 'rgba(255,240,170,.55)'; xdStarPath(c, R * 1.9, 4, 0.16); c.fill();
      c.restore();
      const core = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, R);
      core.addColorStop(0, '#fff'); core.addColorStop(0.55, '#FFF3B0'); core.addColorStop(1, 'rgba(255,200,61,.9)');
      c.fillStyle = core; c.beginPath(); c.arc(p.x, p.y, R, 0, 7); c.fill();
      c.globalCompositeOperation = 'source-over';
    };
    L.raf = requestAnimationFrame(frame);
  }
  function stopXmasLight(fast) {
    const L = xdLight; if (!L) return;
    xdLight = null; L.alive = false; cancelAnimationFrame(L.raf);
    L.wrap.classList.remove('on');
    if (fast) L.wrap.remove(); else setTimeout(() => L.wrap.remove(), 450);
  }
  function xmasDayTap() {
    if (!gameStarted || !save || xdBusy) return false;
    const now = trustedNow(), ctx = xmasDayCtx(now);
    if (!ctx || xdFlag(ctx, 'spirit')) { stopXmasLight(); return false; }
    const w = xmasDayWindow(now, ctx);
    if (!w || !w.active) { stopXmasLight(); return false; }
    if (xdBagFull()) { toast(`🎄 Your Drone Bag is full (${bagCount()}/${save.droneBag.cap}). Make room, then tap the golden light again!`, 'warn', 'xd-full'); return false; }
    xdBusy = true;
    const L = xdLight, r = L && L.tap.getBoundingClientRect();
    const flash = document.createElement('div'); flash.className = 'xd-flash';
    flash.style.setProperty('--fx', (r ? r.left + r.width / 2 : window.innerWidth / 2) + 'px'); flash.style.setProperty('--fy', (r ? r.top + r.height / 2 : 150) + 'px');
    ($('#hud').parentNode).appendChild(flash);
    try { playSfx('super'); } catch (e) { }
    stopXmasLight();
    setTimeout(() => {
      try {
        const cx = xmasDayCtx();
        if (!cx || xdFlag(cx, 'spirit')) return;
        xdSetFlag(cx, 'spirit');
        const res = deliverXmasSpirit(xmasDayRollDrone(), cx);
        persist();
        openGiftArrival(res.drone, res.isNew, { spirit: true });
      } finally { xdBusy = false; setTimeout(() => flash.remove(), 400); }
    }, 650 * SLOWMO);
    return true;
  }
  // ---- the gift box (first launch on Dec 25; offered again until claimed or local midnight)
  let xdGiftEl = null;
  function openXmasGift(ctx) {
    ctx = ctx || xmasDayCtx(); if (!ctx) return null;
    const X = D.XMAS_DAY, items = Object.entries(X.items).filter(([k, q]) => D.ITEMS[k] && q > 0);
    const box = `<svg class="xg-box" viewBox="0 0 190 150" aria-hidden="true"><defs><radialGradient id="xg-g"><stop offset="0" stop-color="#FFF3B0" stop-opacity=".9"/><stop offset="1" stop-color="#FFC83D" stop-opacity="0"/></radialGradient></defs>
      <ellipse cx="95" cy="70" rx="92" ry="66" fill="url(#xg-g)"/>
      <rect x="38" y="62" width="114" height="76" rx="8" fill="#DC2626" stroke="#7F1D1D" stroke-width="3"/><rect x="86" y="62" width="18" height="76" fill="#FACC15"/>
      <rect x="30" y="44" width="130" height="26" rx="8" fill="#EF4444" stroke="#7F1D1D" stroke-width="3"/><rect x="86" y="44" width="18" height="26" fill="#FDE047"/>
      <path d="M95 44 C70 8 40 22 62 40 C74 48 90 46 95 44Z" fill="#FACC15" stroke="#B45309" stroke-width="2.5"/><path d="M95 44 C120 8 150 22 128 40 C116 48 100 46 95 44Z" fill="#FACC15" stroke="#B45309" stroke-width="2.5"/><circle cx="95" cy="44" r="7" fill="#F59E0B" stroke="#B45309" stroke-width="2"/>
      <g fill="#FFF7CC"><path d="M22 30 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z"/><path d="M166 20 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z"/><path d="M158 96 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5z"/></g></svg>`;
    const nm = save && save.pilotName ? esc(String(save.pilotName)) : 'pilot';
    const html = `<div class="xg-wrap" id="xmasday-gift">
      <div class="xg-badge">🎄 Christmas Day gift</div>
      <div class="xg-title">Merry Christmas, ${nm}!</div>
      <div class="xg-sub">Heads packed you one of everything. Hope your bag has room!</div>
      <div class="xg-stage">${box}</div>
      <div class="xg-card"><div class="xg-grid">${items.map(([k, q]) => `<div class="xg-tile">${itemIcon(k, 36)}<div class="xg-name">${esc(D.ITEMS[k].name)}</div><div class="xg-qty">×${q}</div></div>`).join('')}</div>
        <div class="xg-note">${items.length} items · one of each · one gift per pilot, only on Dec 25</div></div>
      <button class="xg-claim" id="xg-claim"><span>🎁 Open my gift (+1 of everything)</span></button>
    </div>`;
    const el = openLayer(html, { locked: true, bags: false });
    xdGiftEl = el;
    $('#xg-claim', el).onclick = () => {
      const cx = xmasDayCtx();
      if (!cx) { xdGiftEl = null; closeTop(); return; }      // local midnight passed while it was open: the offer is over
      if (xdFlag(cx, 'gift')) { xdGiftEl = null; closeTop(); return; }
      xdSetFlag(cx, 'gift');
      awardItems(Object.fromEntries(items));
      try { playSfx('super'); } catch (e) { }
      xdGiftEl = null; closeTop();
      toast('Merry Christmas! +1 of every item. Check your Item Bag 🎁', 'good', 'xd-gift-claimed');
    };
    return el;
  }
  function maybePromptXmasGift() {
    if (!gameStarted || !save) return false;
    const ctx = xmasDayCtx();
    if (!ctx || xdFlag(ctx, 'gift')) return false;
    if (stack.length || (fight && !fight.over) || needsStarter()) return false;
    const suppressed = params.get('shot') || params.get('starter') || params.get('fresh') || params.get('seedlegacy') || params.get('autologin');
    if (suppressed && params.get('xmasday') !== '1' && params.get('xmasgift') !== '1' && testEventPreview() !== 'xmasday') return false;
    openXmasGift(ctx);
    return true;
  }
  // 1 Hz: show/hide the light, re-offer the gift box, end everything at local midnight.
  function xmasDayTick() {
    if (!gameStarted || !save) return;
    const now = trustedNow(), ctx = xmasDayCtx(now);
    if (!ctx) {
      if (xdLight) stopXmasLight();
      if (xdGiftEl && xdGiftEl.isConnected) { closeLayerEl(xdGiftEl); xdGiftEl = null; }
      return;
    }
    if (!xdFlag(ctx, 'gift') && performance.now() - xdLaunchAt > 4000 && !(xdGiftEl && xdGiftEl.isConnected)) {
      const sup = params.get('shot') || params.get('starter') || params.get('fresh') || params.get('seedlegacy') || params.get('autologin');
      if ((sup || !patchNotesPending()) && (sup || save.beaconGiftClaimed)) maybePromptXmasGift();
    }
    const w = !xdFlag(ctx, 'spirit') ? xmasDayWindow(now, ctx) : null;
    const want = !!(w && w.active && mapReady && document.visibilityState !== 'hidden' && !xdBlocked());
    if (want) startXmasLight(); else if (xdLight) stopXmasLight(!w || !w.active);
  }
  // Event end/start while the app stays open (e.g. Dec 31 -> Jan 1 at local midnight): the Xmas class (loading screen CSS, map pin
  // art), the pin twinkles, snowmen and snow weather follow xmasOn() without a restart. Owned Xmas drones/clothing are untouched.
  let xdXmasState = null;
  // Seasonal Buff Santa (and any other xmasOnly boss): restamp gym spots with a normal replacement when the
  // event flips. A fight already in progress is left alone so the pilot can finish and keep the hat/badge.
  // An open gym screen (no fight) is rebuilt so Challenge can't start a now-off-season Santa battle.
  function xmasFlipGyms() {
    for (const s of (spots || [])) {
      if (s.kind === 'gym') s.leader = gymLeaderFor(s).id;
    }
    if (mapReady && typeof renderSpots === 'function') renderSpots();
    if (fight && !fight.over) return;
    if (!gymScreenSpot) return;
    const top = stack.length ? stack[stack.length - 1] : null;
    const el = top && top.el;
    if (!el || !el.querySelector) return;
    if (!el.querySelector('canvas[data-draw="gymscene"], #bg-boss, #gym-respawn-card')) return;
    const s = gymScreenSpot;
    closeLayerEl(el);
    openGym(s);
  }
  function xmasFlipWatch() {

    if (!gameStarted) return;
    const on = xmasOn();
    if (xdXmasState === null) { xdXmasState = on; return; }
    if (on === xdXmasState) return;
    xdXmasState = on;
    syncXmasClass();
    try {
      for (const [, m] of markers) {
        const el = m.getElement && m.getElement(); if (!el) continue;
        if (!on) el.querySelectorAll('.xmas-twinkle').forEach(n => n.remove());
        const cv = el.querySelector('canvas[data-draw="mappin"]');
        if (cv && S.drawMapPin) S.drawMapPin(cv, cv.getAttribute('data-kind'), { cooling: el.dataset.cooling === '1' });
      }
      if (mapReady) { renderSnowmen(true); renderSpawns(); }
      syncEnv();
      xmasFlipGyms();
    } catch (e) { }
  }
  let goldWarmed = false;
  function goldenTick() { if (!goldWarmed && gameStarted && save) { goldWarmed = true; setTimeout(goldPrewarm, 800); } }   // pre-warm golden art once (cache; no jank in lists)
  setInterval(() => { try { xmasDayTick(); xmasFlipWatch(); goldenTick(); syncGoldenClass(); syncGen2Splash(); } catch (e) { } try { syncGen2(); } catch (e) { } try { powerHourTick(); } catch (e) { } }, 1000);
  function openIconLegend() {
    const items = [
      ['battle', 'Battle Ground', 'NPC pilots'],
      ['gym', 'Gym', 'Leader bosses'],
      ['shop', 'Clothing Store', 'Outfits & Drone Bag'],
      ['merch', 'Infinity Loops Merch', 'Merch for $H'],
      ['propstop', 'Prop-Stop', 'Spin for items']
    ];
    const html = `<div class="il-wrap"><div class="il-title">Map icons</div>
      <div class="il-grid">${items.map(([k, n, sub]) => `<div class="il-card"><canvas data-draw="mappin" data-kind="${k}" width="200" height="250"></canvas><b>${esc(n)}</b><small>${esc(sub)}</small></div>`).join('')}</div>
    </div>`;
    openLayer(html, { bags: false });
  }
  function runShot() {
    const shot = params.get('shot');
    const nearest = kind => spots.filter(s => s.kind === kind).sort((a, b) => distM(pos, a) - distM(pos, b))[0];
    if (shot === 'mapicons' || shot === 'iconlegend') {
      const bear = ((map && map.getBearing) ? map.getBearing() : (heading || 0)) * Math.PI / 180;
      const fwd = (m, a) => offsetLL(pos.lat, pos.lon, Math.sin(bear) * m + Math.cos(bear) * a, Math.cos(bear) * m - Math.sin(bear) * a);
      const laid = [
        { kind: 'battle', m: 38, a: -16, label: 'Battle Ground', tier: 2 },
        { kind: 'gym', m: 44, a: 4, label: 'Skyline Gym', tier: 2, leader: D.LEADERS[0].id },
        { kind: 'shop', m: 36, a: 22, label: 'Clothing Store' },
        { kind: 'propstop', m: 24, a: -2, label: 'Prop-Stop' }
      ].map(p => Object.assign({ id: 'shot-' + p.kind, gen: true }, p, fwd(p.m, p.a)));
      spots = laid; spawns = []; if (mapReady) { renderSpots(); renderSpawns(); }
      if (shot === 'iconlegend') openIconLegend();
    }
    else if (shot === 'shop') openShop(nearest('shop'));
    else if (shot === 'propstop') { openPropStop(nearest('propstop')); setTimeout(() => propFling && propFling(1.4), 150); }
    else if (shot === 'battleground') openBattleGround(nearest('battle'));
    else if (shot === 'itembag') openItemBag('map');
    else if (shot === 'beacongift') openBeaconGift();
    else if (shot === 'propspin') { openPropStop(nearest('propstop')); setTimeout(() => propFling && propFling(2.2), 150); }
    else if (shot === 'levelup') { gainXp(xpNeed(save.level) - save.xp, { raw: true }); }
    else if (shot === 'orbs') { awardItems({ props: 2, lipo: 1, glue: 1, iron: 1 }); }
    else if (shot === 'pilot') openPilot();
    else if (shot === 'wardrobe') { openPilot(); openWardrobe(); }
    else if (shot === 'zoom') { const sp = spawns.slice().sort((a, b) => distM(pos, a) - distM(pos, b))[0]; enterTarget(sp.lat, sp.lon, () => startWildFight(sp)); }
    else if (shot === 'dronebag') openDroneBag();
    else if (shot === 'journal') openJournal();
    else if (shot === 'settings') openSettings();
    else if (shot === 'signing') beginSignIn();
    else if (/^f4/.test(shot)) {
      // v0.4 battle-screen shots
      const sp = spawns.slice().sort((a, b) => distM(pos, a) - distM(pos, b))[0];
      save.items.glue = Math.max(2, save.items.glue); save.items.vtx = Math.max(1, save.items.vtx); save.items.lipo = Math.max(2, save.items.lipo);
      startWildFight(sp);
      setDroneHp(fight.drone, Math.round(droneStats(fight.drone).maxHp * 0.62)); updateFightUi();
      if (shot === 'f4menu') setTimeout(() => onCmd('fight'), 300);
      if (shot === 'f4target') setTimeout(() => { onCmd('fight'); chooseMove('throttle'); }, 300);
      if (shot === 'f4items') setTimeout(() => onCmd('items'), 300);
      if (shot === 'f4float') setTimeout(() => { onCmd('items'); floatItem('glue'); }, 300);
      if (shot === 'f4floatup') setTimeout(() => { onCmd('items'); floatItem('vtx'); }, 300);
      if (shot === 'f4lunge') { fight.enemy.def = 0; setTimeout(() => { onCmd('fight'); chooseMove('throttle'); fight.move.acc = 1; doAttack(); }, 300); }
      if (shot === 'f4elunge') { setTimeout(() => { fight.busy = true; enemyTurn(); }, 300); }
      if (shot === 'f4after') { lastFight = { won: true, xp: 145, bux: 14, items: { glue: 1 } }; fight.over = true; closeTop(); fight = null; openAfterFight(); }
      if (shot === 'f4repair') { lastFight = { won: true, xp: 145, bux: 14, items: { glue: 1 } }; fight.over = true; closeTop(); fight = null; openAfterFight(); setTimeout(() => $('#af-repair').click(), 200); }
    }
    else if (shot === 'fight' || shot === 'win' || shot === 'lose' || shot === 'winbubble') {
      const sp = spawns.slice().sort((a, b) => distM(pos, a) - distM(pos, b))[0];
      startWildFight(sp);
      if (shot === 'fight') { setTimeout(() => { onCmd('fight'); chooseMove('throttle'); doAttack(); }, 300); }
      if (shot === 'win' || shot === 'winbubble') { fight.enemy.hp = 1; fight.spawn.ivs = fight.spawn.ivs; setTimeout(() => { onCmd('fight'); chooseMove('throttle'); doAttack(); }, 200); setTimeout(() => { if (fight && !fight.over) { fight.enemy.hp = 0; winFight(); } if (shot === 'winbubble') setTimeout(() => { const b = document.getElementById('buy-btn'); if (b) b.click(); }, 300); }, 1800); }
      if (shot === 'lose') { setDroneHp(fight.drone, 1); fight.enemy.dmg = 999; fight.forceEnemyMove = { name: 'Slam', short: 'Slam', pow: 90, acc: 1, fx: { acc: 1 } }; fight.busy = false; setTimeout(() => { fight.enemy.hp = 9999; afterPlayerAction(); }, 200); }
    } else if (shot === 'boss') {
      const s = nearest('gym') || nearest('battle'); openGym(s); setTimeout(() => document.getElementById('bg-boss').click(), 200);
    }
  }

  // Bando Ambush test hooks (kept apart from the big __ws literal above)
  // Robot Lady tutorial test hooks (pt724u)
  Object.defineProperties(window.__ws, Object.getOwnPropertyDescriptors({ startTutorial, endTutorial, maybeStartTutorial, tutAdvance, get tutorialActive() { return !!tutorialEl; }, get cosmicActive() { return !!cosmicEl; }, get cosmicTime() { return cosmicHandle ? cosmicHandle.time() : -1; }, maybePlayCosmicIntro, endCosmicIntro, get tutorialStep() { return tutorialStep; }, get tutorialSteps() { return tutorialSteps.map(t => ({ pose: t.pose, text: t.text, screen: t.screen || '', last: !!t.last })); } }));
  // GEN2-LOCK test hooks
  Object.defineProperties(window.__ws, Object.getOwnPropertyDescriptors({ xmasRule, isGen2Live, syncGen2, isGen2Num, gen2Hidden, persist, gen2ItemLocked, gen2LiveAtMs, gen2HeldCount, gen2SweepDrones, visibleDexList, friendsPending, checkGiftOrders, pumpTradeCompleteQueue, friendLookOf, dcEncList, storeCarried, cosmicBlocked, GEN2_LATCH_KEY, get gen2Live() { return gen2LiveState; }, get tradeCompleteQueueRef() { return tradeCompleteQueue; }, gen2ReqHidden, openIncomingOffer, endFightFlee }));
  Object.assign(window.__ws, { gauntletState, gauntletRunsLeft, gauntletFoe, gauntletChampion, gauntletBaseLvl, startGauntlet, openGauntlet, openGauntletPick, openGauntletCash, gauntletPick, gauntletCashOut, gauntletContinue, gauntletGrantOutfit, gauntletResume });   // Field Gauntlet (pt898u)
  Object.assign(window.__ws, { startBandoSearch, bandoAmbushRoll, bandoAmbushFoe, loseFight, setBandoAmbush: m => { bandoAmbushMode = m || null; } });

  Object.defineProperties(window.__ws, Object.getOwnPropertyDescriptors({
    progressScore, readBackups: () => readBackups(account ? account.uid : 'mock-uid-123'), isPlausibleSave, decideSave,
    get cloudReady() { return cloudReady; }, get gameBooted() { return gameBooted; }, get saveLoaded() { return saveLoaded; },
    get cloudKnown() { return cloudKnown; }, get cloudStatus() { return cloudStatus; }, get localSaveFailing() { return localSaveFailing; },
    flushCloud, persistLocal, freeStorage, rotateBackup, bakKey, conflictKey, corruptKey, preResetKey, BAK_EVERY_MS
  }));

  // ------------------------------------------------------------------ Spirit news videos (launch story videos)
  // Video 1 (the mysterious light, the alien reply): once per pilot, on the first launch after updating to this build.
  // Video 2 (the message translated): once per pilot, on the first launch on or after Dec 20, 2026 (the pilot's local calendar day,
  // judged with trustedNow() like the other local-day events). If that first launch is already on/after Dec 20, video 1 then video 2.
  // Before each video: a tap-to-continue screen with the volume-up message. The tap is the user gesture, so the video starts unmuted.
  // The video's own sound ignores the game's sound/radio settings; the radio is paused meanwhile and resumed after.
  // No skip (like the Jan 2 Cosmic Invasion intro): the video plays to the end, then the next tap screen or the game.
  // Flags live in the save (save.spiritVideo1Seen / save.spiritVideo2Seen) and are set when the video starts.
  // Smokes/screenshot boots (?shot, ?starter, ?fresh, ?seedlegacy, ?autologin) skip it unless ?spiritvideo=1 (test builds only).
  const SPIRIT_VIDEOS = { 1: 'video/video1_signal.mp4', 2: 'video/video2_translated.mp4' };
  let spiritEl = null, spiritQueue = [], spiritAfter = null, spiritVideo = null, spiritBlobUrls = {}, spiritPhase = '', spiritBgPaused = false, spiritRadioPaused = false;
  function spiritVideo2Due() {
    const d = new Date(trustedNow());
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate() >= 20261220;
  }
  function spiritVideosDue() {
    if (!save) return [];
    const q = [];
    if (!save.spiritVideo1Seen) q.push(1);
    if (!save.spiritVideo2Seen && spiritVideo2Due()) q.push(2);
    return q;
  }
  function spiritRadioPause() {
    try { const R = window.WhoopRadio; if (R && !spiritRadioPaused) { spiritRadioPaused = true; R.nativePause(); } } catch (e) { /* ignore */ }
  }
  function spiritRadioResume() {
    try { const R = window.WhoopRadio; if (R && spiritRadioPaused) { spiritRadioPaused = false; R.nativeResume(); } } catch (e) { /* ignore */ }
  }
  function spiritLoadBlob(n) {
    if (spiritBlobUrls[n]) return Promise.resolve(spiritBlobUrls[n]);
    return fetch(SPIRIT_VIDEOS[n]).then(r => { if (!r.ok) throw new Error('video ' + n + ' ' + r.status); return r.blob(); })
      .then(b => { const u = URL.createObjectURL(new Blob([b], { type: 'video/mp4' })); spiritBlobUrls[n] = u; return u; });
  }
  const SPIRIT_SPEAKER = '<svg class="sv-speaker" width="96" height="96" viewBox="0 0 96 96" aria-hidden="true">'
    + '<path d="M14 36h16L52 18v60L30 60H14z" fill="#F8FAFC" stroke="#F8FAFC" stroke-width="4" stroke-linejoin="round"/>'
    + '<path d="M62 34c6 7 6 21 0 28" fill="none" stroke="#38BDF8" stroke-width="6" stroke-linecap="round"/>'
    + '<path d="M72 24c12 13 12 35 0 48" fill="none" stroke="#38BDF8" stroke-width="6" stroke-linecap="round"/></svg>';
  function maybePlaySpiritVideos(after) {
    if (!save || spiritEl) return false;
    const suppressed = params.get('shot') || params.get('starter') || params.get('fresh') || params.get('seedlegacy') || params.get('autologin');
    if (suppressed && !(params.get('spiritvideo') === '1' && testHooksAllowed())) return false;
    const q = spiritVideosDue();
    if (!q.length) return false;
    spiritQueue = q; spiritAfter = after || null;
    const el = openLayer('<div class="sv-root" id="spirit-video"></div>', { locked: true });
    el.classList.add('sv-layer');
    spiritEl = el;
    spiritRadioPause();
    q.forEach(n => spiritLoadBlob(n).catch(() => { /* handled when shown */ }));
    spiritShowTap();
    return true;
  }
  function spiritShowTap() {
    if (!spiritEl) return;
    const n = spiritQueue[0];
    if (!n) { spiritFinish(); return; }
    spiritPhase = 'tap';
    spiritVideo = null;
    const root = spiritEl.querySelector('.sv-root');
    root.innerHTML = '<div class="sv-gate" id="spirit-gate" data-video="' + n + '">' + SPIRIT_SPEAKER + '<div class="sv-vol">Turn your volume up</div><div class="sv-tap">Tap to continue</div></div>';
    spiritLoadBlob(n).catch(() => { /* handled on tap */ });
    let armed = false, dx = 0, dy = 0, done = false;
    const gate = root.querySelector('.sv-gate');
    gate.addEventListener('pointerdown', ev => { armed = true; dx = ev.clientX; dy = ev.clientY; });
    gate.addEventListener('pointerup', ev => {
      if (!armed || done) return; armed = false;
      if (Math.abs(ev.clientX - dx) > 12 || Math.abs(ev.clientY - dy) > 12) return;   // a swipe is not a tap
      done = true;
      spiritStartVideo(n);
    });
  }
  function spiritStartVideo(n) {
    if (!spiritEl) return;
    const root = spiritEl.querySelector('.sv-root');
    spiritPhase = 'video';
    save['spiritVideo' + n + 'Seen'] = true; persist(); persistLocal();
    const v = document.createElement('video');
    v.className = 'sv-video'; v.id = 'spirit-video-player'; v.dataset.video = String(n);
    v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
    v.preload = 'auto'; v.controls = false; v.muted = false; v.volume = 1;
    root.innerHTML = ''; root.appendChild(v);
    spiritVideo = v;
    let advanced = false;
    const next = () => {
      if (advanced) return; advanced = true;
      spiritQueue.shift();
      try { v.pause(); } catch (e) { /* ignore */ }
      if (spiritQueue.length) spiritShowTap(); else spiritFinish();
    };
    v.addEventListener('ended', next);
    v.addEventListener('error', next);
    spiritLoadBlob(n).then(u => {
      if (spiritVideo !== v) return;
      v.src = u; v.muted = false; v.volume = 1;
      const pr = v.play();
      if (pr && pr.catch) pr.catch(() => { /* the stall watchdog below ends it if it never plays */ });
      // failsafe: if playback never starts or stalls for good, don't trap the pilot
      let lastT = -1, stalled = 0;
      const wd = setInterval(() => {
        if (spiritVideo !== v || advanced) { clearInterval(wd); return; }
        if (spiritBgPaused || document.visibilityState === 'hidden') return;
        if (v.currentTime > lastT + 0.05) { lastT = v.currentTime; stalled = 0; } else stalled += 1;
        if (stalled >= 20) { clearInterval(wd); next(); }
      }, 1000);
    }).catch(() => next());
  }
  function spiritFinish() {
    const el = spiritEl; if (!el) return;
    spiritEl = null; spiritVideo = null; spiritPhase = '';
    spiritQueue = [];
    closeLayerEl(el);
    spiritRadioResume();
    Object.keys(spiritBlobUrls).forEach(k => { try { URL.revokeObjectURL(spiritBlobUrls[k]); } catch (e) { /* ignore */ } });
    spiritBlobUrls = {};
    const cb = spiritAfter; spiritAfter = null;
    if (cb) { try { cb(); } catch (e) { console.warn('spirit videos after', e); } }
  }
  function spiritVideoPause() {
    if (!spiritEl || !spiritVideo) return;
    if (!spiritVideo.paused) { spiritBgPaused = true; try { spiritVideo.pause(); } catch (e) { /* ignore */ } }
  }
  function spiritVideoResume() {
    if (!spiritEl || !spiritVideo || !spiritBgPaused) return;
    spiritBgPaused = false;
    try { const pr = spiritVideo.play(); if (pr && pr.catch) pr.catch(() => { }); } catch (e) { /* ignore */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') spiritVideoPause(); else spiritVideoResume(); });

  boot();
})();
