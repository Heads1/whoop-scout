#!/usr/bin/env python3
"""Gen 2 COSMIC clothing line (front view only). Re-uses the game's own garment templates and the
make_staged_clothing.py colourizer, so every item keeps the template's outline, shading and alpha exactly.
usage: make_cosmic_clothing.py <game-web/img/player dir> <out dir> [--only id,id]"""
import sys, os, math
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
PLAYER = sys.argv[1]; OUT = sys.argv[2]
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
_argv = sys.argv; sys.argv = [_argv[0], PLAYER]
import make_staged_clothing as M
sys.argv = _argv
H, W = 800, 600
h2c = M.h2c; bbox = M.alpha_bbox; box_region = M.box_region; bottom_band = M.bottom_band; side_stripes = M.side_stripes
OUTLINE = (34, 28, 44, 255)
SS = 4  # supersample for motifs

def load(name):
    return np.array(Image.open(os.path.join(PLAYER, name + '.webp')).convert('RGBA')).astype(np.float32)

def pseudo_template(a):
    """for baked-colour single-colour art (bucket hat, clogs): turn into a light-grey template, keeping dark outlines"""
    L = M.lum01(a); al = a[..., 3] > 0
    lo = 0.12; med = np.median(L[al & (L > 0.2)])
    g = np.where(L < lo, L, 0.16 + (L - lo) / max(med - lo, 1e-3) * (0.78 - 0.16))
    g = np.clip(g, 0, 0.98) * 255
    out = a.copy(); out[..., 0] = g; out[..., 1] = g; out[..., 2] = g
    return out

# ------------------------------------------------------------------ fills
def fbm(seed, scales=((90, 1.0), (40, 0.5), (16, 0.25))):
    r = np.random.RandomState(seed); f = np.zeros((H, W), np.float32)
    for s, amp in scales:
        f += amp * ndi.gaussian_filter(r.rand(H, W).astype(np.float32), s, mode='wrap')
    f = (f - f.min()) / (f.max() - f.min() + 1e-6)
    return f

def ramp(f, stops):
    Ls = np.array([s[0] for s in stops], np.float32); cols = np.stack([h2c(s[1]) for s in stops])
    return np.stack([np.interp(f, Ls, cols[:, k]) for k in range(3)], -1)

def nebula(seed, stops, contrast=1.0):
    f = fbm(seed); f = np.clip((f - 0.5) * contrast + 0.5, 0, 1)
    return ramp(f, stops)

