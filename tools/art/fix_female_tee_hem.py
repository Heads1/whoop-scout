#!/usr/bin/env python3
"""Fix the blocky rectangle under the female t-shirt hem (pt737u).

Cause: every female tee-template layer (top_f_tee, top_f_merch_il_tee, top_f_merch_90_tee,
top_f_tee_xmastree; all angles) carries a flat-bottomed rectangular block of slightly darker
fabric BELOW the shirt's curved hem outline (and, on the front34 / side angles, below the
sleeve hem too). It reads as a darker rectangle band across the waist.

Fix: for each angle, find those blocks on the base female tee (their bottom row is a flat edge
with alpha ~180-190 and nothing below it), and in every column clear the pixels below the
hem/sleeve outline (keeping the outline and its anti-aliased lower edge). All female tee
variants share the same alpha channel, so the same pixels are cleared in each of them.

Usage: python3 tools/art/fix_female_tee_hem.py [--check]
  --check: only report whether any block is still present (exit 1 if so).
"""
import os, sys
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'game-web', 'img', 'player')
ANGLES = ['', 'front34', 'side', 'back34', 'back']
VARIANTS = ['top_f_tee', 'top_f_merch_il_tee', 'top_f_merch_90_tee', 'top_f_tee_xmastree']


def runs_of(mask):
    xs = np.where(mask)[0]
    out = []
    if len(xs) == 0:
        return out
    s = p = xs[0]
    for x in xs[1:]:
        if x != p + 1:
            out.append((int(s), int(p))); s = x
        p = x
    out.append((int(s), int(p)))
    return out


def find_blocks(a):
    al = a[..., 3]
    H = al.shape[0]
    blocks = []
    for y in range(H - 1):
        for (s, e) in runs_of((al[y] >= 172) & (al[y] <= 196)):
            if e - s + 1 >= 12 and al[y + 1, s + 2:e - 1].max() < 40:
                blocks.append((s, e, y))
    return blocks


def clear_below_outline(a, x0, x1, yb, ytop):
    lum = a[..., :3].mean(2)
    for x in range(x0, x1 + 1):
        y = yb
        while y > ytop and not (a[y, x, 3] > 200 and lum[y, x] < 100):
            y -= 1
        if y <= ytop:
            continue
        yend = y
        yy = y + 1
        while yy <= yb and a[yy, x, 3] > 60 and lum[yy, x] < 165:
            yend = yy; yy += 1
        a[yend + 1:yb + 2, x, 3] = 0
    return a


def main():
    check = '--check' in sys.argv
    bad = 0
    for ang in ANGLES:
        d = os.path.join(ROOT, ang)
        base = np.array(Image.open(os.path.join(d, 'top_f_tee.webp')).convert('RGBA')).astype(int)
        blocks = find_blocks(base)
        label = ang or 'front'
        if check:
            print(f'{label}: blocks={blocks}')
            bad += len(blocks)
            continue
        if not blocks:
            print(f'{label}: no block found (already fixed?)')
            continue
        fixed = base.copy()
        for (s, e, yb) in blocks:
            clear_below_outline(fixed, s - 1, e + 1, yb, yb - 40)
        cleared = (base[..., 3] > 0) & (fixed[..., 3] == 0)
        for v in VARIANTS:
            p = os.path.join(d, v + '.webp')
            if not os.path.exists(p):
                continue
            a = np.array(Image.open(p).convert('RGBA')).astype(int)
            a[cleared, 3] = 0
            Image.fromarray(a.astype('uint8'), 'RGBA').save(p, 'WEBP', lossless=True, quality=100, method=6)
        print(f'{label}: removed {len(blocks)} block(s) {blocks}, {int(cleared.sum())} px cleared per variant')
    if check:
        sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
