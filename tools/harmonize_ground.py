"""Harmonize ground tiles so neighbours blend instead of clashing.

- water_shore: the sea under the foam becomes the same turquoise as water1 (it was navy, which made stripes).
- water_deep: same picture as water1; the renderer darkens the sea smoothly with depth instead.
- sidewalk_dark: the regular sidewalk slabs, a little darker and warm grey (it was blue-grey).
Originals are kept in raw/ground_backup/ the first time this runs.
Usage: python3 tools/harmonize_ground.py
"""
from pathlib import Path
import shutil
from PIL import Image, ImageEnhance

ROOT = Path(__file__).resolve().parent.parent
G = ROOT / "client/public/assets/world/ground"
BK = ROOT / "raw/ground_backup"
BK.mkdir(parents=True, exist_ok=True)
for n in ("water_shore", "water_deep", "sidewalk_dark"):
    if not (BK / f"{n}.png").exists():
        shutil.copy(G / f"{n}.png", BK / f"{n}.png")

water = Image.open(G / "water1.png").convert("RGB")
shore = Image.open(BK / "water_shore.png").convert("RGB")
out = shore.copy()
sp, wp, op = shore.load(), water.load(), out.load()
W, H = shore.size
for y in range(H):
    for x in range(W):
        r, g, b = sp[x, y]
        if b > r + 25 and b > 60 and (r + g + b) < 360:      # navy sea (not foam, not sand)
            op[x, y] = wp[x % water.width, y % water.height]
out.save(G / "water_shore.png")
water.save(G / "water_deep.png")

side = Image.open(G / "sidewalk1.png").convert("RGB")
ImageEnhance.Brightness(side).enhance(0.86).save(G / "sidewalk_dark.png")
print("ok")
