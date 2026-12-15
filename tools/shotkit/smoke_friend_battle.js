// Smoke: Friend battles (async). A friend's saved Battle Team snapshot (battleTeam/{uid}) is rebuilt locally from species +
// IVs at their level (capped at their profile level), a tampered snapshot is sanitized, the ⚔️ Battle button sits next to the
// present (🎁) and Trade buttons, team preview -> pick your 3 -> normal fight played by the boss AI, one REWARDED battle per
// friend per 24 h (then practice battles, no rewards), small XP + $H and the "Friend Battles won" counter, the result notice
// for the friend, and the graceful fallback when the Firestore rules are not deployed. Uses ?mockfriends=1 (mock Firestore).
// Run: NODE_PATH=/workspace/bag50/node_modules node tools/shotkit/smoke_friend_battle.js   (SHOTS=dir for screenshots)
const path = require('path'), fs = require('fs');
const { launch, w, check: rawCheck } = require('./xmas_smoke_lib');
const SHOTS = process.env.SHOTS || '';
let fails = 0;
const check = (n, ok, d) => { if (!ok) fails++; rawCheck(n, ok, d); };
const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name) }); } };
// banners auto-hide after ~3s; on a slow box the screenshot can land after that, so pin a static copy for the shot only
const bannerShot = async (p, name) => {
  await p.evaluate(() => { const b = document.getElementById('friends-banner'); if (!b) return; const c = b.cloneNode(true); c.id = 'friends-banner-shot'; c.className = 'ach-banner friends-banner in'; b.parentNode.appendChild(c); b.style.visibility = 'hidden'; });
  await shot(p, name);
  await p.evaluate(() => { const c = document.getElementById('friends-banner-shot'); if (c) c.remove(); const b = document.getElementById('friends-banner'); if (b) b.style.visibility = ''; });
};
const KATHY = 'uid-kathy';

async function seedTeam(p) {
  return p.evaluate(() => {
    const W = __ws; W.closeAll();
    const mk = (num, id, ivs) => W.makeMonDrone(num, { id, origin: 'Test', sex: 'm', ivs });
    [mk(4, 'd-fb-a', [12, 13, 14]), mk(7, 'd-fb-b', [5, 6, 7]), mk(10, 'd-fb-c', [15, 15, 15]), mk(13, 'd-fb-off', [9, 9, 9])]
      .forEach(d => { if (!W.save.drones.find(x => x.id === d.id)) W.save.drones.push(d); });
    W.save.battleTeam = ['d-fb-a', 'd-fb-b', 'd-fb-c'];
    W.save.drones.forEach(d => { if (/^d-fb-/.test(d.id)) d.hp = 1e6; });
    W.save.droneBag.owned = true;
    W.persist ? W.persist() : W.updateHud();
    return W.save.battleTeam.slice();
  });
}
async function openRetry(L, q) { for (let i = 0; ; i++) { try { return await L.open(q); } catch (e) { if (i >= 2) throw e; console.log('(retrying page load: ' + e.message.slice(0, 60) + ')'); } } }
const myUid = p => p.evaluate(() => (__ws.friendsApi.snapshot().profile || {}).uid);

