#!/usr/bin/env python3
"""Home furniture from raw/interior_home_v2.png. The sheet's panels are opaque dark gradients, so objects are cut from
hand-measured boxes: the dark, low-saturation pixels connected to the box border are the backdrop and are removed.
Each sprite is scaled to fit the ORIGINAL w x h of the catalogue entry (world.json), bottom-centre, so collisions don't change."""
import json
import os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "raw", "interior_home_v2.png")
OBJ = os.path.join(ROOT, "client", "public", "assets", "world", "objects")
CAT = os.path.join(ROOT, "client", "public", "assets", "world", "world.json")

BOXES = {  # name: (x0, y0, x1, y1) in the sheet
    "sofa": (12, 36, 220, 120), "armchair": (226, 38, 308, 118),
    "tv_stand": (890, 10, 1082, 145), "bookshelf": (1100, 5, 1235, 155),
    "plant_palm": (880, 155, 962, 255), "plant_monstera": (960, 160, 1032, 255), "plant_snake": (1024, 160, 1070, 255),
    "plant_bonsai": (1128, 170, 1190, 255), "plant_flowers": (1186, 168, 1232, 255),
    "lamp_floor": (480, 125, 532, 265), "table_coffee": (752, 50, 876, 120),
    "rug_persian": (1118, 308, 1247, 400), "rug_diamond": (1252, 320, 1388, 400), "rug_navy": (1395, 306, 1530, 400),
    "pic_city": (8, 296, 82, 380), "pic_mountain": (88, 296, 162, 380), "pic_sunset": (164, 296, 232, 380),
    "pic_wave": (498, 294, 550, 380), "pic_mirror": (790, 284, 848, 392),
    "curtain_red": (592, 130, 682, 258), "curtain_white": (688, 130, 778, 258),
    "fridge": (674, 420, 758, 562), "stove": (388, 476, 468, 562), "sink_counter": (272, 470, 375, 562),
    "table_dining": (878, 448, 1055, 568), "kitchen_island": (1075, 458, 1250, 560),
    "bathtub": (8, 640, 158, 745), "shower": (162, 592, 256, 748), "toilet": (272, 636, 342, 742),
    "washer": (456, 646, 528, 745), "vanity": (348, 595, 435, 745),
    "bed_double": (760, 603, 920, 695), "bed_single": (736, 722, 826, 812), "wardrobe": (988, 704, 1084, 812),
    "nightstand": (1284, 752, 1334, 812), "dresser": (1198, 712, 1276, 812),
}


def cut(a, box):
    x0, y0, x1, y1 = box
    c = a[y0:y1, x0:x1].copy()
    rgb = c[:, :, :3].astype(int)
    ring = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    c0 = np.median(ring, axis=0)
    mx = rgb.max(2)
    bg = (np.abs(rgb - c0).sum(2) < 60) & (mx < 120)
    lab, _ = ndi.label(bg)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    outside = np.isin(lab, list(edge))
    fg = ndi.binary_opening(~outside, iterations=1)
    l2, n = ndi.label(fg)
    if n == 0:
        return None
    big = np.argmax(np.bincount(l2.ravel())[1:]) + 1
    fg = ndi.binary_fill_holes(l2 == big)
    c[:, :, 3] = np.where(fg, 255, 0)
    ys, xs = np.where(fg)
    return Image.fromarray(c, "RGBA").crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def main():
    a = np.array(Image.open(SRC).convert("RGBA"))
    cat = json.load(open(CAT))["objects"]
    done = 0
    for name, box in BOXES.items():
        if name not in cat:
            print("skip (not in catalogue):", name)
            continue
        W, H = cat[name]["w"], cat[name]["h"]
        im = cut(a, box)
        if im is None:
            print("empty:", name)
            continue
        k = min(W / im.width, H / im.height)
        w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
        im = im.resize((w, h), Image.LANCZOS)
        out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        out.paste(im, ((W - w) // 2, H - h), im)
        out.save(os.path.join(OBJ, name + ".png"))
        done += 1
    print("replaced", done, "pieces")


if __name__ == "__main__":
    main()
