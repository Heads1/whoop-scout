/* Northeast Whoop Champs 2027 — event logic.
   Live: Mar 5 00:00–Mar 8 00:00 ET at The Craftsman Inn, trusted time only.
   Test: Settings → Test events (test builds only; inert when WS_CHANNEL=live).
   No raid music. Test raid HP uses nwc/test/... and never mixes with live nwc/raids/... */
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
    if (!allowed()) return false;
    const t = readTest();
    return !!(t && t.on);
  }
  function clockTrusted() {
    if (typeof api.clockTrusted === 'function') return !!api.clockTrusted();
    return true;
  }
  function now() { return (api.trustedNow ? api.trustedNow() : Date.now()); }

  function nwcOn() {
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

  function speciesName(num, nwcVariant) {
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
    return 'img/mon/' + pad + '-' + tag + '.webp';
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

  function startTestHere() {
    if (!allowed()) return false;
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
    if (!allowed()) return '';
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
        <div class="grow"><div style="font-size:13px;font-weight:900;">Scaled test HP</div><div class="muted">Low enough that 1–2 pilots can clear the raid. Leave this on for a solo test.</div></div>
        <button type="button" class="tg ${on && t.scaledHp !== false ? 'on' : ''}" id="st-nwc-hp" ${on ? '' : 'disabled'} aria-pressed="${on && t.scaledHp !== false ? 'true' : 'false'}"></button>
      </div>
      <button class="btn-ghost" id="st-nwc-end" style="margin-top:10px;width:100%;color:#B91C1C;" ${on ? '' : 'disabled'}>End test event</button>
    </div>`;
  }
  function wireSettings(el) {
    if (!el || !allowed()) return;
    const start = el.querySelector('#st-nwc-start');
    const end = el.querySelector('#st-nwc-end');
    const nowBtn = el.querySelector('#st-nwc-now');
    const ivBtn = el.querySelector('#st-nwc-iv10');
    const hp = el.querySelector('#st-nwc-hp');
    if (start) start.onclick = () => startTestHere();
    if (end) end.onclick = () => endTest();
    if (nowBtn) nowBtn.onclick = () => spawnRaidNow();
    if (ivBtn) ivBtn.onclick = () => { setIntervalMin(10); if (api.toast) api.toast('Raids every 10 minutes.', 'good', 'nwc-test'); };
    if (hp) hp.onclick = e => {
      const on = !e.currentTarget.classList.contains('on');
      setScaledHp(on);
      e.currentTarget.classList.toggle('on', on);
      e.currentTarget.setAttribute('aria-pressed', on ? 'true' : 'false');
    };
  }

  function playNwcSfx(name) {
    try {
      const save = api.getSave && api.getSave();
      if (save && save.settings && save.settings.sfx === false) return;
      const a = new Audio('audio/nwc/' + name + '.wav');
      const vol = (save && save.settings && save.settings.sfxVol != null) ? Number(save.settings.sfxVol) : 0.7;
      a.volume = Math.max(0, Math.min(1, vol));
      a.play().catch(() => {});
    } catch (e) { /* ignore */ }
  }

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

  function ensureRaidState(win, nGuess) {
    const maxHp = raidMaxHp(nGuess || 1);
    return {
      id: win.id, start: win.start, end: win.end, maxHp, hp: maxHp,
      pilots: {}, board: [], cleared: false, path: dbPath(win.id)
    };
  }

  async function joinRaid(win) {
    let st = await net.load(win.id);
    if (!st || st.id !== win.id) st = ensureRaidState(win, 1);
    const id = uid();
    st.pilots = st.pilots || {};
    if (!st.pilots[id]) st.pilots[id] = { name: pilotName(), dmg: 0 };
    st.pilots[id].name = pilotName();
    const n = Math.max(1, Object.keys(st.pilots).length);
    if (scaledHp() || !st._hpLocked) {
      const mx = raidMaxHp(n);
      if (!st._hpLocked) {
        const lost = st.maxHp - st.hp;
        st.maxHp = mx;
        st.hp = Math.max(0, mx - lost);
        if (n >= quorumNeeded()) st._hpLocked = !scaledHp();
      }
    }
    await net.save(win.id, st);
    return st;
  }

  async function applyDamage(win, amount) {
    const st = await joinRaid(win);
    if (st.cleared || st.hp <= 0) return st;
    const id = uid();
    const hit = Math.max(0, Math.round(amount));
    st.hp = Math.max(0, st.hp - hit);
    st.pilots[id] = st.pilots[id] || { name: pilotName(), dmg: 0 };
    st.pilots[id].dmg += hit;
    st.board = Object.keys(st.pilots).map(k => ({ uid: k, name: st.pilots[k].name, dmg: st.pilots[k].dmg }))
      .sort((a, b) => b.dmg - a.dmg);
    if (st.hp <= 0) st.cleared = true;
    await net.save(win.id, st);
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

  async function openRaid(win) {
    const st = await joinRaid(win);
    const n = Object.keys(st.pilots || {}).length;
    const need = quorumNeeded(win.start);
    const save = api.getSave();
    const drones = (save && save.drones) || [];
    const active = drones.find(d => save && d.id === save.activeDroneId) || drones[0];
    if (!active) { if (api.toast) api.toast('You need a drone to fight.', 'warn'); return; }
    const moves = (api.movesFor && api.movesFor(active)) || [
      { name: 'Throttle Punch', short: 'Punch', pow: 50 },
      { name: 'Power Loop', short: 'Loop', pow: 90 }
    ];
    const stats = (api.droneStats && api.droneStats(active)) || { dmg: 22, maxHp: 100 };
    let myHp = stats.maxHp || 100;
    raid = { win, st, drone: active, moves, stats, myHp, pose: 'idle', busy: false, ending: false, startedAt: now() };
    preloadKoImage();

    const html = `<div class="nwc-raid" id="nwc-raid">
      <div class="nwc-raid-top">
        <div class="nwc-raid-name">WeBleedMan <span class="muted">???</span></div>
        <div class="nwc-raid-timer" id="nwc-timer"></div>
      </div>
      <div class="nwc-hp"><div class="nwc-hp-fill" id="nwc-hp-fill"></div></div>
      <div class="nwc-hp-label" id="nwc-hp-label"></div>
      <div class="nwc-raid-stage">
        <img id="nwc-man" class="nwc-man" src="img/nwc/webleedman-idle.webp" alt="WeBleedMan">
      </div>
      <div class="nwc-quorum" id="nwc-quorum"></div>
      <div class="nwc-me">
        <div class="nwc-me-art" id="nwc-me-art"></div>
        <div class="nwc-me-hp"><div class="nwc-me-hp-fill" id="nwc-me-fill"></div></div>
      </div>
      <div class="nwc-fight-hint" id="nwc-fight-hint">Choose a move to attack, then tap when the rings overlap.</div>
      <div class="nwc-moves" id="nwc-moves"></div>
      <button class="btn-ghost nwc-leave" id="nwc-leave">Leave raid</button>
      <div id="nwc-timing-host" class="nwc-timing-host"></div>
    </div>`;
    if (api.openLayer) {
      const layer = api.openLayer(html, { bags: false });
      wireRaid(layer, win, need, n);
    } else {
      const wrap = document.createElement('div');
      wrap.className = 'layer-item';
      wrap.innerHTML = `<div class="gscreen">${html}</div>`;
      document.body.appendChild(wrap);
      wireRaid(wrap, win, need, n);
    }
  }

  function wireRaid(el, win, need, n) {
    const paint = () => {
      const st = raid && raid.st;
      if (!st) return;
      const fill = el.querySelector('#nwc-hp-fill');
      const lab = el.querySelector('#nwc-hp-label');
      const tmr = el.querySelector('#nwc-timer');
      const q = el.querySelector('#nwc-quorum');
      const meF = el.querySelector('#nwc-me-fill');
      if (fill) fill.style.width = Math.max(0, 100 * st.hp / st.maxHp) + '%';
      if (lab) lab.textContent = Math.max(0, Math.round(st.hp)) + ' / ' + st.maxHp + ' HP';
      const left = Math.max(0, win.end - now());
      if (tmr) tmr.textContent = fmtMs(left);
      const pn = Object.keys(st.pilots || {}).length;
      if (q) q.textContent = pn >= need ? `${pn} pilot${pn === 1 ? '' : 's'} in the raid` : `Waiting for pilots (${pn}/${need})`;
      if (meF && raid) meF.style.width = Math.max(0, 100 * raid.myHp / (raid.stats.maxHp || 100)) + '%';
      const art = el.querySelector('#nwc-me-art');
      if (art && api.droneArt && raid && !art.dataset.ready) {
        art.innerHTML = api.droneArt(raid.drone, 64);
        art.dataset.ready = '1';
      }
    };
    const movesEl = el.querySelector('#nwc-moves');
    if (movesEl && raid) {
      movesEl.innerHTML = raid.moves.slice(0, 4).map((m, i) =>
        `<button class="nwc-move" data-mv="${i}">${esc(m.short || m.name)} <span>${m.pow || 50}</span></button>`
      ).join('');
      movesEl.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => useMove(+b.dataset.mv, el, win, need));
    }
    const leave = el.querySelector('#nwc-leave');
    if (leave) leave.onclick = () => { stopRaidTick(); if (api.closeTop) api.closeTop(); };
    paint();
    stopRaidTick();
    raidTimer = setInterval(async () => {
      // Audit fix: raid screen closed with Android Back -> stop polling the shared raid every 250 ms.
      if (!el.isConnected) { stopRaidTick(); return; }
      if (!raid || raid.ending) return;
      const fresh = await net.load(win.id);
      if (fresh) raid.st = fresh;
      paint();
      if (now() >= win.end && !(raid.st && raid.st.cleared)) {
        stopRaidTick();
        failRaid(el);
      } else if (raid.st && (raid.st.cleared || raid.st.hp <= 0)) {
        stopRaidTick();
        winRaid(el, raid.st);
      }
    }, 250);
  }

  function stopRaidTick() { if (raidTimer) { clearInterval(raidTimer); raidTimer = null; } }

  async function useMove(i, el, win, need) {
    if (!raid || raid.busy || raid.ending) return;
    const st = raid.st;
    const n = Object.keys(st.pilots || {}).length;
    if (n < need) { if (api.toast) api.toast(`Need ${need} pilots to start dealing damage.`, 'warn'); return; }
    if (st.cleared || st.hp <= 0) return;
    if (now() >= win.end) return;
    raid.busy = true;
    const mv = raid.moves[i] || { pow: 50 };
    openNwcTiming(el, mv, timing => {
      finishMove(i, el, win, need, timing || { mult: 1, tier: 'full' });
    });
  }

  async function finishMove(i, el, win, need, timing) {
    if (!raid || raid.ending) return;
    const st = raid.st;
    if (!st || st.cleared || st.hp <= 0) { raid.busy = false; return; }
    const mv = raid.moves[i] || { pow: 50 };
    const dmgStat = (raid.stats && raid.stats.dmg) || 22;
    const base = Math.max(8, Math.round((mv.pow || 50) * (0.35 + dmgStat / 80) * (0.85 + Math.random() * 0.3)));
    const hit = Math.max(0, Math.round(base * (timing && Number.isFinite(timing.mult) ? timing.mult : 1)));
    const man = el.querySelector('#nwc-man');
    if (hit <= 0) {
      if (api.toast) api.toast('Miss!', 'warn');
      raid.busy = false;
      return;
    }
    if (man) man.src = 'img/nwc/webleedman-flinch.webp';
    playNwcSfx('impact');
    const next = await applyDamage(win, hit);
    raid.st = next;
    if (next.cleared || next.hp <= 0) {
      hideFightMan(el);
      playNwcSfx('koImpact');
      stopRaidTick();
      preloadKoImage();
      setTimeout(() => { if (raid) raid.busy = false; winRaid(el, next); }, 500);
      return;
    }
    setTimeout(() => {
      if (!raid || raid.ending) return;
      if (man) man.src = 'img/nwc/webleedman-punch.webp';
      playNwcSfx('oof');
      const back = Math.round(6 + Math.random() * 10);
      raid.myHp = Math.max(1, raid.myHp - back);
      const fill = el.querySelector('#nwc-me-fill');
      if (fill) fill.style.width = Math.max(0, 100 * raid.myHp / (raid.stats.maxHp || 100)) + '%';
      setTimeout(() => { if (man) man.src = 'img/nwc/webleedman-idle.webp'; if (raid) raid.busy = false; }, 350);
    }, 280);
  }

  function failRaid(el) {
    playNwcSfx('koLine');
    if (api.toast) api.toast('The raid timer ran out.', 'warn');
    if (el) {
      const q = el.querySelector('#nwc-quorum');
      if (q) q.textContent = 'Raid failed — time is up.';
    }
  }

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
    playNwcSfx('celebrate');
    showKoScene(el, st, drop, cloth, badgeNew);
  }

  function beginKoFromFight(el, st, drop, cloth, badgeNew) {
    hideFightMan(el);
    return showKoScene(el, st, drop, cloth, badgeNew);
  }

  async function showKoScene(el, st, drop, cloth, badgeNew) {
    hideFightMan(el);
    await preloadKoImage();
    const html = `<div class="nwc-ko" id="nwc-ko">
      <div class="nwc-fx" aria-hidden="true">${fxBits()}</div>
      <img class="nwc-man nwc-man-ko" id="nwc-man-ko" alt="WeBleedMan knocked out" style="max-width:92%;max-height:72vh;width:auto;height:auto;object-fit:contain;opacity:0;visibility:hidden;">
      <div class="nwc-ko-caption">WE BLEED…</div>
    </div>`;
    const host = fillRaid(el, html) || el;
    const img = host.querySelector('#nwc-man-ko');
    if (img) {
      applyKoFit(img, host);
      void img.offsetWidth;
      const show = () => fadeKoIn(img);
      img.src = KO_SRC;
      if (img.decode) img.decode().then(show).catch(show);
      else if (img.complete && img.naturalWidth) show();
      else img.onload = show;
    }
    const stillKo = () => !!(host && host.querySelector && host.querySelector('#nwc-ko'));
    const holdMs = Number.isFinite(window.__nwcKoHoldMs) ? window.__nwcKoHoldMs : 3500;
    const hold = setTimeout(() => { if (stillKo()) showTotals(host, st, drop, cloth, badgeNew); }, holdMs);
    // Tap to skip after a short beat so it still feels like a hold.
    setTimeout(() => {
      const go = () => { if (!stillKo()) return; clearTimeout(hold); showTotals(host, st, drop, cloth, badgeNew); };
      host.addEventListener('click', go, { once: true });
    }, 900);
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
    const html = `<div class="nwc-totals" id="nwc-totals">
      <div class="nwc-cleared-kicker">BATTLE TOTALS</div>
      <div class="nwc-cleared-title">WeBleedMan is down!</div>
      <div class="nwc-totals-grid">
        <div><span>Team</span><b>${team}</b></div>
        <div><span>Time</span><b>${esc(fmtMs(elapsed))}</b></div>
        <div><span>Total dmg</span><b>${totalDmg}</b></div>
        <div><span>Your dmg</span><b>${myDmg} <small>#${rank}</small></b></div>
      </div>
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

  function attach(next) {
    api = Object.assign(api, next || {});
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
    speciesName, isWebleedNum, rollDrop, dbPath, raidMaxHp, quorumNeeded,
    dropWeights: { red: TIER_W.red / TIER_SUM, shiny: TIER_W.shiny / TIER_SUM, redshiny: TIER_W.redshiny / TIER_SUM },
    TEE_DEFAULT, TEE_COLORS, SPECIES, JOIN_M, RING_M, LIVE_START, LIVE_END, INN, KEY
  };
})();
