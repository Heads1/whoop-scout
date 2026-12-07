// CA-57: Gym / Shop (and Prop-Stop / Battle Ground) map markers must not blink or get rebuilt while the player stands still,
// including far markers at high zoom-in (camera pitch ~76) where they sit right on MapLibre's horizon line, tiny camera
// nudges (GPS wobble / compass) and a pitch change to top-down and back. Night mode + Xmas (twinkles, snow) on.
const { launch, check, w } = require('./xmas_smoke_lib');
(async () => {
  const L = await launch();
  try {
    const p = await L.open('&xmas=1');
    await p.evaluate(() => { try { __ws.setNightMode(true); } catch (e) {} });
    await w(800);
    const setup = await p.evaluate(async () => {
      const m = __ws.map, c = m.getCenter(), arr = __ws.spots; arr.length = 0;
      const bear = m.getBearing() * Math.PI / 180;
      const off = (d, a) => ({ lat: c.lat + (Math.cos(bear) * d - Math.sin(bear) * a) / 111320, lon: c.lng + (Math.sin(bear) * d + Math.cos(bear) * a) / (111320 * Math.cos(c.lat * Math.PI / 180)) });
      [['gym', 300], ['shop', 450], ['gym', 700], ['shop', 760], ['gym', 820], ['shop', 850], ['propstop', 300], ['battle', 500], ['propstop', 840]]
        .forEach(([k, d], i) => arr.push(Object.assign({ id: 'ms-' + k + d, gen: true, kind: k, label: k, tier: 2, leader: 'heads' }, off(d, (i - 4) * 22))));
      __ws.renderSpots();
      __ws.setCamZoom(19.3);                        // max zoom-in: pitch 76, far markers sit on the horizon line
      await new Promise(r => setTimeout(r, 600));
      window.__ms = { els: arr.map(s => __ws.markers.get(s.id).getElement()), mk: arr.map(s => __ws.markers.get(s.id)), log: [] };
      const mo = new MutationObserver(ms => { for (const mu of ms) window.__ms.log.push([mu.type, mu.attributeName || '', mu.target.className && mu.target.className.baseVal === undefined ? String(mu.target.className).slice(0, 30) : 'svg']); });
      for (const el of window.__ms.els) mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'data-culled', 'data-sky'] });
      window.__ms.mo = mo;
      return { n: arr.length, pitch: m.getPitch(), night: __ws.nightModeOn && __ws.nightModeOn(), xmas: __ws.xmasOn() };
    });
    const shown = () => p.evaluate(() => window.__ms.els.map(el => (el.style.display === 'none' ? 0 : 1)).join(''));
    const vis0 = await shown();
    check('max zoom-in (pitch ~76), night + Xmas: every gym/shop/stop/battle marker within range is shown', /^1+$/.test(vis0), vis0 + ' ' + JSON.stringify(setup));

    // idle ~10 s with tiny camera nudges (what GPS wobble / compass do on a phone), sampling the visible set every 250 ms
    const seen = new Set([vis0]);
    for (let i = 0; i < 40; i++) {
      await p.evaluate(i => {
        const m = __ws.map, k = (i % 4);
        m.setPitch(76 + [0, -0.3, -0.55, -0.2][k]);       // sub-degree pitch nudges
        m.setBearing(m.getBearing() + (i % 2 ? 0.2 : -0.2));
      }, i);
      await w(250);
      seen.add(await shown());
    }
    check('idle ~10 s with tiny camera nudges: markers never blink (visible set never changes)', seen.size === 1 && [...seen][0] === vis0, JSON.stringify([...seen]));

    // pitch change to top-down and back to angled: nothing vanishes at any step
    const steps = [];
    for (const z of [19.3, 18.5, 17.4, 16.6, 17.4, 18.5, 19.3]) {
      await p.evaluate(z => __ws.setCamZoom(z), z); await w(250); steps.push(await shown());
    }
    check('pitch to top-down and back: markers stay shown at every step', steps.every(s => /^1+$/.test(s)), steps.join(' '));

    const r = await p.evaluate(() => {
      const ms = window.__ms; ms.mo.takeRecords();
      const disp = ms.log.filter(l => l[1] === 'style' || l[1] === 'data-sky');
      return {
        sameEls: ms.els.every((el, i) => el.isConnected && __ws.spots[i] && __ws.markers.get(__ws.spots[i].id) === ms.mk[i] && ms.mk[i].getElement() === el),
        childChanges: ms.log.filter(l => l[0] === 'childList').length,
        hiddenFlips: ms.els.filter(el => el.dataset.sky === '1' || el.dataset.culled === '1').length
      };
    });
    check('markers are not re-created over the run (same marker objects, still in the page, no children swapped)', r.sameEls && r.childChanges === 0, JSON.stringify(r));

    // the guards stay: a marker behind the camera is still hidden, and one beyond the 860 m rule too
    const guards = await p.evaluate(async () => {
      const m = __ws.map, c = m.getCenter(), arr = __ws.spots, bear = m.getBearing() * Math.PI / 180;
      const at = (d, a) => ({ lat: c.lat + (Math.cos(bear) * d - Math.sin(bear) * a) / 111320, lon: c.lng + (Math.sin(bear) * d + Math.cos(bear) * a) / (111320 * Math.cos(c.lat * Math.PI / 180)) });
      arr.push(Object.assign({ id: 'ms-behind', gen: true, kind: 'gym', label: 'g', tier: 2, leader: 'heads' }, at(-200, 0)));
      arr.push(Object.assign({ id: 'ms-far', gen: true, kind: 'shop', label: 's', tier: 2 }, at(1200, 0)));
      __ws.renderSpots(); await new Promise(r => setTimeout(r, 300));
      const d = id => __ws.markers.get(id).getElement().style.display;
      return { behind: d('ms-behind'), far: d('ms-far') };
    });
    check('behind-camera and too-far markers are still hidden', guards.behind === 'none' && guards.far === 'none', JSON.stringify(guards));
    check('no page errors', L.errs.length === 0, L.errs.join(' | ').slice(0, 300));
  } finally { await L.close(); }
})();
