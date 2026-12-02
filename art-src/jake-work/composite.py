# Paste only the glasses band from the GenerateImage edits back onto the original p040 art (everything else stays identical).
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
def band_mask(size, box, feather):
    m = Image.new('L', size, 0); ImageDraw.Draw(m).rounded_rectangle(box, radius=6, fill=255)
    return m.filter(ImageFilter.GaussianBlur(feather))
def paste(orig_p, gen_p, crop, out_p, box, feather):
    o = Image.open(orig_p).convert('RGBA')
    g = Image.open(gen_p).convert('RGB')
    x0,y0,x1,y1 = crop
    g = g.resize((x1-x0, y1-y0), Image.LANCZOS)
    layer = o.copy(); layer.paste(g, (x0,y0))
    m = band_mask(o.size, box, feather)
    rgb = Image.composite(layer, o, m)
    rgb.putalpha(o.getchannel('A'))   # keep the original cut-out alpha
    rgb.save(out_p, 'WEBP', quality=92, method=6)
    return np.abs(np.asarray(rgb.convert('RGB'), int) - np.asarray(o.convert('RGB'), int)).mean()
import sys
src='art-src/jake-originals/'
print('bust', paste(src+'p040-bust.orig.webp','art-src/jake-work/bust_gen.jpg',(0,0,256,256),'game-web/img/pilots/p040-bust.webp',(84,76,174,110),2.0))
print('full', paste(src+'p040-full.orig.webp','art-src/jake-work/fullhead_gen.jpg',(92,0,152,80),'game-web/img/pilots/p040-full.webp',(105,40,140,52),0.8))