def stars(seed, n=240, rmin=0.6, rmax=1.6, sparkles=10, region=None, sparkle_size=(4, 7)):
    """returns alpha (H,W) of round star dots + 4-point sparkles"""
    r = np.random.RandomState(seed)
    im = Image.new('L', (W * SS, H * SS), 0); d = ImageDraw.Draw(im)
    for _ in range(n):
        x, y = r.rand() * W, r.rand() * H; rr = (rmin + (rmax - rmin) * r.rand() ** 2) * SS
        d.ellipse([x * SS - rr, y * SS - rr, x * SS + rr, y * SS + rr], fill=255)
    for _ in range(sparkles):
        x, y = r.rand() * W, r.rand() * H; s = (sparkle_size[0] + (sparkle_size[1] - sparkle_size[0]) * r.rand()) * SS; t = s * 0.22
        d.polygon([(x*SS, y*SS - s), (x*SS + t, y*SS - t), (x*SS + s, y*SS), (x*SS + t, y*SS + t), (x*SS, y*SS + s), (x*SS - t, y*SS + t), (x*SS - s, y*SS), (x*SS - t, y*SS - t)], fill=255)
    a = np.array(im.resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
    if region is not None: a = a * region
    return a

def checker(size, x0=0, y0=0):
    ys, xs = np.mgrid[0:H, 0:W]
    return (((xs - x0) // size + (ys - y0) // size) % 2).astype(np.float32)

def craters(seed, n, rmin, rmax):
    """lunar craters: returns (dark alpha, light rim alpha)"""
    r = np.random.RandomState(seed)
    dk = Image.new('L', (W * SS, H * SS), 0); lt = Image.new('L', (W * SS, H * SS), 0)
    dd = ImageDraw.Draw(dk); dl = ImageDraw.Draw(lt)
    for _ in range(n):
        x, y = r.rand() * W * SS, r.rand() * H * SS; rr = (rmin + (rmax - rmin) * r.rand()) * SS
        dl.ellipse([x - rr, y - rr + rr * 0.18, x + rr, y + rr + rr * 0.18], fill=255)
        dd.ellipse([x - rr, y - rr, x + rr, y + rr], fill=255)
    dk = np.array(dk.resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
    lt = np.array(lt.resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
    return dk, np.clip(lt - dk, 0, 1)

# ------------------------------------------------------------------ motifs (drawn supersampled with the game's dark outline)
class Canvas:
    def __init__(self):
        self.im = Image.new('RGBA', (W * SS, H * SS), (0, 0, 0, 0)); self.d = ImageDraw.Draw(self.im)
    def P(self, pts): return [(x * SS, y * SS) for x, y in pts]
    def ell(self, cx, cy, rx, ry, fill, ow=1.4):
        self.d.ellipse([(cx - rx) * SS, (cy - ry) * SS, (cx + rx) * SS, (cy + ry) * SS], fill=fill, outline=OUTLINE if ow else None, width=int(ow * SS) if ow else 0)
    def poly(self, pts, fill, ow=1.4):
        self.d.polygon(self.P(pts), fill=fill, outline=None)
        if ow: self.d.line(self.P(pts + [pts[0]]), fill=OUTLINE, width=int(ow * SS), joint='curve')
    def line(self, pts, col, w):
        self.d.line(self.P(pts), fill=col, width=max(1, int(w * SS)), joint='curve')
    def arr(self):
        a = np.array(self.im.resize((W, H), Image.LANCZOS)).astype(np.float32)
        return a[..., :3], a[..., 3] / 255

def rot(pts, cx, cy, ang):
    c, s = math.cos(ang), math.sin(ang)
    return [(cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c) for x, y in pts]

def alien_head(cv, cx, cy, s, skin=(132, 230, 70, 255), ow=1.4):
    pts = []
    for i in range(48):
        t = i / 48 * 2 * math.pi
        x = math.sin(t); y = -math.cos(t)
        wdt = 0.62 + 0.38 * (1 - y) / 2 if y > 0 else 1.0   # pointed chin
        wdt = (1 - (max(y, 0)) ** 1.6 * 0.72)
        pts.append((cx + x * s * 0.62 * wdt, cy + y * s * (0.62 if y < 0 else 0.78)))
    cv.poly(pts, skin, ow)
    for sx in (-1, 1):
        e = []
        for i in range(24):
            t = i / 24 * 2 * math.pi
            e.append((cx + sx * s * 0.25 + math.cos(t) * s * 0.21, cy + s * 0.08 + math.sin(t) * s * 0.11))
        e = rot(e, cx + sx * s * 0.25, cy + s * 0.08, sx * 0.55)
        cv.poly(e, (16, 14, 24, 255), 0)
        cv.ell(cx + sx * s * 0.20, cy + s * 0.04, s * 0.045, s * 0.035, (235, 255, 240, 255), 0)
    cv.line([(cx - s * 0.08, cy + s * 0.46), (cx + s * 0.08, cy + s * 0.46)], OUTLINE, max(0.8, ow * 0.8))

def planet(cv, cx, cy, r, body=(251, 146, 60, 255), band=(234, 88, 12, 255), ring=(250, 204, 21, 255), tilt=-0.35, ow=1.4):
    def ring_pts(rx, ry, a0, a1, n=30):
        return rot([(cx + math.cos(a0 + (a1 - a0) * i / n) * rx, cy + math.sin(a0 + (a1 - a0) * i / n) * ry) for i in range(n + 1)], cx, cy, tilt)
    back = ring_pts(r * 1.75, r * 0.45, math.pi, 2 * math.pi)
    cv.line(back, OUTLINE, r * 0.30 + ow * 2); cv.line(back, ring, r * 0.30)
    cv.ell(cx, cy, r, r, body, ow)
    # bands clipped to the disc
    m = Image.new('L', cv.im.size, 0); ImageDraw.Draw(m).ellipse([(cx - r) * SS, (cy - r) * SS, (cx + r) * SS, (cy + r) * SS], fill=255)
    b = Image.new('RGBA', cv.im.size, (0, 0, 0, 0)); bd = ImageDraw.Draw(b)
    for k, off in enumerate((-0.45, 0.1, 0.55)):
        p = rot([(cx - r * 1.2, cy + off * r), (cx + r * 1.2, cy + off * r)], cx, cy, tilt)
        bd.line([(x * SS, y * SS) for x, y in p], fill=band, width=int(r * (0.22 if k != 1 else 0.14) * SS))
    cv.im.paste(b, (0, 0), Image.fromarray(np.minimum(np.array(m), np.array(b)[..., 3])))
    cv.ell(cx, cy, r, r, None, ow)
    front = ring_pts(r * 1.75, r * 0.45, 0, math.pi)
    cv.line(front, OUTLINE, r * 0.30 + ow * 2); cv.line(front, ring, r * 0.30)

def rocket(cv, cx, cy, s, ang=0.0, body=(241, 245, 249, 255), nose=(239, 68, 68, 255), win=(56, 189, 248, 255), ow=1.4):
    R = lambda pts: rot(pts, cx, cy, ang)
    flame = [(cx - s * 0.13, cy + s * 0.42), (cx, cy + s * 0.95), (cx + s * 0.13, cy + s * 0.42)]
    cv.poly(R(flame), (251, 146, 60, 255), ow * 0.8)
    cv.poly(R([(cx - s * 0.07, cy + s * 0.42), (cx, cy + s * 0.72), (cx + s * 0.07, cy + s * 0.42)]), (253, 224, 71, 255), 0)
    for sx in (-1, 1):
        cv.poly(R([(cx + sx * s * 0.16, cy + s * 0.12), (cx + sx * s * 0.36, cy + s * 0.48), (cx + sx * s * 0.14, cy + s * 0.42)]), nose, ow)
    bodyp = []
    for i in range(21):
        t = i / 20; y = cy - s * 0.38 + t * s * 0.84; w = s * 0.18 * math.sin(min(1, 0.25 + t) * math.pi / 1.25 + 0.0)
        bodyp.append((cx + max(w, s * 0.10), y))
    bodyp = [(cx, cy - s * 0.62)] + bodyp + [(2 * cx - x, y) for x, y in reversed(bodyp)]
    cv.poly(R(bodyp), body, ow)
    cv.poly(R([(cx, cy - s * 0.62), (cx + s * 0.13, cy - s * 0.33), (cx - s * 0.13, cy - s * 0.33)]), nose, ow)
    wc = R([(cx, cy - s * 0.08)])[0]
    cv.ell(wc[0], wc[1], s * 0.095, s * 0.095, win, ow)

def ufo(cv, cx, cy, s, hull=(203, 213, 225, 255), dome=(103, 232, 249, 210), lights=(250, 204, 21, 255), beam=True, ow=1.4):
    if beam:
        cv.d.polygon(cv.P([(cx - s * 0.18, cy + s * 0.12), (cx + s * 0.18, cy + s * 0.12), (cx + s * 0.42, cy + s * 0.85), (cx - s * 0.42, cy + s * 0.85)]), fill=(190, 255, 120, 110))
    cv.ell(cx, cy - s * 0.10, s * 0.24, s * 0.22, dome, ow)
    cv.ell(cx, cy + s * 0.04, s * 0.58, s * 0.17, hull, ow)
    cv.ell(cx, cy + s * 0.02, s * 0.36, s * 0.06, (148, 163, 184, 255), 0)
    for k in (-2, -1, 0, 1, 2):
        cv.ell(cx + k * s * 0.19, cy + s * 0.10, s * 0.035, s * 0.03, lights, 0)

def comet(cv, cx, cy, r, ang=2.4, length=5.0, head=(254, 249, 195, 255), tail=((250, 204, 21), (251, 146, 60), (236, 72, 153)), ow=1.2):
    dx, dy = math.cos(ang), math.sin(ang); px, py = -dy, dx
    for k, (col, wf) in enumerate(zip(tail, (1.0, 0.72, 0.45))):
        L = r * length * (1 - 0.18 * k)
        pts = [(cx + px * r * wf, cy + py * r * wf), (cx + dx * L, cy + dy * L), (cx - px * r * wf, cy - py * r * wf)]
        cv.poly(pts, col + (255,), ow if k == 0 else 0)
    cv.ell(cx, cy, r, r, head, ow)

def star5(cv, cx, cy, r, fill=(250, 204, 21, 255), ow=1.2, ang=0.0):
    pts = []
    for i in range(10):
        rr = r if i % 2 == 0 else r * 0.45; t = ang - math.pi / 2 + i * math.pi / 5
        pts.append((cx + math.cos(t) * rr, cy + math.sin(t) * rr))
    cv.poly(pts, fill, ow)

def crescent(cv, cx, cy, r, fill=(254, 240, 138, 255), bg_cut=None, ow=1.2):
    pts = []
    for i in range(40):
        t = -math.pi / 2 + i / 39 * math.pi
        pts.append((cx + math.cos(t) * r, cy + math.sin(t) * r))
    for i in range(40):
        t = math.pi / 2 - i / 39 * math.pi
        pts.append((cx + r * 0.35 + math.cos(t) * r * 0.62 - r * 0.62 + r * 0.35, cy + math.sin(t) * r * 0.86))
    pts = rot(pts, cx, cy, 0.5)
    cv.poly(pts, fill, ow)

def motif_pattern(cv, region=None, opacity=1.0, shade=True):
    rgb, a = cv.arr()
    if region is not None: a = a * region
    return dict(alpha=a, color=rgb, opacity=opacity, shade=shade)

def panel_mask(a, kind):
    """windbreaker: the orange front panels = the template's bright highlight zones, eroded off the seams"""
    L = M.lum01(a)
    hi = (M.smoothstep(0.86 - 0.03, 0.86 + 0.03, ndi.gaussian_filter(L, 0.8)) * (a[..., 3] > 0)) > 0.5
    hi = ndi.binary_erosion(hi, iterations=2).astype(np.float32)
    return ndi.gaussian_filter(hi, 0.6)

def body_box(a, fx, fy):
    x0, y0, x1, y1 = bbox(a); return x0 + fx * (x1 - x0), y0 + fy * (y1 - y0)

def torso_center(a):
    # chest centre: middle columns of the torso around 30% height
    x0, y0, x1, y1 = bbox(a); return (x0 + x1) / 2, y0 + 0.36 * (y1 - y0)

# ------------------------------------------------------------------ the line
NEB_PURPLE = [(0.0, '#120A2A'), (0.35, '#2E1065'), (0.55, '#6D28D9'), (0.72, '#C026D3'), (0.86, '#22D3EE'), (1.0, '#E0F2FE')]
NEB_TEAL   = [(0.0, '#04121F'), (0.40, '#0C2C4A'), (0.60, '#0E7490'), (0.78, '#7C3AED'), (0.92, '#F472B6'), (1.0, '#FDF2F8')]
NEB_SUNSET = [(0.0, '#1A0B2E'), (0.40, '#4C1D95'), (0.62, '#BE185D'), (0.80, '#F97316'), (1.0, '#FDE68A')]

def items():
    I = []
    # ---------- TOPS
    def nebula_hoodie(a, g):
        neb = nebula(101, NEB_PURPLE, 1.25)
        return dict(mid='#2E1065', patterns=[dict(alpha=np.ones((H, W), np.float32), color=neb, opacity=1.0),
                    dict(alpha=stars(11, 260, 0.5, 1.5, 14), color=h2c('#F8FAFC'), opacity=0.95, shade=False)],
                    trims=[dict(mask=bottom_band(a, 15), color='#1E1B4B')])
    I.append(('top', 'cosmic_nebula_hoodie', 'pullover_hoodie', 'Nebula Drift Hoodie', 'Nebula / galaxy', '#2E1065', nebula_hoodie))

    def starfield_zip(a, g):
        cv = Canvas(); r = np.random.RandomState(5)
        x0, y0, x1, y1 = bbox(a); cx = (x0 + x1) / 2
        # a constellation (Big Dipper-ish) on the left chest panel, offset from the zip
        pts = [(cx - 82, y0 + 92), (cx - 62, y0 + 84), (cx - 46, y0 + 96), (cx - 32, y0 + 110), (cx - 30, y0 + 134), (cx - 54, y0 + 140), (cx - 56, y0 + 116)]
        cv.line(pts[:5] + [pts[5], pts[6], pts[3]], (148, 197, 255, 255), 1.3)
        for p in pts: star5(cv, p[0], p[1], 5.2, (254, 240, 138, 255), 0.9)
        return dict(mid='#0B1437', hi='#0B1437', hi_center='#5B21B6', center_x=70,
                    patterns=[dict(alpha=stars(23, 300, 0.5, 1.4, 12), color=h2c('#E0E7FF'), opacity=0.95, shade=False),
                              motif_pattern(cv)],
                    trims=[dict(mask=bottom_band(a, 15), color='#FACC15')])
    I.append(('top', 'cosmic_starfield_zip', 'zip_hoodie', 'Constellation Zip Hoodie', 'Starfield + constellation', '#0B1437', starfield_zip))

    def rocket_varsity(a, g):
        cv = Canvas(); x0, y0, x1, y1 = bbox(a); cx = (x0 + x1) / 2
        px, py = (cx - 46, y0 + 112) if g == 'm' else (cx - 42, y0 + 112)
        cv.ell(px, py, 23, 23, (250, 204, 21, 255), 1.4)
        cv.ell(px, py, 19.5, 19.5, (30, 27, 75, 255), 0)
        rocket(cv, px - 1.5, py + 1.5, 27.5, 0.6, ow=1.2)
        sl = M.colorize(a, dict(mid='#000000', hi='#FFFFFF', hi_thr=0.86))[0][..., 0] / 255  # hi zones = sleeves/trim mask
        sl = np.clip((sl - 0.3) * 3, 0, 1) * (1 - box_region(a, 0.36, 0, 0.64, 1))
        neb = nebula(77, NEB_PURPLE, 1.2)
        return dict(mid='#0F172A', hi='#4C1D95', hi_center='#F8FAFC', hi_thr=0.86, center_x=70,
                    patterns=[dict(alpha=sl, color=neb, opacity=1.0),
                              dict(alpha=stars(31, 260, 0.5, 1.3, 8) * sl, color=h2c('#FDF4FF'), opacity=0.95, shade=False),
                              motif_pattern(cv)])
    I.append(('top', 'cosmic_rocket_varsity', 'varsity', 'Rocket Club Varsity', 'Rockets (chest patch) + starry sleeves', '#0F172A', rocket_varsity))

    def supernova_flannel(a, g):
        if g == 'f':
            return dict(ramp=[(0.0, '#05030A'), (0.40, '#120A24'), (0.62, '#4C1D95'), (0.78, '#7C3AED'), (0.89, '#0891B2'), (0.96, '#67E8F9'), (1.0, '#ECFEFF')],
                    patterns=[dict(alpha=stars(41, 160, 0.5, 1.2, 8), color=h2c('#FDF4FF'), opacity=0.85, shade=False)])
        return dict(ramp=[(0.0, '#05030A'), (0.36, '#120A24'), (0.55, '#4C1D95'), (0.70, '#7C3AED'), (0.82, '#0891B2'), (0.92, '#67E8F9'), (1.0, '#ECFEFF')],
                    patterns=[dict(alpha=stars(41, 160, 0.5, 1.2, 8), color=h2c('#FDF4FF'), opacity=0.85, shade=False)])
    I.append(('top', 'cosmic_supernova_flannel', 'flannel', 'Supernova Flannel', 'Galaxy plaid + stars', '#4C1D95', supernova_flannel))

    def comet_windbreaker(a, g):
        cv = Canvas(); x0, y0, x1, y1 = bbox(a); cx = (x0 + x1) / 2
        ang = -0.95   # tail sweeps up and to the right
        if g == 'm':
            comet(cv, cx - 38, y0 + 162, 7.0, ang, 3.8, ow=1.0)    # left orange panel
            comet(cv, cx + 29, y0 + 172, 7.0, ang, 3.8, ow=1.0)    # right orange panel
        else:
            comet(cv, cx - 35, y0 + 166, 6.5, ang, 3.6, ow=1.0)
            comet(cv, cx + 27, y0 + 174, 6.5, ang, 3.6, ow=1.0)
        orange = panel_mask(a, 'orange')
        return dict(mid='#111827', hi='#F97316', hi_thr=0.86,
                    patterns=[dict(alpha=stars(51, 140, 0.5, 1.2, 5) * (a[..., 3] > 0), color=h2c('#FEF3C7'), opacity=0.85, shade=False),
                              motif_pattern(cv, region=orange)])
    I.append(('top', 'cosmic_comet_windbreaker', 'windbreaker', 'Comet Trail Windbreaker', 'Comets', '#111827', comet_windbreaker))

    def orbit_jersey(a, g):
        cv = Canvas(); x0, y0, x1, y1 = bbox(a); cx = (x0 + x1) / 2
        planet(cv, cx + 6, y0 + 168, 24, (167, 139, 250, 255), (109, 40, 217, 255), (34, 211, 238, 255))
        star5(cv, cx - 50, y0 + 150, 6, (250, 204, 21, 255), 1.0)
        star5(cv, cx + 52, y0 + 206, 5, (250, 204, 21, 255), 1.0)
        return dict(mid='#172554', hi='#22D3EE', hi_thr=0.88,
                    patterns=[dict(alpha=stars(61, 120, 0.5, 1.1, 0), color=h2c('#E0F2FE'), opacity=0.8, shade=False), motif_pattern(cv)])
    I.append(('top', 'cosmic_orbit_jersey', 'jersey', 'Ringed Planet Jersey', 'Planets', '#172554', orbit_jersey))

    def alien_tee(a, g):
        cv = Canvas(); x0, y0, x1, y1 = bbox(a); cx = (x0 + x1) / 2
        alien_head(cv, cx, y0 + 138, 56, ow=2.0)
        for (dx, dy, rr) in ((-56, 92, 4.5), (52, 98, 5), (-48, 196, 4), (56, 186, 4.5)):
            star5(cv, cx + dx, y0 + dy, rr, (190, 242, 100, 255), 0.9)
        return dict(mid='#18181B', patterns=[motif_pattern(cv)],
                    trims=[dict(mask=bottom_band(a, 9) * box_region(a, 0, 0, 1, 0.5), color='#84CC16')])
    I.append(('top', 'cosmic_alien_tee', 'tee', 'Little Green Visitor Tee', 'Alien head', '#18181B', alien_tee))

    # ---------- BOTTOMS
    def galaxy_jeans(a, g):
        neb = nebula(201, NEB_TEAL, 1.15)
        return dict(mid='#1E3A8A', patterns=[dict(alpha=np.ones((H, W), np.float32), color=neb, opacity=0.85),
                    dict(alpha=stars(13, 220, 0.5, 1.3, 8), color=h2c('#F0F9FF'), opacity=0.9, shade=False)])
    I.append(('bot', 'cosmic_galaxy_jeans', 'jeans', 'Galaxy Wash Jeans', 'Galaxy / nebula wash', None, galaxy_jeans))

    def moon_cargo(a, g):
        cv = Canvas(); r = np.random.RandomState(17); x0, y0, x1, y1 = bbox(a)
        for _ in range(44):
            x = x0 + r.rand() * (x1 - x0); y = y0 + r.rand() * (y1 - y0); rr = 3 + r.rand() ** 2 * 7
            cv.ell(x + rr * 0.15, y + rr * 0.15, rr, rr, (241, 245, 249, 255), 0)
            cv.ell(x, y, rr, rr, (100, 116, 139, 255), 0)
            cv.ell(x - rr * 0.12, y - rr * 0.12, rr * 0.78, rr * 0.78, (148, 163, 184, 255), 0)
        return dict(mid='#B6C0CE', patterns=[motif_pattern(cv, opacity=0.9)])
    I.append(('bot', 'cosmic_moon_cargo', 'cargo', 'Moon Crater Cargo Pants', 'Moon / craters', None, moon_cargo))

    def rocket_joggers(a, g):
        bx0, by0, bx1, by1 = bbox(a)
        s1 = side_stripes(a, 6, 6, by0 + 18, by1 - 16)
        st = stars(71, 0, sparkles=0)
        cv = Canvas(); al = a[..., 3] > 40
        for y in range(by0 + 40, by1 - 30, 34):
            xs = np.where(al[y])[0]
            if len(xs) == 0: continue
            for xe in (xs.min() + 9, xs.max() - 9):
                star5(cv, xe, y, 6.0, (250, 204, 21, 255), 0.9)
        return dict(mid='#0F0F1A', patterns=[dict(alpha=ndi.gaussian_filter(s1, 0.5), color=h2c('#6D28D9'), opacity=1.0), motif_pattern(cv)])
    I.append(('bot', 'cosmic_star_joggers', 'joggers', 'Shooting Star Joggers', 'Star stripe', None, rocket_joggers))

    def ufo_shorts(a, g):
        cv = Canvas(); x0, y0, x1, y1 = bbox(a)
        r = np.random.RandomState(9)
        for k, (fx, fy) in enumerate(((0.26, 0.36), (0.74, 0.40), (0.30, 0.78), (0.76, 0.82))):
            ufo(cv, x0 + fx * (x1 - x0), y0 + fy * (y1 - y0), 34, beam=(k % 3 == 0), ow=1.3)
        return dict(mid='#0F766E', patterns=[dict(alpha=stars(81, 60, 0.5, 1.1, 0), color=h2c('#CCFBF1'), opacity=0.8, shade=False), motif_pattern(cv)])
    I.append(('bot', 'cosmic_ufo_shorts', 'shorts', 'UFO Sighting Shorts', 'UFOs', None, ufo_shorts))

    def starlight_skirt(a, g):
        neb = nebula(301, NEB_PURPLE, 1.2)
        return dict(mid='#2E1065', patterns=[dict(alpha=np.ones((H, W), np.float32), color=neb, opacity=0.9),
                    dict(alpha=stars(19, 200, 0.5, 1.3, 9), color=h2c('#FAF5FF'), opacity=0.95, shade=False)])
    I.append(('bot', 'cosmic_starlight_skirt', 'skirt_leggings', 'Starlight Skirt Leggings', 'Galaxy + stars', None, starlight_skirt))

    # ---------- SHOES
    def stardust_sneakers(a, g):
        return dict(mid='#1E1B4B', hi='#F8FAFC', hi_thr=0.90,
                    patterns=[dict(alpha=stars(91, 90, 0.5, 1.1, 0), color=h2c('#FDE68A'), opacity=0.95, shade=False)])
    I.append(('shoe', 'cosmic_stardust_sneakers', 'sneakers', 'Stardust Sneakers', 'Stars', None, stardust_sneakers))

    def nebula_hightops(a, g):
        neb = nebula(401, NEB_SUNSET, 1.3)
        return dict(mid='#4C1D95', patterns=[dict(alpha=np.ones((H, W), np.float32), color=neb, opacity=0.95),
                    dict(alpha=stars(29, 120, 0.5, 1.0, 0), color=h2c('#FFFFFF'), opacity=0.9, shade=False)])
    I.append(('shoe', 'cosmic_nebula_hightops', 'hightops', 'Nebula High-Tops', 'Nebula', None, nebula_hightops))

    def moonwalk_boots(a, g):
        x0, y0, x1, y1 = bbox(a)
        return dict(mid='#E2E8F0', hi='#F8FAFC', hi_thr=0.92,
                    trims=[dict(mask=bottom_band(a, 8), color='#F97316')])
    I.append(('shoe', 'cosmic_moonwalk_boots', 'boots', 'Moonwalk Boots', 'Astronaut / moon boots', None, moonwalk_boots))

    def alien_slipons(a, g):
        return dict(mid='#16A34A', patterns=[dict(alpha=checker(7) * 0.0 + checker(7), color=h2c('#0B0B12'), opacity=0.9)])
    I.append(('shoe', 'cosmic_alien_slipons', 'slipons', 'Area Checker Slip-Ons', 'Alien green checker', None, alien_slipons))

    # ---------- HATS (one layer shared by both bodies)
    def ufo_snapback(a, g):
        cv = Canvas(); x0, y0, x1, y1 = bbox(a); cx = (x0 + x1) / 2
        ufo(cv, cx, y0 + 30, 26, beam=False, ow=1.1)
        return dict(mid='#0B0B12', patterns=[dict(alpha=stars(33, 120, 0.5, 1.0, 0), color=h2c('#E0E7FF'), opacity=0.85, shade=False), motif_pattern(cv)])
    I.append(('hat', 'cosmic_ufo_snapback', 'cap_fwd', 'UFO Snapback', 'UFO patch', None, ufo_snapback))

    def planet_backcap(a, g):
        cv = Canvas(); x0, y0, x1, y1 = bbox(a); cx = (x0 + x1) / 2
        planet(cv, cx, y0 + 13, 7.5, (251, 146, 60, 255), (234, 88, 12, 255), (253, 224, 71, 255), tilt=-0.15, ow=0.9)
        star5(cv, cx - 26, y0 + 34, 3.6, (253, 224, 71, 255), 0.7); star5(cv, cx + 27, y0 + 30, 3.0, (253, 224, 71, 255), 0.7)
        return dict(mid='#4C1D95', patterns=[motif_pattern(cv)])
    I.append(('hat', 'cosmic_planet_backcap', 'cap_back', 'Saturn Backwards Cap', 'Planet', None, planet_backcap))

    def shooting_beanie(a, g):
        cv = Canvas(); x0, y0, x1, y1 = bbox(a); cx = (x0 + x1) / 2
        comet(cv, cx - 20, y0 + 34, 8.5, -0.62, 5.2, head=(255, 255, 255, 255),
              tail=((253, 224, 71), (34, 211, 238), (125, 211, 252)), ow=1.3)
        star5(cv, cx + 22, y0 + 20, 8.0, (253, 224, 71, 255), 1.2)
        star5(cv, cx + 30, y0 + 42, 5.5, (255, 255, 255, 255), 1.0)
        star5(cv, cx - 34, y0 + 16, 4.5, (253, 224, 71, 255), 0.9)
        return dict(mid='#0B1437', patterns=[motif_pattern(cv)],
                    trims=[dict(mask=bottom_band(a, 26), color='#FACC15')])
    I.append(('hat', 'cosmic_comet_beanie', 'beanie', 'Shooting Star Beanie', 'Shooting star / comet', None, shooting_beanie))

    def galaxy_fieldhat(a, g):
        neb = nebula(501, NEB_TEAL, 1.3)
        return dict(mid='#0C2C4A', patterns=[dict(alpha=np.ones((H, W), np.float32), color=neb, opacity=0.95),
                    dict(alpha=stars(39, 160, 0.5, 1.0, 0), color=h2c('#FFFFFF'), opacity=0.9, shade=False)])
    I.append(('hat', 'cosmic_galaxy_fieldhat', 'bush', 'Galaxy Field Hat', 'Galaxy', None, galaxy_fieldhat))
    return I

EXTRA = []  # baked-colour event shapes, re-templated
def extras():
    E = []
    def crescent_bucket(a, g):
        cv = Canvas(); x0, y0, x1, y1 = bbox(a); cx = (x0 + x1) / 2
        crescent(cv, cx - 6, y0 + 34, 13, ow=1.0)
        star5(cv, cx + 16, y0 + 26, 4, (254, 240, 138, 255), 0.8)
        return dict(mid='#1E1B4B', patterns=[dict(alpha=stars(43, 120, 0.5, 1.0, 0), color=h2c('#E0E7FF'), opacity=0.85, shade=False), motif_pattern(cv)])
    E.append(('hat', 'cosmic_moon_bucket', 'nwc_bucket', 'Crescent Moon Bucket Hat', 'Moon + stars', None, crescent_bucket))
    def alien_clogs(a, g):
        return dict(mid='#4ADE80', patterns=[dict(alpha=stars(47, 50, 0.6, 1.2, 0), color=h2c('#14532D'), opacity=0.9, shade=False)])
    E.append(('shoe', 'cosmic_alien_clogs', 'crocs', 'Glow Alien Clogs', 'Alien glow green', None, alien_clogs))
    return E

def src(slot, base, g):
    return {'top': 'top_%s_%s' % (g, base), 'bot': 'bot_%s_%s' % (g, base), 'shoe': 'shoe_%s_%s' % (g, base), 'hat': 'hat_' + base}[slot]

def bodies(slot, base):
    if slot == 'hat': return ['m']
    if base == 'skirt_leggings': return ['f']
    if base == 'crocs': return ['m']
    return ['m', 'f']

def build_all(only=None):
    done = []
    for spec_t in items() + extras():
        slot, iid, base, label, theme, hood, fn = spec_t
        if only and iid not in only: continue
        for g in bodies(slot, base):
            a = load(src(slot, base, g))
            if base in ('nwc_bucket', 'crocs'): a = pseudo_template(a)
            res = M.apply(a, fn(a, g))
            res[..., 3] = load(src(slot, base, g))[..., 3].astype(np.uint8)  # alpha is the template's, untouched
            name = src(slot, iid, g)
            Image.fromarray(res, 'RGBA').save(os.path.join(OUT, name + '.webp'), 'WEBP', lossless=True, quality=100, method=6)
            done.append(name)
    return done

if __name__ == '__main__':
    only = None
    if '--only' in sys.argv: only = set(sys.argv[sys.argv.index('--only') + 1].split(','))
    os.makedirs(OUT, exist_ok=True)
    for n in build_all(only): print('wrote', n)
