/* Whoop Scout: Whoop Casino slot machine screen (UI + animation only).
   game.js owns the economy and the save: it opens a layer and calls WSCasino.mount(root, api).
   Layered art in img/casino/ (machine body with a see-through reel window, 3-piece lever, reel strip + blurred strip,
   tray lip, prize capsules). Reels are drawn as curved drums (cylinder projection) on a canvas behind the glass.
   Sounds go through WhoopSfx (casino* voices) so the game's sound toggle and volume apply. */
(function () {
  'use strict';
  var IMG = 'img/casino/';
  var WIN = { x: 126, y: 419, w: 389, h: 231 };       // reel window in machine_body.webp pixels
  var HUB = { x: 650, y: 546 }, L = 318, TH_MAX = 2.5;
  var ROD_W = 74 * 0.42, KNOB = 262 * 0.40, HUBD = 262 * 0.40;
  var CHUTE = { x: 132, y: 805, w: 318, h: 190 };     // payout chute opening + tray (clip box)
  var FLOOR = 948 - CHUTE.y;
  var STAGE_W = 712, STAGE_H = 1060;
  var ORDER = ['drone', 'coin', 'xp', 'cherry', 'shiny', 'coin', 'rare', 'xp', 'coinstack', 'epic', 'cherry', 'giftcard'];
  var CELL = 200, STRIP = CELL * ORDER.length, PHI = 1.15;
  var VMAX = 2600, D_STOP = 520, OV = 30;

  var stripCache = null;
  function loadStrips(cb) {
    if (stripCache) { cb(stripCache); return; }
    var n = 0, out = {};
    ['reel_strip', 'reel_strip_blur'].forEach(function (k) {
      var im = new Image();
      im.onload = im.onerror = function () {
        var c = document.createElement('canvas'); c.width = im.naturalWidth || CELL; c.height = (im.naturalHeight || STRIP) * 2;
        var g = c.getContext('2d'); try { g.drawImage(im, 0, 0); g.drawImage(im, 0, im.naturalHeight); } catch (e) { }
        out[k] = c;
        if (++n === 2) { stripCache = out; cb(out); }
      };
      im.src = IMG + k + '.webp';
    });
  }
  function sfx(name) { if (window.WhoopSfx) window.WhoopSfx.play(name); }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }

  function mount(root, api) {
    var host = root.querySelector('.casino-screen');
    host.insertAdjacentHTML('beforeend',
      '<div class="casino-bg"></div><div class="casino-msg" id="cas-msg"></div>' +
      '<div class="casino-stage" id="cas-stage">' +
        '<canvas class="cas-reels" id="cas-reels"></canvas>' +
        '<img class="cas-abs" src="' + IMG + 'machine_body.webp" style="left:0;top:0;width:649px;height:1059px" alt="" draggable="false">' +
        '<div class="cas-chute" id="cas-chute"></div>' +
        '<img class="cas-abs" src="' + IMG + 'tray_lip.webp" style="left:95px;top:944px;width:385px;height:46px" alt="" draggable="false">' +
        '<div class="cas-lever" id="cas-lever"><img class="cas-abs" id="cas-rod" src="' + IMG + 'lever_rod.webp" alt="" draggable="false"><img class="cas-abs" id="cas-hub" src="' + IMG + 'lever_hub.webp" alt="" draggable="false"><img class="cas-abs" id="cas-knob" src="' + IMG + 'lever_knob.webp" alt="" draggable="false"></div>' +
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
      buildShade();
      var c = q('cas-chute'); c.style.left = CHUTE.x + 'px'; c.style.top = CHUTE.y + 'px'; c.style.width = CHUTE.w + 'px'; c.style.height = CHUTE.h + 'px';
      hit.style.left = (HUB.x - 80) + 'px'; hit.style.top = (HUB.y - L - 80) + 'px'; hit.style.width = '160px'; hit.style.height = (L + 150) + 'px';
      var hub = q('cas-hub'); hub.style.width = HUBD + 'px'; hub.style.height = HUBD + 'px'; hub.style.left = (HUB.x - HUBD / 2) + 'px'; hub.style.top = (HUB.y - HUBD / 2) + 'px';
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
    function drawReels() {
      var W = cv.width, H = cv.height;
      ctx.globalAlpha = 1; ctx.fillStyle = '#160822'; ctx.fillRect(0, 0, W, H);
      if (!sharp) return;
      var g = W * 0.035, rw = (W - 4 * g) / 3, k = CELL / rw, R = H / (2 * Math.sin(PHI)), Rs = R * k;
      var step = Math.max(1, Math.round(dpr * 0.75)), sc = S * dpr * 2;
      for (var i = 0; i < 3; i++) {
        var r = reels[i], x = g + i * (rw + g);
        var blurA = Math.min(1, Math.max(0, (Math.abs(r.v) - 500) / 1700));
        var srcs = blurA > 0.97 ? [[blurred, 1]] : blurA < 0.03 ? [[sharp, 1]] : [[sharp, 1], [blurred, blurA]];
        var base = ((r.off % STRIP) + STRIP) % STRIP;
        for (var s = 0; s < srcs.length; s++) {
          ctx.globalAlpha = srcs[s][1];
          for (var y = 0; y < H; y += step) {
            var p0 = Math.asin(Math.max(-1, Math.min(1, (y - H / 2) / R))), p1 = Math.asin(Math.max(-1, Math.min(1, (y + step - H / 2) / R)));
            var v = base + Rs * p0; v = ((v % STRIP) + STRIP) % STRIP;
            ctx.drawImage(srcs[s][0], 0, v, CELL, Math.max(0.5, Rs * (p1 - p0)), x, y, rw, step + 0.5);
          }
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = shadeGrad; ctx.fillRect(x, 0, rw, H);
        ctx.fillStyle = specGrad; ctx.fillRect(x, 0, rw, H);
        var eg = ctx.createLinearGradient(x, 0, x + rw, 0);
        eg.addColorStop(0, 'rgba(10,0,20,.45)'); eg.addColorStop(0.1, 'rgba(10,0,20,0)'); eg.addColorStop(0.9, 'rgba(10,0,20,0)'); eg.addColorStop(1, 'rgba(10,0,20,.45)');
        ctx.fillStyle = eg; ctx.fillRect(x, 0, rw, H);
        if (flash > 0 && r.win) {
          var a = 0.35 + 0.35 * Math.sin(flashT * 14);
          ctx.strokeStyle = 'rgba(255,214,74,' + (a * flash).toFixed(3) + ')'; ctx.lineWidth = 4 * sc;
          ctx.strokeRect(x + 3 * dpr, H / 2 - rw * 0.55, rw - 6 * dpr, rw * 1.1);
        }
      }
      for (var j = 0; j < 4; j++) {
        var dx = j * (rw + g), cg = ctx.createLinearGradient(dx, 0, dx + g, 0);
        cg.addColorStop(0, '#3a2a40'); cg.addColorStop(0.35, '#d9d4e6'); cg.addColorStop(0.6, '#8b7f99'); cg.addColorStop(1, '#2a1a30');
        ctx.fillStyle = cg; ctx.fillRect(dx, 0, g, H);
      }
      var gl = ctx.createLinearGradient(0, 0, W, H * 0.9);
      gl.addColorStop(0, 'rgba(255,255,255,.10)'); gl.addColorStop(0.30, 'rgba(255,255,255,.02)'); gl.addColorStop(0.36, 'rgba(255,255,255,.16)'); gl.addColorStop(0.40, 'rgba(255,255,255,.02)'); gl.addColorStop(0.47, 'rgba(255,255,255,.08)'); gl.addColorStop(0.49, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
      var ins = 12 * sc;
      var q1 = ctx.createLinearGradient(0, 0, 0, ins); q1.addColorStop(0, 'rgba(0,0,0,.6)'); q1.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = q1; ctx.fillRect(0, 0, W, ins);
      var q2 = ctx.createLinearGradient(0, H, 0, H - ins); q2.addColorStop(0, 'rgba(0,0,0,.6)'); q2.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = q2; ctx.fillRect(0, H - ins, W, ins);
      ctx.fillStyle = '#ffcf3a';
      [0, W].forEach(function (sx) { var d = sx ? -1 : 1; ctx.beginPath(); ctx.moveTo(sx, H / 2 - 9 * sc); ctx.lineTo(sx + d * 11 * sc, H / 2); ctx.lineTo(sx, H / 2 + 9 * sc); ctx.fill(); });
    }
    function idxOf(sym) { var c = []; ORDER.forEach(function (s, i) { if (s === sym) c.push(i); }); return c.length ? c[(Math.random() * c.length) | 0] : 0; }
    function startSpin(res) {
      spinning = true; spinT = 0; result = res;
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
      } else {
        reels.forEach(function (r) { r.win = true; }); flash = 1; flashT = 0;
        say(res.title + (res.sub ? '<small>' + res.sub + '</small>' : ''), true);
        sfx('casinoBig');
        later(function () { drop(res.kind === 'card' ? 'card' : 'capsule', res.capsule); }, 260);
      }
    }
    var timers = [];
    function later(fn, ms) { timers.push(setTimeout(function () { if (alive) fn(); }, ms)); }
    function pile() { var n = 0; items.forEach(function (i) { if (i.coin) n++; }); return Math.min(5, n >> 1); }
    function drop(type, cap) {
      var el = new Image(), w, h;
      if (type === 'coin') { el.src = IMG + 'coin.webp'; w = h = 60; }
      else if (type === 'card') { el.src = IMG + 'giftcard.webp'; w = h = 150; }
      else { el.src = IMG + 'capsule_' + (cap === 'plain' ? 'rare' : cap) + '.webp'; w = h = 156; if (cap === 'plain') el.style.filter = 'hue-rotate(-110deg) saturate(.85)'; }
      el.className = 'cas-drop'; el.style.width = w + 'px'; el.style.height = h + 'px'; el.alt = ''; el.draggable = false;
      q('cas-chute').appendChild(el);
      var it = { el: el, w: w, h: h, x: CHUTE.w * 0.5 - w / 2 + (Math.random() - 0.5) * (CHUTE.w - w - 60), y: -h - 4, vx: (Math.random() - 0.5) * 120, vy: 220, rot: (Math.random() - 0.5) * 40, vr: (Math.random() - 0.5) * 600,
        floor: FLOOR - h * (type === 'coin' ? 0.85 : type === 'card' ? 0.78 : 0.86) + (Math.random() - 0.5) * 8 - (type === 'coin' ? pile() * 6 : 0), coin: type === 'coin', rest: false, bounces: 0 };
      items.push(it); stepItem(it, 0);
    }
    function stepItem(it, dt) {
      if (!it.rest) {
        it.vy += 2600 * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.vr * dt;
        if (it.x < 4) { it.x = 4; it.vx = Math.abs(it.vx) * 0.5; }
        if (it.x > CHUTE.w - it.w - 4) { it.x = CHUTE.w - it.w - 4; it.vx = -Math.abs(it.vx) * 0.5; }
        if (it.y >= it.floor) {
          it.y = it.floor;
          if (it.vy > 120) { if (it.bounces === 0) sfx(it.coin ? 'casinoCoin' : 'casinoDrop'); it.vy = -it.vy * (it.coin ? 0.38 : 0.3); it.vx *= 0.6; it.vr *= -0.5; it.bounces++; }
          else { it.vy = 0; it.vx *= 0.85; it.vr *= 0.8; if (Math.abs(it.vx) < 5) it.rest = true; }
        }
      }
      it.el.style.transform = 'translate(' + it.x.toFixed(1) + 'px,' + it.y.toFixed(1) + 'px) rotate(' + (it.rot % 360).toFixed(1) + 'deg)';
    }
    function clearTray() { items.splice(0).forEach(function (it) { it.el.style.transition = 'opacity .25s'; it.el.style.opacity = '0'; later(function () { it.el.remove(); }, 300); }); }
    function drawLever() {
      var c = Math.cos(th), s = Math.sin(th);
      var rod = q('cas-rod'), rw = ROD_W * (1 + 0.18 * s);
      rod.style.width = rw + 'px'; rod.style.height = L + 'px'; rod.style.left = (HUB.x - rw / 2) + 'px'; rod.style.top = (HUB.y - L) + 'px';
      rod.style.transformOrigin = '50% 100%'; rod.style.transform = 'scaleY(' + c.toFixed(4) + ')';
      var ks = KNOB * (1 + 0.24 * s), knob = q('cas-knob');
      knob.style.width = ks + 'px'; knob.style.height = ks + 'px'; knob.style.left = (HUB.x - ks / 2) + 'px'; knob.style.top = (HUB.y - L * c - ks / 2) + 'px';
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
      var res = api.spin();
      if (!res || res.blocked) { if (res && res.blocked) api.toast(res.blocked); sfx('casinoNope'); return; }
      setBux(api.bux() - (res.h || 0));
      hideMsg(); clearTray(); flash = 0;
      sfx('casinoClunk'); sfx('casinoWhirr');
      startSpin(res);
    }
    function frame(now) {
      if (!alive) return;
      if (!host.isConnected) { destroy(); return; }
      var dt = Math.min(0.05, ((now || performance.now()) - (last || now || 0)) / 1000); last = now;
      tickReels(dt); tickLever(dt);
      items.forEach(function (it) { stepItem(it, dt); });
      if (flash > 0) flashT += dt;
      syncPoor();
      drawReels();
      raf = requestAnimationFrame(frame);
    }
    function onResize() { if (alive) layout(); }
    function destroy() {
      if (!alive) return; alive = false;
      cancelAnimationFrame(raf); window.removeEventListener('resize', onResize);
      timers.forEach(clearTimeout);
      if (spinning && result) { spinning = false; api.reveal(result, true); }   // closed mid-spin: prize was already saved; grant the pending XP now
    }
    window.addEventListener('resize', onResize);
    layout(); setBux(api.bux()); syncPoor();
    loadStrips(function (s) { sharp = s.reel_strip; blurred = s.reel_strip_blur; });
    raf = requestAnimationFrame(frame);
    var ctl = {
      destroy: destroy,
      pull: function () { if (spinning || leverMode === 'auto') return false; leverMode = 'auto'; autoT = 0; armed = false; return true; },
      setLever: function (t) { th = t; drawLever(); },
      get spinning() { return spinning; },
      get lever() { return th; },
      get poor() { return lever.classList.contains('poor'); },
      get trayCount() { return items.length; },
      get message() { return msg.textContent; }
    };
    return ctl;
  }
  window.WSCasino = { mount: mount, ORDER: ORDER };
})();