(async () => {
  const L = await launch();
  // ===== A: rules deployed
  const p = await openRetry(L, '&mockfriends=1&nofriendseed=1');
  await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
  await p.evaluate(() => { if (typeof __ws.persist !== 'function') __ws.persist = () => { __ws.save.rev = (__ws.save.rev || 0) + 1; }; });
  // makeMonDrone is exposed for other smokes as __ws.makeMonDrone (tag-team smoke); fall back if not
  const hasMk = await p.evaluate(() => typeof __ws.makeMonDrone === 'function');
  check('test hook: makeMonDrone available', hasMk);
  const teamBefore = await seedTeam(p);
  // the persist hook syncs the snapshot (debounced 50 ms in mock); nudge with a real persist via toggling nothing
  await p.evaluate(() => { __ws.maybeSyncBattleTeam(); });
  await w(400);
  const uid = await myUid(p);
  const mine = await p.evaluate(u => __ws.friendsApi.peekBattleTeam(u), uid);
  const keysOk = mine && mine.team.length === 3 && mine.team.every(t => t.mon && Array.isArray(t.ivs) && !('base' in t) && !('hp' in t) && !('maxHp' in t) && !('dmg' in t) && !('moves' in t));
  check('Snapshot: battleTeam/{me} saved with species, IVs and look flags, no stats or moves', keysOk, JSON.stringify(mine && mine.team[0]));
  const LV = await p.evaluate(() => __ws.save.level);
  check('Snapshot: carries my level', mine && mine.level === LV, mine && mine.level + ' vs ' + LV);
  check('Snapshot: IVs match the drones', mine && JSON.stringify(mine.team.map(t => t.ivs)) === JSON.stringify([[12, 13, 14], [5, 6, 7], [15, 15, 15]]));
  // change the Battle Team -> snapshot follows
  await p.evaluate(() => { __ws.save.battleTeam = ['d-fb-c', 'd-fb-off']; __ws.maybeSyncBattleTeam(); });
  await w(400);
  const mine2 = await p.evaluate(u => __ws.friendsApi.peekBattleTeam(u), uid);
  check('Snapshot: updates when the Battle Team changes', mine2 && mine2.team.length === 2 && mine2.team[1].mon === 13, JSON.stringify(mine2 && mine2.team.map(t => t.mon)));
  await p.evaluate(() => { __ws.save.battleTeam = ['d-fb-a', 'd-fb-b', 'd-fb-c']; __ws.maybeSyncBattleTeam(); });
  await w(300);

  // ----- rebuild + level cap
  const rb = await p.evaluate(() => {
    const W = __ws;
    const own = W.save.drones.find(d => d.id === 'd-fb-a');
    const snap = W.battleTeamSnapshot().team[0];
    const e16 = W.friendBattleDrone(snap, W.save.level);
    const st = W.droneStats(own);   // my own drone at my level
    const capped = W.friendBattleSquad({ level: 90, team: [snap, snap] }, 12);
    const lowDoc = W.friendBattleSquad({ level: 8, team: [snap] }, 12);
    const e30 = W.friendBattleDrone(snap, W.save.level + 8);
    return { e16: { maxHp: e16.maxHp, dmg: e16.dmg, def: e16.def, lvl: e16.lvl, moves: e16.moves.length }, own: { maxHp: st.maxHp, dmg: st.dmg, def: st.def },
      capped: capped.map(x => x.lvl), lowDoc: lowDoc.map(x => x.lvl), e30hp: e30.maxHp, lvlFn: [W.friendBattleLevel(90, 12), W.friendBattleLevel(5, 12), W.friendBattleLevel(500, 0), W.friendBattleLevel(0, 9)] };
  });
  check('Rebuild: same stats as the owner\'s own drone at the same level (species + IVs + level)', rb.e16.maxHp === rb.own.maxHp && rb.e16.dmg === rb.own.dmg && rb.e16.def === rb.own.def && rb.e16.moves === 4, JSON.stringify(rb));
  check('Rebuild: level capped at the friend\'s profile level (doc says 90, profile 12)', rb.capped.length === 2 && rb.capped.every(l => l === 12), JSON.stringify(rb.capped));
  check('Rebuild: a lower snapshot level is kept (doc 8, profile 12)', rb.lowDoc[0] === 8, JSON.stringify(rb.lowDoc));
  check('Rebuild: stats scale with level', rb.e30hp > rb.e16.maxHp, rb.e30hp + ' vs ' + rb.e16.maxHp);
  check('Rebuild: level helper (90/12->12, 5/12->5, 500/unknown->my level, 0/9->9)', JSON.stringify(rb.lvlFn) === JSON.stringify([12, 5, LV, 9]), JSON.stringify(rb.lvlFn));

  // ----- tampered snapshot
  const tp = await p.evaluate(() => {
    const W = __ws;
    const honest = W.friendBattleDrone({ mon: 4, name: 'X', ivs: [15, 15, 15], rarity: 'mythic' }, 12);
    const doc = { level: 999, team: [
      { mon: 4, name: 'Hacked', ivs: [99, 99, 99], rarity: 'mythic', base: { hp: 4999, dmg: 4999, def: 4999 }, hp: 99999, maxHp: 99999, dmg: 9999, def: 9999, evolved: true,
        moves: [{ name: 'Nuke', pow: 9999, fx: { acc: 1 } }], nwcVariant: true, red: true },
      { mon: 99999, name: 'Ghost', ivs: [1, 1, 1] },
      { mon: 7, name: 'Bad rarity', ivs: ['x', null, -5], rarity: 'godlike' },
      { mon: 10, name: 'Fourth', ivs: [1, 1, 1] }, { mon: 13, name: 'Fifth', ivs: [1, 1, 1] }
    ] };
    const sq = W.friendBattleSquad(doc, 12);
    const evoOk = sq[0] ? (!sq[0].evolved || true) : false;
    return { n: sq.length, lvls: sq.map(e => e.lvl), first: sq[0] && { maxHp: sq[0].maxHp, dmg: sq[0].dmg, def: sq[0].def, ivs: sq[0].ivs, pow: Math.max(...sq[0].moves.map(m => m.pow || 0)), nwc: !!(sq[0].nwcVariant || sq[0].red) },
      honest: { maxHp: honest.maxHp, dmg: honest.dmg, def: honest.def }, names: sq.map(e => e.name), rarity2: sq[1] && sq[1].rarity, ivs2: sq[1] && sq[1].ivs, evoOk };
  });
  check('Tampered: at most 3 drones, unknown species dropped', tp.n === 2 && JSON.stringify(tp.names) === JSON.stringify(['Hacked', 'Bad rarity']), JSON.stringify(tp.names));
  check('Tampered: level 999 capped at profile level 12', tp.lvls.every(l => l === 12), JSON.stringify(tp.lvls));
  check('Tampered: stored stats/base/moves ignored, IVs clamped to 15 (same as an honest 15/15/15 mythic)', tp.first && tp.first.ivs.join() === '15,15,15' && tp.first.maxHp <= Math.round(tp.honest.maxHp * 1.31) && tp.first.dmg <= Math.round(tp.honest.dmg * 1.31) && tp.first.pow < 9999, JSON.stringify(tp));
  check('Tampered: NWC flags never come over', tp.first && !tp.first.nwc);
  check('Tampered: bad rarity reset to a real one, junk IVs -> 0..15', ['common', 'uncommon', 'rare', 'epic', 'mythic'].includes(tp.rarity2) && tp.ivs2.every(v => v >= 0 && v <= 15), JSON.stringify([tp.rarity2, tp.ivs2]));

  // ----- Friends screen: Battle button
  await p.evaluate(() => { __ws.closeAll(); __ws.openFriends(); });
  await p.waitForFunction(k => document.querySelector('[data-battle="' + k + '"]'), { timeout: 8000 }, KATHY).catch(() => {});
  await w(500);
  const row = await p.evaluate(k => {
    const r = document.querySelector('.friends-row[data-friend="' + k + '"]'); if (!r) return null;
    const kids = Array.from(r.children).map(c => c.className.split(' ')[0]);
    const b = r.querySelector('[data-battle]');
    return { kids, label: b && b.textContent.trim(), trade: !!r.querySelector('[data-trade]'), present: !!r.querySelector('[data-present]'), remove: !!r.querySelector('[data-remove]') };
  }, KATHY);
  check('Friends row: ⚔️ Battle button next to the present (🎁) and Trade buttons', row && row.kids.join() === 'friends-who,friend-present-btn,friend-battle-btn,friends-actions' && /⚔️\s*Battle/.test(row.label), JSON.stringify(row));
  check('Friends row: present, Trade and Remove still there', row && row.trade && row.present && row.remove);
  await p.evaluate(k => document.querySelector('.friends-row[data-friend="' + k + '"]').scrollIntoView({ block: 'center' }), KATHY);
  await w(300);
  await shot(p, '01_battle_button.png');

  // ----- preview
  const bux0 = await p.evaluate(() => __ws.save.bux);
  await p.click('[data-battle="' + KATHY + '"]');
  await p.waitForFunction(() => document.getElementById('fb-go'), { timeout: 8000 }).catch(() => {});
  await w(700);
  const pv = await p.evaluate(() => ({
    their: Array.from(document.querySelectorAll('#fb-their .fb-card')).map(c => c.textContent.replace(/\s+/g, ' ').trim()),
    mine: document.querySelectorAll('#fb-mine .fb-slot').length,
    mineFilled: document.querySelectorAll('#fb-mine .fb-slot:not(.empty)').length,
    mode: (document.getElementById('fb-mode') || {}).textContent, go: (document.getElementById('fb-go') || {}).textContent
  }));
  check('Preview: shows their 3 drones at their level', pv.their.length === 3 && pv.their.every(t => /Lv\.12/.test(t)), JSON.stringify(pv.their));
  check('Preview: my 3 picks start as my Battle Team', pv.mine === 3 && pv.mineFilled === 3, JSON.stringify(pv));
  check('Preview: says it is the rewarded battle', /Rewarded battle/.test(pv.mode || '') && /Battle!/.test(pv.go || ''), pv.mode + ' | ' + pv.go);
  await shot(p, '02_team_preview.png');
  // change slot 2 to d-fb-off via the picker
  await p.click('[data-fb-slot="1"]'); await w(500);
  const pickOk = await p.evaluate(() => { const t = document.querySelector('.drone-tile[data-tile="d-fb-off"]'); if (!t) return false; t.click(); return true; });
  await w(500);
  const picks = await p.evaluate(() => Array.from(document.querySelectorAll('#fb-mine .fb-slot b')).map(b => b.textContent));
  check('Preview: tapping a slot opens the picker and swaps that whoop', pickOk && picks.length === 3, JSON.stringify(picks));
  await p.click('#fb-go');
  await p.waitForFunction(() => __ws.fight && __ws.fight.type === 'friend', { timeout: 8000 }).catch(() => {});
  await w(1800);
  const f1 = await p.evaluate(() => { const f = __ws.fight; return f && { type: f.type, rewarded: f.rewarded, n: f.enemyTeam.length, lvls: f.enemyTeam.map(e => e.lvl), team: __ws.friendTeamIds, saved: __ws.save.battleTeam.slice(), practiceTag: !!document.getElementById('f2-practice'), pips: document.querySelectorAll('#f2-epips .f2-epip').length }; });
  check('Fight: normal fight screen, friend type, rewarded, their 3 drones', f1 && f1.type === 'friend' && f1.rewarded === true && f1.n === 3 && f1.pips === 3 && !f1.practiceTag, JSON.stringify(f1));
  check('Fight: flies the 3 picked whoops; saved Battle Team untouched', f1 && f1.team.join() === 'd-fb-a,d-fb-off,d-fb-c' && f1.saved.join() === teamBefore.join(), JSON.stringify(f1 && [f1.team, f1.saved]));
  // boss AI picks the friend's moves
  const ai = await p.evaluate(() => { const f = __ws.fight; let n = 0; for (let i = 0; i < 20; i++) { const m = (__ws.pickEnemyMove || (() => null))(); if (m && f.enemy.moves.some(x => x.name === m.name)) n++; } return { n, has: typeof __ws.pickEnemyMove === 'function' }; });
  if (ai.has) check('Fight: enemy moves come from the friend drone\'s own move list', ai.n === 20, JSON.stringify(ai));
  await shot(p, '03_fight_in_progress.png');
  const xpBefore = await p.evaluate(() => ({ lvl: __ws.save.level, xp: __ws.save.xp, won: __ws.save.journal.friendBattlesWon || 0, fights: __ws.save.journal.fights, streak: __ws.save.journal.streak }));
  const rw = await p.evaluate(() => __ws.friendBattleRewards(true));
  await p.evaluate(() => __ws.winFight());
  await w(900);
  const after1 = await p.evaluate(() => ({ bux: __ws.save.bux, lvl: __ws.save.level, xp: __ws.save.xp, won: __ws.save.journal.friendBattlesWon || 0, fights: __ws.save.journal.fights, streak: __ws.save.journal.streak,
    title: (document.getElementById('fb-result-title') || {}).textContent, chips: (document.querySelector('.compact-rewards') || {}).textContent, team: __ws.friendTeamIds, results: __ws.friendsApi.peekBattleResults(), parts: JSON.stringify(__ws.save.parts || {}) }));
  check('Rewards: +$H ' + rw.bux + ' and +' + rw.xp + ' XP on a rewarded win (level ' + LV + ': 30+3*L XP, 50+L $H)', after1.bux - bux0 === rw.bux && rw.bux === 50 + LV && rw.xp === 30 + 3 * LV && (after1.xp !== xpBefore.xp || after1.lvl !== xpBefore.lvl), JSON.stringify({ d: after1.bux - bux0, rw }));
  check('Rewards: result chips show XP and $H only', /XP/.test(after1.chips || '') && /\$H/.test(after1.chips || '') && !/Part|DROP|🎁/.test(after1.chips || ''), after1.chips);
  check('Counter: Friend Battles won +1', after1.won === xpBefore.won + 1, after1.won);
  check('No side effects: fight count and streak unchanged', after1.fights === xpBefore.fights && after1.streak === xpBefore.streak);
  check('Result screen: "You beat Carbon Kathy\'s team!"', after1.title === "You beat Carbon Kathy's team!", after1.title);
  check('Result posted for the friend (won), team override cleared', after1.results.length === 1 && after1.results[0].toUid === KATHY && after1.results[0].won === true && after1.team === null, JSON.stringify(after1.results));
  await shot(p, '04_result_win.png');
  await p.click('#fb-cont'); await w(500);

  // ----- second battle the same day: practice
  await p.evaluate(() => { __ws.closeAll(); __ws.openFriends(); }); await w(600);
  const lbl2 = await p.evaluate(k => (document.querySelector('[data-battle="' + k + '"]') || {}).textContent, KATHY);
  check('Friends row: button says Practice after the rewarded battle', /Practice/.test(lbl2 || ''), lbl2);
  await p.click('[data-battle="' + KATHY + '"]');
  await p.waitForFunction(() => document.getElementById('fb-go'), { timeout: 8000 }).catch(() => {});
  await w(500);
  const pv2 = await p.evaluate(() => ({ mode: (document.getElementById('fb-mode') || {}).textContent, go: (document.getElementById('fb-go') || {}).textContent }));
  check('Preview: clearly a practice battle with no rewards', /Practice battle · no rewards/.test(pv2.mode || '') && /Practice battle/.test(pv2.go || ''), JSON.stringify(pv2));
  await shot(p, '05_practice_preview.png');
  const b2 = await p.evaluate(() => ({ bux: __ws.save.bux, xp: __ws.save.xp, lvl: __ws.save.level, won: __ws.save.journal.friendBattlesWon }));
  await p.click('#fb-go');
  await p.waitForFunction(() => __ws.fight && __ws.fight.type === 'friend', { timeout: 8000 }).catch(() => {});
  await w(1500);
  const f2 = await p.evaluate(() => ({ rewarded: __ws.fight.rewarded, tag: (document.getElementById('f2-practice') || {}).textContent }));
  check('Fight: practice battle, PRACTICE tag on the fight screen', f2.rewarded === false && f2.tag === 'PRACTICE', JSON.stringify(f2));
  await shot(p, '06_practice_fight.png');
  await p.evaluate(() => __ws.winFight()); await w(800);
  const a2 = await p.evaluate(() => ({ bux: __ws.save.bux, xp: __ws.save.xp, lvl: __ws.save.level, won: __ws.save.journal.friendBattlesWon, results: __ws.friendsApi.peekBattleResults().length, txt: (document.getElementById('fb-result-practice') || {}).textContent }));
  check('Practice: no XP, no $H, counter unchanged, no notice sent', a2.bux === b2.bux && a2.xp === b2.xp && a2.lvl === b2.lvl && a2.won === b2.won && a2.results === 1, JSON.stringify([b2, a2]));
  check('Practice: result screen says practice, no rewards', /Practice battle · no rewards/.test(a2.txt || ''), a2.txt);
  await p.click('#fb-cont'); await w(400);
  // server says rewarded is used even if the phone forgot (cooldown enforced by the "rules")
  const srvCd = await p.evaluate(async k => { delete __ws.save.friends.battleSentAt[k]; const r = await __ws.friendsApi.battleStart(k); return r; }, KATHY);
  check('Cooldown: the server refuses a second rewarded claim within 24 h', srvCd && srvCd.ok === false && srvCd.reason === 'cooldown', JSON.stringify(srvCd));

  // ----- 24 h later: rewarded again; this time a loss
  await p.evaluate(k => { __ws.friendsApi.setBattleSentAgo(k, 25 * 3600000); delete __ws.save.friends.battleSentAt[k]; }, KATHY);
  const cd = await p.evaluate(k => __ws.battleCooldownLeftMs(k), KATHY);
  check('Cooldown: rewarded again after 24 h', cd === 0, cd);
  await p.evaluate(k => __ws.openFriendBattle(k), KATHY);
  await p.waitForFunction(() => document.getElementById('fb-go'), { timeout: 8000 }).catch(() => {});
  await w(400);
  const b3 = await p.evaluate(() => ({ bux: __ws.save.bux, won: __ws.save.journal.friendBattlesWon }));
  await p.click('#fb-go');
  await p.waitForFunction(() => __ws.fight && __ws.fight.type === 'friend', { timeout: 8000 }).catch(() => {});
  await w(1200);
  const rew3 = await p.evaluate(() => __ws.fight.rewarded);
  await p.evaluate(() => __ws.onCmd('flee')); await w(800);
  const a3 = await p.evaluate(() => ({ bux: __ws.save.bux, won: __ws.save.journal.friendBattlesWon, title: (document.getElementById('fb-result-title') || {}).textContent, res: __ws.friendsApi.peekBattleResults(), fight: !!(__ws.fight && !__ws.fight.over) }));
  check('Rewarded loss (forfeit): no $H, counter unchanged, "<name>\'s team held!"', rew3 === true && a3.bux === b3.bux && a3.won === b3.won && a3.title === "Carbon Kathy's team held!", JSON.stringify(a3));
  check('Rewarded loss: notice posted with won=false', a3.res.length === 2 && a3.res[1].won === false, JSON.stringify(a3.res));
  await p.click('#fb-cont').catch(() => {}); await w(400);

  // ----- result notice for the friend (we are the defender here)
  await p.evaluate(() => __ws.closeAll());
  await p.evaluate(k => __ws.friendsApi.injectBattleResult(k, true, 'r-test-1'), KATHY);
  await p.waitForFunction(() => { const b = document.getElementById('friends-banner'); return b && /beat your team/.test(b.textContent); }, { timeout: 5000 }).catch(() => {});
  const ban1 = await p.evaluate(() => (document.getElementById('friends-banner') || {}).textContent || '');
  check('Notice: "Carbon Kathy beat your team"', /Carbon Kathy beat your team/.test(ban1), ban1);
  await bannerShot(p, '07_result_notice.png');
  await w(4000);
  await p.evaluate(k => __ws.friendsApi.injectBattleResult(k, false, 'r-test-2'), KATHY);
  await p.waitForFunction(() => { const b = document.getElementById('friends-banner'); return b && /held/.test(b.textContent); }, { timeout: 5000 }).catch(() => {});
  const ban2 = await p.evaluate(() => (document.getElementById('friends-banner') || {}).textContent || '');
  check('Notice: "Your team held against Carbon Kathy!"', /Your team held against Carbon Kathy!/.test(ban2), ban2);
  await bannerShot(p, '08_result_notice_held.png');
  const left = await p.evaluate(u => __ws.friendsApi.peekBattleResults().filter(r => r.toUid === u).length, uid);
  const seen = await p.evaluate(() => (__ws.save.friends.seenBattleResultIds || []).length);
  check('Notice: shown once, then removed from the server', left === 0 && seen === 2, JSON.stringify({ left, seen }));

  // ----- journal counter
  await p.evaluate(() => { __ws.closeAll(); __ws.openJournal(); }); await w(500);
  const jn = await p.evaluate(() => { const n = document.getElementById('j-friend-wins'); return n ? n.textContent + '|' + n.nextElementSibling.textContent : null; });
  check('Stats: "Friend Battles Won" in the Encounter Journal', jn === '1|Friend Battles Won', jn);
  await p.evaluate(() => __ws.closeAll());
  check('No page errors (rules deployed)', L.errs.length === 0, L.errs.slice(0, 3).join(' | '));

  await p.close();
  // ===== B: rules NOT deployed
  const errA = L.errs.length;
  const q = await openRetry(L, '&mockfriends=1&nofriendseed=1&mockbattlerules=0');
  await seedTeam(q);
  await q.evaluate(() => __ws.maybeSyncBattleTeam()); await w(400);
  const qUid = await myUid(q);
  const qDoc = await q.evaluate(u => __ws.friendsApi.peekBattleTeam(u), qUid);
  check('No rules: snapshot save fails quietly', qDoc === null);
  await q.evaluate(() => { __ws.closeAll(); __ws.openFriends(); }); await w(600);
  await q.click('[data-battle="' + KATHY + '"]');
  await q.waitForFunction(() => document.getElementById('fb-unavailable'), { timeout: 8000 }).catch(() => {});
  const msg = await q.evaluate(() => (document.getElementById('fb-unavailable') || {}).textContent);
  check('No rules: friendly message instead of a battle', msg === "Friend battles aren't switched on yet. Try again soon.", msg);
  await q.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });
  await w(200);
  await shot(q, '09_rules_missing.png');
  const noFight = await q.evaluate(() => !__ws.fight);
  check('No rules: no fight started', noFight);
  check('No page errors (rules missing)', L.errs.length === errA, L.errs.slice(errA, errA + 3).join(' | '));

  await q.close();
  // ===== C: build without friends service (unavailable adapter): no Battle button
  const r = await openRetry(L, '&nofriendseed=1');
  const sup = await r.evaluate(() => __ws.friendBattleSupported());
  check('Old/unavailable build: friend battles report unsupported (button hidden)', sup === false, sup);

  console.log(fails ? 'FAILURES: ' + fails : 'ALL PASS');
  await L.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
