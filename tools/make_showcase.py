"""Armory display case (vitrina): a small lit glass cabinet drawn pixel by pixel, no external art.
Run from the repo root: python3 tools/make_showcase.py
Writes client/public/assets/world/objects/arm_showcase.png and registers `arm_showcase` in world.json (solid base).
The weapon on show is drawn on top of it by the game (WorldScene), so one sprite serves every weapon.
Better art can replace the PNG later without touching code (see ASSET_PROMPTS.md).
"""
from pathlib import Path
import json
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'client/public/assets/world/objects/arm_showcase.png'
META = ROOT / 'client/public/assets/world/world.json'
W, H = 68, 66


def px(d, x0, y0, x1, y1, c):
    d.rectangle((x0, y0, x1, y1), fill=c)


def main():
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    steel_d, steel, steel_l = (36, 40, 52, 255), (62, 70, 88, 255), (104, 118, 142, 255)
    gold = (226, 178, 74, 255)
    # drop shadow
    d.ellipse((2, H - 9, W - 3, H - 1), fill=(0, 0, 0, 70))
    # base cabinet (front)
    px(d, 3, 46, W - 4, H - 6, steel_d); px(d, 3, 46, W - 4, 47, steel_l); px(d, 3, H - 8, W - 4, H - 6, (24, 26, 36, 255))
    for x in (3, W - 5): px(d, x, 47, x + 1, H - 7, steel)
    # price plate (the game writes the price on it)
    px(d, 8, 51, W - 9, 60, (14, 16, 24, 255)); px(d, 8, 51, W - 9, 51, gold); px(d, 8, 60, W - 9, 60, (120, 92, 38, 255))
    # glass body: dark backing with a warm spotlight
    px(d, 3, 12, W - 4, 46, steel)
    for y in range(14, 45):
        t = (y - 14) / 30
        for x in range(6, W - 6):
            cx = abs(x - W / 2) / (W / 2)
            glow = max(0.0, 1 - cx * 1.35) * (1 - t * 0.7)
            r, g, b = 16 + 54 * glow, 22 + 60 * glow, 44 + 74 * glow
            d.point((x, y), fill=(int(r), int(g), int(b), 255))
    # glass reflections
    gl = Image.new('RGBA', (W, H), (0, 0, 0, 0)); g = ImageDraw.Draw(gl)
    for k in range(7):
        g.line((10 + k * 2, 44, 22 + k * 2, 15), fill=(255, 255, 255, 26 if k % 2 else 14))
    g.line((8, 15, 8, 44), fill=(190, 225, 255, 120)); g.line((W - 9, 15, W - 9, 44), fill=(120, 160, 210, 90))
    im.alpha_composite(gl); d = ImageDraw.Draw(im)
    # lid (top face seen from above) with a light strip
    px(d, 3, 4, W - 4, 13, steel_l); px(d, 5, 6, W - 6, 11, (150, 196, 230, 255)); px(d, 5, 6, W - 6, 7, (210, 238, 255, 255))
    px(d, 3, 12, W - 4, 13, steel_d)
    px(d, 8, 13, W - 9, 14, (255, 238, 170, 255))                     # lamp under the lid
    for x in (3, W - 5): px(d, x, 12, x + 1, 46, steel_l)              # side frames
    px(d, 3, 45, W - 4, 46, steel_d)
    im.save(OUT)
    meta = json.loads(META.read_text())
    meta['objects']['arm_showcase'] = {'file': 'objects/arm_showcase.png', 'w': W, 'h': H, 'kind': 'prop', 'body': [58, 22]}
    META.write_text(json.dumps(meta, indent=1) + '\n')
    big = im.resize((W * 5, H * 5), Image.Resampling.NEAREST); bg = Image.new('RGBA', big.size, (92, 52, 36, 255)); bg.alpha_composite(big)
    bg.save(ROOT / 'out/showcase_preview.png') if (ROOT / 'out').exists() else None
    print('ok')


if __name__ == '__main__':
    main()
