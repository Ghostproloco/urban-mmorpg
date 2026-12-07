#!/usr/bin/env python3
"""NEW street/park objects from raw/street_props_v2.png (same blob cutting as import_street_props.py), registered in
world.json as `st_*` (idempotent): hydrant, phone booth, newspaper stand, bike rack, picnic table, BBQ, swings, playground..."""
import json
import os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from import_street_props import blobs, SRC, OBJ, CAT

# name: (blob index, scale, kind)
ITEMS = {
    "st_hydrant": (27, 0.55, "prop"), "st_phone": (29, 0.6, "prop"), "st_news": (30, 0.6, "prop"),
    "st_bikes": (39, 0.45, "prop"), "st_picnic": (87, 0.6, "prop"), "st_bbq": (88, 0.55, "prop"),
    "st_swing": (85, 0.7, "prop"), "st_playground": (82, 0.8, "prop"), "st_seesaw": (86, 0.7, "prop"),
    "st_hoop": (83, 0.55, "prop"), "st_well": (81, 0.6, "prop"), "st_scooter": (89, 0.5, "prop"),
    "st_stall_food": (35, 0.6, "prop"), "st_stall_clothes": (38, 0.6, "prop"),
}


def main():
    a = np.array(Image.open(SRC).convert("RGBA"))
    lab, bx = blobs(a)
    meta = json.load(open(CAT))
    for name, (idx, k, kind) in ITEMS.items():
        lbl, sl = bx[idx]
        m = ndi.binary_fill_holes(lab[sl] == lbl)
        crop = a[sl].copy()
        crop[:, :, 3] = np.where(m, 255, 0)
        im = Image.fromarray(crop, "RGBA")
        w, h = max(8, round(im.width * k)), max(8, round(im.height * k))
        im.resize((w, h), Image.LANCZOS).save(os.path.join(OBJ, name + ".png"))
        meta["objects"][name] = {"file": f"objects/{name}.png", "w": w, "h": h, "kind": kind, "body": [max(8, int(w * 0.7)), 10]}
    json.dump(meta, open(CAT, "w"), ensure_ascii=False, indent=1)
    print("added", len(ITEMS), "objects")


if __name__ == "__main__":
    main()
