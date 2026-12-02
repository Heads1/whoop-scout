// Shared WCAG contrast audit for in-page text (t246u). Runs inside the page via page.evaluate(fnSrc).
module.exports.auditFn = function (rootSel) {
  const parse = c => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(x => parseFloat(x)); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const L1 = lum(a), L2 = lum(b); return (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); };
  const blend = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  // background: nearest ancestor with a solid colour or gradient (worst-case stop of the gradient)
  const bgOf = el => {
    const stack = [];
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      const img = cs.backgroundImage;
      if (img && img !== 'none' && /gradient/.test(img)) {
        const stops = (img.match(/rgba?\([^)]+\)/g) || []).map(parse).filter(Boolean);
        if (stops.length) { stack.push({ stops }); break; }
      }
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) { stack.push({ stops: [c] }); if (c.a >= 0.99) break; }
    }
    let bases = [{ r: 255, g: 255, b: 255, a: 1 }];
    for (let i = stack.length - 1; i >= 0; i--) {
      const next = [];
      for (const s of stack[i].stops) for (const b of bases) next.push(s.a >= 0.99 ? s : blend(s, b));
      bases = next;
    }
    return bases;
  };
  const root = document.querySelector(rootSel) || document.body;
  const out = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (walker.nextNode()) {
    const t = walker.currentNode; const el = t.parentElement;
    if (!el || seen.has(el) || !t.textContent.trim()) continue;
    seen.add(el);
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    const fg = parse(cs.color); if (!fg) continue;
    const bgs = bgOf(el);
    const worst = Math.min(...bgs.map(b => ratio(fg.a < 1 ? blend(fg, b) : fg, b)));
    out.push({ text: t.textContent.trim().slice(0, 40), ratio: Math.round(worst * 100) / 100, size: parseFloat(cs.fontSize), color: cs.color });
  }
  return out;
};
