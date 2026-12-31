/**
 * Social push for Whoop Scout. Deploy only after the Firebase project is on the Blaze plan
 * and Cloud Messaging is enabled:
 *   cd firebase-friends && firebase deploy --only functions,firestore:rules
 *
 * Each function looks up pushTokens/{uid} and skips a category when prefs.<cat> is false.
 */
const { onDocumentCreated, onDocumentUpdated } = require('firebase-functions/v2/firestore');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');

initializeApp();

async function sendTo(uid, cat, title, body, kind, eventId, fromName) {
  if (!uid || !cat) return;
  const snap = await getFirestore().collection('pushTokens').doc(uid).get();
  if (!snap.exists) return;
  const data = snap.data() || {};
  const prefs = data.prefs || {};
  if (prefs[cat] === false) return;
  const token = data.token;
  if (!token) return;
  try {
    await getMessaging().send({
      token,
      data: {
        cat, title, body, toUid: uid,
        kind: kind || '', eventId: eventId || '', fromName: fromName || ''
      },
      android: { priority: 'high' }
    });
  } catch (e) {
    const code = e && e.code;
    if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token') {
      await snap.ref.delete().catch(() => {});
    }
  }
}

function payloadFlag(payload, key) {
  if (!payload || typeof payload !== 'object') return false;
  const v = payload[key];
  return v === true || (v && typeof v === 'object');
}

exports.onIncomingRequest = onDocumentCreated('requests/{id}', async (event) => {
  const d = event.data && event.data.data();
  if (!d || d.status !== 'pending') return;
  const name = d.fromName || 'A pilot';
  if (d.type === 'trade') {
    if (payloadFlag(d.payload, 'gift')) {
      await sendTo(d.toUid, 'gifts', 'Drone gift', name + ' is gifting you a drone.', 'request', event.params.id);
    } else if (payloadFlag(d.payload, 'counter')) {
      await sendTo(d.toUid, 'trades', 'Trade reply', name + ' replied to your trade.', 'request', event.params.id);
    } else {
      await sendTo(d.toUid, 'trades', 'Trade request', name + ' sent you a trade request.', 'request', event.params.id);
    }
    return;
  }
  await sendTo(d.toUid, 'friends', 'Friend request', name + ' sent you a friend request.', 'request', event.params.id);
});

exports.onTradeDeclined = onDocumentUpdated('requests/{id}', async (event) => {
  const before = event.data && event.data.before && event.data.before.data();
  const after = event.data && event.data.after && event.data.after.data();
  if (!before || !after) return;
  if (after.type !== 'trade' || before.status === 'declined' || after.status !== 'declined') return;
  const name = after.toName || 'Your friend';
  await sendTo(after.fromUid, 'trades', 'Trade declined', name + ' declined your trade.', 'declined', event.params.id);
});

exports.onPresent = onDocumentCreated('presents/{id}', async (event) => {
  const d = event.data && event.data.data();
  if (!d) return;
  const name = d.fromName || 'A friend';
  await sendTo(d.toUid, 'gifts', 'Present received', name + ' sent you a present.', 'present', event.params.id, name);
});

exports.onTradeResult = onDocumentCreated('tradeResults/{uid}/items/{id}', async (event) => {
  const d = event.data && event.data.data();
  const uid = event.params.uid;
  if (!d) return;
  const name = d.friendName || 'A friend';
  if (d.gift) await sendTo(uid, 'gifts', 'Gift update', name + ' sent a drone gift.', 'result', event.params.id);
  else await sendTo(uid, 'trades', 'Trade update', name + ' answered your trade.', 'result', event.params.id);
});

exports.onBattleResult = onDocumentCreated('battleResults/{id}', async (event) => {
  const d = event.data && event.data.data();
  if (!d) return;
  const name = d.fromName || 'A friend';
  const body = d.won ? (name + ' beat your team.') : ('Your team held against ' + name + '.');
  await sendTo(d.toUid, 'battles', 'Friend battle', body, 'battle', event.params.id);
});
