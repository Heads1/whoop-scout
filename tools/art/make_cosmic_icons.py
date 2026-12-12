#!/usr/bin/env python3
"""Store icons (160x160, transparent) for the Gen 2 COSMIC clothing items, cropped like the existing img/items/clothing icons.
usage: make_cosmic_icons.py <game-web dir>"""
import sys, os, re
import numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
GW = sys.argv[1]
sys.argv = [sys.argv[0], os.path.join(GW, 'img/player')]
import make_staged_clothing as M

P = os.path.join(GW, 'img/player')
def layer(name): return Image.open(os.path.join(P, name + '.webp')).convert('RGBA')
def tinted(name, hx):
    a = M.load(name); return Image.fromarray(M.apply(a, dict(mid=hx)), 'RGBA')

CROPS = {'top': (284, 158, 114), 'hat': (158, 221, 12), 'bottom': (290, 155, 342), 'shoe': (230, 185, 570)}
BASE_TOP = 'top_%s_tee'

def build(slot, iid):
    g = 'f' if iid == 'cosmic_starlight_skirt' else 'm'
    im = Image.new('RGBA', (600, 800), (0, 0, 0, 0))
    im.alpha_composite(tinted('body_' + g, '#F5CBA7'))
    if slot == 'shoe':
        im.alpha_composite(layer(f'shoe_{g}_{iid}'))
        im.alpha_composite(tinted(f'bot_{g}_jeans', '#1E3A8A'))
    elif slot == 'bottom':
        im.alpha_composite(layer(f'bot_{g}_{iid}'))
        im.alpha_composite(tinted(BASE_TOP % g, '#94A3B8'))
    elif slot == 'top':
        im.alpha_composite(tinted(f'bot_{g}_jeans', '#1E3A8A'))
        im.alpha_composite(layer(f'top_{g}_{iid}'))
    elif slot == 'hat':
        im.alpha_composite(layer(f'face_{g}_0'))
        im.alpha_composite(layer(f'hat_{iid}'))
    s, ox, oy = CROPS[slot]
    return im.crop((ox, oy, ox + s, oy + s)).resize((160, 160), Image.LANCZOS)

if __name__ == '__main__':
    src = open(os.path.join(GW, 'js/player.js')).read()
    blk = src[src.index('const COSMIC_CLOTHING = ['):]
    blk = blk[:blk.index('];')]
    for m in re.finditer(r"\{ slot: '(\w+)',\s+id: '(\w+)',\s+label:", blk):
        slot, iid = m.group(1), m.group(2)
        out = os.path.join(GW, 'img/items/clothing', f'{slot}_{iid}.webp')
        build(slot, iid).save(out, 'WEBP', lossless=True, quality=100, method=6)
        print('icon', out)
