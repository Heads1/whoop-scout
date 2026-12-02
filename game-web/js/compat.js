/* Whoop Scout — tiny runtime polyfills for old Android System WebViews (Chromium 69+).
   ES5 only, no dependencies. Loaded before every other script. Safe to run on new WebViews (each
   polyfill only installs when the feature is missing). */
(function () {
  'use strict';
  var g = typeof window !== 'undefined' ? window : this;
  function def(obj, name, fn) {
    if (!obj || obj[name]) return;
    try { Object.defineProperty(obj, name, { value: fn, writable: true, configurable: true }); } catch (e) { obj[name] = fn; }
  }
  // globalThis (Chrome 71) — MapLibre GL JS 4.x touches it while loading.
  if (typeof globalThis === 'undefined') { try { Object.defineProperty(g, 'globalThis', { value: g, writable: true, configurable: true }); } catch (e) { g.globalThis = g; } }
  // Promise.allSettled (Chrome 76) — radio.js
  def(Promise, 'allSettled', function (list) {
    return Promise.all(Array.prototype.map.call(list, function (p) {
      return Promise.resolve(p).then(
        function (value) { return { status: 'fulfilled', value: value }; },
        function (reason) { return { status: 'rejected', reason: reason }; });
    }));
  });
  // Array.prototype.flat / flatMap (Chrome 69/69)
  def(Array.prototype, 'flat', function (depth) {
    var d = depth === undefined ? 1 : Number(depth);
    return (function f(a, n) { return a.reduce(function (acc, v) { return acc.concat(Array.isArray(v) && n > 0 ? f(v, n - 1) : v); }, []); })(this, d);
  });
  def(Array.prototype, 'flatMap', function (fn, thisArg) { return Array.prototype.map.call(this, fn, thisArg).flat(1); });
  // Object.fromEntries (Chrome 73)
  def(Object, 'fromEntries', function (it) { var o = {}; Array.from(it).forEach(function (e) { o[e[0]] = e[1]; }); return o; });
  // Object.hasOwn (Chrome 93)
  def(Object, 'hasOwn', function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); });
  // String.prototype.replaceAll (Chrome 85), trimStart/trimEnd (Chrome 66)
  def(String.prototype, 'replaceAll', function (a, b) {
    if (a instanceof RegExp) return this.replace(a, b);
    return this.split(String(a)).join(typeof b === 'function' ? b(String(a)) : b);
  });
  def(String.prototype, 'trimStart', function () { return this.replace(/^\s+/, ''); });
  def(String.prototype, 'trimEnd', function () { return this.replace(/\s+$/, ''); });
  // .at() (Chrome 92)
  function at(i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return this[i]; }
  def(Array.prototype, 'at', at); def(String.prototype, 'at', at);
  // structuredClone (Chrome 98) — JSON-safe fallback, good enough for save-data shaped objects
  if (typeof g.structuredClone !== 'function') g.structuredClone = function (v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); };
  // CanvasRenderingContext2D.roundRect (Chrome 99) — sprites.js draws every drone/pilot with it
  if (g.CanvasRenderingContext2D && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      var rr = Array.isArray(r) ? r[0] : r;
      if (rr && typeof rr === 'object') rr = rr.x;
      rr = Math.max(0, Math.min(Number(rr) || 0, Math.abs(w) / 2, Math.abs(h) / 2));
      this.moveTo(x + rr, y);
      this.arcTo(x + w, y, x + w, y + h, rr);
      this.arcTo(x + w, y + h, x, y + h, rr);
      this.arcTo(x, y + h, x, y, rr);
      this.arcTo(x, y, x + w, y, rr);
      this.closePath();
    };
  }
  // Worker.postMessage(msg, { transfer }) options form (Chrome 77). MapLibre 4.x posts to its tile workers that way, and on
  // Chromium 69-76 that throws "Iterator getter is not callable" (map never loads). Patch both sides of the channel.
  (function () {
    if (!g.Worker || !g.Blob || !g.URL || !URL.createObjectURL) return;
    var needs = false;
    try {
      var probe = URL.createObjectURL(new Blob([''], { type: 'application/javascript' }));
      var w = new Worker(probe);
      try { w.postMessage(0, { transfer: [] }); } catch (e) { needs = true; }
      w.terminate();
    } catch (e) {}
    if (!needs) return;
    var NativeWorker = g.Worker, proto = NativeWorker.prototype, nativePost = proto.postMessage;
    proto.postMessage = function (m, o) {
      if (o && !Array.isArray(o) && typeof o === 'object') o = o.transfer || [];
      return nativePost.call(this, m, o);
    };
    // Inside the worker: prepend the same shim, then load the original blob script.
    var PRE = '(function(){var p=self.postMessage;self.postMessage=function(m,o){if(o&&!Array.isArray(o)&&typeof o==="object")o=o.transfer||[];return p.call(self,m,o)}})();';
    g.Worker = function (url, opts) {
      var u = String(url);
      if (u.indexOf('blob:') === 0) url = URL.createObjectURL(new Blob([PRE + 'importScripts(' + JSON.stringify(u) + ');'], { type: 'application/javascript' }));
      return new NativeWorker(url, opts);
    };
    g.Worker.prototype = proto;
  })();
})();
