# Usage: python3 tools/art/stick_time_icon.py [name]   (default stick_time)
# Builds game-web/img/items/<name>.webp from art-src/<name>_src.jpg (white bg -> transparent via edge flood fill)
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
NAME = sys.argv[1] if len(sys.argv) > 1 else 'stick_time'
src = Image.open('art-src/%s_src.jpg' % NAME).convert('RGB')
a = np.asarray(src).astype(int)
dist = 255 - a.min(axis=2)            # 0 = pure white
near = dist < 28                      # near-white candidates
lab, n = ndi.label(near)
edge = set(lab[0,:])|set(lab[-1,:])|set(lab[:,0])|set(lab[:,-1]); edge.discard(0)
bg = np.isin(lab, list(edge))
# also include anti-aliased fringe: pixels adjacent to bg that are lighter than the outline (partial blend)
fg = ~bg
fg = ndi.binary_fill_holes(fg)        # interior stays
fg = ndi.binary_erosion(fg, iterations=2)  # shave the white-contaminated fringe, outline is thick/dark
alpha = Image.fromarray((fg*255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.2))
rgba = src.convert('RGBA'); rgba.putalpha(alpha)
bbox = rgba.getchannel('A').point(lambda v: 255 if v>8 else 0).getbbox()
rgba = rgba.crop(bbox)
W,H = rgba.size; S = 256-2*8
sc = S/max(W,H)
rgba = rgba.resize((max(1,round(W*sc)), max(1,round(H*sc))), Image.LANCZOS)
out = Image.new('RGBA',(256,256),(0,0,0,0))
out.paste(rgba, ((256-rgba.width)//2,(256-rgba.height)//2), rgba)
out.save('game-web/img/items/%s.webp' % NAME, quality=92, method=6)
out.save('item-art-clean/item_%s.png' % NAME)
print(bbox, out.size, out.getchannel('A').getbbox())
