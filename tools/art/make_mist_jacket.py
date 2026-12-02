# The Mist's cosmetic: recolour the Carbon Freestyle Jacket's cyan trim to Mist purple (all 5 views, both bodies).
import colorsys, os
import numpy as np
from PIL import Image
ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'game-web', 'img', 'player')
JOBS = [(os.path.join(ROOT, sub, f'top_{g}_leader_carbon.webp'), os.path.join(ROOT, sub, f'top_{g}_leader_mist.webp'))
        for sub in ['', 'front34', 'side', 'back34', 'back'] for g in 'mf']
ICONS = os.path.join(ROOT, '..', 'items', 'clothing')
JOBS.append((os.path.join(ICONS, 'top_leader_carbon.webp'), os.path.join(ICONS, 'top_leader_mist.webp')))   # wardrobe / reward icon
for src, dst in JOBS:
    if True:
        if not os.path.exists(src): continue
        im = Image.open(src).convert('RGBA'); a = np.asarray(im).astype(np.float32) / 255
        rgb = a[..., :3]; mx = rgb.max(-1); mn = rgb.min(-1); sat = (mx - mn) / np.maximum(mx, 1e-6)
        hsv = np.asarray(im.convert('RGB').convert('HSV')).astype(np.float32)
        h = hsv[..., 0] * 360 / 255
        trim = (sat > 0.25) & (h > 150) & (h < 230)
        hsv[..., 0] = np.where(trim, ((h + 92) % 360) * 255 / 360, hsv[..., 0])
        out = Image.fromarray(hsv.astype(np.uint8), 'HSV').convert('RGB')
        # body panels: nudge the charcoal a touch toward smoky violet
        o = np.asarray(out).astype(np.float32)
        dark = (~trim)[..., None]
        o = np.where(dark, o * np.array([1.0, 0.96, 1.08]), o).clip(0, 255)
        res = Image.fromarray(o.astype(np.uint8), 'RGB'); res.putalpha(im.getchannel('A'))
        res.save(dst, 'WEBP', quality=90, method=6); print(dst)
