"""Art for the surprise city events (client/public/assets/events/): golden chest, ice cream (item + truck sign) and a
music note for the plaza concert. Crisp pixel art drawn at 1 art pixel = 2 px. Provisional art made by code;
ASSET_PROMPTS.md §37 has the prompt for the real sheet. Run from the repo root."""
import os
from PIL import Image, ImageDraw

OUT = "client/public/assets/events"; os.makedirs(OUT, exist_ok=True)
K = (40, 26, 18, 255)

def save(im, name, scale=2):
    im.resize((im.width * scale, im.height * scale), Image.NEAREST).save(os.path.join(OUT, name + ".png"))

def gold_chest():
    W, H = 22, 19
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    G, GD, GL, R = (246, 196, 52, 255), (196, 140, 26, 255), (255, 244, 170, 255), (190, 40, 60, 255)
    d.rectangle([1, 9, 20, 17], fill=G, outline=K); d.rectangle([2, 14, 19, 16], fill=GD)
    d.rounded_rectangle([1, 2, 20, 10], 3, fill=GL, outline=K); d.line([3, 4, 18, 4], fill=(255, 252, 220, 255))
    for x in (5, 16): d.rectangle([x - 1, 2, x, 17], fill=R)
    d.line([1, 10, 20, 10], fill=GD)
    d.rectangle([9, 7, 12, 12], fill=(255, 255, 255, 255), outline=K); d.point((10, 9), R)
    for (x, y) in ((3, 12), (18, 6), (7, 15)): d.point((x, y), (255, 255, 255, 255))
    return im

def ice_cream():
    im = Image.new("RGBA", (14, 22), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.polygon([(3, 10), (10, 10), (7, 21)], fill=(222, 164, 92, 255), outline=K)          # cone
    for y in (12, 15): d.line([4 + (y - 12) // 3, y, 9 - (y - 12) // 3, y], fill=(176, 112, 52, 255))
    d.ellipse([1, 5, 12, 12], fill=(255, 170, 200, 255), outline=K)                          # strawberry scoop
    d.ellipse([3, 0, 10, 7], fill=(250, 240, 220, 255), outline=K)                            # vanilla scoop
    d.point((6, 1), (255, 60, 80, 255)); d.point((7, 1), (255, 60, 80, 255))                  # cherry
    d.point((4, 7), (255, 230, 240, 255))
    return im

def note():
    im = Image.new("RGBA", (12, 14), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse([0, 9, 5, 13], fill=(255, 255, 255, 255)); d.ellipse([6, 7, 11, 11], fill=(255, 255, 255, 255))
    d.rectangle([4, 1, 5, 11], fill=(255, 255, 255, 255)); d.rectangle([10, 0, 11, 9], fill=(255, 255, 255, 255))
    d.rectangle([4, 0, 11, 2], fill=(255, 255, 255, 255))
    return im

save(gold_chest(), "gold_chest"); save(ice_cream(), "icecream"); save(note(), "note")
print("ok events")
