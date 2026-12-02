# Builds game-web/img/items/stick_time.webp from art-src/stick_time_src.jpg (white bg -> transparent via edge flood fill)
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
src = Image.open('art-src/stick_time_src.jpg').convert('RGB')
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
out.save('game-web/img/items/stick_time.webp', quality=92, method=6)
out.save('item-art-clean/item_stick_time.png')
print(bbox, out.size, out.getchannel('A').getbbox())
