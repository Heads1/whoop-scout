/* Whoop Scout Friends — client for the friends service.
   Adapters: in-memory mock (?mockfriends=1), native Android/Firestore bridge, or unavailable. */
(function (W) {
  'use strict';

  var ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var CODE_RE = /^WS-[A-HJ-NP-Z2-9]{6}$/i;
  var RESERVED = {
    'whoop pilot': 1, 'whoopscout': 1, 'whoop scout': 1, 'admin': 1, 'official': 1,
    'moderator': 1, 'mod': 1, 'infinity loops': 1, 'system': 1, 'support': 1, 'gm': 1
  };

  function defaultSanitize(raw) {
    return String(raw || '')
      .replace(/[^a-zA-Z0-9 ._\-'!]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 16)
      .trim();
  }

  function handleKey(name) {
    return String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function isValidHandle(name, sanitize) {
    var s = (sanitize || defaultSanitize)(name);
    var k = handleKey(s);
    if (k.length < 3) return { ok: false, reason: 'short', message: 'Names need at least 3 letters.' };
    if (RESERVED[k]) return { ok: false, reason: 'reserved', message: 'That name is reserved. Please pick another.' };
    return { ok: true, name: s, key: k };
  }

  function makeCode() {
    var s = '', i;
    for (i = 0; i < 6; i++) s += ALPH.charAt(Math.floor(Math.random() * ALPH.length));
    return 'WS-' + s;
  }

  function looksLikeCode(q) {
    var t = String(q || '').trim().toUpperCase().replace(/\s+/g, '');
    if (/^[A-HJ-NP-Z2-9]{6}$/.test(t)) t = 'WS-' + t;
    return CODE_RE.test(t) ? t : '';
  }

  function fmtLastSeen(ms, now) {
    if (!ms) return '';
    var d = Math.max(0, (now || Date.now()) - Number(ms));
    if (d < 60 * 1000) return 'Just now';
    if (d < 60 * 60 * 1000) {
      var m = Math.round(d / 60000);
      return m + ' min ago';
    }
    if (d < 24 * 60 * 60 * 1000) {
      var h = Math.round(d / 3600000);
      return h === 1 ? '1 hour ago' : h + ' hours ago';
    }
    if (d < 48 * 60 * 60 * 1000) return 'Yesterday';
    var days = Math.round(d / 86400000);
    return days + ' days ago';
  }

  function clone(o) {
    return o == null ? o : JSON.parse(JSON.stringify(o));
  }

  function makeMock(opts) {
    var sanitize = opts.sanitize || defaultSanitize;
    var me = opts.account || { uid: 'mock-uid-123', name: 'Test Pilot' };
    var myUid = me.uid;
    var now = Date.now();
    var players = {
      // t477u: mock friends publish a look (avatar + gear + buddy) like the real profiles do.
      'uid-kathy': { uid: 'uid-kathy', handle: 'CarbonKathy', name: 'Carbon Kathy', code: 'WS-KATHY1', level: 12, lastSeenAtMs: now - 2 * 3600000, photo: '',
        look: { v: 1, avatar: { body: 'f', skin: '#E0AC69', face: 2, hair: 'ponytail', hairColor: '#7C2D12', top: 'pullover_hoodie', topColor: '#A855F7', bottom: 'jeans', bottomColor: '#1E293B', hat: 'cap_fwd', hatColor: '#F97316', fpvGoggles: true, bg: '#FBCFE8' },
          gear: { hatColor: '#F97316', hoodieColor: '#A855F7', packColor: '#14B8A6', packAccent: '#FACC15', bagTier: 3, worn: {} },
          buddy: { mon: 5, name: 'Fuzzy Bee', shiny: false, evolved: false, rarity: 'uncommon', sex: 'f' }, badges: 4 } },
      'uid-loop': { uid: 'uid-loop', handle: 'LoopGremlin', name: 'Loop Gremlin', code: 'WS-LOOP77', level: 8, lastSeenAtMs: now - 5 * 60000, photo: '' },
      'uid-steele': { uid: 'uid-steele', handle: 'MrSteele', name: 'Mr Steele', code: 'WS-STEEL8', level: 22, lastSeenAtMs: now - 26 * 3600000, photo: '' }
    };
    var myName = sanitize(me.name || 'Test Pilot') || 'Test Pilot';
    var myCode = 'WS-TEST01';
    players[myUid] = { uid: myUid, handle: myName, name: myName, code: myCode, level: opts.level || 1, lastSeenAtMs: now, photo: me.photo || '' };
    // t766u Pilot Board (mock of board/{uid}): one card per pilot, pinnedAtMs stands in for the server pinnedAt.
    var BOARD_DAY = 86400000;
    var boardCards = {};
    var mapTiles = {}, mapTilesRulesOk = true, mapTileCalls = [];   // permanent map spots registry (mock)
    function boardLook(body, skin, hair, hairColor, top, topColor, hat, bg) {
      return { v: 1, avatar: { body: body, skin: skin, face: 1, hair: hair, hairColor: hairColor, top: top, topColor: topColor, bottom: 'jeans', bottomColor: '#1E293B', hat: hat, hatColor: '#0EA5E9', fpvGoggles: true, bg: bg },
        gear: { hatColor: '#0EA5E9', packColor: '#14B8A6', packAccent: '#FACC15', bagTier: 2, worn: {} }, badges: 2 };
    }
    [
      ['uid-prop', 'PropWash', 'Prop Wash', 'WS-PRWASH', 14, boardLook('m', '#C68642', 'fade', '#111827', 'windbreaker', '#22C55E', 'cap_back', '#BAE6FD'), 1],
      ['uid-nowl', 'Nightowl', 'Nightowl', 'WS-NGHTWL', 22, boardLook('f', '#F1C27D', 'long_wavy', '#7C2D12', 'zip_hoodie', '#0EA5E9', 'beanie', '#DDD6FE'), 2],
      ['uid-rae', 'RotorRae', 'Rotor Rae', 'WS-RTRRAE', 9, boardLook('f', '#8D5524', 'bob', '#111827', 'varsity', '#EF4444', 'none', '#FBCFE8'), 3],
      ['uid-jo', 'QuadSquadJo', 'Quad Squad Jo', 'WS-QSQJ2A', 31, boardLook('m', '#FFDBAC', 'spiky', '#FACC15', 'flannel', '#F97316', 'none', '#FEF08A'), 4],
      ['uid-dive', 'DiveBomber', 'Dive Bomber', 'WS-DVBMB3', 17, boardLook('m', '#E0AC69', 'curly', '#3F2A1D', 'jersey', '#A855F7', 'cap_fwd', '#BBF7D0'), 5],
      ['uid-sam', 'StaticSam', 'Static Sam', 'WS-STCSM4', 19, boardLook('m', '#8D5524', 'buzz', '#111827', 'tee', '#14B8A6', 'none', '#FED7AA'), 6],
      ['uid-kilo', 'Kilo', 'Kilo', 'WS-KXL2PV', 35, boardLook('m', '#FFDBAC', 'wolf', '#111827', 'pullover_hoodie', '#EF4444', 'cap_fwd', '#FECACA'), 2],
      ['uid-old', 'OldNews', 'Old News', 'WS-PLDNWS', 7, boardLook('m', '#F1C27D', 'sidepart', '#7C2D12', 'tee', '#64748B', 'none', '#E2E8F0'), 9]   // pinned 9 days ago: fell off, never listed
    ].forEach(function (b) {
      players[b[0]] = { uid: b[0], handle: b[1], name: b[2], code: b[3], level: b[4], lastSeenAtMs: now - b[6] * 3600000, photo: '', look: b[5] };
      boardCards[b[0]] = { uid: b[0], name: b[2], level: b[4], code: b[3], look: b[5], pinnedAtMs: now - b[6] * BOARD_DAY + 3600000 };
    });
    boardCards['uid-kathy'] = { uid: 'uid-kathy', name: 'Carbon Kathy', level: 12, code: 'WS-KATHY1', look: players['uid-kathy'].look, pinnedAtMs: now - 2 * BOARD_DAY };   // already a friend: skipped
    var friendIds = {};
    friendIds[myUid] = { 'uid-kathy': now - 86400000 };
    friendIds['uid-kathy'] = {};
    friendIds['uid-kathy'][myUid] = now - 86400000;
    var blocked = {};
    var requests = [];
    var params = opts.params || null;
    try { if (!params && W.location) params = new URLSearchParams(W.location.search || ''); } catch (e) { params = null; }
    var slowMs = 0;
    try {
      if (opts.slowFriendsMs != null) slowMs = Number(opts.slowFriendsMs) || 0;
      else if (params && params.get('slowfriends')) slowMs = Number(params.get('slowfriends')) || 0;
    } catch (e) { slowMs = 0; }
    var listReady = slowMs <= 0;
    var seedRequest = opts.seedRequest !== false && !(params && params.get('nofriendseed') === '1');
    // ?mockboardfell=1: my card was pinned 8 days ago (fell off). ?mockboardpinned=1: pinned yesterday.
    if (params && params.get('mockboardfell') === '1') boardCards[myUid] = { uid: myUid, name: myName, level: opts.level || 1, code: myCode, look: null, pinnedAtMs: now - 8 * BOARD_DAY };
    else if (params && params.get('mockboardpinned') === '1') boardCards[myUid] = { uid: myUid, name: myName, level: opts.level || 1, code: myCode, look: null, pinnedAtMs: now - BOARD_DAY };
    if (seedRequest) {
      requests.push({
        id: 'req-loop-1', type: 'friend', fromUid: 'uid-loop', toUid: myUid,
        fromName: 'Loop Gremlin', fromLevel: 8, status: 'pending', createdAtMs: now - 15000, payload: {}
      });
    }
    var listeners = [];
    function emit() { for (var i = 0; i < listeners.length; i++) try { listeners[i](); } catch (e) { /* ignore */ } }
    function publicOf(p) {
      return p ? { uid: p.uid, name: p.name, handle: p.handle, code: p.code, level: p.level, lastSeenAtMs: p.lastSeenAtMs, photo: p.photo || '', look: p.look ? clone(p.look) : null } : null;
    }
    function sampleDrone(id, num, name, extra) {
      var d = {
        id: id, mon: num, name: name, species: name, sex: 'm', shiny: false, evolved: false,
        rarity: 'rare', ivs: [12, 11, 14], base: { hp: 110, dmg: 24, def: 16 },
        hp: 110, origin: 'Trade partner', caughtAt: now, caughtPlace: 'Trade'
      };
      if (extra) Object.keys(extra).forEach(function (k) { d[k] = extra[k]; });
      return d;
    }
    var npcBags = {};
    npcBags['uid-kathy'] = [sampleDrone('d-kathy-1', 5, 'Fuzzy Bee', { rarity: 'uncommon', ivs: [8, 9, 7] })];
    npcBags['uid-loop'] = [
      sampleDrone('d-loop-shiny', 1, 'Spark', { shiny: true, rarity: 'rare', ivs: [15, 14, 13], sex: 'f' }),
      sampleDrone('d-loop-2', 6, 'Loop Gremlin', { rarity: 'uncommon', ivs: [6, 8, 7] })
    ];
    npcBags['uid-steele'] = [
      sampleDrone('d-steele-mythic', 99, 'Invertix', { rarity: 'mythic', ivs: [15, 15, 15] }),
      sampleDrone('d-steele-2', 30, 'Thundermane', { rarity: 'epic', ivs: [10, 12, 11] })
    ];
    var trades = {};
    var tradeResults = {};
    // Xmas update A: daily friend presents (mock of presents/{id} + presentSent/{from}/to/{to}).
    var presents = [];
    var presentSentAt = {};   // fromUid -> { toUid: ms }
    var PRESENT_COOLDOWN_MS = 24 * 3600 * 1000;
    // Friend battles (mock of battleTeam/{uid}, battleSent/{from}/to/{to} and battleResults/{id}).
    // ?mockbattlerules=0 acts like the Firestore rules are not deployed yet (every battle call is denied).
    var battleRulesOk = !(params && params.get('mockbattlerules') === '0');
    var BATTLE_COOLDOWN_MS = 24 * 3600 * 1000;
    var battleTeams = {};     // uid -> { uid, v, level, team: [...], updatedAtMs }
    var battleSentAt = {};    // fromUid -> { toUid: ms }
    var battleResults = [];   // { id, fromUid, toUid, fromName, toName, won, claimAtMs, createdAtMs }
    function battleSnapDrone(num, name, extra) {
      var d = { mon: num, name: name, sex: 'm', shiny: false, rarity: 'rare', ivs: [10, 10, 10] };
      if (extra) Object.keys(extra).forEach(function (k) { d[k] = extra[k]; });
      return d;
    }
    battleTeams['uid-kathy'] = { uid: 'uid-kathy', v: 1, level: 12, updatedAtMs: now - 3600000, team: [
      battleSnapDrone(5, 'Fuzzy Bee', { rarity: 'uncommon', ivs: [8, 9, 7], sex: 'f' }),
      battleSnapDrone(6, 'Loopy', { rarity: 'uncommon', ivs: [11, 6, 9] }),
      battleSnapDrone(1, 'Sparky', { rarity: 'rare', ivs: [12, 12, 10], shiny: true })
    ] };
    battleTeams['uid-steele'] = { uid: 'uid-steele', v: 1, level: 22, updatedAtMs: now - 7200000, team: [
      battleSnapDrone(30, 'Thundermane', { rarity: 'epic', ivs: [10, 12, 11] }),
      battleSnapDrone(2, 'Steele Two', { rarity: 'rare', ivs: [14, 13, 12] }),
      battleSnapDrone(3, 'Steele Three', { rarity: 'rare', ivs: [9, 15, 8], sex: 'f' })
    ] };
    function battleDenied() { return { ok: false, reason: 'rules', message: 'Missing or insufficient permissions.' }; }
    function expireMs() {
      var days = 7;
      try {
        if (W.WS_DATA && W.WS_DATA.TRADING && W.WS_DATA.TRADING.expireDays != null) {
          days = Number(W.WS_DATA.TRADING.expireDays) || 7;
        }
      } catch (e) { days = 7; }
      return days * 24 * 60 * 60 * 1000;
    }
    function isExpiredTrade(t) {
      if (!t) return false;
      var created = Number(t.createdAtMs || 0);
      return created > 0 && (Date.now() - created) > expireMs();
    }
    function tradeBlock(d, bag) {
      if (!d) return { code: 'missing', message: "That drone can't be traded." };
      if (!bag || bag.length <= 1) return { code: 'last', message: "That's your last drone, so it can't be traded." };
      return null;
    }
    function findTradeReq(id) {
      return requests.filter(function (r) { return r.id === id; })[0];
    }
    function ownResult(tradeId) {
      return (tradeResults[myUid] || {})[tradeId] || null;
    }
    function resultForClient(tradeId, already) {
      var r = ownResult(tradeId);
      if (!r) return { ok: true, already: !!already, tradeId: tradeId };
      var out = { ok: true, already: !!already, tradeId: tradeId, gift: !!r.gift };
      if (r.give) { out.give = r.give; out.givenId = r.give; }
      if (r.receive) { out.receive = clone(r.receive); out.received = clone(r.receive); }
      if (r.friendName) out.friendName = r.friendName;
      if (r.createdAtMs != null) out.createdAtMs = Number(r.createdAtMs);
      return out;
    }
    function writeResults(trade, gift) {
      tradeResults[trade.fromUid] = tradeResults[trade.fromUid] || {};
      tradeResults[trade.toUid] = tradeResults[trade.toUid] || {};
      if (tradeResults[trade.fromUid][trade.id] || tradeResults[trade.toUid][trade.id]) return true;
      var toName = trade.toName || (players[trade.toUid] && players[trade.toUid].name) || '';
      var fromName = trade.fromName || (players[trade.fromUid] && players[trade.fromUid].name) || '';
      var createdAtMs = Number(trade.createdAtMs) || Date.now();
      if (gift) {
        tradeResults[trade.fromUid][trade.id] = { tradeId: trade.id, give: trade.fromDrone.id, gift: true, friendName: toName, createdAtMs: createdAtMs };
        tradeResults[trade.toUid][trade.id] = { tradeId: trade.id, receive: clone(trade.fromDrone), gift: true, friendName: fromName, createdAtMs: createdAtMs };
      } else {
        tradeResults[trade.fromUid][trade.id] = { tradeId: trade.id, give: trade.fromDrone.id, receive: clone(trade.toDrone), friendName: toName, createdAtMs: createdAtMs };
        tradeResults[trade.toUid][trade.id] = { tradeId: trade.id, give: trade.toDrone.id, receive: clone(trade.fromDrone), friendName: fromName, createdAtMs: createdAtMs };
      }
      return false;
    }
    function listOwnResults() {
      var mine = tradeResults[myUid] || {};
      return Object.keys(mine).map(function (id) {
        var r = mine[id];
        var out = { tradeId: id, gift: !!r.gift };
        if (r.give) { out.give = r.give; out.givenId = r.give; }
        if (r.receive) { out.receive = r.receive; out.received = r.receive; }
        if (r.friendName) out.friendName = r.friendName;
        if (r.createdAtMs != null) out.createdAtMs = Number(r.createdAtMs);
        return out;
      });
    }
    function sweepExpired() {
      var dropped = false;
      requests.forEach(function (r) {
        if (r.type !== 'trade' || (r.status !== 'pending' && r.status !== 'open')) return;
        var trade = r.payload && trades[r.payload.tradeId];
        if (!isExpiredTrade(r) && !isExpiredTrade(trade)) return;
        r.status = 'cancelled';
        if (trade && trade.status === 'open') trade.status = 'cancelled';
        if (trade) delete trades[trade.id];
        dropped = true;
      });
      if (dropped) emit();
      return { ok: true };
    }
    // t511: gifts finish from 'open' (the receiver accepts). A real trade is two steps: the receiver REPLIES
    // (open -> countered, see counterTrade) and only the OFFERER can finish it (countered -> done).
    function finishTrade(trade, actorUid, bagA) {
      if (ownResult(trade.id) || trade.status === 'done') {
        return resultForClient(trade.id, true);
      }
      var gift = !!trade.gift;
      if (gift ? trade.status !== 'open' : trade.status !== 'countered') {
        if (!gift && trade.status === 'open') return { ok: false, reason: 'denied', message: 'The person who offered has to confirm this trade first.' };
        return { ok: false, reason: 'missing', message: 'That trade is no longer available.' };
      }
      if (!gift && actorUid !== trade.fromUid) return { ok: false, reason: 'denied', message: 'Only the person who offered can confirm this trade.' };
      if (isExpiredTrade(trade)) return { ok: false, reason: 'expired', message: 'That offer is more than 7 days old, so it expired.' };
      var friendsOk = (friendIds[trade.fromUid] || {})[trade.toUid] || (friendIds[trade.toUid] || {})[trade.fromUid];
      if (!friendsOk) return { ok: false, reason: 'notfriends', message: 'You can only trade with friends.' };
      if (gift && trade.fromUid === myUid) {
        var blockA = tradeBlock(trade.fromDrone, bagA);
        if (blockA) return { ok: false, reason: blockA.code, message: blockA.message };
      }
      if (!gift && !trade.toDrone) return { ok: false, reason: 'missing', message: 'That trade is no longer available.' };
      trade.status = 'done';
      trade.updatedAtMs = Date.now();
      var req = findTradeReq(trade.requestId);
      if (req) req.status = 'accepted';
      var creq = trade.counterRequestId && findTradeReq(trade.counterRequestId);
      if (creq) creq.status = 'accepted';
      writeResults(trade, gift);
      function swapNpc(uid, giveId, receive) {
        var bag = npcBags[uid] || [];
        npcBags[uid] = bag.filter(function (d) { return d.id !== giveId; });
        if (receive) npcBags[uid].push(clone(receive));
      }
      if (!gift) {
        if (trade.fromUid !== myUid) swapNpc(trade.fromUid, trade.fromDrone.id, trade.toDrone);
        if (trade.toUid !== myUid) swapNpc(trade.toUid, trade.toDrone.id, trade.fromDrone);
      } else if (trade.fromUid !== myUid) {
        swapNpc(trade.fromUid, trade.fromDrone.id, null);
      }
      return resultForClient(trade.id, false);
    }
    // t511: the receiver's reply. Moves the trade to 'countered' and gives the offerer a confirm request.
    function counterTrade(trade, replierUid, drone, replierBag) {
      if (!trade || trade.gift) return { ok: false, reason: 'missing', message: 'That trade is no longer available.' };
      if (trade.status !== 'open') return { ok: false, reason: 'missing', message: 'That trade is no longer available.' };
      if (trade.toUid !== replierUid) return { ok: false, reason: 'denied', message: 'Only the friend who received this offer can reply to it.' };
      if (isExpiredTrade(trade)) return { ok: false, reason: 'expired', message: 'That offer is more than 7 days old, so it expired.' };
      var block = tradeBlock(drone, replierBag);
      if (block) return { ok: false, reason: block.code, message: block.message };
      var replier = players[replierUid] || {};
      var offerer = players[trade.fromUid] || {};
      var origin = findTradeReq(trade.requestId);
      trade.status = 'countered';
      trade.toDrone = clone(drone);
      trade.updatedAtMs = Date.now();
      if (origin) origin.status = 'accepted';
      var creq = {
        id: 'req-c-' + trade.id, type: 'trade', fromUid: replierUid, toUid: trade.fromUid,
        fromName: replier.name || trade.toName || 'Pilot', fromLevel: replier.level || 1,
        toName: trade.fromName || offerer.name || 'Friend',
        status: 'pending', createdAtMs: Number(trade.createdAtMs) || Date.now(),
        payload: { tradeId: trade.id, counter: true, gift: false, drone: clone(drone), offered: clone(trade.fromDrone) }
      };
      trade.counterRequestId = creq.id;
      requests.push(creq);
      return { ok: true, tradeId: trade.id, requestId: creq.id, countered: true };
    }

    function findByQuery(q) {
      var code = looksLikeCode(q);
      var key = handleKey((opts.sanitize || defaultSanitize)(q));
      var id, p;
      for (id in players) {
        p = players[id];
        if (code && String(p.code).toUpperCase() === code) return p;
        if (!code && (handleKey(p.handle) === key || handleKey(p.name) === key) && p.handle) return p;
      }
      return null;
    }
    var api = {
      kind: 'mock',
      snapshot: function () {
        var mine = players[myUid];
        var fr = [], ids = friendIds[myUid] || {}, id, p;
        for (id in ids) {
          p = players[id];
          if (p) fr.push(Object.assign(publicOf(p), { sinceMs: ids[id] }));
        }
        fr.sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
        sweepExpired();
        var req = requests.filter(function (r) {
          return r.toUid === myUid && r.status === 'pending' && !isExpiredTrade(r);
        });
        var outgoing = requests.filter(function (r) {
          return r.fromUid === myUid && r.status === 'pending' && r.type === 'trade' && !isExpiredTrade(r);
        });
        return {
          status: listReady ? 'ready' : 'loading',
          profile: publicOf(mine),
          friends: listReady ? fr : [],
          friendsLoaded: listReady,
          listsLoaded: listReady,
          requests: req.map(clone),
          outgoingTrades: outgoing.map(clone),
          declinedTrades: requests.filter(function (r) { return r.fromUid === myUid && r.status === 'declined' && r.type === 'trade'; }).map(clone),
          declinedLoaded: listReady,
          completedTrades: listOwnResults(),
          presents: presents.filter(function (p) { return p.toUid === myUid; }).map(clone),
          presentsLoaded: listReady,
          presentSentAt: clone(presentSentAt[myUid] || {}),
          battleSentAt: battleRulesOk ? clone(battleSentAt[myUid] || {}) : {},
          battleResults: battleRulesOk ? battleResults.filter(function (r) { return r.toUid === myUid; }).map(clone) : [],
          battleLoaded: listReady
        };
      },
      onChange: function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (x) { return x !== fn; }); }; },
      syncProfile: function (patch) {
        var mine = players[myUid];
        if (patch.level != null) mine.level = patch.level;
        if (patch.name) mine.name = sanitize(patch.name) || mine.name;
        if (patch.photo != null) mine.photo = patch.photo;
        if (patch.look && typeof patch.look === 'object') mine.look = clone(patch.look);
        mine.lastSeenAtMs = Date.now();
        emit();
        return Promise.resolve(publicOf(mine));
      },
      // t481u: live public profile (level, look, name) like a fresh profiles/{uid} get.
      getProfile: function (uid) {
        var p = players[uid];
        if (!p) return Promise.resolve({ ok: true, uid: uid, exists: false });
        return Promise.resolve(Object.assign({ ok: true, exists: true, source: 'mock' }, publicOf(p)));
      },
      setPeerLevel: function (uid, lvl) { if (players[uid]) { players[uid].level = lvl; emit(); } },
      claimHandle: function (name) {
        var v = isValidHandle(name, sanitize);
        if (!v.ok) return Promise.resolve({ ok: false, reason: v.reason, message: v.message });
        var id, p;
        for (id in players) {
          p = players[id];
          if (id !== myUid && handleKey(p.handle) === v.key) {
            return Promise.resolve({ ok: false, reason: 'taken', message: v.name + ' is taken. You can keep your current display name, but pick a unique name to be found in search, or share your friend code.' });
          }
        }
        players[myUid].handle = v.name;
        emit();
        return Promise.resolve({ ok: true, handle: v.name });
      },
      boardPin: function (card) {
        card = card || {};
        boardCards[myUid] = { uid: myUid, name: String(card.name || players[myUid].name).slice(0, 24), level: Math.max(1, Math.floor(Number(card.level) || 1)), code: myCode,
          look: card.look && typeof card.look === 'object' ? clone(card.look) : null, pinnedAtMs: Date.now() };
        return Promise.resolve({ ok: true, pinnedAtMs: boardCards[myUid].pinnedAtMs });
      },
      boardMine: function () {
        var c = boardCards[myUid];
        return Promise.resolve({ ok: true, exists: !!c, pinnedAtMs: c ? c.pinnedAtMs : 0 });
      },
      boardList: function (q) {
        q = q || {};
        var cutoff = Number(q.cutoffMs) || 0, lim = Math.max(1, Math.min(100, Number(q.limit) || 60));
        var list = Object.keys(boardCards).map(function (k) { return boardCards[k]; })
          .filter(function (c) { return c.pinnedAtMs > cutoff; })
          .sort(function (a, b) { return b.pinnedAtMs - a.pinnedAtMs; })
          .slice(0, lim).map(clone);
        return Promise.resolve({ ok: true, cards: list });
      },
      sendRequest: function (query, type) {
        type = type || 'friend';
        var q = String(query || '').trim();
        if (!q) return Promise.resolve({ ok: false, reason: 'empty', message: 'Enter a pilot name or friend code.' });
        var target = findByQuery(q);
        if (!target) return Promise.resolve({ ok: false, reason: 'notfound', message: 'No pilot found with that name or code.' });
        if (target.uid === myUid) return Promise.resolve({ ok: false, reason: 'self', message: "That's your own name or code." });
        if ((blocked[myUid] || {})[target.uid] || (blocked[target.uid] || {})[myUid]) {
          return Promise.resolve({ ok: false, reason: 'blocked', message: "You can't add this pilot." });
        }
        if ((friendIds[myUid] || {})[target.uid]) {
          return Promise.resolve({ ok: false, reason: 'already', message: 'You are already friends with ' + target.name + '.' });
        }
        // Xmas update F: one pending friend request per pair. If they already asked you, sending one just accepts theirs.
        var reverse = requests.filter(function (r) {
          return r.status === 'pending' && r.type === 'friend' && type === 'friend' && r.fromUid === target.uid && r.toUid === myUid;
        })[0];
        if (reverse) {
          return api.accept(reverse.id).then(function (res) {
            return res && res.ok ? { ok: true, accepted: true, message: target.name + ' already asked you, so you are friends now!' } : res;
          });
        }
        var existing = requests.some(function (r) {
          return r.status === 'pending' && r.type === type &&
            ((r.fromUid === myUid && r.toUid === target.uid) || (r.fromUid === target.uid && r.toUid === myUid));
        });
        if (existing) return Promise.resolve({ ok: false, reason: 'pending', message: 'You already sent ' + target.name + ' a request. Waiting for them.' });
        var req = {
          id: 'req-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e4).toString(36),
          type: type, fromUid: myUid, toUid: target.uid,
          fromName: players[myUid].name, fromLevel: players[myUid].level,
          status: 'pending', createdAtMs: Date.now(), payload: {}
        };
        requests.push(req);
        emit();
        return Promise.resolve({ ok: true, request: clone(req) });
      },
      accept: function (id) {
        var req = requests.filter(function (r) { return r.id === id; })[0];
        if (!req || req.toUid !== myUid || req.status !== 'pending') {
          return Promise.resolve({ ok: false, reason: 'missing', message: 'That request is no longer available.' });
        }
        if (req.type === 'trade') {
          return Promise.resolve({ ok: false, reason: 'trade', message: 'Trading is coming soon. You can decline this for now.' });
        }
        req.status = 'accepted';
        friendIds[myUid] = friendIds[myUid] || {};
        friendIds[req.fromUid] = friendIds[req.fromUid] || {};
        friendIds[myUid][req.fromUid] = Date.now();
        friendIds[req.fromUid][myUid] = Date.now();
        emit();
        return Promise.resolve({ ok: true });
      },
      decline: function (id) {
        var req = requests.filter(function (r) { return r.id === id; })[0];
        if (!req || req.status !== 'pending') {
          return Promise.resolve({ ok: false, reason: 'missing', message: 'That request is no longer available.' });
        }
        if (req.toUid !== myUid && req.fromUid !== myUid) {
          return Promise.resolve({ ok: false, reason: 'missing', message: 'That request is no longer available.' });
        }
        req.status = req.fromUid === myUid ? 'cancelled' : 'declined';
        var trade = req.payload && trades[req.payload.tradeId];
        if (trade && (trade.status === 'open' || trade.status === 'countered')) trade.status = req.fromUid === myUid ? 'cancelled' : 'declined';
        emit();
        return Promise.resolve({ ok: true });
      },
      remove: function (uid) {
        if (friendIds[myUid]) delete friendIds[myUid][uid];
        if (friendIds[uid]) delete friendIds[uid][myUid];
        emit();
        return Promise.resolve({ ok: true });
      },
      block: function (uid) {
        blocked[myUid] = blocked[myUid] || {};
        blocked[myUid][uid] = Date.now();
        if (friendIds[myUid]) delete friendIds[myUid][uid];
        if (friendIds[uid]) delete friendIds[uid][myUid];
        requests.forEach(function (r) {
          if (r.status === 'pending' && ((r.fromUid === uid && r.toUid === myUid) || (r.fromUid === myUid && r.toUid === uid))) {
            r.status = 'declined';
          }
        });
        emit();
        return Promise.resolve({ ok: true });
      },
      injectRequest: function (partial) {
        var from = (partial && partial.fromUid && players[partial.fromUid]) || players['uid-steele'];
        var req = {
          id: (partial && partial.id) || ('req-inj-' + Date.now().toString(36)),
          type: (partial && partial.type) || 'friend',
          fromUid: from.uid, toUid: myUid,
          fromName: from.name, fromLevel: from.level,
          status: 'pending', createdAtMs: Date.now(), payload: (partial && partial.payload) || {}
        };
        requests.push(req);
        emit();
        return clone(req);
      },
      offerTrade: function (toUid, drone, myBag, opts) {
        var target = players[toUid];
        var gift = !!(opts && opts.gift);
        if (!target) return Promise.resolve({ ok: false, reason: 'notfound', message: 'No such friend.' });
        if (!(friendIds[myUid] || {})[toUid]) return Promise.resolve({ ok: false, reason: 'notfriends', message: 'You can only trade with friends.' });
        var block = tradeBlock(drone, myBag);
        if (block) return Promise.resolve({ ok: false, reason: block.code, message: block.message });
        var pendingSame = requests.some(function (r) {
          return r.status === 'pending' && r.type === 'trade' && r.fromUid === myUid && r.toUid === toUid && !isExpiredTrade(r);
        });
        if (pendingSame) return Promise.resolve({ ok: false, reason: 'pending', message: 'You already have a trade pending with this friend.' });
        var tradeId = 'tr-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e4).toString(36);
        var createdAtMs = Date.now();
        var req = {
          id: 'req-' + tradeId, type: 'trade', fromUid: myUid, toUid: toUid,
          fromName: players[myUid].name, fromLevel: players[myUid].level,
          status: 'pending', createdAtMs: createdAtMs,
          payload: { tradeId: tradeId, drone: clone(drone), gift: gift }
        };
        requests.push(req);
        trades[tradeId] = {
          id: tradeId, requestId: req.id, fromUid: myUid, toUid: toUid,
          fromName: players[myUid].name, toName: target.name,
          fromDrone: clone(drone), toDrone: null, status: 'open', gift: gift, createdAtMs: createdAtMs
        };
        emit();
        return Promise.resolve({ ok: true, tradeId: tradeId, gift: gift, request: clone(req) });
      },
      // gifts: the receiver accepts. Counter-confirm: the OFFERER accepts B's reply (request payload.counter).
      acceptTrade: function (requestId, myDrone, myBag) {
        var req = findTradeReq(requestId);
        var trade = req && req.payload && trades[req.payload.tradeId];
        if ((trade && (ownResult(trade.id) || trade.status === 'done')) || (req && req.status === 'accepted' && trade && trade.status === 'done')) {
          return Promise.resolve(resultForClient(trade.id, true));
        }
        if (!req || req.toUid !== myUid || req.status !== 'pending' || req.type !== 'trade') {
          return Promise.resolve({ ok: false, reason: 'missing', message: 'That trade is no longer available.' });
        }
        if (!trade) return Promise.resolve({ ok: false, reason: 'missing', message: 'That trade is no longer available.' });
        var result = finishTrade(trade, myUid, myBag);
        emit();
        return Promise.resolve(result);
      },
      // t511: B's reply to a trade offer (does NOT swap anything).
      replyTrade: function (requestId, myDrone, myBag) {
        var req = findTradeReq(requestId);
        var trade = req && req.payload && trades[req.payload.tradeId];
        if (!req || req.toUid !== myUid || req.status !== 'pending' || req.type !== 'trade' || !trade) {
          return Promise.resolve({ ok: false, reason: 'missing', message: 'That trade is no longer available.' });
        }
        var result = counterTrade(trade, myUid, myDrone, myBag);
        emit();
        return Promise.resolve(result);
      },
      // Test hooks: the NPC friend replies to / confirms / declines.
      simulatePeerAccept: function (tradeId, peerDrone, myBag) {
        var trade = trades[tradeId];
        if (!trade || trade.fromUid !== myUid) {
          return Promise.resolve({ ok: false, reason: 'missing', message: 'That trade is no longer available.' });
        }
        if (trade.gift) {
          var gifted = finishTrade(trade, myUid, myBag);
          emit();
          return Promise.resolve(gifted);
        }
        var peer = peerDrone || (npcBags[trade.toUid] && npcBags[trade.toUid][0]);
        if (!peer) return Promise.resolve({ ok: false, reason: 'missing', message: 'Your friend has no drone to trade.' });
        var countered = counterTrade(trade, trade.toUid, peer, (npcBags[trade.toUid] || []).concat([peer]));
        emit();
        return Promise.resolve(countered);
      },
      simulateOffererConfirm: function (tradeId, accept, myBag) {
        var trade = trades[tradeId];
        if (!trade || trade.toUid !== myUid) return Promise.resolve({ ok: false, reason: 'missing', message: 'That trade is no longer available.' });
        var creq = trade.counterRequestId && findTradeReq(trade.counterRequestId);
        if (accept) {
          var done = finishTrade(trade, trade.fromUid, myBag);
          emit();
          return Promise.resolve(done);
        }
        if (creq) creq.status = 'declined';
        if (trade.status === 'countered') trade.status = 'declined';
        emit();
        return Promise.resolve({ ok: true, declined: true });
      },
      injectCompletedResult: function (partial) {
        partial = partial || {};
        var tradeId = partial.tradeId || ('tr-done-' + Date.now().toString(36));
        tradeResults[myUid] = tradeResults[myUid] || {};
        var rec = { tradeId: tradeId, gift: !!partial.gift };
        if (partial.give || partial.givenId) rec.give = partial.give || partial.givenId;
        if (partial.receive || partial.received) rec.receive = clone(partial.receive || partial.received);
        if (partial.friendName) rec.friendName = partial.friendName;
        if (partial.given) rec.given = clone(partial.given);
        if (partial.createdAtMs != null) rec.createdAtMs = Number(partial.createdAtMs);
        tradeResults[myUid][tradeId] = rec;
        emit();
        return clone(rec);
      },
      injectTradeRequest: function (partial) {
        var from = null;
        if (partial && (partial.fromUid || partial.fromName)) {
          var uid = partial.fromUid || ('uid-' + String(partial.fromName).toLowerCase().replace(/\s+/g, ''));
          if (!players[uid]) {
            players[uid] = { uid: uid, handle: partial.fromName || uid, name: partial.fromName || 'Pilot', code: partial.code || 'WS-FRIEND', level: partial.fromLevel || 10, lastSeenAtMs: now, photo: '' };
          } else if (partial.fromName) {
            players[uid].name = partial.fromName;
            players[uid].handle = players[uid].handle || partial.fromName;
          }
          from = players[uid];
        }
        from = from || (partial && partial.fromUid && players[partial.fromUid]) || players['uid-loop'];
        var drone = (partial && partial.drone) || (npcBags[from.uid] && npcBags[from.uid][0]) || sampleDrone('d-inj', 1, 'Spark', { shiny: true });
        var tradeId = (partial && partial.tradeId) || ('tr-inj-' + Date.now().toString(36));
        var gift = !!(partial && partial.gift);
        var createdAtMs = (partial && partial.createdAtMs != null) ? Number(partial.createdAtMs) : Date.now();
        var req = {
          id: (partial && partial.id) || ('req-' + tradeId),
          type: 'trade', fromUid: from.uid, toUid: myUid,
          fromName: from.name, fromLevel: from.level,
          status: 'pending', createdAtMs: createdAtMs,
          payload: { tradeId: tradeId, drone: clone(drone), gift: gift }
        };
        requests.push(req);
        trades[tradeId] = {
          id: tradeId, requestId: req.id, fromUid: from.uid, toUid: myUid,
          fromName: from.name, toName: players[myUid].name,
          fromDrone: clone(drone), toDrone: null, status: 'open', gift: gift, createdAtMs: createdAtMs
        };
        // An incoming offer already implies they were friends when it was sent.
        friendIds[myUid] = friendIds[myUid] || {};
        friendIds[from.uid] = friendIds[from.uid] || {};
        if (!friendIds[myUid][from.uid]) friendIds[myUid][from.uid] = createdAtMs;
        if (!friendIds[from.uid][myUid]) friendIds[from.uid][myUid] = createdAtMs;
        emit();
        return clone(req);
      },
      sweepExpired: function () { return Promise.resolve(sweepExpired()); },
      refreshProfiles: function () { return false; },   // 1.1.4: mock friends are local; nothing to re-read
      // Permanent map spots (Dec 17): mock of the shared registry mapTiles/{tx_ty}. Same checks as firestore.rules:
      // create, or update that only ADDS places/Bandos and never turns a real-place tile back to 'gen'.
      mapTileGet: function (tile) {
        mapTileCalls.push(['get', tile]);
        if (!mapTilesRulesOk) return Promise.resolve({ ok: false, reason: 'rules', message: 'PERMISSION_DENIED' });
        var d = mapTiles[tile];
        return Promise.resolve(d ? { ok: true, exists: true, tile: clone(d) } : { ok: true, exists: false });
      },
      mapTilePut: function (doc) {
        doc = clone(doc || {});
        mapTileCalls.push(['put', doc.tile]);
        if (!mapTilesRulesOk) return Promise.resolve({ ok: false, reason: 'rules', message: 'PERMISSION_DENIED' });
        var cur = mapTiles[doc.tile];
        var ids = Array.isArray(doc.ids) ? doc.ids : [], bandos = Array.isArray(doc.bandos) ? doc.bandos : [];
        var ok = /^-?[0-9]{1,6}_-?[0-9]{1,6}$/.test(String(doc.tile || '')) && (doc.src === 'osm' || doc.src === 'gen')
          && Array.isArray(doc.items) && doc.items.length <= 400 && ids.length === doc.items.length && bandos.length <= 200;
        if (ok && cur) ok = !doc.create && cur.ids.every(function (x) { return ids.indexOf(x) >= 0; })
          && cur.bandos.every(function (x) { return bandos.indexOf(x) >= 0; }) && !(cur.src === 'osm' && doc.src === 'gen');
        if (ok && !cur && !doc.create) ok = false;
        if (!ok) return Promise.resolve({ ok: false, reason: 'rules', message: 'PERMISSION_DENIED' });
        mapTiles[doc.tile] = { v: 1, src: doc.src, items: clone(doc.items), ids: ids.slice(), bandos: bandos.slice(), t: cur ? cur.t : Date.now() };
        return Promise.resolve({ ok: true });
      },
      setMapTilesRules: function (ok) { mapTilesRulesOk = !!ok; },
      setMapTileDoc: function (tile, doc) { if (doc) mapTiles[tile] = clone(doc); else delete mapTiles[tile]; },
      peekMapTile: function (tile) { return clone(mapTiles[tile] || null); },
      peekMapTileCalls: function () { return clone(mapTileCalls); },
      sendPresent: function (toUid) {
        if (!(friendIds[myUid] || {})[toUid]) return Promise.resolve({ ok: false, reason: 'notfriends', message: 'You can only send presents to friends.' });
        var mine = presentSentAt[myUid] = presentSentAt[myUid] || {};
        if (mine[toUid] && Date.now() - mine[toUid] < PRESENT_COOLDOWN_MS) {
          return Promise.resolve({ ok: false, reason: 'cooldown', message: 'You already sent this friend a present today. Try again later.' });
        }
        mine[toUid] = Date.now();
        var id = 'pr-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36);
        presents.push({ id: id, fromUid: myUid, toUid: toUid, fromName: players[myUid].name, createdAtMs: Date.now() });
        emit();
        return Promise.resolve({ ok: true, presentId: id });
      },
      claimPresent: function (id) {
        presents = presents.filter(function (p) { return !(p.id === id && p.toUid === myUid); });
        emit();
        return Promise.resolve({ ok: true });
      },
      // test hook: a friend sends me a present
      injectPresent: function (fromUid, id) {
        var from = players[fromUid] || players['uid-kathy'];
        var p = { id: id || ('pr-inj-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e6).toString(36)), fromUid: from.uid, toUid: myUid, fromName: from.name, createdAtMs: Date.now() };
        presents.push(p);
        emit();
        return clone(p);
      },
      // test hook: pretend my last present to this friend was sent ms ago
      setPresentSentAgo: function (toUid, ms) { (presentSentAt[myUid] = presentSentAt[myUid] || {})[toUid] = Date.now() - ms; emit(); },
      // Fix #1: delete my own copy of an applied, old trade result.
      ackResult: function (tradeId) { if (tradeResults[myUid]) delete tradeResults[myUid][tradeId]; return Promise.resolve({ ok: true }); },
      // ---- Friend battles
      battleSupported: function () { return true; },
      // battleTeam/{me}: only the owner writes (rules: keys, team is a list of at most 3, level is an int).
      battleTeamSave: function (snap) {
        if (!battleRulesOk) return Promise.resolve(battleDenied());
        var team = snap && Array.isArray(snap.team) ? snap.team.slice(0, 3) : null;
        if (!team) return Promise.resolve({ ok: false, reason: 'invalid', message: 'Bad team.' });
        battleTeams[myUid] = { uid: myUid, v: 1, level: Math.max(1, Math.floor(Number(snap.level) || 1)), team: clone(team), updatedAtMs: Date.now() };
        emit();
        return Promise.resolve({ ok: true });
      },
      // battleTeam/{uid}: friends (and the owner) may read it.
      battleTeamGet: function (uid) {
        if (!battleRulesOk) return Promise.resolve(battleDenied());
        if (uid !== myUid && !(friendIds[myUid] || {})[uid]) return Promise.resolve(battleDenied());
        var doc = battleTeams[uid];
        if (!doc) return Promise.resolve({ ok: true, exists: false });
        return Promise.resolve({ ok: true, exists: true, level: doc.level, team: clone(doc.team), updatedAtMs: doc.updatedAtMs });
      },
      // battleSent/{me}/to/{friend}.lastAt: the rewarded-battle claim, at most one per friend per 24 h (like presentSent).
      battleStart: function (toUid) {
        if (!battleRulesOk) return Promise.resolve(battleDenied());
        if (!(friendIds[myUid] || {})[toUid]) return Promise.resolve({ ok: false, reason: 'notfriends', message: 'You can only battle friends.' });
        var mine = battleSentAt[myUid] = battleSentAt[myUid] || {};
        if (mine[toUid] && Date.now() - mine[toUid] < BATTLE_COOLDOWN_MS) return Promise.resolve({ ok: false, reason: 'cooldown', message: 'Rewarded battle already used today.' });
        var at = Date.now();
        mine[toUid] = at;
        emit();
        return Promise.resolve({ ok: true, claimAtMs: at });
      },
      // battleResults/{me}_{friend}_{claimAtMs}: one result per claim, only for a claim that exists.
      battleResult: function (r) {
        if (!battleRulesOk) return Promise.resolve(battleDenied());
        r = r || {};
        var toUid = String(r.toUid || ''), claim = Number(r.claimAtMs) || 0;
        if (!(friendIds[myUid] || {})[toUid]) return Promise.resolve({ ok: false, reason: 'notfriends' });
        if (!claim || (battleSentAt[myUid] || {})[toUid] !== claim) return Promise.resolve(battleDenied());
        var id = myUid + '_' + toUid + '_' + claim;
        if (battleResults.some(function (x) { return x.id === id; })) return Promise.resolve(battleDenied());
        battleResults.push({ id: id, fromUid: myUid, toUid: toUid, fromName: players[myUid].name, toName: String(r.toName || (players[toUid] && players[toUid].name) || ''), won: !!r.won, claimAtMs: claim, createdAtMs: Date.now() });
        emit();
        return Promise.resolve({ ok: true, id: id });
      },
      claimBattleResult: function (id) {
        battleResults = battleResults.filter(function (x) { return !(x.id === id && x.toUid === myUid); });
        emit();
        return Promise.resolve({ ok: true });
      },
      // test hooks
      injectBattleResult: function (fromUid, won, id) {
        var from = players[fromUid] || players['uid-kathy'];
        var claim = Date.now();
        var x = { id: id || (from.uid + '_' + myUid + '_' + claim), fromUid: from.uid, toUid: myUid, fromName: from.name, toName: players[myUid].name, won: !!won, claimAtMs: claim, createdAtMs: claim };
        battleResults.push(x);
        emit();
        return clone(x);
      },
      setBattleSentAgo: function (toUid, ms) { (battleSentAt[myUid] = battleSentAt[myUid] || {})[toUid] = Date.now() - ms; emit(); },
      setBattleRules: function (ok) { battleRulesOk = !!ok; emit(); },
      setBattleTeamDoc: function (uid, doc) { if (doc) battleTeams[uid] = clone(doc); else delete battleTeams[uid]; },
      peekBattleTeam: function (uid) { return clone(battleTeams[uid] || null); },
      peekBattleResults: function () { return clone(battleResults); },
      deferFriendsList: function (ms) {
        listReady = false;
        emit();
        setTimeout(function () { listReady = true; emit(); }, Number(ms) || 1500);
        return { ok: true };
      }
    };
    if (slowMs > 0) {
      setTimeout(function () { listReady = true; emit(); }, slowMs);
    }
    return api;
  }

  function makeNative(opts) {
    var pending = {};
    var seq = 0;
    var snap = { status: 'loading', profile: null, friends: [], requests: [], friendsLoaded: false, listsLoaded: false };
    var listeners = [];
    function emit() { for (var i = 0; i < listeners.length; i++) try { listeners[i](); } catch (e) { /* ignore */ } }
    function call(method, arg) {
      return new Promise(function (resolve) {
        var id = 'op' + (++seq);
        pending[id] = resolve;
        try { W.Android[method](id, arg == null ? '' : String(arg)); }
        catch (e) { delete pending[id]; resolve({ ok: false, reason: 'unavailable', message: 'Friends is not available on this build.' }); }
      });
    }
    W.onNativeFriendsResult = function (opId, ok, payload) {
      var data = payload;
      if (typeof payload === 'string' && payload) {
        try { data = JSON.parse(payload); } catch (e) { data = { message: payload }; }
      }
      var r = pending[opId];
      delete pending[opId];
      if (r) r(Object.assign({ ok: !!ok }, data && typeof data === 'object' ? data : { message: String(payload || '') }));
    };
    W.onNativeFriendsUpdate = function (json) {
      try {
        var d = typeof json === 'string' ? JSON.parse(json) : json;
        snap = Object.assign({ status: 'ready', profile: null, friends: [], requests: [], friendsLoaded: true, listsLoaded: true }, d);
        emit();
      } catch (e) { /* ignore bad payload */ }
    };
    W.onNativeFriendsError = function (code, msg) {
      snap = Object.assign({}, snap, { status: (code === 'offline' || code === 'unavailable') ? code : 'unavailable', message: msg || '' });
      emit();
    };
    try { W.Android.friendsStart(JSON.stringify(opts.profile || {})); }
    catch (e) { snap.status = 'unavailable'; snap.message = 'Friends is not available on this build.'; }
    return {
      kind: 'native',
      snapshot: function () { return clone(snap); },
      onChange: function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (x) { return x !== fn; }); }; },
      syncProfile: function (patch) { return call('friendsSyncProfile', JSON.stringify(patch || {})); },
      getProfile: function (uid) { return call('friendsGetProfile', uid); },   // t481u: fresh profiles/{uid} read
      claimHandle: function (name) { return call('friendsClaimHandle', name); },
      // t766u Pilot Board: board/{uid}. Builds without these methods just say it needs the latest update.
      boardPin: function (card) {
        if (typeof W.Android.friendsBoardPin !== 'function') return Promise.resolve({ ok: false, reason: 'unavailable', message: 'The Pilot Board needs the latest update.' });
        return call('friendsBoardPin', JSON.stringify(card || {}));
      },
      boardMine: function () {
        if (typeof W.Android.friendsBoardMine !== 'function') return Promise.resolve({ ok: false, reason: 'unavailable' });
        return call('friendsBoardMine', '');
      },
      boardList: function (q) {
        if (typeof W.Android.friendsBoardList !== 'function') return Promise.resolve({ ok: false, reason: 'unavailable', message: 'The Pilot Board needs the latest update.' });
        return call('friendsBoardList', JSON.stringify(q || {}));
      },
      // Permanent map spots (Dec 17): shared registry mapTiles/{tx_ty}. Builds without these methods (or before the
      // rules are deployed) just answer unavailable / rules and the game keeps its own phone copy.
      mapTileGet: function (tile) {
        if (typeof W.Android.friendsMapTileGet !== 'function') return Promise.resolve({ ok: false, reason: 'unavailable' });
        return call('friendsMapTileGet', String(tile || ''));
      },
      mapTilePut: function (doc) {
        if (typeof W.Android.friendsMapTilePut !== 'function') return Promise.resolve({ ok: false, reason: 'unavailable' });
        return call('friendsMapTilePut', JSON.stringify(doc || {}));
      },
      sendRequest: function (query, type) { return call('friendsSendRequest', JSON.stringify({ query: query, type: type || 'friend' })); },
      accept: function (id) { return call('friendsAccept', id); },
      decline: function (id) { return call('friendsDecline', id); },
      remove: function (uid) { return call('friendsRemove', uid); },
      block: function (uid) { return call('friendsBlock', uid); },
      injectRequest: function () { return null; },
      offerTrade: function (toUid, drone, _bag, opts) {
        var t = (W.WS_DATA && W.WS_DATA.TRADING) || {};
        return call('friendsOfferTrade', JSON.stringify({
          toUid: toUid, drone: drone, gift: !!(opts && opts.gift),
          serverless: t.serverless !== false, expireDays: t.expireDays || 7
        }));
      },
      acceptTrade: function (requestId, drone) {
        var t = (W.WS_DATA && W.WS_DATA.TRADING) || {};
        return call('friendsAcceptTrade', JSON.stringify({
          requestId: requestId, drone: drone || null, serverless: t.serverless !== false
        }));
      },
      replyTrade: function (requestId, drone) {   // t511: B's reply; the offerer still has to confirm
        return call('friendsReplyTrade', JSON.stringify({ requestId: requestId, drone: drone || null }));
      },
      simulatePeerAccept: function () { return Promise.resolve({ ok: false, reason: 'unavailable' }); },
      injectTradeRequest: function () { return null; },
      injectCompletedResult: function () { return null; },
      sweepExpired: function () { return call('friendsSweepExpired', ''); },
      refreshProfiles: function () {   // 1.1.4: re-read friends' public profiles (at most once per 30 s per friend)
        try { if (typeof W.Android.friendsRefreshProfiles !== 'function') return false; W.Android.friendsRefreshProfiles(); return true; }
        catch (e) { return false; }
      },
      sendPresent: function (toUid) {   // Xmas update A
        if (typeof W.Android.friendsSendPresent !== 'function') return Promise.resolve({ ok: false, reason: 'unavailable', message: 'Presents need the latest update.' });
        return call('friendsSendPresent', JSON.stringify({ toUid: toUid }));
      },
      claimPresent: function (id) {
        if (typeof W.Android.friendsClaimPresent !== 'function') return Promise.resolve({ ok: false, reason: 'unavailable' });
        return call('friendsClaimPresent', id);
      },
      ackResult: function (tradeId) {   // fix #1 (native method added in 1.0.3; older builds resolve 'unavailable')
        if (typeof W.Android.friendsAckResult !== 'function') return Promise.resolve({ ok: false, reason: 'unavailable' });
        return call('friendsAckResult', tradeId);
      },
      // Friend battles. Builds without these native methods don't show the Battle button.
      battleSupported: function () { return typeof W.Android.friendsBattleTeamGet === 'function'; },
      battleTeamSave: function (snap) {
        if (typeof W.Android.friendsBattleTeamSave !== 'function') return Promise.resolve({ ok: false, reason: 'unavailable' });
        return call('friendsBattleTeamSave', JSON.stringify(snap || {}));
      },
      battleTeamGet: function (uid) {
        if (typeof W.Android.friendsBattleTeamGet !== 'function') return Promise.resolve({ ok: false, reason: 'unavailable', message: 'Friend battles need the latest update.' });
        return call('friendsBattleTeamGet', uid);
      },
      battleStart: function (toUid) {
        if (typeof W.Android.friendsBattleStart !== 'function') return Promise.resolve({ ok: false, reason: 'unavailable' });
        return call('friendsBattleStart', JSON.stringify({ toUid: toUid }));
      },
      battleResult: function (r) {
        if (typeof W.Android.friendsBattleResult !== 'function') return Promise.resolve({ ok: false, reason: 'unavailable' });
        return call('friendsBattleResult', JSON.stringify(r || {}));
      },
      claimBattleResult: function (id) {
        if (typeof W.Android.friendsClaimBattleResult !== 'function') return Promise.resolve({ ok: false, reason: 'unavailable' });
        return call('friendsClaimBattleResult', id);
      }
    };
  }

  function makeUnavailable(message) {
    var snap = { status: 'unavailable', profile: null, friends: [], requests: [], message: message || 'Friends is not available right now.' };
    return {
      kind: 'none',
      snapshot: function () { return clone(snap); },
      onChange: function () { return function () {}; },
      syncProfile: function () { return Promise.resolve({ ok: false, reason: 'unavailable' }); },
      claimHandle: function () { return Promise.resolve({ ok: false, reason: 'unavailable', message: snap.message }); },
      getProfile: function () { return Promise.resolve({ ok: false, reason: 'unavailable' }); },
      sendRequest: function () { return Promise.resolve({ ok: false, reason: 'unavailable', message: snap.message }); },
      accept: function () { return Promise.resolve({ ok: false, reason: 'unavailable', message: snap.message }); },
      decline: function () { return Promise.resolve({ ok: false, reason: 'unavailable', message: snap.message }); },
      remove: function () { return Promise.resolve({ ok: false, reason: 'unavailable', message: snap.message }); },
      block: function () { return Promise.resolve({ ok: false, reason: 'unavailable', message: snap.message }); },
      injectRequest: function () { return null; },
      offerTrade: function () { return Promise.resolve({ ok: false, reason: 'unavailable', message: snap.message }); },
      acceptTrade: function () { return Promise.resolve({ ok: false, reason: 'unavailable', message: snap.message }); },
      replyTrade: function () { return Promise.resolve({ ok: false, reason: 'unavailable', message: snap.message }); },
      simulatePeerAccept: function () { return Promise.resolve({ ok: false, reason: 'unavailable', message: snap.message }); },
      injectTradeRequest: function () { return null; },
      injectCompletedResult: function () { return null; },
      sweepExpired: function () { return Promise.resolve({ ok: true }); },
      boardPin: function () { return Promise.resolve({ ok: false, reason: 'unavailable', message: snap.message }); },
      boardMine: function () { return Promise.resolve({ ok: false, reason: 'unavailable' }); },
      boardList: function () { return Promise.resolve({ ok: false, reason: 'unavailable', message: snap.message }); },
      mapTileGet: function () { return Promise.resolve({ ok: false, reason: 'unavailable' }); },
      mapTilePut: function () { return Promise.resolve({ ok: false, reason: 'unavailable' }); },
      battleSupported: function () { return false; },
      battleTeamSave: function () { return Promise.resolve({ ok: false, reason: 'unavailable' }); },
      battleTeamGet: function () { return Promise.resolve({ ok: false, reason: 'unavailable', message: snap.message }); },
      battleStart: function () { return Promise.resolve({ ok: false, reason: 'unavailable', message: snap.message }); },
      battleResult: function () { return Promise.resolve({ ok: false, reason: 'unavailable' }); },
      claimBattleResult: function () { return Promise.resolve({ ok: false, reason: 'unavailable' }); }
    };
  }

  function create(opts) {
    opts = opts || {};
    var params = opts.params || new URLSearchParams((W.location && W.location.search) || '');
    var hasNative = !!(opts.native && W.Android && typeof W.Android.friendsStart === 'function');
    // Only mock when explicitly requested, so other smoke tests are not affected.
    if (params.get('mockfriends') === '1') {
      opts.params = params;
      return makeMock(opts);
    }
    if (hasNative) return makeNative(opts);
    return makeUnavailable(opts.offline
      ? 'Friends needs an internet connection. Your friends list will show up when you are back online.'
      : 'Friends is not available on this build yet. Try again after an update.');
  }

  W.WhoopFriends = {
    create: create,
    makeCode: makeCode,
    handleKey: handleKey,
    isValidHandle: isValidHandle,
    looksLikeCode: looksLikeCode,
    fmtLastSeen: fmtLastSeen,
    CODE_RE: CODE_RE
  };
})(window);
