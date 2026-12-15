const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const fs = require('fs');
const f = require('firebase/firestore');
let pass = 0, failN = 0;
async function ok(name, p) { try { await assertSucceeds(p); pass++; console.log('PASS', name); } catch (e) { failN++; console.log('FAIL', name, e.message); } }
async function no(name, p) { try { await assertFails(p); pass++; console.log('PASS', name); } catch (e) { failN++; console.log('FAIL', name, e.message); } }
(async () => {
  const env = await initializeTestEnvironment({ projectId: 'demo-ws', firestore: { host: '127.0.0.1', port: 8091, rules: fs.readFileSync(process.argv[2] || '/workspace/fpv-gps-game-stick-time/firebase-friends/firestore.rules', 'utf8') } });
  const A = env.authenticatedContext('A').firestore(), B = env.authenticatedContext('B').firestore(), C = env.authenticatedContext('C').firestore();
  const now = () => Date.now();
  const freq = (from, to, extra = {}) => Object.assign({ type: 'friend', fromUid: from, toUid: to, fromName: from, fromLevel: 3, status: 'pending', createdAtMs: now(), createdAt: f.serverTimestamp(), payload: {} }, extra);
  // --- F / #20: friend requests
  await no('friend request with random id is refused', f.setDoc(f.doc(A, 'requests/rand1'), freq('A', 'B')));
  await ok('friend request at fixed id A_B_friend', f.setDoc(f.doc(A, 'requests/A_B_friend'), freq('A', 'B')));
  await no('second pending A->B (same id) refused', f.setDoc(f.doc(A, 'requests/A_B_friend'), freq('A', 'B')));
  await no('B->A while A->B is pending refused', f.setDoc(f.doc(B, 'requests/B_A_friend'), freq('B', 'A')));
  await no('backdated/future createdAtMs refused', f.setDoc(f.doc(C, 'requests/C_B_friend'), freq('C', 'B', { createdAtMs: now() + 86400000 })));
  await env.withSecurityRulesDisabled(async c => { await f.setDoc(f.doc(c.firestore(), 'blocks/B/list/C'), { uid: 'C' }); });
  await no('request to someone who blocked you refused', f.setDoc(f.doc(C, 'requests/C_B_friend'), freq('C', 'B')));
  await ok('reading a missing request doc is allowed (dup check)', f.getDoc(f.doc(A, 'requests/B_A_friend')));
  // --- #2 forced friendship
  await no('A adds itself to B list (no accepted request) refused', f.setDoc(f.doc(A, 'friends/B/list/A'), { uid: 'A', requestId: 'A_B_friend' }));
  await no('A (the sender) accepts its own request refused', (async () => { const b = f.writeBatch(A); b.update(f.doc(A, 'requests/A_B_friend'), { status: 'accepted' }); b.set(f.doc(A, 'friends/A/list/B'), { uid: 'B', requestId: 'A_B_friend' }); b.set(f.doc(A, 'friends/B/list/A'), { uid: 'A', requestId: 'A_B_friend' }); await b.commit(); })());
  await ok('B accepts: request -> accepted + both friend docs', (async () => { const b = f.writeBatch(B); b.update(f.doc(B, 'requests/A_B_friend'), { status: 'accepted' }); b.set(f.doc(B, 'friends/B/list/A'), { uid: 'A', requestId: 'A_B_friend' }); b.set(f.doc(B, 'friends/A/list/B'), { uid: 'B', requestId: 'A_B_friend' }); await b.commit(); })());
  await no('friend doc without requestId refused', f.setDoc(f.doc(C, 'friends/C/list/A'), { uid: 'A' }));
  // --- trades
  const trade = (id, gift, extra = {}) => Object.assign({ id, requestId: 'r-' + id, fromUid: 'A', toUid: 'B', fromName: 'a', toName: 'b', fromDrone: { id: 'x', mon: 5 }, toDrone: null, status: 'open', gift, createdAtMs: now(), createdAt: f.serverTimestamp(), participants: ['A', 'B'] }, extra);
  await no('#20 trade with future createdAt refused', f.setDoc(f.doc(A, 'trades/tf'), trade('tf', true, { createdAt: f.Timestamp.fromMillis(now() + 30 * 86400000) })));
  await ok('gift trade created by A', f.setDoc(f.doc(A, 'trades/tg'), trade('tg', true)));
  await no('#2 sender completes own gift refused', (async () => { const b = f.writeBatch(A); b.update(f.doc(A, 'trades/tg'), { status: 'done', updatedAtMs: now() }); b.set(f.doc(A, 'tradeResults/A/items/tg'), { tradeId: 'tg', give: 'x', gift: true }); b.set(f.doc(A, 'tradeResults/B/items/tg'), { tradeId: 'tg', receive: { id: 'x', mon: 5 }, gift: true }); await b.commit(); })());
  await ok('receiver completes the gift', (async () => { const b = f.writeBatch(B); b.update(f.doc(B, 'trades/tg'), { status: 'done', updatedAtMs: now() }); b.set(f.doc(B, 'tradeResults/A/items/tg'), { tradeId: 'tg', give: 'x', gift: true }); b.set(f.doc(B, 'tradeResults/B/items/tg'), { tradeId: 'tg', receive: { id: 'x', mon: 5 }, gift: true }); await b.commit(); })());
  await ok('#1 owner deletes own trade result', f.deleteDoc(f.doc(B, 'tradeResults/B/items/tg')));
  await no('#1 deleting someone else\'s result refused', f.deleteDoc(f.doc(B, 'tradeResults/A/items/tg')));
  await ok('trade request between friends', f.setDoc(f.doc(A, 'requests/tr1'), { type: 'trade', fromUid: 'A', toUid: 'B', fromName: 'a', status: 'pending', createdAtMs: now(), createdAt: f.serverTimestamp(), payload: {} }));
  await no('#20 trade request to a non-friend refused', f.setDoc(f.doc(C, 'requests/tr2'), { type: 'trade', fromUid: 'C', toUid: 'A', fromName: 'c', status: 'pending', createdAtMs: now(), payload: {} }));
  // --- gift accept after the sender removed the receiver (PERMISSION_DENIED on Accept gift) + real drone payload
  const giftDrone = { id: 'd-volt', name: 'Voltynx', rarity: 'epic', shiny: false, evolved: false, iv: { a: 13, b: 6, c: 5 }, ivs: [13, 6, 5], gen: 1, hp: 0.75 };
  const acceptGift = (db, tid) => f.runTransaction(db, async tx => {
    const rr = f.doc(db, 'requests/rq-' + tid), tr = f.doc(db, 'trades/' + tid);
    await tx.get(rr); const ts = await tx.get(tr); await tx.get(f.doc(db, 'tradeResults/B/items/' + tid));
    const fd = ts.data().fromDrone, n = Date.now();
    tx.update(tr, { status: 'done', updatedAtMs: n });
    tx.update(rr, { status: 'accepted', updatedAtMs: n });
    tx.set(f.doc(db, 'tradeResults/A/items/' + tid), { tradeId: tid, give: fd.id, friendName: 'b', gift: true });
    tx.set(f.doc(db, 'tradeResults/B/items/' + tid), { tradeId: tid, friendName: 'a', gift: true, receive: fd });
  });
  const seedTrade = (id, gift, status) => env.withSecurityRulesDisabled(async c => {
    const d = c.firestore();
    await f.setDoc(f.doc(d, 'trades/' + id), { id, requestId: 'rq-' + id, fromUid: 'A', toUid: 'B', fromName: 'a', toName: 'b', fromDrone: giftDrone, toDrone: status === 'countered' ? { id: 'y', mon: 2 } : null, status, gift, createdAtMs: now(), createdAt: f.Timestamp.fromMillis(now()), participants: ['A', 'B'] });
    await f.setDoc(f.doc(d, 'requests/rq-' + id), { type: 'trade', fromUid: 'A', toUid: 'B', fromName: 'a', status: 'pending', createdAtMs: now(), createdAt: f.Timestamp.fromMillis(now()), payload: { tradeId: id, gift, drone: giftDrone } });
  });
  await seedTrade('g1', true, 'open');
  await ok('gift accept (transaction, real drone fields) while friends', acceptGift(B, 'g1'));
  await env.withSecurityRulesDisabled(async c => { await f.deleteDoc(f.doc(c.firestore(), 'friends/A/list/B')); await f.deleteDoc(f.doc(c.firestore(), 'friends/B/list/A')); });
  await seedTrade('g2', true, 'open');
  await ok('gift accept still works after the sender removed the receiver', acceptGift(B, 'g2'));
  await seedTrade('g3', true, 'open');
  await no('sender still cannot complete their own gift (not friends)', (async () => { const b = f.writeBatch(A); b.update(f.doc(A, 'trades/g3'), { status: 'done', updatedAtMs: now() }); b.set(f.doc(A, 'tradeResults/A/items/g3'), { tradeId: 'g3', give: 'd-volt', gift: true }); b.set(f.doc(A, 'tradeResults/B/items/g3'), { tradeId: 'g3', receive: giftDrone, gift: true }); await b.commit(); })());
  await no('a third pilot cannot accept the gift', (async () => { const b = f.writeBatch(C); b.update(f.doc(C, 'trades/g3'), { status: 'done', updatedAtMs: now() }); b.set(f.doc(C, 'tradeResults/A/items/g3'), { tradeId: 'g3', give: 'd-volt', gift: true }); b.set(f.doc(C, 'tradeResults/B/items/g3'), { tradeId: 'g3', receive: giftDrone, gift: true }); await b.commit(); })());
  await no('gift result with a changed drone refused', (async () => { const b = f.writeBatch(B); b.update(f.doc(B, 'trades/g3'), { status: 'done', updatedAtMs: now() }); b.set(f.doc(B, 'tradeResults/A/items/g3'), { tradeId: 'g3', give: 'd-volt', gift: true }); b.set(f.doc(B, 'tradeResults/B/items/g3'), { tradeId: 'g3', receive: Object.assign({}, giftDrone, { rarity: 'mythic' }), gift: true }); await b.commit(); })());
  await seedTrade('t1', false, 'countered');
  await no('real trade confirm by the offerer still needs friendship', (async () => { const b = f.writeBatch(A); b.update(f.doc(A, 'trades/t1'), { status: 'done', updatedAtMs: now() }); b.set(f.doc(A, 'tradeResults/A/items/t1'), { tradeId: 't1', give: 'd-volt', receive: { id: 'y', mon: 2 } }); b.set(f.doc(A, 'tradeResults/B/items/t1'), { tradeId: 't1', give: 'y', receive: giftDrone }); await b.commit(); })());
  // restore the friendship for the rest of the file
  await env.withSecurityRulesDisabled(async c => { await f.setDoc(f.doc(c.firestore(), 'friends/A/list/B'), { uid: 'B', requestId: 'A_B_friend' }); await f.setDoc(f.doc(c.firestore(), 'friends/B/list/A'), { uid: 'A', requestId: 'A_B_friend' }); });
  // --- A presents
  const present = (db, from, to) => { const b = f.writeBatch(db); b.set(f.doc(db, `presentSent/${from}/to/${to}`), { lastAt: f.serverTimestamp(), toUid: to }); b.set(f.doc(db, 'presents/p-' + from + '-' + Math.random().toString(36).slice(2)), { fromUid: from, toUid: to, fromName: from, createdAt: f.serverTimestamp(), createdAtMs: now() }); return b.commit(); };
  await ok('A sends B a present', present(A, 'A', 'B'));
  await no('A sends B a second present within 24 h refused', present(A, 'A', 'B'));
  await ok('B sends A a present (receiving is unlimited; other direction has its own cooldown)', present(B, 'B', 'A'));
  await no('C (not a friend) sends A a present refused', present(C, 'C', 'A'));
  await no('present without the cooldown write refused', f.setDoc(f.doc(A, 'presents/solo'), { fromUid: 'A', toUid: 'B', fromName: 'A', createdAt: f.serverTimestamp(), createdAtMs: now() }));
  await no('present with extra fields (items) refused', (async () => { const b = f.writeBatch(C); b.set(f.doc(C, 'presents/x'), { fromUid: 'C', toUid: 'A', fromName: 'C', createdAt: f.serverTimestamp(), createdAtMs: now(), items: { karen: 9 } }); await b.commit(); })());
  await env.withSecurityRulesDisabled(async c => { await f.setDoc(f.doc(c.firestore(), 'presentSent/A/to/B'), { lastAt: f.Timestamp.fromMillis(now() - 25 * 3600000), toUid: 'B' }); });
  await ok('after 24 h A can send B another present', present(A, 'A', 'B'));
  const q = await f.getDocs(f.query(f.collection(B, 'presents'), f.where('toUid', '==', 'B')));
  if (q.size >= 2) { pass++; console.log('PASS B lists its presents', q.size); } else { failN++; console.log('FAIL B lists presents', q.size); }
  await ok('B claims (deletes) a present', f.deleteDoc(q.docs[0].ref));
  await no('A cannot delete a present it sent', f.deleteDoc(f.doc(A, q.docs[1].ref.path)));
  // --- #20 handle squatting
  await no('claiming a handle without putting it on your profile refused', f.setDoc(f.doc(A, 'handles/squatname'), { uid: 'A', handle: 'squatname' }));
  await ok('claim handle together with profile handleKey', (async () => { const b = f.writeBatch(A); b.set(f.doc(A, 'handles/realname'), { uid: 'A', handle: 'RealName' }); b.set(f.doc(A, 'profiles/A'), { uid: 'A', displayName: 'RealName', handle: 'RealName', handleKey: 'realname', level: 3, lastSeenAtMs: now() }, { merge: true }); await b.commit(); })());
  // --- decline + 24h re-ask
  await ok('C->A request', f.setDoc(f.doc(C, 'requests/C_A_friend'), freq('C', 'A')));
  await ok('A declines', f.updateDoc(f.doc(A, 'requests/C_A_friend'), { status: 'declined' }));
  await no('C deletes declined request right away (to re-ask) refused', f.deleteDoc(f.doc(C, 'requests/C_A_friend')));
  await env.withSecurityRulesDisabled(async c => { await f.updateDoc(f.doc(c.firestore(), 'requests/C_A_friend'), { createdAt: f.Timestamp.fromMillis(now() - 25 * 3600000) }); });
  await ok('after 24 h C can delete it and ask again', f.deleteDoc(f.doc(C, 'requests/C_A_friend')));
  await ok('C asks again', f.setDoc(f.doc(C, 'requests/C_A_friend'), freq('C', 'A')));
  // --- t766u Pilot Board: board/{uid}
  await env.withSecurityRulesDisabled(async c => { await f.setDoc(f.doc(c.firestore(), 'friendCodes/WS-AAAAAA'), { uid: 'A' }); await f.setDoc(f.doc(c.firestore(), 'friendCodes/WS-BBBBBB'), { uid: 'B' }); });
  const card = (uid, extra = {}) => Object.assign({ uid, name: 'Pilot ' + uid, level: 5, code: 'WS-' + uid.repeat(6), look: { v: 1, avatar: {} }, pinnedAt: f.serverTimestamp() }, extra);
  await ok('board: pin my own card', f.setDoc(f.doc(A, 'board/A'), card('A')));
  await ok('board: re-pin my card (update)', f.setDoc(f.doc(A, 'board/A'), card('A', { level: 6 })));
  await no('board: pin a card for someone else', f.setDoc(f.doc(A, 'board/B'), card('B')));
  await no('board: backdated pinnedAt refused', f.setDoc(f.doc(A, 'board/A'), card('A', { pinnedAt: f.Timestamp.fromMillis(now() - 86400000) })));
  await no('board: future pinnedAt refused', f.setDoc(f.doc(A, 'board/A'), card('A', { pinnedAt: f.Timestamp.fromMillis(now() + 30 * 86400000) })));
  await no("board: someone else's friend code refused", f.setDoc(f.doc(A, 'board/A'), card('A', { code: 'WS-BBBBBB' })));
  await no('board: extra field (tags) refused', f.setDoc(f.doc(A, 'board/A'), card('A', { tags: ['x'] })));
  await no('board: name too long refused', f.setDoc(f.doc(A, 'board/A'), card('A', { name: 'x'.repeat(25) })));
  await ok('board: card without code/look ok', f.setDoc(f.doc(B, 'board/B'), { uid: 'B', name: 'B', level: 1, pinnedAt: f.serverTimestamp() }));
  await ok('board: anyone signed in reads a card', f.getDoc(f.doc(C, 'board/A')));
  await ok('board: list newest 7 days (limit 60)', f.getDocs(f.query(f.collection(C, 'board'), f.where('pinnedAt', '>', f.Timestamp.fromMillis(now() - 7 * 86400000)), f.orderBy('pinnedAt', 'desc'), f.limit(60))));
  await no('board: list without a limit refused', f.getDocs(f.collection(C, 'board')));
  await no('board: signed-out read refused', f.getDoc(f.doc(env.unauthenticatedContext().firestore(), 'board/A')));
  await no("board: delete someone else's card refused", f.deleteDoc(f.doc(C, 'board/A')));
  await ok('board: delete my own card', f.deleteDoc(f.doc(B, 'board/B')));
  // --- Friend battles (async)
  const bteam = (uid, extra = {}) => Object.assign({ uid, v: 1, level: 12, team: [{ mon: 4, name: 'Orangie', sex: 'm', shiny: false, rarity: 'common', ivs: [1, 2, 3] }], updatedAt: f.serverTimestamp() }, extra);
  await ok('battle: owner saves battleTeam', f.setDoc(f.doc(A, 'battleTeam/A'), bteam('A')));
  await ok('battle: owner updates battleTeam', f.setDoc(f.doc(A, 'battleTeam/A'), bteam('A', { level: 13 })));
  await no("battle: writing someone else's battleTeam refused", f.setDoc(f.doc(A, 'battleTeam/B'), bteam('B')));
  await no('battle: extra field (stats) refused', f.setDoc(f.doc(A, 'battleTeam/A'), bteam('A', { stats: { hp: 9999 } })));
  await no('battle: 4 drones refused', f.setDoc(f.doc(A, 'battleTeam/A'), bteam('A', { team: [{}, {}, {}, {}] })));
  await no('battle: level 999 refused', f.setDoc(f.doc(A, 'battleTeam/A'), bteam('A', { level: 999 })));
  await no('battle: backdated updatedAt refused', f.setDoc(f.doc(A, 'battleTeam/A'), bteam('A', { updatedAt: f.Timestamp.fromMillis(now() - 86400000) })));
  await ok('battle: a friend reads my battleTeam', f.getDoc(f.doc(B, 'battleTeam/A')));
  await ok('battle: a friend reads a missing battleTeam (not set up yet)', f.getDoc(f.doc(A, 'battleTeam/B')));
  await no('battle: a non-friend cannot read my battleTeam', f.getDoc(f.doc(C, 'battleTeam/A')));
  await no('battle: listing battleTeam refused', f.getDocs(f.collection(B, 'battleTeam')));
  const claim = db => f.setDoc(f.doc(db, 'battleSent/' + (db === A ? 'A' : db === B ? 'B' : 'C') + '/to/' + (db === C ? 'A' : db === A ? 'B' : 'A')), { lastAt: f.serverTimestamp(), toUid: db === C ? 'A' : db === A ? 'B' : 'A' });
  await ok('battle: A claims the rewarded battle with B', claim(A));
  await no('battle: a second rewarded claim within 24 h refused', claim(A));
  await no('battle: rewarded claim with a non-friend refused', claim(C));
  const lastAt = (await f.getDoc(f.doc(A, 'battleSent/A/to/B'))).data().lastAt;
  const res = (id, extra = {}) => f.setDoc(f.doc(A, 'battleResults/' + id), Object.assign({ fromUid: 'A', toUid: 'B', fromName: 'a', toName: 'b', won: true, claimAt: lastAt, createdAt: f.serverTimestamp() }, extra));
  const rid = 'A_B_' + lastAt.toMillis();
  await no('battle: result with the wrong id refused', res('A_B_123'));
  await no('battle: result with a claimAt that is not my claim refused', res('A_B_' + (lastAt.toMillis() - 1000), { claimAt: f.Timestamp.fromMillis(lastAt.toMillis() - 1000) }));
  await no('battle: result with extra fields (rewards) refused', res(rid, { bux: 9999 }));
  await ok('battle: A posts the result for B', res(rid));
  await no('battle: the same result again refused (one per claim)', res(rid, { won: false }));
  await no('battle: C cannot post a result to A', f.setDoc(f.doc(C, 'battleResults/C_A_1'), { fromUid: 'C', toUid: 'A', fromName: 'c', toName: 'a', won: true, claimAt: lastAt, createdAt: f.serverTimestamp() }));
  const bq = await f.getDocs(f.query(f.collection(B, 'battleResults'), f.where('toUid', '==', 'B')));
  if (bq.size === 1) { pass++; console.log('PASS battle: B lists its results', bq.size); } else { failN++; console.log('FAIL battle: B lists results', bq.size); }
  await no('battle: A cannot delete the result it sent', f.deleteDoc(f.doc(A, 'battleResults/' + rid)));
  await ok('battle: B deletes the result after the notice', f.deleteDoc(f.doc(B, 'battleResults/' + rid)));
  await env.withSecurityRulesDisabled(async c => { await f.setDoc(f.doc(c.firestore(), 'battleSent/A/to/B'), { lastAt: f.Timestamp.fromMillis(now() - 25 * 3600000), toUid: 'B' }); });
  await ok('battle: after 24 h A can claim a rewarded battle with B again', claim(A));
  // players save rule untouched
  await ok('player save still writable', f.setDoc(f.doc(A, 'players/A'), { state: {}, updatedAtMs: now(), level: 3 }));
  console.log(`RULES ${pass} passed, ${failN} failed`);
  await env.cleanup();
  process.exit(failN ? 1 : 0);
})();
