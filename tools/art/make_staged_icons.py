#!/usr/bin/env python3
"""Store icons (160x160, transparent) for the STAGED clothing items, cropped like the existing img/items/clothing icons.
usage: make_staged_icons.py <game-web dir>"""
import sys, os
sys.argv_saved = list(sys.argv)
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
BASE_TOP = ('top_m_tee', '#94A3B8')

def build(slot, iid):
    im = Image.new('RGBA', (600, 800), (0, 0, 0, 0))
    skin = tinted('body_m', '#F5CBA7')
    im.alpha_composite(skin)
    if slot == 'shoe':
        im.alpha_composite(layer(f'shoe_m_{iid}'))
        im.alpha_composite(tinted('bot_m_jeans', '#1E3A8A'))
    elif slot == 'bottom':
        im.alpha_composite(layer(f'bot_m_{iid}'))
        im.alpha_composite(tinted(*BASE_TOP))
    elif slot == 'top':
        im.alpha_composite(tinted('bot_m_jeans', '#1E3A8A'))
        im.alpha_composite(layer(f'top_m_{iid}'))
    elif slot == 'hat':
        im.alpha_composite(layer('face_m_0'))
        im.alpha_composite(layer(f'hat_{iid}'))
    s, ox, oy = CROPS[slot]
    c = im.crop((ox, oy, ox + s, oy + s)).resize((160, 160), Image.LANCZOS)
    return c

if __name__ == '__main__':
    import re
    src = open(os.path.join(GW, 'js/player.js')).read()
    for m in re.finditer(r"\{ slot: '(\w+)',\s+id: '(\w+)',\s+label:", src):
        slot, iid = m.group(1), m.group(2)
        c = build(slot, iid)
        out = os.path.join(GW, 'img/items/clothing', f'{slot}_{iid}.webp')
        c.save(out, 'WEBP', lossless=True, quality=100, method=6)
        print('icon', out)
