/* Whoop Scout: Whoop Casino slot machine screen (UI + animation only).
   game.js owns the economy and the save: it opens a layer and calls WSCasino.mount(root, api).
   Layered art in img/casino/ (machine body with a see-through reel window, 3-piece lever, reel strip + blurred strip,
   tray lip, prize capsules). Reels are drawn as curved drums (cylinder projection) on a canvas behind the glass.
   Sounds go through WhoopSfx (casino* voices) so the game's sound toggle and volume apply. */
(function () {
  'use strict';
  var IMG = 'img/casino/';
  var WIN = { x: 126, y: 419, w: 389, h: 231 };       // reel window in machine_body.webp pixels
  var HUB = { x: 626, y: 548 }, L = 318, TH_MAX = 2.5;   // front-view lever: its pivot sits on the chrome axle housing on the right side of the cabinet
  var BALL = 96, SHAFT_W = 31, SLEEVE_W = 41, PERSP = 1250;   // red ball diameter, shaft width, gold clamp width (stage px), perspective distance
  var LV = { x: 520, y: 140, w: 192, h: 800 };                // lever canvas box (stage px)
  var CHUTE = { x: 132, y: 805, w: 318, h: 190 };     // payout chute opening + tray (clip box)
  var FLOOR = 948 - CHUTE.y;
  var STAGE_W = 712, STAGE_H = 1060;
  // The 21 bulbs painted on the arch of machine_body.webp (stage px, in order round the arch, left foot to right foot). Each gets a small
  // dark "bulb off" disc laid over the painted one; CSS opacity animations fade the discs (compositor only, no canvas work, no JS per frame).
  var ARCH = [[88,329],[75,287],[59,242],[53,194],[63,147],[88,105],[126,72],[170,49],[218,33],[270,24],[322,21],[374,24],[425,33],[473,48],[517,72],[555,105],[580,147],[590,194],[584,242],[566,286],[555,328]];
  var ORDER = ['drone', 'coin', 'xp', 'cherry', 'shiny', 'coin', 'rare', 'xp', 'coinstack', 'epic', 'cherry', 'giftcard'];
  var CELL = 200, STRIP = CELL * ORDER.length, PHI = 1.15;
  var VMAX = 2600, D_STOP = 520, OV = 30;

  var WRAP_PAD = 320;   // rows of the strip repeated under it so a source rect that runs past the end still reads the strip's top (same pixels as the old double-height copy)
  var stripCache = null;
  function loadStrips(cb) {
    if (stripCache) { cb(stripCache); return; }
    var n = 0, out = {};
    ['reel_strip', 'reel_strip_blur'].forEach(function (k) {
      var im = new Image();
      im.onload = im.onerror = function () {
        var c = document.createElement('canvas'); c.width = im.naturalWidth || CELL; c.height = (im.naturalHeight || STRIP) + WRAP_PAD;   // b110: was 2x the strip (200x4800): over the 4096 px GPU texture limit of many phones
        var g = c.getContext('2d'); try { g.drawImage(im, 0, 0); g.drawImage(im, 0, im.naturalHeight); } catch (e) { }
        out[k] = c;
        if (++n === 2) { stripCache = out; cb(out); }
      };
      im.src = IMG + k + '.webp';
    });
  }
  var leverImgs = null;
  function loadLeverImgs(cb) {
    if (leverImgs) { cb(leverImgs); return; }
    var n = 0, out = {};
    ['shaft', 'ball'].forEach(function (k) {
      var im = new Image();
      im.onload = im.onerror = function () { out[k] = im; if (++n === 2) { leverImgs = out; cb(out); } };
      im.src = IMG + 'lever_' + k + '.webp';
    });
  }
  // ---- small animation helper: Web Animations when the WebView has them, a requestAnimationFrame tween when it doesn't ----
  function bez(x1, y1, x2, y2) {
    return function (t) {
      if (t <= 0) return 0; if (t >= 1) return 1;
      var lo = 0, hi = 1, m = 0.5, i;
      for (i = 0; i < 24; i++) { m = (lo + hi) / 2; var x = 3 * (1 - m) * (1 - m) * m * x1 + 3 * (1 - m) * m * m * x2 + m * m * m; if (x < t) lo = m; else hi = m; }
      m = (lo + hi) / 2; return 3 * (1 - m) * (1 - m) * m * y1 + 3 * (1 - m) * m * m * y2 + m * m * m;
    };
  }
  var EASES = { 'ease-out': bez(0, 0, 0.58, 1), 'ease-in': bez(0.42, 0, 1, 1), 'ease-in-out': bez(0.42, 0, 0.58, 1) };
  function easeFn(e) {
    if (e && EASES[e]) return EASES[e];
    var m = /cubic-bezier\(([^)]+)\)/.exec(e || '');
    if (m) { var a = m[1].split(',').map(parseFloat); return bez(a[0], a[1], a[2], a[3]); }
    return function (t) { return t; };
  }
  var NUM = /-?\d*\.?\d+/g;
  function lerpStr(a, b, t) { var na = a.match(NUM) || [], i = 0; return b.replace(NUM, function (y) { var x = parseFloat(na[i++]); return (x + (parseFloat(y) - x) * t).toFixed(3); }); }
  // frames: [{transform, opacity, offset?}] with the same transform functions in every frame. Always keeps the last frame (fill: both).
  function tween(el, frames, o, isAlive) {
    var dur = o.duration || 1, delay = o.delay || 0, done = o.onfinish;
    if (typeof el.animate === 'function') {
      try { var an = el.animate(frames, { duration: dur, delay: delay, fill: 'both', easing: o.easing || 'linear' }); if (done) an.onfinish = done; return; } catch (e) { /* fall through to the tween */ }
    }
    var n = frames.length, offs = frames.map(function (f, i) { return f.offset != null ? f.offset : i / (n - 1); }), fe = easeFn(o.easing), t0 = null;
    function apply(u) {
      var i = 0; while (i < n - 2 && u > offs[i + 1]) i++;
      var a = frames[i], b = frames[i + 1], span = offs[i + 1] - offs[i], k = span > 0 ? (u - offs[i]) / span : 1; k = Math.max(0, Math.min(1, k));
      if (a.transform != null) el.style.transform = el.style.webkitTransform = lerpStr(a.transform, b.transform, k);
      if (a.opacity != null) el.style.opacity = (+a.opacity + (+b.opacity - +a.opacity) * k).toFixed(3);
    }
    apply(0);
    function step(now) {
      if (!isAlive()) return;
      if (t0 == null) t0 = now;
      var el_ = now - t0 - delay; if (el_ < 0) { requestAnimationFrame(step); return; }
      var p = Math.min(1, el_ / dur); apply(fe(p));
      if (p < 1) requestAnimationFrame(step); else if (done) done();
    }
    requestAnimationFrame(step);
  }
  function sfx(name) { try { if (window.WhoopSfx) window.WhoopSfx.play(name); } catch (e) { } }   // a sound problem must never stop the animation
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }

  function mount(root, api) {
    var host = root.querySelector('.casino-screen');
    host.insertAdjacentHTML('beforeend',
      '<div class="casino-bg"></div><div class="casino-msg" id="cas-msg"></div>' +
      '<div class="casino-stage" id="cas-stage">' +
        '<canvas class="cas-reels" id="cas-reels"></canvas>' +
        '<img class="cas-abs" src="' + IMG + 'machine_body.webp" style="left:0;top:0;width:649px;height:1059px" alt="" draggable="false">' +
        '<div class="cas-arch" id="cas-arch">' + [0, 1, 2, 3].map(function (g) { return '<b class="g' + g + '">' + ARCH.map(function (b, i) { return i % 4 === g ? '<i style="left:' + b[0] + 'px;top:' + b[1] + 'px"></i>' : ''; }).join('') + '</b>'; }).join('') + '</div>' +
        '<div class="cas-sign" id="cas-sign"><div class="cas-sign-plate"><i class="cas-bulb l1"></i><i class="cas-bulb l2"></i><span class="cas-sign-lbl">PER PULL</span><i class="cas-sign-sep"></i><span class="cas-sign-price"><img src="' + IMG + 'coin.webp" alt="" draggable="false"><span id="cas-price"></span></span><i class="cas-bulb r1"></i><i class="cas-bulb r2"></i></div></div>' +
        '<div class="cas-chute" id="cas-chute"></div>' +
        '<img class="cas-abs" src="' + IMG + 'tray_lip.webp" style="left:95px;top:944px;width:385px;height:46px" alt="" draggable="false">' +
        '<div class="cas-fx" id="cas-fx"></div>' +
        '<div class="cas-lever" id="cas-lever"><canvas class="cas-lever-cv" id="cas-lever-cv"></canvas></div>' +
        '<div class="cas-lever-hit" id="cas-hit"></div>' +
      '</div>');
    var q = function (id) { return host.querySelector('#' + id); };
    var stage = q('cas-stage'), cv = q('cas-reels'), ctx = cv.getContext('2d'), msg = q('cas-msg'), hit = q('cas-hit'), lever = q('cas-lever');
    var buxEl = root.querySelector('#cas-bux');
    var S = 1, dpr = 1, shadeGrad = null, specGrad = null, sharp = null, blurred = null;
    var reels = [0, 4, 9].map(function (i) { return { off: i * CELL + CELL / 2, v: 0, mode: 'idle', win: false }; });
    var spinning = false, spinT = 0, result = null, flash = 0, flashT = 0, shownBux = api.bux();
    var th = 0, thv = 0, leverMode = 'rest', dragging = false, grabDy = 0, armed = false, downAt = 0, autoT = 0;
    var items = [], alive = true, raf = 0, last = 0, msgT = 0;

    function setBux(v) { shownBux = v; if (buxEl) buxEl.textContent = '$H ' + fmt(v); }
    function layout() {
      var r = host.getBoundingClientRect(); var vw = r.width || window.innerWidth, vh = r.height || window.innerHeight;
      var topPad = 64;
      S = Math.min(vw / STAGE_W, (vh - topPad - 8) / (STAGE_H + 5));
      var w = STAGE_W * S, h = STAGE_H * S;
      stage.style.transform = 'scale(' + S + ')';
      stage.style.left = ((vw - w) / 2 + 4 * S) + 'px';
      var top = vh - h - 6; stage.style.top = top + 'px';
      msg.style.top = Math.max(topPad, top - 58) + 'px';
      dpr = Math.min(3, window.devicePixelRatio || 1);
      cv.style.left = WIN.x + 'px'; cv.style.top = WIN.y + 'px'; cv.style.width = WIN.w + 'px'; cv.style.height = WIN.h + 'px';
      cv.width = Math.max(2, Math.round(WIN.w * S * dpr)); cv.height = Math.max(2, Math.round(WIN.h * S * dpr));
      buildShade(); invalidateReels();
      var c = q('cas-chute'); c.style.left = CHUTE.x + 'px'; c.style.top = CHUTE.y + 'px'; c.style.width = CHUTE.w + 'px'; c.style.height = CHUTE.h + 'px';
      hit.style.left = (HUB.x - 80) + 'px'; hit.style.top = (HUB.y - L - 80) + 'px'; hit.style.width = '160px'; hit.style.height = (L + 150) + 'px';
      var lc = q('cas-lever-cv'); lc.style.left = LV.x + 'px'; lc.style.top = LV.y + 'px'; lc.style.width = LV.w + 'px'; lc.style.height = LV.h + 'px';
      lc.width = Math.max(2, Math.round(LV.w * S * dpr)); lc.height = Math.max(2, Math.round(LV.h * S * dpr));
      var pr = q('cas-price'); if (pr) pr.textContent = '$H ' + fmt(api.cost);
      drawLever();
    }
    function buildShade() {
      var H = cv.height, R = H / (2 * Math.sin(PHI));
      shadeGrad = ctx.createLinearGradient(0, 0, 0, H); specGrad = ctx.createLinearGradient(0, 0, 0, H);
      for (var k = 0; k <= 24; k++) {
        var y = k / 24 * H, phi = Math.asin(Math.max(-1, Math.min(1, (y - H / 2) / R)));
        var t = Math.min(1, Math.abs(Math.sin(phi)) / Math.sin(PHI)), u = Math.max(0, Math.min(1, (t - 0.3) / 0.7)); u = u * u * (3 - 2 * u);
        shadeGrad.addColorStop(k / 24, 'rgba(14,4,24,' + (0.88 * u).toFixed(3) + ')');
        specGrad.addColorStop(k / 24, 'rgba(255,255,255,' + (0.26 * Math.exp(-Math.pow((phi + 0.45) / 0.14, 2))).toFixed(3) + ')');
      }
    }
    // Reel canvas painter. Pixel output is unchanged; what changed is when it runs (it used to repaint ~500 drawImage calls EVERY frame
    // forever, even with the reels at rest). paintBase = the three curved reels (strip rows + shading), paintFlash = the win outline
    // (inside each reel, never reaching the next one, so painting it after all three reels equals painting it after each), paintTop =
    // chrome dividers, glass glare, inner shadow, side arrows.
    var baseCv = null, baseCtx = null, baseOk = false, staticDrawn = false;
    // b110 casino freeze (always mid-spin): while the reels move the painter used to issue one drawImage per 2-px row (~600 a frame,
    // from a 200x4800 source canvas). Rows where the drum curve is (almost) straight are now drawn as one stretched piece: the curve
    // is followed to within 0.2 source px, so the picture is the same (the old rows were themselves straight 2-px pieces), with ~6x fewer
    // draws. Segment ends sit on the same 2-px row grid. Built once per canvas size. Only while a reel moves: the reels at rest (and the
    // win-pulse cache) are still painted row by row, so the still picture is exactly the old one.
    var segKey = '', segCache = null, rowMode = 'auto', gradKey = '', gradCache = null;
    function rowSegs(H, R, Rs, step) {
      var key = H + '|' + R + '|' + Rs + '|' + step;
      if (key === segKey) return segCache;
      var ys = [], y, out = [];
      for (y = 0; y < H; y += step) ys.push(y);
      ys.push(y);
      var pf = function (yy) { return Rs * Math.asin(Math.max(-1, Math.min(1, (yy - H / 2) / R))); }, pv = ys.map(pf);
      var a = 0;
      while (a < ys.length - 1) {
        var b = a + 1;
        while (b + 1 < ys.length && ys[b + 1] - ys[a] <= 96 && pv[b + 1] - pv[a] <= 240) {
          var ok = true, nb = b + 1;
          for (var m = a + 1; m < nb; m++) { var t = (ys[m] - ys[a]) / (ys[nb] - ys[a]); if (Math.abs(pv[a] + (pv[nb] - pv[a]) * t - pv[m]) > 0.2) { ok = false; break; } }
          if (!ok) break; b = nb;
        }
        out.push(ys[a], ys[b], pv[a], pv[b]); a = b;
      }
      segKey = key; segCache = out; return out;
    }
    function stripRect(g2, src, v, hs, dx, dy, dw, dh) {   // source rect that runs past the padded copy (never with the shipped sizes): split it
      var lim = src.height;
      if (v + hs <= lim) { g2.drawImage(src, 0, v, CELL, hs, dx, dy, dw, dh); return; }
      var h1 = Math.max(0, STRIP - v), f = h1 / hs;
      if (h1 > 0) g2.drawImage(src, 0, v, CELL, h1, dx, dy, dw, dh * f);
      g2.drawImage(src, 0, 0, CELL, hs - h1, dx, dy + dh * f, dw, dh * (1 - f));
    }
    function grads(W, H, g, rw) {   // the per-reel edge shading gradients and the glass/chrome gradients depend on the canvas size only
      var key = W + 'x' + H;
      if (key === gradKey) return gradCache;
      var edge = [];
      for (var i = 0; i < 3; i++) {
        var x = g + i * (rw + g), eg = ctx.createLinearGradient(x, 0, x + rw, 0);
        eg.addColorStop(0, 'rgba(10,0,20,.45)'); eg.addColorStop(0.1, 'rgba(10,0,20,0)'); eg.addColorStop(0.9, 'rgba(10,0,20,0)'); eg.addColorStop(1, 'rgba(10,0,20,.45)');
        edge.push(eg);
      }
      gradKey = key; gradCache = { edge: edge }; return gradCache;
    }
    function paintBase(g2, noShade) {
      var W = cv.width, H = cv.height;
      g2.globalAlpha = 1; g2.fillStyle = '#160822'; g2.fillRect(0, 0, W, H);
      if (!sharp) return false;
      var g = W * 0.035, rw = (W - 4 * g) / 3, k = CELL / rw, R = H / (2 * Math.sin(PHI)), Rs = R * k;
      var step = Math.max(1, Math.round(dpr * 0.75)), merged = rowMode === 'merged' || (rowMode === 'auto' && (reels[0].mode !== 'idle' || reels[1].mode !== 'idle' || reels[2].mode !== 'idle')), segs = merged ? rowSegs(H, R, Rs, step) : null, gr = grads(W, H, g, rw);
      for (var i = 0; i < 3; i++) {
        var r = reels[i], x = g + i * (rw + g);
        var blurA = Math.min(1, Math.max(0, (Math.abs(r.v) - 500) / 1700));
        var srcs = blurA > 0.97 ? [[blurred, 1]] : blurA < 0.03 ? [[sharp, 1]] : [[sharp, 1], [blurred, blurA]];
        var base = ((r.off % STRIP) + STRIP) % STRIP;
        for (var s = 0; s < srcs.length; s++) {
          g2.globalAlpha = srcs[s][1];
          if (segs) {
            for (var j = 0; j < segs.length; j += 4) {
              var ya = segs[j], yb = segs[j + 1], sp0 = segs[j + 2], hs = Math.max(0.5, segs[j + 3] - sp0);
              var vv = base + sp0; vv = ((vv % STRIP) + STRIP) % STRIP;
              stripRect(g2, srcs[s][0], vv, hs, x, ya, rw, (yb - ya) + 0.5);
            }
          } else for (var y = 0; y < H; y += step) {   // one draw per row: reels at rest
            var p0 = Math.asin(Math.max(-1, Math.min(1, (y - H / 2) / R))), p1 = Math.asin(Math.max(-1, Math.min(1, (y + step - H / 2) / R)));
            var v = base + Rs * p0; v = ((v % STRIP) + STRIP) % STRIP;
            stripRect(g2, srcs[s][0], v, Math.max(0.5, Rs * (p1 - p0)), x, y, rw, step + 0.5);
          }
        }
        g2.globalAlpha = 1;
        if (noShade) continue;
        g2.fillStyle = shadeGrad; g2.fillRect(x, 0, rw, H);
        g2.fillStyle = specGrad; g2.fillRect(x, 0, rw, H);
        g2.fillStyle = gr.edge[i]; g2.fillRect(x, 0, rw, H);
      }
      return true;
    }
    function paintFlash(g2) {
      if (!(flash > 0)) return;
      var W = cv.width, H = cv.height, g = W * 0.035, rw = (W - 4 * g) / 3, sc = S * dpr * 2;
      for (var i = 0; i < 3; i++) {
        if (!reels[i].win) continue;
        var x = g + i * (rw + g), a = 0.35 + 0.35 * Math.sin(flashT * 14);
        g2.strokeStyle = 'rgba(255,214,74,' + (a * flash).toFixed(3) + ')'; g2.lineWidth = 4 * sc;
        g2.strokeRect(x + 3 * dpr, H / 2 - rw * 0.55, rw - 6 * dpr, rw * 1.1);
      }
    }
    function paintTop(g2) {
      var W = cv.width, H = cv.height, g = W * 0.035, rw = (W - 4 * g) / 3, sc = S * dpr * 2;
      for (var j = 0; j < 4; j++) {
        var dx = j * (rw + g), cg = g2.createLinearGradient(dx, 0, dx + g, 0);
        cg.addColorStop(0, '#3a2a40'); cg.addColorStop(0.35, '#d9d4e6'); cg.addColorStop(0.6, '#8b7f99'); cg.addColorStop(1, '#2a1a30');
        g2.fillStyle = cg; g2.fillRect(dx, 0, g, H);
      }
      var gl = g2.createLinearGradient(0, 0, W, H * 0.9);
      gl.addColorStop(0, 'rgba(255,255,255,.10)'); gl.addColorStop(0.30, 'rgba(255,255,255,.02)'); gl.addColorStop(0.36, 'rgba(255,255,255,.16)'); gl.addColorStop(0.40, 'rgba(255,255,255,.02)'); gl.addColorStop(0.47, 'rgba(255,255,255,.08)'); gl.addColorStop(0.49, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
      g2.fillStyle = gl; g2.fillRect(0, 0, W, H);
      var ins = 12 * sc;
      var q1 = g2.createLinearGradient(0, 0, 0, ins); q1.addColorStop(0, 'rgba(0,0,0,.6)'); q1.addColorStop(1, 'rgba(0,0,0,0)'); g2.fillStyle = q1; g2.fillRect(0, 0, W, ins);
      var q2 = g2.createLinearGradient(0, H, 0, H - ins); q2.addColorStop(0, 'rgba(0,0,0,.6)'); q2.addColorStop(1, 'rgba(0,0,0,0)'); g2.fillStyle = q2; g2.fillRect(0, H - ins, W, ins);
      g2.fillStyle = '#ffcf3a';
      [0, W].forEach(function (sx) { var d = sx ? -1 : 1; g2.beginPath(); g2.moveTo(sx, H / 2 - 9 * sc); g2.lineTo(sx + d * 11 * sc, H / 2); g2.lineTo(sx, H / 2 + 9 * sc); g2.fill(); });
    }
    // While the reels move: the drum shading, edge shadows, chrome dividers, glass glare and arrows (16 full-size gradient fills, the
    // biggest GPU cost of a spinning frame) never change, so they are painted once into an overlay and laid on with one drawImage.
    var ovCv = null, ovKey = '';
    function overlay() {
      var W = cv.width, H = cv.height, key = W + 'x' + H + '|' + S + '|' + dpr;
      if (ovCv && ovKey === key) return ovCv;
      ovCv = document.createElement('canvas'); ovCv.width = W; ovCv.height = H; ovKey = key;
      var o = ovCv.getContext('2d'), g = W * 0.035, rw = (W - 4 * g) / 3, gr = grads(W, H, g, rw);
      for (var i = 0; i < 3; i++) { var x = g + i * (rw + g); o.fillStyle = shadeGrad; o.fillRect(x, 0, rw, H); o.fillStyle = specGrad; o.fillRect(x, 0, rw, H); o.fillStyle = gr.edge[i]; o.fillRect(x, 0, rw, H); }
      paintTop(o);
      return ovCv;
    }
    function drawReelsMoving() {
      if (flash > 0 || !sharp) return drawReelsFull();
      if (!paintBase(ctx, true)) return false;
      ctx.globalAlpha = 1; ctx.drawImage(overlay(), 0, 0); return true;
    }
    function drawReelsFull() { if (paintBase(ctx)) { paintFlash(ctx); paintTop(ctx); return true; } return false; }
    function drawReelsCached() {   // reels at rest while the win outline pulses: one cached copy of the reels instead of redrawing them
      if (!baseCv || baseCv.width !== cv.width || baseCv.height !== cv.height) { baseCv = document.createElement('canvas'); baseCv.width = cv.width; baseCv.height = cv.height; baseCtx = baseCv.getContext('2d'); baseOk = false; }
      if (!baseOk) { if (!paintBase(baseCtx)) return drawReelsFull(); baseOk = true; }
      ctx.globalAlpha = 1; ctx.drawImage(baseCv, 0, 0); paintFlash(ctx); paintTop(ctx); return true;
    }
    function drawReels() {
      var moving = false; for (var i = 0; i < 3; i++) if (reels[i].mode !== 'idle') moving = true;
      if (moving) { staticDrawn = false; baseOk = false; drawReelsMoving(); return; }
      if (flash > 0) { staticDrawn = false; drawReelsCached(); return; }
      if (staticDrawn) return;   // nothing moved since the last paint: the canvas already shows it
      staticDrawn = drawReelsFull();
    }
    function invalidateReels() { staticDrawn = false; baseOk = false; }
    function idxOf(sym) { var c = []; ORDER.forEach(function (s, i) { if (s === sym) c.push(i); }); return c.length ? c[(Math.random() * c.length) | 0] : 0; }
    function startSpin(res) {
      spinning = true; spinT = 0; result = res; spinWall = performance.now(); reelFails = 0;
      reels.forEach(function (r, i) { r.mode = 'wind'; r.t = 0; r.v = -300; r.sym = res.syms[i]; r.win = false; r.stopAt = 0.95 + i * 0.5; r.lastCell = Math.floor(r.off / CELL); });
    }
    function tickReels(dt) {
      if (!spinning) return;
      spinT += dt;
      var allDone = true;
      reels.forEach(function (r, i) {
        r.t += dt;
        if (r.mode === 'wind') { r.off += r.v * dt; if (r.t > 0.13) { r.mode = 'spin'; r.t = 0; } }
        else if (r.mode === 'spin') {
          r.v = Math.min(VMAX, r.v + VMAX * 5 * dt); r.off += r.v * dt;
          if (spinT >= r.stopAt && r.v >= VMAX * 0.98) {
            var pos = idxOf(r.sym) * CELL + CELL / 2, rem = ((((pos - D_STOP) - r.off) % STRIP) + STRIP) % STRIP;
            r.decelFrom = r.off + rem; r.target = r.decelFrom + D_STOP; r.mode = 'coast';
          }
        } else if (r.mode === 'coast') {
          r.off += r.v * dt;
          if (r.off >= r.decelFrom) { r.mode = 'decel'; r.t = (r.off - r.decelFrom) / VMAX; r.dur = 3 * (D_STOP + OV) / VMAX; }
        }
        if (r.mode === 'decel') {
          var u = Math.min(1, r.t / r.dur), e = 1 - Math.pow(1 - u, 3);
          r.off = r.decelFrom + (D_STOP + OV) * e; r.v = VMAX * Math.pow(1 - u, 2);
          if (u >= 1) { r.mode = 'settle'; r.t = 0; r.v = 0; sfx('casinoThunk'); }
        } else if (r.mode === 'settle') {
          var u2 = Math.min(1, r.t / 0.32);
          r.off = r.target + OV * Math.pow(1 - u2, 2) * Math.cos(u2 * Math.PI * 2.5);
          if (u2 >= 1) { r.off = r.target; r.mode = 'idle'; }
        }
        if (r.mode !== 'idle') allDone = false;
        var c = Math.floor(r.off / CELL); if (c !== r.lastCell) { r.lastCell = c; if (r.v > 200 && i === 0) sfx('casinoTick'); }
      });
      if (allDone) { spinning = false; reveal(result); }
    }
    function say(html, big) { msg.innerHTML = html; msg.className = 'casino-msg show' + (big ? ' big' : ''); }
    function hideMsg() { msg.className = 'casino-msg'; }
    function reveal(res) {
      api.reveal(res);
      setBux(api.bux());
      if (res.kind === 'h') {
        say('+$H ' + fmt(res.h) + '<small>+' + fmt(res.xpShown) + ' XP</small>');
        var n = Math.max(4, Math.min(14, Math.round(res.h / 85)));
        for (var i = 0; i < n; i++) later(function () { drop('coin'); }, 120 + i * 85);
        sfx('casinoWin');
      } else if (res.kind === 'xp3' || res.kind === 'stack3' || res.kind === 'coin3' || res.kind === 'cherry3') {   // pt845u triples
        reels.forEach(function (r) { r.win = true; }); flash = 1; flashT = 0;
        say(res.title, true);
        sfx('casinoBig');
        frenzy(4200);
        // pt-lights: coin and XP triples now drop a pile out of the tray like the other wins do (3 cherries: item goes to the bag, as before)
        if (res.kind === 'xp3') dropPile('xp', 16);
        else if (res.kind === 'stack3') dropPile('bcoin', 22);
        else if (res.kind === 'coin3') dropPile('bcoin', 36);
      } else {
        reels.forEach(function (r) { r.win = true; }); flash = 1; flashT = 0;
        if (res.kind === 'card') say(res.title, true);
        else { capRes.push(res); say('Drone win!<small>Tap the capsule!</small>', true); }   // the drone stays hidden in the capsule until it is tapped
        sfx('casinoBig');
        frenzy(4200);
        later(function () { drop(res.kind === 'card' ? 'card' : 'capsule', res); }, 260);
      }
    }
    var timers = [], capRes = [], trayGen = 0;
    function later(fn, ms) { var id = setTimeout(function () { var k = timers.indexOf(id); if (k >= 0) timers.splice(k, 1); if (alive) fn(); }, ms); timers.push(id); }   // fired ids leave the list (it used to grow by ~20 per pull, forever)
    function pile() { var n = 0; items.forEach(function (i) { if (i.coin) n++; }); return Math.min(5, n >> 1); }
    function drop(type, res, opts) {
      var el, w, h;
      if (type === 'capsule') {   // one generic capsule for every drone win: nothing on it tells which drone is inside
        w = h = 156; el = document.createElement('div'); el.className = 'cas-cap'; el.innerHTML = '<img src="' + IMG + 'capsule_generic.webp" alt="" draggable="false">';
      } else {
        el = new Image();
        if (type === 'coin') { el.src = IMG + 'coin.webp'; w = h = 60; }
        else if (type === 'bcoin') { el.src = IMG + 'coin.webp'; w = h = 54; }
        else if (type === 'xp') { el.src = IMG + 'xp_star.webp'; w = h = 64; }
        else { el.src = IMG + 'giftcard.webp'; w = h = 150; }
        el.className = 'cas-drop'; el.alt = ''; el.draggable = false;
      }
      el.style.width = w + 'px'; el.style.height = h + 'px';
      q('cas-chute').appendChild(el);
      var burstIt = type === 'bcoin' || type === 'xp', isCoin = type === 'coin' || type === 'bcoin';
      var it = { el: el, w: w, h: h, quiet: !!(opts && opts.quiet), x: CHUTE.w * 0.5 - w / 2 + (Math.random() - 0.5) * (CHUTE.w - w - 60), y: -h - 4, vx: (Math.random() - 0.5) * 120, vy: 220, rot: (Math.random() - 0.5) * 40, vr: (Math.random() - 0.5) * 600,
        floor: FLOOR - h * (isCoin ? 0.85 : type === 'card' ? 0.78 : 0.86) + (Math.random() - 0.5) * 8 - (isCoin ? pile() * 6 : 0) - (burstIt ? Math.random() * 20 : 0), coin: isCoin, light: type === 'xp', rest: false, bounces: 0, cap: type === 'capsule' ? res : null, opened: false, gen: trayGen };
      items.push(it); stepItem(it, 0);
      if (it.cap) {
        el.addEventListener('click', function (e) { e.stopPropagation(); openCap(it); });
        later(function () { if (!it.opened) el.classList.add('ready'); }, 700);
      }
    }
    function stepItem(it, dt) {
      if (it.rest && it.drawn) return;   // resting pieces keep the last transform: no style writes per frame for a pile
      if (!it.rest) {
        it.vy += 2600 * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.vr * dt;
        if (it.x < 4) { it.x = 4; it.vx = Math.abs(it.vx) * 0.5; }
        if (it.x > CHUTE.w - it.w - 4) { it.x = CHUTE.w - it.w - 4; it.vx = -Math.abs(it.vx) * 0.5; }
        if (it.y >= it.floor) {
          it.y = it.floor;
          if (it.vy > 120) { if (it.bounces === 0 && !it.quiet) sfx(it.coin ? 'casinoCoin' : it.light ? 'casinoCoin' : 'casinoDrop'); it.vy = -it.vy * (it.coin ? 0.38 : 0.3); it.vx *= 0.6; it.vr *= -0.5; it.bounces++; }
          else { it.vy = 0; it.vx *= 0.85; it.vr *= 0.8; if (Math.abs(it.vx) < 5) it.rest = true; }
        }
      }
      it.el.style.transform = 'translate(' + it.x.toFixed(1) + 'px,' + it.y.toFixed(1) + 'px) rotate(' + (it.rot % 360).toFixed(1) + 'deg)';
      it.drawn = !!it.rest;
    }
    // A burst of n pieces out of the tray slot (coin pile / XP stars), staggered; every third piece makes a sound so it never spams.
    function dropPile(type, n) {
      for (var i = 0; i < n; i++) (function (k) { later(function () { drop(type, null, { quiet: k % 3 !== 0 }); }, 220 + k * 48); })(i);
    }
    // Arch lights: idle = odds / evens fade in turn (CSS); any win = fast blink, then a running chase, then back to idle (CSS classes only).
    var archEl = q('cas-arch'), fzTimers = [];
    function setArch(c) { if (archEl) archEl.className = 'cas-arch' + (c ? ' ' + c : ''); }
    function stopFrenzy() { fzTimers.splice(0).forEach(clearTimeout); setArch(''); }
    function frenzy(total) {
      stopFrenzy(); setArch('fz-blink');
      fzTimers.push(setTimeout(function () { if (alive) setArch('fz-chase'); }, Math.min(1300, total * 0.4)));
      fzTimers.push(setTimeout(function () { if (alive) setArch(''); }, total));
    }
    function clearTray() { trayGen++; q('cas-fx').innerHTML = ''; pend = null; pendEl = null; announceAll(); items.splice(0).forEach(function (it) { it.el.style.transition = 'opacity .25s'; it.el.style.opacity = '0'; later(function () { it.el.remove(); }, 300); }); }
    // ---- prize capsule: tap to open, then the drone that was actually won pops out (real art, name and rarity) ----
    function announce(res) { if (api.announce) api.announce(res); }
    function announceAll() { capRes.splice(0).forEach(announce); }   // "added to Drone Bag" toast: on the reveal, or when a new pull / closing skips it
    function openCap(it) {
      if (!alive || !it || !it.cap || it.opened) return;
      it.opened = true; guard('frenzy', function () { frenzy(3000); }); it.rest = true; it.vy = 0; it.vx = 0;
      it.el.classList.remove('ready'); it.el.classList.add('shake'); hideMsg(); sfx('casinoThunk');
      var gen = it.gen; later(function () { if (gen === trayGen) burst(it); }, 420);
    }
    function mkRays(rgb, rainbow) {
      var c = document.createElement('canvas'), n = 14, i, g; c.width = c.height = 360; g = c.getContext('2d');
      for (i = 0; i < n; i++) {
        var a0 = i * 2 * Math.PI / n, a1 = a0 + Math.PI / n;
        g.fillStyle = rainbow ? 'hsla(' + ((i * 47) % 360) + ',95%,65%,.8)' : 'rgba(' + rgb + ',.8)';
        g.beginPath(); g.moveTo(180, 180); g.arc(180, 180, 180, a0, a1); g.closePath(); g.fill();
      }
      g.globalCompositeOperation = 'destination-in';
      var rg = g.createRadialGradient(180, 180, 10, 180, 180, 180); rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(0.4, 'rgba(0,0,0,.85)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 360, 360);
      return c;
    }
    function burst(it) {
      var res = it.cap, d = res.drone, W = it.w, cx = CHUTE.x + it.x + W / 2, cy = CHUTE.y + it.y + W / 2, seamY = cy - W / 2 + W * 268 / 448, fx = q('cas-fx'), rot = it.rot % 360;
      var pal = d.shiny ? '255,214,74' : d.rarity === 'epic' ? '200,120,255' : d.rarity === 'rare' ? '90,180,255' : d.rarity === 'uncommon' ? '120,230,140' : '255,233,166';
      function add(tag, cls, css) { var e = document.createElement(tag); e.className = cls; e.style.cssText = css; fx.appendChild(e); return e; }
      function alv() { return alive; }
      it.el.style.visibility = 'hidden';
      add('div', 'cas-glow', 'left:' + (cx - W * 0.36) + 'px;top:' + (seamY - W * 0.07) + 'px;width:' + (W * 0.72) + 'px;height:' + (W * 0.16) + 'px;background:radial-gradient(ellipse,rgba(' + pal + ',.95),rgba(' + pal + ',0) 70%)');
      var rw = add('div', 'cas-rays', 'left:' + (cx - 270) + 'px;top:' + (seamY - 205 - 270) + 'px;width:540px;height:540px;opacity:0');
      var rc = mkRays(pal, !!d.shiny); rc.style.cssText = 'width:100%;height:100%'; rw.appendChild(rc);
      tween(rw, [{ opacity: 0, transform: 'scale(.3)' }, { opacity: 0.9, transform: 'scale(1)' }], { duration: 700, easing: 'ease-out' }, alv);
      var fl = add('div', 'cas-glow', 'left:' + (cx - 70) + 'px;top:' + (seamY - 70) + 'px;width:140px;height:140px;background:radial-gradient(circle,rgba(255,255,255,.95),rgba(' + pal + ',.5) 55%,rgba(' + pal + ',0) 72%)');
      tween(fl, [{ transform: 'scale(.2)', opacity: 1 }, { transform: 'scale(2.6)', opacity: 0 }], { duration: 600, easing: 'ease-out' }, alv);
      function half(src) { var e = new Image(); e.src = src; e.className = 'cas-half'; e.alt = ''; e.draggable = false; e.style.cssText = 'left:' + (cx - W / 2) + 'px;top:' + (cy - W / 2) + 'px;width:' + W + 'px;height:' + W + 'px;transform:rotate(' + rot + 'deg)'; fx.appendChild(e); return e; }
      var bot = half(IMG + 'capsule_bottom.webp'), top = half(IMG + 'capsule_top.webp');
      tween(bot, [{ transform: 'rotate(' + rot + 'deg) translateY(0px)' }, { transform: 'rotate(' + rot + 'deg) translateY(10px)', offset: 0.25 }, { transform: 'rotate(' + rot + 'deg) translateY(0px)' }], { duration: 520, easing: 'ease-out' }, alv);
      tween(top, [{ transform: 'rotate(' + rot + 'deg) translate(0px,0px)', opacity: 1 }, { transform: 'rotate(-24deg) translate(-40px,-120px)', opacity: 1, offset: 0.38 }, { transform: 'rotate(-70deg) translate(-150px,70px)', opacity: 0 }], { duration: 950, easing: 'cubic-bezier(.2,.8,.3,1)' }, alv);
      sfx('casinoWin');
      var i;
      for (i = 0; i < 16; i++) {
        var a = Math.random() * 6.283, r = 70 + Math.random() * 120, sc = 0.8 + Math.random() * 1.2;
        var sp = add('div', 'cas-spark', 'left:' + (cx - 7) + 'px;top:' + (seamY - 7) + 'px;' + (d.shiny ? '-webkit-filter:hue-rotate(' + ((Math.random() * 360) | 0) + 'deg);filter:hue-rotate(' + ((Math.random() * 360) | 0) + 'deg);' : ''));
        tween(sp, [{ transform: 'translate(0px,0px) scale(.2) rotate(0deg)', opacity: 1 }, { transform: 'translate(' + (Math.cos(a) * r).toFixed(1) + 'px,' + (Math.sin(a) * r - 40).toFixed(1) + 'px) scale(' + sc.toFixed(2) + ') rotate(180deg)', opacity: 0 }], { duration: 800 + Math.random() * 500, delay: Math.random() * 150, easing: 'ease-out' }, alv);
      }
      var D = 330, FY = seamY - 200;   // the won drone's own art, popping out of the capsule (outer box enters, inner box bobs)
      var dw = add('div', 'cas-droneW', 'left:' + (cx - D / 2) + 'px;top:' + (FY - D / 2) + 'px;width:' + D + 'px;height:' + D + 'px;opacity:0');
      dw.innerHTML = '<div class="cas-droneB"><img src="' + (api.art ? api.art(d) : '') + '" alt="" draggable="false"></div>';
      tween(dw, [{ transform: 'translateY(200px) scale(.12)', opacity: 0 }, { transform: 'translateY(-18px) scale(1.12)', opacity: 1, offset: 0.72 }, { transform: 'translateY(0px) scale(1)', opacity: 1 }], { duration: 850, delay: 150, easing: 'cubic-bezier(.2,.9,.3,1)' }, alv);
      later(function () {
        if (res.bagFull && res.pending) {   // won with a full Drone Bag: no "added" toast; the drone waits (pending) behind the bag-full pop-up
          pend = res; pendEl = dw; pendNote(res);
          dw.classList.add('pend'); dw.addEventListener('click', function (e) { e.stopPropagation(); if (pend === res) pendTap(); });
          later(function () { if (pend === res && res.pending) pendPopup(); }, 1100);   // let the drone pop out first
          return;
        }
        say(res.title + (res.sub ? '<small>' + res.sub + '</small>' : ''), true); announce(res);
      }, 330);
    }
    // ---- a drone won with a full Drone Bag (only when CASINO.fullBagPull is on): pop-up -> Clear Bag / Cancel -> claim ----
    var pend = null, pendEl = null;
    function pendNote(res) {   // result screen: the drone, and a clear note that the bag is full and the drone can't be taken yet
      say(res.title + (res.sub ? '<small>' + res.sub + '</small>' : '') + '<small class="cas-full">Drone Bag full: you can\'t take it yet</small><small>Tap the drone to make room</small>', true);
    }
    function pendPopup() {
      var res = pend; if (!res || !res.pending || !api.bagFull) return;
      api.bagFull(res, {
        onCancel: function () { if (pend === res && alive) pendNote(res); },   // back to the result screen, drone still shown, still can't be taken
        onClear: function () {
          if (pend !== res || !alive) return;
          api.openBag(res, function () { if (alive && pend === res) pendClaim(res, true); });   // the game's own Drone Bag screen: the player picks what to release
        }
      });
    }
    function pendClaim(res, fromBag) {
      var r = api.claim(res);
      if (r && r.ok) { pend = null; if (pendEl) pendEl.classList.remove('pend'); say(res.title + (res.sub ? '<small>' + res.sub + '</small>' : '') + '<small>Added to Drone Bag</small>', true); return true; }
      if (!res.pending) { pend = null; if (pendEl) pendEl.classList.remove('pend'); return false; }   // already lost / claimed
      if (fromBag) pendNote(res); else pendPopup();   // back from the bag screen without room: stay on the result with the note; a tap on the drone asks again
      return false;
    }
    function pendTap() { if (pend && pend.pending) pendClaim(pend, false); }
    // Front-view lever, drawn on one canvas as a single solid piece. The arm swings about the horizontal axle on the right side of the
    // cabinet: th = 0 is straight up, th = PI/2 points at the player, larger th hangs down. The knob keeps its orthographic position
    // (y = HUB.y - L cos th, so it stays under the finger); only sizes get a weak perspective as the arm comes toward the player.
    function pers(z) { return 1 / (1 - z / PERSP); }
    function drawLever() {
      var cv2 = q('cas-lever-cv'), g = cv2.getContext('2d'), k = S * dpr;
      if (!leverImgs || !cv2.width) return;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv2.width, cv2.height);
      g.setTransform(k, 0, 0, k, -LV.x * k, -LV.y * k);
      var c = Math.cos(th), sn = Math.sin(th);
      function yAt(d) { return HUB.y - d * c; }
      function wAt(d, base) { return base * pers(d * sn); }
      var tipY = yAt(L), sw1 = wAt(L, SHAFT_W), bd = BALL * pers(L * sn);
      g.save(); g.translate(-9, 12);                                  // soft shadow of the arm on the cabinet
      g.fillStyle = 'rgba(8,0,18,.28)'; g.beginPath(); g.moveTo(HUB.x - SHAFT_W / 2, HUB.y); g.lineTo(HUB.x + SHAFT_W / 2, HUB.y); g.lineTo(HUB.x + sw1 / 2, tipY); g.lineTo(HUB.x - sw1 / 2, tipY); g.closePath(); g.fill();
      g.beginPath(); g.arc(HUB.x, tipY, bd / 2, 0, 6.2832); g.fill(); g.restore();
      var d0 = -13, d1 = 36, yA = yAt(d0), yB = yAt(d1), w0 = wAt(d0, SLEEVE_W), w1 = wAt(d1, SLEEVE_W);   // gold clamp around the arm's root
      var gd = g.createLinearGradient(HUB.x - w1 / 2, 0, HUB.x + w1 / 2, 0);
      gd.addColorStop(0, '#5a3606'); gd.addColorStop(0.16, '#b9801a'); gd.addColorStop(0.38, '#ffe58f'); gd.addColorStop(0.58, '#e0a52b'); gd.addColorStop(0.85, '#9a6410'); gd.addColorStop(1, '#4a2c05');
      g.fillStyle = gd; g.strokeStyle = '#2b1405'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(HUB.x - w0 / 2, yA); g.lineTo(HUB.x - w1 / 2, yB); g.lineTo(HUB.x + w1 / 2, yB); g.lineTo(HUB.x + w0 / 2, yA); g.closePath(); g.fill(); g.stroke();
      var rx = w1 / 2, ry = Math.max(1.2, rx * Math.abs(sn));        // its end cap opens up as the arm turns toward the player
      var cg = g.createRadialGradient(HUB.x - rx * 0.3, yB - ry * 0.3, 1, HUB.x, yB, rx * 1.05);
      cg.addColorStop(0, '#fff0b0'); cg.addColorStop(0.55, '#e2a82a'); cg.addColorStop(1, '#8a5a0c');
      g.fillStyle = cg; g.beginPath(); g.ellipse(HUB.x, yB, rx, ry, 0, 0, 6.2832); g.fill(); g.stroke();
      var len = tipY - yB, n = Math.max(1, Math.ceil(Math.abs(len) / 2)), tex = leverImgs.shaft, i2;   // chrome shaft: rows of the texture, widening with perspective
      for (i2 = 0; i2 < n; i2++) {
        var t0 = i2 / n, t1 = (i2 + 1) / n, ya = yB + len * t0, yb = yB + len * t1, w = wAt(d1 + (L - d1) * t0, SHAFT_W);
        g.drawImage(tex, 0, Math.min(tex.height - 2, t0 * (tex.height - 2)), tex.width, 2, HUB.x - w / 2, Math.min(ya, yb), w, Math.abs(yb - ya) + 0.8);
      }
      var bh = bd * (238 / 244); g.drawImage(leverImgs.ball, HUB.x - bd / 2, tipY - bh / 2, bd, bh);   // red ball, the outermost thing
    }
    function poor() { return api.bux() < api.cost; }
    function syncPoor() { lever.classList.toggle('poor', !spinning && poor()); if (!spinning && api.bux() !== shownBux) setBux(api.bux()); }
    function toStage(e) { var r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / S, y: (e.clientY - r.top) / S }; }
    function canStart() {
      if (spinning) return false;
      var why = api.canSpin();
      if (why === 'bux') { say('Need $H ' + fmt(api.cost)); later(hideMsg, 1600); sfx('casinoNope'); return false; }
      if (why) { api.toast(why); sfx('casinoNope'); return false; }
      return true;
    }
    hit.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      if (spinning || leverMode === 'auto') return;
      if (poor()) { canStart(); return; }
      try { hit.setPointerCapture(e.pointerId); } catch (err) { }
      dragging = true; leverMode = 'drag'; armed = false; downAt = performance.now();
      var p = toStage(e); grabDy = (HUB.y - L * Math.cos(th)) - p.y;
    });
    hit.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var p = toStage(e), c = Math.max(Math.cos(TH_MAX), Math.min(1, (HUB.y - (p.y + grabDy)) / L)), nt = Math.acos(c);
      if (Math.floor(nt / 0.22) !== Math.floor(th / 0.22) && nt > th) sfx('casinoRatchet');
      th = nt;
      if (th >= TH_MAX - 0.02 && !armed) { armed = true; fire(); }
      drawLever();
    });
    function endDrag() {
      if (!dragging) return; dragging = false;
      if (performance.now() - downAt < 220 && th < 0.25) { leverMode = 'auto'; autoT = 0; return; }
      if (th > TH_MAX * 0.8 && !armed) { armed = true; fire(); }
      leverMode = 'spring'; thv = 0;
    }
    hit.addEventListener('pointerup', endDrag); hit.addEventListener('pointercancel', endDrag);
    hit.addEventListener('click', function (e) { e.stopPropagation(); });
    function tickLever(dt) {
      if (leverMode === 'auto') {
        autoT += dt; var u = Math.min(1, autoT / 0.3), nt = TH_MAX * (1 - Math.pow(1 - u, 2));
        if (Math.floor(nt / 0.22) !== Math.floor(th / 0.22)) sfx('casinoRatchet');
        th = nt;
        if (u >= 1 && !armed) { armed = true; fire(); }
        if (autoT > 0.42) { leverMode = 'spring'; thv = 0; }
        drawLever();
      } else if (leverMode === 'spring') {
        thv += (-170 * th - 7 * thv) * dt; th += thv * dt;
        if (th < 0) { th = 0; if (thv < -1.5) sfx('casinoClunk'); thv = -thv * 0.32; if (Math.abs(thv) < 0.6) { thv = 0; leverMode = 'rest'; } }
        drawLever();
      }
    }
    function fire() {
      if (!canStart()) return;
      var res = null;
      try { res = api.spin(); } catch (e) { if (window.console) console.warn('casino spin', e); spinning = false; try { api.toast('Something went wrong. Try again.'); } catch (e2) { } sfx('casinoNope'); return; }
      if (!res || res.blocked) { if (res && res.blocked) api.toast(res.blocked); sfx('casinoNope'); return; }
      try {
        setBux(api.bux() - (res.h || 0));
        hideMsg(); clearTray(); flash = 0; stopFrenzy();
        sfx('casinoClunk'); sfx('casinoWhirr');
        startSpin(res);
      } catch (e) {   // the prize is already saved: show nothing fancy, but grant the XP / announce it and unlock the machine
        if (window.console) console.warn('casino start', e);
        spinning = false; reels.forEach(function (r) { r.mode = 'idle'; r.v = 0; });
        guard('reveal', function () { api.reveal(res, true); setBux(api.bux()); });
      }
    }
    // Robustness: one throwing step must never kill the animation loop (a dead loop leaves the reels frozen mid-spin and the machine
    // locked), and a spin that has not finished after SPIN_MAX_MS is ended by force so the lever always unlocks.
    var SPIN_MAX_MS = 12000, spinWall = 0, warned = 0;
    function guard(label, fn) { try { fn(); return true; } catch (e) { if (warned++ < 5 && window.console) console.warn('casino ' + label, e); return false; } }
    function forceFinish() {
      if (!spinning) return;
      reels.forEach(function (r) { if (r.target != null) r.off = r.target; r.mode = 'idle'; r.v = 0; });
      spinning = false;
      guard('reveal', function () { reveal(result); });
    }
    function frame(now) {
      if (!alive) return;
      if (!host.isConnected) { destroy(); return; }
      try {
        var dt = Math.min(0.05, ((now || performance.now()) - (last || now || 0)) / 1000); last = now;
        if (!(dt >= 0)) dt = 0;
        if (spinning && spinWall && performance.now() - spinWall > SPIN_MAX_MS) forceFinish();
        else if (!guard('reels', function () { tickReels(dt); }) && spinning && ++reelFails >= 3) forceFinish();
        guard('lever', function () { tickLever(dt); });
        guard('items', function () { items.forEach(function (it) { stepItem(it, dt); }); });
        if (flash > 0) flashT += dt;
        guard('poor', syncPoor);
        guard('draw', drawReels);
      } finally {
        if (alive) raf = requestAnimationFrame(frame);
      }
    }
    var reelFails = 0;
    function onResize() { if (alive) layout(); }
    function destroy() {
      if (!alive) return; alive = false;
      cancelAnimationFrame(raf); window.removeEventListener('resize', onResize);
      timers.forEach(clearTimeout); fzTimers.splice(0).forEach(clearTimeout);
      try { if (spinning && result) { spinning = false; api.reveal(result, true); } } catch (e) { if (window.console) console.warn('casino close', e); }   // closed mid-spin: prize was already saved; grant the pending XP now
      pend = null; try { var fm = document.getElementById('cas-full-modal'); if (fm) fm.remove(); } catch (e) { }
      try { announceAll(); } catch (e) { }   // closed before (or without) tapping the capsule: still tell the player what they won
    }
    window.addEventListener('resize', onResize);
    layout(); setBux(api.bux()); syncPoor();
    loadStrips(function (s) { sharp = s.reel_strip; blurred = s.reel_strip_blur; invalidateReels(); });
    loadLeverImgs(function () { if (alive) drawLever(); });
    raf = requestAnimationFrame(frame);
    var ctl = {
      destroy: destroy,
      pull: function () { if (spinning || leverMode === 'auto') return false; leverMode = 'auto'; autoT = 0; armed = false; return true; },
      setLever: function (t) { th = t; drawLever(); },
      get spinning() { return spinning; },
      get lever() { return th; },
      get poor() { return lever.classList.contains('poor'); },
      get trayCount() { return items.length; },
      cacheCheck: function () { if (spinning || !sharp) return null; var a = null, b = null, W = cv.width, H = cv.height; drawReelsCached(); a = ctx.getImageData(0, 0, W, H).data; drawReelsFull(); b = ctx.getImageData(0, 0, W, H).data; var n = 0; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return { bytes: a.length, diff: n }; },
      get reelsPainted() { return staticDrawn; },
      rowCompare: function (offs, vs) {   // test only: the merged-row painter vs the old one-draw-per-row painter, same reel state
        if (spinning || !sharp) return null;
        var keep = reels.map(function (r) { return [r.off, r.v]; }), W = cv.width, H = cv.height;
        reels.forEach(function (r, i) { r.off = offs[i]; r.v = vs[i]; });
        rowMode = 'legacy'; drawReelsFull(); var a = ctx.getImageData(0, 0, W, H).data;
        rowMode = 'merged'; paintBase(ctx, true); ctx.globalAlpha = 1; ctx.drawImage(overlay(), 0, 0); rowMode = 'auto'; var b = ctx.getImageData(0, 0, W, H).data;
        reels.forEach(function (r, i) { r.off = keep[i][0]; r.v = keep[i][1]; }); invalidateReels();
        var mx = 0, sum = 0, over = 0;
        for (var i = 0; i < a.length; i++) { var d = Math.abs(a[i] - b[i]); if (d > mx) mx = d; sum += d; if (d > 24) over++; }
        return { mean: +(sum / a.length).toFixed(3), max: mx, over24: +(100 * over / a.length).toFixed(3), segs: segCache ? segCache.length / 4 : 0 };
      },
      get pendingDrone() { return pend && pend.pending ? pend.drone : null; },
      get message() { return msg.textContent; }
    };
    return ctl;
  }
  window.WSCasino = { mount: mount, ORDER: ORDER };
})();
