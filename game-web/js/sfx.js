/* Whoop Scout WebAudio SFX synthesizer (v0.8).
   Zero external assets: pure WebAudio oscillators + filtered noise bursts.
   Separate toggle & volume from WhoopRadio; unlocks on the first user gesture. */
(function () {
  'use strict';
  let ctx = null, master = null, noiseBuf = null;
  let enabled = true, volume = 0.7;
  const history = [];

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = enabled ? volume : 0;
      master.connect(ctx.destination);
      const len = Math.floor(ctx.sampleRate * 0.8);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    asleep = false;
    armIdle();
    return ctx;
  }

  // Audit battery fix: a running AudioContext keeps the phone's audio output awake even when silent. Let it sleep
  // after 30 s with nothing playing (the next tap or sound wakes it; taps wake it on pointerdown, before the click
  // sound), and right away when the app goes to the background.
  const IDLE_SLEEP_MS = 30000;
  let idleT = 0, asleep = false;
  const live = new Set();
  function armIdle() { if (idleT) clearTimeout(idleT); idleT = setTimeout(idleCheck, IDLE_SLEEP_MS); }
  function idleCheck() {
    idleT = 0;
    if (!ctx || ctx.state !== 'running' || document.hidden) return;
    if (buzz || voices > 0) { armIdle(); return; }
    ctx.suspend().catch(() => {});
  }
  function sleepNow() {
    if (!ctx) return;
    if (buzz) { const b = buzz; buzz = null; try { b.g.disconnect(); b.oscs.forEach(o => o.stop()); b.lfo.stop(); } catch (e) { } }
    // Cut anything still sounding so no leftover tail plays when the app comes back.
    live.forEach(src => { try { src.stop(); } catch (e) { } });
    if (ctx.state === 'running') { asleep = true; ctx.suspend().catch(() => {}); }
  }
  function wakeIfAsleep() {
    if (ctx && asleep && ctx.state === 'suspended') ctx.resume().catch(() => {});
    asleep = false;
    if (ctx) armIdle();
  }

  function unlock() { ensureCtx(); }
  document.addEventListener('pointerdown', unlock, { capture: true, passive: true });
  document.addEventListener('keydown', unlock, { capture: true, passive: true });
  document.addEventListener('touchstart', unlock, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sleepNow(); else wakeIfAsleep(); });

  // b45: anti-spam — each sound has a minimum gap, and only so many synth voices may sound at once.
  const MIN_GAP = { casinoTick: 30, casinoCoin: 40, casinoRatchet: 40, casinoThunk: 60, hit: 70, strike: 70, hurt: 70, crit: 90, burn: 220, karen: 600, item: 120, launch: 400, defeat: 800, attack: 80, miss: 80 };
  const lastAt = {};
  let voices = 0;
  const MAX_VOICES = 18;
  function allow(name) {
    const now = Date.now(), gap = MIN_GAP[name] == null ? 45 : MIN_GAP[name];
    const base = String(name).split(':')[0];
    if (lastAt[base] && now - lastAt[base] < gap) return false;
    lastAt[base] = now;
    return true;
  }
  function voiceStart(src, stopAt) {
    voices++;
    live.add(src);
    src.onended = () => { voices = Math.max(0, voices - 1); live.delete(src); };
  }

  function log(name) {
    history.push({ name, t: Date.now() });
    if (history.length > 40) history.shift();
  }

  function tone(f0, f1, dur, type = 'sine', gain = 0.28, delay = 0, filterFreq = 0) {
    const c = ensureCtx(); if (!c || !enabled || voices >= MAX_VOICES) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f0), t0);
    if (f1 && f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.012, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    if (filterFreq) {
      const flt = c.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.setValueAtTime(filterFreq, t0);
      osc.connect(flt); flt.connect(g);
    } else osc.connect(g);
    g.connect(master);
    voiceStart(osc); osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, f0, f1, q = 2.2, gain = 0.22, delay = 0, kind = 'bandpass') {
    const c = ensureCtx(); if (!c || !enabled || !noiseBuf || voices >= MAX_VOICES) return;
    const t0 = c.currentTime + delay;
    const src = c.createBufferSource(); src.buffer = noiseBuf;
    const flt = c.createBiquadFilter(); flt.type = kind; flt.Q.setValueAtTime(q, t0);
    flt.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(master);
    voiceStart(src); src.start(t0); src.stop(t0 + dur + 0.02);
  }

  // ---- b45 battle: continuous prop buzz whose pitch follows the action ----
  let buzz = null;   // { oscs, g, flt }
  const BUZZ_BASE = 118;
  function startBuzz() {
    const c = ensureCtx(); if (!c || !enabled) return;
    if (buzz) return;
    const t = c.currentTime;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.045, t + 0.5);
    const flt = c.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.setValueAtTime(900, t); flt.Q.setValueAtTime(1.2, t);
    const oscs = [0, 7, -6].map((det, i) => {
      const o = c.createOscillator(); o.type = i === 2 ? 'square' : 'sawtooth';
      o.frequency.setValueAtTime(BUZZ_BASE * (i === 2 ? 0.5 : 1), t); o.detune.setValueAtTime(det * 3, t);
      o.connect(flt); o.start(t); return o;
    });
    // gentle wobble so the hover sounds alive
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.setValueAtTime(5.5, t); lg.gain.setValueAtTime(4, t);
    lfo.connect(lg); oscs.forEach(o => lg.connect(o.frequency)); lfo.start(t);
    flt.connect(g); g.connect(master);
    buzz = { oscs, g, flt, lfo };
  }
  function buzzPitch(mult, hold = 0.35) {
    if (!buzz || !ctx) return;
    const t = ctx.currentTime;
    buzz.oscs.forEach((o, i) => {
      const f = BUZZ_BASE * (i === 2 ? 0.5 : 1);
      o.frequency.cancelScheduledValues(t); o.frequency.setValueAtTime(o.frequency.value, t);
      o.frequency.linearRampToValueAtTime(f * mult, t + 0.08);
      o.frequency.linearRampToValueAtTime(f * mult, t + 0.08 + hold);
      o.frequency.linearRampToValueAtTime(f, t + 0.5 + hold);
    });
    buzz.flt.frequency.cancelScheduledValues(t); buzz.flt.frequency.setValueAtTime(buzz.flt.frequency.value, t);
    buzz.flt.frequency.linearRampToValueAtTime(900 * Math.min(2.6, mult * 1.2), t + 0.08);
    buzz.flt.frequency.linearRampToValueAtTime(900, t + 0.5 + hold);
  }
  function stopBuzz(fast, dur) {
    if (!buzz || !ctx) { buzz = null; return; }
    const b = buzz; buzz = null;
    const t = ctx.currentTime, d = dur || (fast ? 0.08 : 0.45);
    try {
      b.g.gain.cancelScheduledValues(t); b.g.gain.setValueAtTime(b.g.gain.value, t); b.g.gain.linearRampToValueAtTime(0.0001, t + d);
      if (!fast) b.oscs.forEach(o => { o.frequency.cancelScheduledValues(t); o.frequency.setValueAtTime(o.frequency.value, t); o.frequency.exponentialRampToValueAtTime(30, t + d); });
      b.oscs.forEach(o => o.stop(t + d + 0.05)); b.lfo.stop(t + d + 0.05);
    } catch (e) { }
  }

  const SFX = {
    attack(type) {
      log('attack:' + (type || 'neutral'));
      if (!enabled) return;
      if (type === 'LiPo') {
        tone(1280, 240, 0.14, 'sawtooth', 0.24, 0, 3200);
        tone(960, 1420, 0.07, 'square', 0.12, 0.03, 4000);
        noise(0.08, 3600, 1400, 3, 0.18, 0, 'highpass');
      } else if (type === 'Brushless') {
        tone(210, 860, 0.17, 'triangle', 0.26);
        tone(420, 1180, 0.14, 'sawtooth', 0.11, 0.02, 2400);
        noise(0.16, 650, 2200, 2.5, 0.18);
      } else if (type === 'Carbon') {
        tone(420, 110, 0.11, 'square', 0.22, 0, 1400);
        tone(260, 80, 0.12, 'triangle', 0.26, 0.01);
        noise(0.06, 1600, 700, 1.5, 0.2);
      } else if (type === 'Analog') {
        tone(920, 580, 0.06, 'square', 0.16, 0, 2800);
        tone(640, 1140, 0.08, 'square', 0.15, 0.055, 2800);
        noise(0.14, 2400, 900, 4, 0.18);
      } else if (type === 'Digital') {
        tone(587, 1175, 0.11, 'sine', 0.24);
        tone(880, 1760, 0.1, 'triangle', 0.14, 0.03);
      } else {
        tone(420, 200, 0.12, 'triangle', 0.22);
        noise(0.11, 1100, 450, 1.8, 0.14);
      }
    },
    hit() {
      log('hit'); if (!enabled) return;
      tone(165, 48, 0.12, 'sine', 0.36);
      tone(220, 75, 0.09, 'triangle', 0.22);
      noise(0.075, 1100, 280, 1.2, 0.28);
    },
    crit() {
      log('crit'); if (!enabled) return;
      tone(190, 42, 0.16, 'sawtooth', 0.34, 0, 1600);
      tone(980, 1480, 0.14, 'triangle', 0.22, 0.03);
      noise(0.11, 1800, 320, 1.2, 0.34);
    },
    super() {
      log('super'); if (!enabled) return;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, f * 1.03, 0.12, 'triangle', 0.22, i * 0.045));
    },
    resist() {
      log('resist'); if (!enabled) return;
      tone(125, 75, 0.13, 'sine', 0.24, 0, 500);
    },
    miss() {
      log('miss'); if (!enabled) return;
      tone(520, 190, 0.15, 'sine', 0.14);
      noise(0.15, 1200, 260, 2.2, 0.16);
    },
    heal() {
      log('heal'); if (!enabled) return;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, f, 0.14, 'sine', 0.22, i * 0.06));
    },
    buff() {
      log('buff'); if (!enabled) return;
      [392, 523.25, 659.25].forEach((f, i) => tone(f, f * 1.08, 0.11, 'triangle', 0.2, i * 0.05));
    },
    debuff() {
      log('debuff'); if (!enabled) return;
      tone(340, 175, 0.16, 'sawtooth', 0.16, 0, 1200);
      tone(255, 130, 0.14, 'square', 0.1, 0.06, 1000);
    },
    throw() {
      log('throw'); if (!enabled) return;
      tone(260, 920, 0.15, 'sine', 0.2);
      noise(0.14, 340, 1600, 2.5, 0.18);
    },
    swap() {
      log('swap'); if (!enabled) return;
      tone(440, 660, 0.09, 'triangle', 0.2, 0);
      tone(660, 880, 0.1, 'triangle', 0.22, 0.06);
    },
    faint() {
      log('faint'); if (!enabled) return;
      tone(520, 75, 0.44, 'sawtooth', 0.24, 0, 1500);
      tone(280, 60, 0.4, 'triangle', 0.2, 0.05);
      noise(0.12, 420, 120, 1.5, 0.16, 0.34);
    },
    win() {
      log('win'); if (!enabled) return;
      [[523.25, 0.11, 0], [659.25, 0.11, 0.1], [783.99, 0.11, 0.2], [1046.5, 0.32, 0.3]].forEach(([f, d, t]) =>
        tone(f, f, d, 'triangle', 0.26, t));
    },
    lose() {
      log('lose'); if (!enabled) return;
      [[349.23, 0.16, 0], [329.63, 0.16, 0.15], [311.13, 0.16, 0.3], [261.63, 0.38, 0.45]].forEach(([f, d, t]) =>
        tone(f, f * 0.96, d, 'sawtooth', 0.18, t, 1400));
    },
    buy() {
      log('buy'); if (!enabled) return;
      tone(987.77, 987.77, 0.09, 'sine', 0.24, 0);
      tone(1318.5, 1318.5, 0.22, 'sine', 0.26, 0.08);
      tone(1975.5, 1975.5, 0.16, 'triangle', 0.12, 0.09);
    },
    levelup() {
      log('levelup'); if (!enabled) return;
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
        tone(f, f, i === 4 ? 0.34 : 0.11, 'triangle', 0.24, i * 0.075));
    },
    // ---- b45 battle sounds ----
    launch() {           // fight start: whoosh + motors spooling up
      log('launch'); if (!enabled) return;
      noise(0.42, 300, 2600, 1.6, 0.2, 0, 'bandpass');
      tone(90, 240, 0.4, 'sawtooth', 0.12, 0.02, 1200);
      startBuzz();
    },
    strike() {           // we land a hit on the foe
      log('strike'); if (!enabled) return;
      tone(180, 52, 0.11, 'sine', 0.34);
      noise(0.07, 2400, 600, 1.4, 0.26);
      tone(1200, 700, 0.05, 'square', 0.07, 0, 3000);
    },
    hurt() {             // our drone takes a hit: lower, crunchier
      log('hurt'); if (!enabled) return;
      tone(120, 38, 0.16, 'sawtooth', 0.28, 0, 700);
      noise(0.1, 700, 180, 1.1, 0.3);
      buzzPitch(0.72, 0.15);
    },
    burn() {             // fire crackle
      log('burn'); if (!enabled) return;
      for (let i = 0; i < 6; i++) noise(0.035 + Math.random() * 0.03, 2500 + Math.random() * 3500, 0, 5, 0.12 + Math.random() * 0.08, i * 0.045 + Math.random() * 0.02, 'bandpass');
      noise(0.32, 900, 400, 0.8, 0.07, 0, 'lowpass');
    },
    karen() {            // two-tone police siren
      log('karen'); if (!enabled) return;
      for (let i = 0; i < 3; i++) { tone(760, 980, 0.2, 'square', 0.09, i * 0.4, 2200); tone(980, 760, 0.2, 'square', 0.09, i * 0.4 + 0.2, 2200); }
    },
    item() {             // item pop out of the bag
      log('item'); if (!enabled) return;
      tone(380, 1250, 0.07, 'sine', 0.24);
      noise(0.05, 3000, 0, 3, 0.1, 0.01, 'highpass');
    },
    defeat() {           // our motors wind down
      log('defeat'); if (!enabled) return;
      stopBuzz(true);
      tone(420, 34, 1.1, 'sawtooth', 0.18, 0, 1200);
      tone(210, 28, 1.0, 'square', 0.08, 0.05, 700);
    },
    buzzAction(mult) { if (!enabled) return; if (!buzz) startBuzz(); buzzPitch(Math.max(0.6, Math.min(2.2, Number(mult) || 1.5))); },
    buzzStop() { log('buzzStop'); stopBuzz(false); },
    // CA-23: a drone (player or enemy) fell -> the props spin down and fade out (the next action spins them back up)
    buzzFall() { log('buzzFall'); stopBuzz(false, 1.1); },
    // Whoop Casino (js/casino.js): lever ratchet / clunk, reel whirr / tick / stop, coin clink, prize drop, wins
    casinoRatchet() { log('casinoRatchet'); if (!enabled) return; noise(0.025, 3200, 0, 4, 0.3); tone(1900, 1900, 0.02, 'square', 0.03); },
    casinoClunk() { log('casinoClunk'); if (!enabled) return; tone(140, 60, 0.18, 'sine', 0.32); noise(0.09, 700, 0, 1.5, 0.3); },
    casinoWhirr() { log('casinoWhirr'); if (!enabled) return; for (let i = 0; i < 3; i++) noise(0.9 + i * 0.5, 500 + i * 90, 0, 0.8, 0.07, 0.05); },
    casinoTick() { log('casinoTick'); if (!enabled) return; tone(1150, 1150, 0.018, 'triangle', 0.05); },
    casinoThunk() { log('casinoThunk'); if (!enabled) return; tone(210, 90, 0.14, 'sine', 0.32); noise(0.06, 1500, 0, 2, 0.25); },
    casinoCoin() { log('casinoCoin'); if (!enabled) return; const d = (Math.random() - 0.5) * 300; tone(2600 + d, 2600 + d, 0.16, 'sine', 0.09); tone(3900 + d, 3900 + d, 0.11, 'sine', 0.05); },
    casinoDrop() { log('casinoDrop'); if (!enabled) return; tone(300, 120, 0.15, 'sine', 0.28); noise(0.08, 900, 0, 1.5, 0.22); },
    casinoWin() { log('casinoWin'); if (!enabled) return; [523, 659, 784].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.13, i * 0.07)); },
    casinoBig() { log('casinoBig'); if (!enabled) return; [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.32, 'triangle', 0.15, i * 0.09)); for (let i = 0; i < 8; i++) { const f = 2400 + Math.random() * 2400; tone(f, f, 0.12, 'sine', 0.04, 0.5 + i * 0.05); } },
    casinoNope() { log('casinoNope'); if (!enabled) return; tone(180, 140, 0.18, 'square', 0.08); },
    shiny() {
      log('shiny'); if (!enabled) return;
      [1046.5, 1318.5, 1567.98, 1975.5, 2637.0, 3135.96].forEach((f, i) =>
        tone(f, f * 1.006, 0.46, i % 2 ? 'triangle' : 'sine', 0.20 - i * 0.015, i * 0.045));
      tone(2093.0, 2093.0, 0.55, 'sine', 0.14, 0.26);
      noise(0.18, 3200, 6200, 3.0, 0.06, 0.04, 'highpass');
    }
  };

  window.WhoopSfx = {
    init(opts = {}) {
      enabled = opts.enabled !== false;
      volume = opts.volume == null ? 0.7 : Math.max(0, Math.min(1, Number(opts.volume)));
      if (master && ctx) master.gain.setValueAtTime(enabled ? volume : 0, ctx.currentTime);
    },
    setEnabled(on) {
      enabled = !!on;
      if (!enabled) stopBuzz(true);
      if (master && ctx) master.gain.setValueAtTime(enabled ? volume : 0, ctx.currentTime);
    },
    setVolume(v) {
      volume = Math.max(0, Math.min(1, Number(v)));
      if (master && ctx) master.gain.setValueAtTime(enabled ? volume : 0, ctx.currentTime);
    },
    play(name, arg) {
      if (!SFX[name]) return;
      if (name !== 'buzzAction' && name !== 'buzzStop' && name !== 'buzzFall' && !allow(name)) { log('throttled:' + name); return; }
      SFX[name](arg);
    },
    sleep() { sleepNow(); },
    wake() { wakeIfAsleep(); },
    state() { return { enabled, volume, ctxState: ctx ? ctx.state : 'uninit', buzzing: !!buzz, voices, history: history.slice() }; }
  };
})();
