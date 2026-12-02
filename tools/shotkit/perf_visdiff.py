# t488: pixel-diff before vs after scenes (best-matching frame pair), writes diff images.
import glob, os, sys
import numpy as np
from PIL import Image
D = '/workspace/fpv-gps-game/dex/t488'
scenes = sorted({os.path.basename(f)[len('before_'):].rsplit('_', 1)[0] for f in glob.glob(D + '/before_*_[0-9].png')})
for sc in scenes:
    B = sorted(glob.glob(f'{D}/before_{sc}_[0-9].png')); A = sorted(glob.glob(f'{D}/after_{sc}_[0-9].png'))
    best = None
    for fb in B:
        ib = np.asarray(Image.open(fb).convert('RGB')).astype(int)
        for fa in A:
            ia = np.asarray(Image.open(fa).convert('RGB')).astype(int)
            if ib.shape != ia.shape: continue
            d = np.abs(ib - ia).max(axis=2)
            n = int((d > 8).sum())
            if best is None or n < best[0]: best = (n, fb, fa, d)
    n, fb, fa, d = best
    tot = d.size
    ys, xs = np.nonzero(d > 8)
    box = (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())) if n else None
    Image.fromarray(((d > 8) * 255).astype('uint8')).save(f'{D}/diff_{sc}.png')
    print(f'{sc:20} differing px={n} ({100*n/tot:.3f}%) bbox={box} pair={os.path.basename(fb)} vs {os.path.basename(fa)}')
