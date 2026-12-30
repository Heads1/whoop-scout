/* Whoop Scout 3D closet + 3D pilot portraits (b160 serialized shared engine + grouped queue).
   - One warm 3D engine per gender shared safely between Closet preview and offscreen Portraits.
   - All applies/renders on an engine are strictly serialized through entry.chain (zero races).
   - HUD/player bust starts immediately behind the boot splash and applies the full outfit so
     opening Pilot Profile or Closet needs no socks/shoes/pants reload.
   - Groups queued portrait renders by gender and similar outfit without reordering DOM rows.
   - Latest-wins coalescing for outfit changes (drops stale queued taps).
   - Persistent IndexedDB + memory cache for 3D portraits (instant paint, zero 2D flash).
   Falls back to 2D only if WebGL / the 3D engine genuinely fails to start. */
(function () {
  'use strict';
  var BASE = 'vroid3d/';
  var LS_KEY = 'ws.p3d.portraits.v1';
  var MEM_MAX = 180;
  var globalFailed = false;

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
    return L ? 'v160:' + JSON.stringify([L.gender, L.hair, L.beard, L.face, L.items, L.colors, L.hairColor, L.skin, L.fx || null, L.gear3d || null]) : '';
  }
  function myLook() {
    var ws = window.__ws;
    if (!ws || !ws.save) return null;
    return lookOf(ws.save.avatar, ws.save.gear);
  }

  // ---------------- bundle loader ----------------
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

  // ---------------- persistent portrait cache (IndexedDB, never touches localStorage) ----------------
  var IDB_NAME = 'ws_portraits_v1';
  var IDB_STORE = 'portraits';
  var IDB_MAX_ENTRIES = 64;
  var IDB_MAX_BYTES = 2 * 1024 * 1024;
  var memCache = Object.create(null);
  var memOrder = [];
  var idbP = null;

  try {
    localStorage.removeItem(LS_KEY);
    var rm = [];
    for (var li = 0; li < localStorage.length; li++) {
      var lk = localStorage.key(li);
      if (lk && lk.indexOf('p3d_pc_') === 0) rm.push(lk);
    }
    for (var ri = 0; ri < rm.length; ri++) localStorage.removeItem(rm[ri]);
  } catch (e) {}

  function openIdb() {
    if (idbP) return idbP;
    if (typeof indexedDB === 'undefined') return (idbP = Promise.resolve(null));
    idbP = new Promise(function (resolve) {
      try {
        var req = indexedDB.open(IDB_NAME, 4);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (req.transaction && db.objectStoreNames.contains(IDB_STORE)) req.transaction.objectStore(IDB_STORE).clear();
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            var st = db.createObjectStore(IDB_STORE, { keyPath: 'k' });
            st.createIndex('t', 't', { unique: false });
          }
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
    return idbP;
  }

  function idbPrune(db) {
    try {
      var tx = db.transaction(IDB_STORE, 'readwrite');
      var st = tx.objectStore(IDB_STORE);
      var req = st.getAll();
      req.onsuccess = function () {
        var rows = req.result || [];
        rows.sort(function (a, b) { return (a.t || 0) - (b.t || 0); });
        var total = 0;
        for (var i = 0; i < rows.length; i++) total += (rows[i].sz || 0);
        while (rows.length > IDB_MAX_ENTRIES || total > IDB_MAX_BYTES) {
          var old = rows.shift();
          if (!old) break;
          total -= (old.sz || 0);
          try { st.delete(old.k); } catch (e) {}
        }
      };
    } catch (e) {}
  }

  function idbPut(key, dataUrl) {
    openIdb().then(function (db) {
      if (!db) return;
      try {
        var tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put({ k: key, d: dataUrl, t: Date.now(), sz: dataUrl.length });
        tx.oncomplete = function () { idbPrune(db); };
      } catch (e) {}
    });
  }

  function putCache(key, cv, persist) {
    if (!memCache[key]) memOrder.push(key);
    memCache[key] = cv;
    while (memOrder.length > MEM_MAX) delete memCache[memOrder.shift()];
    if (persist) {
      setTimeout(function () {
        try {
          var url = cv.toDataURL('image/webp', 0.80);
          if (url && url.length < 180000) idbPut(key, url);
        } catch (e) {}
      }, 120);
    }
  }

  function getLsImage(key) {
    return openIdb().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(IDB_STORE, 'readonly');
          var req = tx.objectStore(IDB_STORE).get(key);
          req.onsuccess = function () {
            var row = req.result;
            if (!row || !row.d) { resolve(null); return; }
            var im = new Image();
            im.onload = function () { putCache(key, im, false); resolve(im); };
            im.onerror = function () { resolve(null); };
            im.src = row.d;
          };
          req.onerror = function () { resolve(null); };
        } catch (e) { resolve(null); }
      });
    });
  }

  // ---------------- scroll / touch quiet window ----------------
  var quietUntil = 0;
  function bumpQuiet() { quietUntil = performance.now() + 180; }
  try {
    window.addEventListener('scroll', bumpQuiet, { capture: true, passive: true });
    window.addEventListener('touchstart', bumpQuiet, { capture: true, passive: true });
    window.addEventListener('touchmove', bumpQuiet, { capture: true, passive: true });
    window.addEventListener('wheel', bumpQuiet, { capture: true, passive: true });
  } catch (e) {}
  function waitQuiet() {
    var wait = quietUntil - performance.now();
    if (wait <= 0) return Promise.resolve();
    return new Promise(function (res) { setTimeout(function () { res(waitQuiet()); }, Math.ceil(wait)); });
  }

  // ---------------- shared warm 3D engine pool (one per gender, strictly serialized) ----------------
  var sharedEng = {};
  var closetActiveGender = null;
  var closetFreeWaiters = [];

  function noop() {}
  function notifyClosetFree() {
    var ws = closetFreeWaiters;
    closetFreeWaiters = [];
    for (var i = 0; i < ws.length; i++) {
      try { ws[i](); } catch (e) {}
    }
  }

  function ensureSharedEngine(g) {
    if (sharedEng[g] && !sharedEng[g].failed) return sharedEng[g];
    var cv = document.createElement('canvas');
    cv.width = 4; cv.height = 4;
    var entry = { canvas: cv, api: null, ready: false, failed: false, readyP: null, chain: Promise.resolve(), boundRotate: false };
    sharedEng[g] = entry;
    entry.readyP = loadBundle().then(function () {
      var f = window.Pilot3DEngine && window.Pilot3DEngine[g];
      if (!f) throw new Error('3D engine missing');
      var api = f({ canvas: cv, base: BASE });
      entry.api = api;
      return api.ready().then(function () {
        api.setAnim('Idle');
        entry.ready = true;
        return entry;
      });
    }).catch(function (e) {
      entry.failed = true;
      globalFailed = true;
      console.warn('3D shared engine', e);
      return entry;
    });
    return entry;
  }

  // Serialize every apply/render on a given engine entry so closet and portrait jobs never overlap.
  function runSerialized(entry, fn) {
    var p = entry.chain.then(fn, fn);
    entry.chain = p.then(noop, noop);
    return p;
  }

  // ---------------- grouped portrait render queue ----------------
  var pendingJobs = [];
  var draining = false;
  var lastRendered = null;

  function scoreJob(job) {
    var s = job.lazy ? 0 : 100;
    if (!lastRendered || !job.L) return s;
    var L = job.L;
    if (L.gender === lastRendered.gender) s += 16;
    var top = L.items && L.items.top;
    if (top && top === lastRendered.top) s += 8;
    if (L.hair === lastRendered.hair) s += 4;
    if (L.skin === lastRendered.skin) s += 2;
    return s;
  }

  function pickNextJob() {
    var bestIdx = -1, bestScore = -1;
    for (var i = pendingJobs.length - 1; i >= 0; i--) {
      var j = pendingJobs[i];
      if (j.isStillWanted && !j.isStillWanted()) {
        pendingJobs.splice(i, 1);
        j.resolve(null);
        continue;
      }
      if (memCache[j.key]) {
        pendingJobs.splice(i, 1);
        j.resolve(memCache[j.key]);
        continue;
      }
      if (closetActiveGender && j.L && j.L.gender === closetActiveGender) continue;
      var sc = scoreJob(j);
      if (sc > bestScore || (sc === bestScore && i < bestIdx)) {
        bestScore = sc;
        bestIdx = i;
      }
    }
    if (bestIdx < 0) return null;
    return pendingJobs.splice(bestIdx, 1)[0];
  }

  function runOnePortrait(j) {
    var L = j.L, mode = j.mode, w = j.w, h = j.h, key = j.key, persist = j.persist, isStillWanted = j.isStillWanted;
    if (isStillWanted && !isStillWanted()) return Promise.resolve(null);
    if (memCache[key]) return Promise.resolve(memCache[key]);
    if (closetActiveGender === L.gender) {
      pendingJobs.push(j);
      return Promise.resolve('__requeued__');
    }
    // Player's own non-lazy bust applies full outfit so Pilot Profile / Closet need no socks/shoes reload.
    var bustOnly = (mode === 'bust' || mode === 'head') && !j.fullOutfit;
    var R = ensureSharedEngine(L.gender);
    return R.readyP.then(function () {
      if (R.failed || !R.api) return null;
      return runSerialized(R, function () {
        if (isStillWanted && !isStillWanted()) return null;
        if (memCache[key]) return memCache[key];
        if (closetActiveGender === L.gender) {
          pendingJobs.push(j);
          return '__requeued__';
        }
        var api = R.api, srcCanvas = R.canvas;
        api.resize(w, h, 1);
        if (mode === 'head') api.setFraming(1.35, L.gender === 'female' ? 1.36 : 1.40, 2);
        else if (mode === 'bust') api.setFraming(1.55, L.gender === 'female' ? 1.33 : 1.36, 4);
        else api.setFraming(4.5, L.gender === 'female' ? 0.78 : 0.82, 5);
        api.setYaw(mode === 'back' ? Math.PI : 0);
        return Promise.resolve(P3().applyLookTo(api, L, { bustOnly: bustOnly })).then(function () {
          if (isStillWanted && !isStillWanted()) return null;
          if (closetActiveGender === L.gender) {
            pendingJobs.push(j);
            return '__requeued__';
          }
          return waitQuiet().then(function () {
            if (isStillWanted && !isStillWanted()) return null;
            if (closetActiveGender === L.gender) {
              pendingJobs.push(j);
              return '__requeued__';
            }
            api.tick(0.016);
            api.renderOnce();
            var out = document.createElement('canvas');
            out.width = w; out.height = h;
            out.getContext('2d').drawImage(srcCanvas, 0, 0, w, h);
            putCache(key, out, !!persist);
            lastRendered = { gender: L.gender, top: L.items && L.items.top, hair: L.hair, skin: L.skin };
            return out;
          });
        });
      });
    });
  }

  function drainQueue() {
    if (draining) return;
    var next = pickNextJob();
    if (!next) {
      if (pendingJobs.length && closetActiveGender) {
        closetFreeWaiters.push(drainQueue);
      }
      return;
    }
    draining = true;
    new Promise(function (res) { setTimeout(res, 12); })
      .then(waitQuiet)
      .then(function () { return runOnePortrait(next); })
      .then(function (img) {
        if (img !== '__requeued__') next.resolve(img);
      }, function (err) {
        console.warn('3D portrait job', err);
        next.resolve(null);
      })
      .then(function () {
        draining = false;
        drainQueue();
      });
  }

  function renderLook(L, mode, w, h, persist, isStillWanted) {
    var key = mode + '|' + w + 'x' + h + '|' + lookSig(L);
    if (memCache[key]) return Promise.resolve(memCache[key]);
    var lsP = getLsImage(key);
    if (lsP) return lsP.then(function (im) { return im || renderLookLive(L, mode, w, h, key, persist, isStillWanted, false, false); });
    return renderLookLive(L, mode, w, h, key, persist, isStillWanted, false, false);
  }
  function renderLookLive(L, mode, w, h, key, persist, isStillWanted, lazy, fullOutfit) {
    if (memCache[key]) return Promise.resolve(memCache[key]);
    return new Promise(function (resolve) {
      pendingJobs.push({ L: L, mode: mode, w: w, h: h, key: key, persist: !!persist, isStillWanted: isStillWanted, lazy: !!lazy, fullOutfit: !!fullOutfit, resolve: resolve });
      drainQueue();
    });
  }

  // ---------------- neutral placeholder (never flashes 2D character) ----------------
  function paintPlaceholder(c, mode) {
    if (!c || c._p3dDone) return;
    var x = c.getContext('2d');
    if (!x) return;
    var w = c.width, h = c.height;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, w, h);
    x.save();
    x.fillStyle = 'rgba(148, 163, 184, 0.24)';
    if (mode === 'bust') {
      x.beginPath(); x.arc(w * 0.5, h * 0.38, Math.min(w, h) * 0.19, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.ellipse(w * 0.5, h * 0.86, w * 0.32, h * 0.26, 0, Math.PI, Math.PI * 2); x.fill();
    } else {
      var cx = w * 0.5;
      x.beginPath(); x.arc(cx, h * 0.19, Math.min(w, h) * 0.085, 0, Math.PI * 2); x.fill();
      x.beginPath();
      if (x.roundRect) x.roundRect(cx - w * 0.14, h * 0.30, w * 0.28, h * 0.36, 12);
      else x.rect(cx - w * 0.14, h * 0.30, w * 0.28, h * 0.36);
      x.fill();
    }
    x.restore();
  }

  function paint(c, img) {
    if (!img || !c || !document.body.contains(c)) return;
    var x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, c.width, c.height);
    var k = Math.min(c.width / img.width, c.height / img.height);
    var w = img.width * k, h = img.height * k;
    x.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
    c._p3dDone = true;
  }

  // Lazy viewport observer for scrollable lists (Friends, Pilot Board)
  var lazyObs = null;
  function nearViewport(c) {
    try {
      var r = c.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return false;
      var vh = window.innerHeight || 800;
      return r.bottom > -160 && r.top < vh + 160;
    } catch (e) { return true; }
  }
  function kickLazy(c) {
    var p = c && c._p3dPending;
    if (!p || c._p3dDone || c._p3dSig !== p.sig) { if (c) c._p3dPending = null; return; }
    c._p3dPending = null;
    if (memCache[p.key]) { paint(c, memCache[p.key]); return; }
    renderLookLive(p.L, p.mode, p.w, p.h, p.key, p.persist, function () {
      if (c._p3dSig !== p.sig || !document.body.contains(c)) return false;
      if (!nearViewport(c)) {
        c._p3dPending = p;
        if (lazyObs) lazyObs.observe(c);
        return false;
      }
      return true;
    }, true, false).then(function (img) {
      if (img && c._p3dSig === p.sig && document.body.contains(c)) paint(c, img);
    }).catch(function (e) { console.warn('3D portrait', e); });
  }
  function ensureLazyObs() {
    if (lazyObs || typeof IntersectionObserver !== 'function') return lazyObs;
    lazyObs = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (!entries[i].isIntersecting) continue;
        var el = entries[i].target;
        lazyObs.unobserve(el);
        kickLazy(el);
      }
    }, { rootMargin: '120px 0px' });
    return lazyObs;
  }

  function request(c, L, mode, persist, lazy) {
    if (!c || !L) return false;
    var sig = mode + '|' + lookSig(L);
    if (c._p3dSig === sig && c._p3dDone) return true;
    c._p3dSig = sig; c._p3dDone = false; c._p3dPending = null;
    var w = Math.max(64, Math.min(512, c.width || 128)), h = Math.max(64, Math.min(768, c.height || 128));
    if (mode === 'bust') { w = h = lazy ? 96 : Math.max(96, Math.min(256, Math.max(c.width, c.height) || 128)); }
    var key = mode + '|' + w + 'x' + h + '|' + lookSig(L);
    if (memCache[key]) { paint(c, memCache[key]); return true; }
    paintPlaceholder(c, mode);
    var fullOutfit = !lazy && (mode === 'bust') && (c.getAttribute('data-draw') === 'hero');
    var lsP = getLsImage(key);
    if (lsP) {
      lsP.then(function (im) {
        if (c._p3dSig !== sig || !document.body.contains(c)) return;
        if (im) { paint(c, im); return; }
        if (lazy && ensureLazyObs()) { c._p3dPending = { L: L, mode: mode, w: w, h: h, key: key, persist: !!persist, sig: sig }; lazyObs.observe(c); }
        else renderLookLive(L, mode, w, h, key, !!persist, function () { return c._p3dSig === sig && document.body.contains(c); }, false, fullOutfit).then(function (img) {
          if (img && c._p3dSig === sig && document.body.contains(c)) paint(c, img);
        }).catch(function (e) { console.warn('3D portrait', e); });
      });
      return true;
    }
    if (lazy && ensureLazyObs()) {
      c._p3dPending = { L: L, mode: mode, w: w, h: h, key: key, persist: !!persist, sig: sig };
      lazyObs.observe(c);
      return true;
    }
    renderLookLive(L, mode, w, h, key, !!persist, function () {
      return c._p3dSig === sig && document.body.contains(c);
    }, false, fullOutfit).then(function (img) {
      if (img && c._p3dSig === sig && document.body.contains(c)) paint(c, img);
    }).catch(function (e) { console.warn('3D portrait', e); });
    return true;
  }

  function attach(c, mode, avatar, gear, persist, lazy) {
    if (!c) return false;
    c._p3d = { mode: mode, avatar: avatar, gear: gear, persist: !!persist, lazy: !!lazy };
    var L = lookOf(avatar, gear);
    if (!L) { paintPlaceholder(c, mode); return true; }
    return request(c, L, mode, !!persist, !!lazy);
  }

  // ---------------- closet preview (reuses sharedEng[g], serialized through entry.chain) ----------------
  var C = {
    stage: null, full: null, bust: null, g: null, entry: null, api: null, canvas: null,
    yaw: 0, sig: '', gen: 0, raf: 0, last: 0, ready: false, failed: false,
    applying: false, pendingLook: null, pendingSig: ''
  };

  function closetOpen() {
    var f = document.getElementById('cust-full');
    return f && document.body.contains(f) ? f : null;
  }

  function getClosetEntry(g) {
    var entry = ensureSharedEngine(g);
    var cv = entry.canvas;
    cv.id = 'cust-3d';
    cv.className = entry.ready ? 'cust-3d' : 'cust-3d loading';
    cv.setAttribute('aria-label', 'Your 3D pilot. Hold and slide left or right to turn around.');
    if (!entry.boundRotate) {
      entry.boundRotate = true;
      bindRotate(cv);
    }
    return entry;
  }

  function sizeEntry(entry, g) {
    if (!entry || !entry.canvas) return;
    var w = 138, h = 184;
    var dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    entry.canvas.style.width = w + 'px';
    entry.canvas.style.height = h + 'px';
    if (entry.api) {
      entry.api.resize(w, h, dpr);
      entry.api.setFraming(4.6, g === 'female' ? 0.78 : 0.82, 6);
    }
  }

  function mountClosetGender(g) {
    var gen = ++C.gen;
    var prevG = closetActiveGender;
    C.g = g;
    closetActiveGender = g;
    // (d) If switching gender, immediately wake portrait jobs waiting on the previous gender.
    if (prevG && prevG !== g) {
      notifyClosetFree();
      drainQueue();
    }
    // (a) Keep C.ready=false and C.api=null until entry.chain + entry.readyP resolve so syncCloset cannot race.
    C.ready = false;
    C.api = null;
    C.applying = false;
    C.pendingLook = null;
    C.pendingSig = '';
    C.sig = '';
    var entry = getClosetEntry(g);
    C.entry = entry;
    if (C.canvas && C.canvas !== entry.canvas && C.canvas.parentNode) {
      C.canvas.parentNode.removeChild(C.canvas);
    }
    C.canvas = entry.canvas;
    C.canvas.id = 'cust-3d';
    C.canvas.style.visibility = 'hidden';
    C.failed = entry.failed;
    if (C.full && C.full.parentNode && C.canvas.parentNode !== C.full.parentNode) {
      C.full.parentNode.insertBefore(C.canvas, C.full.nextSibling);
    }
    C.canvas.style.display = 'block';
    C.canvas.classList.add('loading');

    Promise.all([entry.chain, entry.readyP]).then(function () {
      // (c) If closet closed before mount finished, release closetActiveGender and wake portraits.
      if (!closetOpen()) {
        if (closetActiveGender === g) teardownCloset();
        return;
      }
      if (gen !== C.gen) return;
      if (entry.failed || !entry.api) {
        C.failed = true;
        C.canvas.style.display = 'none';
        if (C.full) { C.full.style.display = ''; C.full.style.visibility = ''; }
        if (C.bust) { C.bust.style.display = ''; C.bust.style.visibility = ''; }
        return;
      }
      C.api = entry.api;
      C.ready = true;
      C.failed = false;
      sizeEntry(entry, g);
      syncCloset(true);
      loop();
    });
  }

  function syncCloset(force) {
    if (closetOpen() && (!C.canvas || !document.body.contains(C.canvas))) { setupCloset(); return; }
    if (!C.ready || !C.api) return;
    var L = myLook();
    if (!L) return;
    if (L.gender !== C.g) { mountClosetGender(L.gender); return; }
    var sig = lookSig(L);
    if (!force && sig === C.sig && !C.pendingLook) {
      if (!C.applying && C.canvas && C.sig) C.canvas.style.visibility = 'visible';
      return;
    }
    if (C.applying) {
      C.pendingLook = L;
      C.pendingSig = sig;
      return;
    }
    applyNextClosetLook(L, sig);
  }

  function applyNextClosetLook(L, sig) {
    var entry = C.entry, api = C.api, gen = C.gen;
    if (!entry || !api) return;
    C.applying = true;
    C.sig = sig;
    C.pendingLook = null;
    C.pendingSig = '';
    // (b) Serialize closet apply through entry.chain so closing closet mid-apply never overlaps with a portrait job.
    runSerialized(entry, function () {
      if (gen !== C.gen || !closetOpen()) return;
      return Promise.resolve(P3().applyLookTo(api, L)).then(function () {
        if (gen !== C.gen || !closetOpen()) return;
        if (api === C.api && C.canvas) {
          api.setYaw(C.yaw);
          api.tick(0.016);
          C.canvas.classList.remove('loading');
          C.canvas.style.visibility = 'visible';
        }
      });
    }).then(function () {
      if (gen !== C.gen) return;
      C.applying = false;
      if (C.pendingLook && C.pendingSig !== C.sig) {
        var nextL = C.pendingLook, nextS = C.pendingSig;
        applyNextClosetLook(nextL, nextS);
      }
    }).catch(function (e) {
      // (e) On apply error, don't leave the canvas permanently hidden.
      if (gen === C.gen) {
        C.applying = false;
        if (api === C.api && C.canvas) {
          C.canvas.classList.remove('loading');
          C.canvas.style.visibility = 'visible';
        }
      }
      console.warn('3D closet look', e);
    });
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
      if (C.api) {
        C.api.setYaw(C.yaw);
        C.api.tick(dt);
      }
    };
    C.raf = requestAnimationFrame(step);
  }

  function teardownCloset() {
    C.gen++;
    if (C.raf) cancelAnimationFrame(C.raf);
    C.raf = 0;
    if (C.canvas && C.canvas.parentNode) C.canvas.parentNode.removeChild(C.canvas);
    C.stage = null; C.full = null; C.bust = null; C.canvas = null; C.entry = null; C.api = null; C.ready = false;
    C.applying = false; C.pendingLook = null; C.pendingSig = '';
    if (closetActiveGender) {
      closetActiveGender = null;
      notifyClosetFree();
      drainQueue();
    }
  }

  function bindRotate(cv) {
    var active = false, lastX = 0, pid = null;
    var down = function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      active = true; pid = e.pointerId; lastX = e.clientX;
      try { cv.setPointerCapture(pid); } catch (err) { }
      cv.classList.add('turning');
    };
    var move = function (e) {
      if (!active || (pid !== null && e.pointerId !== pid)) return;
      var dx = e.clientX - lastX;
      lastX = e.clientX;
      var w = cv.clientWidth || 138;
      C.yaw += dx / (w * 1.1) * Math.PI * 2;
      C.yaw = ((C.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      if (e.cancelable) e.preventDefault();
    };
    var up = function () {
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
      cv.addEventListener('touchend', function () { up(); });
      cv.addEventListener('mousedown', function (e) { down({ clientX: e.clientX, pointerId: 1, button: e.button }); });
      window.addEventListener('mousemove', function (e) { move({ clientX: e.clientX, pointerId: 1 }); });
      window.addEventListener('mouseup', up);
    }
  }

  function setupCloset() {
    var full = closetOpen();
    if (!full) {
      // (c) Also catch closet removal before loop() starts.
      if (closetActiveGender || C.full) teardownCloset();
      return;
    }
    if (C.full === full && C.canvas && document.body.contains(C.canvas)) return;
    if (C.full && C.full !== full) teardownCloset();
    C.full = full;
    C.bust = document.getElementById('cust-bust');
    C.stage = full.parentNode;
    if (!globalFailed) {
      C.full.style.display = 'none';
      if (C.bust) C.bust.style.display = 'none';
    }
    var L = myLook();
    mountClosetGender(L ? L.gender : 'male');
  }

  function scanPortraits(root) {
    if (globalFailed) return;
    root = root || document;
    var all = root.querySelectorAll ? root.querySelectorAll('canvas') : [];
    for (var i = 0; i < all.length; i++) {
      var c = all[i];
      if (!c._p3d || c.id === 'cust-full' || c.id === 'cust-bust') continue;
      var L = lookOf(c._p3d.avatar, c._p3d.gear);
      if (L) request(c, L, c._p3d.mode, !!c._p3d.persist);
    }
  }

  window.Pilot3DPortraits = {
    attach: attach,
    request: request,
    lookOf: lookOf,
    scan: scanPortraits,
    syncCloset: function () { syncCloset(false); },
    failed: function () { return globalFailed; },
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
      try { setupCloset(); } catch (e) { console.warn('3d closet scan', e); }
    }, 24);
  }

  function boot() {
    var layer = document.getElementById('layer') || document.body;
    var mo = new MutationObserver(schedule);
    mo.observe(layer, { childList: true, subtree: true });
    schedule();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
