// Save-guard smoke 2 (hotfix 1.0.2b): cloud timeout / unreachable, corrupt phone save, rotating backups, storage full.
const K = require('./sgkit');
(async () => {
  const t = await K.start();
  const { check } = t;
  const NOW = Date.now(), DAY = 86400000, HOUR = 3600000;
  const real = K.mkSave({ level: 18, xp: 5337, fights: 423, spins: 497, catches: 278, bux: 7880, drones: 44, name: 'GR8 SCOTT', updatedAt: NOW - DAY });
  const Q = '&loadtimeout=1500&retryms=600';

  // ---- 1) cloud never answers, phone copy exists, cloud is AHEAD: play on the phone copy, never upload, then adopt the cloud copy when it answers
  {
    const local = K.mkSave({ level: 12, xp: 20, fights: 200, spins: 300, catches: 100, bux: 1000, drones: 10, name: 'Phone copy', updatedAt: NOW });
    const p = await t.open({ save: local, cloud: { state: real, updatedAtMs: NOW - DAY, writes: 7 }, mode: 'hang' }, Q);
    await t.booted(p, 20000);
    const s0 = await p.evaluate(() => ({ level: __ws.save.level, ready: __ws.cloudReady, status: __ws.cloudStatus }));
    check('1a. Cloud timeout with a phone save: the game starts on the phone save (no new pilot), uploads off', s0.level === 12 && s0.ready === false, JSON.stringify(s0));
    await p.evaluate(() => { __ws.save.journal.fights += 5; __ws.save.updatedAt = Date.now() + 1000; __ws.flushCloud('force'); __ws.flushCloud('debounce'); });
    await t.w(2500);
    const d1 = await t.cloudDoc(p);
    check('1b. While the cloud is unreachable nothing is uploaded (cloud still the original level-18 save)', d1.writes === 7 && d1.state.level === 18 && d1.state.pilotName === 'GR8 SCOTT', JSON.stringify({ writes: d1.writes, level: d1.state.level }));
    await t.setMode(p, 'ok');
    await p.waitForFunction(() => __ws.cloudReady, { timeout: 15000 });
    await t.w(600);
    const s1 = await p.evaluate(() => ({ level: __ws.save.level, name: __ws.save.pilotName, ready: __ws.cloudReady }));
    const d2 = await t.cloudDoc(p), conflict = await t.lsJson(p, K.CONFLICT_KEY);
    check('1c. When the cloud answers, the cloud save (more progress) is loaded over the phone copy', s1.level === 18 && s1.name === 'GR8 SCOTT' && s1.ready, JSON.stringify(s1));
    check('1d. Cloud still untouched and the phone copy kept as a conflict backup', d2.writes === 7 && d2.state.level === 18 && conflict && conflict.save && conflict.save.level === 12, JSON.stringify({ writes: d2.writes, conflictLevel: conflict && conflict.save && conflict.save.level }));
  }

  // ---- 2) cloud unreachable, then answers, phone copy is AHEAD: phone copy is kept and uploaded
  {
    const ahead = K.mkSave({ level: 20, xp: 5, fights: 460, spins: 520, catches: 300, bux: 100, drones: 50, name: 'Phone ahead', updatedAt: NOW });
    const p = await t.open({ save: ahead, cloud: { state: real, updatedAtMs: NOW - DAY, writes: 7 }, mode: 'offline' }, Q);
    await t.booted(p, 20000);
    await t.w(1200);
    const d0 = await t.cloudDoc(p);
    await t.setMode(p, 'ok');
    await p.waitForFunction(() => __ws.cloudReady, { timeout: 15000 });
    await t.w(1000);
    const d1 = await t.cloudDoc(p), s = await p.evaluate(() => ({ level: __ws.save.level }));
    check('2a. Offline start with a phone save that is ahead: nothing uploaded while offline', d0.writes === 7 && d0.state.level === 18, JSON.stringify({ writes: d0.writes }));
    check('2b. Once the cloud answers, the phone save with more progress is kept and uploaded', s.level === 20 && d1.state.level === 20 && d1.writes === 8, JSON.stringify({ phone: s.level, cloud: d1.state.level, writes: d1.writes }));
  }

  // ---- 3) no phone save at all and the cloud does not answer: NEVER create a new pilot, keep retrying
  for (const mode of ['hang', 'denied', 'error']) {
    const p = await t.open({ cloud: { state: real, updatedAtMs: NOW - DAY, writes: 7 }, mode }, Q);
    await t.w(4500);
    const s = await p.evaluate(() => ({ booted: __ws.gameBooted, loaded: __ws.saveLoaded, login: (document.getElementById('login-status') || {}).textContent || '' }));
    const local = await t.ls(p, K.SAVE_KEY), d = await t.cloudDoc(p);
    check(`3a[${mode}]. No phone save + cloud unreachable: no new pilot is created, the game waits and says it is retrying`, !s.booted && !s.loaded && local === null && /retry/i.test(s.login), JSON.stringify({ booted: s.booted, local, login: s.login }));
    check(`3b[${mode}]. Cloud save untouched while waiting`, d.writes === 7 && d.state.level === 18);
    await t.setMode(p, 'ok');
    await t.booted(p, 20000);
    const s2 = await p.evaluate(() => ({ level: __ws.save.level, ready: __ws.cloudReady, name: __ws.save.pilotName }));
    const d2 = await t.cloudDoc(p);
    check(`3c[${mode}]. As soon as the cloud answers, the real pilot loads`, s2.level === 18 && s2.name === 'GR8 SCOTT' && s2.ready && d2.writes === 7, JSON.stringify({ s2, writes: d2.writes }));
  }
  {   // a brand-new account (cloud answers "no save exists") must still get a new pilot
    const p = await t.open({}, Q);
    await t.booted(p, 20000);
    await t.w(800);
    const s = await p.evaluate(() => ({ level: __ws.save.level, ready: __ws.cloudReady }));
    const d = await t.cloudDoc(p);
    check('3d. A genuinely new account (cloud says "no save") still starts a new pilot and uploads it', s.level === 1 && s.ready && d && d.state.level === 1, JSON.stringify(s));
  }
  {   // nothing may write to the phone or cloud before the real save is chosen
    const p = await t.open({ save: real, cloud: { state: real, updatedAtMs: NOW - DAY, writes: 7 }, mode: 'hang' }, '&loadtimeout=60000');
    await t.w(1500);
    const before = await t.ls(p, K.SAVE_KEY);
    await p.evaluate(() => { __ws.persistLocal(); __ws.flushCloud('force'); });
    await t.w(500);
    const after = await t.ls(p, K.SAVE_KEY), d = await t.cloudDoc(p);
    const booted = await p.evaluate(() => __ws.saveLoaded);
    check('3e. Before the real save is chosen, nothing overwrites the phone save or the cloud', !booted && before === after && d.writes === 7, JSON.stringify({ same: before === after, writes: d.writes }));
  }

  // ---- 4) corrupt phone save
  const good9 = K.mkSave({ level: 9, xp: 10, fights: 80, spins: 90, catches: 30, name: 'Backup nine', updatedAt: NOW - HOUR });
  const good7 = K.mkSave({ level: 7, xp: 10, fights: 60, spins: 70, catches: 20, name: 'Backup seven', updatedAt: NOW - 2 * HOUR });
  {
    const raw = '{"level":5,"xp":12,"drones":[{"id":"d-1","mon":';   // cut off mid-write
    const p = await t.open({ saveRaw: raw, backups: [K.wrapBackup(good9, NOW - HOUR, 3000), K.wrapBackup(good7, NOW - 2 * HOUR, 2000), null], mode: 'offline' }, Q);
    await t.booted(p, 20000);
    const s = await p.evaluate(() => ({ level: __ws.save.level, name: __ws.save.pilotName, toast: (document.getElementById('toasts') || {}).textContent || '' }));
    const corrupt = await t.ls(p, K.CORRUPT_KEY), prim = await t.lsJson(p, K.SAVE_KEY);
    check('4a. Damaged phone save + backups + cloud unreachable: recovered from the newest backup (no new pilot)', s.level === 9 && s.name === 'Backup nine' && /damaged/i.test(s.toast), JSON.stringify(s));
    check('4b. The damaged text is kept for rescue and the main save is rewritten from the backup', corrupt === raw && prim && prim.level === 9, JSON.stringify({ kept: corrupt === raw, primLevel: prim && prim.level }));
  }
  {
    const p = await t.open({ saveRaw: '{}', backups: [K.wrapBackup(good9, NOW - HOUR, 3000), null, null], mode: 'offline' }, Q);
    await t.booted(p, 20000);
    const s = await p.evaluate(() => ({ level: __ws.save.level }));
    check('4c. A save file that parses but is empty ("{}") counts as damaged and is recovered from the backup', s.level === 9, JSON.stringify(s));
  }
  {
    const raw = '{"level":5,"xp":12,"drones":[';
    const p = await t.open({ saveRaw: raw, cloud: { state: real, updatedAtMs: NOW - DAY, writes: 7 } }, Q);
    await t.booted(p, 20000);
    const s = await p.evaluate(() => ({ level: __ws.save.level, toast: (document.getElementById('toasts') || {}).textContent || '' }));
    const d = await t.cloudDoc(p), kept = await t.ls(p, K.CORRUPT_KEY);
    check('4d. Damaged phone save, no backup, cloud reachable: the cloud save is loaded and left untouched', s.level === 18 && d.writes === 7 && kept === raw && /damaged/i.test(s.toast), JSON.stringify({ level: s.level, writes: d.writes, toast: s.toast }));
  }
  {
    const raw = '{"level":5,"xp":12,"drones":[';
    const p = await t.open({ saveRaw: raw, cloud: { state: real, updatedAtMs: NOW - DAY, writes: 7 }, mode: 'offline' }, Q);
    await t.w(4500);
    const s = await p.evaluate(() => ({ booted: __ws.gameBooted, loaded: __ws.saveLoaded }));
    const prim = await t.ls(p, K.SAVE_KEY);
    check('4e. Damaged phone save, no backup, cloud unreachable: no new pilot, damaged file left alone, still retrying', !s.booted && !s.loaded && prim === raw, JSON.stringify({ booted: s.booted, untouched: prim === raw }));
    await t.setMode(p, 'ok');
    await t.booted(p, 20000);
    const s2 = await p.evaluate(() => ({ level: __ws.save.level }));
    check('4f. ...and when the cloud comes back the real pilot loads', s2.level === 18, JSON.stringify(s2));
  }

  // ---- 5) rotating backups
  {
    const base = K.mkSave({ level: 10, xp: 5, fights: 50, spins: 50, catches: 10, name: 'Boot', updatedAt: NOW });
    const p = await t.open({ save: base }, Q);
    await t.booted(p, 20000);
    await t.w(500);
    const info = await p.evaluate(() => {
      const mk = (lvl, name) => { const o = JSON.parse(JSON.stringify(__ws.save)); o.level = lvl; o.pilotName = name; return o; };
      const rot = o => __ws.rotateBackup('mock-uid-123', JSON.stringify(o), __ws.progressScore(o));
      const names = () => __ws.readBackups().map(b => b.save.pilotName);
      const out = {};
      out.afterBoot = names();
      for (let i = 0; i < 40; i++) __ws.persistLocal();          // many saves in a row must not churn the backups
      out.afterSpam = names();
      out.r1 = rot(mk(11, 'A')); out.r2 = rot(mk(12, 'B')); out.r3 = rot(mk(13, 'C'));
      out.after3 = names();
      out.lower = rot(mk(5, 'LOWER'));
      out.afterLower = names();
      out.r4 = rot(mk(14, 'D'));
      out.after4 = names();
      out.slots = [0, 1, 2].map(i => !!localStorage.getItem(__ws.bakKey('mock-uid-123', i)));
      return out;
    });
    check('5a. A backup is taken right after the save is loaded, and a burst of saves does not churn it', info.afterBoot.length === 1 && info.afterBoot[0] === 'Boot' && JSON.stringify(info.afterSpam) === JSON.stringify(info.afterBoot), JSON.stringify(info));
    check('5b. Three rotating backups, newest first (C, B, A); the oldest drops off', JSON.stringify(info.after3) === JSON.stringify(['C', 'B', 'A']), JSON.stringify(info.after3));
    check('5c. A save with LESS progress than the best backup is never rotated in', info.lower === false && JSON.stringify(info.afterLower) === JSON.stringify(['C', 'B', 'A']), JSON.stringify({ lower: info.lower, afterLower: info.afterLower }));
    check('5d. The next good save rotates in (D, C, B) and only 3 slots are ever used', JSON.stringify(info.after4) === JSON.stringify(['D', 'C', 'B']) && info.slots.every(Boolean), JSON.stringify({ after4: info.after4, slots: info.slots }));
  }

  // ---- 6) storage full
  {   // 6a) cache junk can be cleared to make room: the save still lands
    const base = K.mkSave({ level: 10, xp: 5, fights: 50, spins: 50, catches: 10, drones: 30, name: 'Roomy', updatedAt: NOW });
    const p = await t.open({ save: base, junk: 150000, quota: 153500 }, Q);   // the main save only fits once the junk is cleared
    await t.booted(p, 20000);
    await t.w(500);
    const st = await p.evaluate(() => ({ junk: Object.keys(localStorage).filter(k => k.indexOf('whoopscout.tilecache') === 0).length, failing: __ws.localSaveFailing, save: localStorage.getItem('whoopscout.save.v1.mock-uid-123') === JSON.stringify(__ws.save) }));
    check('6a. Phone storage nearly full: map-cache junk is cleared and the save still lands (no failure)', st.junk === 0 && !st.failing && st.save, JSON.stringify(st));
  }
  {   // 6b) nothing can be freed: the player is told, the game keeps running and the cloud still syncs
    const base = K.mkSave({ level: 10, xp: 5, fights: 50, spins: 50, catches: 10, drones: 30, name: 'Cramped', updatedAt: NOW });
    const p = await t.open({ save: base, quota: 3500 }, Q);   // smaller than one save
    await t.booted(p, 20000);
    await t.w(1500);
    const st = await p.evaluate(() => ({ failing: __ws.localSaveFailing, toast: (document.getElementById('toasts') || {}).textContent || '', title: (document.getElementById('cloud-badge') || {}).title || '', ready: __ws.cloudReady }));
    const d = await t.cloudDoc(p);
    check('6b. Storage truly full: the player gets a clear "phone storage is full" notice instead of a silent failure', st.failing && /storage is full/i.test(st.toast), JSON.stringify({ failing: st.failing, toast: st.toast }));
    check('6c. ...and the cloud save still works so progress is not lost', st.ready && d && d.state.level === 10, JSON.stringify({ ready: st.ready, cloudLevel: d && d.state && d.state.level }));
  }
  await t.finish();
})().catch(e => { console.error('SMOKE ERROR', e); process.exit(2); });
