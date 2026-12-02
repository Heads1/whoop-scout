/* Whoop Scout — local solar day/night, Open-Meteo live weather & lightweight canvas overlays */
(function () {
  'use strict';
  const CACHE_KEY = 'whoopscout.weather.v2';
  const REFRESH_MS = 45 * 60 * 1000;
  const ENV_CELL_LAT = 0.09;   // ~10 km shared weather/solar region cell
  const ENV_CELL_LON = 0.12;
  function envBucketMs() {
    const mins = (window.WS_DATA && window.WS_DATA.SPAWN_BALANCE && window.WS_DATA.SPAWN_BALANCE.bucketMinutes) || 10;
    return mins * 60 * 1000;
  }
  function quantizeEnvPos(p) {
    const lat = Number(p && p.lat) || 40.7812;
    const lon = Number(p && p.lon) || -73.9665;
    const ex = Math.floor(lon / ENV_CELL_LON);
    const ey = Math.floor(lat / ENV_CELL_LAT);
    return { ex, ey, lat: (ey + 0.5) * ENV_CELL_LAT, lon: (ex + 0.5) * ENV_CELL_LON, key: `${ex}:${ey}` };
  }
  function currentBucketStart(nowMs) {
    const bMs = envBucketMs();
    const bucket = Math.floor((nowMs || Date.now()) / bMs);
    return { bucket, startMs: bucket * bMs };
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  function distKm(a, b) {
    const R = 6371, r = Math.PI / 180;
    const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  }

  // ------------------------------------------------------------------ color helpers
  function hexRgb(h) {
    const s = h.replace('#', '');
    const n = parseInt(s.length === 3 ? s.replace(/./g, c => c + c) : s, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mixRgb(a, b, t) {
    return [Math.round(lerp(a[0], b[0], t)), Math.round(lerp(a[1], b[1], t)), Math.round(lerp(a[2], b[2], t))];
  }
  function rgbHex(c) {
    return '#' + c.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  }
  function blend4(pal, w) {
    const d = hexRgb(pal.day), dn = hexRgb(pal.dawn), dk = hexRgb(pal.dusk), n = hexRgb(pal.night);
    return [
      Math.round(d[0] * w.day + dn[0] * w.dawn + dk[0] * w.dusk + n[0] * w.night),
      Math.round(d[1] * w.day + dn[1] * w.dawn + dk[1] * w.dusk + n[1] * w.night),
      Math.round(d[2] * w.day + dn[2] * w.dawn + dk[2] * w.dusk + n[2] * w.night)
    ];
  }

  // ------------------------------------------------------------------ solar calculator (NOAA equations, offline)
  function computeSolar(date, lat, lon) {
    const dt = date instanceof Date ? date : new Date(date || Date.now());
    const la = clamp(Number(lat) || 40.7812, -89.9, 89.9);
    const lo = Number(lon) || -73.9665;
    const rad = Math.PI / 180;
    const startUtc = Date.UTC(dt.getUTCFullYear(), 0, 0);
    const doy = Math.floor((Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate()) - startUtc) / 86400000);
    const hr = dt.getUTCHours() + dt.getUTCMinutes() / 60 + dt.getUTCSeconds() / 3600;
    const g = (2 * Math.PI / 365) * (doy - 1 + (hr - 12) / 24);
    const eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    const tst = ((hr * 60 + eqTime + 4 * lo) % 1440 + 1440) % 1440;
    const haDeg = tst / 4 - 180;
    const ha = haDeg * rad;
    const latR = la * rad;
    const cosZen = clamp(Math.sin(latR) * Math.sin(decl) + Math.cos(latR) * Math.cos(decl) * Math.cos(ha), -1, 1);
    const altDeg = 90 - Math.acos(cosZen) / rad;
    const isMorning = haDeg < 0;

    let phase = 'day';
    if (altDeg < -6) phase = 'night';
    else if (altDeg < 6) phase = isMorning ? 'dawn' : 'dusk';

    const wDay = smoothstep(-1, 8, altDeg);
    const wNight = 1 - smoothstep(-8, 1, altDeg);
    const wTw = Math.max(0, 1 - wDay - wNight);
    const weights = { day: wDay, dawn: isMorning ? wTw : 0, dusk: isMorning ? 0 : wTw, night: wNight };

    // Sunrise & sunset for today's local calendar date
    let sunrise = null, sunset = null, polar = null;
    const localNoon = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate(), 12, 0, 0);
    const noonDoy = Math.floor((Date.UTC(localNoon.getUTCFullYear(), localNoon.getUTCMonth(), localNoon.getUTCDate()) - Date.UTC(localNoon.getUTCFullYear(), 0, 0)) / 86400000);
    const gNoon = (2 * Math.PI / 365) * (noonDoy - 1);
    const eqNoon = 229.18 * (0.000075 + 0.001868 * Math.cos(gNoon) - 0.032077 * Math.sin(gNoon) - 0.014615 * Math.cos(2 * gNoon) - 0.040849 * Math.sin(2 * gNoon));
    const declNoon = 0.006918 - 0.399912 * Math.cos(gNoon) + 0.070257 * Math.sin(gNoon) - 0.006758 * Math.cos(2 * gNoon) + 0.000907 * Math.sin(2 * gNoon) - 0.002697 * Math.cos(3 * gNoon) + 0.00148 * Math.sin(3 * gNoon);
    const cosH0 = Math.cos(90.833 * rad) / (Math.cos(latR) * Math.cos(declNoon)) - Math.tan(latR) * Math.tan(declNoon);
    if (cosH0 < -1) polar = 'day';
    else if (cosH0 > 1) polar = 'night';
    else {
      const h0Deg = Math.acos(clamp(cosH0, -1, 1)) / rad;
      const utcMid = Date.UTC(localNoon.getUTCFullYear(), localNoon.getUTCMonth(), localNoon.getUTCDate());
      let solarNoonMs = utcMid + (720 - 4 * lo - eqNoon) * 60000;
      while (solarNoonMs - localNoon.getTime() > 43200000) solarNoonMs -= 86400000;
      while (localNoon.getTime() - solarNoonMs > 43200000) solarNoonMs += 86400000;
      sunrise = new Date(solarNoonMs - 4 * h0Deg * 60000);
      sunset = new Date(solarNoonMs + 4 * h0Deg * 60000);
    }

    return { altDeg, isMorning, phase, weights, sunrise, sunset, polar };
  }

  // ------------------------------------------------------------------ weather mapping & Open-Meteo fetch
  const WEATHER_LABELS = {
    clear: 'Clear',
    cloudy: 'Cloudy',
    fog: 'Foggy',
    drizzle: 'Drizzle',
    rain: 'Rain',
    heavy_rain: 'Heavy Rain',
    thunderstorm: 'Thunderstorm',
    snow: 'Snow'
  };
  const PHASE_LABELS = { dawn: 'Dawn', day: 'Day', dusk: 'Dusk', night: 'Night' };

  function mapWeatherCode(code, windGusts, windSpeed) {
    const c = Number(code);
    let condition = 'clear';
    if (c === 0 || c === 1) condition = 'clear';
    else if (c === 2 || c === 3) condition = 'cloudy';
    else if (c === 45 || c === 48) condition = 'fog';
    else if (c === 51 || c === 53 || c === 55 || c === 56 || c === 57) condition = 'drizzle';
    else if (c === 61 || c === 63 || c === 80 || c === 81) condition = 'rain';
    else if (c === 65 || c === 66 || c === 67 || c === 82) condition = 'heavy_rain';
    else if (c === 95 || c === 96 || c === 99) condition = 'thunderstorm';
    else if (c === 71 || c === 73 || c === 75 || c === 77 || c === 85 || c === 86) condition = 'snow';
    const gusts = Number(windGusts);
    const speed = Number(windSpeed);
    const windy = (Number.isFinite(gusts) && gusts >= 35) || (Number.isFinite(speed) && speed >= 30);
    return { condition, windy };
  }

  let liveWeather = {
    condition: 'clear',
    windy: false,
    tempC: null,
    windKmh: null,
    gustsKmh: null,
    precipMm: null,
    code: 0,
    fetchedAt: 0,
    lat: null,
    lon: null,
    source: 'fallback'
  };
  let fetchingWeather = false;

  function loadCachedWeather(q, bucket) {
    try {
      const raw = JSON.parse(localStorage.getItem(`${CACHE_KEY}.${q.ex}.${q.ey}.${bucket}`) || 'null');
      if (!raw || !raw.fetchedAt || raw.bucket !== bucket || raw.cellKey !== q.key) return null;
      return raw;
    } catch (e) { return null; }
  }

  async function fetchWeather(pos, force, skipNetwork) {
    if (!pos || fetchingWeather) return liveWeather;
    const q = quantizeEnvPos(pos);
    const { bucket, startMs } = currentBucketStart();
    const cached = !force && loadCachedWeather(q, bucket);
    if (cached) {
      liveWeather = cached;
      return liveWeather;
    }
    if (!force && liveWeather.fetchedAt && liveWeather.bucket === bucket && liveWeather.cellKey === q.key) {
      return liveWeather;
    }
    if (skipNetwork) {
      liveWeather = Object.assign({}, liveWeather, {
        condition: 'clear', windy: false, source: 'fallback',
        cellKey: q.key, bucket, lat: q.lat, lon: q.lon
      });
      return liveWeather;
    }
    fetchingWeather = true;
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${q.lat.toFixed(4)}&longitude=${q.lon.toFixed(4)}&hourly=weather_code,wind_speed_10m,wind_gusts_10m,temperature_2m&current=weather_code,wind_speed_10m,wind_gusts_10m,precipitation,temperature_2m&timezone=UTC&forecast_days=2`;
      const ctl = new AbortController();
      const to = setTimeout(() => ctl.abort(), 10000);
      const res = await fetch(url, { signal: ctl.signal });
      clearTimeout(to);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      // Sample at the shared bucket-start UTC hour so all devices in the region cell & bucket agree.
      const targetIsoHour = new Date(Math.floor(startMs / 3600000) * 3600000).toISOString().slice(0, 13) + ':00';
      const hr = json && json.hourly;
      const hi = (hr && Array.isArray(hr.time)) ? hr.time.indexOf(targetIsoHour) : -1;
      const cur = json && json.current;
      let code, ws, wg, tc, precip;
      if (hi >= 0 && hr.weather_code && hr.weather_code[hi] != null) {
        code = Number(hr.weather_code[hi]);
        ws = hr.wind_speed_10m ? Number(hr.wind_speed_10m[hi]) : null;
        wg = hr.wind_gusts_10m ? Number(hr.wind_gusts_10m[hi]) : null;
        tc = hr.temperature_2m ? Number(hr.temperature_2m[hi]) : null;
        precip = cur && cur.precipitation != null ? Number(cur.precipitation) : null;
      } else if (cur && cur.weather_code != null) {
        code = Number(cur.weather_code);
        ws = cur.wind_speed_10m != null ? Number(cur.wind_speed_10m) : null;
        wg = cur.wind_gusts_10m != null ? Number(cur.wind_gusts_10m) : null;
        tc = cur.temperature_2m != null ? Number(cur.temperature_2m) : null;
        precip = cur.precipitation != null ? Number(cur.precipitation) : null;
      } else {
        throw new Error('Missing weather');
      }
      const mapped = mapWeatherCode(code, wg, ws);
      liveWeather = {
        condition: mapped.condition,
        windy: mapped.windy,
        tempC: Number.isFinite(tc) ? tc : null,
        windKmh: Number.isFinite(ws) ? ws : null,
        gustsKmh: Number.isFinite(wg) ? wg : null,
        precipMm: Number.isFinite(precip) ? precip : null,
        code,
        fetchedAt: Date.now(),
        bucket,
        cellKey: q.key,
        lat: q.lat,
        lon: q.lon,
        source: 'live'
      };
      try { localStorage.setItem(`${CACHE_KEY}.${q.ex}.${q.ey}.${bucket}`, JSON.stringify(liveWeather)); } catch (e) { }
    } catch (e) {
      // Silent fallback to clear on any error or offline state.
      liveWeather = {
        condition: 'clear',
        windy: false,
        tempC: null,
        windKmh: null,
        gustsKmh: null,
        precipMm: null,
        code: 0,
        fetchedAt: Date.now(),
        bucket,
        cellKey: q.key,
        lat: q.lat,
        lon: q.lon,
        source: 'fallback'
      };
    } finally {
      fetchingWeather = false;
    }
    return liveWeather;
  }

  // ------------------------------------------------------------------ MapLibre day/dawn/dusk/night palette (t200u mint-sage & slate-teal)
  const THEME = {
    sky:         { day: '#7CC8F6', dawn: '#6F9ED8', dusk: '#5F66B5', night: '#101F3F' },
    horizon:     { day: '#DCF0FF', dawn: '#F4CEB4', dusk: '#EB9B82', night: '#244070' },
    fog:         { day: '#D9EEFC', dawn: '#E6D6CE', dusk: '#DDA69B', night: '#1E355E' },
    appGround:   { day: '#7AC48E', dawn: '#6FA185', dusk: '#4D656D', night: '#182C4A' },
    background:  { day: '#8FD39E', dawn: '#7DB290', dusk: '#567172', night: '#1B304D' },
    residential: { day: '#83C794', dawn: '#75A788', dusk: '#4F696B', night: '#1F3656' },
    sand:        { day: '#C2CA96', dawn: '#AEAE8B', dusk: '#7E7F74', night: '#253D5E' },
    aeroway:     { day: '#7DA299', dawn: '#728F8D', dusk: '#566972', night: '#23385A' },
    hospital:    { day: '#94BA9F', dawn: '#859F92', dusk: '#63767D', night: '#263C5E' },
    park:        { day: '#5EB478', dawn: '#51936D', dusk: '#3A6D60', night: '#194552' },
    parkLine:    { day: '#3E8E5A', dawn: '#3D7657', dusk: '#2D5950', night: '#245F6C' },
    wood:        { day: '#489B67', dawn: '#407F5E', dusk: '#2F5C53', night: '#153B47' },
    grass:       { day: '#68BD7F', dawn: '#5B9C73', dusk: '#407464', night: '#1E4C58' },
    pitch:       { day: '#55AB73', dawn: '#4B8E69', dusk: '#36675B', night: '#1C4854' },
    school:      { day: '#7EBC8E', dawn: '#719F82', dusk: '#4E6B6B', night: '#223E5C' },
    wetland:     { day: '#539B7C', dawn: '#4A8272', dusk: '#356162', night: '#174052' },
    water:       { day: '#3F88B8', dawn: '#3D79A6', dusk: '#315C8C', night: '#13345E' },
    waterway:    { day: '#4C95C2', dawn: '#4884B0', dusk: '#3A6798', night: '#1A457C' },
    building:    { day: '#8BA6A4', dawn: '#7E9196', dusk: '#5E6B7B', night: '#2B4265' },
    bldgLine:    { day: '#6B8688', dawn: '#63757C', dusk: '#4A5768', night: '#3B5784' },
    roadMinor:   { day: '#4B6472', dawn: '#465D6D', dusk: '#394D61', night: '#3D5B80' },
    roadMajor:   { day: '#C4AA6A', dawn: '#BA9B6A', dusk: '#AE8363', night: '#637FA8' },
    roadMway:    { day: '#D1A358', dawn: '#C6955C', dusk: '#BA7E5C', night: '#6F8BB4' },
    roadCase:    { day: '#79979A', dawn: '#6E868C', dusk: '#546676', night: '#243857' },
    roadMajorCs: { day: '#5E726B', dawn: '#586968', dusk: '#495664', night: '#2D4468' },
    roadArea:    { day: '#5D7B82', dawn: '#546E78', dusk: '#435769', night: '#283F61' },
    rail:        { day: '#5A7078', dawn: '#556772', dusk: '#485668', night: '#3E5780' },
    label:       { day: '#385258', dawn: '#394E58', dusk: '#CBD5E1', night: '#94B4D8' },
    light:       { day: '#F5FAFF', dawn: '#FFD6B0', dusk: '#FFB49A', night: '#648FD4' },
    ring:        { day: '#0EA5E9', dawn: '#F97316', dusk: '#FB923C', night: '#38BDF8' }
  };

  function weatherTint(rgb, w, cond, nightAmt) {
    if (cond === 'clear' || cond === 'wind') return rgb;
    const targetDay = {
      cloudy: [200, 214, 228],
      fog: [228, 238, 245],
      drizzle: [164, 188, 212],
      rain: [148, 174, 202],
      heavy_rain: [132, 158, 188],
      thunderstorm: [112, 134, 168],
      snow: [232, 242, 250]
    }[cond];
    const targetNight = {
      cloudy: [38, 56, 86],
      fog: [54, 78, 114],
      drizzle: [30, 50, 82],
      rain: [26, 46, 78],
      heavy_rain: [22, 40, 70],
      thunderstorm: [20, 34, 62],
      snow: [56, 84, 128]
    }[cond];
    const amt = { cloudy: 0.25, fog: 0.56, drizzle: 0.36, rain: 0.45, heavy_rain: 0.54, thunderstorm: 0.62, snow: 0.44 }[cond] || 0;
    const tgt = mixRgb(targetDay, targetNight, nightAmt);
    return mixRgb(rgb, tgt, amt);
  }

  let lastMapSig = '';
  function setLayerPaint(map, id, prop, val) {
    if (!map.getLayer(id)) return;
    try { map.setPaintProperty(id, prop, val); } catch (e) { }
  }

  function snowTint(rgb, cond, nightAmt, amt) {
    if (cond !== 'snow') return rgb;
    const frost = mixRgb([244, 249, 255], [148, 174, 208], nightAmt);
    return mixRgb(rgb, frost, amt);
  }

  function applyMapTheme(map, state, force) {
    const w = state.weights;
    const cond = state.weather;
    const nightK = w.night;
    const sig = `${w.day.toFixed(2)},${w.dawn.toFixed(2)},${w.dusk.toFixed(2)},${w.night.toFixed(2)}|${cond}|${state.windy ? 1 : 0}`;

    // Always keep DOM classes/CSS vars synced for marker glows & lit hero
    const app = document.getElementById('app');
    if (app) {
      app.classList.remove('env-dawn', 'env-day', 'env-dusk', 'env-night', 'env-windy', 'env-snow');
      app.classList.add('env-' + state.timeOfDay);
      if (state.windy && state.fxEnabled) app.classList.add('env-windy');
      if (cond === 'snow') app.classList.add('env-snow');
      app.style.setProperty('--night-k', nightK.toFixed(3));
      app.style.setProperty('--dusk-k', w.dusk.toFixed(3));
      app.style.setProperty('--dawn-k', w.dawn.toFixed(3));
      const skyC = rgbHex(weatherTint(blend4(THEME.sky, w), w, cond, nightK));
      const horC = rgbHex(weatherTint(blend4(THEME.horizon, w), w, cond, nightK));
      const grdC = rgbHex(snowTint(blend4(THEME.appGround, w), cond, nightK, 0.7));
      app.style.background = `linear-gradient(180deg, ${skyC} 0%, ${horC} 40%, ${grdC} 41%, ${grdC} 100%)`;
    }

    if (!map || (!force && sig === lastMapSig)) return;
    lastMapSig = sig;

    const skyHex = rgbHex(weatherTint(blend4(THEME.sky, w), w, cond, nightK));
    const horHex = rgbHex(weatherTint(blend4(THEME.horizon, w), w, cond, nightK));
    const fogHex = rgbHex(weatherTint(blend4(THEME.fog, w), w, cond, nightK));
    const fogGround = cond === 'fog' ? 0.94 : (cond === 'rain' || cond === 'heavy_rain' || cond === 'thunderstorm' ? 0.89 : 0.85);
    const softFog = isSoftStopFog();
    try {
      if (map.setSky) map.setSky({
        'sky-color': skyHex,
        'horizon-color': horHex,
        'fog-color': fogHex,
        'sky-horizon-blend': (cond === 'fog' ? 0.82 : 0.65) * (softFog ? 0.78 : 1),
        'horizon-fog-blend': (cond === 'fog' ? 0.90 : 0.75) * (softFog ? 0.70 : 1),
        'fog-ground-blend': (cond === 'fog' ? 0.94 : (cond === 'rain' || cond === 'heavy_rain' || cond === 'thunderstorm' ? 0.86 : 0.78)) * (softFog ? 0.72 : 1)
      });
    } catch (e) { }

    try {
      if (map.setLight) map.setLight({
        anchor: 'viewport',
        color: rgbHex(blend4(THEME.light, w)),
        intensity: Number((0.36 - nightK * 0.08 + (w.dawn + w.dusk) * 0.06).toFixed(2)),
        position: [1.15, 210, 40]
      });
    } catch (e) { }

    const c = (key, snowAmt = 0) => rgbHex(snowTint(blend4(THEME[key], w), cond, nightK, snowAmt));
    const bgHex = c('background', 0.65);
    setLayerPaint(map, 'background', 'background-color', bgHex);
    setLayerPaint(map, 'landuse_residential', 'fill-color', c('residential', 0.68));
    setLayerPaint(map, 'landcover_sand', 'fill-color', c('sand', 0.72));
    setLayerPaint(map, 'aeroway_fill', 'fill-color', c('aeroway', 0.62));
    setLayerPaint(map, 'landuse_hospital', 'fill-color', c('hospital', 0.62));
    setLayerPaint(map, 'park', 'fill-color', c('park', 0.72));
    setLayerPaint(map, 'park', 'fill-outline-color', c('parkLine', 0.52));
    setLayerPaint(map, 'park_outline', 'line-color', c('parkLine', 0.52));
    setLayerPaint(map, 'landcover_wood', 'fill-color', c('wood', 0.68));
    setLayerPaint(map, 'landcover_grass', 'fill-color', c('grass', 0.74));
    setLayerPaint(map, 'landuse_pitch', 'fill-color', c('pitch', 0.7));
    setLayerPaint(map, 'landuse_track', 'fill-color', c('pitch', 0.65));
    setLayerPaint(map, 'landuse_cemetery', 'fill-color', c('pitch', 0.68));
    setLayerPaint(map, 'landuse_school', 'fill-color', c('school', 0.65));
    setLayerPaint(map, 'water', 'fill-color', c('water', 0.14));
    for (const id of ['waterway_tunnel', 'waterway_river', 'waterway_other']) setLayerPaint(map, id, 'line-color', c('waterway', 0.14));

    setLayerPaint(map, 'landcover_wetland', 'fill-color', c('wetland', 0.58));
    setLayerPaint(map, 'landcover_ice', 'fill-color', c('horizon', 0.5));
    setLayerPaint(map, 'road_area_pattern', 'fill-color', c('roadArea', 0.25));
    setLayerPaint(map, 'road_area_pattern', 'fill-opacity', 0.38);
    for (const id of ['boundary_2', 'boundary_3', 'boundary_disputed']) {
      setLayerPaint(map, id, 'line-color', c('roadCase', 0.2));
      setLayerPaint(map, id, 'line-opacity', 0.26);
    }

    const bldg = c('building', 0.36), bldgLn = c('bldgLine', 0.3);
    setLayerPaint(map, 'building', 'fill-color', bldg);
    setLayerPaint(map, 'building', 'fill-outline-color', bldgLn);
    setLayerPaint(map, 'building-3d', 'fill-extrusion-color', bldg);
    setLayerPaint(map, 'building-3d', 'fill-extrusion-opacity', 0.90);

    const minor = c('roadMinor', 0.3), major = c('roadMajor', 0.25), mway = c('roadMway', 0.22);
    const rCase = c('roadCase', 0.32), rMajCase = c('roadMajorCs', 0.26), rail = c('rail', 0.28);
    for (const id of ['road_minor', 'road_service_track', 'road_path_pedestrian', 'bridge_street', 'bridge_service_track', 'bridge_path_pedestrian', 'tunnel_minor', 'tunnel_service_track', 'tunnel_path_pedestrian', 'aeroway_runway', 'aeroway_taxiway']) {
      setLayerPaint(map, id, 'line-color', minor);
    }
    for (const id of ['road_secondary_tertiary', 'road_trunk_primary', 'road_link', 'bridge_secondary_tertiary', 'bridge_trunk_primary', 'bridge_link', 'tunnel_secondary_tertiary', 'tunnel_trunk_primary', 'tunnel_link']) {
      setLayerPaint(map, id, 'line-color', major);
    }
    for (const id of ['road_motorway', 'road_motorway_link', 'bridge_motorway', 'bridge_motorway_link', 'tunnel_motorway', 'tunnel_motorway_link']) {
      setLayerPaint(map, id, 'line-color', mway);
    }
    for (const id of ['road_minor_casing', 'road_service_track_casing', 'bridge_street_casing', 'bridge_service_track_casing', 'bridge_path_pedestrian_casing', 'tunnel_street_casing', 'tunnel_service_track_casing']) {
      setLayerPaint(map, id, 'line-color', rCase);
    }
    for (const id of ['road_secondary_tertiary_casing', 'road_trunk_primary_casing', 'road_motorway_casing', 'road_link_casing', 'road_motorway_link_casing', 'bridge_secondary_tertiary_casing', 'bridge_trunk_primary_casing', 'bridge_motorway_casing', 'bridge_link_casing', 'bridge_motorway_link_casing', 'tunnel_secondary_tertiary_casing', 'tunnel_trunk_primary_casing', 'tunnel_motorway_casing', 'tunnel_link_casing', 'tunnel_motorway_link_casing']) {
      setLayerPaint(map, id, 'line-color', rMajCase);
    }
    for (const id of ['road_major_rail', 'road_major_rail_hatching', 'road_transit_rail', 'road_transit_rail_hatching', 'bridge_major_rail', 'bridge_major_rail_hatching', 'bridge_transit_rail', 'bridge_transit_rail_hatching', 'tunnel_major_rail', 'tunnel_major_rail_hatching', 'tunnel_transit_rail', 'tunnel_transit_rail_hatching']) {
      setLayerPaint(map, id, 'line-color', rail);
    }

    // Dim any symbol label layers if present
    try {
      const styleLayers = (map.getStyle && map.getStyle().layers) || [];
      const lblC = c('label', 0.2);
      for (const lyr of styleLayers) {
        if (lyr.type === 'symbol') {
          setLayerPaint(map, lyr.id, 'text-color', lblC);
          setLayerPaint(map, lyr.id, 'text-opacity', 0.55);
        }
      }
    } catch (e) { }

    const ringC = c('ring');
    setLayerPaint(map, 'ring-fill', 'fill-color', ringC);
    setLayerPaint(map, 'ring-fill', 'fill-opacity', Number((0.14 + nightK * 0.08).toFixed(2)));
    setLayerPaint(map, 'ring-line', 'line-color', ringC);
    setLayerPaint(map, 'ring-line', 'line-opacity', Number((0.75 + nightK * 0.15).toFixed(2)));

    updateDistanceFog(state);
  }

  function isSoftStopFog() {
    const app = document.getElementById('app');
    return !!(app && app.classList.contains('stops-look-A'));
  }

  let lastFogPos = { x: null, y: null, pitch: 62 };
  function updateDistanceFog(state, heroPt, pitchDeg) {
    const el = document.getElementById('distance-fog');
    if (!el) return;
    const st = state || lastState || computeState();
    const w = st.weights || { day: 1, dawn: 0, dusk: 0, night: 0 };
    const cond = st.weather || 'clear';
    const nightK = w.night || 0;
    const fogRgb = weatherTint(blend4(THEME.fog, w), w, cond, nightK);
    const horRgb = weatherTint(blend4(THEME.horizon, w), w, cond, nightK);
    const fogStr = fogRgb[0] + ',' + fogRgb[1] + ',' + fogRgb[2];
    const horStr = horRgb[0] + ',' + horRgb[1] + ',' + horRgb[2];

    const W = window.innerWidth || 412;
    const H = window.innerHeight || 915;
    // Ignore off-screen or behind-camera projections (map.project flips negative when behind a pitched camera during flyTo/easeTo)
    if (heroPt && Number.isFinite(heroPt.x) && Number.isFinite(heroPt.y) &&
        heroPt.x >= -W * 0.15 && heroPt.x <= W * 1.15 &&
        heroPt.y >= -H * 0.15 && heroPt.y <= H * 1.15) {
      lastFogPos.x = clamp(heroPt.x, W * 0.22, W * 0.78);
      lastFogPos.y = clamp(heroPt.y, H * 0.38, H * 0.84);
    }
    if (pitchDeg != null && Number.isFinite(Number(pitchDeg))) {
      lastFogPos.pitch = clamp(Number(pitchDeg), 0, 62);
    }
    const hx = Math.round(lastFogPos.x != null ? lastFogPos.x : W * 0.50) + 'px';
    const hy = Math.round(lastFogPos.y != null ? lastFogPos.y : H * 0.71) + 'px';
    const pitchRatio = clamp(lastFogPos.pitch / 62, 0, 1);

    const wxBoost = cond === 'fog' ? 1.24
      : (cond === 'heavy_rain' || cond === 'thunderstorm' || cond === 'snow') ? 1.14
      : (cond === 'rain' || cond === 'drizzle') ? 1.10
      : cond === 'cloudy' ? 1.05 : 1.0;
    // A: soften the overlay so distant Prop-Stops stay readable, without flattening the 3D depth.
    const softK = isSoftStopFog() ? 0.58 : 1;

    // Linear horizon band (strong at tilted pitch, fades cleanly as pitch flattens)
    const hTop = clamp(0.84 * pitchRatio * wxBoost * softK, 0, 0.96).toFixed(3);
    const hMid = clamp(0.52 * pitchRatio * wxBoost * softK, 0, 0.85).toFixed(3);
    const hLow = clamp(0.20 * pitchRatio * wxBoost * softK, 0, 0.60).toFixed(3);

    // Player-centered radial distance fog (always active, scales cleanly for both tilted & flat pitches)
    const rx = Math.round(lerp(76, 108, pitchRatio));
    const ry = Math.round(lerp(56, 66, pitchRatio));
    const clearPad = isSoftStopFog() ? 10 : 0;
    const midPad = isSoftStopFog() ? 8 : 0;
    const outerPad = isSoftStopFog() ? 4 : 0;
    const clearStop = Math.min(70, Math.round(lerp(34, 42, pitchRatio) + clearPad));
    const midStop = Math.min(88, Math.round(lerp(66, 70, pitchRatio) + midPad));
    const outerStop = Math.min(97, Math.round(lerp(88, 92, pitchRatio) + outerPad));
    const rMid = clamp(0.20 * wxBoost * softK, 0, 0.55).toFixed(3);
    const rOut = clamp(0.50 * wxBoost * softK, 0, 0.80).toFixed(3);
    const rEdge = clamp(0.72 * wxBoost * softK, 0, 0.92).toFixed(3);

    el.style.background =
      `linear-gradient(180deg, rgba(${horStr},${hTop}) 0%, rgba(${fogStr},${hMid}) 15%, rgba(${fogStr},${hLow}) 33%, rgba(${fogStr},0) 53%), ` +
      `radial-gradient(ellipse ${rx}% ${ry}% at ${hx} ${hy}, rgba(${fogStr},0) ${clearStop}%, rgba(${fogStr},${rMid}) ${midStop}%, rgba(${fogStr},${rOut}) ${outerStop}%, rgba(${fogStr},${rEdge}) 100%)`;
    el.dataset.fogHex = rgbHex(fogRgb);
    el.dataset.pitch = String(Math.round(lastFogPos.pitch));
  }

  // ------------------------------------------------------------------ lightweight canvas weather overlay
  function createWeatherCanvas() {
    let canvas = null, ctx = null, raf = 0, lastT = 0, active = false;
    let width = 412, height = 915, dpr = 1;
    let particles = [], splashes = [], fogBands = [];
    let cfg = { weather: 'clear', windy: false, nightK: 0, fxEnabled: true, hidden: false, paused: false };
    let nextFlashAt = 0, flashStart = 0;

    function resize() {
      if (!canvas) return;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = Math.max(320, window.innerWidth || 412);
      height = Math.max(480, window.innerHeight || 915);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
    }

    function seedPool() {
      particles = []; splashes = []; fogBands = [];
      const cond = cfg.weather;
      const windy = cfg.windy;
      if (!cfg.fxEnabled) return;

      const dropCount = cond === 'drizzle' ? 38 : cond === 'rain' ? 66 : cond === 'heavy_rain' ? 102 : cond === 'thunderstorm' ? 92 : 0;
      for (let i = 0; i < dropCount; i++) {
        particles.push({
          kind: 'drop',
          x: Math.random() * (width + 160) - 80,
          y: Math.random() * height,
          len: cond === 'drizzle' ? 12 + Math.random() * 10 : cond === 'heavy_rain' || cond === 'thunderstorm' ? 20 + Math.random() * 16 : 16 + Math.random() * 12,
          vy: cond === 'drizzle' ? 380 + Math.random() * 140 : cond === 'heavy_rain' || cond === 'thunderstorm' ? 720 + Math.random() * 240 : 540 + Math.random() * 180,
          vx: (windy ? 185 : 55) + Math.random() * 35,
          a: cond === 'drizzle' ? 0.30 + Math.random() * 0.18 : 0.38 + Math.random() * 0.22,
          w: cond === 'heavy_rain' || cond === 'thunderstorm' ? 1.8 : 1.45
        });
      }
      if (cond === 'rain' || cond === 'heavy_rain' || cond === 'thunderstorm') {
        const sc = cond === 'rain' ? 10 : 18;
        for (let i = 0; i < sc; i++) {
          splashes.push({ x: Math.random() * width, y: height * (0.45 + Math.random() * 0.5), t: Math.random(), dur: 0.35 + Math.random() * 0.25 });
        }
      }
      if (cond === 'snow') {
        for (let i = 0; i < 54; i++) {
          particles.push({
            kind: 'snow',
            x: Math.random() * width,
            y: Math.random() * height,
            r: 1.8 + Math.random() * 2.5,
            vy: 34 + Math.random() * 38,
            vx: (windy ? 68 : 8) + (Math.random() - 0.5) * 14,
            phase: Math.random() * Math.PI * 2,
            amp: 12 + Math.random() * 18,
            a: 0.45 + Math.random() * 0.42
          });
        }
      }
      if (cond === 'fog') {
        for (let i = 0; i < 9; i++) {
          fogBands.push({
            x: Math.random() * width,
            y: height * (0.12 + (i / 9) * 0.78),
            rx: 170 + Math.random() * 150,
            ry: 48 + Math.random() * 40,
            vx: (i % 2 ? 1 : -1) * (10 + Math.random() * 12),
            a: 0.24 + Math.random() * 0.14
          });
        }
      }
      if (cond === 'cloudy') {
        for (let i = 0; i < 4; i++) {
          fogBands.push({
            x: Math.random() * width,
            y: height * (0.08 + i * 0.09),
            rx: 130 + Math.random() * 90,
            ry: 28 + Math.random() * 18,
            vx: 12 + Math.random() * 10,
            a: 0.12
          });
        }
      }
      if (windy) {
        // v0.7: leaves removed (Heads' notes); wind is streak lines only, plus the monster sway.
        for (let i = 0; i < 16; i++) {
          particles.push({
            kind: 'gust',
            x: Math.random() * width,
            y: Math.random() * height,
            vx: 260 + Math.random() * 130,
            vy: 28 + Math.random() * 44,
            sz: 42 + Math.random() * 42,
            rot: Math.random() * Math.PI * 2,
            vr: (Math.random() - 0.5) * 5,
            phase: Math.random() * Math.PI * 2,
            color: '#FFFFFF',
            a: 0.36
          });
        }
      }
      if (cond === 'thunderstorm') {
        const now = performance.now();
        nextFlashAt = now + 2600;
      }
    }

    function shouldAnimate() {
      if (!canvas || !cfg.fxEnabled || cfg.hidden || cfg.paused) return false;
      return cfg.weather !== 'clear' || cfg.windy;
    }

    function drawFrame(now) {
      if (!active) return;
      if (!shouldAnimate()) {
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
        active = false;
        raf = 0;
        return;
      }
      const dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0.016;
      lastT = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const cond = cfg.weather;
      const night = cfg.nightK;

      // Subtle atmospheric fog haze
      if (cond === 'fog') {
        const grad = ctx.createLinearGradient(0, 0, 0, height);
        const col = night > 0.5 ? '176,200,228' : '240,247,252';
        grad.addColorStop(0, `rgba(${col},${0.52 - night * 0.12})`);
        grad.addColorStop(0.5, `rgba(${col},${0.34 - night * 0.08})`);
        grad.addColorStop(1, `rgba(${col},0.14)`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      // Fog / soft cloud wisps
      if (fogBands.length) {
        const col = night > 0.5 ? '186,210,238' : '255,255,255';
        for (const b of fogBands) {
          b.x += b.vx * dt;
          if (b.x - b.rx > width) b.x = -b.rx;
          if (b.x + b.rx < 0) b.x = width + b.rx;
          const g = ctx.createRadialGradient(b.x, b.y, b.ry * 0.2, b.x, b.y, b.rx);
          g.addColorStop(0, `rgba(${col},${b.a * (1 - night * 0.25)})`);
          g.addColorStop(1, `rgba(${col},0)`);
          ctx.fillStyle = g;
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.scale(1, b.ry / b.rx);
          ctx.beginPath();
          ctx.arc(0, 0, b.rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Thunderstorm soft flash
      if (cond === 'thunderstorm') {
        if (now >= nextFlashAt) {
          flashStart = now;
          nextFlashAt = now + 5500 + Math.random() * 5500;
        }
        const elapsed = now - flashStart;
        if (flashStart && elapsed >= 0 && elapsed < 360) {
          const p = elapsed < 90 ? elapsed / 90 : elapsed < 170 ? 1 - (elapsed - 90) / 80 : elapsed < 240 ? 0.7 : Math.max(0, 0.7 * (1 - (elapsed - 240) / 120));
          ctx.fillStyle = `rgba(226, 238, 255, ${(p * 0.22).toFixed(3)})`;
          ctx.fillRect(0, 0, width, height);
        }
      }

      // Particles: rain, snow, wind leaves & gusts
      const dropCol = night > 0.5 ? '186,226,255' : '56,130,214';
      for (const p of particles) {
        if (p.kind === 'drop') {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.y > height + 30) { p.y = -30; p.x = Math.random() * (width + 140) - 70; }
          if (p.x > width + 80) p.x -= width + 160;
          const k = p.len / Math.hypot(p.vx, p.vy);
          ctx.strokeStyle = `rgba(${dropCol},${p.a})`;
          ctx.lineWidth = p.w;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * k, p.y - p.vy * k);
          ctx.stroke();
        } else if (p.kind === 'snow') {
          p.phase += dt * 1.8;
          p.x += (p.vx + Math.sin(p.phase) * p.amp) * dt;
          p.y += p.vy * dt;
          if (p.y > height + 10) { p.y = -10; p.x = Math.random() * width; }
          if (p.x > width + 10) p.x = -10;
          if (p.x < -10) p.x = width + 10;
          ctx.fillStyle = `rgba(147,197,253,${(p.a * 0.45).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r + 1.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(255,255,255,${Math.min(0.95, p.a + 0.15).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'leaf') {
          p.phase += dt * 3.2;
          p.x += p.vx * dt;
          p.y += (p.vy + Math.sin(p.phase) * 26) * dt;
          p.rot += p.vr * dt;
          if (p.x > width + 20) { p.x = -20; p.y = Math.random() * height * 0.9; }
          if (p.y > height + 20) { p.y = -15; p.x = Math.random() * width; }
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = p.a;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.sz, p.sz * 0.52, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (p.kind === 'gust') {
          p.x += p.vx * dt;
          p.y += (p.vy + Math.sin(p.phase + now * 0.004) * 14) * dt;
          if (p.x > width + 60) { p.x = -60; p.y = Math.random() * height; }
          if (p.y > height + 20) p.y = -15;
          ctx.strokeStyle = night > 0.5 ? `rgba(186,218,255,${p.a})` : `rgba(255,255,255,${Math.min(0.75, p.a + 0.24)})`;
          ctx.lineWidth = 2.0;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x - p.sz, p.y - 4);
          ctx.quadraticCurveTo(p.x - p.sz * 0.4, p.y + 3, p.x, p.y);
          ctx.stroke();
        }
      }

      // Soft ground splashes
      for (const sp of splashes) {
        sp.t += dt / sp.dur;
        if (sp.t >= 1) {
          sp.t = 0;
          sp.x = Math.random() * width;
          sp.y = height * (0.45 + Math.random() * 0.5);
        }
        const a = (1 - sp.t) * 0.28;
        ctx.strokeStyle = `rgba(${dropCol},${a.toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, 2 + sp.t * 6, 1 + sp.t * 2.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      raf = requestAnimationFrame(drawFrame);
    }

    return {
      attach(el) {
        canvas = el;
        if (!canvas) return;
        ctx = canvas.getContext('2d');
        resize();
        window.addEventListener('resize', resize);
      },
      configure(next) {
        const rebuild = next.weather !== cfg.weather || next.windy !== cfg.windy || next.fxEnabled !== cfg.fxEnabled;
        Object.assign(cfg, next);
        if (rebuild) seedPool();
        if (shouldAnimate()) {
          if (!active) { active = true; lastT = 0; raf = requestAnimationFrame(drawFrame); }
        } else {
          active = false;
          if (raf) { cancelAnimationFrame(raf); raf = 0; }
          if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
      },
      snapshot() {
        return { active, particles: particles.length, leaves: particles.filter(q => q.kind === 'leaf').length, gusts: particles.filter(q => q.kind === 'gust').length, weather: cfg.weather, windy: cfg.windy, fxEnabled: cfg.fxEnabled, paused: cfg.paused, hidden: cfg.hidden };
      }
    };
  }

  // ------------------------------------------------------------------ HUD SVG icon & popover
  function renderEnvIcon(state) {
    const t = state.timeOfDay;
    const w = state.weather;
    const isNight = t === 'night';
    const isDusk = t === 'dusk' || t === 'dawn';

    const sun = isDusk
      ? `<circle cx="15" cy="17" r="6" fill="#FB923C" stroke="#C2410C" stroke-width="1.4"/><path d="M5 19h20" stroke="#F97316" stroke-width="1.8" stroke-linecap="round"/>`
      : `<circle cx="15" cy="15" r="5.5" fill="#FACC15" stroke="#D97706" stroke-width="1.4"/>
         <path d="M15 5v2.3M15 22.7V25M5 15h2.3M22.7 15H25M7.9 7.9l1.6 1.6M20.5 20.5l1.6 1.6M22.1 7.9l-1.6 1.6M9.5 20.5l-1.6 1.6" stroke="#F59E0B" stroke-width="1.7" stroke-linecap="round"/>`;
    const moon = `<path d="M18.5 7.5a7.2 7.2 0 1 0 5.5 11.9 6.2 6.2 0 0 1-5.5-11.9Z" fill="#60A5FA" stroke="#1E3A8A" stroke-width="1.5" stroke-linejoin="round"/>
      <circle cx="22" cy="9" r="1.2" fill="#FDE047"/>`;
    const cloud = (y = 16, fill = '#E2E8F0', stroke = '#475569') =>
      `<path d="M9.5 ${y + 4.5}h11a3.6 3.6 0 0 0 .5-7.1 5 5 0 0 0-9.6-1 3.8 3.8 0 0 0-1.9 8.1Z" fill="${fill}" stroke="${stroke}" stroke-width="1.4" stroke-linejoin="round"/>`;

    let body = '';
    if (w === 'clear') {
      if (state.windy) {
        body = `${isNight ? moon : sun}<path d="M6 21h12a2 2 0 1 0-2-2M8 24.5h9a1.8 1.8 0 1 1-1.8 1.8" fill="none" stroke="#0EA5E9" stroke-width="1.8" stroke-linecap="round"/>`;
      } else body = isNight ? moon : sun;
    } else if (w === 'cloudy') {
      const peek = isNight
        ? `<circle cx="20.5" cy="10" r="3.4" fill="#93C5FD" stroke="#1E3A8A" stroke-width="1.2"/>`
        : `<circle cx="20.5" cy="10" r="3.6" fill="#FACC15" stroke="#D97706" stroke-width="1.2"/>`;
      body = peek + cloud(17);
    } else if (w === 'fog') {
      body = cloud(13, '#F1F5F9', '#64748B') +
        `<path d="M7 20.5h16M9 23.8h12" stroke="#94A3B8" stroke-width="2" stroke-linecap="round"/>`;
    } else if (w === 'drizzle' || w === 'rain' || w === 'heavy_rain') {
      const drops = w === 'drizzle'
        ? `<path d="M11.5 20.5l-1 3M17.5 20.5l-1 3" stroke="#0EA5E9" stroke-width="1.8" stroke-linecap="round"/>`
        : `<path d="M10.5 20.5l-1.2 3.5M15 20.5l-1.2 3.5M19.5 20.5l-1.2 3.5" stroke="#0284C7" stroke-width="1.9" stroke-linecap="round"/>`;
      body = cloud(13.5, w === 'heavy_rain' ? '#CBD5E1' : '#E2E8F0', '#475569') + drops;
    } else if (w === 'thunderstorm') {
      body = cloud(13, '#94A3B8', '#334155') +
        `<polygon points="15.5,18 12.2,23 15,23 13.8,27 18.5,21.5 15.6,21.5" fill="#FACC15" stroke="#B45309" stroke-width="0.9" stroke-linejoin="round"/>`;
    } else if (w === 'snow') {
      body = cloud(12.5, '#F8FAFC', '#64748B') +
        `<g stroke="#0EA5E9" stroke-width="1.6" stroke-linecap="round"><path d="M15 19.2v6.6M12.1 20.9l5.8 3.2M17.9 20.9l-5.8 3.2"/></g>`;
    }
    return `<svg width="26" height="26" viewBox="0 0 30 30">${body}</svg>`;
  }

  // ------------------------------------------------------------------ state manager
  const overlay = createWeatherCanvas();
  let lastState = null;

  function computeState(opts) {
    const o = opts || {};
    const rawPos = o.pos || { lat: 40.7812, lon: -73.9665 };
    const q = quantizeEnvPos(rawPos);
    const { bucket, startMs } = currentBucketStart(o.date ? new Date(o.date).getTime() : Date.now());
    const date = o.date ? new Date(o.date) : new Date(startMs);
    const solar = computeSolar(date, q.lat, q.lon);

    const demoTime = o.demoTime && o.demoTime !== 'auto' ? o.demoTime : null;
    const demoWeather = o.demoWeather && o.demoWeather !== 'auto' ? o.demoWeather : null;

    let timeOfDay = solar.phase;
    let weights = solar.weights;
    if (demoTime && PHASE_LABELS[demoTime]) {
      timeOfDay = demoTime;
      weights = { day: 0, dawn: 0, dusk: 0, night: 0, [demoTime]: 1 };
    }

    let weather = liveWeather.condition || 'clear';
    let windy = !!liveWeather.windy;
    let weatherSource = liveWeather.source || 'fallback';
    if (demoWeather) {
      weatherSource = 'demo';
      if (demoWeather === 'wind') {
        weather = 'clear';
        windy = true;
      } else if (WEATHER_LABELS[demoWeather]) {
        weather = demoWeather;
        // v0.7: a demo override fully decides wind (it used to inherit the live gust flag).
        windy = demoWeather === 'thunderstorm' || demoWeather === 'heavy_rain';
      }
    }

    // Xmas event (data.js XMAS_EVENT.weather): when no demo override is set, the existing snow weather plays as the
    // event weather (same particles, map tint and snow spawn boosts as real snow).
    const eventWeather = !demoWeather && o.eventWeather && WEATHER_LABELS[o.eventWeather] ? o.eventWeather : null;
    if (eventWeather) { weather = eventWeather; windy = false; weatherSource = 'event'; }

    const weatherTags = [weather];
    if (weather === 'drizzle' || weather === 'heavy_rain') weatherTags.push('rain');
    if (windy) weatherTags.push('wind');

    const fxEnabled = o.fxEnabled !== false;
    const state = {
      timeOfDay,
      weights,
      solar,
      weather,
      windy,
      weatherTags,
      weatherSource,
      envCellKey: q.key,
      envBucket: bucket,
      tempC: demoWeather ? null : liveWeather.tempC,
      windKmh: demoWeather === 'wind' ? 28 : demoWeather ? null : liveWeather.windKmh,
      gustsKmh: demoWeather === 'wind' ? 44 : demoWeather ? null : liveWeather.gustsKmh,
      fxEnabled,
      demoOverride: !!(demoTime || demoWeather),
      demoTime: demoTime || 'auto',
      demoWeather: demoWeather || 'auto',
      eventWeather: eventWeather || null
    };
    lastState = state;
    return state;
  }

  function formatConditionTitle(s) {
    const w = s.windy && s.weather === 'clear' ? 'Windy'
      : s.windy ? `${WEATHER_LABELS[s.weather] || 'Clear'} & Windy`
      : (WEATHER_LABELS[s.weather] || 'Clear');
    return `${w} · ${PHASE_LABELS[s.timeOfDay] || 'Day'}`;
  }

  window.WhoopEnv = {
    WEATHER_LABELS,
    PHASE_LABELS,
    quantizeEnvPos,
    currentBucketStart,
    computeSolar,
    mapWeatherCode,
    fetchWeather,
    computeState,
    THEME,
    applyMapTheme,
    updateDistanceFog,
    renderEnvIcon,
    formatConditionTitle,
    attachCanvas: el => overlay.attach(el),
    configureOverlay: (state, opts) => overlay.configure({
      weather: state.weather,
      windy: state.windy,
      nightK: state.weights.night,
      fxEnabled: state.fxEnabled,
      hidden: !!(opts && opts.hidden),
      paused: !!(opts && opts.paused)
    }),
    getOverlaySnapshot: () => overlay.snapshot(),
    getLiveWeather: () => Object.assign({}, liveWeather),
    getState: () => lastState
  };
})();
