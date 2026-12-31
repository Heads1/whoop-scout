/* Whoop Scout push notifications: category prefs, Settings helpers, and native schedule sync.
   Preferences live in save.settings.push (cloud + local). Native Android stores a mirror so
   alarms and background social alerts still respect a toggle after the WebView is paused. */
(function (W) {
  'use strict';

  var CATS = [
    { id: 'raid', title: 'Raid Boss Ready', desc: 'When your daily raid runs reset at midnight and you can attack again' },
    { id: 'friends', title: 'Friend Requests', desc: 'When someone sends you a friend request' },
    { id: 'trades', title: 'Trade Requests', desc: 'When someone sends a trade, replies, or answers one of yours' },
    { id: 'gifts', title: 'Gifts / Presents', desc: 'When a friend sends you a present or gifts you a drone' },
    { id: 'daily', title: 'Daily Reset', desc: 'When daily challenges and Field Gauntlet runs reset at midnight' },
    { id: 'giftcard', title: 'GoodBang Order Ready', desc: 'When a 24-hour GiftCard drone order arrives' },
    { id: 'battles', title: 'Friend Battles', desc: 'When a friend battles your team' }
  ];

  function defaults() {
    var o = {};
    for (var i = 0; i < CATS.length; i++) o[CATS[i].id] = true;
    return o;
  }

  function normalize(raw) {
    var d = defaults();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return d;
    for (var i = 0; i < CATS.length; i++) {
      var id = CATS[i].id;
      if (raw[id] === false) d[id] = false;
      else if (raw[id] === true) d[id] = true;
    }
    return d;
  }

  function nativeApi() {
    try {
      if (W.Android && typeof W.Android.isNative === 'function' && W.Android.isNative()) return W.Android;
    } catch (e) { /* browser */ }
    return null;
  }

  function dayKey(t) {
    var d = new Date(t);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function nextMidnight(t) {
    var d = new Date(t);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime();
  }

  function plan(save, now) {
    now = Number(now) || Date.now();
    var prefs = normalize(save && save.settings && save.settings.push);
    var midnight = nextMidnight(now);
    var crew = save && save.crew;
    var raidUsed = !!(crew && crew.raidRunsDay === dayKey(now) && Number(crew.raidRunsUsed) > 0);
    var giftAt = 0;
    var giftTimes = [];
    var orders = save && Array.isArray(save.giftOrders) ? save.giftOrders : [];
    for (var i = 0; i < orders.length; i++) {
      var at = Number(orders[i] && orders[i].readyAt) || 0;
      if (at > now && (!giftAt || at < giftAt)) giftAt = at;
      if (at > now && giftTimes.indexOf(at) < 0) giftTimes.push(at);
    }
    giftTimes.sort(function (a, b) { return a - b; });
    return {
      prefs: prefs,
      raidAt: prefs.raid && raidUsed ? midnight : 0,
      dailyAt: prefs.daily ? midnight : 0,
      giftcardAt: prefs.giftcard ? giftAt : 0,
      giftTimes: prefs.giftcard ? giftTimes : []
    };
  }

  function status() {
    var api = nativeApi();
    if (!api || typeof api.notifyStatus !== 'function') {
      return { supported: false, permission: 'unsupported', enabled: false, asked: false };
    }
    try { return JSON.parse(api.notifyStatus() || '{}'); }
    catch (e) { return { supported: true, permission: 'unknown', enabled: false, asked: false }; }
  }

  function sync(save, now) {
    var api = nativeApi();
    if (!save) return plan(save, now);
    save.settings = save.settings || {};
    save.settings.push = normalize(save.settings.push);
    var p = plan(save, now);
    if (!api) return p;
    try {
      if (typeof api.notifySync === 'function') api.notifySync(JSON.stringify(p));
    } catch (e) { /* ignore */ }
    return p;
  }

  function requestPermission() {
    var api = nativeApi();
    if (!api || typeof api.notifyRequestPermission !== 'function') return;
    try { api.notifyRequestPermission(); } catch (e) { /* ignore */ }
  }

  function openSystemSettings() {
    var api = nativeApi();
    if (!api || typeof api.notifyOpenSettings !== 'function') return;
    try { api.notifyOpenSettings(); } catch (e) { /* ignore */ }
  }

  function anyOn(prefs) {
    prefs = normalize(prefs);
    for (var i = 0; i < CATS.length; i++) if (prefs[CATS[i].id]) return true;
    return false;
  }

  function statusText(st, prefs) {
    st = st || status();
    if (!st.supported) return 'Push notifications work in the Android app. These switches still save with your pilot.';
    if (!anyOn(prefs)) return 'All notification categories are off.';
    if (st.permission === 'granted' && st.enabled) return 'Notifications are allowed on this phone.';
    if (st.permission === 'denied' || st.enabled === false) {
      return 'Android has notifications turned off for Whoop Scout. Turn them on in system settings to receive these alerts.';
    }
    return 'Allow notifications when asked so these alerts can reach you.';
  }

  W.onNativeNotifyPermission = function () {
    try { if (typeof W.__wsPushRefresh === 'function') W.__wsPushRefresh(); } catch (e) { /* ignore */ }
  };

  W.WhoopPush = {
    cats: CATS,
    defaults: defaults,
    normalize: normalize,
    plan: plan,
    status: status,
    sync: sync,
    requestPermission: requestPermission,
    openSystemSettings: openSystemSettings,
    anyOn: anyOn,
    statusText: statusText,
    nextMidnight: nextMidnight,
    dayKey: dayKey
  };
})(window);
