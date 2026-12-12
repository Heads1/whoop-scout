// Cosmic Invasion intro: the Gen 2 introduction cutscene (about 39 s, no skip). Robot Lady sees a comet hit the ground near her,
// you go and look, Brainulo climbs out of the crater and says the new drones are here. One canvas scene plus the tutorial's dialogue card.
// game.js owns the locked layer, the once-per-pilot flag, the failsafe timer and Back; this file draws, waits for taps and calls onDone() at the end.
// Tap to continue: whenever a dialog box is on screen the scene clock stops once its text is fully typed, and only a tap moves on.
// A tap while the text is still typing just finishes the text. Nothing on screen says so. Non-dialog moments keep their timers.
// Failsafe: game.js arms a 45 s timer that would close the scene. That timer is taken over here and turned into a watchdog that only closes the
// scene when it is stuck (no frame drawn for 45 s while playing, or art that never loads). It never counts while a dialog waits for a tap or the app is in the background.
// API: WhoopCosmic.play({ root, onDone, speed }) -> { pause(), resume(), destroy(), time(), waiting() }
(function () {
  'use strict';
  var W0 = 390, H0 = 844, TOTAL = 39.0;
  var T = { comet: 3.0, impact: 6.4, walk0: 11.6, walk1: 14.4, emerge: 14.4, end: 32.0, fadeOut: 38.2 };
  var ART = { rl: 'img/npc/robot_lady_b.webp', think: 'img/tutorial/robot_lady_tut_think.webp', mystery: 'img/tutorial/robot_lady_tut_mystery.webp',
    excited: 'img/tutorial/robot_lady_tut_excited.webp', point: 'img/tutorial/robot_lady_tut_point.webp',
    m104: 'img/mon/104-m.webp', m107: 'img/mon/107-m.webp', m111: 'img/mon/111-m.webp', m112: 'img/mon/112-m.webp', m113: 'img/mon/113-m.webp', m122: 'img/mon/122-m.webp', m128: 'img/mon/128-m.webp' };
  var LINES = [
    { s: 0.8,  e: 3.2,  who: 'ROBOT LADY', pose: 'think',   text: 'What a clear night for flying\u2026' },
    { s: 3.4,  e: 5.5,  who: 'ROBOT LADY', pose: 'mystery', text: 'Wait\u2026 is that a comet?!' },
    { s: 7.2,  e: 9.6,  who: 'ROBOT LADY', pose: 'excited', text: 'It landed right next to us!' },
    { s: 9.6,  e: 11.6, who: 'ROBOT LADY', pose: 'point',   text: 'Come on, pilot! Let\u2019s go look!' },
    { s: 15.6, e: 18.4, who: 'BRAINULO',   pose: 'm112',    text: 'Greetings, pilots! Brainulo here!' },
    { s: 18.4, e: 22.4, who: 'BRAINULO',   pose: 'm112',    text: 'We heard the soothing sounds of the 8_byte radio waves!' },
    { s: 22.4, e: 26.0, who: 'BRAINULO',   pose: 'm112',    text: 'So we came to party with the drones already here!' },
    { s: 26.0, e: 27.8, who: 'ROBOT LADY', pose: 'excited', text: 'A party? I\u2019m in!' },
    { s: 27.8, e: 31.9, who: 'BRAINULO',   pose: 'm112',    text: 'Watch out for new friends. The Cosmic Invasion has begun!' }
  ];
  var HORIZON = 500, CRATER = { x: 105, y: 560 }, RL_FEET = 640;

  var clamp = function (x, a, b) { a = a == null ? 0 : a; b = b == null ? 1 : b; return Math.min(b, Math.max(a, x)); };
  var sstep = function (x) { x = clamp(x); return x * x * (3 - 2 * x); };
  var lerp = function (a, b, k) { return a + (b - a) * k; };
  var hash = function (i, s) { var h = (i * 374761393 + (s || 0) * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  // Older / slower phones: fewer particles, a lower pixel-ratio cap, no per-frame glow, 30 fps.
  function isWeak() {
    try {
      var ua = navigator.userAgent || '', m = /Chrome\/(\d+)/.exec(ua);
      if (m && Number(m[1]) < 80) return true;
      if (navigator.deviceMemory && navigator.deviceMemory <= 2) return true;
      if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) return true;
    } catch (e) { /* ignore */ }
    return false;
  }

  // ---- failsafe takeover: game.js arms setTimeout(endCosmicIntro, 45000) (and re-arms it after a background pause). Remember that timer
  // instead of letting it fire, so a slow reader is never closed. The scene then runs its own stuck-watchdog (see play()).
  var fsIds = [], fsHooked = false, fsMs = 0;
  function isFailsafe(fn) { try { return typeof fn === 'function' && /endCosmicIntro/.test(Function.prototype.toString.call(fn)); } catch (e) { return false; } }
  function hookFailsafe() {
    if (fsHooked) return; fsHooked = true;
    var st = window.setTimeout, ct = window.clearTimeout;
    window.setTimeout = function (fn, ms) { if (isFailsafe(fn)) { fsMs = Number(ms) > 0 ? Number(ms) : 0; var id = st.call(window, function () {}, 2147483000); fsIds.push(id); return id; } return st.apply(window, arguments); };
    window.clearTimeout = function (id) { var i = fsIds.indexOf(id); if (i >= 0) fsIds.splice(i, 1); return ct.apply(window, arguments); };
  }
  function dropFailsafes() { fsIds.slice().forEach(function (id) { window.clearTimeout(id); }); fsIds = []; }
  hookFailsafe();

  var STUCK_MS = 45000, LOAD_STUCK_MS = 30000;

  function play(opts) {
    opts = opts || {};
    var root = opts.root, speed = Number(opts.speed) > 0 ? Number(opts.speed) : 1;
    var weak = opts.weak != null ? !!opts.weak : isWeak(), Q = weak ? 0.5 : 1;
    var n = function (k) { return Math.max(2, Math.round(k * Q)); };
    root.innerHTML = '<canvas class="cc-cv"></canvas><div class="tut-card cc-card"><img class="cc-portrait" alt="" draggable="false"><div class="wl-who"></div><div class="tut-line"></div></div>';
    var cv = root.querySelector('.cc-cv'), ctx = cv.getContext('2d');
    var card = root.querySelector('.cc-card'), portrait = root.querySelector('.cc-portrait'), who = root.querySelector('.wl-who'), line = root.querySelector('.tut-line');
    var IMG = {}, SIL = {}, TITLE = null;
    var cssW = 0, cssH = 0, S = 1, dpr = 1, Wl = W0, Hl = H0, OX = 0, OY = 0, L = 0, R = W0, TOP = 0, STARS = [];
    var t = 0, last = 0, paused = false, ended = false, raf = 0, started = false, curLine = null, fired = {}, loadTimer = 0;
    // dialog waits
    var li = 0, waiting = false, typedAll = false, releaseT = -1, closing = null, wall = 0, closeT = 0;
    var beat = Date.now(), loadAt = Date.now(), wd = 0;
    var fullAt = function (Ln) { return Ln.s + 0.22 + Ln.text.length / 36 + 0.05; };

    // ---- layout: 390-wide design, bottom anchored; taller phones get more sky, wider screens more side scenery
    function layout() {
      cssW = root.clientWidth || W0; cssH = root.clientHeight || H0;
      S = Math.min(cssW / W0, cssH / 760);
      Wl = cssW / S; Hl = cssH / S; OX = (Wl - W0) / 2; OY = Hl - H0; L = -OX; R = Wl - OX; TOP = -OY;
      dpr = Math.min(window.devicePixelRatio || 1, weak ? 1.25 : 2);
      cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr);
      var cnt = weak ? 80 : 150; STARS = [];
      for (var i = 0; i < cnt; i++) STARS.push({ x: L + hash(i, 1) * Wl, y: TOP + hash(i, 2) * (470 - TOP), r: 0.4 + hash(i, 3) * 1.3, ph: hash(i, 4) * 6.28, sp: 1 + hash(i, 5) * 2.5 });
      bakeTitle();
    }
    function bakeTitle() {
      var k = dpr * S, c = document.createElement('canvas'); c.width = Math.ceil(400 * k); c.height = Math.ceil(240 * k);
      var g = c.getContext('2d'); g.scale(k, k); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      [['COSMIC', -42, 74], ['INVASION', 36, 56]].forEach(function (a) {
        var txt = a[0], dy = 120 + a[1], fs = a[2];
        g.font = '900 ' + fs + 'px Nunito, Quicksand, "Segoe UI", sans-serif'; g.shadowColor = 'rgba(160,110,255,.9)'; g.shadowBlur = 24; g.lineWidth = 14; g.strokeStyle = '#3B1596'; g.strokeText(txt, 200, dy);
        g.shadowBlur = 0; var fg = g.createLinearGradient(0, dy - fs / 2, 0, dy + fs / 2); fg.addColorStop(0, '#FFFFFF'); fg.addColorStop(1, '#C7F9FF'); g.fillStyle = fg; g.fillText(txt, 200, dy);
      });
      TITLE = c;
    }
    function makeSil(key) {
      var im = IMG[key]; if (!im) return; var pad = 24, c = document.createElement('canvas'), w = im.naturalWidth, h = im.naturalHeight; c.width = w + pad * 2; c.height = h + pad * 2;
      var f = document.createElement('canvas'); f.width = w; f.height = h; var fg = f.getContext('2d'); fg.drawImage(im, 0, 0); fg.globalCompositeOperation = 'source-in'; fg.fillStyle = '#150836'; fg.fillRect(0, 0, w, h);
      var g = c.getContext('2d'); g.shadowColor = 'rgba(190,150,255,.9)'; g.shadowBlur = 16; g.drawImage(f, pad, pad); SIL[key] = c;
    }

    // ---- drawing (design coordinates; origin is the top-left of a 390x844 phone anchored to the bottom of the screen)
    function ell(x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.283); }
    function fullRect() { ctx.fillRect(L - 2, TOP - 2, Wl + 4, Hl + 4); }
    function drawSky(tt) {
      var g = ctx.createLinearGradient(0, TOP, 0, HORIZON + 40);
      g.addColorStop(0, '#080B26'); g.addColorStop(0.62, '#1E1358'); g.addColorStop(0.88, '#5A2A86'); g.addColorStop(1, '#B4568F');
      ctx.fillStyle = g; fullRect();
      ctx.fillStyle = '#FFFFFF';
      for (var i = 0; i < STARS.length; i++) { var s = STARS[i], a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(tt * s.sp + s.ph)); ctx.globalAlpha = a * clamp(1 - s.y / 620); ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill(); }
      ctx.globalAlpha = 1;
      var my = TOP + 112, mx = clamp(312, L + 60, R - 50);
      var mg = ctx.createRadialGradient(mx, my, 10, mx, my, 70); mg.addColorStop(0, 'rgba(255,244,214,.35)'); mg.addColorStop(1, 'rgba(255,244,214,0)'); ctx.fillStyle = mg; ctx.fillRect(mx - 72, my - 72, 144, 144);
      ctx.save(); ctx.beginPath(); ctx.rect(L - 4, TOP - 4, Wl + 8, Hl + 8); ctx.arc(mx + 12, my - 7, 21, 0, 6.283); ctx.clip('evenodd');
      ctx.fillStyle = '#FFF4D6'; ctx.beginPath(); ctx.arc(mx, my, 24, 0, 6.283); ctx.fill(); ctx.restore();
    }
    function camFor(tt) { var p = sstep((tt - T.walk0) / (T.walk1 - T.walk0)); return { z: lerp(1, 1.25, p), pan: lerp(0, -42, p), p: p }; }
    function withCam(cam, k, fn) { ctx.save(); var z = 1 + (cam.z - 1) * k; ctx.translate(195, 560); ctx.scale(z, z); ctx.translate(-195 - cam.pan * k, -560); fn(); ctx.restore(); }
    function ridge(seed, base, amp, step) { var pts = []; for (var x = -500; x <= 900; x += step) pts.push([x, base - amp * (0.5 + 0.5 * Math.sin(x * 0.011 + seed) * 0.6 + 0.5 * Math.sin(x * 0.027 + seed * 2.3) * 0.4)]); return pts; }
    var FAR = ridge(1.3, 500, 60, 12), MID = ridge(4.1, 512, 44, 10);
    var TREES = [], TUFTS = [], i0;
    for (i0 = 0; i0 < 36; i0++) TREES.push({ x: -430 + i0 * 36 + hash(i0, 7) * 22, h: 36 + hash(i0, 8) * 40, side: hash(i0, 9) });
    for (i0 = 0; i0 < 90; i0++) TUFTS.push({ x: -430 + hash(i0, 11) * 1250, y: HORIZON + 14 + hash(i0, 12) * 330, s: 0.6 + hash(i0, 13) });
    if (weak) { TUFTS.length = 40; }
    function drawRidge(pts, color, bottom) { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(pts[0][0], bottom); pts.forEach(function (p) { ctx.lineTo(p[0], p[1]); }); ctx.lineTo(pts[pts.length - 1][0], bottom); ctx.closePath(); ctx.fill(); }
    function drawTree(x, y, h, col) { ctx.fillStyle = col; for (var k = 0; k < 3; k++) { var w = h * (0.34 - k * 0.07), yy = y - h * (0.18 + k * 0.27); ctx.beginPath(); ctx.moveTo(x - w, yy + h * 0.3); ctx.lineTo(x, yy - h * 0.12); ctx.lineTo(x + w, yy + h * 0.3); ctx.closePath(); ctx.fill(); } ctx.fillRect(x - 2, y - 4, 4, 6); }
    function drawWorld(tt, cam) {
      withCam(cam, 0.35, function () { drawRidge(FAR, '#3A2578', 1400); });
      withCam(cam, 0.6, function () { drawRidge(MID, '#241A5C', 1400); TREES.forEach(function (tr) { drawTree(tr.x, 512 - 44 * 0.6 + 4 + tr.side * 16, tr.h * 0.7, '#171346'); }); });
      withCam(cam, 1, function () {
        var g = ctx.createLinearGradient(0, HORIZON, 0, 820); g.addColorStop(0, '#2B3F6A'); g.addColorStop(0.18, '#1C2D55'); g.addColorStop(1, '#0C1530');
        ctx.fillStyle = g; ctx.fillRect(-520, HORIZON, 1500, 1400);
        var rg = ctx.createLinearGradient(0, HORIZON - 4, 0, HORIZON + 30); rg.addColorStop(0, 'rgba(210,120,170,.35)'); rg.addColorStop(1, 'rgba(210,120,170,0)'); ctx.fillStyle = rg; ctx.fillRect(-520, HORIZON - 4, 1500, 34);
        ctx.strokeStyle = 'rgba(120,160,200,.28)';
        TUFTS.forEach(function (u) { ctx.lineWidth = 1.2 * u.s; ctx.beginPath(); ctx.moveTo(u.x - 3 * u.s, u.y); ctx.lineTo(u.x - 5 * u.s, u.y - 8 * u.s); ctx.moveTo(u.x, u.y); ctx.lineTo(u.x, u.y - 10 * u.s); ctx.moveTo(u.x + 3 * u.s, u.y); ctx.lineTo(u.x + 5 * u.s, u.y - 8 * u.s); ctx.stroke(); });
      });
    }
    function cometPos(u) { var a = 1 - u, x0 = R + 80, y0 = TOP - 40, y1 = 120 + TOP * 0.3; return [a * a * x0 + 2 * a * u * 250 + u * u * CRATER.x, a * a * y0 + 2 * a * u * y1 + u * u * CRATER.y]; }
    function drawComet(tt) {
      var u0 = (tt - T.comet) / (T.impact - T.comet); if (u0 <= 0 || u0 >= 1) return;
      var e = Math.pow(u0, 1.25), N = weak ? 30 : 46, step = 0.0085 * 46 / N, hr = 4 + 12 * e, k, f, p0, p1;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (k = N; k >= 1; k--) {
        var uk = e - k * step; if (uk < 0) continue; p0 = cometPos(uk); p1 = cometPos(uk + step);
        f = 1 - k / N; ctx.strokeStyle = 'rgba(' + Math.round(lerp(150, 120, f)) + ',' + Math.round(lerp(120, 240, f)) + ',255,' + (0.55 * f * f).toFixed(3) + ')'; ctx.lineWidth = hr * 1.5 * f + 1; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
      }
      for (var i = 0; i < n(16); i++) { k = 4 + hash(i, 21) * 40; var uu = e - k * 0.0085; if (uu < 0) continue; var pp = cometPos(uu), dx = (hash(i, 22) - 0.5) * 14 * (k / 40), dy = (hash(i, 23) - 0.5) * 14 * (k / 40); ctx.fillStyle = 'rgba(200,240,255,' + (0.8 * (1 - k / 44)).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(pp[0] + dx, pp[1] + dy, 1.6, 0, 6.283); ctx.fill(); }
      var h = cometPos(e), gg = ctx.createRadialGradient(h[0], h[1], 0, h[0], h[1], hr * 4.2); gg.addColorStop(0, 'rgba(255,255,255,.95)'); gg.addColorStop(0.25, 'rgba(160,240,255,.6)'); gg.addColorStop(1, 'rgba(120,80,255,0)'); ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(h[0], h[1], hr * 4.2, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(h[0], h[1], hr * 0.8, 0, 6.283); ctx.fill();
      ctx.restore();
    }
    function drawCraterBack(tt) {
      var d = tt - T.impact; if (d < 0) return;
      var grow = sstep(d / 0.35), glow = sstep(d / 1.4) * (0.85 + 0.15 * Math.sin(tt * 6)), x = CRATER.x, y = CRATER.y;
      ctx.fillStyle = 'rgba(8,6,28,' + (0.55 * grow).toFixed(2) + ')'; ell(x, y + 2, 78 * grow, 22 * grow); ctx.fill();
      var g = ctx.createRadialGradient(x, y - 8, 4, x, y - 8, 150); g.addColorStop(0, 'rgba(120,255,240,' + (0.55 * glow).toFixed(2) + ')'); g.addColorStop(0.45, 'rgba(150,90,255,' + (0.28 * glow).toFixed(2) + ')'); g.addColorStop(1, 'rgba(120,80,255,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 160, y - 170, 320, 340);
      ctx.fillStyle = '#3B2D78'; ell(x, y, 54 * grow, 16 * grow); ctx.fill();
      var hg = ctx.createRadialGradient(x, y + 2, 2, x, y + 2, 50); hg.addColorStop(0, 'rgba(210,255,250,' + glow.toFixed(2) + ')'); hg.addColorStop(0.5, 'rgba(70,220,230,' + (0.9 * glow).toFixed(2) + ')'); hg.addColorStop(1, '#120B3A');
      ctx.fillStyle = hg; ell(x, y + 1, 46 * grow, 12 * grow); ctx.fill();
      var beam = sstep(d / 0.2) * (1 - sstep((d - 0.9) / 1.0)) * 0.55;
      if (beam > 0.01) { var bg = ctx.createLinearGradient(0, TOP - 40, 0, y); bg.addColorStop(0, 'rgba(160,255,250,0)'); bg.addColorStop(1, 'rgba(190,255,250,' + beam.toFixed(2) + ')'); ctx.fillStyle = bg; ctx.fillRect(x - 22, TOP - 40, 44, y - TOP + 40); }
    }
    function drawCraterFront(tt) {
      var d = tt - T.impact; if (d < 0) return; var x = CRATER.x, y = CRATER.y, glow = sstep(d / 1.4), r, i;
      ctx.strokeStyle = '#5A49A6'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y, 54, 16, 0, 0.12, 3.02); ctx.stroke();
      for (r = 0; r < 2; r++) { var k = (d - r * 0.22) / 1.0; if (k > 0 && k < 1) { ctx.strokeStyle = 'rgba(200,255,250,' + (0.7 * (1 - k)).toFixed(2) + ')'; ctx.lineWidth = 4 * (1 - k) + 1; ell(x, y, 20 + 270 * k, (20 + 270 * k) * 0.26); ctx.stroke(); } }
      for (i = 0; i < n(9); i++) { var ph = ((tt - T.impact) / 3.4 + hash(i, 31)) % 1, px = x + (hash(i, 32) - 0.5) * 60 + Math.sin(ph * 5 + i) * 10, py = y - 10 - ph * 120, a = 0.22 * Math.sin(ph * 3.14) * glow, pr = 10 + ph * 24;
        var pg = ctx.createRadialGradient(px, py, 0, px, py, pr); pg.addColorStop(0, 'rgba(180,160,235,' + a.toFixed(3) + ')'); pg.addColorStop(1, 'rgba(180,160,235,0)'); ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(px, py, pr, 0, 6.283); ctx.fill(); }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < n(14); i++) { var ph2 = ((tt - T.impact) / 2.4 + hash(i, 41)) % 1, ex = x + (hash(i, 42) - 0.5) * 70 + Math.sin(ph2 * 8 + i) * 6, ey = y - ph2 * 150; ctx.fillStyle = (i % 2 ? 'rgba(140,255,240,' : 'rgba(255,170,255,') + (0.9 * (1 - ph2) * glow).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(ex, ey, 1.6, 0, 6.283); ctx.fill(); }
      ctx.restore();
    }
    function drawImpactFx(tt) {
      var d = tt - T.impact; if (d < 0 || d > 3) return; var x = CRATER.x, y = CRATER.y, i;
      for (i = 0; i < n(20); i++) { var a = hash(i, 51), vx = (a - 0.5) * 340, vy = -(160 + hash(i, 52) * 300), px = x + vx * d, py = y + vy * d + 0.5 * 760 * d * d; if (py > y + 6 && d > 0.2) continue; var rot = d * (hash(i, 53) * 14 - 7), s = 3 + hash(i, 54) * 6;
        ctx.save(); ctx.translate(px, py); ctx.rotate(rot); ctx.fillStyle = '#2A2060'; ctx.strokeStyle = 'rgba(150,255,245,.8)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-s, s * 0.6); ctx.lineTo(-s * 0.3, -s); ctx.lineTo(s, -s * 0.2); ctx.lineTo(s * 0.5, s); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
      for (i = 0; i < n(18); i++) { var age = d / 2.4; if (age > 1) break; var sx = x + (hash(i, 61) - 0.5) * 70, vx2 = (hash(i, 62) - 0.5) * 140, dx = sx + vx2 * d, dy = y - 6 - 30 * d - hash(i, 63) * 50 * age, r = 10 + age * (26 + hash(i, 64) * 18);
        var dg = ctx.createRadialGradient(dx, dy, 0, dx, dy, r); dg.addColorStop(0, 'rgba(190,170,235,' + (0.5 * (1 - age)).toFixed(3) + ')'); dg.addColorStop(1, 'rgba(190,170,235,0)'); ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(dx, dy, r, 0, 6.283); ctx.fill(); }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (i = 0; i < n(28); i++) { var an = hash(i, 71) * 6.283, sp = 120 + hash(i, 72) * 260, qx = x + Math.cos(an) * sp * d, qy = y - 10 + Math.sin(an) * sp * d * 0.55 - 120 * d + 420 * d * d, life = 1 - d / 1.3; if (life <= 0) continue; ctx.fillStyle = (i % 3 ? 'rgba(170,255,245,' : 'rgba(255,255,255,') + life.toFixed(2) + ')'; ctx.beginPath(); ctx.arc(qx, qy, 2, 0, 6.283); ctx.fill(); }
      ctx.restore();
    }
    function shadow(x, y, rx, a) { ctx.fillStyle = 'rgba(5,6,24,' + a + ')'; ell(x, y, rx, rx * 0.2); ctx.fill(); }
    function drawRL(tt) {
      var walking = tt > T.walk0 && tt < T.walk1 + 0.2, wp = clamp((tt - T.walk0) / (T.walk1 - T.walk0));
      var x = 275 - 40 * sstep(wp), bob = Math.sin(tt * 2.2) * 2, rot = 0, y = RL_FEET;
      if (walking) { bob = -Math.abs(Math.sin(tt * 8)) * 7; rot = Math.sin(tt * 8) * 0.025; }
      if (tt > T.comet + 0.3 && tt < T.impact) rot = -0.03 * sstep((tt - T.comet - 0.3) / 0.6);
      var hd = tt - T.impact; if (hd > 0 && hd < 0.5) y -= 18 * Math.sin(hd / 0.5 * 3.14);
      var s = 0.36;
      shadow(x, RL_FEET + 2, 52, 0.38);
      ctx.save(); ctx.translate(x, y + bob); ctx.rotate(rot); ctx.drawImage(IMG.rl, -300 * s, -772 * s, 600 * s, 800 * s); ctx.restore();
      var a = sstep((tt - 3.3) / 0.2) * (1 - sstep((tt - 5.4) / 0.25)) + sstep((tt - T.impact) / 0.15) * (1 - sstep((tt - 7.9) / 0.25));
      if (a > 0.01) { var px = x + 38, py = y - 330 + bob - 8 * (1 - sstep((tt - 3.3) / 0.25)); ctx.save(); ctx.globalAlpha = clamp(a); ctx.fillStyle = '#7C3AED'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px, py, 15, 0, 6.283); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#FFFFFF'; ctx.font = '900 22px Nunito, Quicksand, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', px, py + 1); ctx.restore(); }
    }
    function star(x, y, r) { ctx.beginPath(); for (var i = 0; i < 8; i++) { var rr = i % 2 ? r * 0.35 : r, a = i / 8 * 6.283 - 1.57; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); }
    function drawBrainulo(tt) {
      var d = tt - T.emerge; if (d < 0) return;
      var k = sstep(d / 1.5), pop = d > 1.5 ? 0 : Math.sin(clamp(d / 1.5) * 3.14), x = CRATER.x, y = CRATER.y;
      var hx = 108, hy = 440 + Math.sin(tt * 2.3) * 6, cx = lerp(x, hx, k), cy = lerp(y + 10, hy, k), sc = lerp(0.12, 0.44, k) * (1 + 0.08 * pop);
      var gl = ctx.createRadialGradient(cx, cy, 5, cx, cy, 150 * k + 20); gl.addColorStop(0, 'rgba(150,255,245,' + (0.5 * k).toFixed(2) + ')'); gl.addColorStop(1, 'rgba(150,255,245,0)'); ctx.fillStyle = gl; ctx.fillRect(cx - 170, cy - 170, 340, 340);
      shadow(x + 8, y + 30, 70 * k, 0.28 * k);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.sin(tt * 1.7) * 0.05 + (1 - k) * 0.5); ctx.globalAlpha = clamp(d / 0.4); ctx.drawImage(IMG.m112, -192 * sc, -192 * sc, 384 * sc, 384 * sc); ctx.restore();
      var sd = d - 1.2;
      if (sd > 0 && sd < 0.9) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (var i = 0; i < n(14); i++) { var a = i / n(14) * 6.283 + 0.3, r = 40 + 130 * sd; ctx.fillStyle = 'rgba(210,255,250,' + (1 - sd / 0.9).toFixed(2) + ')'; star(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8, 6 * (1 - sd / 0.9) + 1.5); } ctx.restore(); }
    }
    function drawEnd(tt) {
      var d = tt - T.end; if (d < 0) return; var a = sstep(d / 0.5), i;
      ctx.save(); ctx.globalAlpha = a;
      var g = ctx.createRadialGradient(195, 380 + OY / 2, 20, 195, 420 + OY / 2, 620 + Math.max(0, OY)); g.addColorStop(0, '#4A1FA0'); g.addColorStop(0.5, '#1E0F5E'); g.addColorStop(1, '#070418'); ctx.fillStyle = g; fullRect();
      for (i = 0; i < 5; i++) { var nx = L + 40 + hash(i, 81) * (Wl - 80), ny = TOP + 120 + hash(i, 82) * (Hl - 240), nr = 90 + hash(i, 83) * 90, ng = ctx.createRadialGradient(nx, ny, 0, nx, ny, nr); ng.addColorStop(0, i % 2 ? 'rgba(70,200,230,.16)' : 'rgba(200,90,230,.18)'); ng.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = ng; ctx.fillRect(nx - nr, ny - nr, nr * 2, nr * 2); }
      ctx.fillStyle = '#FFF';
      for (i = 0; i < (weak ? 60 : 120); i++) { var sp = 6 + hash(i, 91) * 22, sx = L + hash(i, 92) * Wl, sy = TOP + (hash(i, 93) * Hl + d * sp) % Hl, sr = 0.5 + hash(i, 94) * 1.4; ctx.globalAlpha = a * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(tt * 2 + i))); ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 6.283); ctx.fill(); }
      ctx.globalAlpha = a; ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (i = 0; i < n(5); i++) { var ph = ((d / 2.6) + hash(i, 95)) % 1, x0 = L + 40 + hash(i, 96) * (Wl + 30) - ph * 260, y0 = TOP - 60 + ph * 520 + hash(i, 97) * 200, lg = ctx.createLinearGradient(x0, y0, x0 + 90, y0 - 90); lg.addColorStop(0, 'rgba(255,255,255,.8)'); lg.addColorStop(1, 'rgba(150,230,255,0)'); ctx.strokeStyle = lg; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + 90, y0 - 90); ctx.stroke(); }
      ctx.restore();
      ctx.translate(0, -OY / 2);
      var keys = [['m104', 80, 420, 120], ['m107', 310, 420, 120], ['m111', 58, 548, 112], ['m113', 332, 548, 112], ['m122', 92, 700, 112], ['m128', 298, 700, 112]];
      keys.forEach(function (kk, idx) { var key = kk[0], e = sstep((d - 0.9 - idx * 0.22) / 0.5); if (e <= 0 || !SIL[key]) return; var by = Math.sin(tt * 2 + idx * 1.3) * 6, ox = (1 - e) * (idx % 2 ? 200 : -200), sz = kk[3] * (SIL[key].width / 384); ctx.globalAlpha = a * e; ctx.drawImage(SIL[key], kk[1] - sz / 2 + ox, kk[2] - sz / 2 + by, sz, sz); });
      var e2 = sstep((d - 0.5) / 0.5), by2 = Math.sin(tt * 2.3) * 6;
      if (e2 > 0) { ctx.globalAlpha = a * e2; var sc = 190 * (0.8 + 0.2 * e2), gg = ctx.createRadialGradient(195, 580, 5, 195, 580, 170); gg.addColorStop(0, 'rgba(150,255,245,.35)'); gg.addColorStop(1, 'rgba(150,255,245,0)'); ctx.fillStyle = gg; ctx.fillRect(25, 410, 340, 340); ctx.drawImage(IMG.m112, 195 - sc / 2, 580 - sc / 2 + by2, sc, sc); }
      var te = sstep((d - 0.3) / 0.6), pop2 = 1 + 0.12 * Math.sin(clamp((d - 0.3) / 0.9) * 3.14) * (1 - clamp((d - 0.3) / 0.9));
      if (te > 0 && TITLE) { var sk = pop2 * (0.85 + 0.15 * te); ctx.globalAlpha = a * te; ctx.save(); ctx.translate(195, 232); ctx.scale(sk, sk); ctx.drawImage(TITLE, -200, -120, 400, 240); ctx.restore(); }
      ctx.restore();
    }

    // ---- dialogue card (DOM; same look as the tutorial's card)
    function showLine(Ln) {
      if (curLine !== Ln) { curLine = Ln; who.textContent = Ln.who; portrait.className = 'cc-portrait' + (Ln.pose.charAt(0) === 'm' ? ' drone' : ''); portrait.src = ART[Ln.pose]; }
    }
    function updateCard(tt) {
      var Ln = null, i;
      for (i = 0; i < LINES.length; i++) if (tt >= LINES[i].s && tt < LINES[i].e) { Ln = LINES[i]; break; }
      if (Ln && i < li) Ln = null;                                   // already dismissed by a tap
      if (!Ln && closing) {                                           // fade the dismissed box out over 0.2 s (wall clock, scene clock may be held)
        var k = (wall - closing.at) / 0.2;
        if (k < 1) { card.style.opacity = (1 - sstep(k)).toFixed(3); return; }
        closing = null;
      }
      if (!Ln) { card.style.opacity = 0; curLine = null; return; }
      showLine(Ln);
      var inK = sstep((tt - Ln.s) / 0.22), outK = (Ln.e - tt < 0.2 && !waiting && releaseT < 0) ? 1 - sstep((tt - (Ln.e - 0.2)) / 0.2) : 1;
      card.style.opacity = Math.min(inK, outK).toFixed(3); card.style.transform = 'translateY(' + ((1 - inK) * 16).toFixed(1) + 'px)';
      var n = typedAll ? Ln.text.length : Math.max(0, Math.floor((tt - Ln.s - 0.22) * 36));
      line.textContent = Ln.text.slice(0, n);
    }

    // ---- tap to continue
    function currentLine() { var Ln = LINES[li]; return Ln && t >= Ln.s && t < Ln.e ? Ln : null; }
    var downX = 0, downY = 0, downOk = false;
    function onDown(ev) { downOk = true; downX = ev.clientX; downY = ev.clientY; }
    function onUp(ev) {
      if (!downOk) return; downOk = false;
      if (Math.abs(ev.clientX - downX) > 12 || Math.abs(ev.clientY - downY) > 12) return;   // a swipe is not a tap
      onTap();
    }
    function onTap() {
      if (ended || paused) return;
      var Ln = currentLine(); if (!Ln) return;                         // nothing to advance outside a dialog box
      if (!waiting) {                                                  // still typing: finish the text, never skip ahead
        if (t >= Ln.s + 0.22) typedAll = true;                          // show the rest of the text; the clock keeps its own pace
        return;
      }
      // fully shown: move on
      waiting = false; typedAll = false; li++;
      closing = { at: wall };
      releaseT = Ln.e;                                                 // let the scene clock run on from the line's own end
    }
    function sfx(name, at, tt) { if (tt >= at && !fired[name]) { fired[name] = 1; try { if (window.WhoopSfx) window.WhoopSfx.play(name); } catch (e) { /* silent */ } } }

    function draw(tt) {
      if (root.clientWidth !== cssW || root.clientHeight !== cssH) layout();
      var k = dpr * S; ctx.setTransform(k, 0, 0, k, k * OX, k * OY);
      var cam = camFor(tt), sd = tt - T.impact;
      ctx.save();
      if (sd > 0 && sd < 1.5) { var am = 13 * Math.exp(-sd * 3.2); ctx.translate(Math.sin(sd * 70) * am, Math.cos(sd * 83) * am * 0.7); }
      drawSky(tt); drawWorld(tt, cam);
      withCam(cam, 1, function () { drawCraterBack(tt); drawRL(tt); drawBrainulo(tt); drawCraterFront(tt); drawImpactFx(tt); });
      drawComet(tt);
      ctx.restore();
      if (sd > -0.05 && sd < 0.9) { var f = sd < 0 ? 0 : (sd < 0.08 ? 1 : 1 - (sd - 0.08) / 0.8); ctx.fillStyle = 'rgba(235,255,255,' + (0.95 * clamp(f)).toFixed(3) + ')'; fullRect(); }
      drawEnd(tt);
      var ed = tt - T.end;
      if (ed > -0.1 && ed < 0.7) { ctx.fillStyle = 'rgba(210,190,255,' + (0.8 * clamp(ed < 0 ? 0 : 1 - ed / 0.6)).toFixed(3) + ')'; fullRect(); }
      var fa = Math.max(1 - sstep(tt / 0.8), sstep((tt - T.fadeOut) / 0.8));
      if (fa > 0) { ctx.fillStyle = 'rgba(0,0,0,' + fa.toFixed(3) + ')'; fullRect(); }
      updateCard(tt);
      sfx('launch', T.comet, tt); sfx('crit', T.impact, tt); sfx('super', T.emerge + 0.9, tt); sfx('levelup', T.end, tt);
    }

    // ---- loop: the clock only advances while the app is on screen (pause/resume), long frame gaps are clamped
    function finish() {
      if (ended) return; ended = true; clearTimeout(loadTimer); if (raf) cancelAnimationFrame(raf); raf = 0; clearInterval(wd); wd = 0;
      root.removeEventListener('pointerdown', onDown); root.removeEventListener('pointerup', onUp); dropFailsafes();
      try { if (opts.onDone) opts.onDone(); } catch (e) { /* ignore */ }
    }
    function frame(now) {
      raf = 0; if (ended || paused) return;
      if (!root.isConnected) { finish(); return; }
      if (weak && last && now - last < 30) { raf = requestAnimationFrame(frame); return; }
      var dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now; wall += dt;
      beat = Date.now();
      try {
        if (!waiting) {
          t += dt * speed;
          var Ln = LINES[li];
          if (Ln && t >= fullAt(Ln)) { t = fullAt(Ln); waiting = true; typedAll = true; }   // (also catches a slow frame that jumped past the line)   // hold on the fully typed box
          if (releaseT >= 0 && t >= releaseT) releaseT = -1;
        }
        if (t >= TOTAL) { draw(TOTAL); finish(); return; }
        draw(t);
      } catch (e) { try { console.warn('cosmic intro', e); } catch (e2) { /* ignore */ } finish(); return; }
      raf = requestAnimationFrame(frame);
    }
    // watchdog: closes the scene only if it is stuck. Not while a dialog waits for a tap, not while the app is in the background.
    function watchdog() {
      if (ended) return;
      if (!root.isConnected) { finish(); return; }
      if (paused || document.visibilityState === 'hidden') { beat = Date.now(); return; }
      if (!started) { if (Date.now() - loadAt > LOAD_STUCK_MS) finish(); return; }
      if (waiting) { beat = Date.now(); return; }
      if (Date.now() - beat > (fsMs || STUCK_MS)) finish();
    }
    function begin() {
      if (started || ended) return; started = true; clearTimeout(loadTimer);
      try { Object.keys(IMG).forEach(function (k) { if (/^m1/.test(k)) makeSil(k); }); if (!IMG.rl || !IMG.m112) throw new Error('art missing'); layout(); } catch (e) { finish(); return; }
      if (!paused) raf = requestAnimationFrame(frame);
    }
    var keys = Object.keys(ART), left = keys.length;
    keys.forEach(function (k) { var im = new Image(); im.onload = im.onerror = function () { if (im.naturalWidth) IMG[k] = im; if (--left === 0) begin(); }; im.src = ART[k]; });
    loadTimer = setTimeout(begin, 4000);
    root.addEventListener('pointerdown', onDown); root.addEventListener('pointerup', onUp);
    wd = setInterval(watchdog, 1000);
    return {
      pause: function () { if (paused || ended) return; paused = true; if (raf) cancelAnimationFrame(raf); raf = 0; },
      resume: function () { if (!paused || ended) return; paused = false; last = 0; beat = Date.now(); if (started && !raf) raf = requestAnimationFrame(frame); },
      destroy: function () { if (ended) return; ended = true; clearTimeout(loadTimer); if (raf) cancelAnimationFrame(raf); raf = 0; clearInterval(wd); wd = 0; root.removeEventListener('pointerdown', onDown); root.removeEventListener('pointerup', onUp); },
      time: function () { return t; },
      waiting: function () { return waiting; },
      get ended() { return ended; }
    };
  }
  window.WhoopCosmic = { play: play, TOTAL: TOTAL, LINES: LINES };
})();
