// Smoke: 1.0.9d What's New pop-up. Returning player updating from 1.0.9c: video 1 plays on launch, then the What's New
// pop-up shows right after with only alien glyphs in it (no English notes). Screenshots at 412x915 and 360x800.
const { launch, check, w } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const OUT = process.env.OUT || '/workspace/spirit_videos/live_shots';
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };
async function waitFor(p, fn, ms, arg) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { const r = await p.evaluate(fn, arg); if (r) return r; await w(250); }
  return null;
}
const gateIs = (want) => { const g = document.getElementById('spirit-gate'); return g && g.dataset.video === String(want) ? true : false; };
const pnShown = () => { const pn = document.getElementById('patch-notes'); return !!(pn && pn.offsetParent !== null); };
async function tap(p) { await p.mouse.click(p.viewport().width / 2, p.viewport().height / 2); }
async function playing(p, n) {
  return waitFor(p, (n) => { const v = document.getElementById('spirit-video-player'); return v && v.dataset.video === String(n) && !v.paused && v.currentTime > 0.3 ? true : false; }, 15000, n);
}
const PN = () => {
  const el = document.getElementById('patch-notes');
  if (!el) return null;
  const body = el.querySelector('#pn-body');
  const svg = el.querySelector('#pn-glyphs svg');
  const card = el.querySelector('.pn-card');
  const cr = card && card.getBoundingClientRect();
  const close = el.querySelector('#pn-close');
  const ccr = close && close.getBoundingClientRect();
  return {
    shown: el.offsetParent !== null,
    text: el.innerText.replace(/\s+/g, ' ').trim(),
    bodyText: body ? body.textContent.replace(/\s+/g, ' ').trim() : null,
    svg: !!svg, shapes: svg ? svg.querySelectorAll('path,ellipse,circle').length : 0,
    svgBox: svg ? (() => { const r = svg.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; })() : null,
    videoLayer: !!document.getElementById('spirit-video'),
    cardFits: !!cr && cr.top >= 0 && cr.bottom <= innerHeight && cr.left >= 0 && cr.right <= innerWidth,
    closeVisible: !!ccr && ccr.top > 0 && ccr.bottom <= innerHeight,
    closeText: close ? close.textContent.trim() : null,
    last: __ws.save.lastSeenVersion, ver: __ws.APP_VERSION,
  };
};
async function bootReturning(L, date, viewport, lastSeen) {
  const ts = new Date(date[0], date[1], date[2], 12, 0).getTime();
  const init = (phoneTs) => { const real0 = Date.now(), R = Date; class F extends R { constructor(...a) { if (a.length) super(...a); else super(phoneTs + (R.now() - real0)); } static now() { return phoneTs + (R.now() - real0); } } window.Date = F; };
  let p = await L.open('&spiritvideo=1&patchnotes=1&nosfx=1&appver=1.0.9d', { fresh: true, settle: 2500, init, initArg: ts });
  await p.evaluate((lv) => { __ws.save.lastSeenVersion = lv; __ws.persist(); }, lastSeen);
  await p.close();
  p = await L.open('&spiritvideo=1&patchnotes=1&nosfx=1&appver=1.0.9d', { fresh: false, settle: 2500, init, initArg: ts });
  if (viewport) { await p.setViewport(viewport); await w(500); }
  return p;
}
async function runCase(L, label, date, viewport, expectVideo, shot) {
  const tag = viewport ? viewport.width + 'x' + viewport.height : '412x915';
  const p = await bootReturning(L, date, viewport, '1.0.9c');
  if (expectVideo) {
    let ok = await waitFor(p, gateIs, 10000, expectVideo);
    wrap(label + ' ' + tag + ': video ' + expectVideo + ' tap screen shows first on launch', !!ok, '');
    wrap(label + ' ' + tag + ": What's New not shown while the video screen is up", !(await p.evaluate(pnShown)), '');
    await tap(p);
    ok = await playing(p, expectVideo);
    wrap(label + ' ' + tag + ': video ' + expectVideo + ' plays', !!ok, '');
    wrap(label + ' ' + tag + ": What's New not shown during the video", !(await p.evaluate(pnShown)), '');
    await w(1200);
    await p.evaluate(() => { const v = document.getElementById('spirit-video-player'); if (v && isFinite(v.duration)) v.currentTime = Math.max(0, v.duration - 0.4); });
  }
  const ok = await waitFor(p, pnShown, 8000);
  await w(600);
  const pn = await p.evaluate(PN);
  wrap(label + ' ' + tag + ": What's New pop-up appears" + (expectVideo ? ' right after video ' + expectVideo + ' ends' : ''), !!ok && pn && !pn.videoLayer, JSON.stringify(pn && { shown: pn.shown, videoLayer: pn.videoLayer }));
  wrap(label + ' ' + tag + ': pop-up body has no text at all (glyphs only)', !!pn && pn.bodyText === '', JSON.stringify(pn && pn.bodyText));
  wrap(label + ' ' + tag + ': pop-up shows only the Close button text, no English notes/title', !!pn && pn.text === 'Close', JSON.stringify(pn && pn.text));
  wrap(label + ' ' + tag + ': glyphs are drawn as SVG shapes', !!pn && pn.svg && pn.shapes >= 60 && pn.svgBox && pn.svgBox.w > 200, JSON.stringify(pn && { shapes: pn.shapes, svgBox: pn.svgBox }));
  wrap(label + ' ' + tag + ': card and Close fit on screen', !!pn && pn.cardFits && pn.closeVisible, JSON.stringify(pn && { cardFits: pn.cardFits, closeVisible: pn.closeVisible }));
  if (shot) await p.screenshot({ path: path.join(OUT, shot) });
  await p.click('#pn-close'); await w(600);
  const after = await p.evaluate(() => ({ gone: !document.getElementById('patch-notes'), last: __ws.save.lastSeenVersion }));
  wrap(label + ' ' + tag + ': Close hides it and saves last-seen 1.0.9d', after.gone && after.last === '1.0.9d', JSON.stringify(after));
  await p.close();
}
(async () => {
  const L = await launch();
  try {
    // Dec 17 (release morning): returning player from 1.0.9c -> video 1, then glyph What's New
    await runCase(L, 'Dec 17 update from 1.0.9c', [2026, 11, 17], null, 1, 'glyph_whats_new_412x915.png');
    await runCase(L, 'Dec 17 update from 1.0.9c', [2026, 11, 17], { width: 360, height: 800 }, 1, 'glyph_whats_new_360x800.png');
    // Dec 20: returning player who skipped the 17th-19th -> video 1 then video 2, then glyph What's New
    {
      const p = await bootReturning(L, [2026, 11, 20], null, '1.0.9c');
      let ok = await waitFor(p, gateIs, 10000, 1);
      wrap('Dec 20 first launch: video 1 tap screen first', !!ok, '');
      await tap(p); await playing(p, 1); await w(1000);
      await p.evaluate(() => { const v = document.getElementById('spirit-video-player'); if (v && isFinite(v.duration)) v.currentTime = Math.max(0, v.duration - 0.4); });
      ok = await waitFor(p, gateIs, 10000, 2);
      wrap('Dec 20 first launch: then video 2 tap screen', !!ok, '');
      wrap("Dec 20 first launch: What's New waits for video 2", !(await p.evaluate(pnShown)), '');
      await tap(p); await playing(p, 2); await w(1000);
      await p.evaluate(() => { const v = document.getElementById('spirit-video-player'); if (v && isFinite(v.duration)) v.currentTime = Math.max(0, v.duration - 0.4); });
      ok = await waitFor(p, pnShown, 8000);
      const pn = await p.evaluate(PN);
      wrap("Dec 20 first launch: glyph What's New appears after video 2", !!ok && pn && !pn.videoLayer && pn.text === 'Close' && pn.bodyText === '', JSON.stringify(pn && { text: pn.text, bodyText: pn.bodyText }));
      await p.screenshot({ path: path.join(OUT, 'dec20_after_video2_glyph_whats_new_412x915.png') });
      await p.close();
    }
    // Settings > Patch Notes reopens the same glyph pop-up
    {
      const p = await bootReturning(L, [2026, 11, 17], null, '1.0.9d');
      await p.evaluate(() => { __ws.save.spiritVideo1Seen = true; __ws.persist(); });
      await p.close();
      const ts = new Date(2026, 11, 17, 12).getTime();
      const q = await L.open('&spiritvideo=1&nosfx=1&appver=1.0.9d', { fresh: false, settle: 2500 });
      await q.evaluate(() => { __ws.closeAll(); __ws.openSettings(); }); await w(500);
      const has = await q.evaluate(() => !!document.getElementById('st-patch'));
      if (has) { await q.click('#st-patch'); await w(700); }
      const pn = await q.evaluate(PN);
      wrap('Settings > Patch Notes reopens the glyph-only pop-up', has && !!pn && pn.shown && pn.text === 'Close' && pn.svg, JSON.stringify(pn && { text: pn.text, svg: pn.svg }));
      await q.screenshot({ path: path.join(OUT, 'settings_patch_notes_glyphs_412x915.png') });
      await q.close();
    }
    wrap('no page errors', L.errs.length === 0, L.errs.join(' | '));
  } catch (e) { wrap('smoke crashed', false, String(e && e.stack || e)); }
  await L.close();
  console.log(fails ? 'FAILURES: ' + fails : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
