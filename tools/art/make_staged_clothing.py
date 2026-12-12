#!/usr/bin/env python3
"""Generates the STAGED clothing art (front view only) from the game's existing garment templates.
No new garment shapes: every item re-colours / patterns / trims an existing template layer, keeping its outline and shading.
usage: make_staged_clothing.py <repo game-web/img/player dir> [--only id,id] [--preview dir]
Output: top_{m,f}_<id>.webp, bot_{m,f}_<id>.webp, shoe_{m,f}_<id>.webp, hat_<id>.webp (lossless, 600x800, front only)."""
import sys, os, math
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = sys.argv[1]
W, H = 600, 800
rng_global = np.random.RandomState(7)

def load(name):
    return np.array(Image.open(os.path.join(ROOT, name + '.webp')).convert('RGBA')).astype(np.float32)

def h2c(hx):
    hx = hx.lstrip('#')
    return np.array([int(hx[i:i+2], 16) for i in (0, 2, 4)], dtype=np.float32)

def lum01(a):
    return (0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]) / 255.0

def smoothstep(e0, e1, x):
    den = (e1 - e0) if abs(e1 - e0) > 1e-6 else 1e-6   # works for reversed edges too (falling edge)
    t = np.clip((x - e0) / den, 0, 1)
    return t * t * (3 - 2 * t)

# ------------------------------------------------------------------ pattern generators (return alpha 0..1, shape HxW)
def hex_lines(size=15.0, lw=1.5, ox=0.0, oy=0.0):
    ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
    x = xs + ox; y = ys + oy
    # pointy-top hexes, circumradius = size
    q = (math.sqrt(3) / 3 * x - 1.0 / 3 * y) / size
    r = (2.0 / 3 * y) / size
    # cube round
    cx = q; cz = r; cy = -cx - cz
    rx = np.round(cx); ry = np.round(cy); rz = np.round(cz)
    dx = np.abs(rx - cx); dy = np.abs(ry - cy); dz = np.abs(rz - cz)
    m1 = (dx > dy) & (dx > dz); m2 = (~m1) & (dy > dz)
    rx = np.where(m1, -ry - rz, rx); rz = np.where(~m1 & ~m2, -rx - ry, rz)
    qc = rx; rc = rz
    px = size * math.sqrt(3) * (qc + rc / 2.0); py = size * 1.5 * rc
    ddx = x - px; ddy = y - py
    a = size * math.sqrt(3) / 2.0
    d = np.maximum(np.abs(ddx), np.maximum(np.abs(ddx * 0.5 + ddy * math.sqrt(3) / 2), np.abs(-ddx * 0.5 + ddy * math.sqrt(3) / 2)))
    return smoothstep(a - lw - 0.8, a - lw + 0.2, d)

def lattice(size=14.0, lw=1.6):
    ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
    u = ((xs + ys) / size) % 1.0; v = ((xs - ys) / size) % 1.0
    du = np.minimum(u, 1 - u) * size; dv = np.minimum(v, 1 - v) * size
    return np.maximum(smoothstep(lw + 0.7, lw - 0.3, du), smoothstep(lw + 0.7, lw - 0.3, dv))

def zigzag(y0, thick, period=18.0, amp=7.0, x0=0, x1=W):
    ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
    tri = np.abs(((xs / period) % 1.0) * 2 - 1) * 2 - 1   # -1..1
    c = y0 + tri * amp
    a = smoothstep(thick / 2 + 0.8, thick / 2 - 0.4, np.abs(ys - c))
    a = a * ((xs >= x0) & (xs <= x1))
    return a

