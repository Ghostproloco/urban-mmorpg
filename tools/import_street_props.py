#!/usr/bin/env python3
"""Replaces the street props (lamps, benches, bins, trees, fountain...) with the art of raw/street_props_v2.png.
Each sprite is cut by its opaque blob, scaled to fit the ORIGINAL w x h of the catalogue entry (world.json) and glued to
the bottom-centre, so sizes, collisions and the map do not change. Only names listed in MAP are overwritten."""
import json
import os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "raw", "street_props_v2.png")
OBJ = os.path.join(ROOT, "client", "public", "assets", "world", "objects")
CAT = os.path.join(ROOT, "client", "public", "assets", "world", "world.json")

# catalogue name -> index of the blob in the sheet (blobs sorted by row, then x; see print below)
MAP = {
    "lamp_classic": 3, "lamp_curved": 5, "bollard_light": 7,
    "bench_wood": 15, "bench_park": 15, "bench_metal": 16, "bench_stone": 17,
    "trash": 18, "bin_office": 20, "recycle": 24, "arm_trash_can": 19, "arm_trash": 20,
    "dumpster_green": 22, "dumpster_blue": 23, "arm_dumpster": 21,
    "mailbox": 26, "bus_sign": 14, "parking_meter": 28,
    "vending_drinks": 31, "snack_vending": 32, "arcade_vending": 34,
    "market_stall": 36, "market_tent": 37, "bus_shelter": 13,
    "graffiti_crown": 43, "graffiti_skull": 45, "graffiti_tag": 46,
    "fence_chain": 51, "fence_grid": 52, "fence_low": 50, "hedge": 54, "barrier_yellow": 55,
    "tree_green": 57, "tree_round": 57, "tree_city": 57, "tree_red": 58, "tree_city2": 58, "pine": 59,
    "palm": 60, "palm_big": 60, "tree_orange": 62, "tree_autumn": 62, "tree_maple": 62,
    "tree_pink": 63, "tree_sakura": 63, "tree_cherry": 63,
    "bush1": 66, "bush2": 66, "bush_round": 66, "bush_red": 67, "bush_purple": 67, "bush_white": 66,
    "planter_pink": 68, "planter_orange": 69, "planter_yellow": 69, "planter_long": 70, "planter_purple": 71,
    "planter_flowers": 70, "planter_vines": 72,
    "rocks": 74, "log": 77, "stump": 78, "fountain": 79, "statue": 80,
}


def blobs(a):
    m = ndi.binary_closing(a[:, :, 3] >= 235, iterations=2)
    lab, _ = ndi.label(m)
    sizes = np.bincount(lab.ravel())[1:]
    out = [(i + 1, sl) for i, sl in enumerate(ndi.find_objects(lab)) if sizes[i] > 350]
    out.sort(key=lambda t: (round((t[1][0].start + t[1][0].stop) / 2 / 110), t[1][1].start))
    return lab, out


def main():
    a = np.array(Image.open(SRC).convert("RGBA"))
    lab, bx = blobs(a)
    if len(bx) != 90:
        raise SystemExit(f"expected 90 blobs, found {len(bx)}")
    cat = json.load(open(CAT))["objects"]
    done = 0
    for name, idx in MAP.items():
        if name not in cat:
            print("skip (not in catalogue):", name)
            continue
        W, H = cat[name]["w"], cat[name]["h"]
        lbl, sl = bx[idx]
        m = ndi.binary_fill_holes(lab[sl] == lbl)
        crop = a[sl].copy()
        crop[:, :, 3] = np.where(m, 255, 0)
        im = Image.fromarray(crop, "RGBA")
        k = min(W / im.width, H / im.height)
        w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
        im = im.resize((w, h), Image.LANCZOS)
        out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        out.paste(im, ((W - w) // 2, H - h), im)
        out.save(os.path.join(OBJ, name + ".png"))
        done += 1
    print("replaced", done, "props")


if __name__ == "__main__":
    main()
