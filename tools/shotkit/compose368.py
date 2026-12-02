#!/usr/bin/env python3
from PIL import Image, ImageDraw, ImageFont
import os

TMP = os.environ.get('T368_RAW', os.path.join(os.path.dirname(__file__), '../../dex/t368_raw'))
DEX = os.environ.get('T368_DEX', os.path.join(os.path.dirname(__file__), '../../dex'))

def load(name):
    return Image.open(os.path.join(TMP, name)).convert('RGB')

def font(size):
    for p in (
        '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
        '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
        '/usr/share/fonts/truetype/freefont/FreeSansBold.ttf',
    ):
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()

def fit(im, crop, w):
    c = im.crop(crop)
    h = int(c.height * w / c.width)
    return c.resize((w, h), Image.Resampling.LANCZOS)

BG, FG, SUB, FRAME = (15, 23, 42), (248, 250, 252), (148, 163, 184), (51, 65, 85)
GAP, LABEL_H, PAD, HEAD_H = 18, 70, 28, 52
fTitle, fSub, fHead = font(26), font(15), font(22)

maps = [
    ('map_current.png', 'Current', 'green prop, current fog'),
    ('map_A.png', 'A  ·  Softer fog', 'same icon, lighter distance haze'),
    ('map_B.png', 'B  ·  Green LED', 'glow + outline on the grass'),
    ('map_C.png', 'C  ·  Bright blue', 'cyan-blue prop + light glow'),
]
PANEL_W = 440
panels = [(fit(load(fn), (0, 0, 824, 1480), PANEL_W), t, s) for fn, t, s in maps]
pw, ph = panels[0][0].size
W = PAD * 2 + 2 * pw + GAP
H = PAD + HEAD_H + 2 * (LABEL_H + ph) + GAP + PAD
sheet = Image.new('RGB', (W, H), BG)
draw = ImageDraw.Draw(sheet)
draw.text((PAD, 18), 'Prop-Stops in the distance', font=fHead, fill=FG)
for i, (im, title, sub) in enumerate(panels):
    r, c = divmod(i, 2)
    x = PAD + c * (pw + GAP)
    y = PAD + HEAD_H + r * (LABEL_H + ph + GAP)
    draw.text((x, y + 2), title, font=fTitle, fill=FG)
    draw.text((x, y + 36), sub, font=fSub, fill=SUB)
    sheet.paste(im, (x, y + LABEL_H))
    draw.rectangle([x - 1, y + LABEL_H - 1, x + pw, y + LABEL_H + ph], outline=FRAME)
out1 = os.path.join(DEX, 't368_stops_compare.png')
sheet.save(out1, 'PNG', optimize=True)
print('wrote', out1, sheet.size)

ui = [
    (fit(load('gym_current.png'), (0, 0, 824, 1500), 400), 'Gym  ·  Current', 'green Gym Prop-Stop'),
    (fit(load('gym_C.png'), (0, 0, 824, 1500), 400), 'Gym  ·  C', 'blue Gym Prop-Stop'),
    (fit(load('spin_current.png'), (0, 200, 824, 1830), 400), 'Spin screen  ·  Current', 'green swipe prop'),
    (fit(load('spin_C.png'), (0, 200, 824, 1830), 400), 'Spin screen  ·  C', 'blue swipe prop'),
]
row_h = [max(ui[0][0].height, ui[1][0].height), max(ui[2][0].height, ui[3][0].height)]
W = PAD * 2 + 2 * 400 + GAP
H = PAD + HEAD_H + LABEL_H + row_h[0] + GAP + LABEL_H + row_h[1] + PAD
sheet2 = Image.new('RGB', (W, H), BG)
draw = ImageDraw.Draw(sheet2)
draw.text((PAD, 18), 'Option C also recolors the gym and spin screens', font=fHead, fill=FG)
y = PAD + HEAD_H
for row in range(2):
    rh = row_h[row]
    for col in range(2):
        im, title, sub = ui[row * 2 + col]
        x = PAD + col * (400 + GAP)
        draw.text((x, y + 2), title, font=fTitle, fill=FG)
        draw.text((x, y + 36), sub, font=fSub, fill=SUB)
        sheet2.paste(im, (x, y + LABEL_H))
        draw.rectangle([x - 1, y + LABEL_H - 1, x + im.width, y + LABEL_H + im.height], outline=FRAME)
    y += LABEL_H + rh + GAP
out2 = os.path.join(DEX, 't368_stops_blue_screens.png')
sheet2.save(out2, 'PNG', optimize=True)
print('wrote', out2, sheet2.size)
