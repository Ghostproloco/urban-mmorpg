#!/usr/bin/env python3
"""Provisional pixel-art icons for the fishing catches (client/public/assets/ui/fish/<id>.png, 32x32).
Drawn by code at 16x16 and scaled x2 with a dark outline. Replace with the ChatGPT art from ASSET_PROMPTS §32."""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "client/public/assets/ui/fish"
OUTLINE = (24, 22, 34, 255)


def outline(im):
    px = im.load(); w, h = im.size
    add = []
    for y in range(h):
        for x in range(w):
            if px[x, y][3]:
                continue
            if any(0 <= x + dx < w and 0 <= y + dy < h and px[x + dx, y + dy][3] and px[x + dx, y + dy] != OUTLINE
                   for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                add.append((x, y))
    for x, y in add:
        px[x, y] = OUTLINE
    return im


def fish(top, belly, fin, eye=(255, 255, 255), stripes=None, length=11, height=6, glow=None):
    im = Image.new("RGBA", (16, 16)); d = ImageDraw.Draw(im)
    x0, y0 = 2, 8 - height // 2
    d.polygon([(x0 + length - 1, 8), (15, 4), (15, 12)], fill=fin)                       # tail
    d.ellipse([x0, y0, x0 + length, y0 + height], fill=top)
    d.ellipse([x0 + 1, 8, x0 + length - 1, y0 + height], fill=belly)                     # lighter belly
    d.polygon([(x0 + 4, y0), (x0 + 7, y0 - 2), (x0 + 8, y0 + 1)], fill=fin)            # dorsal fin
    if stripes:
        for sx in range(x0 + 4, x0 + length - 2, 2):
            d.line([(sx, y0 + 1), (sx, 8)], fill=stripes)
    d.point((x0 + 2, 7), fill=eye); d.point((x0 + 2, 7), fill=(20, 20, 30, 255)) if eye == (20, 20, 30) else None
    d.point((x0 + 2, 7), fill=(20, 20, 30, 255))
    d.point((x0 + 3, 6), fill=(255, 255, 255, 220))
    if glow:
        d.point((x0 + 5, y0 + 1), fill=glow); d.point((x0 + 7, y0 + 2), fill=glow)
    return im


def swordfish():
    im = fish((52, 86, 150), (170, 196, 225), (40, 64, 120), length=10, height=6)
    d = ImageDraw.Draw(im); d.line([(0, 8), (3, 8)], fill=(150, 160, 180)); return im


def stingray():
    im = Image.new("RGBA", (16, 16)); d = ImageDraw.Draw(im)
    d.polygon([(7, 2), (13, 8), (7, 12), (1, 8)], fill=(92, 80, 120))
    d.polygon([(7, 5), (10, 8), (7, 10), (4, 8)], fill=(120, 108, 150))
    d.line([(7, 12), (9, 15)], fill=(70, 60, 90)); d.point((6, 6), fill=(20, 20, 30)); d.point((8, 6), fill=(20, 20, 30))
    return im


def octopus():
    im = Image.new("RGBA", (16, 16)); d = ImageDraw.Draw(im)
    d.ellipse([4, 2, 12, 9], fill=(214, 92, 120))
    for x in (4, 6, 8, 10, 12):
        d.line([(x, 8), (x + (1 if x < 8 else -1), 13)], fill=(196, 72, 104))
    d.point((6, 6), fill=(20, 20, 30)); d.point((10, 6), fill=(20, 20, 30)); d.point((7, 4), fill=(255, 190, 205))
    return im


def squid():
    im = Image.new("RGBA", (16, 16)); d = ImageDraw.Draw(im)
    d.polygon([(8, 1), (11, 5), (11, 9), (5, 9), (5, 5)], fill=(236, 214, 226))
    for x in (5, 7, 9, 11):
        d.line([(x, 9), (x, 14)], fill=(220, 186, 206))
    d.point((7, 7), fill=(20, 20, 30)); d.point((9, 7), fill=(20, 20, 30))
    return im


def puffer():
    im = Image.new("RGBA", (16, 16)); d = ImageDraw.Draw(im)
    d.ellipse([3, 3, 12, 12], fill=(238, 200, 92)); d.ellipse([4, 8, 11, 12], fill=(250, 236, 190))
    for (x, y) in ((7, 2), (2, 7), (13, 7), (4, 3), (11, 3), (3, 11), (12, 11)):
        d.point((x, y), fill=(150, 110, 40))
    d.polygon([(12, 7), (15, 5), (15, 10)], fill=(214, 170, 70)); d.point((5, 6), fill=(20, 20, 30))
    return im


def boot():
    im = Image.new("RGBA", (16, 16)); d = ImageDraw.Draw(im)
    d.rectangle([5, 2, 9, 10], fill=(110, 74, 48)); d.rectangle([5, 10, 13, 13], fill=(96, 64, 42))
    d.line([(5, 13), (13, 13)], fill=(60, 40, 28)); d.line([(6, 4), (8, 4)], fill=(150, 110, 80)); d.line([(6, 6), (8, 6)], fill=(150, 110, 80))
    d.point((11, 11), fill=(90, 140, 80))                                               # a bit of seaweed
    return im


def can():
    im = Image.new("RGBA", (16, 16)); d = ImageDraw.Draw(im)
    d.rectangle([5, 3, 10, 13], fill=(150, 156, 164)); d.rectangle([5, 6, 10, 9], fill=(178, 70, 60))
    d.line([(5, 3), (10, 3)], fill=(200, 204, 210)); d.point((6, 11), fill=(150, 96, 60)); d.point((9, 12), fill=(150, 96, 60))
    return im


ICONS = {
    "boot": boot, "can": can,
    "sardine": lambda: fish((96, 126, 160), (214, 224, 234), (80, 106, 140), length=10, height=5),
    "mackerel": lambda: fish((56, 120, 110), (220, 228, 220), (44, 96, 90), stripes=(30, 70, 70), length=11, height=5),
    "seabream": lambda: fish((170, 176, 186), (232, 232, 236), (150, 156, 168), glow=(240, 200, 80), length=10, height=7),
    "seabass": lambda: fish((110, 118, 128), (210, 214, 220), (90, 98, 108), length=12, height=6),
    "squid": squid, "octopus": octopus, "pufferfish": puffer, "stingray": stingray, "swordfish": swordfish,
    "leviathan": lambda: fish((236, 178, 40), (255, 232, 140), (214, 140, 30), stripes=(255, 246, 200), glow=(255, 255, 255), length=12, height=8),
}

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name, make in ICONS.items():
        im = make()
        im = outline(im).resize((32, 32), Image.NEAREST)
        im.save(OUT / f"{name}.png")
    print("fish icons:", len(ICONS), "->", OUT)
