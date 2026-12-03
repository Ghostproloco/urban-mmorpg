"""Armory guns: cut ONE right-pointing side view per gun from raw/armory_[a-d].jpg and add it to weapons.json.

The sheets are JPEGs with a baked-in checkerboard, so the background is removed by colour (light + grey = background)
and the gun is the connected piece inside the given box. Same output as tools/build_weapon_parts.py:
  <id>.png (game sprite, pointing right), <id>_icon.png (56 px wide) and an entry in weapons.json.
Usage (repo root): python3 tools/build_armory_weapons.py raw client/public/assets/weapons
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import process_characters as pc

# id, sheet, box (x0, y0, x1, y1) around the right-pointing view, length in game px, grip (fraction from rear, fraction from top)
GUNS = [
    ("pump",     "a", (1380, 360, 2080, 590), 34, (0.30, 0.55)),
    ("carbine",  "b", (1440, 160, 1990, 470), 26, (0.30, 0.58)),
    ("battle",   "c", (30, 995, 580, 1190), 36, (0.30, 0.58)),
    ("plasma",   "d", (80, 115, 620, 340), 32, (0.30, 0.55)),
    ("drum",     "d", (95, 480, 665, 670), 34, (0.28, 0.58)),
    ("tactical", "d", (140, 795, 590, 1050), 24, (0.30, 0.58)),
    ("hunter",   "d", (60, 1165, 680, 1360), 38, (0.25, 0.58)),
    ("launcher", "d", (190, 1515, 565, 1710), 22, (0.28, 0.60)),
]


def cut_gun(path, box):
    im = Image.open(path).convert("RGB").crop(box)
    a = np.asarray(im).astype(int)
    mx, mn = a.max(2), a.min(2)
    m = ~((mx > 150) & (mx - mn < 28))
    m = ndimage.binary_opening(m, iterations=1)
    lab, n = ndimage.label(m, structure=np.ones((3, 3)))
    sizes = ndimage.sum(m, lab, range(1, n + 1))
    keep = lab == (1 + int(np.argmax(sizes)))
    keep = ndimage.binary_fill_holes(ndimage.binary_closing(keep, iterations=2))
    ys, xs = np.nonzero(keep)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgba = np.zeros((y1 - y0, x1 - x0, 4), np.uint8)
    rgba[..., :3] = a[y0:y1, x0:x1]
    rgba[..., 3] = np.where(keep[y0:y1, x0:x1], 255, 0)
    return rgba


def tidy(cut, length):
    s = length / max(cut.shape[:2])
    sp = pc.downscale(cut, s)
    ys, xs = np.nonzero(sp[..., 3])
    return sp[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def main(src, dst):
    jpath = os.path.join(dst, "weapons.json")
    data = json.load(open(jpath))
    for wid, sheet, box, length, (gx, gy) in GUNS:
        cut = cut_gun(os.path.join(src, f"armory_{sheet}.jpg"), box)
        sp = tidy(cut, length * 1.9)               # drawn at scale 1 (see build_weapon_parts.HI)
        h, w = sp.shape[:2]
        Image.fromarray(sp).save(os.path.join(dst, f"{wid}.png"))
        Image.fromarray(pc.downscale(cut, 56 / max(cut.shape[:2]))).save(os.path.join(dst, f"{wid}_icon.png"))
        data["weapons"][wid] = {"w": w, "h": h, "grip": [int(round(gx * (w - 1))), int(round(gy * (h - 1)))], "kind": "gun", "sc": 1}
        print(wid, w, h, cut.shape[:2])
    json.dump(data, open(jpath, "w"), indent=1)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
