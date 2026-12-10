"""Draw the two staircase sprites (pixel art, made by code) and register them in world.json as flat decals.

stairs_up   : a wooden staircase rising toward the back wall (top-down 3/4): you walk onto it to go upstairs.
stairs_down : an opening in the floor with a metal railing on three sides and steps going down into the dark.
Usage: python3 tools/make_stairs.py
"""
import json
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
W = ROOT / "client/public/assets/world"
OUTLINE = (34, 24, 20, 255)

def shade(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c[:3]) + (255,)

def stairs_up():
    w, h = 96, 132
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    wood = (150, 98, 58)
    steps = 9
    top, bottom = 6, h - 4
    # dark well behind the top step (the floor above)
    d.rectangle([10, 0, w - 11, top + 4], fill=(28, 22, 22, 255))
    for i in range(steps):
        # i = 0 at the bottom (closest, biggest), last at the top (far, smaller, lighter)
        k = i / (steps - 1)
        y1 = bottom - i * (bottom - top) / steps
        y0 = y1 - (bottom - top) / steps
        inset = 8 + k * 6
        tread = shade(wood, 0.95 + 0.35 * k)
        riser = shade(wood, 0.55 + 0.25 * k)
        d.rectangle([inset, y0, w - 1 - inset, y1 - 4], fill=tread)
        d.rectangle([inset, y1 - 4, w - 1 - inset, y1], fill=riser)
        d.line([inset, y0, w - 1 - inset, y0], fill=shade(tread, 1.15))          # lit nose of the step
        for gx in range(int(inset) + 6, int(w - inset) - 4, 13):                   # plank seams
            d.line([gx, y0 + 2, gx, y1 - 6], fill=shade(tread, 0.85))
    # side stringers (wooden side walls) with a dark outline
    for side in (0, 1):
        pts = [(2, bottom), (8, bottom), (14, top), (10, top)] if side == 0 else [(w - 3, bottom), (w - 9, bottom), (w - 15, top), (w - 11, top)]
        d.polygon(pts, fill=shade(wood, 0.45), outline=OUTLINE)
    # banister on the right with posts
    d.line([(w - 6, bottom - 22), (w - 12, top - 2)], fill=(92, 58, 36, 255), width=4)
    d.line([(w - 6, bottom - 23), (w - 12, top - 3)], fill=(196, 140, 92, 255), width=1)
    for t in (0.0, 0.33, 0.66, 1.0):
        x = (w - 6) + ((w - 12) - (w - 6)) * t; y = (bottom - 22) + ((top - 2) - (bottom - 22)) * t
        d.line([(x, y), (x, y + 20)], fill=(92, 58, 36, 255), width=2)
    # soft shadow at the foot
    sh = Image.new("RGBA", (w, h), (0, 0, 0, 0)); ImageDraw.Draw(sh).rectangle([6, bottom - 2, w - 7, bottom + 2], fill=(0, 0, 0, 70))
    return Image.alpha_composite(sh, im)

def stairs_down():
    w, h = 96, 100
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    x0, y0, x1, y1 = 10, 14, w - 11, h - 8
    d.rectangle([x0 - 3, y0 - 3, x1 + 3, y1 + 3], fill=(64, 58, 56, 255))          # floor edge / frame
    steps = 7
    for i in range(steps):
        k = i / (steps - 1)                       # 0 = top step (near the floor, light) .. 1 = deep (dark)
        sy0 = y0 + i * (y1 - y0) / steps; sy1 = sy0 + (y1 - y0) / steps
        c = shade((160, 150, 140), 1.0 - 0.75 * k)
        d.rectangle([x0, sy0, x1, sy1 - 3], fill=c)
        d.rectangle([x0, sy1 - 3, x1, sy1], fill=shade(c, 0.6))
    d.rectangle([x0, y0, x1, y1], outline=OUTLINE)
    # metal railing on the left, right and back: posts + top rail
    rail, hi = (70, 76, 88, 255), (176, 186, 200, 255)
    d.line([(x0 - 4, y0 - 10), (x1 + 4, y0 - 10)], fill=rail, width=3); d.line([(x0 - 4, y0 - 11), (x1 + 4, y0 - 11)], fill=hi)
    for x in (x0 - 4, x1 + 4):
        d.line([(x, y0 - 10), (x, y1)], fill=rail, width=3); d.line([(x - 1, y0 - 10), (x - 1, y1)], fill=hi)
    for x in range(x0 + 8, x1, 14):
        d.line([(x, y0 - 10), (x, y0 - 1)], fill=rail, width=2)
    for y in range(y0 + 4, y1, 14):
        d.line([(x0 - 4, y), (x0 - 4, y + 8)], fill=hi); d.line([(x1 + 4, y), (x1 + 4, y + 8)], fill=hi)
    return im

meta_path = W / "world.json"
meta = json.loads(meta_path.read_text())
for name, img in (("stairs_up", stairs_up()), ("stairs_down", stairs_down())):
    img.save(W / "objects" / f"{name}.png")
    meta["objects"][name] = {"file": f"objects/{name}.png", "w": img.width, "h": img.height, "kind": "decal"}
meta_path.write_text(json.dumps(meta, indent=1))
print("ok")
