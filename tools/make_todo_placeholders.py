#!/usr/bin/env python3
"""Xmas update: simple stand-in icons with TODO_ names, so new items/clothes show something until real art lands.
Real art goes at the expected paths listed in notes/weekend-xmas-update.md; the game prefers those and falls back here."""
import os
from PIL import Image, ImageDraw
ROOT = os.path.join(os.path.dirname(__file__), '..', 'game-web', 'img', 'items')

def brick_wall(path, size=128):
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([6, 14, size - 6, size - 10], 14, fill=(14, 116, 144, 255), outline=(8, 47, 73, 255), width=4)
    bh = 18
    for row, y in enumerate(range(22, size - 18, bh)):
        off = 0 if row % 2 == 0 else 14
        for x in range(12 - off, size - 12, 28):
            x0, x1 = max(12, x), min(size - 12, x + 26)
            if x1 - x0 > 6:
                d.rectangle([x0, y, x1, y + bh - 4], fill=(249, 115, 22, 255), outline=(124, 45, 18, 255), width=2)
    # flask
    d.polygon([(54, 30), (74, 30), (74, 52), (96, 98), (32, 98), (54, 52)], fill=(224, 242, 254, 235), outline=(8, 47, 73, 255))
    d.polygon([(44, 80), (84, 80), (96, 98), (32, 98)], fill=(56, 189, 248, 255))
    d.text((size // 2 - 14, size - 24), 'TODO', fill=(255, 255, 255, 255))
    im.save(path, 'WEBP', quality=90)

def tag(path, label, color, size=128):
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([8, 8, size - 8, size - 8], 18, fill=color + (255,), outline=(15, 23, 42, 255), width=4)
    d.text((18, size // 2 - 14), label[:16], fill=(255, 255, 255, 255))
    d.text((18, size // 2 + 4), 'TODO art', fill=(255, 255, 255, 255))
    im.save(path, 'WEBP', quality=90)

if __name__ == '__main__':
    os.makedirs(ROOT, exist_ok=True)
    brick_wall(os.path.join(ROOT, 'TODO_science_wall_placeholder.webp'))
    os.makedirs(os.path.join(ROOT, 'clothing'), exist_ok=True)
    tag(os.path.join(ROOT, 'clothing', 'TODO_santa_hat_placeholder.webp'), 'Santa Hat', (185, 28, 28))
    print('ok')
