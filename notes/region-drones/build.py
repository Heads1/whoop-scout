import cv2, numpy as np
from PIL import Image
from cutout import cutout
jobs = {
 '102-m': 'gen/usa_eagle_optC.jpg',
 '102-f': 'gen/usa_eagle_female.jpg',
 '102-s': 'gen/usa_eagle_shiny.jpg',
 '102-fs': 'gen/usa_eagle_shiny_female.jpg',
 '103-m': 'gen/canada_beaver_optA.jpg',
 '103-f': 'gen/canada_beaver_female.jpg',
 '103-s': 'gen/canada_beaver_shiny.jpg',
 '103-fs': 'gen/canada_beaver_shiny_female.jpg',
}
TARGET = 356
for tag, src in jobs.items():
    o = cutout(src)
    im = Image.fromarray(cv2.cvtColor(o, cv2.COLOR_BGRA2RGBA))
    a = im.getchannel('A')
    b = a.point(lambda v: 255 if v > 16 else 0).getbbox()
    crop = im.crop(b)
    w, h = crop.size
    s = TARGET / max(w, h)
    nw, nh = round(w*s), round(h*s)
    crop = crop.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new('RGBA', (384, 384), (0, 0, 0, 0))
    canvas.paste(crop, ((384-nw)//2, (384-nh)//2), crop)
    canvas.save(f'{tag}.png', optimize=True)
    canvas.save(f'{tag}.webp', quality=90, method=6)
    print(tag, 'src bbox', b, 'final', (nw, nh))
