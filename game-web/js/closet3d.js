/* Whoop Scout 3D closet + 3D pilot portraits (release candidate).
   - Customize Pilot / Wardrobe: the full-body and bust previews are the live 3D pilot wearing the real closet look.
     Press and hold on the character and slide left / right to spin it a full 360 degrees.
   - Profile, HUD portrait, battle intro, friends, Pilot Board and raid shop previews: 3D renders of the same pilot
     (own look or a friend's look), cached per outfit.
   Falls back to the original 2D art only if WebGL / the 3D engine cannot start. */
(function () {
  'use strict';
  var BASE = 'vroid3d/';

  function P3() { return window.Pilot3D; }
  function avatarOf(avatar, gear) {
    var P = window.WS_PLAYER;
    try { if (P && typeof P.resolveAvatar === 'function') return P.resolveAvatar(avatar, gear); } catch (e) { }
    return avatar || {};
  }
  function lookOf(avatar, gear) {
    var p = P3();
    if (!p || !p.resolveAppearance) return null;
    return p.resolveAppearance(avatarOf(avatar, gear));
  }
  function lookSig(L) {
    return L ? JSON.stringify([L.gender, L.hair, L.beard, L.face, L.items, L.colors, L.hairColor, L.skin, L.fx || null, L.gear3d || null]) : '';
  }
  function myLook() {
    var ws = window.__ws;
    if (!ws || !ws.save) return null;
    return lookOf(ws.save.avatar, ws.save.gear);
  }

  // ---------------- offscreen renderers (one per pilot body) ----------------
  var rends = {};   // gender -> { canvas, api, ready, chain }
  var bundleP = null;
  function loadBundle() {
    if (window.Pilot3DEngine) return Promise.resolve();
    if (bundleP) return bundleP;
    var p = P3();
    if (p && p.loadBundle) { bundleP = p.loadBundle(); return bundleP; }
    bundleP = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = BASE + 'pilot3d.bundle.js'; s.async = true;
      s.onload = function () { res(); }; s.onerror = function () { rej(new Error('bundle')); };
      document.head.appendChild(s);
    });
    return bundleP;
  }
  function renderer(g) {
    if (rends[g]) return rends[g];
    var R = { canvas: document.createElement('canvas'), api: null, failed: false, chain: Promise.resolve() };
    R.canvas.width = 4; R.canvas.height = 4;
    rends[g] = R;
    R.ready = loadBundle().then(function () {
      var f = window.Pilot3DEngine && window.Pilot3DEngine[g];
      if (!f) throw new Error('3D engine missing');
      R.api = f({ canvas: R.canvas, base: BASE });
      return R.api.ready();
    }).then(function () {
      R.api.setAnim('Idle');
      return R;
    }).catch(function (e) { R.failed = true; console.warn('3D portrait renderer', e); return R; });
    return R;
  }

  // ---------------- closet preview ----------------
  var C = { stage: null, full: null, bust: null, g: null, api: null, canvas: null, yaw: 0, sig: '', gen: 0, raf: 0, last: 0, ready: false, failed: false, applied: null };

  function closetOpen() {
    var f = document.getElementById('cust-full');
    return f && document.body.contains(f) ? f : null;
  }

  function makeClosetCanvas(full) {
    var cv = document.createElement('canvas');
    cv.id = 'cust-3d';
    cv.className = 'cust-3d';
    cv.setAttribute('aria-label', 'Your 3D pilot. Hold and slide left or right to turn around.');
    full.parentNode.insertBefore(cv, full.nextSibling);
    return cv;
  }

  function sizeCloset() {
    if (!C.canvas || !C.full) return;
    var w = C.full.clientWidth || 138, h = C.full.clientHeight || 184;
    var dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    C.canvas.style.width = w + 'px';
    C.canvas.style.height = h + 'px';
    C.api && C.api.resize(w, h, dpr);
    if (C.api) C.api.setFraming(4.6, C.g === 'female' ? 0.78 : 0.82, 6);
  }

  function startClosetEngine(g) {
    var gen = ++C.gen;
    if (C.api) { try { C.api.dispose(); } catch (e) { } C.api = null; }
    C.ready = false; C.sig = '';
    var cv = C.canvas;
    // a canvas can hold only one WebGL context: replace the element when rebuilding
    var nv = cv.cloneNode(false);
    cv.parentNode.replaceChild(nv, cv);
    C.canvas = nv;
    bindRotate(nv);
    return loadBundle().then(function () {
      if (gen !== C.gen) return;
      var f = window.Pilot3DEngine && window.Pilot3DEngine[g];
      if (!f) throw new Error('3D engine missing');
      var api = f({ canvas: nv, base: BASE });
      C.api = api; C.g = g;
      sizeCloset();
      return api.ready().then(function () {
        if (gen !== C.gen) return;
        api.setAnim('Idle');
        C.ready = true;
        C.failed = false;
        syncCloset(true);
        loop();
      });
    }).catch(function (e) {
      if (gen !== C.gen) return;
      console.warn('3D closet unavailable, showing 2D preview', e);
      C.failed = true;
      if (C.full) C.full.style.visibility = '';
      if (C.bust) C.bust.style.visibility = '';
      if (C.canvas) C.canvas.style.display = 'none';
    });
  }

  function syncCloset(force) {
    if (!C.ready || !C.api) return;
    var L = myLook();
    if (!L) return;
    if (L.gender !== C.g) { startClosetEngine(L.gender); return; }
    var sig = lookSig(L);
    if (!force && sig === C.sig) return;
    C.sig = sig;
    var api = C.api, gen = C.gen;
    var p = P3();
    C.chain = Promise.resolve(C.chain).then(function () {
      if (gen !== C.gen) return;
      return p.applyLookTo(api, L);
    }).then(function () {
      if (gen !== C.gen) return;
      C.applied = L;
      if (C.full) C.full.style.visibility = 'hidden';
      if (C.bust) C.bust.style.visibility = 'hidden';
      C.canvas.style.display = 'block';
    }).catch(function (e) { console.warn('3D closet look', e); });
  }

  function drawBust() {
    if (!C.bust || !C.canvas || !C.applied) return;
    var b = C.bust, x = b.getContext('2d');
    if (!x) return;
    var cw = C.canvas.width, ch = C.canvas.height;
    if (!cw || !ch) return;
    // head + shoulders: top ~46% of the full-body frame, centred
    var srcH = ch * 0.47, srcW = srcH * (b.width / b.height);
    var sx = (cw - srcW) / 2, sy = ch * 0.005;
    x.clearRect(0, 0, b.width, b.height);
    try { x.drawImage(C.canvas, sx, sy, srcW, srcH, 0, 0, b.width, b.height); } catch (e) { }
  }

  function loop() {
    if (C.raf) return;
    var step = function (t) {
      C.raf = 0;
      if (!closetOpen()) { teardownCloset(); return; }
      C.raf = requestAnimationFrame(step);
      if (!C.api || !C.ready) return;
      var dt = C.last ? Math.min(0.1, (t - C.last) / 1000) : 0.016;
      C.last = t;
      syncCloset(false);
      if (!C.api) return;
      C.api.setYaw(C.yaw);
      C.api.tick(dt);
      drawBust();
    };
    C.raf = requestAnimationFrame(step);
  }

  function teardownCloset() {
    C.gen++;
    if (C.raf) cancelAnimationFrame(C.raf);
    C.raf = 0;
    if (C.api) { try { C.api.dispose(); } catch (e) { } }
    C.api = null; C.ready = false; C.stage = null; C.canvas = null; C.full = null; C.bust = null; C.g = null;
  }

  // Hold + slide left/right: full turn across ~1.1 stage widths. Works with touch and mouse.
  function bindRotate(cv) {
    var active = false, lastX = 0, pid = null, moved = 0;
    var down = function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      active = true; pid = e.pointerId; lastX = e.clientX; moved = 0;
      try { cv.setPointerCapture(pid); } catch (err) { }
      cv.classList.add('turning');
    };
    var move = function (e) {
      if (!active || (pid !== null && e.pointerId !== pid)) return;
      var dx = e.clientX - lastX;
      lastX = e.clientX; moved += Math.abs(dx);
      var w = cv.clientWidth || 138;
      // slide right -> character turns to its left (follows the finger)
      C.yaw += dx / (w * 1.1) * Math.PI * 2;
      C.yaw = ((C.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      if (e.cancelable) e.preventDefault();
    };
    var up = function (e) {
      if (!active) return;
      active = false; pid = null;
      cv.classList.remove('turning');
    };
    if (window.PointerEvent) {
      cv.addEventListener('pointerdown', down);
      cv.addEventListener('pointermove', move);
      cv.addEventListener('pointerup', up);
      cv.addEventListener('pointercancel', up);
    } else {
      var tp = function (e) { var t = e.changedTouches[0]; return { clientX: t.clientX, pointerId: t.identifier, pointerType: 'touch', cancelable: e.cancelable, preventDefault: function () { e.preventDefault(); } }; };
      cv.addEventListener('touchstart', function (e) { down(tp(e)); });
      cv.addEventListener('touchmove', function (e) { move(tp(e)); });
      cv.addEventListener('touchend', function (e) { up(tp(e)); });
      cv.addEventListener('mousedown', function (e) { down({ clientX: e.clientX, pointerId: 1, button: e.button }); });
      window.addEventListener('mousemove', function (e) { move({ clientX: e.clientX, pointerId: 1 }); });
      window.addEventListener('mouseup', up);
    }
  }

  function setupCloset() {
    var full = closetOpen();
    if (!full) return;
    if (C.full === full && C.canvas && document.body.contains(C.canvas)) return;
    if (C.canvas) teardownCloset();
    C.full = full;
    C.bust = document.getElementById('cust-bust');
    C.stage = full.parentNode;
    C.canvas = makeClosetCanvas(full);
    C.canvas.style.display = 'none';
    var L = myLook();
    startClosetEngine(L ? L.gender : 'male');
  }

  // ---------------- portraits on canvases ----------------
  // mode: 'bust' (head), 'full' (front), 'back'
  var cache = {};   // key -> canvas
  var cacheKeys = [];
  var queue = [];
  var busy = false;

  function renderLook(L, mode, w, h) {
    var R = renderer(L.gender);
    var key = mode + '|' + w + 'x' + h + '|' + lookSig(L);
    if (cache[key]) return Promise.resolve(cache[key]);
    var job = function () { return R.ready.then(function () {
      if (R.failed || !R.api) return null;
      if (cache[key]) return cache[key];
      var api = R.api;
      var dpr = 1;
      api.resize(w, h, dpr);
      if (mode === 'head') api.setFraming(1.35, L.gender === 'female' ? 1.36 : 1.40, 2);
      else if (mode === 'bust') api.setFraming(1.55, L.gender === 'female' ? 1.33 : 1.36, 4);
      else api.setFraming(4.5, L.gender === 'female' ? 0.78 : 0.82, 5);
      api.setYaw(mode === 'back' ? Math.PI : 0);
      return Promise.resolve(P3().applyLookTo(api, L)).then(function () {
        api.tick(0.016);
        api.renderOnce();
        var out = document.createElement('canvas');
        out.width = w; out.height = h;
        out.getContext('2d').drawImage(R.canvas, 0, 0, w, h);
        cache[key] = out; cacheKeys.push(key);
        if (cacheKeys.length > 160) { delete cache[cacheKeys.shift()]; }
        return out;
      });
    }); };
    // serialize jobs per renderer: each render starts only after the previous one finished
    R.chain = R.chain.then(job, job);
    return R.chain;
  }

  function paint(c, img) {
    if (!img || !c || !document.body.contains(c)) return;
    var x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, c.width, c.height);
    // contain
    var k = Math.min(c.width / img.width, c.height / img.height);
    var w = img.width * k, h = img.height * k;
    x.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
    c._p3dDone = true;
  }

  function request(c, L, mode) {
    if (!c || !L) return false;
    var sig = mode + '|' + lookSig(L);
    if (c._p3dSig === sig && c._p3dDone) return true;
    c._p3dSig = sig; c._p3dDone = false;
    var w = Math.max(64, Math.min(512, c.width || 128)), h = Math.max(64, Math.min(768, c.height || 128));
    if (mode === 'bust') { w = h = Math.max(96, Math.min(256, Math.max(c.width, c.height) || 128)); }
    renderLook(L, mode, w, h).then(function (img) {
      if (c._p3dSig === sig) paint(c, img);
    }).catch(function (e) { console.warn('3D portrait', e); });
    return true;
  }

  function friendLook(uid) {
    var ws = window.__ws;
    try {
      var snap = ws && ws.friendsSnap ? ws.friendsSnap : null;
    } catch (e) { }
    return null;
  }

  // Hook the game's canvas painter: wrap hydrate by intercepting draws after it runs.
  function scanPortraits(root) {
    root = root || document;
    if (!P3() || !window.Pilot3DEngine && false) return;
    var all = root.querySelectorAll ? root.querySelectorAll('canvas') : [];
    for (var i = 0; i < all.length; i++) {
      var c = all[i];
      if (!c._p3d || c.id === 'cust-full' || c.id === 'cust-bust') continue;
      var L = lookOf(c._p3d.avatar, c._p3d.gear);
      if (L) request(c, L, c._p3d.mode);
    }
  }

  window.Pilot3DPortraits = {
    request: request,
    lookOf: lookOf,
    scan: scanPortraits,
    closet: function () { return { yaw: C.yaw, ready: C.ready, failed: C.failed, gender: C.g, deg: Math.round(C.yaw * 180 / Math.PI) % 360 }; },
    setYawDeg: function (d) { C.yaw = d * Math.PI / 180; },
    renderLook: renderLook
  };

  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    setTimeout(function () {
      pending = false;
      try { setupCloset(); scanPortraits(document); paintThumbs(); } catch (e) { console.warn('3d closet scan', e); }
    }, 30);
  }


  // ---------------- closet thumbnails (hair / face / beard) in 3D ----------------
  function blitThumb(cv, img) {
    var x = cv.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, cv.width, cv.height);
    x.drawImage(img, 0, 0, cv.width, cv.height);
  }
  function paintThumbs() {
    var ws = window.__ws;
    if (!ws || !ws.save || !closetOpen()) return;
    var list = document.querySelectorAll('canvas[data-thumb]');
    for (var i = 0; i < list.length; i++) {
      (function (cv) {
        var kind = cv.dataset.thumb, val = cv.dataset.val;
        if (kind !== 'hair' && kind !== 'face' && kind !== 'beard') return;
        var a = ws.save.avatar || {};
        var av = {};
        for (var k in a) av[k] = a[k];
        av.hat = 'none'; av.eyewear = 'none'; av.fpvGoggles = false; av.raidGoggles = '';
        if (kind === 'hair') { av.hair = val; if (val === 'hoodup') av.top = 'pullover_hoodie'; }
        else if (kind === 'face') av.face = Number(val);
        else av.beard = val;
        var L = lookOf(av, ws.save.gear);
        if (!L) return;
        var sig = kind + '|' + val + '|' + lookSig(L);
        if (cv._p3dThumbImg && cv._p3dThumbImgSig === sig) { blitThumb(cv, cv._p3dThumbImg); cv._p3dThumb = sig; return; }   // reblit: the 2D painter may have redrawn this canvas
        if (cv._p3dThumb === sig) return;
        cv._p3dThumb = sig;
        renderLook(L, 'head', 128, 128).then(function (img) {
          if (!img || cv._p3dThumb !== sig || !document.body.contains(cv)) return;
          cv._p3dThumbImg = img; cv._p3dThumbImgSig = sig;
          blitThumb(cv, img);
        }).catch(function () { cv._p3dThumb = null; });
      })(list[i]);
    }
  }

  function boot() {
    var mo = new MutationObserver(schedule);
    mo.observe(document.body, { childList: true, subtree: true });
    setInterval(function () { try { scanPortraits(document); if (closetOpen()) { setupCloset(); paintThumbs(); } } catch (e) { } }, 700);
    schedule();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
