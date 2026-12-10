"""Draws the skateboard and the bike (client/public/assets/rides/): side view (east; west = flipped) and front view
(north/south), plus 48px bag icons and one copy per paint colour (`<ride>_<view>_<colour>.png`). Crisp pixel art drawn at 1 art pixel = 2 px. Provisional art made by code;
ASSET_PROMPTS.md §36 has the prompt for the real sheet. Run from the repo root."""
import os
from PIL import Image, ImageDraw

OUT = "client/public/assets/rides"; os.makedirs(OUT, exist_ok=True)
K = (30, 26, 34, 255)

def save(im, name, scale=2):
    im.resize((im.width * scale, im.height * scale), Image.NEAREST).save(os.path.join(OUT, name + ".png"))

def light(c, k=.45):
    return tuple(int(v + (255 - v) * k) for v in c[:3]) + (255,)

def skate_side(C=(214, 64, 58, 255)):
    im = Image.new("RGBA", (30, 8), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 1, 29, 4], 2, fill=C, outline=K)      # deck
    d.line([3, 2, 26, 2], fill=(70, 66, 80, 255))                                   # grip tape
    d.line([5, 3, 24, 3], fill=light(C))
    for x in (5, 21):                                                               # wheels
        d.rectangle([x, 5, x + 3, 7], fill=(246, 214, 84, 255), outline=K)
    return im

def skate_front(C=(214, 64, 58, 255)):
    im = Image.new("RGBA", (10, 26), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for y in (3, 19):
        d.rectangle([0, y, 9, y + 3], fill=(246, 214, 84, 255), outline=K)          # wheels peeking out
    d.rounded_rectangle([1, 0, 8, 25], 3, fill=C, outline=K)
    d.rectangle([3, 2, 6, 23], fill=(70, 66, 80, 255))
    return im

def bike_side(B=(40, 140, 220, 255)):
    im = Image.new("RGBA", (36, 22), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for cx in (7, 28):                                                              # wheels
        d.ellipse([cx - 7, 7, cx + 7, 21], outline=K, width=2)
        d.ellipse([cx - 5, 9, cx + 5, 19], outline=(120, 124, 138, 255))
        d.point((cx, 14), (200, 204, 214, 255))
    d.line([7, 14, 15, 14], fill=B, width=2); d.line([15, 14, 12, 6], fill=B, width=2)   # frame
    d.line([12, 7, 25, 7], fill=B, width=2); d.line([15, 14, 25, 7], fill=B, width=2); d.line([25, 6, 28, 14], fill=B, width=2)
    d.rectangle([9, 3, 15, 5], fill=K)                                              # saddle
    d.line([24, 6, 25, 2], fill=K, width=2); d.line([23, 2, 28, 2], fill=K, width=2)   # handlebar
    d.ellipse([13, 12, 17, 16], fill=(90, 94, 108, 255), outline=K)                 # pedals
    return im

def bike_front(B=(40, 140, 220, 255)):
    im = Image.new("RGBA", (18, 24), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([7, 8, 10, 23], 2, fill=(50, 50, 60, 255), outline=K)      # tyre seen from the front
    d.line([8, 3, 8, 12], fill=B, width=3)                       # fork
    d.line([1, 3, 16, 3], fill=K, width=2)                                          # handlebar
    d.rectangle([0, 2, 2, 5], fill=(70, 70, 80, 255)); d.rectangle([15, 2, 17, 5], fill=(70, 70, 80, 255))
    d.rectangle([7, 6, 10, 8], fill=(246, 214, 84, 255))                           # lamp
    return im

def icon(img):
    c = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    c.alpha_composite(img, ((24 - img.width) // 2, (24 - img.height) // 2))
    return c

save(skate_side(), "skateboard_side"); save(skate_front(), "skateboard_front")
save(bike_side(), "bike_side"); save(bike_front(), "bike_front")
save(icon(skate_side()), "skateboard_icon"); save(icon(bike_side().resize((24, 15), Image.NEAREST)), "bike_icon")
# one texture per colour (RIDE_COLORS in shared/src/ride.ts, same order)
COLORS = {"red": (214, 64, 58), "blue": (40, 140, 220), "green": (60, 170, 80), "yellow": (240, 192, 48),
          "pink": (240, 110, 180), "purple": (140, 80, 220), "black": (58, 58, 70), "white": (232, 234, 240)}
for name, rgb in COLORS.items():
    c = rgb + (255,)
    save(skate_side(c), f"skateboard_side_{name}"); save(skate_front(c), f"skateboard_front_{name}")
    save(bike_side(c), f"bike_side_{name}"); save(bike_front(c), f"bike_front_{name}")
print("ok rides")
