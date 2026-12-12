#!/usr/bin/env python3
"""Shorts hem fix: the body layer has a baked-in thigh/boxer region that ends in a curved dark hem outline.
The shorts art ended above that outline, so a band of (tinted) skin showed under the hem.
This extends each shorts layer's fabric down to the body's hem outline, per column.
usage: fix_shorts_hem.py <img/player dir> [--dry]"""
import sys, os
from PIL import Image
import numpy as np

root = sys.argv[1]
ANGLES = ['', 'front34', 'side', 'back34', 'back']
DARK = 105

def lum(a):
    return 0.299*a[...,0] + 0.587*a[...,1] + 0.114*a[...,2]

def fix(angle, g):
    p = (angle + '/' if angle else '')
    sp = os.path.join(root, p + f'bot_{g}_shorts.webp')
    bp = os.path.join(root, p + f'body_{g}.webp')
    S = np.array(Image.open(sp).convert('RGBA')).astype(np.int32)
    B = np.array(Image.open(bp).convert('RGBA')).astype(np.int32)
    H, W = S.shape[:2]
    scale = H / 800.0
    maxgap = int(round(46 * scale))
    BL = lum(B)
    out = S.copy()
    filled = 0
    for x in range(W):
        col = S[:, x, 3]
        solid = np.where(col >= 250)[0]
        if len(solid) == 0:
            continue
        ys = solid.max()
        # skip columns whose bottom is a vertical outline (dark fabric pixel)
        ref_rows = [ys - 6, ys - 5, ys - 4]
        ref = np.mean([S[r, x, :3] for r in ref_rows], axis=0)
        # (dark columns are outline pixels, e.g. a pocket seam: they just continue down to the hem)
        # body hem outline: first dark body px at/after ys-2
        yh = None
        for y in range(ys - 2, min(H, ys + maxgap + 2)):
            if B[y, x, 3] > 128 and BL[y, x] < DARK:
                yh = y
                break
        if yh is None:
            continue
        # need skin (opaque, light) body pixels just under the shorts edge, i.e. a real visible gap
        if yh - ys < 1:
            continue
        if B[ys + 1, x, 3] < 128:
            continue
        for y in range(ys - 2, yh):
            if B[y, x, 3] > 0 or y <= ys:
                out[y, x, :3] = np.round(ref)
                out[y, x, 3] = 255
        filled += (yh - ys)
    return sp, out.astype(np.uint8), filled

dry = '--dry' in sys.argv
for g in ['m', 'f']:
    for a in ANGLES:
        sp, out, filled = fix(a, g)
        print(g, a or 'front', 'filled px', filled)
        if not dry:
            Image.fromarray(out, 'RGBA').save(sp, 'WEBP', lossless=True, quality=100, method=6)
