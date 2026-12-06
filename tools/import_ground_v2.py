"""Replaces the pixels of the existing ground tiles (same ids, so the map is untouched) with the supplied raw/city_ground_v2.png
(8x8 sheet, rows: asphalt, road marks, curbs, sidewalks, plaza/cobble, grass, snow, beach/harbour). Each cell is cropped inside its
baked border, resized to 48x48 and, for organic textures, made seamless (half-offset cross blend). Run from the repo root."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
ROOT = Path(__file__).resolve().parent.parent; G = ROOT / 'client/public/assets/world/ground'
sheet = Image.open(ROOT / 'raw/city_ground_v2.png').convert('RGB'); PW, PH = sheet.width / 8, sheet.height / 8; INS = 15
def cell(r, c):
    return sheet.crop((round(c * PW + INS), round(r * PH + INS), round((c + 1) * PW - INS), round((r + 1) * PH - INS))).resize((48, 48), Image.Resampling.LANCZOS)
def seamless(im):
    a = np.array(im).astype(float); n = 48; x = np.arange(n)
    w1 = 1 - np.abs(x - (n - 1) / 2) / ((n - 1) / 2)                       # 1 in the middle, 0 at the borders
    w = np.minimum.outer(w1, w1) ** .7 if False else np.outer(w1, np.ones(n)) * 0 + 1
    wx = w1[None, :, None]; wy = w1[:, None, None]
    r = np.roll(a, n // 2, 1); a = a * wx + r * (1 - wx)
    r = np.roll(a, n // 2, 0); a = a * wy + r * (1 - wy)
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))
ORGANIC = {'asphalt', 'grass1', 'grass2', 'grass3', 'grass_flowers', 'dirt', 'sand', 'water1', 'water2', 'plaza_light', 'sidewalk1', 'sidewalk2', 'sidewalk_moss', 'sidewalk_dark', 'cobble2'}
MAP = {'asphalt': (0, 0), 'manhole': (0, 5), 'road_dash_v': (1, 1), 'crosswalk_v': (1, 5), 'arrow_up': (1, 7),
       'sidewalk1': (3, 0), 'sidewalk2': (3, 1), 'sidewalk_moss': (3, 2), 'sidewalk_dark': (3, 3), 'brick_paving': (3, 4), 'pavers': (3, 5), 'drain': (3, 7),
       'cobble1': (4, 0), 'cobble2': (4, 2), 'plaza_light': (4, 3),
       'grass1': (5, 0), 'grass2': (5, 1), 'grass_flowers': (5, 2), 'grass3': (5, 0), 'dirt': (5, 5),
       'sand': (7, 0), 'water1': (7, 3), 'water2': (7, 3)}
def main():
    for name, (r, c) in MAP.items():
        im = cell(r, c); im = seamless(im) if name in ORGANIC else im
        if name in ('grass3', 'water2'): im = Image.fromarray(np.roll(np.array(im), (17, 23), (0, 1)))          # same tone, different pattern: no patchwork
        im.save(G / f'{name}.png')
    base = seamless(cell(0, 0)); d = ImageDraw.Draw(base)                 # road with the two white edge lines the map expects
    d.rectangle((0, 1, 47, 3), fill=(222, 222, 214)); d.rectangle((0, 44, 47, 46), fill=(222, 222, 214)); base.save(G / 'road_line_h.png')
    print('ground tiles replaced:', len(MAP) + 1)
main()
