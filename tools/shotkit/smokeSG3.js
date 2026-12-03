// Save-guard smoke 3 (hotfix 1.0.2b): the deliberate overwrites still work, and friends/trades still merge.
//   a) explicit Settings reset replaces a bigger cloud save, survives a reload, and keeps a pre-reset copy
//   b) reset while the cloud is unreachable is pushed once the cloud is back (never lost, never resurrected)
//   c) a trade that landed on the cloud while this phone was ahead on progress is merged, not clobbered
//   d) a trade on the cloud plus a phone with LESS progress: the cloud copy (with the trade) is loaded
//   e) the 1.0 style reset-epoch wipe is not blocked by the guard
const K = require('./sgkit');
(async () => {
  const t = await K.start();
  const { check } = t;
  const NOW = Date.now(), DAY = 86400000;
  const big = K.mkSave({ level: 18, xp: 5337, fights: 423, spins: 497, catches: 278, bux: 7880, drones: 44, name: 'GR8 SCOTT', updatedAt: NOW - 1000 });

  // ---- a) explicit reset
  {
    const p = await t.open({ save: big, cloud: { state: big, updatedAtMs: NOW - 1000, writes: 3 } });
    await t.booted(p);
    await t.w(800);
    await p.evaluate(() => __ws.openSettings());
    await p.waitForSelector('#st-reset', { timeout: 8000 });
    await p.evaluate(() => document.querySelector('#st-reset').click());
    await p.waitForSelector('#ws-modal-confirm', { timeout: 8000 });
    await p.evaluate(() => document.querySelector('#ws-modal-confirm').click());
    await t.w(500);
    const pre = await t.lsJson(p, K.PRERESET_KEY);
    await t.w(2600);                    // the game reloads itself ~0.9s after the reset
    await t.booted(p, 30000);
    await t.w(1500);
    const s = await p.evaluate(() => ({ level: __ws.save.level, drones: __ws.save.drones.length, reset: !!__ws.save.resetIntentAt }));
    const doc = await t.cloudDoc(p);
    check('a1. Explicit reset: the cloud copy is replaced by the blank pilot (guard bypassed on purpose)', doc && doc.state.level === 1 && doc.state.drones.length <= 1, doc && JSON.stringify({ lvl: doc.state.level, drones: doc.state.drones.length }));
    check('a2. After the reload the player is still reset (the old pilot does not come back)', s.level === 1, JSON.stringify(s));
    check('a3. A copy of the old pilot is kept aside before the reset (undo is possible)', pre && pre.save && pre.save.level === 18 && pre.save.journal.fights === 423, pre && String(pre.save && pre.save.level));
    check('a4. The rotating backups are cleared so the old pilot is not quietly restored', (await Promise.all([0, 1, 2].map(i => t.ls(p, K.BAK(i))))).every(v => !v || (() => { try { return JSON.parse(v).save.level === 1; } catch (e) { return false; } })()));
    check('a5. The reset flag is cleared once the cloud has accepted it', !s.reset, JSON.stringify(s));
  }

  // ---- b) reset while offline, later cloud back
  {
    const p = await t.open({ save: big, cloud: { state: big, updatedAtMs: NOW - 1000, writes: 3 } }, '&retryms=700');
    await t.booted(p);
    await t.w(800);
    await t.setMode(p, 'offline');
    await p.evaluate(() => __ws.openSettings());
    await p.waitForSelector('#st-reset', { timeout: 8000 });
    await p.evaluate(() => document.querySelector('#st-reset').click());
    await p.waitForSelector('#ws-modal-confirm', { timeout: 8000 });
    await p.evaluate(() => document.querySelector('#ws-modal-confirm').click());
    await t.w(3000);                    // reloaded, cloud still unreachable: the phone keeps the blank pilot
    await t.booted(p, 30000).catch(() => { });
    const mid = await p.evaluate(() => ({ level: __ws.save && __ws.save.level, ready: __ws.cloudReady, intent: !!(__ws.save && __ws.save.resetIntentAt) }));
    const docMid = await t.cloudDoc(p);
    check('b1. Reset with no signal: the phone stays reset and does not pull the old cloud pilot back', mid.level === 1 && mid.intent, JSON.stringify(mid));
    check('b2. ...and the cloud is untouched until it is reachable', docMid.state.level === 18, String(docMid.state.level));
    // a blank pilot is shown the starter picker; the cloud check waits (by design) until the player is out of open screens
    await p.evaluate(() => { const c = document.querySelector('#starter-picker [data-pick]'); if (c) c.click(); });
    await p.evaluate(() => { const g = document.querySelector('#sp-go'); if (g) g.click(); });
    await t.w(400);
    await p.evaluate(() => __ws.closeAll());   // any welcome/patch-notes popup
    await t.setMode(p, 'ok');
    await p.waitForFunction(() => __ws.cloudReady, { timeout: 20000 }).catch(() => { });
    await t.w(1500);
    const doc = await t.cloudDoc(p);
    const end = await p.evaluate(() => ({ level: __ws.save.level, ready: __ws.cloudReady, intent: !!__ws.save.resetIntentAt }));
    check('b3. When the signal returns the reset reaches the cloud (the player intended it)', doc.state.level === 1 && end.level === 1 && end.ready && !end.intent, JSON.stringify({ cloudLevel: doc.state.level, end }));
  }

  // ---- c) trade landed on the cloud, phone ahead on progress
  {
    const local = K.mkSave({ level: 12, xp: 50, fights: 90, spins: 80, catches: 30, drones: 5, name: 'Trader', updatedAt: NOW, tradeRevision: 1 });
    const cloud = K.mkSave({ level: 12, xp: 10, fights: 80, spins: 70, catches: 28, drones: 6, name: 'Trader', updatedAt: NOW - DAY, tradeRevision: 3 });
    cloud.drones.push({ id: 'd-traded-in', mon: 7, species: 'Traded', name: 'Incoming', rarity: 'rare' });
    cloud.friends.appliedTradeIds = ['trade-aaa', 'trade-bbb'];
    const p = await t.open({ save: local, cloud: { state: cloud, updatedAtMs: NOW - DAY, writes: 2 } });
    await t.booted(p);
    await t.w(900);
    const doc = await t.cloudDoc(p);
    const ok = doc.state.fights === undefined && doc.state.journal.fights >= 90;
    const hasTraded = doc.state.drones.some(d => d.id === 'd-traded-in');
    const rev = doc.state.tradeRevision;
    const live = await p.evaluate(() => ({ rev: __ws.save.tradeRevision, has: __ws.save.drones.some(d => d.id === 'd-traded-in'), fights: __ws.save.journal.fights }));
    check('c1. Phone ahead on progress and the cloud has a newer trade: the traded drone and trade revision survive', hasTraded && rev === 3 && ok && doc.state.friends.appliedTradeIds.includes('trade-bbb'), JSON.stringify({ hasTraded, rev, fights: doc.state.journal.fights }));
    check('c2. The player keeps the phone progress too (nothing lost either way)', live.fights >= 90, JSON.stringify(live));
  }

  // ---- d) trade on cloud, phone with less progress
  {
    const local = K.mkSave({ level: 10, xp: 5, fights: 40, spins: 30, catches: 10, drones: 5, name: 'Trader', updatedAt: NOW, tradeRevision: 1 });
    const cloud = K.mkSave({ level: 12, xp: 10, fights: 80, spins: 70, catches: 28, drones: 6, name: 'Trader', updatedAt: NOW - DAY, tradeRevision: 3 });
    cloud.drones.push({ id: 'd-traded-in', mon: 7, species: 'Traded', name: 'Incoming', rarity: 'rare' });
    const p = await t.open({ save: local, cloud: { state: cloud, updatedAtMs: NOW - DAY, writes: 2 } });
    await t.booted(p);
    await t.w(900);
    const live = await p.evaluate(() => ({ level: __ws.save.level, rev: __ws.save.tradeRevision, has: __ws.save.drones.some(d => d.id === 'd-traded-in') }));
    const doc = await t.cloudDoc(p);
    check('d1. Phone with less progress: the cloud copy (with the trade) is loaded and the cloud is not overwritten', live.level === 12 && live.rev === 3 && live.has && doc.state.level === 12 && doc.writes === 2, JSON.stringify({ live, writes: doc.writes }));
  }

  // ---- e) the reset-epoch wipe is not blocked
  {
    const old = K.mkSave({ level: 18, fights: 400, spins: 400, catches: 200, drones: 20, name: 'Old epoch', updatedAt: NOW, extra: { resetEpoch: 1 } });
    const p = await t.open({ save: old, cloud: { state: old, updatedAtMs: NOW - DAY, writes: 4 } }, '&resetepoch=2');
    await t.booted(p);
    await t.w(1500);
    const doc = await t.cloudDoc(p);
    const s = await p.evaluate(() => ({ level: __ws.save.level, epoch: __ws.save.resetEpoch }));
    check('e1. A deliberate reset-epoch wipe still goes through (guard allows a newer epoch to replace an older one)', s.epoch === 2 && doc.state.resetEpoch === 2 && doc.state.level <= 1, JSON.stringify({ s, cloudEpoch: doc.state.resetEpoch, cloudLevel: doc.state.level }));
  }

  await t.finish();
})();
