"""Draw the source sheet with numbered boxes for every extracted item (for curation)."""
import json, sys, os
from PIL import Image, ImageDraw, ImageFont
src, ext, out = sys.argv[1:4]
idx = json.load(open(os.path.join(ext, "index.json")))
font = ImageFont.load_default()
os.makedirs(out, exist_ok=True)
for name, items in idx.items():
    im = Image.open(os.path.join(src, name + ".png")).convert("RGB")
    im = im.resize((im.width * 2 // 1, im.height * 2 // 1), Image.NEAREST)
    d = ImageDraw.Draw(im)
    for k, it in enumerate(items):
        x, y, w, h = [v * 2 for v in (it["x"], it["y"], it["w"], it["h"])]
        d.rectangle([x, y, x + w, y + h], outline=(255, 0, 255), width=2)
        d.rectangle([x, y, x + 26, y + 14], fill=(0, 0, 0))
        d.text((x + 2, y + 1), str(k), fill=(255, 255, 0), font=font)
    for part in range(4):  # split into quadrants for legibility
        qx, qy = (part % 2) * im.width // 2, (part // 2) * im.height // 2
        im.crop((qx, qy, qx + im.width // 2, qy + im.height // 2)).save(os.path.join(out, f"{name}_q{part}.png"))
