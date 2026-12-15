/* Northeast Whoop Champs 2027 — event logic.
   Live: Mar 5 00:00–Mar 8 00:00 ET at The Craftsman Inn, trusted time only.
   Test: Settings → Test events (test builds only; inert when WS_CHANNEL=live).
   No raid music. Test raid HP uses nwc/test/... and never mixes with live nwc/raids/... */
// NWC-EVENT (REMOVE: whole file game-web/js/nwc.js, AFTER moving the KEEP-SLIM readers (speciesName, monSrc, isWebleedNum, cornerBadges, pills) and the Red/WeBleed drone art rules into game.js; see notes/nwc/CLEANUP.md)
(function () {
  const KEY = 'whoopscout.nwcTest';
  const INN = { lat: 43.02852, lon: -76.01872 };
  const LIVE_START = Date.parse('2027-03-05T00:00:00-05:00');
  const LIVE_END = Date.parse('2027-03-08T00:00:00-05:00');
  const SPECIES = [16, 26, 29, 101];
  const SKIN_OF = { 16: 'Propula', 26: 'Milliant', 29: 'Surge', 101: 'Bleedwing' };
  const CLOTHES_DROPS = [
    { key: 'top:nwc_jersey', name: 'weBLEED Jersey' },
    { key: 'hat:nwc_bucket', name: 'Champs Bucket Hat' },
    { key: 'eyewear:nwc_shades', name: 'Mascot Shades' },
    { key: 'shoe:crocs', name: 'Red Crocs' },
    { key: 'acc:foamFinger', name: 'Foam Finger' }
  ];
  const TEE_COLORS = ['#38BDF8', '#F8FAFC', '#FDE68A', '#FCA5A5', '#86EFAC', '#C4B5FD', '#0F172A', '#1E3A8A', '#7F1D1D'];
  const TEE_DEFAULT = '#38BDF8';
  const TIER_W = { red: 10, shiny: 2.3, redshiny: 0.78 }; // D.SPAWN_BALANCE.tiers common/uncommon/rare
  const TIER_SUM = TIER_W.red + TIER_W.shiny + TIER_W.redshiny; // 13.08
  const JOIN_M = 300, RING_M = 1000, ACC_SLACK_M = 40;
  const FIGHT_MS_LIVE = 25 * 60 * 1000, FIGHT_MS_TEST = 8 * 60 * 1000;
  const INTERVAL_LIVE_MS = 2 * 60 * 60 * 1000;

  let api = {};
  let raid = null; // { id, start, end, maxHp, hp, pilots, board, joined, revealed, mine }
  let raidTimer = null;
  let revealEl = null;

  function G() { return (window.WS_DATA && WS_DATA.NWC_EVENT) || {}; }
  function allowed() {
    if (api.testHooksAllowed) return !!api.testHooksAllowed();
    return (window.WS_CHANNEL || 'dev') !== 'live';
  }
  function readTest() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; }
  }
  function writeTest(o) {
    if (o) localStorage.setItem(KEY, JSON.stringify(o));
    else localStorage.removeItem(KEY);
  }
  function isTest() {
    if (hardOff()) return false;
    if (!allowed()) return false;
    const t = readTest();
    return !!(t && t.on);
  }
  function clockTrusted() {
    if (typeof api.clockTrusted === 'function') return !!api.clockTrusted();
    return true;
  }
  function now() { return (api.trustedNow ? api.trustedNow() : Date.now()); }

  // NWC-EVENT (HARD OFF SWITCH: NWC_EVENT.hardOff in data.js; true locks the event off everywhere. Default locked if the field is missing.)
  function hardOff() { return G().hardOff !== false; }
  function nwcOn() {
    if (hardOff()) return false;
    if (G().enabled === false) return false;
    if (isTest()) return true;
    if (!clockTrusted()) return false;
    const t = now();
    return t >= LIVE_START && t < LIVE_END;
  }

  function venue() {
    if (isTest()) {
      const t = readTest();
      if (t && Number.isFinite(+t.lat) && Number.isFinite(+t.lon)) return { lat: +t.lat, lon: +t.lon };
    }
    return { lat: INN.lat, lon: INN.lon };
  }

  function distM(a, b) {
    if (api.distM) return api.distM(a, b);
    if (!a || !b) return Infinity;
    const R = 6371000, toR = d => d * Math.PI / 180;
    const dLat = toR(b.lat - a.lat), dLon = toR(b.lon - a.lon);
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
  }
  function offsetLL(lat, lon, eastM, northM) {
    return { lat: lat + northM / 111320, lon: lon + eastM / (111320 * Math.cos(lat * Math.PI / 180)) };
  }
  function pos() { return api.getPos ? api.getPos() : null; }
  function accuracyM() {
    const p = pos();
    const a = p && Number(p.accuracy);
    return Number.isFinite(a) ? Math.min(80, Math.max(0, a)) : 0;
  }
  function distToVenue() {
    const p = pos(), v = venue();
    if (!p) return Infinity;
    return distM(p, v);
  }
  function inRing() { return nwcOn() && distToVenue() <= RING_M + accuracyM(); }
  function inRaidZone() { return nwcOn() && distToVenue() <= JOIN_M + ACC_SLACK_M + accuracyM(); }

  function etParts(t) {
    try {
      const dtf = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23', minute: '2-digit' });
      const o = {};
      for (const p of dtf.formatToParts(new Date(t))) o[p.type] = p.value;
      return { y: +o.year, mo: +o.month, d: +o.day, h: +o.hour, mi: +o.minute };
    } catch (e) {
      const d = new Date(t - 5 * 3600000);
      return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes() };
    }
  }

  function fightMs() { return isTest() ? FIGHT_MS_TEST : FIGHT_MS_LIVE; }

  function currentWindow(t) {
    t = t == null ? now() : t;
    if (!nwcOn()) return null;
    if (isTest()) {
      const st = readTest() || {};
      const iv = Math.max(60 * 1000, (Number(st.intervalMin) || 10) * 60 * 1000);
      if (st.forceAt && t >= st.forceAt && t < st.forceAt + fightMs()) {
        return { id: 'test-force-' + st.forceAt, start: st.forceAt, end: st.forceAt + fightMs(), test: true };
      }
      const start = Math.floor(t / iv) * iv;
      return { id: 'test-' + start, start, end: start + fightMs(), test: true };
    }
    if (t < LIVE_START || t >= LIVE_END) return null;
    const p = etParts(t);
    const evenH = p.h - (p.h % 2);
    // Reconstruct the even-hour start in ET as an ISO stamp (EST through Mar 7 2027).
    const pad = n => String(n).padStart(2, '0');
    const start = Date.parse(`${p.y}-${pad(p.mo)}-${pad(p.d)}T${pad(evenH)}:00:00-05:00`);
    if (!Number.isFinite(start)) return null;
    if (t < start || t >= start + FIGHT_MS_LIVE) return null; // between raids
    return { id: 'nwc-' + p.y + pad(p.mo) + pad(p.d) + 'T' + pad(evenH), start, end: start + FIGHT_MS_LIVE, test: false };
  }

  function nextWindow(t) {
    t = t == null ? now() : t;
    const cur = currentWindow(t);
    if (cur) return cur;
    if (isTest()) {
      const st = readTest() || {};
      const iv = Math.max(60 * 1000, (Number(st.intervalMin) || 10) * 60 * 1000);
      const start = Math.ceil((t + 1) / iv) * iv;
      return { id: 'test-' + start, start, end: start + fightMs(), test: true };
    }
    if (t >= LIVE_END) return null;
    let cand = t < LIVE_START ? LIVE_START : t;
    for (let i = 0; i < 40; i++) {
      const p = etParts(cand);
      const evenH = p.h % 2 === 0 && p.mi === 0 && (cand === t || cand === LIVE_START) ? p.h : p.h + (p.h % 2 === 0 ? 2 : 1);
      const pad = n => String(n).padStart(2, '0');
      let h = evenH, d = p.d, mo = p.mo, y = p.y;
      if (h >= 24) { h -= 24; d += 1; }
      const start = Date.parse(`${y}-${pad(mo)}-${pad(d)}T${pad(h % 24)}:00:00-05:00`);
      if (Number.isFinite(start) && start + FIGHT_MS_LIVE > t && start < LIVE_END) {
        return { id: 'nwc-' + y + pad(mo) + pad(d) + 'T' + pad(h % 24), start, end: start + FIGHT_MS_LIVE, test: false };
      }
      cand += 30 * 60 * 1000;
    }
    return null;
  }

  function dbPath(id) { return (isTest() ? 'nwc/test/raids/' : 'nwc/raids/') + id; }

  function scaledHp() {
    if (!isTest()) return false;
    const st = readTest();
    return !st || st.scaledHp !== false;
  }
  function quorumNeeded(t) {
    if (isTest()) return 1;
    const p = etParts(t == null ? now() : t);
    const night = p.h >= 20 || p.h < 6;
    return night ? 2 : 3;
  }
  function raidMaxHp(nPilots) {
    const n = Math.max(1, nPilots || 1);
    const hits = (scaledHp() ? 22 : 180) * Math.pow(n, 0.85);
    return Math.round(hits * 40);
  }

  // NWC-EVENT (KEEP-SLIM: speciesName, monSrc, isWebleedNum, cornerBadges, pills render earned WeBleed/Red drones; move into game.js, drop the nwcOn() gate)
  // evolved=true returns the evolved form's name from WS_EVOLUTIONS ("WeBleed Proculord" ...). Callers that omit it get the base name as before.
  function evoEntryOf(num) { const E = window.WS_EVOLUTIONS || {}; return E[Number(num)] || null; }
  function speciesName(num, nwcVariant, evolved) {
    const ev = evolved ? evoEntryOf(num) : null;
    if (ev && ev.name) {
      if (/^WeBleed /.test(ev.name)) return ev.name;
      if (Number(num) === 101 || (nwcVariant && SKIN_OF[num])) return 'WeBleed ' + ev.name;
      return ev.name;
    }
    if (Number(num) === 101) return 'Bleedwing';
    if (nwcVariant && SKIN_OF[num]) return 'WeBleed ' + SKIN_OF[num];
    return SKIN_OF[num] || '';
  }

  function monSrc(num, sex, shiny, evolved, xmas, d) {
    if (!nwcOn() && !(d && (d.nwcVariant || d.red || Number(num) === 101))) return null;
    const n = Number(num);
    const variant = !!(d && d.nwcVariant) || n === 101;
    if (!variant && n !== 101) return null;
    if (n !== 16 && n !== 26 && n !== 29 && n !== 101) return null;
    const pad = String(n).padStart(3, '0');
    const red = !!(d && d.red);
    const tag = red && shiny ? 'wbrs' : red ? 'wbr' : shiny ? 'wbs' : 'wb';
    // evolved WeBleed art lives in img/evo/NNN-wb*.webp (same tags as img/mon); only when the species has an evolution entry
    const folder = evolved && evoEntryOf(n) ? 'evo' : 'mon';
    return 'img/' + folder + '/' + pad + '-' + tag + '.webp';
  }

  function isWebleedNum(n) { n = Number(n); return n === 16 || n === 26 || n === 29 || n === 101; }

  function cornerBadges(d) {
    if (!d) return '';
    const red = !!d.red;
    const gold = !!d.golden && !red;
    const shiny = !!d.shiny;
    let h = '';
    if (shiny) h += `<span class="shiny-corner-logo${(red || gold) ? (red ? ' with-red' : ' with-golden') : ''}" title="Shiny">✦</span>`;
    if (red) h += `<span class="red-corner-logo" title="Red"><img src="img/nwc/badge-blood.webp" alt=""></span>`;
    else if (gold) h += `<span class="golden-corner-logo" title="Golden">★</span>`;
    return h;
  }
  function pills(d, cls) {
    cls = cls || '';
    let h = '';
    if (d && d.shiny) h += `<span class="shiny-pill ${cls}">✦ SHINY</span>`;
    if (d && d.red) h += `<span class="red-pill ${cls}">🩸 RED</span>`;
    else if (d && d.golden) h += `<span class="golden-pill ${cls}">★ GOLDEN</span>`;
    if (d && d.nwcVariant && Number(d.mon) !== 101) h += `<span class="nwc-pill ${cls}">weBLEED</span>`;
    if (d && d.preview) h += `<span class="nwc-pill nwc-preview-pill ${cls}">NWC TEST</span>`;
    return h;
  }

  // NWC-EVENT (REMOVE: event-zone shiny odds; Red/WeBleed drone wild spawns decorateSpawns/injectSpots follow)
  function shinyOdds(base) {
    if (!nwcOn()) return base;
    const d = distToVenue();
    const win = currentWindow();
    let odds = base;
    if (d <= JOIN_M + ACC_SLACK_M && win) odds = Math.min(odds, 256);
    else if (d <= RING_M) odds = Math.min(odds, 512);
    // streak already halved the base; cap at 1/128
    return Math.max(128, odds);
  }

  function hash32(s) {
    if (api.hash32) return api.hash32(s);
    let h = 2166136261 >>> 0;
    const str = String(s);
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  function decorateSpawns(out) {
    if (!nwcOn() || !Array.isArray(out)) return out;
    const v = venue();
    const seed = (window.WS_DATA && WS_DATA.WORLD_SEED) || 'ws';
    for (const sp of out) {
      if (!sp || !isWebleedNum(sp.mon) || Number(sp.mon) === 101) continue;
      if (distM(sp, v) > RING_M) continue;
      sp.nwcVariant = true;
      sp.species = speciesName(sp.mon, true);
      if (hash32(seed + '|' + sp.key + '|nwc-red') % 200 === 0) sp.red = true;
    }
    // Inject a ring of WeBleed drones (incl. Bleedwing) around the venue so the area feels populated.
    const here = pos() || v;
    const already = out.filter(s => s && s.nwcInject).length;
    if (already < 6 && distM(here, v) <= RING_M + 200) {
      const nAdd = 8;
      for (let i = 0; i < nAdd; i++) {
        const key = 'nwc-wild:' + Math.round(v.lat * 1e4) + ':' + Math.round(v.lon * 1e4) + ':' + i;
        if (out.some(s => s && s.key === key)) continue;
        if (api.save && api.save().cleared && api.save().cleared[key]) continue;
        const ang = (hash32(key + '|ang') / 0xFFFFFFFF) * Math.PI * 2;
        const rad = 60 + (hash32(key + '|rad') % 800);
        const pt = offsetLL(v.lat, v.lon, Math.cos(ang) * rad, Math.sin(ang) * rad);
        const mon = SPECIES[hash32(key + '|mon') % SPECIES.length];
        const red = hash32(key + '|nwc-red') % 200 === 0;
        const sex = hash32(key + '|sex') % 2 ? 'f' : 'm';
        const ivs = [hash32(key + '|iv0') % 16, hash32(key + '|iv1') % 16, hash32(key + '|iv2') % 16];
        out.push({
          key, lat: pt.lat, lon: pt.lon, mon, rarity: mon === 101 ? 'rare' : (mon === 29 ? 'epic' : (mon === 16 ? 'rare' : 'common')),
          species: speciesName(mon, true), nwcVariant: true, red, sex, ivs,
          lvlOff: (hash32(key + '|lv') % 3) - 1, seed: hash32(key), nwcInject: true,
          spawnContext: { timeOfDay: 'day', weather: 'clear', windy: false }
        });
      }
    }
    return out;
  }

  function injectSpots(list) {
    if (!nwcOn() || !Array.isArray(list)) return list;
    const v = venue();
    const gymId = 'nwc-gym';
    const shopId = 'nwc-shop';
    const shop = offsetLL(v.lat, v.lon, 35, 8);
    const gym = { id: gymId, kind: 'nwcgym', lat: v.lat, lon: v.lon, label: '???', nwc: true, tier: 5 };
    const sh = { id: shopId, kind: 'nwcshop', lat: shop.lat, lon: shop.lon, label: 'Champs Shop', nwc: true };
    const filtered = list.filter(s => s && s.id !== gymId && s.id !== shopId);
    filtered.push(gym, sh);
    // replace in place
    list.length = 0;
    for (const s of filtered) list.push(s);
    return list;
  }

  // NWC-EVENT (REMOVE: pop-up shop stock)
  const SHOP_KEYS = ['top:nwc_champs_tee', 'top:nwc_hoodie', 'hat:nwc_cap', 'acc:nwcSocks', 'acc:nwcSweatband'];
  function shopInventory() {
    const cat = (window.WS_DATA && WS_DATA.CLOTHES_CATALOG) || [];
    const fallback = {
      'top:nwc_champs_tee': { key: 'top:nwc_champs_tee', slot: 'top', id: 'nwc_champs_tee', cat: 'NWC', nwc: true, name: 'Champs Tee', price: 120, desc: 'Official Northeast Whoop Champs tee. Buy it to unlock a fabric color picker (navy print stays put; light print on dark fabrics). Default: Sky Blue.' },
      'top:nwc_hoodie': { key: 'top:nwc_hoodie', slot: 'top', id: 'nwc_hoodie', cat: 'NWC', nwc: true, name: 'WeBleed Hoodie', price: 220, desc: 'Navy pullover with the full weBLEEDfpv logo on the chest and a red hem.' },
      'hat:nwc_cap': { key: 'hat:nwc_cap', slot: 'hat', id: 'nwc_cap', cat: 'NWC', nwc: true, name: 'WeBleed Cap', price: 110, desc: 'Red snapback with a blood-drop mark on the front.' },
      'acc:nwcSocks': { key: 'acc:nwcSocks', slot: 'acc', id: 'nwcSocks', cat: 'NWC', nwc: true, name: 'WeBleed Socks', price: 70, desc: 'Red crew socks with a navy cuff and a small blood-drop mark.' },
      'acc:nwcSweatband': { key: 'acc:nwcSweatband', slot: 'acc', id: 'nwcSweatband', cat: 'NWC', nwc: true, name: 'WeBleed Sweatband', price: 55, desc: 'Red forehead sweatband with a blood-drop mark.' }
    };
    const items = SHOP_KEYS.map(k => cat.find(x => x.key === k) || fallback[k]);
    const stock = {};
    for (const it of items) stock[it.key] = 1;
    return { winId: 'nwc', nextInMs: 86400000, items, stock, profile: 'nwc', profileName: 'Northeast Whoop Champs Shop', merch: true, nwc: true };
  }

  // NWC-EVENT (REMOVE: test-event controls, Settings block and the nwcTest localStorage key)
  function startTestHere() {
    if (!allowed() || hardOff()) return false;
    const p = pos();
    if (!p || !Number.isFinite(p.lat)) {
      if (api.toast) api.toast('Turn on location first, then try again.', 'warn');
      return false;
    }
    const prev = readTest() || {};
    writeTest({
      on: true,
      lat: p.lat,
      lon: p.lon,
      intervalMin: prev.intervalMin || 10,
      scaledHp: prev.scaledHp !== false,
      startedAt: Date.now()
    });
    if (api.toast) api.toast('Northeast Whoop Champs test event on — reloading…', 'good', 'nwc-test');
    setTimeout(() => location.reload(), 450);
    return true;
  }
  function endTest() {
    if (!allowed()) return false;
    writeTest(null);
    if (api.toast) api.toast('Test event ended — reloading…', 'good', 'nwc-test');
    setTimeout(() => location.reload(), 450);
    return true;
  }
  function setIntervalMin(min) {
    if (!allowed()) return;
    const t = readTest() || { on: true };
    t.intervalMin = Math.max(1, Number(min) || 10);
    writeTest(t);
  }
  function setScaledHp(on) {
    if (!allowed()) return;
    const t = readTest() || { on: true };
    t.scaledHp = !!on;
    writeTest(t);
  }
  function spawnRaidNow() {
    if (!allowed() || !isTest()) {
      if (api.toast) api.toast('Start the test event first.', 'warn');
      return false;
    }
    clearGymCooldown();
    const t = readTest() || {};
    t.forceAt = Date.now();
    writeTest(t);
    if (api.toast) api.toast('Raid is up — tap the red gym.', 'good', 'nwc-test');
    if (api.refreshSpots) api.refreshSpots(true);
    return true;
  }

  function settingsHtml() {
    if (!allowed() || hardOff()) return '';
    const t = readTest() || {};
    const on = !!(t.on);
    return `<div class="nwc-test-block" id="st-nwc-block" style="margin-top:16px;padding-top:12px;border-top:1px dashed #CBD5E1;">
      <div style="font-size:13px;font-weight:900;">Northeast Whoop Champs (test)</div>
      <div class="muted" style="margin-top:4px;line-height:1.4;">Anchors the giant red gym, the pop-up shop, and the 1 km spawn ring at your current GPS. Rewards (WeBleed drones, event clothes, the event badge) are saved to your <b>real cloud save</b>, same as the holiday previews — they are tagged <b>NWC TEST</b> so you can tell them apart. Test raid HP uses a separate database path and never mixes with the real March 2027 event.</div>
      <button class="btn-primary" id="st-nwc-start" style="margin-top:10px;width:100%;" ${on ? 'disabled' : ''}>${on ? 'Test event is on' : 'Start test event here'}</button>
      <div class="row" style="margin-top:10px;align-items:center;">
        <div class="grow"><div style="font-size:12px;font-weight:800;">Raid interval</div><div class="muted">Spawn now, or every 10 minutes (live is every 2 hours).</div></div>
      </div>
      <div style="display:flex;gap:8px;margin-top:6px;">
        <button class="btn-ghost" id="st-nwc-now" ${on ? '' : 'disabled'}>Spawn raid now</button>
        <button class="btn-ghost" id="st-nwc-iv10" ${on ? '' : 'disabled'}>Every 10 min</button>
      </div>
      <div class="row" style="margin-top:12px;" id="st-nwc-hp-row">
        <div class="grow"><div style="font-size:13px;font-weight:900;">Scaled test HP</div><div class="muted">On: boss HP scales to the pilots and drones in the lobby, same as live. Off: the old fixed (very high) HP.</div></div>
        <button type="button" class="tg ${on && t.scaledHp !== false ? 'on' : ''}" id="st-nwc-hp" ${on ? '' : 'disabled'} aria-pressed="${on && t.scaledHp !== false ? 'true' : 'false'}"></button>
      </div>
      <div class="row" style="margin-top:12px;" id="st-nwc-bots-row">
        <div class="grow"><div style="font-size:13px;font-weight:900;">Test pilots in the lobby</div><div class="muted">Adds 3 bot pilots (average skill) so you can preview a team raid on one phone. Preview only.</div></div>
        <button type="button" class="tg ${on && t.bots ? 'on' : ''}" id="st-nwc-bots" ${on ? '' : 'disabled'} aria-pressed="${on && t.bots ? 'true' : 'false'}"></button>
      </div>
      <button class="btn-ghost" id="st-nwc-end" style="margin-top:10px;width:100%;color:#B91C1C;" ${on ? '' : 'disabled'}>End test event</button>
    </div>`;
  }
  function wireSettings(el) {
    if (!el || !allowed() || hardOff()) return;
    const start = el.querySelector('#st-nwc-start');
    const end = el.querySelector('#st-nwc-end');
    const nowBtn = el.querySelector('#st-nwc-now');
    const ivBtn = el.querySelector('#st-nwc-iv10');
    const hp = el.querySelector('#st-nwc-hp');
    if (start) start.onclick = () => startTestHere();
    if (end) end.onclick = () => endTest();
    if (nowBtn) nowBtn.onclick = () => spawnRaidNow();
    if (ivBtn) ivBtn.onclick = () => { setIntervalMin(10); if (api.toast) api.toast('Raids every 10 minutes.', 'good', 'nwc-test'); };
    const bots = el.querySelector('#st-nwc-bots');
    if (bots) bots.onclick = e => {
      const on = !e.currentTarget.classList.contains('on');
      previewParty(on ? 3 : 0);
      e.currentTarget.classList.toggle('on', on);
      e.currentTarget.setAttribute('aria-pressed', on ? 'true' : 'false');
    };
    if (hp) hp.onclick = e => {
      const on = !e.currentTarget.classList.contains('on');
      setScaledHp(on);
      e.currentTarget.classList.toggle('on', on);
      e.currentTarget.setAttribute('aria-pressed', on ? 'true' : 'false');
    };
  }

  // NWC-EVENT (REMOVE: raid sound effects, audio/nwc/*.flac)
  function playNwcSfx(name) {
    try {
      const save = api.getSave && api.getSave();
      if (save && save.settings && save.settings.sfx === false) return;
      const a = new Audio('audio/nwc/' + name + '.flac')   // lossless FLAC copies of the original WAVs (identical samples)
      const vol = (save && save.settings && save.settings.sfxVol != null) ? Number(save.settings.sfxVol) : 0.7;
      a.volume = Math.max(0, Math.min(1, vol));
      a.play().catch(() => {});
    } catch (e) { /* ignore */ }
  }

  // NWC-EVENT (REMOVE: KO scene, drop reveal, confetti and fireworks)
  const KO_SRC = 'img/nwc/webleedman-ko.webp';
  let koDecoded = null;
  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function preloadKoImage() {
    if (koDecoded) return koDecoded;
    koDecoded = new Promise(resolve => {
      const im = new Image();
      const done = () => {
        if (im.decode) im.decode().then(() => resolve(im)).catch(() => resolve(im));
        else resolve(im);
      };
      im.onload = done;
      im.onerror = () => resolve(im);
      im.src = KO_SRC;
    });
    return koDecoded;
  }
  function hideFightMan(root) {
    const man = root && root.querySelector && root.querySelector('#nwc-man');
    if (!man) return;
    man.classList.add('nwc-man-hidden');
    man.style.opacity = '0';
    man.style.visibility = 'hidden';
    man.style.pointerEvents = 'none';
  }
  function applyKoFit(img, host) {
    if (!img) return;
    const vw = Math.max(1, window.innerWidth || 360);
    const vh = Math.max(1, window.innerHeight || 640);
    const hostW = (host && host.clientWidth) || vw;
    const maxW = Math.max(1, Math.min(Math.round(hostW * 0.92), vw));
    const maxH = Math.max(1, Math.min(Math.round(vh * 0.72), vh));
    img.style.maxWidth = maxW + 'px';
    img.style.maxHeight = maxH + 'px';
    img.style.width = 'auto';
    img.style.height = 'auto';
    img.style.objectFit = 'contain';
    img.style.objectPosition = 'center';
    img.style.opacity = '0';
    img.style.visibility = 'hidden';
  }
  function fadeKoIn(img) {
    if (!img) return;
    img.classList.add('nwc-ko-ready');
    img.style.visibility = 'visible';
    if (reducedMotion()) { img.style.opacity = '1'; return; }
    img.style.opacity = '0';
    let shown = false;
    const show = () => { if (shown || !img) return; shown = true; img.style.opacity = '1'; };
    requestAnimationFrame(() => { requestAnimationFrame(show); });
    setTimeout(show, 80);
  }
  function dropRarityLabel(d) {
    if (!d) return '';
    if (d.red && d.shiny) return 'Red+Shiny Rare';
    if (d.shiny) return 'Shiny Uncommon';
    if (d.red) return 'Red Common';
    return '';
  }
  function playShinySparkleBurst(box) {
    if (!box || reducedMotion()) return;
    let cvs = box.querySelector('#nwc-reveal-fx');
    if (!cvs) {
      cvs = document.createElement('canvas');
      cvs.id = 'nwc-reveal-fx';
      cvs.className = 'nwc-reveal-fx';
      cvs.setAttribute('aria-hidden', 'true');
      box.appendChild(cvs);
    }
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const W = Math.max(1, box.clientWidth || 160);
    const H = Math.max(1, box.clientHeight || 160);
    cvs.width = Math.round(W * dpr);
    cvs.height = Math.round(H * dpr);
    cvs.style.width = W + 'px';
    cvs.style.height = H + 'px';
    const cx = cvs.getContext('2d');
    if (!cx) return;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const ox = W / 2, oy = H / 2, rad = Math.min(W, H) * 0.38;
    const t0 = performance.now();
    function star(x, y, r, a) {
      cx.save(); cx.translate(x, y); cx.rotate(a); cx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rr = i % 2 ? r * 0.28 : r;
        const an = i * Math.PI / 4;
        cx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr);
      }
      cx.closePath(); cx.fill(); cx.restore();
    }
    function frame(now) {
      const t = now - t0;
      cx.clearRect(0, 0, W, H);
      const rot = t / 1000 * Math.PI / 5;
      for (let i = 0; i < 16; i++) {
        const ti = t - (i % 8) * 24;
        if (ti < 0 || ti >= 460) continue;
        const sz = ti < 140 ? 1.2 * Math.min(1, ti / 140) : 1.2 * (1 - (ti - 140) / 320);
        const a = -Math.PI / 2 + i * (Math.PI / 8) + rot;
        const rOrb = rad + (i % 2 ? 16 : -4);
        cx.fillStyle = i % 2 ? '#FDE047' : '#FFFFFF';
        cx.shadowColor = 'rgba(251,191,36,0.75)';
        cx.shadowBlur = 8;
        star(ox + Math.cos(a) * rOrb, oy + Math.sin(a) * rOrb, (i % 2 ? 9 : 7) * Math.max(0, sz), rot);
      }
      if (t < 560) requestAnimationFrame(frame);
      else { cx.clearRect(0, 0, W, H); cx.shadowBlur = 0; }
    }
    requestAnimationFrame(frame);
  }
  function burstBloodDrops(box) {
    if (!box) return;
    const n = reducedMotion() ? 3 : 7;
    for (let i = 0; i < n; i++) {
      const d = document.createElement('span');
      d.className = 'nwc-blood-drop';
      const ang = (-90 + (i - (n - 1) / 2) * (140 / Math.max(1, n - 1))) * Math.PI / 180;
      const dist = 36 + (i % 3) * 10;
      d.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      d.style.setProperty('--dy', Math.sin(ang) * dist + 'px');
      d.style.animationDelay = (i * 18) + 'ms';
      box.appendChild(d);
      d.addEventListener('animationend', () => d.remove(), { once: true });
    }
  }
  function playDropShinyFx(box) {
    try {
      if (api.playSfx) api.playSfx('shiny');
      else if (window.WhoopSfx) window.WhoopSfx.play('shiny');
    } catch (e) { /* ignore */ }
    playShinySparkleBurst(box);
    if (api.attachShinyTwinkles) {
      try { api.attachShinyTwinkles(box, { around: true, max: reducedMotion() ? 3 : 6, every: reducedMotion() ? 700 : 380 }); }
      catch (e) { /* ignore */ }
    }
  }

  // NWC-EVENT (REMOVE: raid drop rolls, clothes drops, badge award; save.badges.nwc2027 awarding stops with the event but earned badges are KEEP)
  function originOf() { return isTest() ? 'NWC test preview' : 'Northeast Whoop Champs 2027'; }

  function rollDrop(rng) {
    const r = (rng || Math.random)();
    const mon = SPECIES[Math.floor((rng || Math.random)() * SPECIES.length)];
    const x = (rng || Math.random)() * TIER_SUM;
    let red = false, shiny = false;
    if (x < TIER_W.red) red = true;
    else if (x < TIER_W.red + TIER_W.shiny) shiny = true;
    else { red = true; shiny = true; }
    return { mon, red, shiny, nwcVariant: true };
  }

  function awardBadge(save) {
    save.badges = save.badges || {};
    if (!save.badges.nwc2027) {
      save.badges.nwc2027 = { at: Date.now(), test: isTest() };
      return true;
    }
    return false;
  }

  function awardClothes(save, key) {
    save.ownedClothes = save.ownedClothes || [];
    if (!save.ownedClothes.includes(key)) save.ownedClothes.push(key);
  }

  function pickUnusedDrop(save) {
    const owned = new Set(save.ownedClothes || []);
    const left = CLOTHES_DROPS.filter(c => !owned.has(c.key));
    const pool = left.length ? left : CLOTHES_DROPS;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // NWC-EVENT (REMOVE: raid net layer, localStorage whoopscout.nwcRaid.*, WhoopNative.nwcRaidGet/Set/Update bridge calls)
  // --- raid net: local first; Android RTDB bridge if present ---
  const net = {
    path: dbPath,
    async load(id) {
      if (window.WhoopNative && typeof WhoopNative.nwcRaidGet === 'function') {
        try { return await WhoopNative.nwcRaidGet(dbPath(id)); } catch (e) { return null; }
      }
      try { return JSON.parse(localStorage.getItem('whoopscout.nwcRaid.' + dbPath(id)) || 'null'); } catch (e) { return null; }
    },
    async save(id, state) {
      if (window.WhoopNative && typeof WhoopNative.nwcRaidSet === 'function') {
        try { await WhoopNative.nwcRaidSet(dbPath(id), state); return; } catch (e) { /* fall through */ }
      }
      try { localStorage.setItem('whoopscout.nwcRaid.' + dbPath(id), JSON.stringify(state)); } catch (e) { /* ignore */ }
    }
  };

  function uid() {
    const acc = api.account && api.account();
    return (acc && acc.uid) || 'pilot';
  }
  function pilotName() {
    return (api.pilotDisplayName && api.pilotDisplayName()) || 'Pilot';
  }

  // NWC-EVENT (REMOVE: 90 s lobby, 2:00 fight, HP scaling, 3-drone team tracker, real drone HP apply)
  // ---- pt691u: raid rounds. A pre-lobby (default 90 s) collects pilots, then everyone enters a timed arena fight
  // together. Boss HP is fixed when the lobby closes, from the roster (player count + each drone's damage output).
  // Everything that has to match across phones is derived from the shared raid state (roster, lobby end, seed), so the
  // boss's punches/kicks are identical on every phone without extra sync. Works solo/offline on localStorage today and
  // multiplayer once the RTDB bridge (WhoopNative.nwcRaidGet/Set/Update) exists — see notes/nwc-firebase-setup.md.
  const LOBBY_MS = 90 * 1000;
  const ROUND_MS = 120 * 1000;
  // Boss attack rhythm and drone damage (fractions of the hit drone's max HP; kicks ×1.2). Deaths are permanent for the
  // fight and the damage lands on the real drone's HP, the same as a normal battle (0 HP = Crashed until repaired).
  const BOSS = { ivMs: 2600, jitMs: 1000, nRate: 0.06, hitP: 0.65, lo: 0.07, hi: 0.14, kick: 1.2, firstMs: 1500, teamPress: 1.0 };
  const REENTRY_MIN_MS = 8000;   // re-entry needs at least this much fight clock left
  const FLY_IN_MS = 1500;        // a (re-)entry lands this long after it's written, so every phone has it before it counts
  // HP = (k + kTeam·(1 − 1/n)) · fightSeconds · Σ_i ref^(1−alpha) · dps_i^alpha, dps_i = atk_i · powMult(pow_i) · (1 + crit/2) · nomMult / cycleS
  // (atk = droneStats().dmg, pow = best usable move power; powMult is the same curve as game.js). alpha < 1: stronger
  // drones still clear faster, weaker ones aren't hopeless. ref = a pilot-level-20 average drone (atk 58, pow 80).
  const SCALE = { k: 0.81, kTeam: 0.04, alpha: 0.9, refAtk: 58, refPow: 80, nomMult: 0.75, cycleS: 2.6, crit: 0.08 };
  const MAX_FX = 24; // cap live particle/floater nodes in the arena

  function knob(name, dflt) {
    if (!allowed()) return dflt;
    const v = window[name];
    return (typeof v === 'number' && Number.isFinite(v)) ? Math.max(0, v) : dflt;
  }
  function lobbyMs() { return knob('__nwcLobbyMs', LOBBY_MS); }
  function roundMs() { return knob('__nwcRoundMs', ROUND_MS); }
  const powMult = pow => 0.4 + pow / 85; // game.js powMult: 50 → ~1.0×, 90 → ~1.46×
  // Same shape as game.js dmgCalc (±15% spread, 8% crit ×1.5) then the timing multiplier; WeBleedMan has no type/def.
  function hitDamage(atk, pow, tMult, rng) {
    rng = rng || Math.random;
    if (!(tMult > 0)) return 0;
    const crit = rng() < SCALE.crit;
    const raw = Math.max(1, atk) * powMult(pow || 50) * (0.85 + rng() * 0.3) * (crit ? 1.5 : 1);
    const base = Math.max(1, Math.round(raw));
    return tMult === 1 ? base : Math.max(1, Math.round(base * tMult));
  }
  function pilotDps(atk, pow) {
    return Math.max(1, atk || 1) * powMult(pow || 50) * (1 + SCALE.crit * 0.5) * SCALE.nomMult / SCALE.cycleS;
  }
  function roundMaxHp(roster, ms) {
    const list = Object.values(roster || {}).filter(Boolean);
    const n = Math.max(1, list.length);
    const ref = pilotDps(SCALE.refAtk, SCALE.refPow);
    let sum = 0;
    for (const p of list) sum += Math.pow(ref, 1 - SCALE.alpha) * Math.pow(pilotDps(p.atk, p.pow), SCALE.alpha);
    if (!list.length) sum = ref;
    const secs = (ms == null ? roundMs() : ms) / 1000;
    return Math.max(30, Math.round((SCALE.k + SCALE.kTeam * (1 - 1 / n)) * sum * secs));
  }
  function rngFrom(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Stable roster order (join time, then uid) → arena side: 0 = left of WeBleedMan, 1 = right.
  function rosterOrder(r) {
    const list = Object.keys((r && r.roster) || {}).map(k => Object.assign({ uid: k }, r.roster[k])).filter(p => p && p.uid);
    list.sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0) || (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0));
    const sideCount = [0, 0];
    return list.map((p, i) => { const side = i % 2; const slot = sideCount[side]++; return Object.assign(p, { side, slot, idx: i }); });
  }
  // Three-drone teams with permanent deaths (pt691u follow-up). The whole fight is a deterministic replay of the
  // shared raid state: boss swing times come from the round seed, targets from the seed + who is on the floor, and
  // each pilot's roster entry lists their team(s) with the time they flew in. Every phone replays the same fight.
  //   roster[uid].entries.eK = { at, team: [{ id, look, atk, pow, maxHp, hp0, moves }] }   (e0 = lobby team, e1+ = re-entries)
  // A boss hit takes frac × maxHp off the pilot's ACTIVE drone. At 0 it is dead for the rest of the fight and the next
  // living drone auto-switches in. No living drones = pilot is out (team fights: leave, repair, re-enter with a fresh 3).
  function entriesOf(rec) {
    const e = (rec && rec.entries) || {};
    return Object.keys(e).map(k => Object.assign({ key: k }, e[k]))
      .filter(x => x && Array.isArray(x.team) && x.team.length && Number.isFinite(x.at))
      .sort((a, b) => a.at - b.at || (a.key < b.key ? -1 : 1));
  }
  function rosterSig(r) {
    return rosterOrder(r).map(o => o.uid + '[' + entriesOf(o).map(e => e.key + '@' + e.at + ':' + e.team.map(s => s.id + '/' + s.hp0).join('.')).join(',') + ']').join('|');
  }
  function teamPressure(n) {
    const rate = k => (k <= 1 ? 1 : BOSS.hitP + Math.pow(1 - BOSS.hitP, k) / k);
    if (n <= 1) return 1;
    const perPilot = 0.5 * rate(n / 2) * (1 + BOSS.nRate * (n - 1)); // hits per swing-slot on one pilot vs solo's 0.75
    return Math.min(3, BOSS.teamPress * 0.75 / perPilot);
  }
  function teamTracker(r, rid) {
    const order = rosterOrder(r);
    const n = Math.max(1, order.length);
    const tRng = rngFrom(hash32(String(rid || r.rid || '') + ':' + (r.n || 1) + ':t'));
    const pRng = rngFrom(hash32(String(rid || r.rid || '') + ':' + (r.n || 1) + ':p'));
    const iv = BOSS.ivMs / (1 + BOSS.nRate * (n - 1));
    const jit = BOSS.jitMs / (1 + BOSS.nRate * (n - 1));
    // Team fights: more pilots split his swings, so each hit is scaled to keep every pilot under teamPress × solo pressure.
    const mult = (knob('__nwcBossDmgMult', 1) || 1) * teamPressure(n);
    const P = {};
    order.forEach(o => { P[o.uid] = { uid: o.uid, side: o.side, name: o.name, bot: !!o.bot, entryKey: null, slots: [], active: -1, out: false, present: false, outAt: 0, everIn: false, entries: 0 }; });
    const done = new Set();
    let nextAtk = r.fightStart + BOSS.firstMs;
    let lastT = r.fightStart;
    const attacks = [];
    function enterDue(t, onEvent) {
      for (const o of order) {
        for (const e of entriesOf(r.roster[o.uid])) {
          const k = o.uid + '/' + e.key;
          if (done.has(k) || e.at > t) continue;
          done.add(k);
          const p = P[o.uid];
          if (p.present && !p.out && p.entryKey) continue; // still fighting: a stray re-entry is ignored
          p.entryKey = e.key; p.entries++;
          p.slots = e.team.map(s => {
            const mx = Math.max(1, Number(s.maxHp) || 1);
            const hp = Math.max(0, Math.min(1, (Number(s.hp0 == null ? mx : s.hp0) || 0) / mx));
            return { id: s.id, hp, dead: hp <= 0, maxHp: mx, look: s.look, atk: s.atk, pow: s.pow, moves: s.moves };
          });
          p.active = p.slots.findIndex(s => !s.dead);
          p.out = p.active < 0; p.present = true; p.everIn = true;
          if (onEvent) onEvent({ type: 'enter', t: Math.max(e.at, r.fightStart), uid: o.uid, key: e.key });
        }
      }
    }
    function swing(t, onEvent) {
      const live = order.filter(o => P[o.uid].present && !P[o.uid].out);
      const nL = live.filter(o => o.side === 0).length;
      const side = pRng() < (nL + 0.5) / (live.length + 1) ? 0 : 1;
      const move = pRng() < 0.5 ? 'punch' : 'kick';
      const pool = live.filter(o => o.side === side);
      const targets = [];
      for (const o of pool) if (pRng() < BOSS.hitP) targets.push(o.uid);
      if (!targets.length && pool.length) targets.push(pool[Math.floor(pRng() * pool.length)].uid);
      const hits = [];
      for (const u of targets) {
        const p = P[u];
        const frac = (BOSS.lo + pRng() * (BOSS.hi - BOSS.lo)) * (move === 'kick' ? BOSS.kick : 1) * mult;
        const s = p.slots[p.active];
        if (!s) continue;
        s.hp = Math.max(0, s.hp - frac);
        const h = { uid: u, entry: p.entryKey, slot: p.active, id: s.id, maxHp: s.maxHp, frac, ko: false, switchedTo: -1, out: false };
        if (s.hp <= 0) {
          s.dead = true; h.ko = true;
          const nx = p.slots.findIndex(x => !x.dead);
          if (nx < 0) { p.out = true; p.outAt = t; p.active = -1; h.out = true; } else { p.active = nx; h.switchedTo = nx; }
        }
        hits.push(h);
      }
      const a = { t, side, move, hits };
      attacks.push(a);
      if (onEvent) onEvent({ type: 'attack', t, attack: a });
    }
    function advance(t, onEvent) {
      t = Math.min(t, r.fightEnd);
      while (nextAtk <= t) {
        enterDue(nextAtk, onEvent);
        swing(Math.round(nextAtk), onEvent);
        nextAtk += iv + tRng() * jit;
      }
      enterDue(t, onEvent);
      lastT = Math.max(lastT, t);
      return P;
    }
    // Wipe: nobody on the floor has a living drone and nobody is due to fly back in.
    function wiped(t) {
      const ins = order.filter(o => P[o.uid].everIn);
      if (!ins.length) return false;
      if (ins.some(o => P[o.uid].present && !P[o.uid].out)) return false;
      return !order.some(o => entriesOf(r.roster[o.uid]).some(e => !done.has(o.uid + '/' + e.key) && e.at > t));
    }
    return { P, advance, wiped, attacks, get lastT() { return lastT; } };
  }
  function teamPower(team) {
    const list = (team || []).filter(s => s && (s.hp0 == null || s.hp0 > 0));
    if (!list.length) return { atk: 22, pow: 50 };
    return { atk: Math.round(list.reduce((a, s) => a + (s.atk || 22), 0) / list.length), pow: Math.round(list.reduce((a, s) => a + (s.pow || 50), 0) / list.length) };
  }

  function setPath(obj, rel, value) {
    const parts = String(rel).split('/').filter(Boolean);
    let o = obj;
    for (let k = 0; k < parts.length - 1; k++) { if (!o[parts[k]] || typeof o[parts[k]] !== 'object') o[parts[k]] = {}; o = o[parts[k]]; }
    if (value == null) delete o[parts[parts.length - 1]];
    else o[parts[parts.length - 1]] = value;
  }
  // Per-field writes so phones never overwrite each other's damage once the RTDB bridge exists.
  async function netPatch(id, rel, value) {
    if (window.WhoopNative && typeof WhoopNative.nwcRaidUpdate === 'function') {
      try { await WhoopNative.nwcRaidUpdate(dbPath(id), rel, value); return; } catch (e) { /* fall through */ }
    }
    if (window.WhoopNative && typeof WhoopNative.nwcRaidSet === 'function') {
      const st = (await net.load(id)) || {};
      setPath(st, rel, value);
      await net.save(id, st);
      return;
    }
    // Local (solo/offline): read-modify-write in one synchronous step so overlapping patches can't drop each other.
    const k = 'whoopscout.nwcRaid.' + dbPath(id);
    let st = null;
    try { st = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { st = null; }
    st = st || {};
    setPath(st, rel, value);
    try { localStorage.setItem(k, JSON.stringify(st)); } catch (e) { /* ignore */ }
  }

  function ensureRaidState(win, nGuess) {
    const maxHp = raidMaxHp(nGuess || 1);
    return {
      id: win.id, start: win.start, end: win.end, maxHp, hp: maxHp,
      pilots: {}, board: [], cleared: false, path: dbPath(win.id)
    };
  }

  function roundPhase(r, t) {
    if (!r) return 'none';
    if (r.result) return r.result;
    if (t < r.lobbyEnd) return 'lobby';
    if (t < r.fightEnd) return 'fight';
    return 'over';
  }
  // Open a new lobby when there is none, or the last round ended without a clear.
  async function ensureRound(win) {
    let st = await net.load(win.id);
    if (!st || st.id !== win.id) { st = ensureRaidState(win, 1); await net.save(win.id, st); }
    const t = now();
    const r = st.round;
    const ph = roundPhase(r, t);
    if (!st.cleared && (ph === 'none' || ph === 'lost' || ph === 'over')) {
      const lob = lobbyMs();
      const nr = { n: ((r && r.n) || 0) + 1, rid: win.id, lobbyStart: t, lobbyEnd: t + lob, fightStart: t + lob, fightEnd: t + lob + roundMs(), roster: {}, dmg: {}, maxHp: 0, result: null };
      await netPatch(win.id, 'round', nr);
      st = await net.load(win.id);
    }
    return st;
  }
  function roundHp(r) {
    if (!r || !r.maxHp) return { hp: 0, maxHp: 0 };
    let dealt = 0;
    for (const k in (r.dmg || {})) dealt += Math.max(0, Number(r.dmg[k]) || 0);
    return { hp: Math.max(0, r.maxHp - dealt), maxHp: r.maxHp, dealt };
  }
  function fightMaxHp(r) {
    if (isTest() && !scaledHp()) return raidMaxHp(Object.keys(r.roster || {}).length); // test "Scaled test HP" off: old fixed HP
    return roundMaxHp(r.roster, r.fightEnd - r.fightStart);
  }
  // Legacy fields (pilots/board/hp/maxHp) stay filled so the totals screen and older readers keep working.
  function syncLegacy(st) {
    const r = st && st.round;
    if (!r) return st;
    const h = roundHp(r);
    if (h.maxHp) { st.maxHp = h.maxHp; st.hp = h.hp; }
    st.pilots = {};
    for (const o of rosterOrder(r)) st.pilots[o.uid] = { name: o.name, dmg: Math.round(Number((r.dmg || {})[o.uid]) || 0), bot: !!o.bot };
    st.board = Object.keys(st.pilots).map(k => ({ uid: k, name: st.pilots[k].name, dmg: st.pilots[k].dmg })).sort((a, b) => b.dmg - a.dmg);
    return st;
  }

  function gymId() { return 'nwc-gym'; }
  function gymCoolingMs() {
    const save = api.getSave && api.getSave();
    if (!save) return 0;
    const until = (save.gymCooldowns && save.gymCooldowns[gymId()]) || 0;
    return Math.max(0, until - now());
  }
  function nextSlotAfter(win) {
    const t = (win && win.end) ? win.end : now();
    if (isTest()) {
      const st = readTest() || {};
      const iv = Math.max(60 * 1000, (Number(st.intervalMin) || 10) * 60 * 1000);
      // Next interval bucket after this window — not the window we just cleared.
      const start = Math.ceil((t + 1) / iv) * iv;
      return start;
    }
    if (win && Number.isFinite(win.start)) return win.start + INTERVAL_LIVE_MS;
    const nx = nextWindow(t);
    return nx ? nx.start : t;
  }
  function setGymCooldown(win) {
    const save = api.getSave && api.getSave();
    if (!save) return 0;
    save.gymCooldowns = save.gymCooldowns || {};
    const until = nextSlotAfter(win);
    save.gymCooldowns[gymId()] = until;
    if (api.persist) api.persist();
    if (api.refreshSpots) api.refreshSpots(true);
    else if (api.updateGymMarkerPills) api.updateGymMarkerPills();
    return until;
  }
  function clearGymCooldown() {
    const save = api.getSave && api.getSave();
    if (!save || !save.gymCooldowns) return;
    if (save.gymCooldowns[gymId()]) {
      delete save.gymCooldowns[gymId()];
      if (api.persist) api.persist();
    }
  }

  function raidHost(el) {
    if (!el) return null;
    if (el.classList && el.classList.contains('gscreen')) return el;
    const gs = el.querySelector && el.querySelector('.gscreen');
    return gs || el;
  }
  function fillRaid(el, html) {
    const host = raidHost(el) || el;
    if (!host) return null;
    host.innerHTML = html;
    return host;
  }
  function bindButton(root, sel, fn) {
    const b = root && root.querySelector && root.querySelector(sel);
    if (!b) return;
    const go = ev => {
      if (ev) { ev.preventDefault(); ev.stopPropagation(); }
      if (b.dataset.armed === 'done') return;
      b.dataset.armed = 'done';
      fn();
    };
    b.addEventListener('click', go);
    b.addEventListener('pointerup', e => {
      if (e.button === 0 || e.pointerType === 'touch' || e.pointerType === 'pen') go(e);
    });
  }

  const NWC_TIMING = { w: 280, h: 150, cx: 140, cy: 75, rT: 22, rM: 24 };

  function clampNum(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  // Size the weave stage to the raid width so the HIT target stays on-screen
  // on narrow phones (360–412px CSS viewports), then scale the pattern to fit.
  function nwcTimingConfig(root) {
    const width = Math.max(200, (root && root.clientWidth) || 360);
    const w = Math.max(200, Math.min(280, width - 32));
    const scale = w / 280;
    const h = Math.max(120, Math.round(150 * Math.max(0.8, scale)));
    return {
      w, h,
      cx: w / 2,
      cy: h / 2,
      rT: Math.max(18, Math.round(22 * Math.max(0.85, scale))),
      rM: Math.max(20, Math.round(24 * Math.max(0.85, scale))),
      scale
    };
  }

  function openNwcTiming(el, mv, onLock) {
    const raid = (el && el.querySelector && el.querySelector('.nwc-raid')) || el;
    let host = el && el.querySelector && el.querySelector('#nwc-timing-host');
    if (!host && raid && raid.appendChild) {
      host = document.createElement('div');
      host.id = 'nwc-timing-host';
      host.className = 'nwc-timing-host';
      raid.appendChild(host);
    }
    if (!host) host = (el && el.querySelector && el.querySelector('.nwc-raid-stage')) || raidHost(el);
    if (!host) { onLock({ tier: 'full', mult: 1, label: 'FULL HIT!', overlap: 1 }); return; }
    const prev = el.querySelector('#nwc-timing');
    if (prev) prev.remove();
    const cfg = nwcTimingConfig(raid || host);
    const base = (api.timingPatternForMove && api.timingPatternForMove(mv)) || { tier: 'weave', speed: 3.55, rx: 104, ry: 42, kind: 'weave' };
    // Harder than the usual Pro Weave: faster, and the HIT target drifts — but stays inside the stage.
    const maxRx = Math.max(40, cfg.w / 2 - cfg.rM - 6);
    const maxRy = Math.max(20, cfg.h / 2 - cfg.rM - 6);
    const pat = Object.assign({}, base, {
      speed: Math.max(base.speed || 3.55, 4.15),
      rx: Math.min((base.rx || 96) * cfg.scale, maxRx),
      ry: Math.min((base.ry || 40) * cfg.scale, maxRy),
      kind: 'weave'
    });
    const posAt = api.timingPosAt || function (p, t, c) {
      const ph = t * p.speed, wph = ph + 0.9;
      const dx = Math.sin(wph) * p.rx * 0.74 + Math.sin(2 * wph) * p.rx * 0.26;
      const dy = Math.sin(2 * wph) * p.ry * 0.68 + Math.sin(3 * wph) * p.ry * 0.32;
      return { x: c.cx + dx, y: c.cy + dy };
    };
    const evalOv = api.evalTimingOverlap || function (dist, rT, rM) {
      if (dist > rT + rM) return { tier: 'miss', mult: 0, label: 'MISS!', overlap: 0 };
      if (dist < 6) return { tier: 'perfect', mult: 1.5, label: 'PERFECT!', overlap: 1 };
      if (dist < rT) return { tier: 'full', mult: 1, label: 'FULL HIT!', overlap: 0.7 };
      return { tier: 'half', mult: 0.5, label: 'HALF HIT!', overlap: 0.3 };
    };
    const ov = document.createElement('div');
    ov.className = 'f2-timing nwc-timing';
    ov.id = 'nwc-timing';
    ov.innerHTML = `<div class="f2-timing-stage" style="width:${cfg.w}px;height:${cfg.h}px;">
      <div class="f2-timing-target" id="nwc-timing-target" style="left:${cfg.cx}px;top:${cfg.cy}px;width:${cfg.rT * 2}px;height:${cfg.rT * 2}px;">HIT</div>
      <div class="f2-timing-mover" id="nwc-timing-mover" style="left:${cfg.cx + pat.rx}px;top:${cfg.cy}px;width:${cfg.rM * 2}px;height:${cfg.rM * 2}px;"></div>
    </div>
    <div class="f2-timing-foot" id="nwc-timing-foot">Tap when the rings overlap</div>`;
    host.appendChild(ov);
    const mover = ov.querySelector('#nwc-timing-mover');
    const target = ov.querySelector('#nwc-timing-target');
    const foot = ov.querySelector('#nwc-timing-foot');
    let raf = 0, locked = false, curPos = posAt(pat, 0, cfg);
    let tgt = { x: cfg.cx, y: cfg.cy };
    const clampX = (x, r) => clampNum(x, r + 2, cfg.w - r - 2);
    const clampY = (y, r) => clampNum(y, r + 2, cfg.h - r - 2);
    const driftX = Math.min(28 * cfg.scale, maxRx * 0.4);
    const driftY = Math.min(16 * cfg.scale, maxRy * 0.45);
    const t0 = performance.now();
    const tick = ts => {
      if (locked || !ov.isConnected) return;
      const tSec = (ts - t0) / 1000;
      const raw = posAt(pat, tSec, cfg);
      curPos = { x: clampX(raw.x, cfg.rM), y: clampY(raw.y, cfg.rM) };
      // Drifting HIT target — clamped so the whole ring stays in the stage.
      tgt = {
        x: clampX(cfg.cx + Math.sin(tSec * 1.35) * driftX, cfg.rT),
        y: clampY(cfg.cy + Math.cos(tSec * 1.7) * driftY, cfg.rT)
      };
      mover.style.left = curPos.x.toFixed(1) + 'px';
      mover.style.top = curPos.y.toFixed(1) + 'px';
      target.style.left = tgt.x.toFixed(1) + 'px';
      target.style.top = tgt.y.toFixed(1) + 'px';
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    host.classList.add('is-on');
    const lockTap = ev => {
      if (ev) ev.stopPropagation();
      if (locked) return;
      locked = true;
      if (raf) cancelAnimationFrame(raf);
      const dist = Math.hypot(curPos.x - tgt.x, curPos.y - tgt.y);
      const res = evalOv(dist, cfg.rT, cfg.rM);
      const pct = Math.round((res.overlap || 0) * 100);
      mover.classList.add(res.tier);
      foot.className = 'f2-timing-foot ' + res.tier;
      foot.textContent = res.tier === 'miss' ? 'MISS!' : `${res.label} (${pct}%)`;
      setTimeout(() => {
        if (ov && ov.remove) ov.remove();
        host.classList.remove('is-on');
        onLock(res);
      }, 360);
    };
    ov.addEventListener('pointerdown', lockTap);
    ov.addEventListener('click', lockTap);
    host.addEventListener('pointerdown', lockTap);
    host.addEventListener('click', lockTap);
    // Test hook: dispatch CustomEvent('nwc-test-lock', { detail: { snap: true } }) to land a hit.
    ov.addEventListener('nwc-test-lock', ev => {
      const d = (ev && ev.detail) || {};
      if (d.snap) { curPos = { x: tgt.x, y: tgt.y }; }
      lockTap();
    });
  }

  // NWC-EVENT (REMOVE: gym tap, reveal, respawn timer)
  function openGym() {
    if (!nwcOn()) return;
    if (gymCoolingMs() > 0) {
      showRespawn();
      return;
    }
    if (!inRaidZone()) {
      if (api.toast) api.toast('Walk closer to the gym to join the raid. (Distance cheats are ignored here.)', 'warn');
      return;
    }
    const win = currentWindow();
    if (!win) {
      const nx = nextWindow();
      const ms = nx ? nx.start - now() : 0;
      const m = Math.max(1, Math.ceil(ms / 60000));
      if (api.toast) api.toast(nx ? `Next raid in ${m} min. Use “Spawn raid now” in Test events for a test.` : 'No raid right now.', 'warn');
      return;
    }
    settleLast();
    startReveal(win);
  }

  function showRespawn() {
    const left = gymCoolingMs();
    const fmt = api.formatCooldownPill || function (ms) {
      const t = Math.max(0, Math.ceil(ms / 1000));
      const m = Math.floor(t / 60), s = t % 60;
      return m > 0 ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`;
    };
    const html = `<div class="nwc-respawn" id="nwc-respawn">
      <img class="nwc-respawn-man" src="img/locations/gym_nwc.webp" alt="">
      <div class="card gym-respawn-card" id="gym-respawn-card">
        <div class="gym-respawn-label">New Raid Approaching In:</div>
        <div class="gym-respawn-timer" id="gym-respawn-timer">${esc(fmt(left))}</div>
      </div>
      <button class="btn-ghost" id="nwc-respawn-back">Back to map</button>
    </div>`;
    if (!api.openLayer) return;
    const layer = api.openLayer(html, { bags: false });
    const tick = () => {
      // Audit fix: closed with Android Back -> stop, so it can't later close whatever screen is on top.
      if (!layer.isConnected) { clearInterval(id); return; }
      const tEl = layer.querySelector('#gym-respawn-timer');
      const ms = gymCoolingMs();
      if (tEl) tEl.textContent = fmt(ms);
      if (ms <= 0) {
        clearInterval(id);
        if (api.closeTop) api.closeTop();
        if (api.toast) api.toast('The raid is back up — tap the red gym.', 'good', 'nwc-raid');
      }
    };
    const id = setInterval(tick, 250);
    bindButton(layer, '#nwc-respawn-back', () => {
      clearInterval(id);
      if (api.closeTop) api.closeTop();
    });
  }

  function startReveal(win) {
    if (hardOff()) return;
    if (revealEl) return;
    const el = document.createElement('div');
    el.id = 'nwc-reveal';
    el.innerHTML = `<div class="nwc-reveal-bg"></div>
      <img class="nwc-reveal-man" src="img/nwc/webleedman-shout.webp" alt="">
      <div class="nwc-reveal-title">WE BLEED</div>
      <div class="nwc-reveal-sub">Northeast Whoop Champs</div>`;
    document.body.appendChild(el);
    revealEl = el;
    playNwcSfx('intro');
    setTimeout(() => playNwcSfx('catchphrase'), 400);
    const go = () => {
      if (!revealEl) return;
      revealEl.remove();
      revealEl = null;
      openRaid(win);
    };
    el.addEventListener('click', go);
    setTimeout(go, 2200);
  }

  // NWC-EVENT (REMOVE: test bots, skill model and the arena/lobby/team UI; sim_nwc_raid.js reads NWC.model)
  // Pilot skill model shared by the test-preview bots and tools/shotkit/sim_nwc_raid.js.
  // p = [perfect, full, half] (rest = miss) on the hard WeBleedMan weave; cycle = seconds per attack incl. animations.
  const SKILL = {
    weak: { p: [0.05, 0.35, 0.30], cycle: 3.1 },
    avg: { p: [0.12, 0.43, 0.25], cycle: 2.6 },
    strong: { p: [0.22, 0.50, 0.18], cycle: 2.2 }
  };
  function sampleTiming(rng, skill) {
    const s = SKILL[skill] || SKILL.avg;
    const x = rng();
    if (x < s.p[0]) return 1.5;
    if (x < s.p[0] + s.p[1]) return 1;
    if (x < s.p[0] + s.p[1] + s.p[2]) return 0.5;
    return 0;
  }
  function sampleCycleMs(rng, skill) {
    const s = SKILL[skill] || SKILL.avg;
    return s.cycle * 1000 * (0.75 + rng() * 0.5);
  }

  function usableMoves(drone) {
    const all = (api.movesFor && api.movesFor(drone)) || [];
    const dmg = all.filter(m => m && m.pow > 0 && !m.locked);
    return dmg.length ? dmg : [{ name: 'Throttle Punch', short: 'Punch', pow: 50 }, { name: 'Power Loop', short: 'Loop', pow: 90 }];
  }
  function droneLook(d) {
    const o = {};
    ['mon', 'sex', 'shiny', 'evolved', 'red', 'nwcVariant', 'golden', 'xmasVariant', 'colors', 'traits', 'name', 'species'].forEach(k => { if (d && d[k] != null) o[k] = d[k]; });
    return o;
  }
  function miniArt(look, size) {
    try { return (api.droneArt && look) ? api.droneArt(look, size) : ''; } catch (e) { return ''; }
  }
  function lookName(look) {
    const d = look || {};
    const sp = d.mon ? (window.WS_MONSTERS || []).find(m => m && m.num === d.mon) : null;
    return d.name || d.species || (sp && sp.name) || 'Drone';
  }

  // ---- three-drone teams ----
  // A drone can fly in the raid when it has HP left (not Crashed) and isn't sitting in a pending trade.
  function droneHpNow(d) {
    const s = api.droneStats && api.droneStats(d);
    return s ? { hp: s.hp, maxHp: s.maxHp, dmg: s.dmg } : { hp: Number(d && d.hp) || 0, maxHp: 100, dmg: 22 };
  }
  function raidReady(d) {
    if (!d || !d.id) return false;
    if (api.isDronePendingTrade && api.isDronePendingTrade(d)) return false;
    return droneHpNow(d).hp > 0;
  }
  function slotOf(d) {
    const s = droneHpNow(d);
    const moves = usableMoves(d).slice(0, 4).map(m => ({ name: m.name, short: m.short || m.name, pow: m.pow || 50 }));
    return { id: d.id, look: droneLook(d), atk: s.dmg || 22, pow: Math.max(...moves.map(m => m.pow || 50)), maxHp: s.maxHp || 100, hp0: s.hp, moves };
  }
  function slotScore(s) { return pilotDps(s.atk, s.pow) * (0.5 + 0.5 * s.hp0 / Math.max(1, s.maxHp)); }
  function readyDrones() {
    const save = api.getSave && api.getSave();
    return ((save && save.drones) || []).filter(raidReady);
  }
  // Pre-pick: the 3 strongest ready drones (damage output, a little weight on current HP).
  function defaultPick() {
    return readyDrones().map(d => ({ d, s: slotOf(d) })).sort((a, b) => slotScore(b.s) - slotScore(a.s)).slice(0, 3).map(x => x.d.id);
  }
  function teamFromPick(ids) {
    const save = api.getSave && api.getSave();
    const list = (save && save.drones) || [];
    return (ids || []).map(id => list.find(d => d && d.id === id)).filter(raidReady).slice(0, 3).map(slotOf);
  }

  // Real drone HP: raid hits land on the drone in your bag exactly like a normal battle (0 HP = Crashed until repaired).
  // Damage is applied as it happens (delta per entry/drone, so a drone repaired while you're out keeps its repair) and
  // settled again from the shared replay when you come back after closing the app mid-fight.
  function applyRealHp(R, tr, r) {
    const save = api.getSave && api.getSave();
    if (!save || !tr || !R) return;
    const key = R.win.id + '#' + r.n;
    if (!save.nwcRaidLast || save.nwcRaidLast.key !== key) save.nwcRaidLast = { key, wid: R.win.id, n: r.n, uid: R.me, applied: {}, ko: {}, settled: false };
    const L = save.nwcRaidLast;
    const mine = entriesOf((r.roster || {})[R.me]);
    const slotMax = {};
    for (const e of mine) for (const s of e.team) slotMax[e.key + '/' + s.id] = Math.max(1, Number(s.maxHp) || 1);
    const taken = {}, ko = {};
    for (const a of tr.attacks) {
      for (const h of a.hits) {
        if (h.uid !== R.me) continue;
        const k = (h.entry || '') + '/' + h.id;
        taken[k] = (taken[k] || 0) + h.frac * (slotMax[k] || 100);
        if (h.ko) ko[k] = true;
      }
    }
    let changed = false;
    for (const k of Object.keys(taken)) {
      const id = k.slice(k.indexOf('/') + 1);
      const d = (save.drones || []).find(x => x && x.id === id);
      const done = L.applied[k] || 0;
      const want = Math.round(taken[k]);
      if (d && want > done) {
        const cur = droneHpNow(d);
        d.hp = Math.max(0, Math.min(cur.maxHp, cur.hp - (want - done)));
        changed = true;
      }
      if (want > done) L.applied[k] = want;
      if (ko[k] && !L.ko[k]) {
        L.ko[k] = true;
        if (d) { d.hp = 0; changed = true; }
      }
    }
    if (changed) {
      if (api.persist) api.persist();
      if (api.refreshDroneViews) try { api.refreshDroneViews(); } catch (e) { /* ignore */ }
    }
  }
  function trackerFor(r, rid) {
    const tr = teamTracker(r, rid);
    return tr;
  }
  function fightEndT(r) { return Math.min(r.fightEnd, Number(r.wonAt) || Infinity); }
  // Closed the app mid-fight? Replay the finished round once and bring the bag up to date.
  async function settleLast() {
    const save = api.getSave && api.getSave();
    const L = save && save.nwcRaidLast;
    if (!L || L.settled || (raid && raid.win && raid.win.id === L.wid)) return;
    let st = null;
    try { st = await net.load(L.wid); } catch (e) { st = null; }
    const r = st && st.round;
    const t = now();
    if (!r || r.n !== L.n) { if (!r || (r.n || 0) > L.n) { L.settled = true; if (api.persist) api.persist(); } return; }
    if (!r.result && t < r.fightEnd) return; // still running — the arena settles it live when you come back
    const tr = trackerFor(r, L.wid);
    tr.advance(fightEndT(r));
    applyRealHp({ win: { id: L.wid }, me: L.uid }, tr, r);
    save.nwcRaidLast.settled = true;
    if (api.persist) api.persist();
  }

  // Test preview only: fill the lobby with bot pilots that fight with the average skill model (never on live).
  function previewParty(n) {
    if (!allowed() || !isTest()) return false;
    const t = readTest() || { on: true };
    t.bots = Math.max(0, Math.min(7, Number(n) || 0));
    writeTest(t);
    return true;
  }
  function botTeam(me, i, tag, rec) {
    const mons = (window.WS_MONSTERS || []).filter(m => m && m.num && m.num <= 100 && m.rarity !== 'mythic');
    const base = (rec && rec.atk) || 58, mx = (rec && rec.maxHp) || 250;
    return [0, 1, 2].map(j => {
      const sp = mons.length ? mons[(hash32(me + ':' + i + ':' + j) % mons.length)] : null;
      const f = 0.8 + ((hash32('atk' + i + ':' + j) % 40) / 100);
      return { id: 'bot-' + i + '-' + tag + j, look: sp ? { mon: sp.num, sex: (i + j) % 2 ? 'f' : 'm', shiny: false } : {}, atk: Math.round(base * f), pow: (rec && rec.pow) || 80, maxHp: mx, hp0: mx, moves: [] };
    });
  }
  function botRecords(me, count, rec) {
    const out = [];
    const names = ['TinyWhoopTom', 'GateCrasher', 'PropWash Pam', 'BandoBen', 'LoopLiz', 'CineSam', 'YawSpinYuki'];
    for (let i = 0; i < count; i++) {
      const team = botTeam(me, i, 'a', rec);
      const tp = teamPower(team);
      out.push({
        uid: 'bot-' + i, name: names[i % names.length] + ' (test)', bot: true, owner: me, skill: 'avg',
        drone: team[0].look, atk: tp.atk, pow: tp.pow, maxHp: team[0].maxHp, lvl: (rec && rec.lvl) || 20,
        entries: { e0: { at: 0, team } }
      });
    }
    return out;
  }
  function pilotRec(me, team) {
    const save = api.getSave && api.getSave();
    const tp = teamPower(team);
    return {
      uid: me, name: pilotName(), lvl: (save && save.level) || 1, drone: (team[0] || {}).look || {},
      atk: tp.atk, pow: tp.pow, maxHp: (team[0] || {}).maxHp || 100, entries: { e0: { at: 0, team } }
    };
  }

  async function joinLobby(win, rec) {
    let st = await ensureRound(win);
    const r = st.round;
    if (!r) return { st, late: true };
    const mine = r.roster && r.roster[rec.uid];
    const instant = !r.maxHp && r.lobbyEnd === r.lobbyStart; // test hook __nwcLobbyMs = 0: no lobby, straight in
    if (!mine && now() >= r.lobbyEnd && !instant) return { st, late: true };
    if (!mine) {
      await netPatch(win.id, 'round/roster/' + rec.uid, Object.assign({}, rec, { joinedAt: now() }));
      const bots = (isTest() && (readTest() || {}).bots) || 0;
      if (bots) {
        let k = 1;
        for (const b of botRecords(rec.uid, bots, rec)) {
          if (!(r.roster && r.roster[b.uid])) await netPatch(win.id, 'round/roster/' + b.uid, Object.assign(b, { joinedAt: now() + k++ }));
        }
      }
      st = await net.load(win.id);
    }
    return { st, late: false };
  }
  // Lobby: swap your 3 (only before the fight starts).
  async function setLobbyTeam(ids, quiet) {
    const R = raid;
    if (!R) return;
    const team = teamFromPick(ids);
    if (!team.length) return;
    R.pick = team.map(s => s.id);
    const st = await net.load(R.win.id);
    const r = st && st.round;
    if (!r || now() >= r.lobbyEnd || r.maxHp) { if (!quiet && api.toast) api.toast('The fight already started — your team is locked.', 'warn'); return; }
    const tp = teamPower(team);
    await netPatch(R.win.id, 'round/roster/' + R.me + '/entries/e0', { at: 0, team });
    await netPatch(R.win.id, 'round/roster/' + R.me + '/atk', tp.atk);
    await netPatch(R.win.id, 'round/roster/' + R.me + '/pow', tp.pow);
    await netPatch(R.win.id, 'round/roster/' + R.me + '/maxHp', team[0].maxHp);
    await netPatch(R.win.id, 'round/roster/' + R.me + '/drone', team[0].look);
    R.st = await net.load(R.win.id);
  }
  // Re-entry (team fights): a fresh 3 lands FLY_IN_MS after it's written so every phone replays it at the same moment.
  async function writeReentry(ids) {
    const R = raid;
    if (!R) return false;
    const team = teamFromPick(ids);
    if (!team.length) { if (api.toast) api.toast('Repair a drone first — every drone in your bag is Crashed.', 'warn'); return false; }
    const st = await net.load(R.win.id);
    const r = st && st.round;
    const t = now();
    const why = reentryBlock(r, t);
    if (why) { if (api.toast) api.toast(why, 'warn'); return false; }
    const next = 'e' + entriesOf(r.roster[R.me]).length;
    await netPatch(R.win.id, 'round/roster/' + R.me + '/entries/' + next, { at: t + FLY_IN_MS, team });
    R.st = await net.load(R.win.id);
    R.pick = team.map(s => s.id);
    return true;
  }
  function reentryBlock(r, t) {
    if (!r || r.result || t >= r.fightEnd) return 'This fight is over.';
    if (rosterOrder(r).length < 2) return 'Solo raids have no re-entry.';
    if (r.fightEnd - t < REENTRY_MIN_MS + FLY_IN_MS) return 'Not enough time left on the clock to fly back in.';
    return '';
  }

  // ---- screens ----
  function arenaBg(cls) { return `<div class="nwc-arena-bg${cls ? ' ' + cls : ''}" style="background-image:url('img/nwc/arena.webp')"></div>`; }
  function lobbyRow(p, meUid) {
    const e0 = entriesOf(p)[0];
    const team = (e0 && e0.team) || [{ look: p.drone || {} }];
    const names = team.map(s => lookName(s.look)).join(' · ');
    return `<div class="nwc-lobby-row${p.uid === meUid ? ' me' : ''}" data-uid="${esc(p.uid)}">
      <div class="nwc-lobby-arts">${team.map(s => `<span class="nwc-lobby-art">${miniArt(s.look, 34)}</span>`).join('')}</div>
      <div class="nwc-lobby-who"><b>${esc(p.name || 'Pilot')}${p.uid === meUid ? ' <span class="nwc-you">YOU</span>' : ''}</b><span>${esc(names)}</span><span>Lv ${Number(p.lvl) || 1} · team ATK ${Math.round(p.atk || 0)}</span></div>
    </div>`;
  }
  function teamChips(team) {
    return team.map(s => {
      const f = Math.max(0, Math.min(1, (s.hp0 == null ? s.maxHp : s.hp0) / Math.max(1, s.maxHp)));
      return `<div class="nwc-chip"><div class="nwc-chip-art">${miniArt(s.look, 40)}</div><b>${esc(lookName(s.look))}</b><div class="nwc-chip-hp"><i style="width:${Math.round(100 * f)}%"></i></div><span>ATK ${s.atk} · ${s.hp0}/${s.maxHp}</span></div>`;
    }).join('') + (team.length < 3 ? `<div class="nwc-chip empty">${team.length ? 'Only ' + team.length + ' ready' : 'No ready drones'}</div>` : '');
  }
  // Drone picker (lobby team and re-entry): ready drones by strength, tap to toggle, max 3.
  function openTeamPicker(host, cur, onDone) {
    const list = readyDrones().map(d => ({ d, s: slotOf(d) })).sort((a, b) => slotScore(b.s) - slotScore(a.s));
    let sel = (cur || []).filter(id => list.some(x => x.d.id === id)).slice(0, 3);
    const box = document.createElement('div');
    box.className = 'nwc-picker';
    box.id = 'nwc-picker';
    const paint = () => {
      box.innerHTML = `<div class="nwc-picker-card">
        <div class="nwc-picker-h">Pick your 3 drones <span>${sel.length}/3</span></div>
        <div class="nwc-picker-sub">Crashed drones and drones in a pending trade can't fly. Repair them first.</div>
        <div class="nwc-picker-list">${list.map(x => {
          const on = sel.includes(x.d.id);
          const f = x.s.hp0 / Math.max(1, x.s.maxHp);
          return `<button class="nwc-pick${on ? ' on' : ''}" data-pick="${esc(x.d.id)}"><span class="nwc-pick-art">${miniArt(x.s.look, 40)}</span><span class="nwc-pick-who"><b>${esc(lookName(x.s.look))}</b><span>ATK ${x.s.atk} · HP ${x.s.hp0}/${x.s.maxHp}</span><span class="nwc-chip-hp"><i style="width:${Math.round(100 * f)}%"></i></span></span><span class="nwc-pick-tick">${on ? sel.indexOf(x.d.id) + 1 : ''}</span></button>`;
        }).join('') || '<div class="muted">No ready drones.</div>'}</div>
        <button class="btn-primary" id="nwc-pick-done" ${sel.length ? '' : 'disabled'}>Use these ${sel.length}</button>
        <button class="btn-ghost" id="nwc-pick-cancel">Cancel</button>
      </div>`;
      box.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => {
        const id = b.dataset.pick;
        if (sel.includes(id)) sel = sel.filter(x => x !== id);
        else if (sel.length < 3) sel.push(id);
        else { sel.shift(); sel.push(id); }
        paint();
      });
      box.querySelector('#nwc-pick-done').onclick = () => { box.remove(); onDone(sel.slice()); };
      box.querySelector('#nwc-pick-cancel').onclick = () => box.remove();
    };
    paint();
    (host.querySelector('.nwc-lobby, .nwc-raid') || host).appendChild(box);
    return box;
  }
  function renderLobby(host) {
    host.innerHTML = `<div class="nwc-lobby" id="nwc-lobby">
      ${arenaBg('dim')}
      <div class="nwc-lobby-in">
        <img class="nwc-lobby-logo" src="img/nwc/logo-webleed.webp" alt="weBLEEDfpv">
        <div class="nwc-lobby-kicker">RAID LOBBY</div>
        <div class="nwc-lobby-title">WeBleedMan is warming up</div>
        <div class="nwc-lobby-clock" id="nwc-lobby-clock">--:--</div>
        <div class="nwc-lobby-sub" id="nwc-lobby-sub">Everyone enters the arena together when the timer hits 0.</div>
        <div class="nwc-team-box">
          <div class="nwc-team-h">Your team <span>KO'd drones stay down for this fight</span></div>
          <div class="nwc-chips" id="nwc-my-team"></div>
          <div class="nwc-team-btns">
            <button class="btn-ghost nwc-team-change" id="nwc-team-change">Change team</button>
            <button class="btn-ghost nwc-team-change nwc-bag-btn" id="nwc-lobby-bag">🎒 Item bag</button>
          </div>
        </div>
        <div class="nwc-lobby-count" id="nwc-lobby-count"></div>
        <div class="nwc-lobby-list" id="nwc-lobby-list"></div>
        <button class="btn-ghost nwc-leave" id="nwc-lobby-leave">Leave lobby</button>
      </div>
    </div>`;
    const ch = host.querySelector('#nwc-team-change');
    if (ch) ch.onclick = () => openTeamPicker(host, raid && raid.pick, ids => { setLobbyTeam(ids); });
    const bagBtn = host.querySelector('#nwc-lobby-bag'); // NWC-EVENT pt699u
    if (bagBtn) bagBtn.onclick = () => openLobbyBag();
    const leave = host.querySelector('#nwc-lobby-leave');
    if (leave) leave.onclick = async () => {
      const r0 = raid;
      stopRaidTick();
      if (r0 && r0.win && r0.me) {
        try {
          const st = await net.load(r0.win.id);
          const r = st && st.round;
          if (r && now() < r.lobbyEnd) {
            await netPatch(r0.win.id, 'round/roster/' + r0.me, null);
            for (const k of Object.keys(r.roster || {})) if (r.roster[k] && r.roster[k].bot && r.roster[k].owner === r0.me) await netPatch(r0.win.id, 'round/roster/' + k, null);
          }
        } catch (e) { /* ignore */ }
      }
      raid = null;
      if (api.closeTop) api.closeTop();
    };
  }
  // NWC-EVENT (REMOVE: pt699u lobby Item bag — heal/repair before the fight; the team chips and roster HP refresh after)
  const BAG_CUTOFF_MS = 2500;
  function openLobbyBag() {
    const R = raid;
    const r = R && R.st && R.st.round;
    if (!R || R.view !== 'lobby') return;
    if (r && r.lobbyEnd - now() < BAG_CUTOFF_MS) { if (api.toast) api.toast('WeBleedMan is about to enter — no time to heal!', 'warn'); return; }
    if (!api.openItemBag) { if (api.toast) api.toast('Item bag is not available here.', 'warn'); return; }
    api.openItemBag('map');
  }
  // game.js refreshDroneViews() calls this after a Glue/Iron repair (or any HP change) while the raid layer is open.
  function lobbyHealed() {
    const R = raid;
    if (!R || R.view !== 'lobby' || !R.host) return;
    clearTimeout(R.healT);
    R.healT = setTimeout(async () => {
      if (raid !== R || R.view !== 'lobby') return;
      const ids = (R.pick || []).slice(0, 3);
      for (const id of defaultPick()) if (ids.length < 3 && !ids.includes(id)) ids.push(id); // a repaired Crashed drone fills an empty slot
      await setLobbyTeam(ids, true);
      if (raid === R && R.view === 'lobby' && R.st && R.st.round) paintLobby(R.host, R.st, now());
    }, 120);
  }
  // Lobby hit 0 while the Item bag (or a repair screen opened from it) was on top: close them so nobody misses the start.
  function closeAboveRaid(host) {
    let n = 0, closed = false;
    while (!isTopLayer(host) && n++ < 8 && api.closeTop) { if (!api.closeTop()) break; closed = true; }
    if (closed && api.toast) api.toast('Time! WeBleedMan is in the arena — fight!', 'warn');
    return closed;
  }

  function paintLobby(host, st, t) {
    const r = st.round;
    const clock = host.querySelector('#nwc-lobby-clock');
    if (clock) clock.textContent = fmtMs(Math.max(0, r.lobbyEnd - t));
    const bagBtn = host.querySelector('#nwc-lobby-bag'); // NWC-EVENT pt699u
    if (bagBtn) bagBtn.disabled = r.lobbyEnd - t < BAG_CUTOFF_MS;
    if (raid && raid.paused && !document.hidden && r.lobbyEnd - t <= 10000 && raid.bagWarn !== r.n) {
      raid.bagWarn = r.n;
      if (api.toast) api.toast('The fight starts in 10 s!', 'warn');
    }
    const order = rosterOrder(r);
    const need = quorumNeeded(raid && raid.win && raid.win.start);
    const cnt = host.querySelector('#nwc-lobby-count');
    if (cnt) cnt.textContent = order.length >= need
      ? `${order.length} pilot${order.length === 1 ? '' : 's'} ready · boss HP ${fightMaxHp(Object.assign({}, r)).toLocaleString()}`
      : `${order.length}/${need} pilots — need ${need - order.length} more to start`;
    const list = host.querySelector('#nwc-lobby-list');
    const sig = rosterSig(r);
    if (list && list.dataset.sig !== sig) {
      list.dataset.sig = sig;
      list.innerHTML = order.map(o => lobbyRow(o, raid && raid.me)).join('');
      const me = order.find(o => o.uid === (raid && raid.me));
      const e0 = me && entriesOf(me)[0];
      const box = host.querySelector('#nwc-my-team');
      if (box && e0) box.innerHTML = teamChips(e0.team);
    }
  }

  function renderArena(host) {
    host.innerHTML = `<div class="nwc-raid nwc-arena-mode" id="nwc-raid">
      <div class="nwc-raid-top">
        <div class="nwc-raid-name">WeBleedMan <span class="muted">???</span></div>
        <div class="nwc-raid-timer nwc-fight-clock" id="nwc-timer">--:--</div>
      </div>
      <div class="nwc-hp"><div class="nwc-hp-fill" id="nwc-hp-fill"></div></div>
      <div class="nwc-hp-label" id="nwc-hp-label"></div>
      <div class="nwc-raid-stage nwc-arena" id="nwc-arena">
        ${arenaBg('')}
        <div class="nwc-arena-floor"></div>
        <img id="nwc-man" class="nwc-man nwc-man-giant" src="img/nwc/webleedman-idle.webp" alt="WeBleedMan">
        <div class="nwc-squad" id="nwc-squad"></div>
        <div class="nwc-fxl" id="nwc-fxl" aria-hidden="true"></div>
      </div>
      <div class="nwc-quorum" id="nwc-quorum"></div>
      <div class="nwc-team-strip" id="nwc-team-strip"></div>
      <div class="nwc-me-status" id="nwc-me-status"></div>
      <div class="nwc-fight-hint" id="nwc-fight-hint">Choose a move to attack, then tap when the rings overlap. Knock his HP to 0 before the clock runs out!</div>
      <div class="nwc-moves" id="nwc-moves"></div>
      <button class="btn-ghost nwc-leave" id="nwc-leave">Leave raid</button>
      <div class="nwc-out" id="nwc-out" hidden></div>
      <div id="nwc-timing-host" class="nwc-timing-host"></div>
    </div>`;
    const leave = host.querySelector('#nwc-leave');
    if (leave) leave.onclick = () => { stopRaidTick(); raid = null; if (api.closeTop) api.closeTop(); };
    raid.movesSig = '';
    // Decode the attack poses up front so the swaps never flash empty.
    ['punch', 'kick', 'flinch', 'idle'].forEach(p => { const im = new Image(); im.src = 'img/nwc/webleedman-' + p + '.webp'; if (im.decode) im.decode().catch(() => {}); });
    setTimeout(preloadFinaleArt, 2500); // NWC-EVENT pt699u: finale art ready before the last hit
  }
  function myState() { return raid && raid.tracker && raid.tracker.P[raid.me]; }
  function activeSlot(p) { return p && p.present && !p.out && p.active >= 0 ? p.slots[p.active] : null; }
  function paintMoves(host) {
    const s = activeSlot(myState());
    const moves = (s && s.moves && s.moves.length) ? s.moves : [{ name: 'Throttle Punch', short: 'Punch', pow: 50 }, { name: 'Power Loop', short: 'Loop', pow: 90 }];
    const sig = (s ? s.id : '-') + ':' + moves.map(m => m.short + m.pow).join(',');
    if (raid.movesSig === sig) return;
    raid.movesSig = sig;
    raid.moves = moves;
    const box = host.querySelector('#nwc-moves');
    if (!box) return;
    box.innerHTML = moves.slice(0, 4).map((m, i) => `<button class="nwc-move" data-mv="${i}">${esc(m.short || m.name)} <span>${m.pow || 50}</span></button>`).join('');
    box.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => useMove(+b.dataset.mv, host));
  }
  function paintTeamStrip(host, p) {
    const box = host.querySelector('#nwc-team-strip');
    if (!box || !p) return;
    const sig = (p.entryKey || '') + ':' + p.slots.map(s => s.id + (s.dead ? 'x' : '')).join(',') + ':' + p.active;
    if (box.dataset.sig !== sig) {
      box.dataset.sig = sig;
      box.innerHTML = p.slots.map((s, i) => `<div class="nwc-ts${s.dead ? ' dead' : ''}${i === p.active ? ' active' : ''}" data-slot="${i}">
          <div class="nwc-ts-art">${miniArt(s.look, 46)}</div>${s.dead ? '<b class="nwc-ts-x">✖</b>' : ''}
          <div class="nwc-ts-hp"><i></i></div>
          <span>${s.dead ? 'DOWN' : i === p.active ? 'FLYING' : 'READY'}</span></div>`).join('');
    }
    box.querySelectorAll('.nwc-ts').forEach(el => {
      const s = p.slots[+el.dataset.slot];
      const bar = el.querySelector('.nwc-ts-hp i');
      if (bar && s) bar.style.width = Math.round(100 * s.hp) + '%';
    });
  }
  function slotPos(o) {
    // Two staggered columns per side at WeBleedMan's feet; side 1 mirrors side 0.
    const col = o.slot % 2, row = Math.floor(o.slot / 2);
    const x = 3 + col * 14 + (row % 2) * 6;
    const y = 2 + row * 12;
    return o.side === 0 ? { left: x, bottom: y } : { left: 100 - x - 13, bottom: y };
  }
  // Mini drones at his feet: each pilot's CURRENT active drone; out pilots grey out, re-entries fade back in.
  function paintSquad(host, st) {
    const box = host.querySelector('#nwc-squad');
    if (!box) return;
    const order = rosterOrder(st.round);
    const sig = order.map(o => o.uid).join(',');
    if (box.dataset.sig !== sig) {
      box.dataset.sig = sig;
      box.innerHTML = order.map(o => {
        const p = slotPos(o);
        return `<div class="nwc-mini side-${o.side ? 'r' : 'l'}${o.uid === raid.me ? ' me' : ''}" data-uid="${esc(o.uid)}" style="left:${p.left}%;bottom:${p.bottom}%;">
          <div class="nwc-mini-art"></div>
          <div class="nwc-mini-hp"><i></i></div>
          <div class="nwc-mini-tag">${o.uid === raid.me ? 'YOU' : esc(String(o.name || 'Pilot').slice(0, 9))}</div>
        </div>`;
      }).join('');
    }
    const tr = raid.tracker;
    if (!tr) return;
    box.querySelectorAll('.nwc-mini').forEach(m => {
      const p = tr.P[m.dataset.uid];
      if (!p) return;
      const s = activeSlot(p);
      const lastAlive = s || (p.slots.length ? p.slots[p.slots.length - 1] : null);
      const artKey = (s ? s.id : 'out:' + (lastAlive ? lastAlive.id : ''));
      if (m.dataset.art !== artKey) {
        m.dataset.art = artKey;
        const a = m.querySelector('.nwc-mini-art');
        if (a) a.innerHTML = lastAlive ? miniArt(lastAlive.look, 44) : '';
      }
      const bar = m.querySelector('.nwc-mini-hp i');
      if (bar) bar.style.width = Math.round(100 * (s ? s.hp : 0)) + '%';
      m.classList.toggle('out', !!p.out);
      m.classList.toggle('away', !p.present);
      const tag = m.querySelector('.nwc-mini-tag');
      const want = (m.dataset.uid === raid.me ? 'YOU' : String(tr.P[m.dataset.uid].name || 'Pilot').slice(0, 9)) + (p.out ? ' · OUT' : '');
      if (tag && tag.textContent !== want) tag.textContent = want;
    });
  }
  function fxLayer(host) { return host.querySelector('#nwc-fxl'); }
  function addFx(host, node, ms) {
    const L = fxLayer(host);
    if (!L || raid.paused) return;
    while (L.childElementCount >= MAX_FX) L.firstElementChild.remove();
    L.appendChild(node);
    setTimeout(() => node.remove(), ms);
  }
  function floatText(host, xPct, yPct, text, cls) {
    const n = document.createElement('div');
    n.className = 'nwc-float ' + (cls || '');
    n.style.left = xPct + '%';
    n.style.bottom = yPct + '%';
    n.textContent = text;
    addFx(host, n, 900);
  }
  function sparks(host, xPct, yPct, count) {
    for (let i = 0; i < count; i++) {
      const s = document.createElement('i');
      s.className = 'nwc-spark';
      s.style.left = xPct + '%';
      s.style.bottom = yPct + '%';
      const ang = Math.random() * Math.PI * 2, d = 18 + Math.random() * 22;
      s.style.setProperty('--dx', Math.round(Math.cos(ang) * d) + 'px');
      s.style.setProperty('--dy', Math.round(-Math.sin(ang) * d) + 'px');
      addFx(host, s, 520);
    }
  }
  function setPose(host, pose, flip, ms) {
    const man = host.querySelector('#nwc-man');
    if (!man) return;
    const t = performance.now();
    if (pose !== 'flinch') raid.poseUntil = t + (ms || 0);
    else if (raid.poseUntil > t) return; // an attack pose wins over a flinch
    man.src = 'img/nwc/webleedman-' + pose + '.webp';
    man.classList.toggle('flip', !!flip);
    man.classList.remove('lunge');
    if (pose === 'punch' || pose === 'kick') { void man.offsetWidth; man.classList.add('lunge'); }
    clearTimeout(raid.poseTimer);
    raid.poseTimer = setTimeout(() => {
      if (!man.isConnected) return;
      man.src = 'img/nwc/webleedman-idle.webp';
      man.classList.remove('flip', 'lunge');
    }, ms || 300);
  }
  function showBossAttack(host, a, fresh) {
    if (!fresh || raid.paused) return;
    // Art throws to the right; mirror it to hit the left side.
    setPose(host, a.move, a.side === 0, 620);
    setTimeout(() => {
      if (!host.isConnected || !raid) return;
      for (const h of a.hits) {
        const m = host.querySelector(`.nwc-mini[data-uid="${CSS && CSS.escape ? CSS.escape(h.uid) : h.uid}"]`);
        if (!m) continue;
        const x = parseFloat(m.style.left) + 6.5, y = parseFloat(m.style.bottom) + 9;
        m.classList.remove('hit'); void m.offsetWidth; m.classList.add('hit');
        clearTimeout(m._hitT); m._hitT = setTimeout(() => m.classList.remove('hit'), 450);
        const dmg = Math.max(1, Math.round(h.frac * (h.maxHp || 100)));
        floatText(host, x, y + 6, h.ko ? 'KO!' : '−' + dmg, h.ko ? 'ko' : 'hurt');
        sparks(host, x, y, h.ko ? 5 : 3);
        if (h.uid === raid.me) {
          playNwcSfx('oof');
          if (navigator.vibrate) try { navigator.vibrate(h.ko ? 80 : 30); } catch (e) { /* ignore */ }
          if (h.ko && api.toast) {
            const p = myState();
            const dead = p && p.slots[h.slot];
            const nx = h.switchedTo >= 0 && p ? p.slots[h.switchedTo] : null;
            api.toast(nx ? `${lookName(dead && dead.look)} is down for this fight — ${lookName(nx.look)} flies in!` : 'Your last drone is down!', 'warn');
          }
        }
      }
    }, 190);
  }

  function renderWait(host, st) {
    const r = st.round;
    host.innerHTML = `<div class="nwc-lobby" id="nwc-wait">${arenaBg('dim')}
      <div class="nwc-lobby-in">
        <div class="nwc-lobby-kicker">FIGHT IN PROGRESS</div>
        <div class="nwc-lobby-title">${rosterOrder(r).length} pilots are battling WeBleedMan</div>
        <div class="nwc-lobby-clock" id="nwc-wait-clock">--:--</div>
        <div class="nwc-lobby-sub">If they run out of time, a new lobby opens and you're in it.</div>
        <button class="btn-ghost nwc-leave" id="nwc-wait-leave">Back to map</button>
      </div></div>`;
    const b = host.querySelector('#nwc-wait-leave');
    if (b) b.onclick = () => { stopRaidTick(); raid = null; if (api.closeTop) api.closeTop(); };
  }
  // Out of drones, team fight: leave the arena, repair, then tap the red gym again to fly back in.
  function paintOut(host, p, r, t, tr) {
    const box = host.querySelector('#nwc-out');
    if (!box) return;
    const pending = entriesOf((r.roster || {})[raid.me]).some(e => e.at > t);
    const state = !p || !p.present ? (pending ? 'flyin' : '') : p.out ? 'out' : '';
    const root = host.querySelector('#nwc-raid');
    if (root) root.classList.toggle('me-down', !!state);
    if (box.dataset.state !== state) {
      box.dataset.state = state;
      box.hidden = !state;
      if (state === 'flyin') box.innerHTML = `<div class="nwc-out-card fly"><div class="nwc-out-h">Flying back in…</div><div class="nwc-out-sub">Your fresh team lands in a moment.</div></div>`;
      if (state === 'out') {
        box.innerHTML = `<div class="nwc-out-card">
          <div class="nwc-out-h">Your team is down</div>
          <div class="nwc-out-row">${p.slots.map(s => `<span class="nwc-ts dead"><span class="nwc-ts-art">${miniArt(s.look, 40)}</span><b class="nwc-ts-x">✖</b></span>`).join('')}</div>
          <div class="nwc-out-sub" id="nwc-out-sub"></div>
          <div class="nwc-out-clock" id="nwc-out-clock"></div>
          <button class="btn-primary" id="nwc-out-repair">Leave to repair</button>
          <div class="nwc-out-note">Heal them with Glue or a Soldering Iron (or use other drones), then tap the red gym to fly back in with a fresh 3. Your damage so far still counts.</div>
        </div>`;
        const b = box.querySelector('#nwc-out-repair');
        if (b) b.onclick = () => {
          stopRaidTick(); raid = null;
          if (api.closeTop) api.closeTop();
          if (api.toast) api.toast('Repair up, then tap the red gym to fly back in before the clock runs out.', 'good', 'nwc-raid');
          if (api.openRepairHub) try { api.openRepairHub(); } catch (e) { /* ignore */ }
        };
      }
    }
    if (state === 'out') {
      const left = Math.max(0, r.fightEnd - t);
      const c = box.querySelector('#nwc-out-clock');
      if (c) c.textContent = '⏱ ' + fmtMs(left) + ' left';
      const live = Object.values(tr.P).filter(x => x.present && !x.out).length;
      const sub = box.querySelector('#nwc-out-sub');
      const txt = left < REENTRY_MIN_MS + FLY_IN_MS ? `Not enough time to come back — ${live} pilot${live === 1 ? '' : 's'} still fighting.` : `${live} pilot${live === 1 ? ' is' : 's are'} still fighting. Re-entry closes 8 s before the end.`;
      if (sub && sub.textContent !== txt) sub.textContent = txt;
    }
  }
  // Opened the gym while your team is down: pick a fresh 3 and fly back in.
  function renderReenter(host, st) {
    const r = st.round;
    if (!raid.pick || !raid.pick.length || !teamFromPick(raid.pick).length) raid.pick = defaultPick();
    host.innerHTML = `<div class="nwc-lobby" id="nwc-reenter">${arenaBg('dim')}
      <div class="nwc-lobby-in">
        <div class="nwc-lobby-kicker">FIGHT IN PROGRESS</div>
        <div class="nwc-lobby-title">Fly back in?</div>
        <div class="nwc-lobby-clock" id="nwc-re-clock">--:--</div>
        <div class="nwc-lobby-sub" id="nwc-re-sub"></div>
        <div class="nwc-team-box">
          <div class="nwc-team-h">Fresh team <span>pick any 3 ready drones</span></div>
          <div class="nwc-chips" id="nwc-my-team">${teamChips(teamFromPick(raid.pick))}</div>
          <button class="btn-ghost nwc-team-change" id="nwc-team-change">Change team</button>
        </div>
        <button class="btn-primary" id="nwc-re-go">Fly back in</button>
        <button class="btn-ghost nwc-leave" id="nwc-re-back">Back to map</button>
      </div></div>`;
    const repaint = () => { const b = host.querySelector('#nwc-my-team'); if (b) b.innerHTML = teamChips(teamFromPick(raid.pick)); };
    host.querySelector('#nwc-team-change').onclick = () => openTeamPicker(host, raid.pick, ids => { raid.pick = ids; repaint(); });
    host.querySelector('#nwc-re-back').onclick = () => { stopRaidTick(); raid = null; if (api.closeTop) api.closeTop(); };
    host.querySelector('#nwc-re-go').onclick = async () => {
      const R = raid;
      if (!R || R.reBusy) return;
      R.reBusy = true;
      const ok = await writeReentry(R.pick);
      R.reBusy = false;
      if (ok && raid === R) { R.view = ''; R.trKey = ''; }
    };
  }

  // reason: 'time' (clock ran out), 'wipe' (every pilot's team down at once), 'solo' (solo pilot's 3 drones down).
  function renderLost(host, st) {
    const r = st.round;
    const h = roundHp(r);
    syncLegacy(st);
    const why = (r && r.lostWhy) || 'time';
    const solo = why === 'wipe' && rosterOrder(r).length <= 1;
    const board = (st.board || []).slice(0, 8).map((p, i) => `<div class="nwc-board-row"><span>${i + 1}. ${esc(p.name)}</span><span>${p.dmg}</span></div>`).join('');
    const win = raid && raid.win;
    const canRetry = !!(win && now() < win.end && nwcOn());
    const head = why === 'time' ? 'TIME!' : solo ? 'OUT!' : 'WIPED!';
    const title = why === 'time' ? 'WeBleedMan survived' : solo ? 'All 3 of your drones are down' : 'Every pilot is down';
    const sub = why === 'time' ? '' : solo
      ? '<div class="nwc-lost-sub">Solo raids have no re-entry — that one is a loss. Repair your drones before you try again.</div>'
      : '<div class="nwc-lost-sub">Nobody was left flying, so the fight ends right here. Repair up for the next lobby.</div>';
    host.innerHTML = `<div class="nwc-lost${why !== 'time' ? ' wipe' : ''}" id="nwc-lost">${arenaBg('dim')}
      <div class="nwc-lobby-in">
        <div class="nwc-lost-time">${head}</div>
        <img class="nwc-lost-man" src="img/nwc/webleedman-shout.webp" alt="">
        <div class="nwc-cleared-title">${title}</div>
        ${sub}
        <div class="nwc-lost-hp">${h.hp.toLocaleString()} / ${h.maxHp.toLocaleString()} HP left · ${Math.round(100 * h.hp / Math.max(1, h.maxHp))}%</div>
        <div class="nwc-board"><div class="nwc-board-h">Team damage</div>${board}</div>
        ${canRetry ? '<button class="btn-primary" id="nwc-lost-retry">Try again</button>' : ''}
        <button class="btn-ghost" id="nwc-lost-back">Back to map</button>
      </div></div>`;
    playNwcSfx('koLine');
    const back = host.querySelector('#nwc-lost-back');
    if (back) back.onclick = () => { stopRaidTick(); raid = null; if (api.closeTop) api.closeTop(); };
    const retry = host.querySelector('#nwc-lost-retry');
    if (retry) retry.onclick = () => { stopRaidTick(); const w = raid && raid.win; raid = null; if (api.closeTop) api.closeTop(); if (w) openRaid(w); };
  }
  function renderNoDrop(host, st) {
    host.innerHTML = `<div class="nwc-lost" id="nwc-nodrop">${arenaBg('dim')}
      <div class="nwc-lobby-in">
        <div class="nwc-lost-time win">K.O.!</div>
        <div class="nwc-cleared-title">The team took WeBleedMan down</div>
        <div class="nwc-lost-sub">You didn't land a hit this fight, so there's no drop for you. Land at least one hit next time!</div>
        <button class="btn-ghost" id="nwc-lost-back">Back to map</button>
      </div></div>`;
    const back = host.querySelector('#nwc-lost-back');
    if (back) back.onclick = () => { stopRaidTick(); raid = null; if (api.closeTop) api.closeTop(); };
  }

  async function openRaid(win) {
    if (hardOff()) return;
    const me = uid();
    // Already in this fight (e.g. came back after leaving to repair)? Skip the team check until we know.
    let pick = defaultPick();
    let st0 = null;
    try { st0 = await net.load(win.id); } catch (e) { st0 = null; }
    const inFight = !!(st0 && st0.round && st0.round.roster && st0.round.roster[me] && !st0.round.result && now() < st0.round.fightEnd);
    if (!pick.length && !inFight) { if (api.toast) api.toast('All your drones are Crashed — repair at least one to join the raid.', 'warn'); return; }
    const team = teamFromPick(pick);
    const rec = team.length ? pilotRec(me, team) : null;
    stopRaidTick();
    raid = { win, st: null, me, rec, pick, moves: [], busy: false, ending: false, startedAt: now(), view: '', paused: false, myDmg: 0, botNext: {}, lastAnimT: 0 };
    preloadKoImage();
    let layer;
    if (api.openLayer) layer = api.openLayer('<div class="nwc-raid-host" id="nwc-raid-host"></div>', { bags: false });
    else {
      layer = document.createElement('div');
      layer.className = 'layer-item';
      layer.innerHTML = '<div class="gscreen"><div class="nwc-raid-host" id="nwc-raid-host"></div></div>';
      document.body.appendChild(layer);
    }
    const host = raidHost(layer) || layer;
    raid.host = host;
    layer._refresh = lobbyHealed; // NWC-EVENT pt699u: Item bag repairs in the lobby refresh the team
    if (rec) {
      const j = await joinLobby(win, rec);
      raid.st = j.st;
      raid.late = j.late;
    } else {
      raid.st = st0;
    }
    await raidStep(host, true);
    if (raid && raid.host === host) raidTimer = setInterval(() => { raidStep(host, false); }, 200);
    return host;
  }

  function isTopLayer(host) {
    const item = host.closest && host.closest('.layer-item');
    if (!item || !item.parentNode) return true;
    const sibs = Array.from(item.parentNode.children).filter(c => c.classList && c.classList.contains('layer-item'));
    return !sibs.length || sibs[sibs.length - 1] === item;
  }

  async function raidStep(host, first) {
    const R = raid;
    if (!R || R.host !== host) return;
    if (!host.isConnected) { stopRaidTick(); raid = null; return; }
    if (R.ending || R.stepping) return;
    R.stepping = true;
    try {
      const t = now();
      R.paused = !!(document.hidden || !isTopLayer(host));
      const root = host.querySelector('#nwc-raid, #nwc-lobby');
      if (root) root.classList.toggle('nwc-paused', R.paused);
      if (first || !R.lastLoad || t - R.lastLoad >= 400) {
        const fresh = await net.load(R.win.id);
        if (fresh) R.st = fresh;
        R.lastLoad = t;
      }
      let st = R.st;
      if (!st || !st.round) return;
      let r = st.round;
      let ph = roundPhase(r, t);
      const inRoster = !!(r.roster && r.roster[R.me]);
      if (st.cleared && !inRoster) {
        stopRaidTick(); raid = null;
        if (api.closeTop) api.closeTop();
        if (api.toast) api.toast('Other pilots already cleared this raid. Watch for the next one!', 'warn');
        return;
      }
      if (!inRoster) {
        if (!R.rec) { R.rec = pilotRec(R.me, teamFromPick(defaultPick())); if (!R.rec.entries.e0.team.length) { stopRaidTick(); raid = null; if (api.closeTop) api.closeTop(); if (api.toast) api.toast('All your drones are Crashed — repair one first.', 'warn'); return; } }
        // Joined while a fight was running: wait, then hop into the next lobby.
        if (ph === 'lobby') { const j = await joinLobby(R.win, R.rec); R.st = j.st; R.view = ''; return; }
        if (ph === 'lost' || ph === 'over') { R.st = await ensureRound(R.win); R.view = ''; return; }
        if (R.view !== 'wait') { renderWait(host, st); R.view = 'wait'; }
        const c = host.querySelector('#nwc-wait-clock');
        if (c) c.textContent = fmtMs(Math.max(0, r.fightEnd - t));
        return;
      }
      if (R.view === 'lobby' && ph !== 'lobby' && closeAboveRaid(host)) R.paused = false; // NWC-EVENT pt699u
      if (ph === 'lobby') {
        if (R.view !== 'lobby') { renderLobby(host); R.view = 'lobby'; R.pick = entriesOf(r.roster[R.me])[0] ? entriesOf(r.roster[R.me])[0].team.map(s => s.id) : R.pick; }
        paintLobby(host, st, t);
        return;
      }
      if (ph === 'fight' && !r.maxHp) {
        const need = quorumNeeded(R.win.start);
        if (rosterOrder(r).length < need) {
          // Not enough pilots when the countdown hit 0: run the lobby again.
          const lob = Math.max(lobbyMs(), 1000);
          await netPatch(R.win.id, 'round/lobbyEnd', t + lob);
          await netPatch(R.win.id, 'round/fightStart', t + lob);
          await netPatch(R.win.id, 'round/fightEnd', t + lob + roundMs());
          R.st = await net.load(R.win.id);
          if (api.toast) api.toast(`Need ${need} pilots — the lobby timer restarted.`, 'warn');
          return;
        }
        await netPatch(R.win.id, 'round/maxHp', fightMaxHp(r));
        R.st = st = await net.load(R.win.id);
        r = st.round;
      }
      // The whole fight is a replay of the shared state; rebuild whenever the roster/entries change (late sync, re-entry).
      const key = r.n + ':' + r.fightStart + ':' + rosterSig(r);
      if (R.trKey !== key) {
        R.tracker = trackerFor(r, R.win.id);
        R.trKey = key;
        R.startedAt = r.fightStart;
        R.myDmg = Math.round(Number((r.dmg || {})[R.me]) || 0);
      }
      const tr = R.tracker;
      const tEnd = Math.min(t, fightEndT(r));
      tr.advance(tEnd, ev => { if (ev.type === 'attack' && R.view === 'arena' && ev.t > R.lastAnimT) { showBossAttack(host, ev.attack, t - ev.t < 1200); R.lastAnimT = ev.t; } });
      R.lastAnimT = Math.max(R.lastAnimT, tEnd);
      applyRealHp(R, tr, r);
      const me = tr.P[R.me];
      if (ph === 'won') {
        if (R.view === 'arena') { await endWon(host); return; }
        stopRaidTick();
        if ((Number((r.dmg || {})[R.me]) || 0) >= 1) { R.ending = false; await winRaid(host, st); }
        else { R.view = 'nodrop'; R.ending = true; runFinale(host, st, () => renderNoDrop(host, st)); } // NWC-EVENT pt699u
        return;
      }
      if (R.view !== 'arena' && (ph === 'over' || ph === 'lost')) {
        // Came back (or reopened) after the clock ran out.
        if (ph === 'over') { await netPatch(R.win.id, 'round/result', 'lost'); await netPatch(R.win.id, 'round/lostWhy', 'time'); }
        stopRaidTick();
        R.st = (await net.load(R.win.id)) || st;
        R.view = 'lost';
        renderLost(host, R.st);
        return;
      }
      if (ph === 'fight') {
        const pending = entriesOf(r.roster[R.me]).some(e => e.at > t);
        // Team is down and you left: pick a fresh 3 (or see why you can't).
        if (R.view !== 'arena' && me && me.out && !pending) {
          if (R.view !== 'reenter') { renderReenter(host, st); R.view = 'reenter'; }
          const c = host.querySelector('#nwc-re-clock');
          if (c) c.textContent = fmtMs(Math.max(0, r.fightEnd - t));
          const why = reentryBlock(r, t) || (tr.wiped(t) ? 'Every pilot is down.' : '');
          const sub = host.querySelector('#nwc-re-sub');
          const go = host.querySelector('#nwc-re-go');
          const live = Object.values(tr.P).filter(x => x.present && !x.out).length;
          const txt = why || `${live} pilot${live === 1 ? ' is' : 's are'} still fighting. Your new team flies in mid-fight.`;
          if (sub && sub.textContent !== txt) sub.textContent = txt;
          if (go) go.disabled = !!why || !teamFromPick(R.pick).length;
          if (!tr.wiped(t)) return;
        }
        if (R.view !== 'arena' && R.view !== 'reenter') {
          renderArena(host); R.view = 'arena';
          R.lastAnimT = tEnd;
          playNwcSfx('catchphrase');
        }
      }
      if (R.view === 'arena' || R.view === 'reenter') {
        stepBots(R, t, r);
        const h = roundHp(r);
        if (R.view === 'arena') paintArena(host, st, t, h);
        if (h.maxHp && h.hp <= 0 && t <= r.fightEnd + 1500) { if (R.view === 'arena') await endWon(host); return; }
        if (ph === 'fight' && tr.wiped(t)) { await endLost(host, 'wipe'); return; }
        if (t >= r.fightEnd || ph === 'lost') { await endLost(host, r.lostWhy || 'time'); return; }
      }
    } finally {
      if (raid) raid.stepping = false;
    }
  }

  function stepBots(R, t, r) {
    if (!isTest()) return;
    const order = rosterOrder(r).filter(o => o.bot && o.owner === R.me);
    if (!order.length) return;
    R.botRng = R.botRng || rngFrom(hash32(R.me + ':' + r.n));
    let changed = false;
    for (const b of order) {
      const p = R.tracker.P[b.uid];
      let next = R.botNext[b.uid];
      if (next == null) next = R.botNext[b.uid] = r.fightStart + sampleCycleMs(R.botRng, b.skill);
      if (t < next) continue;
      if (!p || !p.present) { R.botNext[b.uid] = t + 400; continue; }
      if (p.out) {
        // Test bots "repair" for 30–45 s, then fly back in with a fresh 3 if there's time.
        const pending = entriesOf(b).some(e => e.at > t);
        if (!pending && !R.botBack) R.botBack = {};
        if (!pending && R.botBack[b.uid + p.entryKey] == null) {
          const at = p.outAt + 30000 + R.botRng() * 15000;
          R.botBack[b.uid + p.entryKey] = at;
        }
        const at = R.botBack && R.botBack[b.uid + p.entryKey];
        if (!pending && at && t >= at && !reentryBlock(r, t) && !R.tracker.wiped(t)) {
          const k = 'e' + entriesOf(b).length;
          const team = botTeam(R.me, +b.uid.replace(/\D/g, '') || 0, k, b);
          r.roster[b.uid].entries[k] = { at: t + FLY_IN_MS, team };
          netPatch(R.win.id, 'round/roster/' + b.uid + '/entries/' + k, { at: t + FLY_IN_MS, team });
          R.botBack[b.uid + p.entryKey] = Infinity;
        }
        R.botNext[b.uid] = t + 500;
        continue;
      }
      const s = activeSlot(p);
      const hit = hitDamage((s && s.atk) || b.atk, (s && s.pow) || b.pow, sampleTiming(R.botRng, b.skill), R.botRng);
      R.botNext[b.uid] = Math.max(next, t - 1000) + sampleCycleMs(R.botRng, b.skill);
      if (hit > 0) {
        r.dmg = r.dmg || {};
        r.dmg[b.uid] = (Number(r.dmg[b.uid]) || 0) + hit;
        changed = true;
        if (R.view === 'arena' && !R.paused && R.host) floatText(R.host, 38 + Math.random() * 24, 48 + Math.random() * 26, '−' + hit, 'bot');
      }
    }
    if (changed) for (const b of order) netPatch(R.win.id, 'round/dmg/' + b.uid, Math.round(r.dmg[b.uid] || 0));
  }

  function paintArena(host, st, t, h) {
    const r = st.round;
    const fill = host.querySelector('#nwc-hp-fill');
    const lab = host.querySelector('#nwc-hp-label');
    const tmr = host.querySelector('#nwc-timer');
    const q = host.querySelector('#nwc-quorum');
    if (fill) fill.style.width = Math.max(0, 100 * h.hp / Math.max(1, h.maxHp)) + '%';
    if (lab) lab.textContent = Math.max(0, Math.round(h.hp)) + ' / ' + h.maxHp + ' HP';
    const left = Math.max(0, r.fightEnd - t);
    if (tmr) { tmr.textContent = '⏱ ' + fmtMs(left); tmr.classList.toggle('low', left <= 20000); }
    const tr = raid.tracker;
    const all = Object.values(tr.P);
    const live = all.filter(x => x.present && !x.out).length;
    const n = all.length;
    if (q) q.textContent = live === n ? `${n} pilot${n === 1 ? '' : 's'} in the arena` : `${live}/${n} pilots flying · ${n - live} out repairing`;
    const me = tr.P[raid.me];
    paintTeamStrip(host, me);
    paintMoves(host);
    const s = activeSlot(me);
    const stat = host.querySelector('#nwc-me-status');
    const txt = s ? `${lookName(s.look)} · ${Math.max(0, Math.round(s.hp * s.maxHp))} / ${s.maxHp} HP` : me && me.out ? 'Out of drones' : 'Waiting to fly in';
    if (stat && stat.textContent !== txt) stat.textContent = txt;
    host.querySelectorAll('.nwc-move').forEach(b => { b.disabled = !s; });
    paintOut(host, me, r, t, tr);
    paintSquad(host, st);
  }

  function stopRaidTick() { if (raidTimer) { clearInterval(raidTimer); raidTimer = null; } }

  async function useMove(i, host) {
    const R = raid;
    if (!R || R.busy || R.ending || R.view !== 'arena') return;
    const r = R.st && R.st.round;
    const t = now();
    if (!r || roundPhase(r, t) !== 'fight' || !r.maxHp) return;
    if (!activeSlot(myState())) { if (api.toast) api.toast('You have no drone in the air right now.', 'warn'); return; }
    if (roundHp(r).hp <= 0) return;
    R.busy = true;
    const mv = R.moves[i] || { pow: 50 };
    openNwcTiming(host, mv, timing => finishMove(i, host, timing || { mult: 1, tier: 'full' }));
  }

  async function finishMove(i, host, timing) {
    const R = raid;
    if (!R || R.ending) return;
    const r = R.st && R.st.round;
    if (!r || now() >= r.fightEnd || roundHp(r).hp <= 0) { R.busy = false; return; }
    const s = activeSlot(myState());
    if (!s) { R.busy = false; if (api.toast) api.toast('Your drone went down before the hit landed.', 'warn'); return; }
    const mv = R.moves[i] || { pow: 50 };
    const hit = hitDamage(s.atk, mv.pow || 50, timing && Number.isFinite(timing.mult) ? timing.mult : 1);
    if (hit <= 0) {
      floatText(host, 50, 62, 'MISS', 'miss');
      if (api.toast) api.toast('Miss!', 'warn');
      R.busy = false;
      return;
    }
    setPose(host, 'flinch', false, 260);
    floatText(host, 40 + Math.random() * 20, 55 + Math.random() * 20, '−' + hit, timing && timing.mult >= 1.5 ? 'crit' : 'dmg');
    sparks(host, 50, 62, 4);
    playNwcSfx('impact');
    R.myDmg = (Number((r.dmg || {})[R.me]) || 0) + hit;
    r.dmg = r.dmg || {};
    r.dmg[R.me] = R.myDmg;
    await netPatch(R.win.id, 'round/dmg/' + R.me, R.myDmg);
    const fresh = await net.load(R.win.id);
    if (fresh && fresh.round && fresh.round.n === r.n) R.st = fresh;
    setTimeout(() => { if (raid === R) R.busy = false; }, 280);
    if (roundHp(R.st.round).hp <= 0) await endWon(host);
  }

  async function endWon(host) {
    const R = raid;
    if (!R || R.ending || R.finishing) return;
    R.finishing = true; // NWC-EVENT pt699u: the last hit and the tick can both land here; run the finale once
    stopRaidTick();
    const st = (await net.load(R.win.id)) || R.st;
    const t = now();
    if (st.round && !st.round.result) st.round.result = 'won';
    if (st.round && !st.round.wonAt) { st.round.wonAt = t; await netPatch(R.win.id, 'round/wonAt', t); }
    st.cleared = true;
    syncLegacy(st);
    st.hp = 0;
    // Field-level writes so a teammate's last hit isn't overwritten.
    await netPatch(R.win.id, 'round/result', 'won');
    await netPatch(R.win.id, 'cleared', true);
    await netPatch(R.win.id, 'hp', 0);
    await netPatch(R.win.id, 'maxHp', st.maxHp);
    await netPatch(R.win.id, 'pilots', st.pilots);
    await netPatch(R.win.id, 'board', st.board);
    R.st = st;
    const save = api.getSave && api.getSave();
    if (save && save.nwcRaidLast && save.nwcRaidLast.key === R.win.id + '#' + (st.round && st.round.n)) { save.nwcRaidLast.settled = true; if (api.persist) api.persist(); }
    // Drop rule: every pilot in the fight who landed at least one hit, even if their team was down at the KO.
    // NWC-EVENT (REMOVE: pt699u final blow → victory finale; pilots with no hits get the finale too, then the no-drop card)
    const noDrop = (Number(((st.round || {}).dmg || {})[R.me]) || 0) < 1;
    preloadKoImage();
    await finalBlow(host);
    if (raid !== R) return;
    hideFightMan(host);
    if (noDrop) { R.view = 'nodrop'; R.ending = true; runFinale(host, st, () => renderNoDrop(host, st)); return; }
    if (raid === R) winRaid(host, st);
  }
  async function endLost(host, why) {
    const R = raid;
    if (!R || R.ending) return;
    stopRaidTick();
    const st0 = await net.load(R.win.id);
    if (!(st0 && st0.round && st0.round.result)) {
      await netPatch(R.win.id, 'round/result', 'lost');
      await netPatch(R.win.id, 'round/lostWhy', why || 'time');
    }
    const st = (await net.load(R.win.id)) || R.st;
    const save = api.getSave && api.getSave();
    if (save && save.nwcRaidLast && save.nwcRaidLast.key === R.win.id + '#' + (st.round && st.round.n)) { save.nwcRaidLast.settled = true; if (api.persist) api.persist(); }
    R.st = st;
    R.view = 'lost';
    renderLost(host, st);
  }

  function failRaid(el) {
    playNwcSfx('koLine');
    if (api.toast) api.toast('The raid timer ran out.', 'warn');
    if (el) {
      const q = el.querySelector('#nwc-quorum');
      if (q) q.textContent = 'Raid failed — time is up.';
    }
  }
  // NWC-EVENT (REMOVE: win flow, KO scene, totals, drop, cleared screen, tee picker, event shop wiring)
  function fxBits() {
    const bits = [];
    for (let i = 0; i < 36; i++) {
      const x = Math.round(Math.random() * 100);
      const delay = (Math.random() * 1.6).toFixed(2);
      const dur = (1.8 + Math.random() * 1.6).toFixed(2);
      const c = ['#E9160D', '#FF7307', '#FDE68A', '#F8FAFC', '#1E64EB', '#FCA5A5'][i % 6];
      bits.push(`<i class="nwc-confetti" style="left:${x}%;background:${c};animation-delay:${delay}s;animation-duration:${dur}s"></i>`);
    }
    for (let i = 0; i < 6; i++) {
      const x = 12 + i * 15 + Math.round(Math.random() * 6);
      const delay = (0.2 + i * 0.35).toFixed(2);
      bits.push(`<i class="nwc-fw" style="left:${x}%;animation-delay:${delay}s"></i>`);
    }
    return bits.join('');
  }

  async function winRaid(el, st) {
    if (raid && raid.ending) return;
    if (raid) raid.ending = true;
    stopRaidTick();
    const save = api.getSave && api.getSave();
    if (!save) return;
    setGymCooldown(raid && raid.win);
    const claimedKey = 'nwcClaim:' + (st && st.id) + ':' + uid();
    save.nwcClaims = save.nwcClaims || {};
    let drop = null, cloth = null, badgeNew = false;
    if (!save.nwcClaims[claimedKey]) {
      const roll = rollDrop(Math.random);
      const d = api.makeMonDrone(roll.mon, {
        rarity: (window.WS_MONSTERS || []).find(m => m.num === roll.mon)?.rarity || 'rare',
        sex: Math.random() < 0.5 ? 'f' : 'm',
        shiny: roll.shiny,
        origin: originOf(),
        caughtPlace: isTest() ? 'NWC test raid (preview — saved to your real cloud save)' : 'Northeast Whoop Champs, The Craftsman Inn',
        nwcVariant: true,
        red: roll.red,
        preview: isTest()
      });
      if (d) {
        d.nwcVariant = true;
        if (roll.red) d.red = true;
        if (isTest()) d.preview = true;
        d.name = speciesName(d.mon, true);
        save.drones = save.drones || [];
        save.drones.push(d);
        drop = d;
        if (api.markDex) api.markDex(d.mon, true, d.shiny);
      }
      cloth = pickUnusedDrop(save);
      awardClothes(save, cloth.key);
      badgeNew = awardBadge(save);
      save.nwcClaims[claimedKey] = { at: Date.now(), mon: roll.mon, red: roll.red, shiny: roll.shiny, cloth: cloth.key };
      if (api.persist) api.persist();
      if (api.refreshDroneViews) api.refreshDroneViews();
    } else {
      const c = save.nwcClaims[claimedKey];
      drop = (save.drones || []).find(x => x && x.origin && x.mon === c.mon && x.shiny === !!c.shiny && !!x.red === !!c.red) || null;
      cloth = CLOTHES_DROPS.find(x => x.key === c.cloth) || CLOTHES_DROPS[0];
    }
    showKoScene(el, st, drop, cloth, badgeNew); // NWC-EVENT pt699u: the finale plays 'celebrate' on its title beat
  }

  function beginKoFromFight(el, st, drop, cloth, badgeNew) {
    hideFightMan(el);
    return showKoScene(el, st, drop, cloth, badgeNew);
  }

  async function showKoScene(el, st, drop, cloth, badgeNew) {
    return runFinale(el, st, () => showTotals(raidHost(el) || el, st, drop, cloth, badgeNew));
  }

  // NWC-EVENT (REMOVE: pt699u victory finale — final blow, stagger, fall, K.O. slam, WEBLEEDMAN DEFEATED title card,
  // championship trophy, then the MVP recap (showTotals) and the drop reveal (showCleared). Art: img/nwc/webleedman-
  // {stagger,fall}.webp, trophy.webp, victory-banner.webp. Tap = next beat, Skip = straight to the totals.)
  const FIN_ART = ['img/nwc/webleedman-stagger.webp', 'img/nwc/webleedman-fall.webp', 'img/nwc/trophy.webp', 'img/nwc/victory-banner.webp', 'img/nwc/webleedman-flinch.webp'];
  let finArtP = null;
  function preloadFinaleArt() {
    if (finArtP) return finArtP;
    finArtP = Promise.all(FIN_ART.map(src => new Promise(res => {
      const im = new Image();
      const done = () => res(im);
      im.onload = () => { if (im.decode) im.decode().then(done, done); else done(); };
      im.onerror = done;
      im.src = src;
    })));
    return finArtP;
  }
  function buzz(p) { if (navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* ignore */ } }
  // Beat 0, still in the arena: the winning hit freezes him in a flinch, white flash, zoom punch, FINAL BLOW! stamp.
  function finalBlow(host) {
    return new Promise(res => {
      preloadFinaleArt();
      const stage = host && host.querySelector && host.querySelector('#nwc-arena');
      const man = stage && stage.querySelector('#nwc-man');
      const root = host && host.querySelector && host.querySelector('#nwc-raid');
      playNwcSfx('impact');
      setTimeout(() => playNwcSfx('koImpact'), 90);
      buzz([60, 40, 140]);
      if (!stage || !man) { setTimeout(res, 300); return; }
      if (raid) clearTimeout(raid.poseTimer);
      const tm = host.querySelector('#nwc-timing-host');
      if (tm) tm.innerHTML = '';
      man.src = 'img/nwc/webleedman-flinch.webp';
      man.classList.remove('flip', 'lunge');
      if (root) root.classList.add('nwc-finishing');
      stage.classList.add('nwc-final-blow');
      stage.insertAdjacentHTML('beforeend', '<div class="nwc-fb-flash" aria-hidden="true"></div><div class="nwc-fb-lines" aria-hidden="true"></div><div class="nwc-fb-stamp">FINAL BLOW!</div>');
      const fx = stage.querySelector('#nwc-fxl');
      if (fx) fx.innerHTML = '';
      setTimeout(res, reducedMotion() ? 350 : 1150);
    });
  }
  function finalePilots(st) {
    const rows = ((st && st.board) || []).filter(r => r && r.name);
    const out = rows.map(r => ({ name: r.name, me: r.uid === uid() }));
    if (!out.length) out.push({ name: pilotName(), me: true });
    return out.slice(0, 8);
  }
  function clearedIn(st) {
    const r = st && st.round;
    const s0 = (r && r.fightStart) || (raid && raid.startedAt) || (st && st.start);
    const e = (r && Number(r.wonAt)) || now();
    return s0 ? fmtMs(Math.max(0, e - s0)) : '';
  }
  function finaleHtml(st) {
    const t = clearedIn(st);
    const pilots = finalePilots(st);
    const dust = [0, 1, 2, 3, 4, 5, 6, 7].map(i => `<i class="nwc-fin-dust" style="left:${8 + i * 12}%;--dx:${(i - 3.5) * 14}px;animation-delay:${(i % 3) * 40}ms"></i>`).join('');
    const where = isTest() ? 'NWC test raid' : 'Northeast Whoop Champs 2027';
    return `<div class="nwc-ko nwc-finale" id="nwc-ko" data-beat="">
      <div class="nwc-fin-shaker">
        <div class="nwc-fin-bg" style="background-image:url('img/nwc/arena.webp')"></div>
        <div class="nwc-fin-rays" aria-hidden="true"></div>
        <div class="nwc-fin-lights" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
        <div class="nwc-fin-stage">
          <img class="nwc-fin-man nwc-fin-stagger" src="img/nwc/webleedman-stagger.webp" alt="WeBleedMan staggers">
          <img class="nwc-fin-man nwc-fin-fall" src="img/nwc/webleedman-fall.webp" alt="WeBleedMan falls">
          <img class="nwc-man nwc-man-ko" id="nwc-man-ko" alt="WeBleedMan knocked out" style="max-width:92%;max-height:72vh;width:auto;height:auto;object-fit:contain;opacity:0;visibility:hidden;">
          <div class="nwc-fin-dusts" aria-hidden="true">${dust}</div>
        </div>
      </div>
      <div class="nwc-fx" aria-hidden="true">${fxBits()}</div>
      <div class="nwc-fin-flash" aria-hidden="true"></div>
      <div class="nwc-fin-ko">K.O.!</div>
      <div class="nwc-fin-title">
        <div class="nwc-fin-name">WEBLEEDMAN</div>
        <div class="nwc-fin-banner"><img src="img/nwc/victory-banner.webp" alt=""><b>DEFEATED!</b></div>
        <div class="nwc-fin-sub">${esc(where)}${t ? ' · raid cleared in ' + esc(t) : ''}</div>
      </div>
      <div class="nwc-fin-trophy">
        <div class="nwc-fin-cup" id="nwc-fin-cup"><i class="nwc-fin-glow" aria-hidden="true"></i><img src="img/nwc/trophy.webp" alt="Championship trophy"></div>
        <div class="nwc-fin-champ">CHAMPIONS</div>
        <div class="nwc-fin-pilots">${pilots.map(p => `<span class="${p.me ? 'me' : ''}">${esc(p.name)}</span>`).join('')}</div>
      </div>
      <div class="nwc-ko-caption">Tap to continue</div>
      <button type="button" class="nwc-fin-skip" id="nwc-fin-skip">Skip ▸▸</button>
    </div>`;
  }
  function finaleBeat(root, name, img) {
    root.classList.add('b-' + name);
    root.setAttribute('data-beat', name);
    if (name === 'stagger') { playNwcSfx('oof'); buzz(40); }
    else if (name === 'fall') playNwcSfx('whoosh');
    else if (name === 'ko') {
      fadeKoIn(img);
      playNwcSfx('koImpact');
      setTimeout(() => playNwcSfx('impact'), 110);
      setTimeout(() => playNwcSfx('crowd'), 260);
      buzz([90, 50, 180]);
    } else if (name === 'title') playNwcSfx('celebrate');
    else if (name === 'trophy') {
      try { if (api.playSfx) api.playSfx('levelup'); } catch (e) { /* ignore */ }
      const cup = root.querySelector('#nwc-fin-cup');
      setTimeout(() => { if (cup && cup.isConnected) playShinySparkleBurst(cup); }, 380);
    }
  }
  async function runFinale(el, st, next) {
    hideFightMan(el);
    await Promise.race([Promise.all([preloadFinaleArt(), preloadKoImage()]), new Promise(r => setTimeout(r, 1200))]);
    const host = fillRaid(el, finaleHtml(st)) || el;
    const root = host.querySelector('#nwc-ko');
    const img = host.querySelector('#nwc-man-ko');
    if (img) { applyKoFit(img, host); void img.offsetWidth; img.src = KO_SRC; }
    const reduced = reducedMotion();
    if (reduced) root.classList.add('reduced');
    const beats = reduced
      ? [['stagger', 600], ['ko', 1000], ['title', 1600], ['trophy', 2000]]
      : [['stagger', 1300], ['fall', 560], ['ko', 2100], ['title', 2700], ['trophy', 3200]];
    const total = beats.reduce((a, b) => a + b[1], 0);
    // Test hook: __nwcKoHoldMs squeezes (or stretches) the whole finale to that length.
    const k = Number.isFinite(window.__nwcKoHoldMs) && window.__nwcKoHoldMs > 0 ? window.__nwcKoHoldMs / total : 1;
    let i = -1, timer = null, done = false;
    const finish = () => {
      if (done) return;
      done = true; clearTimeout(timer);
      if (root && root.isConnected) next();
    };
    const go = n => {
      if (done || !root || !root.isConnected) return;
      clearTimeout(timer);
      i = n;
      if (i >= beats.length) { finish(); return; }
      finaleBeat(root, beats[i][0], img);
      timer = setTimeout(() => go(i + 1), Math.max(60, Math.round(beats[i][1] * k)));
    };
    go(0);
    const t0 = Date.now();
    if (root) {
      root.addEventListener('click', ev => {
        if (ev.target && ev.target.closest && ev.target.closest('#nwc-fin-skip')) return;
        if (Date.now() - t0 < 700) return; // the winning tap shouldn't skip the first beat
        go(i + 1);
      });
      bindButton(root, '#nwc-fin-skip', finish);
    }
    return host;
  }

  function showTotals(el, st, drop, cloth, badgeNew) {
    const boardRows = (st && st.board) || [];
    const me = uid();
    const mine = boardRows.find(r => r.uid === me) || boardRows[0] || { name: pilotName(), dmg: 0 };
    const rank = Math.max(1, boardRows.findIndex(r => r.uid === me) + 1 || 1);
    const team = Math.max(1, Object.keys((st && st.pilots) || {}).length || boardRows.length || 1);
    const totalDmg = Math.round((st && Number.isFinite(st.maxHp) ? (st.maxHp - Math.max(0, st.hp || 0)) : boardRows.reduce((s, r) => s + (r.dmg || 0), 0)));
    const myDmg = Math.round(mine.dmg || 0);
    const started = (raid && raid.startedAt) || (st && st.start) || now();
    const elapsed = Math.max(0, now() - started);
    const board = boardRows.slice(0, 8).map((r, i) =>
      `<div class="nwc-board-row"><span>${i + 1}. ${esc(r.name)}</span><span>${Math.round(r.dmg)}</span></div>`
    ).join('') || `<div class="nwc-board-row"><span>1. ${esc(pilotName())}</span><span>${myDmg}</span></div>`;
    // NWC-EVENT (REMOVE: pt699u MVP card and your-squad recap)
    const mvp = boardRows[0] || { name: pilotName(), dmg: myDmg, uid: me };
    const mvpPct = Math.round(100 * (Number(mvp.dmg) || 0) / Math.max(1, totalDmg));
    const p = raid && raid.tracker && raid.tracker.P && raid.tracker.P[me];
    const squad = (p && p.slots && p.slots.length) ? p.slots.map(s => `<div class="nwc-sq${s.dead ? ' down' : ''}">
        <div class="nwc-sq-art">${miniArt(s.look, 40)}</div><b>${esc(lookName(s.look))}</b>
        <div class="nwc-chip-hp"><i style="width:${Math.round(100 * Math.max(0, s.hp || 0))}%"></i></div>
        <span>${s.dead ? '✖ DOWN' : '✔ SURVIVED'}</span></div>`).join('') : '';
    const survived = p && p.slots ? p.slots.filter(s => !s.dead).length : 0;
    const html = `<div class="nwc-totals nwc-totals-fin" id="nwc-totals">
      <div class="nwc-fin-bg dim" style="background-image:url('img/nwc/arena.webp')"></div>
      <div class="nwc-cleared-kicker">BATTLE TOTALS</div>
      <div class="nwc-cleared-title">WeBleedMan is down!</div>
      <div class="nwc-mvp"><img class="nwc-mvp-cup" src="img/nwc/trophy.webp" alt=""><div class="nwc-mvp-who"><span>👑 MVP${mvp.uid === me ? ' · YOU' : ''}</span><b>${esc(mvp.name || 'Pilot')}</b><small>${Math.round(Number(mvp.dmg) || 0).toLocaleString()} dmg · ${mvpPct}% of his HP</small></div></div>
      <div class="nwc-totals-grid">
        <div><span>Team</span><b>${team}</b></div>
        <div><span>Time</span><b>${esc(fmtMs(elapsed))}</b></div>
        <div><span>Total dmg</span><b>${totalDmg}</b></div>
        <div><span>Your dmg</span><b>${myDmg} <small>#${rank}</small></b></div>
      </div>
      ${squad ? `<div class="nwc-squad-recap"><div class="nwc-board-h">Your squad · ${survived}/${p.slots.length} survived</div><div class="nwc-sq-row">${squad}</div></div>` : ''}
      <div class="nwc-board"><div class="nwc-board-h">Top damage</div>${board}</div>
      <button class="btn-primary" id="nwc-totals-next">Next</button>
    </div>`;
    const host = fillRaid(el, html) || el;
    bindButton(host, '#nwc-totals-next', () => showCleared(host, st, drop, cloth, badgeNew));
  }

  function armDropReveal(host, drop) {
    const art = host.querySelector('#nwc-drop-art');
    const name = host.querySelector('#nwc-drop-name');
    const btn = host.querySelector('#nwc-cleared-ok');
    const reduced = reducedMotion();
    const chargeMs = reduced ? 160 : 1700;
    const flashMs = reduced ? 40 : 200;
    let finished = false, revealing = false;
    const enableNice = () => {
      if (finished) return;
      finished = true;
      if (!btn) return;
      btn.disabled = false;
      btn.removeAttribute('aria-disabled');
      bindButton(host, '#nwc-cleared-ok', () => { if (api.closeTop) api.closeTop(); });
    };
    const reveal = () => {
      if (revealing || finished) return;
      revealing = true;
      if (art) art.dataset.reveal = 'flash';
      const go = () => {
        if (art) art.dataset.reveal = 'shown';
        if (name) name.classList.add('on');
        if (drop && drop.shiny) playDropShinyFx(art);
        if (drop && drop.red) burstBloodDrops(art);
        enableNice();
      };
      setTimeout(go, flashMs);
    };
    const chargeTimer = setTimeout(reveal, chargeMs);
    const skip = ev => {
      if (finished || revealing) return;
      if (ev) ev.stopPropagation();
      clearTimeout(chargeTimer);
      reveal();
    };
    host.addEventListener('click', skip);
    if (btn) btn.addEventListener('click', skip);
  }

  function showCleared(layerEl, st, drop, cloth, badgeNew) {
    const art = drop && api.droneArt ? api.droneArt(drop, 140) : '';
    const rarity = dropRarityLabel(drop);
    const isShiny = !!(drop && drop.shiny);
    const isRed = !!(drop && drop.red);
    const rarityCls = (isRed && isShiny) ? 'rare' : isShiny ? 'uncommon' : isRed ? 'common' : '';
    const html = `<div class="nwc-cleared" id="nwc-cleared">
      <div class="nwc-cleared-kicker">RAID CLEARED</div>
      <div class="nwc-cleared-title">Items received</div>
      <div class="nwc-drop-art nwc-reveal${isRed ? ' is-red' : ''}${isShiny ? ' is-shiny' : ''}" id="nwc-drop-art" data-reveal="charge">
        <div class="nwc-reveal-charge" aria-hidden="true"></div>
        <div class="nwc-reveal-flash" aria-hidden="true"></div>
        <div class="nwc-reveal-sprite" id="nwc-reveal-sprite">${art}${drop ? cornerBadges(drop) : ''}</div>
        <canvas class="nwc-reveal-fx" id="nwc-reveal-fx" aria-hidden="true"></canvas>
      </div>
      <div class="nwc-drop-name" id="nwc-drop-name">${drop ? esc(drop.name) : ''}${rarity ? ` <span class="nwc-rarity-tag ${rarityCls}">${esc(rarity)}</span>` : ''} ${drop ? pills(drop) : ''}</div>
      <div class="muted" style="text-align:center;line-height:1.4;">${drop && drop.preview ? 'Saved to your <b>real cloud save</b> and tagged NWC TEST.' : 'Added to your Drone Bag.'}
        ${cloth ? '<br>Clothing drop: <b>' + esc(cloth.name) + '</b> is in Outfit Changer.' : ''}
        ${badgeNew ? '<br>Event badge unlocked on your pilot card.' : ''}
      </div>
      <button class="btn-primary" id="nwc-cleared-ok" disabled aria-disabled="true">Nice</button>
    </div>`;
    const host = fillRaid(layerEl, html) || layerEl;
    armDropReveal(host, drop);
    return host;
  }

  function fmtMs(ms) {
    const t = Math.max(0, Math.ceil(ms / 1000));
    return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function wireShop(el, s) {
    if (!s || s.kind !== 'nwcshop' || !el) return;
    const banner = el.querySelector('.merch-banner');
    if (banner) {
      banner.classList.add('nwc-banner');
      banner.innerHTML = `<img class="nwc-shop-logo" src="img/nwc/logo-webleed.webp" alt="weBLEEDfpv"><div class="merch-banner-sub">NORTHEAST WHOOP CHAMPS · POP-UP SHOP</div>`;
    }
    const meta = el.querySelector('.shop-meta');
    if (meta) meta.textContent = 'WeBleed pop-up shop · Champs Tee $H 120 (color picker) · Hoodie $H 220 · Cap $H 110 · Socks $H 70 · Sweatband $H 55.';
    paintTeePicker(el);
  }
  function paintTeePicker(el) {
    const save = api.getSave && api.getSave();
    if (!save || !api.isClothOwned || !api.isClothOwned('top', 'nwc_champs_tee')) {
      const old = el.querySelector('#nwc-tee-picker');
      if (old) old.remove();
      return;
    }
    let box = el.querySelector('#nwc-tee-picker');
    if (!box) {
      box = document.createElement('div');
      box.id = 'nwc-tee-picker';
      box.className = 'nwc-tee-picker';
      const row = el.querySelector('[data-srow="top:nwc_champs_tee"]');
      if (row && row.parentNode) row.parentNode.insertBefore(box, row.nextSibling);
      else el.appendChild(box);
    }
    const cur = (save.avatar && save.avatar.topColor) || TEE_DEFAULT;
    box.innerHTML = `<div class="muted" style="font-size:11px;font-weight:800;margin-bottom:6px;">FABRIC COLOR (print stays)</div>` +
      TEE_COLORS.map(c => `<button type="button" class="nwc-swatch${c.toLowerCase() === String(cur).toLowerCase() ? ' on' : ''}" data-color="${c}" style="background:${c}" title="${c}"></button>`).join('');
    box.querySelectorAll('.nwc-swatch').forEach(b => b.onclick = () => {
      save.avatar = save.avatar || {};
      save.avatar.top = 'nwc_champs_tee';
      save.avatar.topColor = b.dataset.color;
      if (api.persist) api.persist();
      if (api.toast) api.toast('Champs Tee color saved.', 'good');
      paintTeePicker(el);
      if (window.WS_PLAYER && api.drawHudPortrait) api.drawHudPortrait();
    });
  }

  function isEventGym(s) { return !!(s && (s.kind === 'nwcgym' || s.id === 'nwc-gym')); }
  function isEventShop(s) { return !!(s && (s.kind === 'nwcshop' || s.id === 'nwc-shop')); }

  // NWC-EVENT (REMOVE: public API, window.__ws.nwc* test hooks, window.NWC export)
  function attach(next) {
    api = Object.assign(api, next || {});
    setTimeout(() => { try { settleLast(); } catch (e) { /* ignore */ } }, 3000);
    try { if (api.refreshSpots) api.refreshSpots(true); } catch (e) { /* map may not be ready yet */ }
    if (window.__ws) {
      Object.assign(window.__ws, {
        nwcOn, nwcIsTest: isTest, nwcStartTestHere: startTestHere, nwcEndTest: endTest,
        nwcSpawnRaidNow: spawnRaidNow, nwcVenue: venue, nwcWindow: currentWindow, nwcNextWindow: nextWindow,
        nwcShinyOdds: shinyOdds, nwcMonSrc: monSrc, nwcRollDrop: rollDrop, nwcRaidMaxHp: raidMaxHp,
        nwcQuorum: quorumNeeded, nwcDbPath: dbPath, nwcCornerBadges: cornerBadges,
        nwcInRaidZone: inRaidZone, nwcOpenGym: openGym, nwcDropWeights: () => ({ red: TIER_W.red / TIER_SUM, shiny: TIER_W.shiny / TIER_SUM, redshiny: TIER_W.redshiny / TIER_SUM }),
        nwcGymCoolingMs: gymCoolingMs, nwcSetGymCooldown: setGymCooldown, nwcShowKo: showKoScene, nwcShowTotals: showTotals, nwcShowCleared: showCleared, nwcFillRaid: fillRaid,
        nwcBeginKoFromFight: beginKoFromFight, nwcPreloadKo: preloadKoImage
      });
    }
  }

  window.NWC = {
    attach, on: nwcOn, isTest, startTestHere, endTest, spawnRaidNow,
    venue, currentWindow, nextWindow, monSrc, shinyOdds, decorateSpawns, injectSpots,
    shopInventory, settingsHtml, wireSettings, wireShop, openGym, openRaid, showRespawn,
    gymCoolingMs, setGymCooldown, clearGymCooldown, showKoScene, showTotals, showCleared, fillRaid, bindButton, openNwcTiming, nwcTimingConfig,
    preloadKoImage, hideFightMan, beginKoFromFight, dropRarityLabel,
    isEventGym, isEventShop, inRaidZone, inRing, cornerBadges, pills,
    hardOff, speciesName, isWebleedNum, rollDrop, dbPath, raidMaxHp, quorumNeeded,
    previewParty, roundHp, roundPhase, lobbyMs, roundMs,
    model: { hitDamage, pilotDps, roundMaxHp, teamTracker, entriesOf, rosterSig, teamPower, rosterOrder, sampleTiming, sampleCycleMs, powMult, rngFrom, SKILL, SCALE, BOSS, LOBBY_MS, ROUND_MS, MAX_FX },
    dropWeights: { red: TIER_W.red / TIER_SUM, shiny: TIER_W.shiny / TIER_SUM, redshiny: TIER_W.redshiny / TIER_SUM },
    TEE_DEFAULT, TEE_COLORS, SPECIES, JOIN_M, RING_M, LIVE_START, LIVE_END, INN, KEY
  };
})();
