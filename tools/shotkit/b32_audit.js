const http = require('http'), fs = require('fs'), path = require('path'), puppeteer = require('puppeteer-core');
const ROOT = path.resolve(__dirname, '../../game-web');
const DEX = path.resolve(__dirname, '../../dex');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); s.end(); return; }
  s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(s);
});
const w = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const BASE = `http://127.0.0.1:${port}/index.html?mock=40.7812,-73.9665&nooverpass=1&noweather=1&noradio=1&fresh=1&autologin=1&starter=1`;
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  try {
    const p = await b.newPage();
    await p.setViewport({ width: 1400, height: 1000 });
    p.on('pageerror', e => { console.error('PAGEERR:', e.stack || e.message); errs.push(e.stack || e.message); });
    await p.goto(BASE, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.WS_PLAYER && window.__ws && __ws.openCustomizer, { timeout: 20000 });
    await w(400);

    // 1. Render all exhaustive contact sheets
    const sheets = await p.evaluate(async () => {
      const PS = window.WS_PLAYER;
      const LONG_HAIRS = ['wolf', 'long_straight', 'long_wavy', 'bob', 'ponytail', 'twintails'];
      const SHORT_HAIRS = ['buzz', 'crop', 'spiky', 'sidepart', 'curly', 'fade', 'bun'];
      const ALL_HATS = ['none', 'cap_fwd', 'cap_back', 'beanie', 'bush', 'cosmic_beanie', 'camo_hat'];
      const ANGLES = ['front', 'front34', 'side', 'back34', 'back'];

      const mk = (hair, hat, hairColor = '#7C4722', body = 'f', bg = '#A7F3D0') => ({
        body, skin: body === 'f' ? '#C68642' : '#F5CBA7', face: 0,
        hair, hairColor, beard: 'none', eyewear: 'none',
        fpvGoggles: false, headphones: false, neckGoggles: false, noseRing: false,
        top: 'pullover_hoodie', topColor: '#0EA5E9', bottom: 'joggers', bottomColor: '#475569',
        shoe: 'sneakers', shoeColor: '#F8FAFC', hat, hatColor: '#22C55E', pack: 'none', bg
      });

      const drawCell = (av, angle, isBust, cw, ch, zoomHead) => new Promise(resolve => {
        const tmp = document.createElement('canvas');
        tmp.width = cw; tmp.height = ch;
        const tctx = tmp.getContext('2d');
        let done = false;
        const go = () => {
          if (done) return;
          tctx.fillStyle = av.bg || '#1e293b';
          tctx.fillRect(0, 0, cw, ch);
          let ok = false;
          if (isBust) {
            ok = PS.composeBust(tctx, cw / 2, ch / 2, Math.min(cw, ch) * 0.44, av, null, go);
          } else if (zoomHead) {
            const full = document.createElement('canvas');
            full.width = 300; full.height = 400;
            ok = PS.composeFull(full.getContext('2d'), 0, 0, 300, 400, av, null, go, { angle });
            if (ok) tctx.drawImage(full, 25, 0, 250, 220, 0, 0, cw, ch);
          } else {
            ok = PS.composeFull(tctx, 0, 0, cw, ch, av, null, go, { angle });
          }
          if (ok) { done = true; resolve(tmp); }
        };
        go();
        setTimeout(() => { if (!done) { done = true; resolve(tmp); } }, 8000);
      });

      const buildSheet = async (title, rows, cols, cellW, cellH, cellFn) => {
        const padTop = 30, padLeft = 148;
        const cv = document.createElement('canvas');
        cv.width = padLeft + cols.length * cellW;
        cv.height = padTop + rows.length * cellH;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 13px monospace';
        ctx.fillText(title, 8, 19);
        for (let c = 0; c < cols.length; c++) {
          ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 11px monospace';
          ctx.fillText(cols[c].label, padLeft + c * cellW + 4, 19);
        }
        for (let r = 0; r < rows.length; r++) {
          ctx.fillStyle = '#cbd5e1'; ctx.font = 'bold 11px monospace';
          ctx.fillText(rows[r].label, 6, padTop + r * cellH + cellH * 0.5);
          for (let c = 0; c < cols.length; c++) {
            const cfg = cellFn(rows[r], cols[c]);
            const tmp = await drawCell(cfg.av, cfg.angle || 'front', !!cfg.bust, cellW, cellH, !!cfg.zoomHead);
            ctx.drawImage(tmp, padLeft + c * cellW, padTop + r * cellH);
          }
        }
        return cv.toDataURL('image/png');
      };

      const out = {};
      out['b32_audit_long_hats_front.png'] = await buildSheet(
        'b32 LONG HAIRS x ALL HATS (front zoom + bust) — Chestnut #7C4722 & Silver #CBD5E1',
        [
          ...LONG_HAIRS.map(h => ({ id: h, color: '#7C4722', label: h + ' BRN' })),
          ...LONG_HAIRS.map(h => ({ id: h, color: '#CBD5E1', label: h + ' SLV' })),
        ],
        [
          ...ALL_HATS.map(ht => ({ id: ht, bust: false, label: ht })),
          { id: 'cap_fwd', bust: true, label: 'BUST cap_fwd' },
          { id: 'beanie', bust: true, label: 'BUST beanie' },
          { id: 'bush', bust: true, label: 'BUST bush' },
        ],
        108, 98,
        (r, c) => ({ av: mk(r.id, c.id, r.color, 'f', '#A7F3D0'), angle: 'front', bust: c.bust, zoomHead: !c.bust })
      );

      out['b32_audit_long_5ang_caps.png'] = await buildSheet(
        'b32 LONG HAIRS x (cap_fwd, cap_back, beanie) x 5 ANGLES (Chestnut #7C4722)',
        [
          ...LONG_HAIRS.map(h => ({ id: h, hat: 'cap_fwd', label: h + ' cap_fwd' })),
          ...LONG_HAIRS.map(h => ({ id: h, hat: 'cap_back', label: h + ' cap_back' })),
          ...LONG_HAIRS.map(h => ({ id: h, hat: 'beanie', label: h + ' beanie' })),
        ],
        ANGLES.map(a => ({ id: a, label: a })),
        108, 98,
        (r, c) => ({ av: mk(r.id, r.hat, '#7C4722', 'f', '#BBF7D0'), angle: c.id, zoomHead: true })
      );

      out['b32_audit_long_5ang_widehats.png'] = await buildSheet(
        'b32 LONG HAIRS x (bush, cosmic_beanie, camo_hat) x 5 ANGLES + hoodup',
        [
          ...LONG_HAIRS.map(h => ({ id: h, hat: 'bush', label: h + ' bush' })),
          ...LONG_HAIRS.map(h => ({ id: h, hat: 'cosmic_beanie', label: h + ' cosmic' })),
          ...LONG_HAIRS.map(h => ({ id: h, hat: 'camo_hat', label: h + ' camo' })),
          { id: 'hoodup', hat: 'cap_fwd', label: 'hoodup (no hat)' },
        ],
        ANGLES.map(a => ({ id: a, label: a })),
        108, 98,
        (r, c) => ({ av: mk(r.id, r.hat, '#7C4722', 'f', '#BBF7D0'), angle: c.id, zoomHead: true })
      );

      out['b32_audit_short_hats_front.png'] = await buildSheet(
        'b32 SHORT HAIRS x ALL HATS (front + bust) — Male Brown & Silver (bun=Female)',
        [
          ...SHORT_HAIRS.map(h => ({ id: h, color: '#7C4722', body: h === 'bun' ? 'f' : 'm', label: h + ' BRN' })),
          ...SHORT_HAIRS.map(h => ({ id: h, color: '#CBD5E1', body: h === 'bun' ? 'f' : 'm', label: h + ' SLV' })),
        ],
        [
          ...ALL_HATS.map(ht => ({ id: ht, bust: false, label: ht })),
          { id: 'cap_fwd', bust: true, label: 'BUST cap_fwd' },
          { id: 'beanie', bust: true, label: 'BUST beanie' },
          { id: 'camo_hat', bust: true, label: 'BUST camo' },
        ],
        108, 98,
        (r, c) => ({ av: mk(r.id, c.id, r.color, r.body, '#BAE6FD'), angle: 'front', bust: c.bust, zoomHead: !c.bust })
      );

      out['b32_audit_short_5ang.png'] = await buildSheet(
        'b32 SHORT HAIRS x (cap_fwd, cap_back, beanie, bush) x 5 ANGLES',
        [
          ...['spiky', 'curly', 'sidepart', 'crop', 'fade', 'bun'].map(h => ({ id: h, hat: 'cap_fwd', body: h === 'bun' ? 'f' : 'm', label: h + ' cap_fwd' })),
          ...['spiky', 'curly', 'sidepart', 'bun'].map(h => ({ id: h, hat: 'beanie', body: h === 'bun' ? 'f' : 'm', label: h + ' beanie' })),
          ...['spiky', 'curly', 'bun'].map(h => ({ id: h, hat: 'bush', body: h === 'bun' ? 'f' : 'm', label: h + ' bush' })),
          ...['spiky', 'curly', 'bun'].map(h => ({ id: h, hat: 'cap_back', body: h === 'bun' ? 'f' : 'm', label: h + ' cap_back' })),
        ],
        ANGLES.map(a => ({ id: a, label: a })),
        108, 98,
        (r, c) => ({ av: mk(r.id, r.hat, '#7C4722', r.body, '#BAE6FD'), angle: c.id, zoomHead: true })
      );

      const COLORS = [
        { id: '#1C1917', label: 'Black' },
        { id: '#7C4722', label: 'Chestnut' },
        { id: '#EAB308', label: 'Blonde' },
        { id: '#CBD5E1', label: 'Silver' },
        { id: '#22C55E', label: 'Mint' },
      ];
      out['b32_audit_colors.png'] = await buildSheet(
        'b32 ALL LONG HAIRS x 5 COLORS + cap_fwd (Full & Portrait)',
        LONG_HAIRS.map(h => ({ id: h, label: h })),
        [
          ...COLORS.map(cl => ({ hex: cl.id, bust: false, label: cl.label + ' Full' })),
          ...COLORS.map(cl => ({ hex: cl.id, bust: true, label: cl.label + ' Bust' })),
        ],
        104, 118,
        (r, c) => ({ av: mk(r.id, 'cap_fwd', c.hex, 'f', '#DDD6FE'), angle: 'front', bust: c.bust, zoomHead: false })
      );
      return out;
    });

    for (const [fn, dataUrl] of Object.entries(sheets)) {
      fs.writeFileSync(path.join(DEX, fn), Buffer.from(dataUrl.split(',')[1], 'base64'));
      console.log('Saved sheet:', fn);
    }
    await p.close();

    // 2. Capture real in-app Customize Pilot screenshots (t191u + t192u) + Randomize toast spam test (t193u)!
    const capCustom = async (av, outName, testSpam) => {
      const pm = await b.newPage();
      await pm.setViewport({ width: 412, height: 915 });
      pm.on('pageerror', e => errs.push(e.stack || e.message));
      await pm.goto(BASE, { waitUntil: 'domcontentloaded' });
      await pm.waitForFunction(() => window.__ws && __ws.openCustomizer && window.WS_PLAYER, { timeout: 20000 });
      await w(500);
      await pm.evaluate((avatar) => {
        __ws.save.avatar = avatar;
        __ws.save.avatarSet = true;
        __ws.openCustomizer();
      }, av);
      await w(1200);
      await pm.screenshot({ path: path.join(DEX, outName), fullPage: false });
      console.log('Captured customizer:', outName);

      if (testSpam) {
        // Spam click Randomize button 12 times rapidly and verify #toasts .toast count === 1
        const randCount = await pm.evaluate(async () => {
          const btns = Array.from(document.querySelectorAll('button'));
          const rb = btns.find(x => /randomize/i.test(x.textContent || ''));
          if (!rb) return { found: false };
          for (let i = 0; i < 12; i++) rb.click();
          await new Promise(r => setTimeout(r, 80));
          const toasts = document.querySelectorAll('#toasts .toast');
          return { found: true, toastCount: toasts.length, text: toasts[0] ? toasts[0].textContent : '' };
        });
        console.log('TOAST SPAM TEST:', JSON.stringify(randCount));
        await w(200);
        await pm.screenshot({ path: path.join(DEX, 'b32_customizer_toast_spam.png'), fullPage: false });
        // Also verify timer actually clears after 2600ms
        await w(2800);
        const afterClear = await pm.evaluate(() => document.querySelectorAll('#toasts .toast').length);
        console.log('TOAST AFTER 2.8s:', afterClear);
      }
      await pm.close();
    };

    // t191u exact combo: female, medium-tan (#C68642, 4th swatch), long_wavy, brown/espresso (#3F2A1D), green cap_fwd (#22C55E), blue pullover_hoodie (#0EA5E9), grey joggers (#475569), white sneakers (#F8FAFC), mint backdrop (#A7F3D0)
    await capCustom({
      body: 'f', skin: '#C68642', face: 0, hair: 'long_wavy', hairColor: '#3F2A1D',
      beard: 'none', eyewear: 'none', fpvGoggles: false, headphones: false, neckGoggles: false, noseRing: false,
      top: 'pullover_hoodie', topColor: '#0EA5E9', bottom: 'joggers', bottomColor: '#475569',
      shoe: 'sneakers', shoeColor: '#F8FAFC', hat: 'cap_fwd', hatColor: '#22C55E', pack: 'none', bg: '#A7F3D0'
    }, 'b32_customizer_t191u.png', false);

    // t192u exact combo: female, light skin (#F5CBA7), brown bob (#7C4722), orange cap_fwd (#F97316), orange hoodie (#FF7A45), navy jeans (#1E3A8A), white sneakers (#F8FAFC), lavender backdrop (#DDD6FE)
    await capCustom({
      body: 'f', skin: '#F5CBA7', face: 0, hair: 'bob', hairColor: '#7C4722',
      beard: 'none', eyewear: 'none', fpvGoggles: false, headphones: false, neckGoggles: false, noseRing: false,
      top: 'pullover_hoodie', topColor: '#FF7A45', bottom: 'jeans', bottomColor: '#1E3A8A',
      shoe: 'sneakers', shoeColor: '#F8FAFC', hat: 'cap_fwd', hatColor: '#F97316', pack: 'none', bg: '#DDD6FE'
    }, 'b32_customizer_t192u.png', true);

    console.log('PAGE ERRORS:', errs.length, errs);
  } finally {
    await b.close();
    srv.close();
  }
})();
