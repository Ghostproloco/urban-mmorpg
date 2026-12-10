#!/usr/bin/env python3
"""Provisional pixel-art pets (client/public/assets/pets/<id>.png + <id>_icon.png).
Sheet: 5 columns (walk 0-3, sit) x 3 rows (south, north, east; west = east mirrored), 48x48 frames
(drawn at 24x24 and scaled x2, dark outline). Replace with the ChatGPT art from ASSET_PROMPTS §33."""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "client/public/assets/pets"
OL = (24, 22, 30, 255)
EYE = (20, 18, 24, 255)
PETS = {   # id: species, main colour, light colour (belly/muzzle), accent (nose/ears inner)
    "dog_brown": ("dog", (152, 98, 58), (222, 178, 128), (60, 36, 24)),
    "dog_husky": ("dog", (118, 128, 142), (236, 238, 242), (40, 44, 52)),
    "cat_orange": ("cat", (230, 142, 62), (252, 214, 160), (240, 150, 160)),
    "cat_black": ("cat", (46, 46, 58), (96, 96, 112), (220, 120, 150)),
}


def outline(im):
    px = im.load(); w, h = im.size; add = []
    for y in range(h):
        for x in range(w):
            if px[x, y][3]: continue
            if any(0 <= x + a < w and 0 <= y + b < h and px[x + a, y + b][3] and px[x + a, y + b] != OL for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                add.append((x, y))
    for x, y in add: px[x, y] = OL
    return im


def side(sp, c, l, a, f, sit=False):
    im = Image.new("RGBA", (24, 24)); d = ImageDraw.Draw(im)
    lift = [0, -1, 0, -1][f] if not sit else 0
    if sit:
        d.ellipse([7, 10, 15, 20], fill=c); d.ellipse([9, 13, 14, 20], fill=l)                         # sitting body
        d.line([(7, 19), (3, 15 if sp == "dog" else 11)], fill=c, width=2)                               # tail
        d.rectangle([12, 18, 14, 21], fill=c); d.rectangle([8, 19, 10, 21], fill=c)
        hx, hy = 10, 3
    else:
        legs = [(7, 9), (9, 7), (14, 16), (16, 14)]
        for i, (x0, x1) in enumerate(legs):                                                            # walking legs
            off = (1 if (i + f) % 2 else -1)
            d.line([(x0, 16 + lift), (x0 + off, 20)], fill=c, width=2)
        d.ellipse([5, 10 + lift, 18, 17 + lift], fill=c); d.ellipse([7, 14 + lift, 17, 17 + lift], fill=l)
        if sp == "dog": d.line([(5, 12 + lift), (2, 8 + lift + (f % 2))], fill=c, width=2)
        else: d.line([(5, 12 + lift), (2, 9 + lift)], fill=c, width=1); d.line([(2, 9 + lift), (3, 5 + lift + (f % 2))], fill=c, width=1)
        hx, hy = 13, 4 + lift
    if sp == "dog":
        d.ellipse([hx, hy + 2, hx + 7, hy + 9], fill=c); d.rectangle([hx + 5, hy + 5, hx + 9, hy + 8], fill=l)
        d.polygon([(hx + 1, hy + 3), (hx + 3, hy + 2), (hx + 2, hy + 8)], fill=a)                     # floppy ear
        d.point((hx + 9, hy + 5), fill=EYE); d.point((hx + 5, hy + 4), fill=EYE)
    else:
        d.ellipse([hx, hy + 2, hx + 7, hy + 8], fill=c)
        d.polygon([(hx + 1, hy + 3), (hx + 2, hy - 1), (hx + 4, hy + 2)], fill=c); d.polygon([(hx + 4, hy + 2), (hx + 6, hy - 1), (hx + 7, hy + 3)], fill=c)
        d.point((hx + 6, hy + 4), fill=EYE); d.point((hx + 7, hy + 6), fill=a); d.rectangle([hx + 3, hy + 5, hx + 6, hy + 7], fill=l)
    return im


def front(sp, c, l, a, f, back=False, sit=False):
    im = Image.new("RGBA", (24, 24)); d = ImageDraw.Draw(im)
    lift = 0 if sit else [0, -1, 0, -1][f]
    d.ellipse([7, 11 + lift, 17, 20], fill=c)
    if not back: d.ellipse([9, 13 + lift, 15, 20], fill=l)
    if not sit:
        for i, x in enumerate((9, 14)):
            d.rectangle([x, 18, x + 1, 21 - (1 if (i + f) % 2 else 0)], fill=c)
    else:
        d.rectangle([9, 19, 10, 21], fill=c); d.rectangle([14, 19, 15, 21], fill=c)
    if back:
        d.line([(12, 18), (12 + (1 if f % 2 else -1), 22)], fill=c, width=2)                          # tail
    hy = 3 + lift
    d.ellipse([7, hy, 17, hy + 9], fill=c)
    if sp == "dog":
        d.polygon([(7, hy + 2), (5, hy + 7), (8, hy + 7)], fill=a); d.polygon([(17, hy + 2), (19, hy + 7), (16, hy + 7)], fill=a)
        if not back: d.ellipse([10, hy + 5, 14, hy + 9], fill=l); d.point((12, hy + 6), fill=EYE)
    else:
        d.polygon([(7, hy + 3), (8, hy - 2), (11, hy + 1)], fill=c); d.polygon([(13, hy + 1), (16, hy - 2), (17, hy + 3)], fill=c)
        if not back: d.rectangle([10, hy + 6, 14, hy + 8], fill=l); d.point((12, hy + 6), fill=a)
    if not back: d.point((10, hy + 4), fill=EYE); d.point((14, hy + 4), fill=EYE)
    return im


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for pid, (sp, c, l, a) in PETS.items():
        sheet = Image.new("RGBA", (5 * 48, 3 * 48))
        for col in range(5):
            sit = col == 4; f = col % 4
            frames = [front(sp, c, l, a, f, sit=sit), front(sp, c, l, a, f, back=True, sit=sit), side(sp, c, l, a, f, sit=sit)]
            for row, im in enumerate(frames):
                sheet.paste(outline(im).resize((48, 48), Image.NEAREST), (col * 48, row * 48))
        sheet.save(OUT / f"{pid}.png")
        icon = outline(side(sp, c, l, a, 0, sit=True)).resize((48, 48), Image.NEAREST)
        icon.save(OUT / f"{pid}_icon.png")
    print("pets:", ", ".join(PETS), "->", OUT)
