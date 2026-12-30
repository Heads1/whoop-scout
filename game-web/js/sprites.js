// Friendly Rounded Cartoon / Critter-Art Renderer for WHOOP SCOUT (Daytime PoGo Style)
// 100% original art, cute proportions, thick navy outlines (#1E293B), soft shading.

window.WhoopSprites = (function () {
  const INK = '#1E293B';

  function rgba(hex, a) {
    const n = parseInt(String(hex).replace('#',''), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  // Static X-blades, or a fast motion-blur disc + faint rotating streaks when `spin` is a number (radians).
  function paintProps(ctx, dx, dy, k, color, spin) {
    if (spin == null || spin === false) {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.ellipse(dx, dy, 9 * k, 2.6 * k, 0.35, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(dx, dy, 9 * k, 2.6 * k, -0.35, 0, Math.PI * 2); ctx.fill();
      return;
    }
    ctx.save();
    ctx.translate(dx, dy);
    ctx.scale(1, 0.64); // match the elliptical duct well
    const R = 10.6 * k;
    const disc = ctx.createRadialGradient(0, 0, 0.6 * k, 0, 0, R);
    disc.addColorStop(0, rgba(color, 0.15));
    disc.addColorStop(0.28, rgba(color, 0.55));
    disc.addColorStop(0.62, rgba(color, 0.85));
    disc.addColorStop(0.86, rgba(color, 0.35));
    disc.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = disc;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    // faint spinning blade streaks (several slightly offset copies = motion blur)
    ctx.rotate(spin);
    for (let b = 0; b < 2; b++) {
      const base = b * Math.PI / 2;
      for (const off of [-0.22, -0.1, 0, 0.1, 0.22]) {
        ctx.save();
        ctx.rotate(base + off);
        ctx.globalAlpha = off === 0 ? 0.7 : 0.18;
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.ellipse(0, 0, R * 0.96, 1.35 * k, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    // glossy rim highlight
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.4 * k;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.72, -0.9, 0.5); ctx.stroke();
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  // Draw a cute collectible Critter-Whoop micro drone!
  function drawCritterWhoop(ctx, cx, cy, size, opts = {}) {
    const {
      duct = '#38BDF8',
      ductShade = '#0284C7',
      body = '#FF7A45',
      bodyHi = '#FFB38A',
      prop = '#4ADE80',
      eye = '#0EA5E9',
      happy = true
    } = opts;

    const s = size / 100;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Soft ground shadow
    ctx.fillStyle = 'rgba(30, 41, 59, 0.14)';
    ctx.beginPath();
    ctx.ellipse(0, 42, 34, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cross arms
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(-26, -22); ctx.lineTo(26, 22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(26, -22); ctx.lineTo(-26, 22); ctx.stroke();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-26, -22); ctx.lineTo(26, 22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(26, -22); ctx.lineTo(-26, 22); ctx.stroke();

    // Cute rear whip antenna with glowing tip
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.quadraticCurveTo(10, -40, 18, -42); ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(19, -42, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // 4 cute round prop ducts
    const ducts = [[-27, -20], [27, -20], [-27, 18], [27, 18]];
    for (const [dx, dy] of ducts) {
      ctx.fillStyle = ductShade;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.ellipse(dx, dy + 3, 17, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      ctx.fillStyle = duct;
      ctx.beginPath(); ctx.ellipse(dx, dy, 17, 11.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Inner well
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath(); ctx.ellipse(dx, dy, 11, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      paintProps(ctx, dx, dy, 1, prop, opts.spin == null ? null : opts.spin + (dx + dy) * 0.07);

      // Motor hub
      ctx.fillStyle = '#FFF';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(dx, dy, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // Chubby rounded canopy body
    ctx.fillStyle = body;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    roundRect(ctx, -20, -19, 40, 36, 16);
    ctx.fill(); ctx.stroke();

    // Soft highlight
    ctx.fillStyle = bodyHi;
    ctx.beginPath();
    ctx.ellipse(-6, -11, 9, 4.5, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // Cute expressive camera-goggle visor / eyes!
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    roundRect(ctx, -14, -6, 28, 15, 7.5);
    ctx.fill(); ctx.stroke();

    // Glossy twin lens eyes
    for (const ex of [-6.5, 6.5]) {
      ctx.fillStyle = eye;
      ctx.beginPath(); ctx.arc(ex, 1.5, 4.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(ex - 1.5, 0, 1.8, 0, Math.PI * 2); ctx.fill();
    }

    // Cute little smile below visor
    if (happy) {
      ctx.strokeStyle = '#FFF';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 11.5, 4.5, 0.2, Math.PI - 0.2); ctx.stroke();
    }

    ctx.restore();
  }

  // Draw cute rounded 48x48 Part & Landmark Icons
  function drawPartIcon(canvas, kind, palette = {}) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const primary = palette.primary || '#0EA5E9';
    const accent = palette.accent || '#FF7A45';

    if (kind === 'whoop') {
      drawCritterWhoop(ctx, w / 2, h / 2, w * 0.92, {
        duct: primary,
        body: accent,
        prop: palette.prop || '#4ADE80'
      });
      return;
    }

    ctx.save();
    ctx.scale(w / 48, h / 48);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;

    if (kind === 'frame') {
      // Rounded 4-duct frame
      ctx.beginPath(); ctx.moveTo(12, 12); ctx.lineTo(36, 36); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(36, 12); ctx.lineTo(12, 36); ctx.stroke();
      for (const [x, y] of [[12,12],[36,12],[12,36],[36,36]]) {
        ctx.fillStyle = primary;
        ctx.beginPath(); ctx.arc(x, y, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath(); ctx.arc(x, y, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = accent;
      roundRect(ctx, 18, 18, 12, 12, 4); ctx.fill(); ctx.stroke();
    } else if (kind === 'motor') {
      // Cute rounded brushless motor
      ctx.fillStyle = '#E2E8F0';
      roundRect(ctx, 21, 5, 6, 8, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = primary;
      roundRect(ctx, 11, 12, 26, 14, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      roundRect(ctx, 14, 26, 20, 8, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#94A3B8';
      roundRect(ctx, 10, 34, 28, 7, 3.5); ctx.fill(); ctx.stroke();
    } else if (kind === 'fc') {
      ctx.fillStyle = '#10B981';
      roundRect(ctx, 8, 8, 32, 32, 7); ctx.fill(); ctx.stroke();
      for (const [x,y] of [[11,11],[37,11],[11,37],[37,37]]) {
        ctx.fillStyle = '#FBBF24';
        ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#1E293B';
      roundRect(ctx, 16, 16, 16, 16, 4); ctx.fill();
      ctx.fillStyle = primary;
      ctx.beginPath(); ctx.arc(24, 24, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'vtx') {
      ctx.fillStyle = '#334155';
      roundRect(ctx, 9, 16, 22, 22, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = primary;
      ctx.beginPath(); ctx.arc(20, 27, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFF';
      ctx.beginPath(); ctx.arc(18, 25, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(33, 24); ctx.lineTo(38, 8); ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(38, 8, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (kind === 'props') {
      for (let a = 0; a < 3; a++) {
        ctx.save();
        ctx.translate(24, 24);
        ctx.rotate((a * Math.PI * 2) / 3 - 0.3);
        ctx.fillStyle = primary;
        ctx.beginPath();
        ctx.ellipse(0, -10, 4.8, 10, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#FFF';
      ctx.beginPath(); ctx.arc(24, 24, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (kind === 'pack') {
      ctx.fillStyle = accent;
      roundRect(ctx, 12, 12, 24, 29, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = primary;
      roundRect(ctx, 15, 16, 18, 17, 4); ctx.fill();
      // Cute lightning bolt
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(26, 18); ctx.lineTo(20, 25); ctx.lineTo(24, 25);
      ctx.lineTo(22, 31); ctx.lineTo(28, 24); ctx.lineTo(24, 24);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFF';
      roundRect(ctx, 17, 6, 14, 6, 2.5); ctx.fill(); ctx.stroke();
    } else if (kind === 'battle') {
      // Two boxing gloves bumping (used in lists / bags)
      function glove(gx, gy, dir, col) {
        ctx.save(); ctx.translate(gx, gy); ctx.scale(dir, 1);
        ctx.fillStyle = col; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(6, 0, 11, 9, -0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        roundRect(ctx, -8, -7, 12, 14, 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FEF3C7'; roundRect(ctx, -7, -5.5, 6, 11, 3); ctx.fill();
        ctx.restore();
      }
      glove(15, 26, 1, '#F97316'); glove(33, 26, -1, '#FB7185');
      ctx.fillStyle = '#FDE047'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(24, 24, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (kind === 'gym') {
      ctx.fillStyle = '#7C3AED';
      roundRect(ctx, 13, 18, 22, 24, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath(); ctx.moveTo(10, 20); ctx.lineTo(24, 6); ctx.lineTo(38, 20); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath(); ctx.moveTo(24, 8); ctx.lineTo(20, 16); ctx.lineTo(28, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FDE68A';
      roundRect(ctx, 18, 26, 12, 8, 2); ctx.fill(); ctx.stroke();
    } else if (kind === 'shop') {
      // Storefront with striped awning
      ctx.fillStyle = '#E0F2FE';
      roundRect(ctx, 8, 18, 32, 24, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath(); ctx.moveTo(6, 12); ctx.lineTo(6, 20); ctx.lineTo(10, 17); ctx.lineTo(14, 20); ctx.lineTo(18, 17); ctx.lineTo(22, 20); ctx.lineTo(26, 17); ctx.lineTo(30, 20); ctx.lineTo(34, 17); ctx.lineTo(38, 20); ctx.lineTo(42, 20); ctx.lineTo(42, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0EA5E9';
      for (const x of [8, 16, 24, 32]) { ctx.fillRect(x, 12, 4, 7); }
      ctx.strokeRect(6, 12, 36, 8);
      ctx.fillStyle = '#7C2D12'; roundRect(ctx, 19, 28, 10, 14, 1.5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFF'; roundRect(ctx, 11, 26, 7, 8, 1.5); ctx.fill(); ctx.stroke();
      roundRect(ctx, 30, 26, 7, 8, 1.5); ctx.fill(); ctx.stroke();
      // gold $ badge on the awning so it's obviously a store
      ctx.fillStyle = '#FDE047'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(24, 20, 6.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#15803D'; ctx.font = '900 10px Nunito, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', 24, 21);
    } else if (kind === 'propstop') {
      ctx.fillStyle = '#DCFCE7';
      ctx.beginPath(); ctx.arc(24, 24, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      for (let a = 0; a < 3; a++) {
        ctx.save();
        ctx.translate(24, 24);
        ctx.rotate((a * Math.PI * 2) / 3);
        ctx.fillStyle = '#22C55E';
        ctx.beginPath(); ctx.ellipse(0, -8, 3.8, 7.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#FFF';
      ctx.beginPath(); ctx.arc(24, 24, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (kind === 'hat') {
      ctx.fillStyle = primary;
      ctx.beginPath(); ctx.arc(24, 26, 14, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = accent;
      roundRect(ctx, 10, 24, 30, 6, 3); ctx.fill(); ctx.stroke();
    } else if (kind === 'goggles') {
      ctx.fillStyle = '#334155';
      roundRect(ctx, 6, 16, 36, 16, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = primary;
      roundRect(ctx, 10, 19, 12, 10, 4); ctx.fill(); ctx.stroke();
      roundRect(ctx, 26, 19, 12, 10, 4); ctx.fill(); ctx.stroke();
    } else if (kind === 'hoodie') {
      ctx.fillStyle = accent;
      roundRect(ctx, 12, 14, 24, 26, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = primary;
      roundRect(ctx, 18, 22, 12, 10, 4); ctx.fill(); ctx.stroke();
    } else if (kind === 'backpack') {
      ctx.fillStyle = primary;
      roundRect(ctx, 12, 12, 24, 28, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = accent;
      roundRect(ctx, 16, 22, 16, 12, 4); ctx.fill(); ctx.stroke();
    } else if (kind === 'glue') {
      // Cute E6000-style glue tube
      ctx.fillStyle = '#F8FAFC';
      roundRect(ctx, 16, 6, 16, 10, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = accent || '#F59E0B';
      roundRect(ctx, 14, 14, 20, 26, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFF7ED';
      roundRect(ctx, 18, 20, 12, 14, 3); ctx.fill();
      ctx.fillStyle = INK;
      ctx.font = 'bold 8px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('E6', 24, 30);
      ctx.textAlign = 'left';
    } else if (kind === 'iron') {
      // Soldering iron
      ctx.fillStyle = '#0EA5E9';
      roundRect(ctx, 10, 28, 22, 10, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath(); ctx.moveTo(28, 30); ctx.lineTo(40, 12); ctx.lineTo(36, 10); ctx.lineTo(24, 28); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath(); ctx.arc(39, 10, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (kind === 'beacon') {
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath(); ctx.arc(24, 19, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ECFFB0';
      ctx.beginPath(); ctx.arc(24, 18, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#94A3B8';
      roundRect(ctx, 18, 30, 12, 10, 3); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(19, 34); ctx.lineTo(29, 34); ctx.moveTo(19, 37); ctx.lineTo(29, 37); ctx.stroke();
    } else if (kind === 'vtxint') {
      // Rare VTX Interruptor (signal-jam crystal)
      ctx.fillStyle = '#F5D0FE';
      ctx.beginPath();
      ctx.moveTo(24, 6); ctx.lineTo(36, 18); ctx.lineTo(30, 40); ctx.lineTo(18, 40); ctx.lineTo(12, 18);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#A21CAF';
      ctx.beginPath(); ctx.moveTo(24, 12); ctx.lineTo(30, 20); ctx.lineTo(24, 34); ctx.lineTo(18, 20);
      ctx.closePath(); ctx.fill();
    } else if (kind === 'parts') {
      // Species-colored Parts Box (crate with prop + hex gear emblem)
      ctx.fillStyle = primary || '#0EA5E9';
      roundRect(ctx, 8, 16, 32, 24, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = accent || '#FACC15';
      roundRect(ctx, 6, 10, 36, 9, 3.5); ctx.fill(); ctx.stroke();
      // Box stripe & clasp
      ctx.fillStyle = '#FFFFFF';
      roundRect(ctx, 20, 15, 8, 7, 2); ctx.fill(); ctx.stroke();
      // Mini prop + nut emblem on box front
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(15, 31); ctx.lineTo(33, 27); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(19, 24); ctx.lineTo(29, 34); ctx.stroke();
      ctx.fillStyle = accent || '#FACC15'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(24, 29, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (kind === 'dronebag') {
      const fx = palette.fx || 'solid';
      const pCol = primary || '#7C3AED';
      const aCol = accent || '#FACC15';
      let bodyFill = pCol;
      if (fx === 'metallic') {
        const g = ctx.createLinearGradient(8, 14, 40, 40);
        g.addColorStop(0, pCol);
        g.addColorStop(0.35, '#FFFFFF');
        g.addColorStop(0.65, pCol);
        g.addColorStop(1, '#334155');
        bodyFill = g;
      } else if (fx === 'prism') {
        const g = ctx.createLinearGradient(8, 14, 40, 40);
        g.addColorStop(0, '#38BDF8');
        g.addColorStop(0.5, '#A855F7');
        g.addColorStop(1, '#F472B6');
        bodyFill = g;
      } else if (fx === 'rainbow') {
        const g = ctx.createLinearGradient(8, 14, 40, 40);
        g.addColorStop(0, '#EF4444');
        g.addColorStop(0.25, '#F59E0B');
        g.addColorStop(0.5, '#22C55E');
        g.addColorStop(0.75, '#0EA5E9');
        g.addColorStop(1, '#A855F7');
        bodyFill = g;
      }
      ctx.save();
      if (fx === 'neon' || fx === 'prism' || fx === 'rainbow') {
        ctx.shadowColor = pCol;
        ctx.shadowBlur = 7;
      }
      ctx.fillStyle = bodyFill;
      roundRect(ctx, 8, 14, 32, 26, 7); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.stroke();
      ctx.fillStyle = aCol;
      roundRect(ctx, 16, 8, 16, 10, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFF';
      ctx.beginPath(); ctx.arc(20, 26, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(28, 26, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function resolveHeroGear(gear = {}) {
    const C = (window.WS_DATA && window.WS_DATA.COSMETICS) || {};
    const worn = (gear && gear.worn) || {};
    const topItem = worn.top && C[worn.top];
    const hatItem = worn.hat && C[worn.hat];
    const eyeItem = worn.eyewear && C[worn.eyewear];
    const packItem = worn.pack && C[worn.pack];
    const ladder = (window.WS_DATA && window.WS_DATA.BAG_LADDER) || [];
    const tierCfg = gear.bagTier >= 1 ? ladder[Math.min(ladder.length - 1, gear.bagTier - 1)] : null;
    return {
      hatColor: hatItem ? hatItem.color : (gear.hatColor || '#0EA5E9'),
      hatStyle: hatItem ? hatItem.style : 'cap',
      hatAccent: hatItem ? hatItem.accent : '#FFF',
      goggleColor: gear.goggleColor || '#38BDF8',
      eyewearStyle: eyeItem ? eyeItem.style : null,
      eyewearAccent: eyeItem ? eyeItem.accent : '#38BDF8',
      hoodieColor: topItem ? topItem.color : (gear.hoodieColor || '#FF7A45'),
      topStyle: topItem ? topItem.style : null,
      topAccent: topItem ? topItem.accent : '#FFF',
      packColor: packItem ? packItem.color : (tierCfg ? tierCfg.packColor : (gear.packColor || '#14B8A6')),
      packAccent: packItem ? packItem.accent : (tierCfg ? tierCfg.packAccent : (gear.packAccent || '#FACC15')),
      packStyle: packItem ? packItem.style : null
    };
  }
  function drawTopEmblem(ctx, topStyle, accent, cx, cy, scale = 1) {
    if (!topStyle) return;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
    if (topStyle === 'frog_hoodie') {
      ctx.fillStyle = '#4ADE80'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(-2.5, -4, 2.2, 0, Math.PI * 2); ctx.arc(2.5, -4, 2.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-2.5, -4, 0.9, 0, Math.PI * 2); ctx.arc(2.5, -4, 0.9, 0, Math.PI * 2); ctx.fill();
    } else if (topStyle === 'carbon_jacket') {
      ctx.strokeStyle = accent; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-10, -4); ctx.lineTo(10, -4); ctx.moveTo(-7, 2); ctx.lineTo(7, 2); ctx.stroke();
    } else if (topStyle === 'field_vest') {
      ctx.fillStyle = accent; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
      roundRect(ctx, -11, -3, 7, 7, 1.5); ctx.fill(); ctx.stroke();
      roundRect(ctx, 4, -3, 7, 7, 1.5); ctx.fill(); ctx.stroke();
    } else if (topStyle === 'flannel') {
      ctx.strokeStyle = accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-11, -2); ctx.lineTo(11, -2); ctx.moveTo(-11, 5); ctx.lineTo(11, 5);
      ctx.moveTo(-5, -8); ctx.lineTo(-5, 9); ctx.moveTo(5, -8); ctx.lineTo(5, 9); ctx.stroke();
    } else if (topStyle === 'gold_hoodie') {
      ctx.fillStyle = '#FEF08A'; ctx.strokeStyle = accent; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 0, 5.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = accent; ctx.font = '900 7px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('★', 0, 0.5);
    }
    ctx.restore();
  }
  function drawEyewear(ctx, style, accent, cx, cy, scale = 1) {
    if (!style) return;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    if (style === 'round_specs') {
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath(); ctx.arc(-6, 0, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(6, 0, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-1, 0); ctx.lineTo(1, 0); ctx.stroke();
    } else if (style === 'shades') {
      ctx.fillStyle = '#0F172A';
      roundRect(ctx, -13, -4, 11, 7.5, 2.5); ctx.fill(); ctx.stroke();
      roundRect(ctx, 2, -4, 11, 7.5, 2.5); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = accent; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(-2, -1); ctx.lineTo(2, -1); ctx.stroke();
    }
    ctx.restore();
  }
  function drawFrontHat(ctx, style, hatColor, hatAccent, goggleColor, cx, cy, scale = 1) {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
    ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.fillStyle = hatColor;
    if (style === 'beanie') {
      ctx.beginPath(); ctx.arc(0, 0, 16, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = hatAccent; roundRect(ctx, -16, -4, 32, 6, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = hatAccent; ctx.beginPath(); ctx.arc(0, -16, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (style === 'bushhat') {
      ctx.beginPath(); ctx.arc(0, -2, 14, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      roundRect(ctx, -21, -4, 42, 5.5, 2.5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = hatAccent; roundRect(ctx, -13, -6, 26, 2.5, 1); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(0, 0, 16, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      roundRect(ctx, -16, -5, 34, 5, 2.5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1E293B'; roundRect(ctx, -15, -11, 30, 10, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = goggleColor; roundRect(ctx, -12, -9, 10, 6, 2); ctx.fill(); roundRect(ctx, 2, -9, 10, 6, 2); ctx.fill();
    }
    ctx.restore();
  }

  // Draw Multi-Angle Idle / Walk / Run Hero Frame (frames 0..5 for 6-frame cycle)
  function drawHeroWalkFrame(ctx, cx, cy, size, frameIdx = 0, gear = {}, avatar = null, onReady = null, opts = {}) { return;
    if (window.WS_PLAYER) {
      const angle = opts.angle || "back";
      const flip = !!opts.flip;
      const gait = opts.gait || (opts.moving ? "walk" : "idle");
      const { canvas: off } = window.WS_PLAYER.composeOffscreen(avatar, gear, onReady, angle);
      const h = size * 1.12;
      const w = h * 0.75;
      const f = ((frameIdx % 6) + 6) % 6;
      const sinP = Math.sin((f / 6) * Math.PI * 2);
      const absP = Math.abs(sinP);

      const isRun = gait === "run";
      const isWalk = gait === "walk";
      const bob = isRun ? -absP * 4.4 : isWalk ? -absP * 1.9 : (frameIdx % 2 ? -0.5 : 0);
      const isSideish = angle === "side" || angle === "front34" || angle === "back34";
      const baseLean = isSideish ? (isRun ? 0.13 : isWalk ? 0.045 : 0) : 0;
      const swayTilt = isRun ? sinP * 0.07 : isWalk ? sinP * 0.038 : 0;
      const tilt = baseLean + swayTilt;

      ctx.save();
      // Ground shadow pulses slightly with stride height
      const shScale = 1 - (isRun ? absP * 0.18 : isWalk ? absP * 0.08 : 0);
      ctx.fillStyle = isRun ? "rgba(15, 23, 42, 0.28)" : "rgba(15, 23, 42, 0.22)";
      ctx.beginPath();
      ctx.ellipse(cx, cy + h * 0.41, w * 0.28 * shScale, h * 0.058 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp anime dust puffs when running
      if (isRun) {
        const dir = flip ? 1 : -1;
        for (let k = 0; k < 2; k++) {
          const pOff = ((f + k * 3) % 6) / 6;
          const px = cx + dir * (w * (0.14 + pOff * 0.28));
          const py = cy + h * (0.39 - pOff * 0.07);
          const pr = (1 - pOff) * 3.6 + 1.1;
          ctx.fillStyle = `rgba(241, 245, 249, ${(0.72 * (1 - pOff)).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!off) { ctx.restore(); return; }

      const turnScaleX = typeof opts.turnScaleX === "number" ? opts.turnScaleX : 1;
      const blendAlpha = typeof opts.blendAlpha === "number" ? opts.blendAlpha : 1;
      const prevOff = (blendAlpha < 1 && opts.prevAngle)
        ? window.WS_PLAYER.composeOffscreen(avatar, gear, onReady, opts.prevAngle).canvas
        : null;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      const W = window.WS_PLAYER.W, H = window.WS_PLAYER.H;
      const dx = -w / 2, dy = -h * 0.52;

      const paintPose = (srcCanvas, poseAng, poseFlip, alpha) => {
        if (!srcCanvas || alpha <= 0.01) return;
        ctx.save();
        ctx.translate(cx, cy + bob);
        ctx.scale((poseFlip ? -1 : 1) * turnScaleX, 1);
        ctx.rotate(tilt);
        ctx.globalAlpha *= alpha;
        if ((poseAng === "front" || poseAng === "back") && (isWalk || isRun)) {
          const hipSrcY = 460;
          const hipDstY = dy + h * (hipSrcY / H);
          const legLift = isRun ? 26 : 13;
          const lOff = Math.max(0, sinP) * -legLift;
          const rOff = Math.max(0, -sinP) * -legLift;
          ctx.drawImage(srcCanvas, 0, hipSrcY - 12, W / 2, H - hipSrcY + 12,
            dx, hipDstY - h * (12 / H) + (lOff / H) * h, w / 2, h * ((H - hipSrcY + 12) / H));
          ctx.drawImage(srcCanvas, W / 2, hipSrcY - 12, W / 2, H - hipSrcY + 12,
            dx + w / 2, hipDstY - h * (12 / H) + (rOff / H) * h, w / 2, h * ((H - hipSrcY + 12) / H));
          ctx.save();
          ctx.rotate(-swayTilt * 0.35);
          ctx.drawImage(srcCanvas, 0, 0, W, hipSrcY + 10, dx, dy, w, h * ((hipSrcY + 10) / H));
          ctx.restore();
        } else if ((poseAng === "side" || poseAng === "front34" || poseAng === "back34") && (isWalk || isRun)) {
          const hipSrcY = 455;
          const hipDstY = dy + h * (hipSrcY / H);
          const strideShear = sinP * (isRun ? 0.18 : 0.085);
          ctx.save();
          ctx.translate(0, hipDstY);
          ctx.transform(1, 0, strideShear, 1, 0, 0);
          ctx.drawImage(srcCanvas, 0, hipSrcY - 12, W, H - hipSrcY + 12,
            dx, -h * (12 / H), w, h * ((H - hipSrcY + 12) / H));
          ctx.restore();
          ctx.drawImage(srcCanvas, 0, 0, W, hipSrcY + 10, dx, dy, w, h * ((hipSrcY + 10) / H));
        } else {
          ctx.drawImage(srcCanvas, 0, 0, W, H, dx, dy, w, h);
        }
        ctx.restore();
      };

      if (prevOff && blendAlpha < 1) {
        paintPose(prevOff, opts.prevAngle, !!opts.prevFlip, 1 - blendAlpha);
        paintPose(off, angle, flip, blendAlpha);
      } else {
        paintPose(off, angle, flip, 1);
      }
      ctx.restore();
      return;
    }
    const {
      hatColor, hatStyle, hatAccent, goggleColor, hoodieColor, topStyle, topAccent, packColor, packAccent
    } = resolveHeroGear(gear);

    // 6-frame walk cycle offsets
    const phases = [
      { lLeg: -5, rLeg: 5, lArm: 4, rArm: -4, bob: 0, packTilt: -0.05 },
      { lLeg: -3, rLeg: 3, lArm: 2, rArm: -2, bob: -2.2, packTilt: -0.02 },
      { lLeg: 0,  rLeg: 0, lArm: 0, rArm: 0,  bob: -1.0, packTilt: 0 },
      { lLeg: 5,  rLeg: -5, lArm: -4, rArm: 4, bob: 0, packTilt: 0.05 },
      { lLeg: 3,  rLeg: -3, lArm: -2, rArm: 2, bob: -2.2, packTilt: 0.02 },
      { lLeg: 0,  rLeg: 0, lArm: 0, rArm: 0,  bob: -1.0, packTilt: 0 }
    ];
    const p = phases[frameIdx % 6];
    const s = size / 80;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Ground shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 32, 16, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, p.bob);

    // Legs & sneakers (behind-the-back stride)
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    // Left leg
    ctx.fillStyle = '#334155';
    roundRect(ctx, -10, 14 + p.lLeg * 0.4, 8, 13, 3.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, -11, 24 + p.lLeg * 0.4, 10, 6, 3); ctx.fill(); ctx.stroke();
    // Right leg
    ctx.fillStyle = '#334155';
    roundRect(ctx, 2, 14 + p.rLeg * 0.4, 8, 13, 3.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, 1, 24 + p.rLeg * 0.4, 10, 6, 3); ctx.fill(); ctx.stroke();

    // Arms
    ctx.fillStyle = hoodieColor;
    roundRect(ctx, -19, -5 + p.lArm * 0.5, 7, 15, 3.5); ctx.fill(); ctx.stroke();
    roundRect(ctx, 12, -5 + p.rArm * 0.5, 7, 15, 3.5); ctx.fill(); ctx.stroke();

    // Hoodie Torso
    ctx.fillStyle = hoodieColor;
    roundRect(ctx, -13, -8, 26, 24, 8); ctx.fill(); ctx.stroke();

    // Cute Whoop Backpack on back!
    ctx.save();
    ctx.rotate(p.packTilt);
    // Straps
    ctx.fillStyle = packColor;
    roundRect(ctx, -11, -7, 22, 20, 7); ctx.fill(); ctx.stroke();
    // Mini whoop clipped onto backpack!
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, -7, -1, 14, 10, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = packAccent;
    ctx.beginPath(); ctx.arc(-4, 2, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4, 2, 2.2, 0, Math.PI * 2); ctx.fill();
    // Backpack antenna sticking up
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(8, -6); ctx.lineTo(12, -16); ctx.stroke();
    ctx.fillStyle = '#FF3D9A';
    ctx.beginPath(); ctx.arc(12, -16, 2.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();

    // Head & Cap (back view)
    ctx.fillStyle = '#FDBA74';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, -17, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    if (hatStyle === 'beanie') {
      ctx.fillStyle = hatColor;
      ctx.beginPath(); ctx.arc(0, -19, 13, Math.PI * 0.9, Math.PI * 2.1); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = hatAccent;
      roundRect(ctx, -12.5, -21, 25, 5, 2.5); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -32, 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (hatStyle === 'bushhat') {
      ctx.fillStyle = hatColor;
      ctx.beginPath(); ctx.arc(0, -20, 12, Math.PI * 0.9, Math.PI * 2.1); ctx.closePath(); ctx.fill(); ctx.stroke();
      roundRect(ctx, -17, -21, 34, 4.5, 2); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = hatColor;
      ctx.beginPath(); ctx.arc(0, -19, 12.5, Math.PI * 0.92, Math.PI * 2.08); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFF';
      roundRect(ctx, -5, -17, 10, 3.5, 1.5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1E293B';
      roundRect(ctx, -13, -22, 26, 4.5, 2); ctx.fill();
      ctx.fillStyle = goggleColor;
      roundRect(ctx, 9, -22, 5, 4.5, 1.5); ctx.fill();
    }

    ctx.restore();
  }

  // Front-facing Cute Pilot Portrait (for Profile & Wardrobe)
  function drawPilotPortrait(canvas, gear = {}, avatar = null, onReady = null) { return;
    if (window.WS_PLAYER) {
      const ctx = canvas.getContext('2d');
      const w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      const r = Math.min(w, h) / 2 - 1;
      const retry = onReady || (() => drawPilotPortrait(canvas, gear, avatar, () => {}));
      window.WS_PLAYER.composeBust(ctx, w / 2, h / 2, r, avatar, gear, retry);
      return;
    }
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    const {
      hatColor, hatStyle, hatAccent, goggleColor, eyewearStyle, eyewearAccent, hoodieColor, topStyle, topAccent, packColor, packAccent
    } = resolveHeroGear(gear);

    ctx.save();
    ctx.scale(w / 64, h / 64);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Cheerful sky backdrop
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, '#DBEAFE');
    grad.addColorStop(1, '#BAE6FD');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;

    // Backpack behind shoulders (shows bag tier color!)
    ctx.fillStyle = packColor;
    roundRect(ctx, 5, 43, 54, 22, 10); ctx.fill(); ctx.stroke();

    // Hoodie shoulders
    ctx.fillStyle = hoodieColor;
    roundRect(ctx, 10, 42, 44, 24, 12); ctx.fill(); ctx.stroke();
    // Backpack straps on shoulders
    ctx.strokeStyle = packAccent;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(16, 44); ctx.lineTo(15, 62); ctx.moveTo(48, 44); ctx.lineTo(49, 62); ctx.stroke();
    // White hoodie strings
    ctx.strokeStyle = '#FFF';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(26, 46); ctx.lineTo(26, 56); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(38, 46); ctx.lineTo(38, 56); ctx.stroke();

    // Cute rounded face
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.fillStyle = '#FDBA74';
    ctx.beginPath(); ctx.arc(32, 29, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Rosy cheeks
    ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
    ctx.beginPath(); ctx.arc(22, 33, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(42, 33, 3, 0, Math.PI * 2); ctx.fill();

    // Friendly big eyes & smile
    ctx.fillStyle = INK;
    ctx.beginPath(); ctx.arc(26, 29, 2.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(38, 29, 2.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFF';
    ctx.beginPath(); ctx.arc(25.3, 28.2, 0.9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(37.3, 28.2, 0.9, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = '#9A3412';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(32, 33, 4.5, 0.2, Math.PI - 0.2); ctx.stroke();
    drawTopEmblem(ctx, topStyle, topAccent, 32, 54, 1);
    drawEyewear(ctx, eyewearStyle, eyewearAccent, 32, 29, 1);
    drawFrontHat(ctx, hatStyle, hatColor, hatAccent, goggleColor, 32, 22, 1);

    ctx.restore();
  }

  // Cute NPC Rival Pilot Portrait ("Duct-Tape" Rick)
  function drawRivalPortrait(canvas) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.scale(w / 64, h / 64);

    ctx.fillStyle = '#FCE7F3';
    ctx.fillRect(0, 0, 64, 64);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;

    ctx.fillStyle = '#8B5CF6';
    roundRect(ctx, 10, 42, 44, 24, 12); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#FCD34D';
    ctx.beginPath(); ctx.arc(32, 29, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Bandana
    ctx.fillStyle = '#EC4899';
    roundRect(ctx, 16, 14, 32, 10, 5); ctx.fill(); ctx.stroke();

    // Cool FPV shades
    ctx.fillStyle = '#0F172A';
    roundRect(ctx, 17, 23, 30, 9, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#F472B6';
    roundRect(ctx, 20, 25, 10, 5, 2); ctx.fill();
    roundRect(ctx, 34, 25, 10, 5, 2); ctx.fill();

    // Confident grin
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(32, 34, 5, 0.1, Math.PI - 0.3); ctx.stroke();

    ctx.restore();
  }

  const _pilotImgs = {};
  const _pilotWaiters = {};
  function pilotImage(srcUrl, onReady) {
    if (!srcUrl) return null;
    let im = _pilotImgs[srcUrl];
    if (!im) {
      im = _pilotImgs[srcUrl] = new Image();
      im.decoding = 'async';
      im.onload = () => {
        const list = _pilotWaiters[srcUrl];
        if (list) {
          delete _pilotWaiters[srcUrl];
          for (const fn of list) { try { fn(); } catch (e) {} }
        }
      };
      im.src = srcUrl;
    }
    if (onReady && (!im.complete || !im.naturalWidth)) {
      (_pilotWaiters[srcUrl] = _pilotWaiters[srcUrl] || []).push(onReady);
    }
    return im;
  }

  function drawPilotBustToCanvas(canvas, pilot, opts = {}) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (opts.bgFill) {
      ctx.fillStyle = opts.bgFill;
      ctx.fillRect(0, 0, w, h);
    }
    const pad = opts.pad || 0.02;
    const x = w * pad, y = h * pad, sz = Math.min(w, h) * (1 - pad * 2);
    const im = pilot && pilot.bust ? pilotImage(pilot.bust, () => drawPilotBustToCanvas(canvas, pilot, opts)) : null;
    if (im && im.complete && im.naturalWidth) {
      ctx.drawImage(im, x + (w * (1 - pad * 2) - sz) / 2, y + (h * (1 - pad * 2) - sz) / 2, sz, sz);
    } else if (pilot) {
      ctx.save();
      ctx.fillStyle = pilot.pastel || '#DBEAFE';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, sz * 0.47, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (opts.counterTrim) {
      ctx.save();
      ctx.scale(w / 96, h / 96);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.fillStyle = '#D97706';
      roundRect(ctx, 0, 86, 96, 10, 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  // Clothing Store Clerk: deterministic anime shopkeeper (1..4)
  function drawAngryClerk(canvas, clerkIdx = 1) {
    const idx = ((Math.max(1, Number(clerkIdx) || 1) - 1) % 4) + 1;
    const clerk = { bust: 'img/clerks/clerk-' + idx + '.webp', pastel: '#FEF3C7' };
    drawPilotBustToCanvas(canvas, clerk, { bgFill: '#FEF3C7', pad: 0.02, counterTrim: true });
  }

  return {
    paintProps,
    drawCritterWhoop,
    drawPartIcon,
    drawHeroWalkFrame,
    drawPilotPortrait,
    drawRivalPortrait,
    drawAngryClerk,
    pilotImage,
    _drawPilotBust: drawPilotBustToCanvas
  };
})();

// Celebrity Gym Boss portrait (uses img/bosses/<id>-bust.webp, falls back to 76-pilot bust)
window.WhoopSprites.drawLeaderPortrait = function (canvas, id) {
  const S = window.WhoopSprites;
  const D = window.WS_DATA;
  const boss = (D && Array.isArray(D.LEADERS)) ? D.LEADERS.find(l => l.id === id) : null;
  const P = window.WS_PILOTS;
  const pilot = boss ? { bust: boss.bust, pastel: '#DBEAFE' } : (P ? P.get(id) : null);
  if (S._drawPilotBust) S._drawPilotBust(canvas, pilot, { pad: 0.02 });
};

// ============================================================================
// 76-PILOT ROSTER PORTRAITS & FULL-BODY WIN/LOSE SCENES (WebP art)
// ============================================================================
(function () {
  const S = window.WhoopSprites;
  const WHOOP_THEMES = [
    { duct: '#38BDF8', ductShade: '#0284C7', body: '#FF7A45', bodyHi: '#FFB38A', prop: '#4ADE80', eye: '#38BDF8' },
    { duct: '#4ADE80', ductShade: '#15803D', body: '#0EA5E9', bodyHi: '#7DD3FC', prop: '#FACC15', eye: '#4ADE80' },
    { duct: '#F472B6', ductShade: '#BE185D', body: '#8B5CF6', bodyHi: '#C4B5FD', prop: '#38BDF8', eye: '#F472B6' },
    { duct: '#FACC15', ductShade: '#CA8A04', body: '#EF4444', bodyHi: '#FCA5A5', prop: '#38BDF8', eye: '#FACC15' },
    { duct: '#FB923C', ductShade: '#C2410C', body: '#14B8A6', bodyHi: '#5EEAD4', prop: '#FACC15', eye: '#FB923C' },
    { duct: '#A78BFA', ductShade: '#6D28D9', body: '#EC4899', bodyHi: '#F9A8D4', prop: '#4ADE80', eye: '#A78BFA' }
  ];
  function hashStr(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  S.generateRivalProfile = function (name, salt = 0) {
    const P = window.WS_PILOTS;
    const pilot = P ? P.get(name) : null;
    const h = hashStr(name) ^ ((salt || 0) * 2654435761);
    return {
      name: pilot ? pilot.name : String(name || 'Kiz'),
      pilot,
      bg: (pilot && pilot.pastel) || '#DBEAFE',
      whoop: WHOOP_THEMES[h % WHOOP_THEMES.length]
    };
  };

  S.drawWildPilotPortrait = function (canvas, pilotName) {
    const P = window.WS_PILOTS;
    const pilot = P ? P.get(pilotName) : null;
    if (S._drawPilotBust) S._drawPilotBust(canvas, pilot, { pad: 0.02 });
  };

  const monImgCache = {};
  function monImage(src) {
    let im = monImgCache[src];
    if (!im) { im = monImgCache[src] = new Image(); im.decoding = 'async'; im.src = src; }
    return im;
  }
  S.monImage = monImage;
  function drawMonImg(ctx, src, cx, cy, size) {
    const im = monImage(src);
    if (!im.complete || !im.naturalWidth) return;
    ctx.save();
    ctx.fillStyle = 'rgba(30,41,59,0.12)';
    ctx.beginPath(); ctx.ellipse(cx, cy + size * 0.52, size * 0.32, size * 0.07, 0, 0, Math.PI * 2); ctx.fill();
    ctx.drawImage(im, cx - size / 2, cy - size / 2, size, size);
    ctx.restore();
  }

  S.drawWildPilotScene = function (canvas, pilotName, mode = 'offer', salt = 0, whoopOverride = null, t = 0) {
    const P = window.WS_PILOTS;
    const pilot = P ? P.get(pilotName) : null;
    const whoop = Object.assign({}, WHOOP_THEMES[hashStr(pilotName) % WHOOP_THEMES.length], whoopOverride || {});
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.scale(W / 320, H / 220);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const sky = ctx.createLinearGradient(0, 0, 0, 220);
    sky.addColorStop(0, mode === 'laugh' ? '#FFE4E6' : '#D9F2FF');
    sky.addColorStop(0.68, mode === 'laugh' ? '#FFF1F2' : '#EFF9FF');
    sky.addColorStop(0.69, '#BEEBC2');
    sky.addColorStop(1, '#98DC9F');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 320, 220);

    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    for (const [cx, cy, r] of [[44, 34, 14], [58, 37, 11], [272, 32, 15], [288, 36, 11]]) {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    }

    const isOffer = mode === 'offer';
    const px = isOffer ? 98 : 94, footY = isOffer ? 212 : 204;
    ctx.fillStyle = 'rgba(30, 41, 59, 0.16)';
    ctx.beginPath(); ctx.ellipse(px, footY - 4, isOffer ? 44 : 38, 9, 0, 0, Math.PI * 2); ctx.fill();

    // Full-body standing sprite (264x352 = 3:4)
    const fullH = isOffer ? 198 : 166, fullW = fullH * (264 / 352);
    const fullIm = pilot && pilot.full ? S.pilotImage(pilot.full, () => {
      if (!t) S.drawWildPilotScene(canvas, pilotName, mode, salt, whoopOverride, 0);
    }) : null;
    if (fullIm && fullIm.complete && fullIm.naturalWidth) {
      ctx.drawImage(fullIm, px - fullW / 2, footY - fullH, fullW, fullH);
    }

    if (mode === 'laugh') {
      ctx.fillStyle = '#EF4444';
      ctx.font = '900 13px Nunito, sans-serif';
      ctx.fillText('HA!', px + 44, 58);
      ctx.font = '900 11px Nunito, sans-serif';
      ctx.fillText('HA!', px + 64, 74);
    }

    const wx = isOffer ? 224 : 228, wy = (isOffer ? 92 : 96) + (t && !whoop.grounded ? Math.sin(t / 380) * 5 : 0);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.14)';
    ctx.beginPath(); ctx.ellipse(wx, isOffer ? 202 : 192, isOffer ? 38 : 32, 8, 0, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = mode === 'laugh' ? 'rgba(239, 68, 68, 0.35)' : 'rgba(14, 165, 233, 0.45)';
    ctx.lineWidth = 2.4;
    const arcR = isOffer ? 58 : 48;
    ctx.beginPath(); ctx.arc(wx, wy, arcR, 0.38, 1.05); ctx.stroke();
    ctx.beginPath(); ctx.arc(wx, wy, arcR, 2.1, 2.78); ctx.stroke();

    const spinOpts = Object.assign({}, whoop, { happy: true, spin: t ? t * 0.05 : 0 });
    if (whoop.img) drawMonImg(ctx, whoop.img, wx, wy, isOffer ? 140 : 112);
    else if (whoop.traits) S.drawMonsterWhoop(ctx, wx, wy, isOffer ? 106 : 84, spinOpts, whoop.traits);
    else S.drawCritterWhoop(ctx, wx, wy, isOffer ? 120 : 96, spinOpts);

    ctx.restore();
  };
})();

// ---------------------------------------------------------------------------
// Monster whoops: seeded procedural features layered around the critter whoop.
// traits: { wings, tail, horns, antennas2, cyclops, fangs, spikedDucts, mohawk, brows, hornColor, wingColor }
(function () {
  const S = window.WhoopSprites;
  const INK = '#1E293B';
  function tri(ctx, ax, ay, bx, by, cx, cy) { ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  S.drawMonsterWhoop = function (ctx, cx, cy, size, opts = {}, t = {}) {
    const s = size / 100;
    const body = opts.body || '#FF7A45', duct = opts.duct || '#38BDF8', shade = opts.ductShade || '#0284C7';
    const hornC = t.hornColor || '#FEF3C7', wingC = t.wingColor || shade;
    const bob = t.flap || 0;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = INK;
    // --- behind the body
    if (t.wings) {
      for (const side of [-1, 1]) {
        ctx.save(); ctx.scale(side, 1);
        ctx.fillStyle = wingC; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(14, -10);
        ctx.quadraticCurveTo(40, -58 - bob, 66, -50 - bob);
        ctx.quadraticCurveTo(58, -36, 64, -26 - bob * 0.5);
        ctx.quadraticCurveTo(52, -22, 56, -8);
        ctx.quadraticCurveTo(42, -12, 40, 2);
        ctx.quadraticCurveTo(28, -4, 14, 6);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.globalAlpha = 0.35; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(16, -6); ctx.lineTo(62, -46 - bob); ctx.moveTo(18, -4); ctx.lineTo(58, -14); ctx.moveTo(18, -2); ctx.lineTo(40, 0); ctx.stroke();
        ctx.globalAlpha = 1; ctx.strokeStyle = INK;
        ctx.restore();
      }
    }
    if (t.tail) {
      ctx.lineWidth = 9; ctx.strokeStyle = INK;
      ctx.beginPath(); ctx.moveTo(0, 14); ctx.bezierCurveTo(4, 40, 30, 30, 40, 44); ctx.stroke();
      ctx.lineWidth = 5; ctx.strokeStyle = body;
      ctx.beginPath(); ctx.moveTo(0, 14); ctx.bezierCurveTo(4, 40, 30, 30, 40, 44); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.fillStyle = hornC;
      tri(ctx, 36, 37, 54, 52, 38, 52);
    }
    if (t.antennas2) {
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-4, -18); ctx.quadraticCurveTo(-12, -40, -22, -44); ctx.stroke();
      ctx.fillStyle = '#F472B6'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(-23, -44, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    if (t.spikedDucts) {
      ctx.fillStyle = hornC; ctx.lineWidth = 2.2;
      for (const [dx, dy] of [[-27, -20], [27, -20], [-27, 18], [27, 18]]) {
        for (let k = 0; k < 6; k++) {
          const a = (dx < 0 ? Math.PI : 0) + (k - 2.5) * 0.48 + (dy < 0 ? -0.6 : 0.6) * Math.sign(dx);
          const ca = Math.cos(a), sa = Math.sin(a);
          tri(ctx, dx + ca * 15 - sa * 3.6, dy + sa * 10 + ca * 3.6, dx + ca * 25, dy + sa * 18, dx + ca * 15 + sa * 3.6, dy + sa * 10 - ca * 3.6);
        }
      }
    }
    ctx.restore();
    // --- base critter
    S.drawCritterWhoop(ctx, cx, cy, size, Object.assign({}, opts, { happy: opts.happy !== false && !t.fangs }));
    // --- in front
    ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK;
    if (t.horns) {
      ctx.fillStyle = hornC; ctx.lineWidth = 2.6;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 4, -17); ctx.quadraticCurveTo(side * 6, -36, side * 18, -46);
        ctx.quadraticCurveTo(side * 16, -30, side * 15, -17); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
    if (t.mohawk) {
      ctx.fillStyle = t.hornColor === '#FEF3C7' ? '#F43F5E' : hornC; ctx.lineWidth = 2.4;
      tri(ctx, -13, -17, -9, -31, -4, -17); tri(ctx, -4, -17, 0, -36, 4, -17); tri(ctx, 4, -17, 9, -31, 13, -17);
    }
    if (t.cyclops) {
      ctx.fillStyle = '#0F172A'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(-14, -6, 28, 15, 7.5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(0, 1.5, 7.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = opts.eye || '#38BDF8'; ctx.beginPath(); ctx.arc(0.8, 1.8, 4.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(1, 2, 2.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(-1.6, -0.6, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    if (t.brows) {
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(-13, -11); ctx.lineTo(-3, -7.5); ctx.moveTo(13, -11); ctx.lineTo(3, -7.5); ctx.stroke();
    }
    if (t.fangs) {
      ctx.fillStyle = '#FFFFFF'; ctx.lineWidth = 1.6;
      tri(ctx, -7, 10.5, -3, 10.5, -5, 17); tri(ctx, 3, 10.5, 7, 10.5, 5, 17);
    }
    ctx.restore();
  };
})();

// Front-facing full-body pilot (Pilot screen / wardrobe). Coordinates in a 100-unit box centred on (cx, cy).
window.WhoopSprites.drawHeroFront = function (ctx, cx, cy, size, gear = {}, avatar = null, onReady = null) { return;
  if (window.WS_PLAYER) {
    const h = size * 1.06;
    const w = h * 0.75;
    window.WS_PLAYER.composeFull(ctx, cx - w / 2, cy - h * 0.50, w, h, avatar, gear, onReady, { shadow: true });
    return;
  }
  const INK = '#1E293B';
  const C = (window.WS_DATA && window.WS_DATA.COSMETICS) || {};
  const worn = (gear && gear.worn) || {};
  const topItem = worn.top && C[worn.top];
  const hatItem = worn.hat && C[worn.hat];
  const eyeItem = worn.eyewear && C[worn.eyewear];
  const packItem = worn.pack && C[worn.pack];
  const ladder = (window.WS_DATA && window.WS_DATA.BAG_LADDER) || [];
  const tierCfg = gear.bagTier >= 1 ? ladder[Math.min(ladder.length - 1, gear.bagTier - 1)] : null;
  const hatColor = hatItem ? hatItem.color : (gear.hatColor || '#0EA5E9');
  const hatStyle = hatItem ? hatItem.style : 'cap';
  const hatAccent = hatItem ? hatItem.accent : '#FFF';
  const goggleColor = gear.goggleColor || '#38BDF8';
  const hoodieColor = topItem ? topItem.color : (gear.hoodieColor || '#FF7A45');
  const packColor = packItem ? packItem.color : (tierCfg ? tierCfg.packColor : (gear.packColor || '#14B8A6'));
  const packAccent = packItem ? packItem.accent : (tierCfg ? tierCfg.packAccent : (gear.packAccent || '#FACC15'));
  const s = size / 100;
  const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
  // shadow
  ctx.fillStyle = 'rgba(30,41,59,.16)'; ctx.beginPath(); ctx.ellipse(0, 47, 26, 6, 0, 0, Math.PI * 2); ctx.fill();
  // backpack peeking out behind shoulders
  ctx.fillStyle = packColor; rr(-21, -10, 42, 30, 9); ctx.fill(); ctx.stroke();
  // legs + shoes
  ctx.fillStyle = '#334155';
  rr(-12, 18, 10, 24, 4); ctx.fill(); ctx.stroke();
  rr(2, 18, 10, 24, 4); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  rr(-15, 38, 14, 8, 4); ctx.fill(); ctx.stroke();
  rr(1, 38, 14, 8, 4); ctx.fill(); ctx.stroke();
  // arms
  ctx.fillStyle = hoodieColor;
  rr(-25, -6, 10, 24, 5); ctx.fill(); ctx.stroke();
  rr(15, -6, 10, 24, 5); ctx.fill(); ctx.stroke();
  // hoodie torso
  ctx.fillStyle = hoodieColor; rr(-17, -9, 34, 32, 10); ctx.fill(); ctx.stroke();
  // pocket + strings + backpack straps
  ctx.fillStyle = 'rgba(255,255,255,.22)'; rr(-9, 8, 18, 8, 4); ctx.fill();
  ctx.strokeStyle = packAccent; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-12, -8); ctx.lineTo(-13, 14); ctx.moveTo(12, -8); ctx.lineTo(13, 14); ctx.stroke();
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-3, -7); ctx.lineTo(-3, 2); ctx.moveTo(3, -7); ctx.lineTo(3, 2); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
  // radio controller held in front with both hands
  ctx.fillStyle = '#475569'; rr(-14, 12, 28, 13, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#E2E8F0'; ctx.beginPath(); ctx.arc(-7, 18.5, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(7, 18.5, 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(10, 12); ctx.lineTo(14, 2); ctx.stroke(); ctx.lineWidth = 2.6;
  ctx.fillStyle = '#FDBA74';
  ctx.beginPath(); ctx.arc(-17, 19, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(17, 19, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // head
  ctx.fillStyle = '#FDBA74'; ctx.beginPath(); ctx.arc(0, -24, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(244,63,94,.28)';
  ctx.beginPath(); ctx.arc(-10, -20, 3, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(10, -20, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-6, -24, 2.3, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(6, -24, 2.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#FFF';
  ctx.beginPath(); ctx.arc(-6.7, -24.8, .9, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(5.3, -24.8, .9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#9A3412'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -20, 4.5, 0.2, Math.PI - 0.2); ctx.stroke();
  // top emblem & eyewear cosmetics
  if (topItem) {
    if (topItem.style === 'frog_hoodie') {
      ctx.fillStyle = '#4ADE80'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 1, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FFF'; ctx.beginPath(); ctx.arc(-2.6, -3.5, 2.3, 0, Math.PI * 2); ctx.arc(2.6, -3.5, 2.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (topItem.style === 'carbon_jacket') {
      ctx.strokeStyle = topItem.accent; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.moveTo(-13, -3); ctx.lineTo(13, -3); ctx.moveTo(-10, 3); ctx.lineTo(10, 3); ctx.stroke();
    } else if (topItem.style === 'field_vest') {
      ctx.fillStyle = topItem.accent; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
      rr(-14, -2, 8, 8, 2); ctx.fill(); ctx.stroke(); rr(6, -2, 8, 8, 2); ctx.fill(); ctx.stroke();
    } else if (topItem.style === 'flannel') {
      ctx.strokeStyle = topItem.accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-15, -2); ctx.lineTo(15, -2); ctx.moveTo(-15, 5); ctx.lineTo(15, 5);
      ctx.moveTo(-6, -8); ctx.lineTo(-6, 10); ctx.moveTo(6, -8); ctx.lineTo(6, 10); ctx.stroke();
    } else if (topItem.style === 'gold_hoodie') {
      ctx.fillStyle = '#FEF08A'; ctx.strokeStyle = topItem.accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 1, 6.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }
  if (eyeItem) {
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    if (eyeItem.style === 'round_specs') {
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath(); ctx.arc(-6, -24, 5.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(6, -24, 5.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-0.6, -24); ctx.lineTo(0.6, -24); ctx.stroke();
    } else if (eyeItem.style === 'shades') {
      ctx.fillStyle = '#0F172A';
      rr(-13.5, -28.5, 11.5, 8, 2.5); ctx.fill(); ctx.stroke();
      rr(2, -28.5, 11.5, 8, 2.5); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = eyeItem.accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-2, -25); ctx.lineTo(2, -25); ctx.stroke();
    }
  }
  // hat + goggles
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.fillStyle = hatColor;
  if (hatStyle === 'beanie') {
    ctx.beginPath(); ctx.arc(0, -31, 16.5, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = hatAccent; rr(-16.5, -35, 33, 6.5, 3); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -48, 4.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (hatStyle === 'bushhat') {
    ctx.beginPath(); ctx.arc(0, -33, 14.5, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    rr(-22, -35, 44, 6, 2.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = hatAccent; rr(-14, -37, 28, 2.6, 1); ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(0, -31, 16.5, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    rr(-17, -36, 36, 5, 2.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1E293B'; rr(-15, -43, 30, 10, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = goggleColor; rr(-12, -41, 10, 6, 2); ctx.fill(); rr(2, -41, 10, 6, 2); ctx.fill();
  }
  ctx.restore();
};

// Back view of a (monster) whoop for the player's side of the fight: seen from behind and a little above.
(function () {
  const S = window.WhoopSprites;
  const INK = '#1E293B';
  function tri(ctx, ax, ay, bx, by, cx, cy) { ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  S.drawWhoopBack = function (ctx, cx, cy, size, opts = {}, t = {}) {
    t = t || {};
    const s = size / 100;
    const duct = opts.duct || '#38BDF8', shade = opts.ductShade || '#0284C7', body = opts.body || '#FF7A45', bodyHi = opts.bodyHi || '#FFB38A', prop = opts.prop || '#4ADE80';
    const hornC = t.hornColor || '#FEF3C7', wingC = t.wingColor || shade;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK;
    ctx.fillStyle = 'rgba(30,41,59,.16)'; ctx.beginPath(); ctx.ellipse(0, 44, 40, 10, 0, 0, Math.PI * 2); ctx.fill();
    if (t.wings) {
      for (const side of [-1, 1]) {
        ctx.save(); ctx.scale(side, 1); ctx.fillStyle = wingC; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(14, -8); ctx.quadraticCurveTo(40, -60, 68, -52); ctx.quadraticCurveTo(60, -38, 66, -27);
        ctx.quadraticCurveTo(54, -22, 58, -8); ctx.quadraticCurveTo(44, -12, 42, 2); ctx.quadraticCurveTo(28, -4, 14, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.globalAlpha = .3; ctx.strokeStyle = '#FFF'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(16, -4); ctx.lineTo(64, -48); ctx.moveTo(18, -2); ctx.lineTo(60, -14); ctx.stroke(); ctx.globalAlpha = 1; ctx.strokeStyle = INK;
        ctx.restore();
      }
    }
    if (t.antennas2) {
      ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-6, -16); ctx.quadraticCurveTo(-14, -40, -24, -46); ctx.stroke();
      ctx.fillStyle = '#F472B6'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(-25, -46, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // main rear whip antenna (taller from behind)
    ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(4, -14); ctx.quadraticCurveTo(12, -42, 20, -48); ctx.stroke();
    ctx.fillStyle = '#FACC15'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(21, -48, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // arms
    ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(-26, -20); ctx.lineTo(28, 20); ctx.moveTo(26, -20); ctx.lineTo(-28, 20); ctx.stroke();
    ctx.strokeStyle = '#CBD5E1'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-26, -20); ctx.lineTo(28, 20); ctx.moveTo(26, -20); ctx.lineTo(-28, 20); ctx.stroke(); ctx.strokeStyle = INK;
    // ducts: far pair smaller, near pair bigger (perspective)
    const ducts = [[-25, -20, 0.86], [25, -20, 0.86], [-29, 19, 1.12], [29, 19, 1.12]];
    if (t.spikedDucts) {
      ctx.fillStyle = hornC; ctx.lineWidth = 2.2;
      for (const [dx, dy, k] of ducts) for (let i = 0; i < 6; i++) {
        const a = (dx < 0 ? Math.PI : 0) + (i - 2.5) * 0.48 + (dy < 0 ? -0.6 : 0.6) * Math.sign(dx), ca = Math.cos(a), sa = Math.sin(a);
        tri(ctx, dx + ca * 15 * k - sa * 3.6, dy + sa * 10 * k + ca * 3.6, dx + ca * 25 * k, dy + sa * 18 * k, dx + ca * 15 * k + sa * 3.6, dy + sa * 10 * k - ca * 3.6);
      }
    }
    for (const [dx, dy, k] of ducts) {
      ctx.lineWidth = 3.2;
      ctx.fillStyle = shade; ctx.beginPath(); ctx.ellipse(dx, dy + 3 * k, 17 * k, 12 * k, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = duct; ctx.beginPath(); ctx.ellipse(dx, dy, 17 * k, 11.5 * k, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#E0F2FE'; ctx.beginPath(); ctx.ellipse(dx, dy, 11 * k, 7 * k, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      S.paintProps(ctx, dx, dy, k, prop, opts.spin == null ? null : opts.spin + (dx + dy) * 0.07);
      ctx.fillStyle = '#FFF'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(dx, dy, 3.2 * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // body (rear of the canopy)
    ctx.fillStyle = body; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.roundRect(-20, -18, 40, 36, 16); ctx.fill(); ctx.stroke();
    ctx.fillStyle = bodyHi; ctx.beginPath(); ctx.ellipse(-7, -11, 9, 4, -0.3, 0, Math.PI * 2); ctx.fill();
    // strapped battery pack + rear LEDs
    ctx.fillStyle = '#334155'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(-12, -7, 24, 15, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FACC15'; ctx.fillRect(-12, -1.5, 24, 3);
    ctx.fillStyle = '#EF4444'; ctx.beginPath(); ctx.arc(-6, 12.5, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#22C55E'; ctx.beginPath(); ctx.arc(6, 12.5, 2.2, 0, Math.PI * 2); ctx.fill();
    if (t.horns) {
      ctx.fillStyle = hornC; ctx.lineWidth = 2.6;
      for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(side * 4, -16); ctx.quadraticCurveTo(side * 6, -36, side * 18, -46); ctx.quadraticCurveTo(side * 16, -30, side * 15, -16); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    }
    if (t.mohawk) {
      ctx.fillStyle = t.hornColor === '#FEF3C7' ? '#F43F5E' : hornC; ctx.lineWidth = 2.4;
      tri(ctx, -13, -16, -9, -30, -4, -16); tri(ctx, -4, -16, 0, -35, 4, -16); tri(ctx, 4, -16, 9, -30, 13, -16);
    }
    if (t.tail) { // tail hangs toward the camera
      ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(0, 16); ctx.bezierCurveTo(2, 34, -12, 38, -6, 52); ctx.stroke();
      ctx.lineWidth = 5; ctx.strokeStyle = body; ctx.beginPath(); ctx.moveTo(0, 16); ctx.bezierCurveTo(2, 34, -12, 38, -6, 52); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.fillStyle = hornC; tri(ctx, -13, 50, -6, 64, 2, 50);
    }
    ctx.restore();
  };
})();


// Map pins with unique silhouettes (not just recolors) so they stay readable on a tilted map.
(function () {
  const S = window.WhoopSprites;
  const INK = '#1E293B';
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function shadow(ctx, x, y, rx, ry) {
    ctx.fillStyle = 'rgba(30,41,59,.22)';
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  }
  function glove(ctx, gx, gy, dir, col) {
    ctx.save(); ctx.translate(gx, gy); ctx.scale(dir, 1); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(8, 0, 13, 11, -0.12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    rr(ctx, -9, -8.5, 14, 17, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FEF3C7'; rr(ctx, -8, -6.5, 7, 13, 3.5); ctx.fill();
    ctx.restore();
  }
  const PIN_ART = {};
  // NWC-EVENT (REMOVE-CLAUSE: drop nwcgym and nwcshop pin kinds)
  const PIN_KINDS = ['shop', 'gym', 'battle', 'propstop', 'bando', 'merch', 'casino', 'raidshop', 'exchange', 'nwcgym', 'nwcshop', 'timhortons'];
  function repaintPinCanvases(kind) {
    if (typeof document === 'undefined') return;
    const cvs = document.querySelectorAll('canvas[data-draw="mappin"][data-kind="' + kind + '"]');
    for (const cv of cvs) {
      const mk = cv.closest ? cv.closest('.spot-marker') : null;
      const cooling = !!(mk && mk.classList.contains('cooldown'));
      S.drawMapPin(cv, kind, { cooling });
    }
  }
  // Xmas update M: while XMAS_EVENT is on (html.ws-xmas, set by data.js), shops, merch stores and Big Gyms use
  // img/locations/<kind>_xmas.webp. If that file is missing (or still loading) the normal pin is drawn.
  const PIN_XMAS_KINDS = ['shop', 'merch', 'gym'];
  const PIN_ART_XMAS = {};
  function xmasPinsOn() {
    try { return typeof document !== 'undefined' && document.documentElement.classList.contains('ws-xmas'); } catch (e) { return false; }
  }
  function getXmasPinImage(kind) {
    if (!PIN_XMAS_KINDS.includes(kind) || !xmasPinsOn() || typeof Image === 'undefined') return null;
    let rec = PIN_ART_XMAS[kind];
    if (!rec) {
      const im = new Image();
      rec = PIN_ART_XMAS[kind] = { im, failed: false };
      im.decoding = 'async';
      im.onload = () => repaintPinCanvases(kind);
      im.onerror = () => { rec.failed = true; };
      im.src = 'img/locations/' + kind + '_xmas.webp';
    }
    return (!rec.failed && rec.im.complete && rec.im.naturalWidth > 0) ? rec.im : null;
  }
  S.xmasPinState = () => { const o = {}; for (const k of PIN_XMAS_KINDS) { const r = PIN_ART_XMAS[k]; o[k] = !r ? 'unused' : r.failed ? 'missing' : (r.im.complete && r.im.naturalWidth > 0) ? 'xmas' : 'loading'; } return o; };
  function getPinImage(kind) {
    const xm = getXmasPinImage(kind);
    if (xm) return xm;
    if (!PIN_KINDS.includes(kind) || typeof Image === 'undefined') return null;
    if (!PIN_ART[kind]) {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => repaintPinCanvases(kind);
      // NWC-EVENT (REMOVE-CLAUSE: gym_nwc.webp and nwcshop.webp pin art branches)
      im.src = kind === 'nwcgym' ? 'img/locations/gym_nwc.webp' : kind === 'nwcshop' ? 'img/locations/nwcshop.webp' : ('img/locations/' + kind + '.webp');
      PIN_ART[kind] = im;
    }
    const im = PIN_ART[kind];
    return (im && im.complete && im.naturalWidth > 0) ? im : null;
  }
  if (typeof Image !== 'undefined') {
    for (const k of PIN_KINDS) getPinImage(k);
  }

  S.drawMapPin = function (canvas, kind, opts = {}) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    const img = getPinImage(kind);
    ctx.save();
    if (img) {
      // Grounded drop shadow ellipse at bottom center
      // NWC-EVENT (REMOVE-CLAUSE: 'nwcgym' shadow width branch)
      const shRx = (kind === 'gym' || kind === 'nwcgym') ? W * 0.30 : W * 0.34;
      const shRy = Math.max(4, H * 0.055);
      const shY = H - shRy - 2;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.beginPath();
      ctx.ellipse(W / 2, shY, shRx, shRy, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fit processed WebP cleanly above the ground shadow
      const padX = W * 0.04;
      const maxW = W - padX * 2;
      const maxH = H - shRy * 1.4 - 2;
      const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      const dx = (W - dw) / 2;
      const dy = Math.max(1, shY - dh + shRy * 0.35);
      ctx.drawImage(img, dx, dy, dw, dh);
    } else {
      // Lightweight fallback if WebP is still decoding on first frame
      ctx.scale(W / 80, H / 100);
      shadow(ctx, 40, 92, 22, 5.5);
      ctx.fillStyle = kind === 'gym' ? '#F59E0B' : kind === 'shop' ? '#78350F' : kind === 'battle' ? '#DC2626' : kind === 'bando' ? '#B91C1C' : kind === 'merch' ? '#7C3AED' : kind === 'casino' ? '#9F1239' : kind === 'exchange' ? '#1E3A5F' : '#22C55E';
      ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(40, 50, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    if (opts && opts.cooling) {
      // Desaturate opaque pixels in-place while preserving transparent alpha (avoids 'saturation' #808080 square artifact)
      const id = ctx.getImageData(0, 0, W, H);
      const d = id.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue;
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        d[i]     = Math.min(255, Math.round(lum * 0.78 + 148 * 0.22));
        d[i + 1] = Math.min(255, Math.round(lum * 0.78 + 163 * 0.22));
        d[i + 2] = Math.min(255, Math.round(lum * 0.78 + 184 * 0.22));
      }
      ctx.putImageData(id, 0, 0);
    }
  };
})();


// Full Drone-Battle Gym Scene: arena backdrop, full-body standing Gym Leader sprite, and their partner whoop.
(function () {
  const S = window.WhoopSprites;
  const ARENA_THEMES = {
    heads:      { sky: '#064E3B', floor: '#047857', glow: '#4ADE80', accent: '#FACC15' },
    og:         { sky: '#450A0A', floor: '#7F1D1D', glow: '#F59E0B', accent: '#FDE047' },
    bardwell:   { sky: '#0C4A6E', floor: '#0369A1', glow: '#38BDF8', accent: '#F59E0B' },
    steele:     { sky: '#0F172A', floor: '#1E293B', glow: '#22C55E', accent: '#38BDF8' },
    ledrib:     { sky: '#3B0764', floor: '#581C87', glow: '#C084FC', accent: '#2DD4BF' },
    fpvvegan:   { sky: '#4C1D95', floor: '#5B21B6', glow: '#A78BFA', accent: '#F472B6' },
    slackers:   { sky: '#7F1D1D', floor: '#991B1B', glow: '#F87171', accent: '#FACC15' },
    dronecamps: { sky: '#365314', floor: '#3F6212', glow: '#A3E635', accent: '#22C55E' },
    nickburns:  { sky: '#134E4A', floor: '#0F766E', glow: '#2DD4BF', accent: '#FDE047' },
    uavfutures: { sky: '#1E3A1E', floor: '#365314', glow: '#FACC15', accent: '#84CC16' },
    botgrinder: { sky: '#581C87', floor: '#7E22CE', glow: '#FBBF24', accent: '#EF4444' },
    multiprops: { sky: '#431407', floor: '#7C2D12', glow: '#FB923C', accent: '#FDE047' },   // MULTIPROPS
    skittles:   { sky: '#3B0764', floor: '#6B21A8', glow: '#F472B6', accent: '#FDE047' },   // SKITTLES
    themist:    { sky: '#1E1030', floor: '#2E1A47', glow: '#A855F7', accent: '#E9D5FF' },
  };
  ARENA_THEMES.__respawn = { sky: '#1F2937', floor: '#334155', glow: '#94A3B8', accent: '#F59E0B' };
  const RESPAWN_SIL = 'img/bosses/generic-flex-full.webp';
  S.drawGymScene = function (canvas, leaderId, monUrl, t = 0, partnerId = '') {
    const respawn = leaderId === '__respawn';
    const cfg = ARENA_THEMES[leaderId] || ARENA_THEMES.heads;
    const D = window.WS_DATA;
    const boss = (D && Array.isArray(D.LEADERS)) ? D.LEADERS.find(l => l.id === leaderId) : null;
    const partner = (partnerId && D && Array.isArray(D.LEADERS)) ? D.LEADERS.find(l => l.id === partnerId) : null;
    const P = window.WS_PILOTS;
    const pilot = boss ? { full: boss.full } : (P ? P.get(leaderId) : null);
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.scale(W / 360, H / 200);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';

    const bg = ctx.createLinearGradient(0, 0, 0, 134);
    bg.addColorStop(0, cfg.sky);
    bg.addColorStop(1, '#1E293B');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 360, 134);

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.moveTo(50, 0); ctx.lineTo(155, 134); ctx.lineTo(95, 134); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(310, 0); ctx.lineTo(270, 134); ctx.lineTo(205, 134); ctx.closePath(); ctx.fill();

    ctx.strokeStyle = cfg.glow; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(180, 128, 74, Math.PI, 0); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(180, 128, 67, Math.PI, 0); ctx.stroke();

    for (const [fx, col] of [[24, cfg.accent], [336, cfg.glow]]) {
      ctx.fillStyle = '#E2E8F0'; ctx.fillRect(fx - 1.5, 42, 3, 92);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.roundRect(fx < 180 ? fx + 1 : fx - 21, 44, 20, 38, 4); ctx.fill();
    }

    const fl = ctx.createLinearGradient(0, 132, 0, 200);
    fl.addColorStop(0, cfg.floor);
    fl.addColorStop(1, '#0F172A');
    ctx.fillStyle = fl; ctx.fillRect(0, 132, 360, 68);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 133); ctx.lineTo(360, 133); ctx.stroke();

    ctx.fillStyle = 'rgba(15,23,42,0.38)';
    ctx.beginPath(); ctx.ellipse(114, 184, 44, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = cfg.glow; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(254, 166, 46, 11, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();

    // CA-17: defeated gym — generic flexing big-boss silhouette while the next boss respawns
    if (respawn) {
      const sil = S.pilotImage(RESPAWN_SIL, () => { if (!t) S.drawGymScene(canvas, leaderId, monUrl, 0, partnerId); });
      const pulse = t ? 0.5 + 0.5 * Math.sin(t / 420) : 0.6;
      const halo = ctx.createRadialGradient(180, 112, 8, 180, 112, 96);
      halo.addColorStop(0, `rgba(245,158,11,${0.20 + 0.16 * pulse})`);
      halo.addColorStop(1, 'rgba(245,158,11,0)');
      ctx.fillStyle = halo; ctx.fillRect(60, 10, 240, 190);
      ctx.fillStyle = 'rgba(15,23,42,0.45)';
      ctx.beginPath(); ctx.ellipse(180, 187, 50, 9, 0, 0, Math.PI * 2); ctx.fill();
      if (sil && sil.complete && sil.naturalWidth) {
        const h = 176, w = h * (sil.naturalWidth / sil.naturalHeight);
        ctx.drawImage(sil, 180 - w / 2, 190 - h, w, h);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = '900 28px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('?', 180, 74 + (t ? Math.sin(t / 300) * 2 : 0));
      ctx.restore();
      return;
    }
    // Full-body standing Gym Leader sprite(s) on arena floor
    if (partner && partner.full) {
      const duoH = 152;
      const imA = pilot && pilot.full ? S.pilotImage(pilot.full, () => {
        if (!t) S.drawGymScene(canvas, leaderId, monUrl, 0, partnerId);
      }) : null;
      const imB = S.pilotImage(partner.full, () => {
        if (!t) S.drawGymScene(canvas, leaderId, monUrl, 0, partnerId);
      });
      if (imB && imB.complete && imB.naturalWidth) {
        const wB = imB.naturalHeight ? duoH * (imB.naturalWidth / imB.naturalHeight) : duoH * (264 / 352);
        ctx.drawImage(imB, 146 - wB / 2, 186 - duoH, wB, duoH);
      }
      if (imA && imA.complete && imA.naturalWidth) {
        const wA = imA.naturalHeight ? duoH * (imA.naturalWidth / imA.naturalHeight) : duoH * (264 / 352);
        ctx.drawImage(imA, 78 - wA / 2, 188 - duoH, wA, duoH);
      }
    } else {
      const fullH = 162;
      const fullIm = pilot && pilot.full ? S.pilotImage(pilot.full, () => {
        if (!t) S.drawGymScene(canvas, leaderId, monUrl, 0, partnerId);
      }) : null;
      if (fullIm && fullIm.complete && fullIm.naturalWidth) {
        const fullW = fullIm.naturalHeight ? fullH * (fullIm.naturalWidth / fullIm.naturalHeight) : fullH * (264 / 352);
        ctx.drawImage(fullIm, 114 - fullW / 2, 186 - fullH, fullW, fullH);
      }
    }

    const bob = t && !(canvas.dataset && canvas.dataset.grounded) ? Math.sin(t / 340) * 4.5 : 0;
    const dx = 254, dy = 104 + bob;
    const im = monUrl && S.monImage ? S.monImage(monUrl) : null;
    ctx.fillStyle = 'rgba(15,23,42,0.35)';
    ctx.beginPath(); ctx.ellipse(dx, 166, 32, 7, 0, 0, Math.PI * 2); ctx.fill();
    if (im && im.complete && im.naturalWidth) {
      ctx.drawImage(im, dx - 54, dy - 54, 108, 108);
    } else {
      S.drawCritterWhoop(ctx, dx, dy, 86, { duct: cfg.glow, ductShade: cfg.floor, body: cfg.accent, prop: cfg.accent, eye: cfg.glow });
    }
    ctx.restore();
  };
})();
