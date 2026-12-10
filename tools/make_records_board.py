"""Weekly records sign for Central Plaza (client/public/assets/events/records_board.png): a wooden notice board with a
gold trophy and four rows of names. Provisional art made by code, 1 art pixel = 2 px; ASSET_PROMPTS.md §38 has the
prompt for the real one. Run from the repo root."""
import os
from PIL import Image, ImageDraw

OUT = "client/public/assets/events"; os.makedirs(OUT, exist_ok=True)
K = (40, 26, 18, 255)
W, H = 40, 44
im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
WOOD, WOODD, WOODL = (150, 96, 54, 255), (104, 62, 34, 255), (190, 132, 80, 255)
for x in (5, 32): d.rectangle([x, 22, x + 2, 43], fill=WOOD, outline=K); d.line([x + 1, 23, x + 1, 42], fill=WOODL)   # legs
d.rectangle([0, 3, 39, 31], fill=WOODD, outline=K)                                   # frame
d.rectangle([2, 5, 37, 29], fill=(30, 70, 58, 255))                                  # green felt
d.line([2, 5, 37, 5], fill=(54, 104, 86, 255))
d.polygon([(0, 3), (4, 0), (35, 0), (39, 3)], fill=WOOD, outline=K)                  # little roof
G, GD, GL = (246, 196, 52, 255), (196, 140, 26, 255), (255, 240, 160, 255)
d.rectangle([16, 7, 23, 11], fill=G, outline=K); d.point((17, 8), GL)                # trophy cup
d.line([14, 8, 15, 10], fill=GD); d.line([25, 8, 24, 10], fill=GD)
d.rectangle([19, 12, 20, 13], fill=GD); d.rectangle([17, 14, 22, 15], fill=G, outline=K)
rows = [G, (210, 214, 222, 255), (214, 140, 80, 255), (170, 190, 200, 255)]
for i, c in enumerate(rows):
    y = 18 + i * 3
    d.rectangle([5, y, 6, y + 1], fill=c)                                            # medal dot
    d.line([8, y, 26 - i * 2, y], fill=(230, 236, 226, 255))
    d.line([29, y, 33, y], fill=c)                                                   # score
im.resize((W * 2, H * 2), Image.NEAREST).save(os.path.join(OUT, "records_board.png"))
print("records_board.png")
