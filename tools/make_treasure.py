"""Draws the hidden-treasure chest (client/public/assets/treasure/chest.png, 40x36) in crisp pixel art.
Provisional art made by code; ASSET_PROMPTS.md §35 has the prompt for the real one. Run from the repo root."""
import os
from PIL import Image, ImageDraw

OUT = "client/public/assets/treasure"; os.makedirs(OUT, exist_ok=True)
W, H = 20, 18                                   # drawn at 1px = 1 art pixel, scaled x2
im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
K = (40, 26, 18, 255)                           # outline
WOOD, WOOD_D, WOOD_L = (150, 88, 42, 255), (112, 62, 30, 255), (186, 118, 60, 255)
GOLD, GOLD_D, GOLD_L = (246, 196, 52, 255), (196, 140, 26, 255), (255, 240, 150, 255)
d.rectangle([1, 8, 18, 16], fill=WOOD, outline=K)            # box
d.rectangle([2, 13, 17, 15], fill=WOOD_D)
d.rounded_rectangle([1, 2, 18, 9], 3, fill=WOOD_L, outline=K)  # lid
d.line([2, 4, 17, 4], fill=(214, 150, 84, 255))
for x in (4, 15):                                            # gold bands
    d.rectangle([x - 1, 2, x, 16], fill=GOLD); d.point((x - 1, 3), GOLD_L)
d.line([1, 9, 18, 9], fill=GOLD_D)
d.rectangle([8, 7, 11, 11], fill=GOLD, outline=K); d.point((9, 8), GOLD_L); d.point((10, 10), K)   # lock
im = im.resize((W * 2, H * 2), Image.NEAREST)
im.save(os.path.join(OUT, "chest.png")); print("ok chest.png")
