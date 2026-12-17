// Smoke: Spirit news launch videos (video 1 "signal", video 2 "translated").
// Volume-up tap-to-continue screen before each video, the tap starts the video unmuted (even with game sound + radio off),
// each video plays once, video 2 only on/after local Dec 20 2026, both in order when the first launch is on Dec 21,
// videos come before the What's New pop-up. Screenshots of the volume screen and a mid-video frame at 412x915 and 360x800.
const { launch, check, w } = require('./xmas_smoke_lib');
const fs = require('fs'), path = require('path');
const OUT = process.env.OUT || '/workspace/spirit_videos/wire_shots';
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
const wrap = (name, ok, detail) => { check(name, ok, detail); if (!ok) fails++; };

const STATE = () => {
  const gate = document.getElementById('spirit-gate');
  const v = document.getElementById('spirit-video-player');
  const pn = document.getElementById('patch-notes');
  const s = __ws.save || {};
  return {
    gate: gate ? { video: gate.dataset.video, text: gate.innerText.replace(/\s+/g, ' ').trim(), speaker: !!gate.querySelector('svg.sv-speaker') } : null,
    video: v ? { n: v.dataset.video, src: (v.currentSrc || v.src || '').slice(0, 5), muted: v.muted, volume: v.volume, paused: v.paused, t: +v.currentTime.toFixed(2), dur: v.duration, ended: v.ended, w: v.videoWidth, h: v.videoHeight } : null,
    layer: !!document.getElementById('spirit-video'),
    patchNotes: !!(pn && pn.offsetParent !== null),
    seen1: !!s.spiritVideo1Seen, seen2: !!s.spiritVideo2Seen,
    sfx: s.settings && s.settings.sfx, radio: s.settings && s.settings.radio,
  };
};
async function waitFor(p, fn, ms, arg) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { const r = await p.evaluate(fn, arg); if (r) return r; await w(250); }
  return null;
}
const gateIs = (want) => { const g = document.getElementById('spirit-gate'); return g && g.dataset.video === String(want) ? true : false; };
async function tap(p) { await p.mouse.click(p.viewport().width / 2, p.viewport().height / 2); }
async function playing(p, n) {
  return waitFor(p, (n) => { const v = document.getElementById('spirit-video-player'); return v && v.dataset.video === String(n) && !v.paused && v.currentTime > 0.3 ? true : false; }, 15000, n);
}
async function finishVideo(p, n) {
  // let it play a bit, then jump to the end so the smoke doesn't wait the full 30 s / 15 s
  await w(1500);
  await p.evaluate(() => { const v = document.getElementById('spirit-video-player'); if (v && isFinite(v.duration)) v.currentTime = Math.max(0, v.duration - 0.4); });
}
async function boot(L, date, opts = {}) {
  const ts = new Date(date[0], date[1], date[2], date[3] == null ? 12 : date[3], 0).getTime();
  const p = await L.open('&spiritvideo=1&patchnotes=1&nosfx=1&appver=1.0.9c' + (opts.extra || ''), {
    fresh: opts.fresh !== false, settle: 2500,
    init: (phoneTs) => { const real0 = Date.now(), R = Date; class F extends R { constructor(...a) { if (a.length) super(...a); else super(phoneTs + (R.now() - real0)); } static now() { return phoneTs + (R.now() - real0); } } window.Date = F; },
    initArg: ts,
  });
  if (opts.viewport) await p.setViewport(opts.viewport);
  return p;
}
async function turnSoundOff(p) {
  await p.evaluate(() => { const s = __ws.save; if (s && s.settings) { s.settings.sfx = false; s.settings.radio = false; } });
}

