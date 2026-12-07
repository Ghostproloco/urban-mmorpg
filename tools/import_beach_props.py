#!/usr/bin/env python3
"""NEW beach/park objects from raw/beach_park_v2.png (black backdrop: removed by flood from the box border).
Adds the sprites to client/public/assets/world/objects/ and registers them in world.json as `bch_*` (idempotent)."""
import json
import os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "raw", "beach_park_v2.png")
OBJ = os.path.join(ROOT, "client", "public", "assets", "world", "objects")
CAT = os.path.join(ROOT, "client", "public", "assets", "world", "world.json")

# name: (box, scale, kind)   kind: prop (blocks a little at its base) | plant | decal (flat on the ground) | tree
S = 0.62
ITEMS = {
    "bch_umbrella_red": ((7, 9, 107, 118), S, "prop"), "bch_umbrella_blue": ((115, 9, 215, 118), S, "prop"),
    "bch_umbrella_yellow": ((216, 9, 314, 118), S, "prop"), "bch_umbrella_green": ((318, 9, 416, 118), S, "prop"),
    "bch_umbrella_pink": ((418, 9, 516, 118), S, "prop"), "bch_umbrella_purple": ((518, 9, 612, 118), S, "prop"),
    "bch_lounger_blue": ((610, 15, 692, 112), S, "prop"), "bch_lounger_white": ((695, 15, 778, 112), S, "prop"),
    "bch_towel_red": ((966, 15, 1043, 115), 0.5, "decal"), "bch_towel_blue": ((1042, 15, 1114, 116), 0.5, "decal"),
    "bch_towel_yellow": ((1116, 15, 1187, 116), 0.5, "decal"), "bch_towel_green": ((1189, 15, 1253, 115), 0.5, "decal"),
    "bch_surf_1": ((26, 126, 71, 253), 0.6, "prop"), "bch_surf_2": ((78, 125, 126, 253), 0.6, "prop"),
    "bch_surf_3": ((133, 126, 177, 253), 0.6, "prop"), "bch_surf_4": ((188, 126, 231, 253), 0.6, "prop"),
    "bch_volleyball": ((352, 138, 548, 253), 0.7, "prop"), "bch_hut": ((560, 116, 757, 255), 0.85, "prop"),
    "bch_lifeguard": ((771, 117, 931, 256), 0.8, "prop"),
    "bch_sandcastle_1": ((928, 144, 1024, 241), 0.45, "plant"), "bch_sandcastle_2": ((1026, 136, 1123, 242), 0.45, "plant"),
    "bch_starfish": ((1459, 145, 1513, 202), 0.4, "decal"), "bch_shell": ((1322, 151, 1380, 193), 0.4, "decal"),
    "bch_palm_1": ((5, 271, 105, 404), 0.85, "tree"), "bch_palm_2": ((112, 270, 209, 402), 0.85, "tree"),
    "bch_palm_3": ((212, 269, 306, 402), 0.85, "tree"), "bch_palm_4": ((313, 269, 401, 403), 0.85, "tree"),
    "bch_tiki": ((410, 261, 612, 401), 0.85, "prop"),
    "bch_stand_red": ((625, 276, 770, 395), 0.8, "prop"), "bch_stand_blue": ((776, 276, 913, 395), 0.8, "prop"),
    "bch_buoy_red": ((926, 309, 961, 374), 0.6, "decal"), "bch_buoy_yellow": ((975, 309, 1010, 373), 0.6, "decal"),
    "bch_lifebuoy": ((1066, 313, 1118, 364), 0.5, "decal"),
    "bch_kayak": ((1175, 299, 1278, 366), 0.7, "decal"), "bch_jetski": ((1280, 304, 1400, 381), 0.7, "decal"),
    "bch_sailboat": ((1405, 242, 1529, 380), 0.9, "decal"),
    "bch_blanket_red": ((7, 415, 114, 520), 0.55, "decal"), "bch_blanket_blue": ((119, 431, 211, 522), 0.55, "decal"),
    "bch_blanket_yellow": ((225, 428, 313, 521), 0.55, "decal"), "bch_blanket_green": ((314, 423, 420, 519), 0.55, "decal"),
    "bch_gazebo": ((1325, 400, 1500, 530), 0.9, "prop"), "bch_pergola": ((1050, 400, 1305, 531), 0.7, "prop"),
}


def cut(a, box):
    x0, y0, x1, y1 = box
    c = a[y0:y1, x0:x1].copy()
    mx = c[:, :, :3].astype(int).max(2)
    bg = mx < 46
    lab, _ = ndi.label(bg)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    outside = np.isin(lab, list(edge))
    fg = ndi.binary_opening(~outside, iterations=1)
    l2, n = ndi.label(fg)
    if n == 0:
        return None
    sizes = np.bincount(l2.ravel())[1:]
    keep = np.isin(l2, [i + 1 for i, s in enumerate(sizes) if s > 0.05 * sizes.max()])
    fg = ndi.binary_fill_holes(keep)
    c[:, :, 3] = np.where(fg, 255, 0)
    ys, xs = np.where(fg)
    return Image.fromarray(c, "RGBA").crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def main():
    a = np.array(Image.open(SRC).convert("RGBA"))
    meta = json.load(open(CAT))
    for name, (box, k, kind) in ITEMS.items():
        im = cut(a, box)
        if im is None:
            print("empty", name)
            continue
        w, h = max(8, round(im.width * k)), max(8, round(im.height * k))
        im.resize((w, h), Image.LANCZOS).save(os.path.join(OBJ, name + ".png"))
        e = {"file": f"objects/{name}.png", "w": w, "h": h, "kind": kind}
        if kind in ("prop", "plant"):
            e["body"] = [max(8, int(w * 0.7)), 10]
        elif kind == "tree":
            e["body"] = [12, 8]
        meta["objects"][name] = e
    json.dump(meta, open(CAT, "w"), ensure_ascii=False, indent=1)
    print("added", len(ITEMS), "objects")


if __name__ == "__main__":
    main()