def blocky_noise(block=8, octaves=((1.0, 1),), seed=3, smooth=2.0):
    r = np.random.RandomState(seed)
    gh, gw = H // block + 2, W // block + 2
    f = np.zeros((gh, gw), np.float32)
    for amp, k in octaves:
        g = r.rand(gh // k + 2, gw // k + 2).astype(np.float32)
        g = ndi.zoom(g, k, order=1)[:gh, :gw]
        f += amp * g
    f = ndi.gaussian_filter(f, smooth)
    f = (f - f.min()) / (f.max() - f.min() + 1e-6)
    big = np.kron(f, np.ones((block, block), np.float32))[:H, :W]
    return big

def camo_layers(colors, block=7, seed=5):
    n = blocky_noise(block=block, octaves=((1.0, 4), (0.55, 2)), seed=seed, smooth=1.0)
    qs = np.quantile(n, np.linspace(0, 1, len(colors) + 1)[1:-1])
    idx = np.digitize(n, qs)
    out = np.zeros((H, W, 3), np.float32)
    for i, c in enumerate(colors): out[idx == i] = h2c(c)
    return out

# ------------------------------------------------------------------ masks
def alpha_bbox(a):
    ys, xs = np.where(a[..., 3] > 20)
    return xs.min(), ys.min(), xs.max(), ys.max()

def bottom_band(a, n):
    """per-column: the last n rows of every piece (hem and each sleeve cuff)"""
    al = a[..., 3] > 40
    m = np.zeros((H, W), np.float32)
    for x in range(W):
        col = np.where(al[:, x])[0]
        if len(col) == 0: continue
        yb = col.max()
        m[max(0, yb - n):yb + 1, x] = 1
    return ndi.gaussian_filter(m, 0.6)

def side_stripes(a, offs, width, y0, y1):
    """vertical stripes following each leg's OUTER edge between rows y0..y1; offs/width in px from the outer edge"""
    al = a[..., 3] > 40
    m = np.zeros((H, W), np.float32)
    cx = W / 2
    for y in range(y0, y1):
        xs = np.where(al[y])[0]
        if len(xs) == 0: continue
        xl, xr = xs.min(), xs.max()
        m[y, xl + offs: xl + offs + width] = 1
        m[y, xr - offs - width + 1: xr - offs + 1] = 1
    return m

# ------------------------------------------------------------------ colourizer
def colorize(a, spec):
    rgb = a[..., :3]; al = a[..., 3]
    L = lum01(a)
    w = np.clip((L - 0.16) / 0.18, 0, 1) * (al > 0)
    scale = np.clip(L / 0.80, 0, 1.15)[..., None]
    if 'ramp' in spec:
        stops = spec['ramp']
        Ls = np.array([s[0] for s in stops], np.float32)
        cols = np.stack([h2c(s[1]) for s in stops])
        color = np.stack([np.interp(L, Ls, cols[:, k]) for k in range(3)], -1)
        out = color
    else:
        mid = h2c(spec['mid'])
        base = np.broadcast_to(mid, (H, W, 3)).copy()
        if 'hi' in spec or 'hi_center' in spec:
            thr = spec.get('hi_thr', 0.88)
            Lb = ndi.gaussian_filter(L * (w > 0.5), 1.2) / np.maximum(ndi.gaussian_filter((w > 0.5).astype(np.float32), 1.2), 1e-3)
            hi = smoothstep(thr - 0.025, thr + 0.025, Lb) * (w > 0)
            hi_color = np.broadcast_to(h2c(spec.get('hi', spec['mid'])), (H, W, 3)).copy()
            if 'hi_center' in spec:
                lab, n = ndi.label(hi > 0.5)
                cen = h2c(spec['hi_center'])
                lim = spec.get('center_x', 60)
                for i in range(1, n + 1):
                    ys, xs = np.where(lab == i)
                    if len(xs) < 40: continue
                    if abs(xs.mean() - W / 2) < lim:
                        sel = lab == i
                        hi_color[sel] = cen
            base = base * (1 - hi[..., None]) + hi_color * hi[..., None]
        out = np.minimum(255, base * scale)
    return out, w, scale, L

def apply(a, spec):
    out, w, scale, L = colorize(a, spec)
    for p in spec.get('patterns', []):
        al = p['alpha'] * p.get('opacity', 1.0)
        if 'region' in p: al = al * p['region']
        if p.get('zone') == 'mid' and 'hi' in spec:
            pass
        col = p['color']
        if col.ndim == 1: col = np.broadcast_to(col, (H, W, 3))
        pc = np.minimum(255, col * (scale if p.get('shade', True) else 1.0))
        out = out * (1 - al[..., None]) + pc * al[..., None]
    for t in spec.get('trims', []):
        m = t['mask']
        c = np.minimum(255, h2c(t['color']) * scale)
        out = out * (1 - m[..., None]) + c * m[..., None]
    res = a.copy()
    res[..., :3] = a[..., :3] * (1 - w[..., None]) + out * w[..., None]
    return np.clip(np.round(res), 0, 255).astype(np.uint8)

def box_region(a, x0f, y0f, x1f, y1f):
    bx0, by0, bx1, by1 = alpha_bbox(a)
    bw, bh = bx1 - bx0, by1 - by0
    m = np.zeros((H, W), np.float32)
    m[int(by0 + y0f * bh):int(by0 + y1f * bh), int(bx0 + x0f * bw):int(bx0 + x1f * bw)] = 1
    return ndi.gaussian_filter(m, 1.0)

def save(arr, name):
    Image.fromarray(arr, 'RGBA').save(os.path.join(ROOT, name + '.webp'), 'WEBP', lossless=True, quality=100, method=6)

# ------------------------------------------------------------------ item definitions
def items():
    I = []
    # --- tops (template, per-body)
    def toxic_hex_hoodie(a, g):
        return dict(mid='#15121E', patterns=[dict(alpha=hex_lines(15, 1.5), color=h2c('#84CC16'), opacity=0.62)],
                    trims=[dict(mask=bottom_band(a, 17), color='#7E22CE')])
    I.append(('top', 'toxic_hex_hoodie', 'pullover_hoodie', toxic_hex_hoodie))
    def zeon_zip_hoodie(a, g):
        return dict(mid='#1E2A78', hi='#1E2A78', hi_center='#D946EF', center_x=70,
                    patterns=[dict(alpha=zigzag(int(alpha_bbox(a)[1] + 0.62 * (alpha_bbox(a)[3] - alpha_bbox(a)[1])), 5, 16, 6) * (1 - box_region(a, 0.40, 0, 0.60, 1)), color=h2c('#FACC15'), opacity=0.95)],
                    trims=[dict(mask=bottom_band(a, 15), color='#FACC15')])
    I.append(('top', 'zeon_zip_hoodie', 'zip_hoodie', zeon_zip_hoodie))
    def diamondback_tee(a, g):
        reg = box_region(a, 0.22, 0.22, 0.78, 0.55)
        return dict(mid='#101014', patterns=[dict(alpha=lattice(13, 1.4), color=h2c('#E11D48'), opacity=0.9, region=reg)],
                    trims=[dict(mask=bottom_band(a, 9) * box_region(a, 0, 0, 1, 0.5), color='#E11D48')])
    I.append(('top', 'diamondback_tee', 'tee', diamondback_tee))
    def hivis_windbreaker(a, g):
        return dict(mid='#1F2937', hi='#BEF264', hi_thr=0.86)
    I.append(('top', 'hivis_windbreaker', 'windbreaker', hivis_windbreaker))
    def prop_wash_jersey(a, g):
        return dict(mid='#0F766E', hi='#FB923C', hi_thr=0.88)
    I.append(('top', 'prop_wash_jersey', 'jersey', prop_wash_jersey))
    def loops_varsity(a, g):
        return dict(mid='#111827', hi='#7E22CE', hi_center='#F8FAFC', hi_thr=0.86, center_x=70)
    I.append(('top', 'loops_varsity', 'varsity', loops_varsity))
    def redline_flannel(a, g):
        return dict(ramp=[(0.0, '#050506'), (0.36, '#101012'), (0.55, '#7F1D1D'), (0.70, '#B91C1C'), (0.84, '#DC2626'), (1.0, '#F5F5F5')])
    I.append(('top', 'redline_flannel', 'flannel', redline_flannel))
    # --- hats
    def toxic_hex_snapback(a, g):
        return dict(mid='#15121E', patterns=[dict(alpha=hex_lines(11, 1.3), color=h2c('#84CC16'), opacity=0.6)])
    I.append(('hat', 'toxic_hex_snapback', 'cap_fwd', toxic_hex_snapback))
    def zeon_beanie(a, g):
        return dict(mid='#C026D3', trims=[dict(mask=bottom_band(a, 30), color='#FACC15')])
    I.append(('hat', 'zeon_beanie', 'beanie', zeon_beanie))
    def diamondback_field_hat(a, g):
        return dict(mid='#18181B', hi='#E11D48', hi_thr=0.80)
    I.append(('hat', 'diamondback_field_hat', 'bush', diamondback_field_hat))
    # --- bottoms
    def urban_camo_cargo(a, g):
        return dict(mid='#4B5563', patterns=[dict(alpha=np.ones((H, W), np.float32), color=camo_layers(['#353B45', '#566070', '#20242B', '#7C8798'], 6, 11), opacity=0.9)])
    I.append(('bot', 'urban_camo_cargo', 'cargo', urban_camo_cargo))
    def zeon_joggers(a, g):
        bx0, by0, bx1, by1 = alpha_bbox(a)
        s1 = side_stripes(a, 7, 5, by0 + 20, by1 - 18); s2 = side_stripes(a, 14, 3, by0 + 20, by1 - 18)
        return dict(mid='#1E2A78', trims=[dict(mask=ndi.gaussian_filter(s1, 0.5), color='#D946EF'), dict(mask=ndi.gaussian_filter(s2, 0.5), color='#FACC15')])
    I.append(('bot', 'zeon_joggers', 'joggers', zeon_joggers))
    def acid_wash_jeans(a, g):
        n = blocky_noise(block=3, octaves=((1.0, 8), (0.5, 3)), seed=21, smooth=2.0)
        al = np.clip((n - 0.45) * 2.2, 0, 1)
        return dict(mid='#2F5FA8', patterns=[dict(alpha=al * 0.75, color=h2c('#9CC3F2'), opacity=1.0)])
    I.append(('bot', 'acid_wash_jeans', 'jeans', acid_wash_jeans))
    # --- shoes
    def toxic_hightops(a, g):
        return dict(mid='#1C1917', hi='#84CC16', hi_thr=0.86)
    I.append(('shoe', 'toxic_hightops', 'hightops', toxic_hightops))
    return I

def src_name(slot, base, g):
    return {'top': f'top_{g}_{base}', 'bot': f'bot_{g}_{base}', 'shoe': f'shoe_{g}_{base}', 'hat': f'hat_{base}'}[slot]

def out_name(slot, iid, g):
    return {'top': f'top_{g}_{iid}', 'bot': f'bot_{g}_{iid}', 'shoe': f'shoe_{g}_{iid}', 'hat': f'hat_{iid}'}[slot]

if __name__ == '__main__':
    only = None
    if '--only' in sys.argv: only = set(sys.argv[sys.argv.index('--only') + 1].split(','))
    for slot, iid, base, fn in items():
        if only and iid not in only: continue
        for g in (['m'] if slot == 'hat' else ['m', 'f']):
            a = load(src_name(slot, base, g))
            spec = fn(a, g)
            res = apply(a, spec)
            save(res, out_name(slot, iid, g))
            print('wrote', out_name(slot, iid, g))
