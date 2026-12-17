/* Whoop Scout Battle Attack FX (Canvas 2D overlay mockup — Flames, Lightning, LiPo Toss) */
(function () {
  'use strict';

  const DPR_CAP = 2;
  const KINDS = { flames: 1, lightning: 1, lipo: 1, rock: 1, wind: 1, static: 1, beam: 1, parts: 1, cosmic: 1, contact: 1 };
  const INK = '#18181B';

  // Preload the real LiPo item sprite so LiPo Toss renders with 0 delay.
  const lipoImg = new Image();
  lipoImg.src = 'img/items/lipo.webp';

  function mulberry32(a) {
    return function () {
      let t = (a += 0x6D2B79F5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function easeOutQuad(t) { return 1 - (1 - t) * (1 - t); }

  function quadPt(x0, y0, cx, cy, x1, y1, t) {
    const u = 1 - t;
    return {
      x: u * u * x0 + 2 * u * t * cx + t * t * x1,
      y: u * u * y0 + 2 * u * t * cy + t * t * y1
    };
  }

  function quadTan(x0, y0, cx, cy, x1, y1, t) {
    const u = 1 - t;
    return {
      dx: 2 * u * (cx - x0) + 2 * t * (x1 - cx),
      dy: 2 * u * (cy - y0) + 2 * t * (y1 - cy)
    };
  }

  function drawStarburst(ctx, x, y, outerR, innerR, points, rot, fill, stroke, lw) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    const n = points * 2;
    for (let i = 0; i < n; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / n) * Math.PI * 2;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke && lw > 0) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }

  // Draw an organic, ragged, multi-lobed turbulent flame puff (no teardrops, no plain circles).
  function drawFlamePlume(ctx, x, y, r, angle, phase, stretch, fill) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const pts = 11;
    const vx = [], vy = [];
    for (let i = 0; i < pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const n1 = Math.sin(a * 3 + phase);
      const n2 = Math.cos(a * 5 - phase * 1.6);
      const n3 = Math.sin(a * 2 + phase * 0.7);
      const lobe = 0.72 + 0.28 * n1 + 0.16 * n2 + 0.1 * n3;
      const rx = r * stretch * lobe;
      const ry = r * lobe;
      vx.push(Math.cos(a) * rx);
      vy.push(Math.sin(a) * ry);
    }
    ctx.beginPath();
    const mx0 = (vx[pts - 1] + vx[0]) * 0.5;
    const my0 = (vy[pts - 1] + vy[0]) * 0.5;
    ctx.moveTo(mx0, my0);
    for (let i = 0; i < pts; i++) {
      const ni = (i + 1) % pts;
      const mx = (vx[i] + vx[ni]) * 0.5;
      const my = (vy[i] + vy[ni]) * 0.5;
      ctx.quadraticCurveTo(vx[i], vy[i], mx, my);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
  }

  // Draw a jagged, S-curved upward-licking flame tongue.
  function drawLickingTongue(ctx, bx, by, w, h, sway, fill) {
    ctx.save();
    ctx.translate(bx, by);
    const tipX = sway;
    const tipY = -h;
    ctx.beginPath();
    ctx.moveTo(-w * 0.55, 0);
    ctx.bezierCurveTo(-w * 0.85, -h * 0.28, -w * 0.15 + sway * 0.45, -h * 0.62, tipX, tipY);
    ctx.bezierCurveTo(w * 0.35 + sway * 0.55, -h * 0.58, w * 0.82, -h * 0.26, w * 0.55, 0);
    ctx.quadraticCurveTo(0, w * 0.28, -w * 0.55, 0);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.restore();
  }

  function makeBoltPoints(x0, y0, x1, y1, segs, jitter, rng) {
    const pts = [{ x: x0, y: y0 }];
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const env = Math.sin(t * Math.PI);
      const off = (rng() * 2 - 1) * jitter * (0.45 + 0.55 * env);
      pts.push({ x: x0 + dx * t + nx * off, y: y0 + dy * t + ny * off });
    }
    pts.push({ x: x1, y: y1 });
    return pts;
  }

  function strokePolyline(ctx, pts, style, width) {
    if (pts.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  // Draw a 4- or 5-point glowing star.
  function drawStar(ctx, x, y, outerR, innerR, pts, rot, fill, stroke, lw) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i < pts * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / (pts * 2)) * Math.PI * 2 - Math.PI * 0.5;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke && lw > 0) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
    ctx.restore();
  }

  // Draw a multi-faceted jagged craggy rock with light/mid/shadow shading + gritty outline.
  function drawCraggyRock(ctx, x, y, r, rot, verts) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const n = verts.length;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const px = Math.cos(verts[i].a) * r * verts[i].k;
      const py = Math.sin(verts[i].a) * r * verts[i].k;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#78716C';
    ctx.fill();

    // Lit top-left facet
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let i = 0; i <= Math.floor(n * 0.45); i++) {
      const v = verts[i % n];
      ctx.lineTo(Math.cos(v.a) * r * v.k, Math.sin(v.a) * r * v.k);
    }
    ctx.closePath();
    ctx.fillStyle = '#D6D3D1';
    ctx.fill();

    // Shadowed bottom-right facet
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let i = Math.floor(n * 0.45); i <= n; i++) {
      const v = verts[i % n];
      ctx.lineTo(Math.cos(v.a) * r * v.k, Math.sin(v.a) * r * v.k);
    }
    ctx.closePath();
    ctx.fillStyle = '#44403C';
    ctx.fill();

    // Gritty dark outline & fracture line
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const px = Math.cos(verts[i].a) * r * verts[i].k;
      const py = Math.sin(verts[i].a) * r * verts[i].k;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = '#1C1917';
    ctx.lineWidth = Math.max(2.2, r * 0.13);
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-r * 0.25, -r * 0.18);
    ctx.lineTo(r * 0.1, r * 0.05);
    ctx.lineTo(r * 0.35, -r * 0.12);
    ctx.strokeStyle = '#292524';
    ctx.lineWidth = Math.max(1.2, r * 0.06);
    ctx.stroke();
    ctx.restore();
  }

  // Draw tumbling metallic FPV parts: 0 = microSD card, 1 = hex bolt, 2 = mini prop blade.
  function drawFpvPart(ctx, x, y, size, rot, variant) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    if (variant === 0) {
      // microSD card with notch & gold pins
      const w = size * 0.9, h = size * 1.1;
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, -h * 0.5);
      ctx.lineTo(w * 0.25, -h * 0.5);
      ctx.lineTo(w * 0.5, -h * 0.22);
      ctx.lineTo(w * 0.5, h * 0.5);
      ctx.lineTo(-w * 0.5, h * 0.5);
      ctx.closePath();
      ctx.fillStyle = '#1E293B';
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-w * 0.34, h * 0.14, w * 0.68, h * 0.24);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-w * 0.32, -h * 0.32, w * 0.45, h * 0.28);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(-w * 0.32, -h * 0.32, w * 0.15, h * 0.28);
    } else if (variant === 1) {
      // Machined silver hex bolt
      const r = size * 0.46;
      ctx.fillStyle = '#94A3B8';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.4;
      ctx.fillRect(-r * 0.38, 0, r * 0.76, r * 1.3);
      ctx.strokeRect(-r * 0.38, 0, r * 0.76, r * 1.3);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = Math.cos(a) * r, py = Math.sin(a) * r * 0.75 - r * 0.25;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = '#E2E8F0';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-r * 0.25, -r * 0.35, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Spinning tri-blade mini prop
      const r = size * 0.65;
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate((i / 3) * Math.PI * 2);
        ctx.beginPath();
        ctx.ellipse(r * 0.55, 0, r * 0.55, r * 0.2, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFallbackLiPo(ctx, r) {
    ctx.fillStyle = '#38BDF8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-r * 0.85, -r * 0.7, r * 1.7, r * 1.4, r * 0.25);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(r * 0.08, -r * 0.42);
    ctx.lineTo(-r * 0.24, r * 0.05);
    ctx.lineTo(r * 0.02, r * 0.05);
    ctx.lineTo(-r * 0.12, r * 0.45);
    ctx.lineTo(r * 0.26, -r * 0.04);
    ctx.lineTo(0, -r * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  function createEffect(kind, cfg) {
    const { x0, y0, x1, y1, fromPlayer, seed } = cfg;
    const rng = mulberry32(seed || 1337);
    const sStart = fromPlayer ? 1.18 : 0.76;
    const sEnd = fromPlayer ? 0.78 : 1.22;

    if (kind === 'flames') {
      const hitAt = 265;
      const duration = 780;
      const dx = x1 - x0, dy = y1 - y0;
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist, uy = dy / dist;
      const nx = -uy, ny = ux;
      const baseAng = Math.atan2(dy, dx);

      // 50 overlapping turbulent flame puffs streaming in a widening cone from attacker to target
      const plumes = Array.from({ length: 50 }, (_, i) => {
        const spawnT = (i / 50) * 370 + rng() * 18;
        return {
          spawnT,
          travel: 245 + rng() * 95,
          cone: ((rng() + rng()) * 0.5 - 0.5) * 1.55,
          curlAmp: 7 + rng() * 13,
          curlFreq: 6 + rng() * 6,
          phase: rng() * Math.PI * 2,
          size0: 11 + rng() * 9,
          size1: 32 + rng() * 18,
          stretch: 1.25 + rng() * 0.5,
          rise: 14 + rng() * 24,
          hot: rng() < 0.72
        };
      });

      // 20 rising charcoal smoke curls peeling off the jet & impact
      const smokes = Array.from({ length: 20 }, (_, i) => ({
        spawnT: 70 + (i / 20) * 440,
        u: 0.2 + rng() * 0.85,
        side: (rng() > 0.5 ? 1 : -1) * (16 + rng() * 28),
        vx: (rng() - 0.5) * 26,
        vy: -36 - rng() * 44,
        r: 14 + rng() * 16,
        life: 320 + rng() * 200,
        phase: rng() * Math.PI * 2
      }));

      // 16 jagged upward-licking fire tongues along the jet & engulfing the target on impact
      const engulf = Array.from({ length: 16 }, (_, i) => ({
        ox: (rng() - 0.5) * 76,
        oy: 10 + (rng() - 0.5) * 42,
        w: 18 + rng() * 20,
        h: 48 + rng() * 54,
        delay: rng() * 90,
        life: 340 + rng() * 180,
        swayAmp: 10 + rng() * 16,
        phase: rng() * Math.PI * 2,
        speed: 0.025 + rng() * 0.02
      }));

      // 36 bright flickering ember sparks whipping forward & drifting upward
      const embers = Array.from({ length: 36 }, (_, i) => ({
        spawnT: rng() * 430,
        u0: i < 20 ? 0.05 + rng() * 0.75 : 0.85 + rng() * 0.18,
        spread: (rng() - 0.5) * 52,
        vx: ux * (70 + rng() * 110) + (rng() - 0.5) * 75,
        vy: uy * (70 + rng() * 110) - 45 - rng() * 85,
        len: 5 + rng() * 9,
        w: 1.8 + rng() * 2.2,
        life: 220 + rng() * 240,
        col: i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? '#FEF08A' : '#FB923C'
      }));

      return {
        kind, hitAt, duration,
        render(ctx, t) {
          // Helper to compute position & scale of a plume particle at progress p in [0,1]
          function plumePos(pl, p) {
            const ep = p * (0.85 + 0.15 * p);
            const coneW = lerp(7, 40, ep) * lerp(sStart, sEnd, ep);
            const curl = Math.sin(ep * pl.curlFreq + pl.phase + t * 0.018) * pl.curlAmp * ep;
            const perp = pl.cone * coneW + curl;
            const px = x0 + dx * ep + nx * perp;
            const py = y0 + dy * ep + ny * perp - pl.rise * ep * ep;
            const sc = lerp(sStart, sEnd, ep);
            const r = lerp(pl.size0, pl.size1, Math.pow(ep, 0.75)) * sc;
            return { x: px, y: py, r, ep };
          }

          // PASS 1: Dark charcoal smoke curls peeling off outer edges & rising above impact
          for (const sm of smokes) {
            const lt = t - sm.spawnT;
            if (lt < 0 || lt > sm.life) continue;
            const p = lt / sm.life;
            const alpha = Math.sin(p * Math.PI) * 0.34;
            const sx = x0 + dx * sm.u + nx * sm.side + sm.vx * p;
            const sy = y0 + dy * sm.u + ny * sm.side + sm.vy * p;
            const sr = sm.r * lerp(sStart, sEnd, sm.u) * (0.7 + p * 0.85);
            const g = ctx.createRadialGradient(sx, sy, sr * 0.1, sx, sy, sr);
            g.addColorStop(0, 'rgba(30, 20, 18, ' + alpha + ')');
            g.addColorStop(0.6, 'rgba(41, 28, 24, ' + (alpha * 0.55) + ')');
            g.addColorStop(1, 'rgba(30, 20, 18, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(sx, sy, sr, 0, Math.PI * 2);
            ctx.fill();
          }

          // Continuous soft crimson-orange heat glow strictly synced to the actual active flame plumes
          let minU = 1, maxU = 0;
          for (const pl of plumes) {
            const lt = t - pl.spawnT;
            if (lt < 0 || lt > pl.travel) continue;
            const ep = (lt / pl.travel) * (0.85 + 0.15 * (lt / pl.travel));
            if (ep < minU) minU = ep;
            if (ep > maxU) maxU = ep;
          }
          if (maxU > minU + 0.02) {
            const steps = 7;
            for (let s = 0; s <= steps; s++) {
              const u = lerp(minU, maxU, s / steps);
              const gx = x0 + dx * u;
              const gy = y0 + dy * u - 10 * u * u;
              const gr = lerp(34, 66, u) * lerp(sStart, sEnd, u);
              const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, gr);
              g.addColorStop(0, 'rgba(234, 88, 12, 0.38)');
              g.addColorStop(0.55, 'rgba(185, 28, 28, 0.22)');
              g.addColorStop(1, 'rgba(153, 27, 27, 0)');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(gx, gy, gr, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // PASS 2: Outer crimson / deep red-orange turbulent flame body
          for (const pl of plumes) {
            const lt = t - pl.spawnT;
            if (lt < 0 || lt > pl.travel) continue;
            const p = lt / pl.travel;
            const pos = plumePos(pl, p);
            const alpha = clamp(Math.sin(p * Math.PI) * 1.45, 0, 0.92);
            ctx.save();
            ctx.globalAlpha = alpha;
            const col = p > 0.65 ? '#B91C1C' : '#DC2626';
            drawFlamePlume(ctx, pos.x, pos.y, pos.r * 1.08, baseAng, pl.phase + t * 0.028, pl.stretch, col);
            ctx.restore();
          }

          // PASS 3: Mid-layer bright orange/amber licking flame tongues
          for (const pl of plumes) {
            const lt = t - pl.spawnT;
            if (lt < 0 || lt > pl.travel) continue;
            const p = lt / pl.travel;
            const pos = plumePos(pl, p);
            const alpha = clamp(Math.sin(p * Math.PI) * 1.4, 0, 0.92);
            ctx.save();
            ctx.globalAlpha = alpha;
            const col = p < 0.45 ? '#FB923C' : '#F97316';
            drawFlamePlume(ctx, pos.x, pos.y - 2, pos.r * 0.76, baseAng + 0.12 * Math.sin(pl.phase + t * 0.03), pl.phase * 1.7 + t * 0.036, pl.stretch * 1.05, col);
            ctx.restore();
          }

          // IMPACT ENGULFMENT (outer crimson & bright orange upward-licking flames)
          if (t >= hitAt - 20) {
            const bt = clamp((t - (hitAt - 20)) / (duration - (hitAt - 20)), 0, 1);
            const bloomA = Math.sin(Math.pow(bt, 0.65) * Math.PI) * 0.75;
            const rad = (58 + easeOutCubic(bt) * 46) * sEnd;
            const g = ctx.createRadialGradient(x1, y1, 6, x1, y1, rad);
            g.addColorStop(0, 'rgba(254, 240, 138, ' + bloomA + ')');
            g.addColorStop(0.45, 'rgba(249, 115, 22, ' + (bloomA * 0.72) + ')');
            g.addColorStop(0.8, 'rgba(185, 28, 28, ' + (bloomA * 0.4) + ')');
            g.addColorStop(1, 'rgba(153, 27, 27, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(x1, y1, rad, 0, Math.PI * 2);
            ctx.fill();

            for (const f of engulf) {
              const lt = t - (hitAt - 15) - f.delay;
              if (lt < 0 || lt > f.life) continue;
              const p = lt / f.life;
              const env = Math.sin(Math.pow(p, 0.7) * Math.PI);
              const bx = x1 + f.ox * sEnd;
              const by = y1 + f.oy * sEnd - p * 18 * sEnd;
              const w = f.w * sEnd * (0.65 + 0.55 * env);
              const h = f.h * sEnd * (0.45 + 0.95 * env);
              const sway = Math.sin(t * f.speed + f.phase) * f.swayAmp * sEnd;
              ctx.save();
              ctx.globalAlpha = clamp(env * 1.15, 0, 0.95);
              drawLickingTongue(ctx, bx, by, w * 1.15, h * 1.06, sway, '#DC2626');
              drawLickingTongue(ctx, bx, by - 2, w * 0.78, h * 0.84, sway * 0.85, '#F97316');
              ctx.restore();
            }
          }

          // PASS 4: Additive ('lighter') incandescent yellow-white core + nozzle flare + hot engulf core + ember streaks
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';

          // Scorching nozzle flare at attacker while jet is firing
          if (t < 390) {
            const np = clamp(t / 390, 0, 1);
            const na = Math.sin(Math.pow(np, 0.5) * Math.PI) * 0.85;
            const nr = (30 + Math.sin(t * 0.08) * 6) * sStart;
            const ng = ctx.createRadialGradient(x0, y0, 2, x0, y0, nr);
            ng.addColorStop(0, 'rgba(255, 255, 240, ' + na + ')');
            ng.addColorStop(0.4, 'rgba(254, 240, 138, ' + (na * 0.7) + ')');
            ng.addColorStop(1, 'rgba(249, 115, 22, 0)');
            ctx.fillStyle = ng;
            ctx.beginPath();
            ctx.arc(x0, y0, nr, 0, Math.PI * 2);
            ctx.fill();
          }

          // Incandescent core inside the flamethrower jet
          for (const pl of plumes) {
            if (!pl.hot) continue;
            const lt = t - pl.spawnT;
            if (lt < 0 || lt > pl.travel * 0.88) continue;
            const p = lt / (pl.travel * 0.88);
            const pos = plumePos(pl, p * 0.88);
            const alpha = clamp(Math.sin(p * Math.PI) * 0.62 * (1 - p * 0.45), 0, 0.65);
            ctx.globalAlpha = alpha;
            const fill = p < 0.35 ? '#FFFBEB' : '#FEF08A';
            drawFlamePlume(ctx, pos.x, pos.y, pos.r * 0.46, baseAng, pl.phase * 2.1 + t * 0.045, pl.stretch * 1.15, fill);
          }

          // Incandescent yellow-white inner tongues on impact engulfment
          if (t >= hitAt - 20) {
            for (const f of engulf) {
              const lt = t - (hitAt - 15) - f.delay;
              if (lt < 0 || lt > f.life * 0.85) continue;
              const p = lt / (f.life * 0.85);
              const env = Math.sin(Math.pow(p, 0.7) * Math.PI);
              const bx = x1 + f.ox * sEnd;
              const by = y1 + f.oy * sEnd - p * 14 * sEnd;
              const w = f.w * sEnd * 0.44 * (0.6 + 0.5 * env);
              const h = f.h * sEnd * 0.56 * (0.4 + 0.85 * env);
              const sway = Math.sin(t * f.speed + f.phase) * f.swayAmp * 0.7 * sEnd;
              ctx.globalAlpha = clamp(env * 0.7, 0, 0.75);
              drawLickingTongue(ctx, bx, by - 3, w, h, sway, '#FEF08A');
            }
          }

          // 36 bright flickering ember streaks whipping forward & rising upward
          for (const e of embers) {
            const lt = t - e.spawnT;
            if (lt < 0 || lt > e.life) continue;
            const p = lt / e.life;
            const sc = lerp(sStart, sEnd, clamp(e.u0, 0, 1));
            const ex = x0 + dx * e.u0 + nx * e.spread * sc + e.vx * p;
            const ey = y0 + dy * e.u0 + ny * e.spread * sc + e.vy * p;
            const ang = Math.atan2(e.vy, e.vx);
            const len = e.len * sc * (1 - p * 0.5);
            const flicker = 0.55 + 0.45 * Math.sin(t * 0.09 + e.spawnT);
            ctx.globalAlpha = (1 - p) * flicker;
            ctx.strokeStyle = e.col;
            ctx.lineWidth = e.w * sc * (1 - p * 0.4);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(ex, ey);
            ctx.lineTo(ex - Math.cos(ang) * len, ey - Math.sin(ang) * len);
            ctx.stroke();
          }

          ctx.restore();
        }
      };
    }

    // 1. LIGHTNING v2: Multi-layered crackling plasma strike + intertwined tendrils + arc cage
    if (kind === 'lightning') {
      const hitAt = 155;
      const duration = 720;
      const sparks = Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2 + (rng() - 0.5) * 0.3;
        return {
          a,
          dist: 30 + rng() * 76,
          len: 10 + rng() * 18,
          col: i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? '#FEF08A' : '#38BDF8'
        };
      });
      return {
        kind, hitAt, duration,
        render(ctx, t) {
          const frameBucket = Math.floor(t / 30);
          const brng = mulberry32((seed || 42) + frameBucket * 409);

          // 0-190ms: crackling plasma charge halo on attacker
          if (t < 195) {
            const p = clamp(t / 195, 0, 1);
            const env = Math.sin(p * Math.PI);
            const r = (24 + env * 34) * sStart;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const g = ctx.createRadialGradient(x0, y0, 2, x0, y0, r * 1.6);
            g.addColorStop(0, 'rgba(255, 255, 255, ' + (0.9 * env) + ')');
            g.addColorStop(0.35, 'rgba(56, 189, 248, ' + (0.7 * env) + ')');
            g.addColorStop(0.75, 'rgba(37, 99, 235, ' + (0.35 * env) + ')');
            g.addColorStop(1, 'rgba(37, 99, 235, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(x0, y0, r * 1.6, 0, Math.PI * 2);
            ctx.fill();
            for (let k = 0; k < 6; k++) {
              const a = (k / 6) * Math.PI * 2 + brng() * 0.9;
              const pts = makeBoltPoints(x0, y0, x0 + Math.cos(a) * r * 1.15, y0 + Math.sin(a) * r * 1.15, 4, 10, brng);
              strokePolyline(ctx, pts, 'rgba(56, 189, 248, 0.75)', 5.5);
              strokePolyline(ctx, pts, '#FFFFFF', 2.2);
            }
            ctx.restore();
          }

          // 95-490ms: 3 intertwined crackling plasma tendrils + branching forks
          if (t >= 95 && t <= 490) {
            const bt = (t - 95) / 395;
            const grow = clamp((t - 95) / 55, 0, 1);
            const alpha = bt > 0.68 ? clamp(1 - (bt - 0.68) / 0.32, 0, 1) : 1;
            const ex = lerp(x0, x1, grow);
            const ey = lerp(y0, y1, grow);

            const mainPts = makeBoltPoints(x0, y0, ex, ey, 11, 28, brng);
            const tendrilA = makeBoltPoints(x0, y0, ex, ey, 10, 36, brng);
            const tendrilB = makeBoltPoints(x0, y0, ex, ey, 9, 22, brng);
            const forks = [];
            if (grow > 0.5) {
              for (const idx of [2, 4, 6, 8, 9]) {
                if (idx < mainPts.length - 1) {
                  const pt = mainPts[idx];
                  const ang = Math.atan2(y1 - y0, x1 - x0) + (brng() > 0.5 ? 1 : -1) * (0.45 + brng() * 0.65);
                  const flen = 32 + brng() * 46;
                  forks.push(makeBoltPoints(pt.x, pt.y, pt.x + Math.cos(ang) * flen, pt.y + Math.sin(ang) * flen, 4, 11, brng));
                }
              }
            }

            // Dark contrast silhouette behind bolt so it pops on bright sky
            ctx.save();
            ctx.globalAlpha = alpha * 0.85;
            strokePolyline(ctx, mainPts, 'rgba(15, 23, 42, 0.9)', 14);
            strokePolyline(ctx, tendrilA, 'rgba(15, 23, 42, 0.55)', 7);
            ctx.restore();

            // Additive plasma glow + cyan/yellow tendrils + white-hot incandescent core
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = alpha;
            strokePolyline(ctx, mainPts, 'rgba(37, 99, 235, 0.5)', 28);
            strokePolyline(ctx, mainPts, 'rgba(56, 189, 248, 0.72)', 16);
            strokePolyline(ctx, tendrilA, 'rgba(56, 189, 248, 0.65)', 8);
            strokePolyline(ctx, tendrilB, 'rgba(250, 204, 21, 0.75)', 6.5);
            for (const fk of forks) {
              strokePolyline(ctx, fk, 'rgba(56, 189, 248, 0.65)', 7);
              strokePolyline(ctx, fk, '#FEF08A', 2.8);
            }
            strokePolyline(ctx, mainPts, '#FEF08A', 7.5);
            strokePolyline(ctx, mainPts, '#FFFFFF', 3.4);
            strokePolyline(ctx, tendrilA, '#E0F2FE', 2.4);
            strokePolyline(ctx, tendrilB, '#FFFFFF', 2.0);
            ctx.restore();
          }

          // 150-720ms: electric arc cage + ground flash + flying spark streaks on target
          if (t >= hitAt - 5) {
            const st = clamp((t - (hitAt - 5)) / (duration - (hitAt - 5)), 0, 1);
            const es = easeOutCubic(st);
            const alpha = 1 - st * st;

            ctx.save();
            ctx.globalCompositeOperation = 'lighter';

            // Ground / core plasma flash
            const gr = (52 + es * 56) * sEnd;
            const g = ctx.createRadialGradient(x1, y1, 3, x1, y1, gr);
            g.addColorStop(0, 'rgba(255, 255, 255, ' + (0.95 * alpha) + ')');
            g.addColorStop(0.3, 'rgba(254, 240, 138, ' + (0.8 * alpha) + ')');
            g.addColorStop(0.65, 'rgba(56, 189, 248, ' + (0.5 * alpha) + ')');
            g.addColorStop(1, 'rgba(37, 99, 235, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(x1, y1, gr, 0, Math.PI * 2);
            ctx.fill();

            // Electric arc cage snapping around the target drone
            if (st < 0.78) {
              const cageA = clamp(1 - st / 0.78, 0, 1);
              const cageR = (36 + es * 26) * sEnd;
              ctx.globalAlpha = cageA;
              for (let c = 0; c < 5; c++) {
                const a0 = brng() * Math.PI * 2;
                const a1 = a0 + 1.4 + brng() * 1.4;
                const ax0 = x1 + Math.cos(a0) * cageR, ay0 = y1 + Math.sin(a0) * cageR * 0.85;
                const ax1 = x1 + Math.cos(a1) * cageR, ay1 = y1 + Math.sin(a1) * cageR * 0.85;
                const arcPts = makeBoltPoints(ax0, ay0, ax1, ay1, 5, 14 * sEnd, brng);
                strokePolyline(ctx, arcPts, 'rgba(56, 189, 248, 0.8)', 7);
                strokePolyline(ctx, arcPts, '#FEF08A', 3.2);
                strokePolyline(ctx, arcPts, '#FFFFFF', 1.6);
              }
            }

            // Expanding jagged plasma shock ring
            const ringR = (18 + es * 70) * sEnd;
            const ringPts = [];
            for (let i = 0; i <= 18; i++) {
              const a = (i / 18) * Math.PI * 2;
              const rr = ringR + (i === 18 ? 0 : (brng() - 0.5) * 11 * sEnd);
              ringPts.push({ x: x1 + Math.cos(a) * rr, y: y1 + Math.sin(a) * rr });
            }
            ringPts[18] = ringPts[0];
            ctx.globalAlpha = alpha;
            strokePolyline(ctx, ringPts, 'rgba(56, 189, 248, 0.75)', 7);
            strokePolyline(ctx, ringPts, '#FFFFFF', 2.4);

            // 24 flying electric spark streaks
            for (const sp of sparks) {
              const d0 = sp.dist * sEnd * es * 0.5;
              const d1 = d0 + sp.len * sEnd * (1 - st * 0.45);
              const px0 = x1 + Math.cos(sp.a) * d0, py0 = y1 + Math.sin(sp.a) * d0;
              const px1 = x1 + Math.cos(sp.a) * d1, py1 = y1 + Math.sin(sp.a) * d1;
              const mx = (px0 + px1) * 0.5 - Math.sin(sp.a) * 5;
              const my = (py0 + py1) * 0.5 + Math.cos(sp.a) * 5;
              const pts = [{ x: px0, y: py0 }, { x: mx, y: my }, { x: px1, y: py1 }];
              strokePolyline(ctx, pts, 'rgba(56, 189, 248, 0.6)', 5);
              strokePolyline(ctx, pts, sp.col, 2.4);
            }
            ctx.restore();
          }
        }
      };
    }

    // 2. ROCKS / METEORS: Staggered volley of craggy shaded rock chunks + dust + shattering shards
    if (kind === 'rock') {
      const hitAt = 410;
      const duration = 840;
      const mkVerts = (n) => Array.from({ length: n }, (_, i) => ({
        a: (i / n) * Math.PI * 2 + (rng() - 0.5) * 0.25,
        k: 0.72 + rng() * 0.38
      }));
      const rocks = Array.from({ length: 4 }, (_, i) => ({
        delay: i * 52,
        travel: 365 + (i % 2) * 28,
        r: (i === 0 ? 27 : 20 + rng() * 7),
        arcLift: 90 + rng() * 55,
        sideOff: (i - 1.5) * 22,
        rot0: rng() * Math.PI * 2,
        rotSpd: (rng() > 0.5 ? 1 : -1) * (5 + rng() * 4),
        verts: mkVerts(8)
      }));
      const trailDust = Array.from({ length: 24 }, (_, i) => ({
        rockIdx: i % 4,
        u: 0.1 + rng() * 0.82,
        r: 6 + rng() * 9,
        vx: (rng() - 0.5) * 26,
        vy: -12 - rng() * 20,
        life: 220 + rng() * 140
      }));
      const shards = Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2 + (rng() - 0.5) * 0.3;
        return {
          a,
          dist: 36 + rng() * 72,
          r: 6 + rng() * 8,
          rot: rng() * Math.PI * 2,
          rotSpd: (rng() - 0.5) * 14,
          verts: mkVerts(5)
        };
      });
      const dustClouds = Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2 + rng() * 0.3;
        return { a, dist: 22 + rng() * 48, r: 16 + rng() * 15 };
      });

      return {
        kind, hitAt, duration,
        render(ctx, t) {
          // Dust trail & tumbling pebbles behind each rock
          for (const td of trailDust) {
            const rk = rocks[td.rockIdx];
            const spawnT = rk.delay + td.u * rk.travel;
            const lt = t - spawnT;
            if (lt < 0 || lt > td.life) continue;
            const p = lt / td.life;
            const cx = (x0 + x1) * 0.5 + rk.sideOff;
            const cy = Math.min(y0, y1) - rk.arcLift;
            const pt = quadPt(x0, y0, cx, cy, x1, y1, td.u);
            const sc = lerp(sStart, sEnd, td.u);
            ctx.save();
            ctx.globalAlpha = (1 - p) * 0.65;
            ctx.fillStyle = '#D6D3D1';
            ctx.beginPath();
            ctx.arc(pt.x + td.vx * p, pt.y + td.vy * p, td.r * sc * (0.6 + p * 0.8), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Flying jagged craggy rock chunks
          for (const rk of rocks) {
            const lt = t - rk.delay;
            if (lt < 0 || lt > rk.travel) continue;
            const p = clamp(lt / rk.travel, 0, 1);
            const cx = (x0 + x1) * 0.5 + rk.sideOff;
            const cy = Math.min(y0, y1) - rk.arcLift;
            const pt = quadPt(x0, y0, cx, cy, x1, y1, p);
            const sc = lerp(sStart, sEnd, p);
            // Ground shadow
            const gx = lerp(x0, x1, p), gy = lerp(y0 + 34, y1 + 34, p);
            ctx.save();
            ctx.fillStyle = 'rgba(28, 25, 23, 0.22)';
            ctx.beginPath();
            ctx.ellipse(gx, gy, rk.r * sc * 0.75, rk.r * sc * 0.24, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            drawCraggyRock(ctx, pt.x, pt.y, rk.r * sc, rk.rot0 + p * rk.rotSpd, rk.verts);
          }

          // Impact: dust clouds, kinetic flash, shattering stone fragments
          if (t >= hitAt - 20) {
            const bt = clamp((t - (hitAt - 20)) / (duration - (hitAt - 20)), 0, 1);
            const eb = easeOutCubic(bt);
            const alpha = 1 - bt * bt;

            for (const dc of dustClouds) {
              const px = x1 + Math.cos(dc.a) * dc.dist * sEnd * eb;
              const py = y1 + Math.sin(dc.a) * dc.dist * sEnd * eb - 10 * bt;
              const pr = dc.r * sEnd * (0.65 + eb * 0.9);
              const g = ctx.createRadialGradient(px, py, pr * 0.1, px, py, pr);
              g.addColorStop(0, 'rgba(214, 211, 209, ' + (0.72 * alpha) + ')');
              g.addColorStop(0.6, 'rgba(168, 162, 158, ' + (0.42 * alpha) + ')');
              g.addColorStop(1, 'rgba(120, 113, 108, 0)');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(px, py, pr, 0, Math.PI * 2);
              ctx.fill();
            }

            if (bt < 0.35) {
              const fa = 1 - bt / 0.35;
              const gr = (30 + bt * 110) * sEnd;
              const g = ctx.createRadialGradient(x1, y1, 2, x1, y1, gr);
              g.addColorStop(0, 'rgba(255, 251, 235, ' + (0.9 * fa) + ')');
              g.addColorStop(0.5, 'rgba(251, 146, 60, ' + (0.55 * fa) + ')');
              g.addColorStop(1, 'rgba(251, 146, 60, 0)');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(x1, y1, gr, 0, Math.PI * 2);
              ctx.fill();
            }

            for (const sh of shards) {
              const sx = x1 + Math.cos(sh.a) * sh.dist * sEnd * eb;
              const sy = y1 + Math.sin(sh.a) * sh.dist * sEnd * eb + 48 * bt * bt;
              ctx.save();
              ctx.globalAlpha = alpha;
              drawCraggyRock(ctx, sx, sy, sh.r * sEnd * (1 - bt * 0.45), sh.rot + bt * sh.rotSpd, sh.verts);
              ctx.restore();
            }
          }
        }
      };
    }

    // 3. WIND / PROPWASH: Swirling translucent wind ribbons + crescent air blades + mini-cyclone vortex
    if (kind === 'wind') {
      const hitAt = 310;
      const duration = 820;
      const dx = x1 - x0, dy = y1 - y0;
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist, uy = dy / dist;
      const nx = -uy, ny = ux;
      const baseAng = Math.atan2(dy, dx);

      const ribbons = Array.from({ length: 6 }, (_, i) => ({
        phase: (i / 6) * Math.PI * 2,
        amp: 16 + (i % 3) * 12,
        freq: 7 + (i % 2) * 3,
        delay: i * 28,
        travel: 340,
        width: 5 + (i % 3) * 2.5,
        col: i % 2 === 0 ? 'rgba(240, 249, 255, 0.85)' : 'rgba(125, 211, 252, 0.78)'
      }));
      const blades = Array.from({ length: 5 }, (_, i) => ({
        delay: i * 52,
        travel: 300,
        side: (i - 2) * 16,
        size: 24 + (i % 2) * 10
      }));
      const specks = Array.from({ length: 28 }, (_, i) => ({
        delay: rng() * 340,
        travel: 300 + rng() * 140,
        amp: 18 + rng() * 34,
        phase: rng() * Math.PI * 2,
        size: 3 + rng() * 4.5,
        col: i % 3 === 0 ? '#4ADE80' : i % 3 === 1 ? '#FFFFFF' : '#BAE6FD'
      }));

      return {
        kind, hitAt, duration,
        render(ctx, t) {
          // Swirling helical wind ribbons
          for (const rb of ribbons) {
            const lt = t - rb.delay;
            if (lt < 0 || lt > rb.travel + 160) continue;
            const head = clamp(lt / rb.travel, 0, 1);
            const tail = clamp((lt - 130) / rb.travel, 0, 1);
            if (head <= tail + 0.02) continue;
            const pts = [];
            const segs = 16;
            for (let s = 0; s <= segs; s++) {
              const u = lerp(tail, head, s / segs);
              const env = Math.sin(u * Math.PI);
              const wv = Math.sin(u * rb.freq + rb.phase - t * 0.025) * rb.amp * (0.3 + 0.7 * env);
              pts.push({ x: x0 + dx * u + nx * wv, y: y0 + dy * u + ny * wv });
            }
            const fade = lt > rb.travel ? clamp(1 - (lt - rb.travel) / 160, 0, 1) : 1;
            ctx.save();
            ctx.globalAlpha = fade;
            strokePolyline(ctx, pts, 'rgba(14, 165, 233, 0.35)', rb.width + 6);
            strokePolyline(ctx, pts, rb.col, rb.width);
            ctx.restore();
          }

          // Sharp crescent air blades slicing forward
          for (const bl of blades) {
            const lt = t - bl.delay;
            if (lt < 0 || lt > bl.travel) continue;
            const p = lt / bl.travel;
            const sc = lerp(sStart, sEnd, p);
            const bx = x0 + dx * p + nx * bl.side * p;
            const by = y0 + dy * p + ny * bl.side * p;
            const sz = bl.size * sc;
            ctx.save();
            ctx.translate(bx, by);
            ctx.rotate(baseAng);
            ctx.globalAlpha = Math.sin(p * Math.PI) * 0.95;
            ctx.beginPath();
            ctx.arc(0, 0, sz, -Math.PI * 0.42, Math.PI * 0.42, false);
            ctx.arc(-sz * 0.35, 0, sz * 0.88, Math.PI * 0.36, -Math.PI * 0.36, true);
            ctx.closePath();
            ctx.fillStyle = '#F0F9FF';
            ctx.fill();
            ctx.strokeStyle = '#0284C7';
            ctx.lineWidth = 2.2;
            ctx.stroke();
            ctx.restore();
          }

          // Spinning debris / leaf specks carried in the gust
          for (const sp of specks) {
            const lt = t - sp.delay;
            if (lt < 0 || lt > sp.travel) continue;
            const p = lt / sp.travel;
            const sc = lerp(sStart, sEnd, p);
            const off = Math.sin(p * 10 + sp.phase) * sp.amp * sc;
            const sx = x0 + dx * p + nx * off;
            const sy = y0 + dy * p + ny * off;
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(t * 0.03 + sp.phase);
            ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9;
            ctx.fillStyle = sp.col;
            ctx.beginPath();
            ctx.ellipse(0, 0, sp.size * sc, sp.size * 0.45 * sc, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Impact: fast-spinning mini-cyclone vortex wrapping the target
          if (t >= hitAt - 20) {
            const vt = clamp((t - (hitAt - 20)) / (duration - (hitAt - 20)), 0, 1);
            const alpha = Math.sin(Math.pow(vt, 0.65) * Math.PI);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const g = ctx.createRadialGradient(x1, y1, 4, x1, y1, 68 * sEnd);
            g.addColorStop(0, 'rgba(224, 242, 254, ' + (0.55 * alpha) + ')');
            g.addColorStop(0.6, 'rgba(56, 189, 248, ' + (0.3 * alpha) + ')');
            g.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(x1, y1, 68 * sEnd, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            for (let ring = 0; ring < 7; ring++) {
              const frac = ring / 6;
              const ry = y1 + (42 - frac * 92) * sEnd - vt * 16 * sEnd;
              const rx = (22 + frac * 34 + vt * 14) * sEnd;
              const spin = t * (0.022 + frac * 0.008) + ring * 1.1;
              ctx.save();
              ctx.globalAlpha = alpha * (0.85 - frac * 0.25);
              ctx.strokeStyle = ring % 2 === 0 ? '#FFFFFF' : '#7DD3FC';
              ctx.lineWidth = (4.5 - frac * 1.4) * sEnd;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.ellipse(x1, ry, rx, rx * 0.3, -0.08, spin, spin + Math.PI * 1.35);
              ctx.stroke();
              ctx.restore();
            }
          }
        }
      };
    }

    // 4. ANALOG STATIC / RF BLAST: Curved RF arcs + flying TV snow static + CRT scanline & RGB glitch tears
    if (kind === 'static') {
      const hitAt = 260;
      const duration = 760;
      const dx = x1 - x0, dy = y1 - y0;
      const baseAng = Math.atan2(dy, dx);
      const waves = Array.from({ length: 5 }, (_, i) => ({
        delay: i * 55,
        travel: 270,
        col: i % 3 === 0 ? '#4ADE80' : i % 3 === 1 ? '#F8FAFC' : '#F472B6'
      }));

      return {
        kind, hitAt, duration,
        render(ctx, t) {
          const jr = mulberry32((seed || 88) + Math.floor(t / 30) * 521);

          // Pulsing curved RF signal arcs + flying bands of retro TV snow
          for (const wv of waves) {
            const lt = t - wv.delay;
            if (lt < 0 || lt > wv.travel) continue;
            const p = lt / wv.travel;
            const sc = lerp(sStart, sEnd, p);
            const wx = lerp(x0, x1, p);
            const wy = lerp(y0, y1, p);
            const rad = lerp(24, 58, p) * sc;
            const alpha = Math.sin(p * Math.PI);

            ctx.save();
            ctx.translate(wx, wy);
            ctx.rotate(baseAng);
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = '#0F172A';
            ctx.lineWidth = 8.5 * sc;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(-rad * 0.4, 0, rad, -0.78, 0.78);
            ctx.stroke();

            ctx.strokeStyle = wv.col;
            ctx.lineWidth = 4.2 * sc;
            ctx.beginPath();
            ctx.arc(-rad * 0.4, 0, rad, -0.78, 0.78);
            ctx.stroke();

            // Flying salt-and-pepper snow specks trailing each RF arc
            for (let k = 0; k < 10; k++) {
              const sx = (jr() - 0.5) * 28 * sc;
              const sy = (jr() - 0.5) * rad * 1.4;
              const bw = (4 + jr() * 14) * sc;
              const bh = (2.5 + jr() * 4) * sc;
              const v = jr() > 0.5 ? '#FFFFFF' : jr() > 0.25 ? '#94A3B8' : '#0F172A';
              ctx.fillStyle = v;
              ctx.fillRect(sx - bw * 0.5, sy - bh * 0.5, bw, bh);
            }
            ctx.restore();
          }

          // Impact: CRT scanline tears, dense TV snow static & RGB chromatic-aberration glitch rectangles
          if (t >= hitAt - 15) {
            const st = clamp((t - (hitAt - 15)) / (duration - (hitAt - 15)), 0, 1);
            const env = st < 0.15 ? st / 0.15 : clamp(1 - (st - 0.15) / 0.85, 0, 1);
            const boxW = 128 * sEnd, boxH = 112 * sEnd;

            // RGB chromatic-aberration glitch rectangles
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 9; i++) {
              const gy = y1 + (jr() - 0.5) * boxH;
              const gh = (4 + jr() * 11) * sEnd;
              const gw = (45 + jr() * 95) * sEnd;
              const gx = x1 - gw * 0.5 + (jr() - 0.5) * 32 * sEnd;
              ctx.globalAlpha = env * 0.75;
              ctx.fillStyle = '#22D3EE';
              ctx.fillRect(gx - 6 * sEnd, gy, gw, gh);
              ctx.fillStyle = '#F43F5E';
              ctx.fillRect(gx + 6 * sEnd, gy + 1.5, gw, gh);
              if (i % 3 === 0) {
                ctx.fillStyle = '#A3E635';
                ctx.fillRect(gx, gy - 1.5, gw * 0.8, gh * 0.7);
              }
            }
            ctx.restore();

            // Dense black/white/gray TV snow grain + horizontal CRT scanline tears
            ctx.save();
            for (let i = 0; i < 65; i++) {
              const px = x1 + (jr() - 0.5) * boxW;
              const py = y1 + (jr() - 0.5) * boxH;
              const pw = (4 + jr() * 18) * sEnd;
              const ph = (2.5 + jr() * 4.5) * sEnd;
              ctx.globalAlpha = env * (0.45 + jr() * 0.55);
              ctx.fillStyle = jr() > 0.55 ? '#FFFFFF' : jr() > 0.25 ? '#64748B' : '#09090B';
              ctx.fillRect(px - pw * 0.5, py - ph * 0.5, pw, ph);
            }
            // Crisp horizontal white CRT sync-tear bars
            for (let i = 0; i < 6; i++) {
              const ly = y1 + (jr() - 0.5) * boxH * 1.1;
              const lw = (80 + jr() * 80) * sEnd;
              ctx.globalAlpha = env * 0.9;
              ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#0F172A';
              ctx.fillRect(x1 - lw * 0.5 + (jr() - 0.5) * 20, ly, lw, 2.5 * sEnd);
            }
            ctx.restore();
          }
        }
      };
    }

    // 5. DIGITAL / LASER BEAM: Focal charge flare + sustained prism laser + travelling rings + bit-sparks
    if (kind === 'beam') {
      const hitAt = 195;
      const duration = 780;
      const dx = x1 - x0, dy = y1 - y0;
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist, uy = dy / dist;
      const nx = -uy, ny = ux;
      const baseAng = Math.atan2(dy, dx);

      const bits = Array.from({ length: 28 }, (_, i) => ({
        spawnT: 130 + rng() * 360,
        u0: rng() * 0.9,
        side: (rng() - 0.5) * 34,
        spd: 140 + rng() * 140,
        size: 3 + rng() * 4.5,
        life: 180 + rng() * 180,
        col: i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? '#22D3EE' : '#F472B6'
      }));
      const impactBits = Array.from({ length: 18 }, (_, i) => ({
        a: (i / 18) * Math.PI * 2 + rng() * 0.25,
        dist: 38 + rng() * 64,
        size: 3.5 + rng() * 4.5,
        col: i % 2 === 0 ? '#22D3EE' : '#F472B6'
      }));

      return {
        kind, hitAt, duration,
        render(ctx, t) {
          // 0-210ms: focal charge flare & rotating reticle ring on attacker
          if (t < 230) {
            const p = clamp(t / 230, 0, 1);
            const env = Math.sin(p * Math.PI);
            const r = (36 - p * 18) * sStart;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const g = ctx.createRadialGradient(x0, y0, 2, x0, y0, 48 * sStart);
            g.addColorStop(0, 'rgba(255, 255, 255, ' + (0.95 * env) + ')');
            g.addColorStop(0.45, 'rgba(34, 211, 238, ' + (0.7 * env) + ')');
            g.addColorStop(1, 'rgba(244, 114, 182, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(x0, y0, 48 * sStart, 0, Math.PI * 2);
            ctx.fill();

            ctx.translate(x0, y0);
            ctx.rotate(t * 0.025);
            ctx.strokeStyle = 'rgba(103, 232, 249, ' + env + ')';
            ctx.lineWidth = 3;
            ctx.setLineDash([10, 6]);
            ctx.beginPath();
            ctx.arc(0, 0, Math.max(8, r), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // 145-590ms: sustained multi-layered prism laser beam + travelling energy rings
          if (t >= 145 && t <= 590) {
            const bt = (t - 145) / 445;
            const reach = clamp((t - 145) / 55, 0, 1);
            const fade = bt > 0.72 ? clamp(1 - (bt - 0.72) / 0.28, 0, 1) : 1;
            const pulse = 1 + 0.14 * Math.sin(t * 0.07);
            const bx = lerp(x0, x1, reach), by = lerp(y0, y1, reach);

            // Subtle dark outline for sky readability
            ctx.save();
            ctx.globalAlpha = fade * 0.45;
            strokePolyline(ctx, [{ x: x0, y: y0 }, { x: bx, y: by }], '#0F172A', 28 * pulse);
            ctx.restore();

            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = fade;
            // Outer magenta/cyan prism bloom
            strokePolyline(ctx, [{ x: x0, y: y0 }, { x: bx, y: by }], 'rgba(232, 121, 249, 0.45)', 36 * pulse);
            strokePolyline(ctx, [{ x: x0, y: y0 }, { x: bx, y: by }], 'rgba(34, 211, 238, 0.78)', 20 * pulse);
            // Blazing white-hot core
            strokePolyline(ctx, [{ x: x0, y: y0 }, { x: bx, y: by }], '#FFFFFF', 8.5 * pulse);

            // 6 pulsing energy rings racing down the beam
            for (let r = 0; r < 6; r++) {
              const u = (((t - 145) * 0.0042 + r / 6) % 1) * reach;
              const rx = lerp(x0, x1, u), ry = lerp(y0, y1, u);
              const sc = lerp(sStart, sEnd, u);
              ctx.save();
              ctx.translate(rx, ry);
              ctx.rotate(baseAng);
              ctx.strokeStyle = r % 2 === 0 ? '#67E8F9' : '#F472B6';
              ctx.lineWidth = 3.2;
              ctx.beginPath();
              ctx.ellipse(0, 0, 7 * sc, 21 * sc * pulse, 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }

            // Streaming digital bit-sparks along the beam
            for (const b of bits) {
              const lt = t - b.spawnT;
              if (lt < 0 || lt > b.life) continue;
              const p = lt / b.life;
              const u = clamp(b.u0 + p * 0.35, 0, reach);
              const px = x0 + dx * u + nx * b.side * (1 - p * 0.4);
              const py = y0 + dy * u + ny * b.side * (1 - p * 0.4);
              ctx.globalAlpha = fade * (1 - p);
              ctx.fillStyle = b.col;
              ctx.fillRect(px - b.size * 0.5, py - b.size * 0.5, b.size * 1.6, b.size);
            }
            ctx.restore();
          }

          // 195-780ms: sizzling radial prism energy flare on target
          if (t >= hitAt - 5) {
            const st = clamp((t - (hitAt - 5)) / (duration - (hitAt - 5)), 0, 1);
            const es = easeOutCubic(st);
            const alpha = 1 - st * st;

            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const gr = (52 + es * 56) * sEnd;
            const g = ctx.createRadialGradient(x1, y1, 3, x1, y1, gr);
            g.addColorStop(0, 'rgba(255, 255, 255, ' + (0.95 * alpha) + ')');
            g.addColorStop(0.35, 'rgba(34, 211, 238, ' + (0.78 * alpha) + ')');
            g.addColorStop(0.7, 'rgba(232, 121, 249, ' + (0.45 * alpha) + ')');
            g.addColorStop(1, 'rgba(232, 121, 249, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(x1, y1, gr, 0, Math.PI * 2);
            ctx.fill();

            // Expanding digital ring + prism flare rays
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = '#67E8F9';
            ctx.lineWidth = 4 * (1 - st * 0.6);
            ctx.beginPath();
            ctx.arc(x1, y1, (16 + es * 68) * sEnd, 0, Math.PI * 2);
            ctx.stroke();

            drawStar(ctx, x1, y1, (30 + es * 52) * sEnd, (6 + es * 8) * sEnd, 4, t * 0.01, '#FFFFFF', null, 0);

            for (const ib of impactBits) {
              const px = x1 + Math.cos(ib.a) * ib.dist * sEnd * es;
              const py = y1 + Math.sin(ib.a) * ib.dist * sEnd * es;
              ctx.fillStyle = ib.col;
              ctx.fillRect(px - ib.size * 0.5, py - ib.size * 0.5, ib.size, ib.size);
            }
            ctx.restore();
          }
        }
      };
    }

    // 6. THROWN PARTS: Rapid-fire volley of 5 tumbling metallic FPV parts + metallic impact sparks
    if (kind === 'parts') {
      const hitAt = 340;
      const duration = 760;
      const volley = Array.from({ length: 5 }, (_, i) => ({
        delay: i * 44,
        travel: 310,
        arcLift: 46 + (i % 3) * 28,
        side: (i - 2) * 18,
        variant: i % 3,
        rotSpd: (i % 2 === 0 ? 1 : -1) * (11 + i * 1.4),
        size: 26 + (i % 2) * 5
      }));
      const sparks = Array.from({ length: 22 }, (_, i) => ({
        a: (i / 22) * Math.PI * 2 + (rng() - 0.5) * 0.3,
        dist: 34 + rng() * 68,
        len: 8 + rng() * 14,
        col: i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? '#FEF08A' : '#FB923C'
      }));

      return {
        kind, hitAt, duration,
        render(ctx, t) {
          for (const it of volley) {
            const lt = t - it.delay;
            if (lt < 0 || lt > it.travel) continue;
            const p = clamp(lt / it.travel, 0, 1);
            const cx = (x0 + x1) * 0.5 + it.side;
            const cy = Math.min(y0, y1) - it.arcLift;
            const pt = quadPt(x0, y0, cx, cy, x1, y1, p);
            const sc = lerp(sStart, sEnd, p);

            // Curved metallic motion-blur arc
            if (p > 0.08) {
              const p0 = Math.max(0, p - 0.22);
              ctx.save();
              ctx.beginPath();
              for (let k = 0; k <= 6; k++) {
                const q = quadPt(x0, y0, cx, cy, x1, y1, lerp(p0, p, k / 6));
                if (k === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
              }
              ctx.strokeStyle = 'rgba(226, 232, 240, 0.7)';
              ctx.lineWidth = 6 * sc;
              ctx.lineCap = 'round';
              ctx.stroke();
              ctx.restore();
            }

            drawFpvPart(ctx, pt.x, pt.y, it.size * sc, p * it.rotSpd, it.variant);
          }

          // Sharp metallic ping + bouncing welding sparks on impact
          if (t >= hitAt - 15) {
            const st = clamp((t - (hitAt - 15)) / (duration - (hitAt - 15)), 0, 1);
            const es = easeOutCubic(st);
            const alpha = 1 - st * st;

            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            // Crisp 4-point metallic glint flash
            if (st < 0.5) {
              const fa = 1 - st / 0.5;
              ctx.globalAlpha = fa;
              drawStar(ctx, x1, y1, (22 + es * 52) * sEnd, (4 + es * 7) * sEnd, 4, 0.2 + st * 0.6, '#FFFFFF', null, 0);
              drawStar(ctx, x1, y1, (16 + es * 36) * sEnd, (3 + es * 5) * sEnd, 4, 0.95 + st * 0.6, '#FEF08A', null, 0);
            }
            // Ping ring
            ctx.globalAlpha = alpha * 0.8;
            ctx.strokeStyle = '#E2E8F0';
            ctx.lineWidth = 3.5 * (1 - st * 0.6);
            ctx.beginPath();
            ctx.arc(x1, y1, (14 + es * 54) * sEnd, 0, Math.PI * 2);
            ctx.stroke();

            // Sharp bouncing metallic spark streaks with gravity
            ctx.globalAlpha = alpha;
            for (const sp of sparks) {
              const d = sp.dist * sEnd * es;
              const sx = x1 + Math.cos(sp.a) * d;
              const sy = y1 + Math.sin(sp.a) * d + 34 * st * st;
              const tx = sx - Math.cos(sp.a) * sp.len * sEnd * (1 - st * 0.5);
              const ty = sy - Math.sin(sp.a) * sp.len * sEnd * (1 - st * 0.5);
              ctx.strokeStyle = sp.col;
              ctx.lineWidth = 2.6 * (1 - st * 0.4);
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(tx, ty);
              ctx.lineTo(sx, sy);
              ctx.stroke();
            }
            ctx.restore();
          }
        }
      };
    }

    // 7. COSMIC / STARS: Sweeping nebula-glow ribbon of shimmering stars + mini-supernova impact
    if (kind === 'cosmic') {
      const hitAt = 350;
      const duration = 840;
      const cx = (x0 + x1) * 0.5 + (fromPlayer ? -46 : 46);
      const cy = Math.min(y0, y1) - 70;

      const stars = Array.from({ length: 14 }, (_, i) => ({
        delay: i * 24,
        travel: 325,
        side: (rng() - 0.5) * 44,
        size: 11 + rng() * 12,
        pts: i % 2 === 0 ? 4 : 5,
        rot0: rng() * Math.PI * 2,
        rotSpd: (rng() - 0.5) * 7,
        col: i % 4 === 0 ? '#FEF08A' : i % 4 === 1 ? '#67E8F9' : i % 4 === 2 ? '#F472B6' : '#FFFFFF'
      }));
      const nova = Array.from({ length: 24 }, (_, i) => ({
        a: (i / 24) * Math.PI * 2 + (rng() - 0.5) * 0.25,
        dist: 30 + rng() * 76,
        size: 6 + rng() * 11,
        pts: i % 2 === 0 ? 4 : 5,
        col: i % 3 === 0 ? '#FEF08A' : i % 3 === 1 ? '#C084FC' : '#67E8F9'
      }));

      return {
        kind, hitAt, duration,
        render(ctx, t) {
          // Sweeping translucent violet/indigo/cyan nebula mist ribbon
          const head = easeOutQuad(clamp(t / 350, 0, 1));
          const tail = easeOutQuad(clamp((t - 240) / 300, 0, 1));
          if (head > tail + 0.02) {
            const steps = 10;
            for (let s = 0; s <= steps; s++) {
              const u = lerp(tail, head, s / steps);
              const pt = quadPt(x0, y0, cx, cy, x1, y1, u);
              const sc = lerp(sStart, sEnd, u);
              const r = (24 + Math.sin(u * Math.PI) * 28) * sc;
              const g = ctx.createRadialGradient(pt.x, pt.y, 2, pt.x, pt.y, r);
              g.addColorStop(0, 'rgba(192, 132, 252, 0.36)');
              g.addColorStop(0.55, 'rgba(99, 102, 241, 0.24)');
              g.addColorStop(1, 'rgba(56, 189, 248, 0)');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Shimmering 4- and 5-pointed stars arcing along the ribbon
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (const st of stars) {
            const lt = t - st.delay;
            if (lt < 0 || lt > st.travel) continue;
            const p = clamp(lt / st.travel, 0, 1);
            const pt = quadPt(x0, y0, cx, cy, x1, y1, p);
            const sc = lerp(sStart, sEnd, p);
            const sx = pt.x + st.side * Math.sin(p * Math.PI) * sc;
            const sy = pt.y + Math.cos(p * 8 + st.rot0) * 10 * sc;
            const tw = 0.75 + 0.35 * Math.sin(t * 0.045 + st.rot0);
            ctx.globalAlpha = Math.sin(p * Math.PI);
            drawStar(ctx, sx, sy, st.size * sc * tw, st.size * 0.38 * sc * tw, st.pts, st.rot0 + p * st.rotSpd, st.col, null, 0);
          }

          // Impact: dazzling mini-supernova with dual starlight rings & starburst
          if (t >= hitAt - 15) {
            const nt = clamp((t - (hitAt - 15)) / (duration - (hitAt - 15)), 0, 1);
            const en = easeOutCubic(nt);
            const alpha = 1 - nt * nt;

            const gr = (58 + en * 62) * sEnd;
            const g = ctx.createRadialGradient(x1, y1, 4, x1, y1, gr);
            g.addColorStop(0, 'rgba(255, 255, 255, ' + (0.95 * alpha) + ')');
            g.addColorStop(0.32, 'rgba(254, 240, 138, ' + (0.75 * alpha) + ')');
            g.addColorStop(0.62, 'rgba(192, 132, 252, ' + (0.48 * alpha) + ')');
            g.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(x1, y1, gr, 0, Math.PI * 2);
            ctx.fill();

            ctx.globalAlpha = alpha;
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 4.2 * (1 - nt * 0.5);
            ctx.beginPath();
            ctx.arc(x1, y1, (18 + en * 66) * sEnd, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = '#C084FC';
            ctx.lineWidth = 3 * (1 - nt * 0.5);
            ctx.beginPath();
            ctx.arc(x1, y1, (10 + en * 86) * sEnd, 0, Math.PI * 2);
            ctx.stroke();

            drawStar(ctx, x1, y1, (34 + en * 48) * sEnd, (8 + en * 10) * sEnd, 4, nt * 0.8, '#FFFFFF', null, 0);

            for (const nv of nova) {
              const px = x1 + Math.cos(nv.a) * nv.dist * sEnd * en;
              const py = y1 + Math.sin(nv.a) * nv.dist * sEnd * en;
              const sr = nv.size * sEnd * (1 - nt * 0.55);
              drawStar(ctx, px, py, sr, sr * 0.36, nv.pts, nv.a + nt * 3, nv.col, null, 0);
            }
          }
          ctx.restore();
        }
      };
    }

    // 8. CONTACT IMPACT: Snappy attacker lunge + manga speed-lines + double shockwave ring + heavy crunch burst
    if (kind === 'contact') {
      const hitAt = 240;
      const duration = 680;
      const dx = x1 - x0, dy = y1 - y0;
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist, uy = dy / dist;
      const nx = -uy, ny = ux;

      const lines = Array.from({ length: 14 }, (_, i) => ({
        side: (i - 6.5) * 14 + (rng() - 0.5) * 8,
        u0: rng() * 0.35,
        len: 55 + rng() * 65,
        w: 2.5 + rng() * 3.5
      }));
      const streaks = Array.from({ length: 18 }, (_, i) => ({
        a: (i / 18) * Math.PI * 2 + (rng() - 0.5) * 0.25,
        dist: 40 + rng() * 66,
        len: 16 + rng() * 20,
        col: i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? '#FDE047' : '#FB923C'
      }));
      const dusts = Array.from({ length: 8 }, (_, i) => ({
        a: (i / 8) * Math.PI * 2 + rng() * 0.3,
        dist: 26 + rng() * 36,
        r: 12 + rng() * 12
      }));

      return {
        kind, hitAt, duration,
        render(ctx, t) {
          // 0-275ms: bold directional manga speed-lines along the lunge corridor
          if (t < 275) {
            const p = clamp(t / 275, 0, 1);
            const alpha = Math.sin(p * Math.PI) * 0.9;
            ctx.save();
            ctx.globalAlpha = alpha;
            for (const ln of lines) {
              const u = clamp(ln.u0 + p * 0.65, 0, 0.95);
              const px = x0 + dx * u + nx * ln.side;
              const py = y0 + dy * u + ny * ln.side;
              ctx.strokeStyle = '#0F172A';
              ctx.lineWidth = ln.w + 2.4;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(px, py);
              ctx.lineTo(px - ux * ln.len, py - uy * ln.len);
              ctx.stroke();

              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = ln.w;
              ctx.beginPath();
              ctx.moveTo(px, py);
              ctx.lineTo(px - ux * ln.len, py - uy * ln.len);
              ctx.stroke();
            }
            ctx.restore();
          }

          // 240-680ms: double shockwave ring + heavy crunch starburst + flying spark streaks + dust
          if (t >= hitAt - 10) {
            const ct = clamp((t - (hitAt - 10)) / (duration - (hitAt - 10)), 0, 1);
            const ec = easeOutCubic(ct);
            const alpha = 1 - ct * ct;

            // Impact dust puffs
            for (const d of dusts) {
              const px = x1 + Math.cos(d.a) * d.dist * sEnd * ec;
              const py = y1 + Math.sin(d.a) * d.dist * sEnd * ec;
              ctx.save();
              ctx.globalAlpha = alpha * 0.72;
              ctx.fillStyle = '#F1F5F9';
              ctx.strokeStyle = '#475569';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(px, py, d.r * sEnd * (0.6 + ec * 0.6), 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.restore();
            }

            // Double expanding shockwave ring
            ctx.save();
            ctx.globalAlpha = alpha;
            const r1 = (18 + ec * 78) * sEnd;
            ctx.strokeStyle = '#0F172A';
            ctx.lineWidth = (9 - ct * 5) * sEnd;
            ctx.beginPath();
            ctx.arc(x1, y1, r1, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = (5 - ct * 3) * sEnd;
            ctx.beginPath();
            ctx.arc(x1, y1, r1, 0, Math.PI * 2);
            ctx.stroke();

            const r2 = (10 + ec * 52) * sEnd;
            ctx.strokeStyle = '#FACC15';
            ctx.lineWidth = (5.5 - ct * 3.5) * sEnd;
            ctx.beginPath();
            ctx.arc(x1, y1, r2, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();

            // Crisp heavy crunch starburst at impact core
            if (ct < 0.55) {
              const sb = ct / 0.55;
              ctx.save();
              ctx.globalAlpha = 1 - sb;
              drawStarburst(ctx, x1, y1, (26 + easeOutQuad(sb) * 44) * sEnd, (10 + easeOutQuad(sb) * 16) * sEnd, 10, sb * 0.3, '#FACC15', '#0F172A', 3.2);
              drawStarburst(ctx, x1, y1, (16 + easeOutQuad(sb) * 26) * sEnd, (6 + easeOutQuad(sb) * 10) * sEnd, 10, sb * 0.3 + 0.16, '#FFFFFF', null, 0);
              ctx.restore();
            }

            // Flying kinetic spark streaks
            ctx.save();
            ctx.globalAlpha = alpha;
            for (const sk of streaks) {
              const d0 = sk.dist * sEnd * ec * 0.45;
              const d1 = d0 + sk.len * sEnd * (1 - ct * 0.5);
              ctx.strokeStyle = '#0F172A';
              ctx.lineWidth = 5.2 * (1 - ct * 0.4);
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(x1 + Math.cos(sk.a) * d0, y1 + Math.sin(sk.a) * d0);
              ctx.lineTo(x1 + Math.cos(sk.a) * d1, y1 + Math.sin(sk.a) * d1);
              ctx.stroke();

              ctx.strokeStyle = sk.col;
              ctx.lineWidth = 2.6 * (1 - ct * 0.4);
              ctx.beginPath();
              ctx.moveTo(x1 + Math.cos(sk.a) * d0, y1 + Math.sin(sk.a) * d0);
              ctx.lineTo(x1 + Math.cos(sk.a) * d1, y1 + Math.sin(sk.a) * d1);
              ctx.stroke();
            }
            ctx.restore();
          }
        }
      };
    }

    const hitAt = 465;
    const duration = 820;
    const ctrlX = (x0 + x1) * 0.5 + (fromPlayer ? -18 : 18);
    const ctrlY = Math.min(y0, y1) - 135;

    const trail = Array.from({ length: 16 }, (_, i) => ({
      spawnT: i * 28,
      u: clamp((i * 28) / hitAt, 0, 0.96),
      life: 240 + rng() * 140,
      isSpark: i % 2 === 1,
      vx: (rng() - 0.5) * 32,
      vy: -14 - rng() * 26,
      r: 7 + rng() * 7
    }));
    const puffs = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 2 + (rng() - 0.5) * 0.35;
      return { a, dist: 24 + rng() * 44, r: 12 + rng() * 11, shade: i % 2 === 0 ? '#F1F5F9' : '#CBD5E1' };
    });
    const boomSparks = Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2 + (rng() - 0.5) * 0.25;
      return {
        a,
        dist: 42 + rng() * 62,
        r: 4 + rng() * 4.5,
        col: i % 3 === 0 ? '#FACC15' : i % 3 === 1 ? '#FB923C' : '#38BDF8'
      };
    });

    return {
      kind: 'lipo', hitAt, duration,
      render(ctx, t) {
        if (t <= hitAt) {
          const p = clamp(t / hitAt, 0, 1);
          const pt = quadPt(x0, y0, ctrlX, ctrlY, x1, y1, p);
          const sc = lerp(sStart, sEnd, p);

          const gx = lerp(x0, x1, p);
          const gy = lerp(y0 + 36, y1 + 36, p);
          const heightFactor = clamp(1 - (gy - pt.y) / 260, 0.35, 1);
          ctx.save();
          ctx.fillStyle = 'rgba(15, 23, 42, ' + (0.24 * heightFactor) + ')';
          ctx.beginPath();
          ctx.ellipse(gx, gy, 24 * sc * heightFactor, 8 * sc * heightFactor, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (p > 0.06) {
            const p0 = Math.max(0, p - 0.24);
            ctx.save();
            ctx.beginPath();
            for (let k = 0; k <= 8; k++) {
              const u = lerp(p0, p, k / 8);
              const q = quadPt(x0, y0, ctrlX, ctrlY, x1, y1, u);
              if (k === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
            }
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
            ctx.lineWidth = 10 * sc;
            ctx.lineCap = 'round';
            ctx.stroke();
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
            ctx.lineWidth = 4 * sc;
            ctx.stroke();
            ctx.restore();
          }

          for (const tr of trail) {
            const lt = t - tr.spawnT;
            if (lt < 0 || lt > tr.life) continue;
            const tp = lt / tr.life;
            const b = quadPt(x0, y0, ctrlX, ctrlY, x1, y1, tr.u);
            const tx = b.x + tr.vx * tp;
            const ty = b.y + tr.vy * tp;
            const tsc = lerp(sStart, sEnd, tr.u);
            ctx.save();
            ctx.globalAlpha = (1 - tp) * 0.92;
            if (tr.isSpark) {
              ctx.fillStyle = '#FDE047';
              ctx.strokeStyle = INK;
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.arc(tx, ty, Math.max(1.5, tr.r * 0.55 * tsc * (1 - tp * 0.5)), 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            } else {
              ctx.fillStyle = '#E2E8F0';
              ctx.strokeStyle = '#334155';
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.arc(tx, ty, tr.r * tsc * (0.65 + tp * 0.7), 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
            ctx.restore();
          }

          const size = 72 * sc;
          const rot = p * Math.PI * 4.2 * (fromPlayer ? 1 : -1);
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(rot);
          ctx.shadowColor = 'rgba(15, 23, 42, 0.45)';
          ctx.shadowBlur = 8;
          ctx.shadowOffsetY = 4;
          if (lipoImg.complete && lipoImg.naturalWidth > 0) {
            ctx.drawImage(lipoImg, -size * 0.5, -size * 0.5, size, size);
          } else {
            drawFallbackLiPo(ctx, size * 0.45);
          }
          ctx.restore();
        }

        if (t >= hitAt) {
          const bt = clamp((t - hitAt) / (duration - hitAt), 0, 1);
          const eb = easeOutCubic(bt);
          const alpha = 1 - bt * bt;

          for (const pf of puffs) {
            const px = x1 + Math.cos(pf.a) * pf.dist * sEnd * eb;
            const py = y1 + Math.sin(pf.a) * pf.dist * sEnd * eb - 10 * bt;
            const pr = pf.r * sEnd * (0.55 + eb * 0.75) * (1 - bt * 0.35);
            ctx.save();
            ctx.globalAlpha = alpha * 0.92;
            ctx.fillStyle = pf.shade;
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(px, py, Math.max(1, pr), 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }

          if (bt < 0.65) {
            const sb = bt / 0.65;
            ctx.save();
            ctx.globalAlpha = 1 - sb;
            drawStarburst(ctx, x1, y1, (22 + easeOutQuad(sb) * 52) * sEnd, (10 + easeOutQuad(sb) * 22) * sEnd, 10, sb * 0.4, '#F97316', INK, 3);
            drawStarburst(ctx, x1, y1, (14 + easeOutQuad(sb) * 32) * sEnd, (7 + easeOutQuad(sb) * 14) * sEnd, 10, sb * 0.4 + 0.15, '#FEF08A', null, 0);
            ctx.restore();
          }

          for (const sp of boomSparks) {
            const sx = x1 + Math.cos(sp.a) * sp.dist * sEnd * eb;
            const sy = y1 + Math.sin(sp.a) * sp.dist * sEnd * eb + 24 * bt * bt;
            const sr = sp.r * sEnd * (1 - bt * 0.7);
            if (sr <= 0.8) continue;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = sp.col;
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(sx, sy, sr, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    };
  }

  let active = null;
  let rafId = 0;
  let manualClock = false;

  function resizeCanvas(cvs, field) {
    const dpr = Math.min(DPR_CAP, window.devicePixelRatio || 1);
    const w = field.clientWidth || 412;
    const h = field.clientHeight || 680;
    const tw = Math.round(w * dpr), th = Math.round(h * dpr);
    if (cvs.width !== tw || cvs.height !== th) {
      cvs.width = tw;
      cvs.height = th;
    }
    const ctx = cvs.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function centerInField(el, field) {
    const r = el.getBoundingClientRect();
    const fr = field.getBoundingClientRect();
    return {
      x: r.left - fr.left + r.width * 0.5,
      y: r.top - fr.top + r.height * 0.5
    };
  }

  function contactLunge(who, fromEl, toEl, slowmo) {
    const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    const dx = (b.left + b.width * 0.5) - (a.left + a.width * 0.5);
    const dy = (b.top + b.height * 0.5) - (a.top + a.height * 0.5);
    const k = who === 'mine' ? 0.62 : 0.55, sc = who === 'mine' ? 0.78 : 1.38;
    fromEl.animate([
      { transform: 'none', offset: 0 },
      { transform: 'translate(' + (-dx * 0.07) + 'px,' + (-dy * 0.07) + 'px) scale(' + (who === 'mine' ? 1.06 : 0.94) + ')', offset: 0.2 },
      { transform: 'translate(' + (dx * k) + 'px,' + (dy * k) + 'px) scale(' + sc + ')', offset: 0.48 },
      { transform: 'none', offset: 1 }
    ], { duration: 500 * (slowmo || 1), easing: 'ease-in-out' });
  }

  function recoil(who, fromEl, toEl, slowmo) {
    const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    const dx = (b.left + b.width * 0.5) - (a.left + a.width * 0.5);
    const dy = (b.top + b.height * 0.5) - (a.top + a.height * 0.5);
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const kick = who === 'mine' ? 18 : 14;
    const lean = who === 'mine' ? 12 : 9;
    fromEl.animate([
      { transform: 'none', offset: 0 },
      { transform: 'translate(' + (ux * lean) + 'px, ' + (uy * lean) + 'px) scale(1.06, 0.95)', offset: 0.22 },
      { transform: 'translate(' + (-ux * kick) + 'px, ' + (-uy * kick) + 'px) scale(0.95, 1.05)', offset: 0.52 },
      { transform: 'none', offset: 1 }
    ], { duration: 290 * (slowmo || 1), easing: 'ease-out' });
  }

  function stepAt(now) {
    if (!active) return false;
    const { ctx, w, h } = resizeCanvas(active.cvs, active.field);
    ctx.clearRect(0, 0, w, h);
    if (!active.cvs.isConnected) { const hit = !active.hitFired, h = active.onHit; active = null; rafId = 0; if (hit && h) h(); return false; }
    const elapsed = (now - active.startTime) / active.slowmo;
    if (!active.hitFired && elapsed >= active.fx.hitAt) {
      active.hitFired = true;
      if (active.onHit) active.onHit();
    }
    if (elapsed >= active.fx.duration) {
      ctx.clearRect(0, 0, w, h);
      const done = active.onDone;
      active = null;
      rafId = 0;
      if (done) done();
      return false;
    }
    try { active.fx.render(ctx, Math.max(0, elapsed)); } catch (e) { /* a draw error never blocks the battle */ }
    return true;
  }

  function loop(now) {
    if (manualClock) { rafId = 0; return; }
    if (stepAt(now)) rafId = requestAnimationFrame(loop);
  }

  function stop() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (active && !active.hitFired && active.onHit && active.cvs.isConnected) { active.hitFired = true; try { active.onHit(); } catch (e) {} }
    if (active) {
      const ctx = active.cvs.getContext('2d');
      ctx.clearRect(0, 0, active.cvs.width, active.cvs.height);
      active = null;
    }
  }

  function play(opts) {
    stop();
    const field = opts.field || document.getElementById('f2-field');
    const cvs = opts.canvas || document.getElementById('f2-fx-canvas');
    const fromEl = opts.fromEl || document.getElementById(opts.who === 'mine' ? 'f2-mine' : 'f2-enemy');
    const toEl = opts.toEl || document.getElementById(opts.who === 'mine' ? 'f2-enemy' : 'f2-mine');
    if (!field || !cvs || !fromEl || !toEl || !KINDS[opts.kind]) {
      if (opts.onHit) opts.onHit();
      if (opts.onDone) opts.onDone();
      return null;
    }
    const p0 = centerInField(fromEl, field);
    const p1 = centerInField(toEl, field);
    const dx = p1.x - p0.x, dy = p1.y - p0.y;
    const len = Math.hypot(dx, dy) || 1;
    const launchPush = opts.who === 'mine' ? 34 : 20;
    const x0 = p0.x + (dx / len) * launchPush;
    const y0 = p0.y + (dy / len) * launchPush - (opts.who === 'mine' ? 10 : 0);

    const slowmo = opts.slowmo || 1;
    if (opts.kind === 'contact') contactLunge(opts.who, fromEl, toEl, slowmo); else recoil(opts.who, fromEl, toEl, slowmo);

    const fx = createEffect(opts.kind, {
      x0, y0, x1: p1.x, y1: p1.y,
      fromPlayer: opts.who === 'mine',
      seed: opts.seed || ((Date.now() & 0xffff) || 1337)
    });

    active = {
      cvs, field, fx, slowmo,
      startTime: opts.now != null ? opts.now : performance.now(),
      hitFired: false,
      onHit: opts.onHit || null,
      onDone: opts.onDone || null
    };

    if (!manualClock) {
      rafId = requestAnimationFrame(loop);
    } else {
      stepAt(active.startTime);
    }
    return fx;
  }

  const CATS = ['flames', 'lightning', 'lipo', 'rock', 'wind', 'static', 'beam', 'parts', 'cosmic', 'contact'];
  const EXPLICIT = {
    flames: ['Thermal Runaway','Spark Puff','ESC Pop','Let the Smoke Out','Tin Blob Drop','63/37 Tongue','Blob Joint','60/40 Splash','Rosin Bubble','Sizzle Tail','Reflow Surge','MOSFET Flare','DShot600 Dash','Exhaust Blast','Orbital Burn','Sunbeam','Solar Flare','Supernova','Ember Fist','Stellar Expansion','Afterburner Dive','Turbine Jet','Flux Spit','Chain Slam'],
    lightning: ['XT30 Snap','Bolt Shock','Arc Feather','6S Overvolt','Solar C-Rating','Arc Pounce','Static Spark','Volt Ricochet','Arc Claw','Storm Cell Fang','Amp Flutter','Spike Filter','Breaker Swipe','Short Trip','Hot Plug Strike','Reverse Polarity','BLHeli Beep','6S Arc Bite','Thunderhead Slam','Megavolt Tempest','48kHz Hum','Pole Reversal','Shockwave'],
    lipo: ['1S Zip','Voltage Sag','Balance Lead Lash','2S Twin Punch','1S Carry','PH2.0 Pinch','Amp Swarm','XT60 Snap','4S Punch-Out','Gator Discharge','6S Discharge','High-C Blitz','2S Cheek Slam','4S Blitz Pounce','ESR Discharge','Amp Slam','Beak Snap'],
    rock: ['Concrete Kiss','Concrete Ricochet','Concrete Bounce','Rebar Slam','Seismic Crash','Moonfall','Pebble Toss','Meteor Shower','Rock Sample','Shard Flick','Rock Chuck','Impact Event','Crater Bonk','Acorn Drop','Junk Orbit','Pillar Breaker','Geode Crash','Moon Buddy','Extinction Event','Supergiant Slam','6mm Shell Drop','Titanium Rivet'],
    wind: ['Prop Wash','Pixie Ductstorm','Prop Hurricane','Yaw Spin Blizzard','Wash-Out Dive','Propwash Vortex','Ear Gust','Belly Blower','Croak Turbine','Aurora Cyclone','Bark Burst','Quack Gust','Washout Splash','Vortex Quack','Triblade Twister','Rainbow Rotor','Mach Hurricane','Quad Desync Roar','Anaglyph Funnel','Dust Devil','Solar Wind','Dust Storm','Motor Desync','Stator Spin','Nebula Wash','Dark Flow','Typhoon Bash','Loose Prop Nut'],
    static: ['Snow Fuzz','25mW Sneak','VTX Blast','Multipath Ghosting','Static Shriek','RSSI Scream','Failsafe Wail','Goggle Glare','Snowstorm Tail','Band Puff','800mW Blast','IMD Bleed','Chroma Static','Triple Diversity','1W Crossfire','Multipath Chorus','Snow Scatter','Static Scurry','Static Hiss','CRT Roll','Channel Blink','200mW Flash','Raceband 8','Echo Bounce','Multipath Blur','Snowstorm Plume','Scanline Fan','Analog Eclipse','Failsafe Abyss','Beep Ping','Static Downlink','Brain Wave','Mind Meld','Selfie Flash','Scanline Lash','Roll-Bar Crush','Croak? '].filter(x => x !== 'Croak? '),
    beam: ['Bitrate Breath','Golden Bitrate','Prism Horn','Horizon Lock Beam','4K Superview Spear','Fiber-Optic Surge','Carrier Beam','Helical Wrath','Tractor Tap','Probe Beam','Prism Beam','4K Prism Burst','Holo Dive','Visor Glint','Grumpy Glare','4K Flash'],
    parts: ['SD Card Toss','Reticle Toss','Ring Toss','Ring Boomerang','Bolt Toss','Spike Scatter','Anodized Volley','Static Feather','Flux Flick','Shutter Snap'],
    cosmic: ['Twinkle Flash','Star Prick','Twinkle Burst','Stardust Puff','Galaxy Gaze','Star Dot','Starline Strike','Star Map','Starlight Scepter','Spiral Arm','Hundred Billion Stars','Shimmer Lash','Polar Glow','Low-Light Claw','Starlight Pounce','Event Horizon','Singularity','Halo Crush','Moon Prank','Ice Trail','Icy Orbit','Full Power'],
    contact: ['Throttle Punch','Power Loop','Stinger Thrust','Scrap Swing','Clip Pinch','Cable Clamp','Specter Curl','Poltergains','Countdown Zip','Liftoff Slam','Tic-Toc','Dynamic Range Fang','Lollipop Whip','Balance Chirp','Red Dust']
  };
  const BY_NAME = {};
  for (const c of CATS) for (const n of EXPLICIT[c] || []) { if (BY_NAME[n] && BY_NAME[n] !== c) console.error('dup', n); BY_NAME[n] = c; }
  const RULES = [
    ['flames', /fire|flame|flaming|ember|molten|solder|exhaust|afterburner|solar flare|supernova/],
    ['lightning', /lightning|thunder|megavolt|arc |\bzap|shock/],
    ['lipo', /\b[1246]s\b|lipo|discharge|high-c/],
    ['rock', /rock|rubble|concrete|rebar|pebble|meteor|crater|seismic|boulder/],
    ['wind', /prop ?wash|gust|gale|hurricane|vortex|cyclone|typhoon|wind|twister|blizzard/],
    ['static', /static|snow|shriek|wail|hiss|squelch|scanline|\bcrt\b|multipath|failsafe|\brf\b|\d+mw|interference/],
    ['beam', /beam|laser|prism/],
    ['parts', /toss|throw|fling|volley|boomerang/],
    ['cosmic', /star|cosmic|nebula|galaxy|twinkle|aurora/],
  ];
  const FALLBACK = { LiPo: 'lightning', Brushless: 'wind', Carbon: 'contact', Analog: 'static', Digital: 'beam' };
  function baseName(n) { return String(n || '').replace(/ MAX$/, ''); }
  function categorize(mv, type) {
    if (!mv || !(mv.pow > 0)) return null;
    const n = baseName(mv.name);
    if (BY_NAME[n]) return BY_NAME[n];
    const s = (' ' + n + ' ').toLowerCase();
    for (const [c, re] of RULES) if (re.test(s)) return c;
    return FALLBACK[type] || 'contact';
  }

  // kindForMove(mv, type): category for a damaging move; null for non-damaging moves (no projectile).
  function kindForMove(mv, type) { return categorize(mv, type); }

  window.WS_ATTACK_FX = {
    play,
    stop,
    kindForMove,
    KINDS: Object.keys(KINDS),
    setManualClock(v) { manualClock = !!v; if (manualClock && rafId) { cancelAnimationFrame(rafId); rafId = 0; } },
    stepAt,
    isActive() { return !!active; }
  };
})();