(async () => {
  const L = await launch();
  const results = {};
  try {
    // ---------- A: Dec 16 launch (before Dec 20): volume screen, video 1 only, once ----------
    let p = await boot(L, [2026, 11, 16]);
    await turnSoundOff(p);
    let ok = await waitFor(p, gateIs, 10000, 1);
    let st = await p.evaluate(STATE);
    wrap('Dec 16: volume-up tap screen shows before video 1', !!ok, JSON.stringify(st.gate));
    wrap('Dec 16: tap screen text is only the volume message + Tap to continue', !!st.gate && st.gate.text === 'Turn your volume up Tap to continue' && st.gate.speaker, JSON.stringify(st.gate));
    wrap('Dec 16: no video element yet (waits for the tap)', !st.video, '');
    wrap("Dec 16: What's New pop-up not shown while the video screen is up", !st.patchNotes, '');
    wrap('Dec 16: game sound + radio are off for this run', st.sfx === false, JSON.stringify({ sfx: st.sfx, radio: st.radio }));
    await p.screenshot({ path: path.join(OUT, 'volume_screen_412x915.png') });
    await tap(p);
    ok = await playing(p, 1);
    st = await p.evaluate(STATE);
    wrap('Dec 16: tap starts video 1', !!ok, JSON.stringify(st.video));
    wrap('Dec 16: video 1 plays unmuted with volume > 0 while game sound is off', !!st.video && st.video.muted === false && st.video.volume > 0, JSON.stringify(st.video));
    wrap('Dec 16: video 1 is the portrait 720x1280 file, loaded as a blob', !!st.video && st.video.w === 720 && st.video.h === 1280 && st.video.src === 'blob:', JSON.stringify(st.video));
    wrap('Dec 16: video 1 marked seen once started', st.seen1 === true, '');
    await w(4000);
    await p.screenshot({ path: path.join(OUT, 'video1_mid_412x915.png') });
    // tap during the video: no skip
    const tBefore = (await p.evaluate(STATE)).video.t;
    await tap(p); await w(800);
    st = await p.evaluate(STATE);
    wrap('Dec 16: tapping during video 1 does not skip it', !!st.video && st.video.n === '1' && st.video.t > tBefore, JSON.stringify(st.video));
    await finishVideo(p, 1);
    ok = await waitFor(p, () => !document.getElementById('spirit-video'), 10000);
    st = await p.evaluate(STATE);
    wrap('Dec 16: after video 1 ends the video layer closes', !!ok, '');
    wrap('Dec 16: video 2 does not play before Dec 20', !st.gate && !st.video && st.seen2 === false, JSON.stringify(st));
    ok = await waitFor(p, () => { const pn = document.getElementById('patch-notes'); return pn && pn.offsetParent !== null; }, 8000);
    // (fresh saves never get the What's New pop-up; the returning-player check below covers the order)
    await p.close();

    // ---------- A2: returning player updating (lastSeenVersion older): videos first, then What's New ----------
    p = await boot(L, [2026, 11, 16]);
    await p.evaluate(() => { __ws.save.lastSeenVersion = '1.0.9b'; __ws.persist(); });
    await p.close();
    p = await boot(L, [2026, 11, 16], { fresh: false });
    ok = await waitFor(p, gateIs, 10000, 1);
    st = await p.evaluate(STATE);
    wrap("Returning player: video 1 tap screen shows first", !!ok, '');
    wrap("Returning player: What's New pop-up waits while the video screen is up", !st.patchNotes && st.patchNotes === false, JSON.stringify(st));
    await tap(p);
    ok = await playing(p, 1);
    wrap('Returning player: video 1 plays', !!ok, '');
    st = await p.evaluate(STATE);
    wrap("Returning player: What's New pop-up not shown during video 1", !st.patchNotes, '');
    await finishVideo(p, 1);
    ok = await waitFor(p, () => { const pn = document.getElementById('patch-notes'); return pn && pn.offsetParent !== null; }, 8000);
    st = await p.evaluate(STATE);
    wrap("Returning player: What's New pop-up appears after the video", !!ok && !st.layer, JSON.stringify(st));
    await p.screenshot({ path: path.join(OUT, 'after_video_whats_new_412x915.png') });
    await p.close();

    // relaunch same save, Dec 16
    p = await boot(L, [2026, 11, 16], { fresh: false });
    await w(3000);
    st = await p.evaluate(STATE);
    wrap('Dec 16 relaunch: no video and no tap screen again', !st.layer && st.seen1 === true, JSON.stringify(st));
    await p.close();

    // ---------- B: same save, Dec 19: video 2 still not due ----------
    p = await boot(L, [2026, 11, 19], { fresh: false });
    await w(3000);
    st = await p.evaluate(STATE);
    wrap('Dec 19: video 2 does not play', !st.layer && st.seen2 === false, JSON.stringify(st));
    await p.close();

    // ---------- C: same save, Dec 20: video 2 plays once ----------
    p = await boot(L, [2026, 11, 20, 0], { fresh: false });
    ok = await waitFor(p, gateIs, 10000, 2);
    st = await p.evaluate(STATE);
    wrap('Dec 20: volume-up tap screen shows before video 2', !!ok, JSON.stringify(st.gate));
    await tap(p);
    ok = await playing(p, 2);
    st = await p.evaluate(STATE);
    wrap('Dec 20: tap starts video 2 unmuted', !!ok && st.video.muted === false && st.video.volume > 0, JSON.stringify(st.video));
    await w(3000);
    await p.screenshot({ path: path.join(OUT, 'video2_mid_412x915.png') });
    await finishVideo(p, 2);
    ok = await waitFor(p, () => !document.getElementById('spirit-video'), 10000);
    wrap('Dec 20: after video 2 ends the video layer closes', !!ok, '');
    await p.close();
    p = await boot(L, [2026, 11, 20], { fresh: false });
    await w(3000);
    st = await p.evaluate(STATE);
    wrap('Dec 20 relaunch: video 2 does not play again', !st.layer && st.seen2 === true, JSON.stringify(st));
    await p.close();

    // ---------- D: fresh player, Dec 24: video 1 then video 2, each once ----------
    p = await boot(L, [2026, 11, 24]);
    ok = await waitFor(p, gateIs, 10000, 1);
    wrap('Dec 24 fresh: tap screen for video 1 first', !!ok, '');
    await tap(p);
    ok = await playing(p, 1);
    wrap('Dec 24 fresh: video 1 plays', !!ok, '');
    await finishVideo(p, 1);
    ok = await waitFor(p, gateIs, 10000, 2);
    st = await p.evaluate(STATE);
    wrap('Dec 24 fresh: after video 1, tap screen for video 2', !!ok && st.layer, JSON.stringify(st.gate));
    await tap(p);
    ok = await playing(p, 2);
    st = await p.evaluate(STATE);
    wrap('Dec 24 fresh: video 2 plays unmuted', !!ok && st.video.muted === false && st.video.volume > 0, JSON.stringify(st.video));
    await finishVideo(p, 2);
    ok = await waitFor(p, () => !document.getElementById('spirit-video'), 10000);
    wrap('Dec 24 fresh: layer closes after video 2', !!ok, '');
    await p.close();
    p = await boot(L, [2026, 11, 24], { fresh: false });
    await w(3000);
    st = await p.evaluate(STATE);
    wrap('Dec 24 relaunch: neither video plays again', !st.layer && st.seen1 && st.seen2, JSON.stringify(st));
    await p.close();

    // ---------- E: fresh player, Dec 21: both in order ----------
    p = await boot(L, [2026, 11, 21]);
    ok = await waitFor(p, gateIs, 10000, 1);
    wrap('Dec 21 fresh: tap screen for video 1 first', !!ok, '');
    await tap(p);
    ok = await playing(p, 1);
    wrap('Dec 21 fresh: video 1 plays', !!ok, '');
    await finishVideo(p, 1);
    ok = await waitFor(p, gateIs, 10000, 2);
    wrap('Dec 21 fresh: then tap screen for video 2', !!ok, '');
    await tap(p);
    ok = await playing(p, 2);
    wrap('Dec 21 fresh: then video 2 plays', !!ok, '');
    await finishVideo(p, 2);
    ok = await waitFor(p, () => !document.getElementById('spirit-video'), 10000);
    wrap('Dec 21 fresh: layer closes after video 2', !!ok, '');
    await p.close();

    // ---------- F: fresh player, Dec 19: only video 1 ----------
    p = await boot(L, [2026, 11, 19]);
    ok = await waitFor(p, gateIs, 10000, 1);
    wrap('Dec 19 fresh: video 1 tap screen', !!ok, '');
    await tap(p);
    await playing(p, 1);
    await finishVideo(p, 1);
    await waitFor(p, () => !document.getElementById('spirit-video'), 10000);
    await w(1500);
    st = await p.evaluate(STATE);
    wrap('Dec 19 fresh: no video 2 after video 1', !st.layer && st.seen2 === false, JSON.stringify(st));
    await p.close();

    // ---------- G: normal smoke boot (no spiritvideo flag) is unaffected ----------
    p = await L.open('', { settle: 3000 });
    st = await p.evaluate(STATE);
    wrap('Smoke boot without ?spiritvideo=1: no video screen', !st.layer, '');
    await p.close();

    // ---------- H: small phone screenshots ----------
    p = await boot(L, [2026, 11, 16], { viewport: { width: 360, height: 800 } });
    ok = await waitFor(p, gateIs, 10000, 1);
    wrap('360x800: volume screen shows', !!ok, '');
    await p.screenshot({ path: path.join(OUT, 'volume_screen_360x800.png') });
    await tap(p);
    await playing(p, 1);
    await w(4000);
    await p.screenshot({ path: path.join(OUT, 'video1_mid_360x800.png') });
    await p.close();

    wrap('no page errors', L.errs.length === 0, L.errs.join(' | '));
  } catch (e) { wrap('smoke crashed', false, String(e && e.stack || e)); }
  await L.close();
  console.log(fails ? 'FAILURES: ' + fails : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
