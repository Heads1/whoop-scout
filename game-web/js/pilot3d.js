/* Whoop Scout 3D pilot test layer (test builds only).
   Draws the VRoid 3D pilot (male / female) with hairstyles, male facial hair and the 37 shop clothing items
   on the live map, on a transparent WebGL canvas placed exactly where the 2D pilot canvas (#hero) is.
   Everything is opt-in behind the "3D Pilot" toggle; when it is OFF (or WebGL fails) the original 2D pilot is untouched.
   Choices are saved only in localStorage key ws_pilot3d_v1 (never in the cloud save). */
(function () {
  'use strict';
  if (!window.WS_CHANNEL || window.WS_CHANNEL === 'live') return;

  var KEY = 'ws_pilot3d_v1';
  var BASE = 'vroid3d/';
  var SLOTS = {
    female: ['top', 'bottom', 'socks', 'shoes'],
    male: ['top', 'bottom', 'socks', 'shoes', 'gloves', 'neck']
  };
  var SLOT_LABEL = { top: 'Top', bottom: 'Bottom', socks: 'Socks', shoes: 'Shoes', gloves: 'Gloves', neck: 'Necktie' };
  var BEARDS = [['none', 'None'], ['mustache', 'Mustache'], ['goatee', 'Goatee'], ['stubble', 'Stubble'], ['full', 'Full Beard'], ['long', 'Full Long Beard']];
  var SWATCHES = [
    ['orig', 'Original', null], ['white', 'White', '#f4f4f4'], ['black', 'Black', '#1a1a1a'], ['red', 'Red', '#d8262c'],
    ['blue', 'Blue', '#2456d6'], ['green', 'Green', '#2fa84a'], ['gold', 'Gold', '#e0b030'], ['purple', 'Purple', '#7b3fd1'], ['pink', 'Pink', '#f08cc0']
  ];
  // Default test outfits so the pilot shows dressed on first launch.
  function defaultLook(g) {
    if (g === 'female') return { hair: 3, beard: 'none', items: { top: 'top_t_shirt', bottom: 'bottom_jeans', socks: 'none', shoes: 'shoes_sneakers' }, colors: { top: 'orig', bottom: 'orig', socks: 'orig', shoes: 'orig' } };
    return { hair: 1, beard: 'none', items: { top: 'top_tshirt', bottom: 'bottom_jeans', socks: 'none', shoes: 'shoes_sneakers', gloves: 'none', neck: 'none' }, colors: { top: 'orig', bottom: 'orig', socks: 'orig', shoes: 'orig', gloves: 'orig', neck: 'orig' } };
  }
  var state = { on: true, gender: 'male', anim: 'auto', angle: 0, looks: { male: defaultLook('male'), female: defaultLook('female') } };
  try {
    var raw = localStorage.getItem(KEY);
    if (raw) {
      var o = JSON.parse(raw);
      if (o && typeof o === 'object') {
        if (typeof o.on === 'boolean') state.on = o.on;
        if (o.gender === 'male' || o.gender === 'female') state.gender = o.gender;
        if (o.anim === 'auto' || o.anim === 'idle' || o.anim === 'run') state.anim = o.anim;
        if (typeof o.angle === 'number' && isFinite(o.angle)) state.angle = o.angle;
        ['male', 'female'].forEach(function (g) {
          if (o.looks && o.looks[g]) {
            var L = state.looks[g], S = o.looks[g];
            if (typeof S.hair === 'number') L.hair = S.hair;
            if (typeof S.beard === 'string') L.beard = S.beard;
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

  // ---- runtime ----
  var app = null, hero = null, canvas = null, pill = null, drawer = null;
  var engine = null, engineGender = null, loading = false, failed = false, loadGen = 0;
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

    pill = el('button', 'p3d-pill', '3D');
    pill.id = 'p3d-pill';
    pill.type = 'button';
    pill.title = '3D Pilot tester';
    pill.setAttribute('aria-label', '3D Pilot tester');
    app.appendChild(pill);
    pill.addEventListener('click', function (e) { e.stopPropagation(); toggleDrawer(); });

    drawer = el('div', 'p3d-drawer');
    drawer.id = 'p3d-drawer';
    app.appendChild(drawer);
    drawer.addEventListener('click', onDrawerClick);
    drawer.addEventListener('change', onDrawerChange);
    drawer.addEventListener('input', onDrawerInput);
    // keep map gestures from starting inside the drawer
    ['touchstart', 'touchmove', 'pointerdown', 'mousedown', 'wheel'].forEach(function (ev) {
      drawer.addEventListener(ev, function (e) { e.stopPropagation(); });
      pill.addEventListener(ev, function (e) { e.stopPropagation(); });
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
    var g = state.gender, L = state.looks[g];
    var h = '';
    h += '<div class="p3d-head"><b>3D Pilot <small>test</small></b><span class="p3d-fps" id="p3d-fps"></span><button type="button" class="p3d-x" data-act="close" aria-label="Close">&#10005;</button></div>';
    h += '<div class="p3d-row"><span class="p3d-lbl">3D Pilot</span>' + toggleHtml(state.on) + '</div>';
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
    pill.classList.toggle('open', open);
    if (canvas) canvas.classList.toggle('p3d-preview', open);
    if (open) { loadManifest(state.gender).then(renderDrawer, renderDrawer); renderDrawer(); }
  }

  function onDrawerClick(e) {
    var t = e.target;
    while (t && t !== drawer && t.tagName !== 'BUTTON') t = t.parentNode;
    if (!t || t === drawer) return;
    var act = t.getAttribute('data-act');
    if (act === 'close') { toggleDrawer(false); return; }
    if (act === 'toggle') { setOn(!state.on); return; }
    if (act === 'reset-angle') { state.angle = 0; saveState(); renderDrawer(); return; }
    if (t.getAttribute('data-color')) {
      var slot = t.parentNode.getAttribute('data-swslot');
      setColor(slot, t.getAttribute('data-color'));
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
  function injectSettings() {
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
  function setHeroHidden(hidden) {
    if (!hero) return;
    if (hidden) {
      if (heroHiddenSaved === null) heroHiddenSaved = hero.style.opacity || '';
      hero.style.opacity = '0';
    } else if (heroHiddenSaved !== null) {
      hero.style.opacity = heroHiddenSaved;
      heroHiddenSaved = null;
    }
  }

  function destroyEngine() {
    if (engine) { try { engine.dispose(); } catch (e) { console.warn('pilot3d dispose', e); } }
    engine = null; engineGender = null; curAnim = null;
  }

  function applyLook(api, g) {
    var L = state.looks[g];
    var chain = Promise.resolve();
    chain = chain.then(function () { return api.setHair(L.hair); });
    if (g === 'male') chain = chain.then(function () { return api.setBeard(L.beard); });
    var spec = {};
    SLOTS[g].forEach(function (s) { spec[s] = L.items[s] || 'none'; });
    chain = chain.then(function () { return api.setOutfit(spec); });
    SLOTS[g].forEach(function (s) { chain = chain.then(function () { return api.setClothColor(s, L.colors[s] || 'orig'); }); });
    return chain;
  }

  function startEngine() {
    if (engine || loading || failed || !state.on) return;
    loading = true;
    var gen = ++loadGen;
    var g = state.gender;
    Promise.all([loadBundle(), loadManifest(g).catch(function () { return null; })]).then(function () {
      if (gen !== loadGen || !state.on) { loading = false; return; }
      var factory = window.Pilot3DEngine && window.Pilot3DEngine[g];
      if (!factory) throw new Error('3D engine missing');
      var api = factory({ canvas: canvas, base: BASE });
      engine = api; engineGender = g;
      api.__gen = gen;
      sizeCanvas();
      function applyLookUntilClean() {
        lookDirty = false;
        return applyLook(api, g).then(function () {
          if (gen !== loadGen || engine !== api) return;
          if (lookDirty) return applyLookUntilClean();
        });
      }
      return api.ready().then(function () {
        if (gen !== loadGen || engine !== api) return;
        return applyLookUntilClean();
      }).then(function () {
        loading = false;
        if (gen !== loadGen || engine !== api || !state.on) return;
        active = true;
        canvas.style.display = 'block';
        setHeroHidden(true);
        startLoop();
        if (drawerOpen()) renderDrawer();
      });
    }).catch(function (e) {
      console.warn('3D pilot unavailable, using 2D pilot:', e);
      loading = false;
      failed = true;
      fallback2D();
    });
  }

  function fallback2D() {
    active = false;
    stopLoop();
    destroyEngine();
    if (canvas) { canvas.style.display = 'none'; clearCanvas(); }
    setHeroHidden(false);
    if (pill) pill.classList.remove('p3d-on');
    syncSettingsToggle();
    if (drawerOpen()) renderDrawer();
  }

  function clearCanvas() {
    try { var gl = canvas.getContext('webgl2') || canvas.getContext('webgl'); if (gl) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); } } catch (e) { }
  }

  function setOn(on) {
    state.on = !!on;
    saveState();
    if (state.on) {
      failed = false;
      pill.classList.add('p3d-on');
      startEngine();
    } else {
      loadGen++;
      loading = false;
      active = false;
      stopLoop();
      destroyEngine();
      canvas.style.display = 'none';
      clearCanvas();
      setHeroHidden(false);
      pill.classList.remove('p3d-on');
    }
    syncSettingsToggle();
    if (drawerOpen()) renderDrawer();
  }

  function swapGender(g) {
    // rebuild the engine for the other pilot
    loadGen++;
    active = false;
    loading = false;
    destroyEngine();
    clearCanvas();
    if (state.on && !failed) startEngine();
  }
  function setGender(g) {
    if (g !== 'male' && g !== 'female') return;
    if (g === state.gender) return;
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
  function setHair(n) { if (!active) lookDirty = true; state.looks[state.gender].hair = n; saveState(); var p = withEngine(function (a) { return a.setHair(n); }); renderDrawer(); return p; }
  function setBeard(b) { if (!active) lookDirty = true; state.looks.male.beard = b; saveState(); return withEngine(function (a) { return a.setBeard(b); }); }
  function setItem(slot, id) {
    if (!active) lookDirty = true;
    state.looks[state.gender].items[slot] = id; saveState();
    return withEngine(function (a) { return a.setSlot(slot, id); });
  }
  function setColor(slot, c) {
    if (!active) lookDirty = true;
    state.looks[state.gender].colors[slot] = c; saveState();
    var p = withEngine(function (a) { return a.setClothColor(slot, c); });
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
  function covered() {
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
    if (state.on) pill.classList.add('p3d-on');
    canvas.style.display = 'none';
    var mo = new MutationObserver(function () { injectSettings(); });
    mo.observe(document.getElementById('layer') || document.body, { childList: true, subtree: true });
    window.addEventListener('resize', function () { if (engine) sizeCanvas(); });
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); failed = true; fallback2D(); });
    if (state.on) startEngine();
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
    engine: function () { return engine; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
