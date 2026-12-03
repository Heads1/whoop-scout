// Save-guard smoke 1 (hotfix 1.0.2b): which copy wins when the phone and the cloud disagree.
//   a) stale phone save with a NEWER timestamp vs a cloud save with more progress   (the GR8 SCOTT bug)
//   b) blank phone save vs a real cloud save
//   c) phone ahead of cloud still uploads
//   d) two phones: the other phone moves the cloud ahead mid-session, this phone's upload is refused and the cloud copy is loaded
const K = require('./sgkit');
(async () => {
  const t = await K.start();
  const { check } = t;
  const NOW = Date.now(), DAY = 86400000;
  const real = K.mkSave({ level: 18, xp: 5337, fights: 423, spins: 497, catches: 278, bux: 7880, drones: 44, name: 'GR8 SCOTT', updatedAt: NOW - DAY });
  const stale = K.mkSave({ level: 17, xp: 100, fights: 380, spins: 470, catches: 260, bux: 4000, drones: 38, name: 'Older phone', updatedAt: NOW });   // restamped "now"

  // ---- a) stale local + newer timestamp vs cloud with more progress
  {
    const p = await t.open({ save: stale, cloud: { state: real, updatedAtMs: NOW - DAY, writes: 7 } });
    await t.booted(p);
    await t.w(1200);
    const writesBefore = (await t.cloudDoc(p)).writes;
    await p.evaluate(() => __ws.flushCloud('force'));   // even a forced sync can only write the cloud's own (equal) progress back
    await t.w(900);
    const s = await p.evaluate(() => ({ level: __ws.save.level, fights: __ws.save.journal.fights, bux: __ws.save.bux, name: __ws.save.pilotName, ready: __ws.cloudReady }));
    const doc = await t.cloudDoc(p), local = await t.lsJson(p, K.SAVE_KEY), conflict = await t.lsJson(p, K.CONFLICT_KEY);
    check('a1. Stale phone save (newer timestamp) loses to the cloud save with more progress', s.level === 18 && s.fights === 423 && s.name === 'GR8 SCOTT' && s.ready, JSON.stringify(s));
    check('a2. The cloud save was NOT overwritten: nothing uploaded during boot, and the cloud still holds the level-18 pilot', writesBefore === 7 && doc.state.level === 18 && doc.state.journal.fights === 423 && doc.state.bux === 7880 && doc.state.pilotName === 'GR8 SCOTT', JSON.stringify({ writesBefore, level: doc.state.level, bux: doc.state.bux }));
    check('a3. The stale phone copy is kept as a conflict backup (nothing is lost)', conflict && conflict.save && conflict.save.level === 17 && conflict.why === 'cloud-ahead', conflict && JSON.stringify({ lvl: conflict.save && conflict.save.level, why: conflict.why }));
    check('a4. Phone copy now matches the cloud copy', local && local.level === 18 && local.journal.fights === 423);
  }

  // ---- b) blank phone save vs real cloud
  {
    const blank = K.mkSave({ level: 1, drones: 1, bux: 300, name: 'Whoop Pilot', updatedAt: NOW + 1000 });
    const p = await t.open({ save: blank, cloud: { state: real, updatedAtMs: NOW - DAY, writes: 7 } });
    await t.booted(p);
    await t.w(1000);
    const writesBefore = (await t.cloudDoc(p)).writes;
    await p.evaluate(() => __ws.flushCloud('force'));
    await t.w(900);
    const s = await p.evaluate(() => ({ level: __ws.save.level, bux: __ws.save.bux }));
    const doc = await t.cloudDoc(p);
    check('b1. Blank phone save never replaces a real cloud save: the cloud pilot is loaded', s.level === 18 && s.bux === 7880, JSON.stringify(s));
    check('b2. Cloud save untouched: no upload during boot, cloud still holds the level-18 pilot', writesBefore === 7 && doc.state.level === 18 && doc.state.bux === 7880 && doc.state.pilotName === 'GR8 SCOTT', JSON.stringify({ writesBefore, level: doc.state.level, bux: doc.state.bux }));
  }

  // ---- c) phone ahead of cloud still uploads
  {
    const ahead = K.mkSave({ level: 19, xp: 40, fights: 440, spins: 500, catches: 285, bux: 8100, drones: 45, name: 'GR8 SCOTT', updatedAt: NOW });
    const p = await t.open({ save: ahead, cloud: { state: real, updatedAtMs: NOW - DAY, writes: 7 } });
    await t.booted(p);
    await t.w(1500);
    const doc = await t.cloudDoc(p), s = await p.evaluate(() => ({ level: __ws.save.level }));
    check('c1. A phone save with MORE progress is kept and uploaded', s.level === 19 && doc.state.level === 19 && doc.writes === 8, JSON.stringify({ phone: s.level, cloud: doc.state.level, writes: doc.writes }));
  }

  // ---- d) two phones
  {
    const p = await t.open({ save: real, cloud: { state: real, updatedAtMs: NOW - 60000, writes: 3 } });
    await t.booted(p);
    await t.w(800);
    // Phone B plays on and moves the cloud ahead.
    const phoneB = K.mkSave({ level: 19, xp: 900, fights: 470, spins: 520, catches: 290, bux: 9000, drones: 46, name: 'GR8 SCOTT', updatedAt: NOW });
    await t.setCloud(p, phoneB, NOW);
    // Phone A (this page) does a little more, but still has less progress than phone B, then tries to sync.
    await p.evaluate(() => { __ws.save.journal.fights += 3; __ws.save.xp += 10; __ws.save.updatedAt = Date.now() + 5000; __ws.flushCloud('force'); });
    await p.waitForFunction(() => __ws.save.level === 19 && __ws.cloudReady, { timeout: 15000 }).catch(() => { });
    await t.w(500);
    const s = await p.evaluate(() => ({ level: __ws.save.level, fights: __ws.save.journal.fights, ready: __ws.cloudReady }));
    const doc = await t.cloudDoc(p), conflict = await t.lsJson(p, K.CONFLICT_KEY);
    check('d1. Phone A\'s stale upload is refused and phone B\'s cloud save is loaded instead', s.level === 19 && s.fights === 470 && s.ready, JSON.stringify(s));
    check('d2. Phone B\'s cloud save was not clobbered', doc.state.level === 19 && doc.state.journal.fights === 470 && doc.writes === 3, JSON.stringify({ level: doc.state.level, fights: doc.state.journal.fights, writes: doc.writes }));
    check('d3. Phone A\'s unsynced copy is kept as a conflict backup', conflict && conflict.save && conflict.save.journal.fights === 426, conflict && JSON.stringify({ fights: conflict.save && conflict.save.journal.fights }));
    // Then phone A moves ahead again and syncs normally.
    await p.evaluate(() => { __ws.save.journal.fights += 50; __ws.save.updatedAt = Date.now(); __ws.flushCloud('force'); });
    await t.w(900);
    const doc2 = await t.cloudDoc(p);
    check('d4. After reloading the cloud save, normal syncing resumes (phone A can upload new progress)', doc2.state.journal.fights === 520 && doc2.writes === 4, JSON.stringify({ fights: doc2.state.journal.fights, writes: doc2.writes }));
  }
  await t.finish();
})().catch(e => { console.error('SMOKE ERROR', e); process.exit(2); });
