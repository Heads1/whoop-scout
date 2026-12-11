#!/usr/bin/env python3
# NWC-EVENT (REMOVE: one-off packer that built the event art from dex/nwc into game-web; the shipped webp files are the source of truth now)
"""Pack Northeast Whoop Champs art into game-web. Does not modify dex/nwc/art/clothes/shoe_crocs.png."""
from pathlib import Path
from PIL import Image, ImageDraw
import shutil, math, numpy as np

ROOT = Path('/workspace/fpv-gps-game-stick-time')
DEX = ROOT / 'dex/nwc'
WEB = ROOT / 'game-web'

def to_webp(im, dest, quality=85):
    dest.parent.mkdir(parents=True, exist_ok=True)
    im.convert('RGBA').save(dest, 'WEBP', quality=quality, method=3)

def copy_png_to_webp(src, dest, quality=85):
    to_webp(Image.open(src), dest, quality)

def save_and_alias(im, paths, quality=85):
    first = paths[0]
    to_webp(im, first, quality)
    data = first.read_bytes()
    for p in paths[1:]:
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(data)

# --- drones ---
DRONES = {'milliant': 26, 'propula': 16, 'surge': 29, 'bleedwing': 101}
SUFFIX = {'n': 'wb', 's': 'wbs', 'r': 'wbr', 'rs': 'wbrs'}
for name, num in DRONES.items():
    pad = f'{num:03d}'
    for raw, tag in SUFFIX.items():
        copy_png_to_webp(DEX / 'art/drones' / f'{name}-{raw}.png', WEB / 'img/mon' / f'{pad}-{tag}.webp')
    if num == 101:
        n = Image.open(DEX / 'art/drones/bleedwing-n.png')
        s = Image.open(DEX / 'art/drones/bleedwing-s.png')
        save_and_alias(n, [WEB / 'img/mon/101-m.webp', WEB / 'img/mon/101-f.webp'])
        save_and_alias(s, [WEB / 'img/mon/101-s.webp', WEB / 'img/mon/101-fs.webp'])
print('drones ok')

# --- clothing ---
src_dir = DEX / 'art/clothes'
player = WEB / 'img/player'
clothes = {
    'top_m_webleed_jersey.png': ['top_m_nwc_jersey.webp', 'top_f_nwc_jersey.webp'],
    'top_m_champs_tee.png': ['top_m_nwc_champs_tee.webp', 'top_f_nwc_champs_tee.webp'],  # overwritten by fabric split
    'shoe_crocs.png': ['shoe_m_crocs.webp', 'shoe_f_crocs.webp'],
    'hat_bucket_short.png': ['hat_nwc_bucket.webp'],
    'acc_mascot_shades.png': ['acc_nwc_shades.webp'],
    'acc_foam_finger.png': ['acc_foam_finger.webp'],
}
for src_name, dests in clothes.items():
    if src_name == 'top_m_champs_tee.png':
        continue
    im = Image.open(src_dir / src_name).convert('RGBA')
    paths = []
    for dest_name in dests:
        paths.append(player / dest_name)
        for ang in ['front34', 'side', 'back34', 'back']:
            paths.append(player / ang / dest_name)
    save_and_alias(im, paths)
print('clothes ok')

# Champs tee fabric + print split (vectorized)
tee = np.array(Image.open(src_dir / 'top_m_champs_tee.png').convert('RGBA'))
r, g, b, a = tee[:,:,0], tee[:,:,1], tee[:,:,2], tee[:,:,3]
luma = 0.2126 * r + 0.7152 * g + 0.0722 * b
is_print = ((b > r + 8) & (b > g + 4) & (luma < 90)) | (luma < 36)
is_print &= a >= 8
fabric = tee.copy(); fabric[is_print] = 0
print_im = tee.copy(); print_im[~is_print] = 0
fab_img = Image.fromarray(fabric, 'RGBA')
prn_img = Image.fromarray(print_im, 'RGBA')
fab_paths = []
for dest_name in ['top_m_nwc_champs_tee.webp', 'top_f_nwc_champs_tee.webp']:
    fab_paths.append(player / dest_name)
    for ang in ['front34', 'side', 'back34', 'back']:
        fab_paths.append(player / ang / dest_name)
save_and_alias(fab_img, fab_paths)
save_and_alias(prn_img, [player / 'top_m_nwc_champs_tee_print.webp', player / 'top_f_nwc_champs_tee_print.webp'])

items = WEB / 'img/items/clothing'
copy_png_to_webp(src_dir / 'top_m_champs_tee.png', items / 'top_nwc_champs_tee.webp')
copy_png_to_webp(src_dir / 'top_m_webleed_jersey.png', items / 'top_nwc_jersey.webp')
copy_png_to_webp(src_dir / 'shoe_crocs.png', items / 'shoe_crocs.webp')
copy_png_to_webp(src_dir / 'hat_bucket_short.png', items / 'hat_nwc_bucket.webp')
copy_png_to_webp(src_dir / 'acc_mascot_shades.png', items / 'eyewear_nwc_shades.webp')
copy_png_to_webp(src_dir / 'acc_foam_finger.png', items / 'acc_foamFinger.webp')
print('tee split ok')

