#!/usr/bin/env python3
"""Tuck the Field Boots collar under the long pants (front view). Squeezes each boot's outer side of the collar
inward, row by row, so it sits just inside the narrowest long pant leg (joggers, then jeans), and eases back to the
original shape below the cuff. The same mask is used for the original boots and the Moonwalk Boots."""
import sys, os
import numpy as np
from PIL import Image
P = '/workspace/cosmic-clothes-wt/game-web/img/player/'
F = '/workspace/cosmic-clothes/final/'
OUTD = '/workspace/cosmic-clothes/fixed-originals/'; os.makedirs(OUTD, exist_ok=True)

def load(p): return np.array(Image.open(p).convert('RGBA')).astype(np.float32)

def runs(row, thr=8):
    xs = np.where(row > thr)[0]
    if len(xs) == 0: return []
    out = []; s = xs[0]; p = xs[0]
    for x in xs[1:]:
        if x != p + 1: out.append((s, p)); s = x
        p = x
    out.append((s, p)); return out

def smooth(v, k=1.5):
    from scipy import ndimage as ndi
    return ndi.gaussian_filter1d(v.astype(np.float32), k, mode='nearest')

INSET = 2.0     # sit this far inside the pant edge
Y_FULL_END = 659
Y_EASE_END = 671

def targets(g):
    B = load(P + 'shoe_%s_boots.webp' % g)
    pants = [load(P + 'bot_%s_%s.webp' % (g, b)) for b in ('jeans', 'joggers')]
    H = B.shape[0]
    # per row: boot outer-left edge of left boot, outer-right edge of right boot; allowed = narrowest pant edge
    res = {}
    for y in range(630, 680):
        br = runs(B[y, :, 3])
        if len(br) < 2: continue
        bl, brr = br[0][0], br[-1][1]
        lefts, rights = [], []
        for pa in pants:
            pr = runs(pa[y, :, 3])
            if len(pr) >= 2:
                lefts.append(pr[0][0]); rights.append(pr[-1][1])
        if not lefts: continue
        res[y] = (bl, brr, max(lefts) + INSET, min(rights) - INSET)
    return B, res

def build_maps(g):
    B, res = targets(g)
    ys = sorted(res)
    tl = {}; tr = {}
    for y in ys:
        bl, brr, al, ar = res[y]
        w = 1.0 if y <= Y_FULL_END else max(0.0, (Y_EASE_END - y) / (Y_EASE_END - Y_FULL_END))
        w = w * w * (3 - 2 * w)
        tl[y] = bl + w * max(0.0, al - bl)
        tr[y] = brr - w * max(0.0, brr - ar)
    # smooth targets over rows
    y0, y1 = ys[0], min(ys[-1], Y_EASE_END)
    arr_l = np.array([tl.get(y, np.nan) for y in range(y0, y1 + 1)]); arr_r = np.array([tr.get(y, np.nan) for y in range(y0, y1 + 1)])
    for arr in (arr_l, arr_r):
        n = np.isnan(arr); arr[n] = np.interp(np.flatnonzero(n), np.flatnonzero(~n), arr[~n])
    arr_l = smooth(arr_l); arr_r = smooth(arr_r)
    return B, {y0 + i: (arr_l[i], arr_r[i]) for i in range(len(arr_l))}, res

def apply_fix(img, g, maps):
    out = img.copy()
    for y, (tl, tr) in maps.items():
        br = runs(img[y, :, 3])
        if len(br) < 2: continue
        (l0, l1), (r0, r1) = br[0], br[-1]
        # left boot: squeeze outer (left) side, keep inner edge l1 fixed
        if tl > l0 + 0.2:
            src_w = l1 - l0; dst_w = l1 - tl
            xs = np.arange(int(np.floor(tl)) - 1, l1 + 2)
            # destination x -> source x
            sx = l1 - (l1 - xs) * (src_w / dst_w)
            for c in range(4):
                vals = np.interp(sx, np.arange(img.shape[1]), img[y, :, c], left=0, right=0)
                out[y, xs, c] = vals
            # outside the new edge: clear
            out[y, max(0, l0 - 2):int(np.floor(tl)) - 1, :] = 0
        if tr < r1 - 0.2:
            src_w = r1 - r0; dst_w = tr - r0
            xs = np.arange(r0 - 1, int(np.ceil(tr)) + 2)
            sx = r0 + (xs - r0) * (src_w / dst_w)
            for c in range(4):
                vals = np.interp(sx, np.arange(img.shape[1]), img[y, :, c], left=0, right=0)
                out[y, xs, c] = vals
            out[y, int(np.ceil(tr)) + 2:min(img.shape[1], r1 + 3), :] = 0
    return np.clip(np.round(out), 0, 255).astype(np.uint8)

if __name__ == '__main__':
    for g in 'mf':
        B, maps, res = build_maps(g)
        for y in sorted(res):
            if y in maps: print(g, y, 'boot', res[y][0], res[y][1], 'allowed', round(res[y][2], 1), round(res[y][3], 1), '->', tuple(round(float(v), 1) for v in maps[y]))
        orig = apply_fix(B, g, maps)
        Image.fromarray(orig, 'RGBA').save(OUTD + 'shoe_%s_boots.webp' % g, 'WEBP', lossless=True, quality=100, method=6)
        MW = load(F + 'shoe_%s_cosmic_moonwalk_boots.webp' % g)
        moon = apply_fix(MW, g, maps)
        Image.fromarray(moon, 'RGBA').save(F + 'shoe_%s_cosmic_moonwalk_boots.webp' % g, 'WEBP', lossless=True, quality=100, method=6)
        print('saved', g)