# red gym pin — vectorized hue pull to red
gym = Image.open(WEB / 'img/locations/gym.webp').convert('RGBA')
arr = np.array(gym)
rgb, alpha = arr[:,:,:3], arr[:,:,3]
hsv = np.array(Image.fromarray(rgb, 'RGB').convert('HSV'))
h, s, v = hsv[:,:,0], hsv[:,:,1], hsv[:,:,2]
mask = s > 20
h = h.copy(); s2 = s.copy()
h[mask] = (h[mask] * 0.08).astype(np.uint8)
s2[mask] = np.clip(s[mask].astype(np.int16) * 1.15 + 20, 0, 255).astype(np.uint8)
red_rgb = np.array(Image.fromarray(np.dstack([h, s2, v]), 'HSV').convert('RGB'))
red = Image.fromarray(np.dstack([red_rgb, alpha]), 'RGBA')
pad = Image.new('RGBA', (gym.width, int(gym.height * 1.08)), (0, 0, 0, 0))
pad.paste(red, (0, 0), red)
to_webp(pad, WEB / 'img/locations/gym_nwc.webp', 90)
shop_src = WEB / 'img/locations/merch.webp'
if not shop_src.exists():
    shop_src = WEB / 'img/locations/shop.webp'
to_webp(Image.open(shop_src), WEB / 'img/locations/nwcshop.webp', 90)
print('pins ok')

# WeBleedMan poses
poses = {
    'idle': 'pose-idle-01.png', 'shout': 'pose-shout-01.png', 'punch': 'pose-punch-01.png',
    'flinch': 'pose-flinch-01.png', 'ko': 'pose-koGround-01.png', 'kick': 'pose-frontKick-01.png',
}
wm = WEB / 'img/nwc'
for key, fn in poses.items():
    copy_png_to_webp(DEX / 'sprites' / fn, wm / f'webleedman-{key}.webp', 88)
idle = Image.open(DEX / 'sprites/pose-idle-01.png').convert('RGBA')
bbox = idle.getbbox()
cropped = idle.crop(bbox)
full = Image.new('RGBA', (512, 768), (0, 0, 0, 0))
scale = min(512 / cropped.width, 768 / cropped.height)
nw, nh = int(cropped.width * scale), int(cropped.height * scale)
resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
full.paste(resized, ((512 - nw) // 2, 768 - nh), resized)
to_webp(full, wm / 'webleedman-full.webp', 88)
bust = Image.new('RGBA', (256, 256), (0, 0, 0, 0))
head = cropped.crop((0, 0, cropped.width, int(cropped.height * 0.52)))
hs = min(240 / head.width, 240 / head.height)
hw, hh = int(head.width * hs), int(head.height * hs)
hr = head.resize((hw, hh), Image.Resampling.LANCZOS)
bust.paste(hr, ((256 - hw) // 2, 256 - hh - 4), hr)
to_webp(bust, wm / 'webleedman-bust.webp', 88)

# blood-drop badge
drop = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
d = ImageDraw.Draw(drop)
cx, cy, rad = 32, 38, 16
d.ellipse((cx - rad, cy - rad + 2, cx + rad, cy + rad + 2), fill=(185, 18, 27, 255), outline=(80, 8, 12, 255))
d.polygon([(cx, 6), (cx - rad + 1, cy - 4), (cx + rad - 1, cy - 4)], fill=(185, 18, 27, 255))
d.ellipse((cx - 8, cy - 6, cx - 1, cy + 4), fill=(255, 255, 255, 90))
to_webp(drop, WEB / 'img/nwc/badge-blood.webp', 95)
badge = Image.new('RGBA', (128, 128), (0, 0, 0, 0))
bd = ImageDraw.Draw(badge)
bd.ellipse((6, 6, 122, 122), fill=(127, 16, 22, 255), outline=(250, 204, 21, 255), width=6)
bd.ellipse((18, 18, 110, 110), outline=(248, 250, 252, 255), width=3)
bd.ellipse((44, 58, 84, 102), fill=(248, 250, 252, 255))
bd.polygon([(64, 28), (44, 72), (84, 72)], fill=(248, 250, 252, 255))
to_webp(badge, WEB / 'img/nwc/badge-event.webp', 95)

hall = DEX / 'bg/webleed-hall.webp'
if hall.exists():
    bg = Image.open(hall).convert('RGBA')
    bg.thumbnail((1280, 720), Image.Resampling.LANCZOS)
    to_webp(bg, WEB / 'img/nwc/hall.webp', 78)

audio_src = DEX / 'audio'
audio_dst = WEB / 'audio/nwc'
audio_dst.mkdir(parents=True, exist_ok=True)
for fn in ['intro.wav', 'catchphrase.wav', 'impact.wav', 'oof.wav', 'koImpact.wav', 'koLine.wav', 'celebrate.wav', 'whoosh.wav', 'crowd.wav']:
    s = audio_src / fn
    if s.exists():
        shutil.copy2(s, audio_dst / fn)

print('packed ok')
for p in sorted(wm.glob('*')):
    print(f'  {p.name} {p.stat().st_size}')
