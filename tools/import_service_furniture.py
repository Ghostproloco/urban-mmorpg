#!/usr/bin/env python3
"""Hospital / gym / club / school / library pieces from raw/interior_services_v2.png (hand-measured boxes, same method as import_home_furniture.py)."""
import json
import os
import numpy as np
from PIL import Image
from import_home_furniture import cut, OBJ, CAT, ROOT

SRC = os.path.join(ROOT, "raw", "interior_services_v2.png")
BOXES = {
    "bed_hospital": (12, 38, 152, 162), "first_aid": (548, 162, 612, 238), "treadmill": (736, 572, 824, 652),
    "weight_bench": (904, 562, 1012, 652), "dumbbells": (1026, 568, 1138, 648), "dj_booth": (1034, 818, 1218, 910),
    "bar": (1234, 738, 1502, 900), "ev_stage": (674, 758, 1022, 912), "ev_sofa_corner": (1164, 916, 1472, 1002),
    "ev_discoball": (1094, 732, 1152, 822), "lockers": (1226, 394, 1292, 522), "ad_trophies": (1430, 396, 1527, 520),
    "ev_rope_a": (1088, 922, 1142, 1002), "ad_shelf": (16, 758, 142, 908),
}

def main():
    a = np.array(Image.open(SRC).convert("RGBA"))
    cat = json.load(open(CAT))["objects"]
    n = 0
    for name, box in BOXES.items():
        if name not in cat: print("skip", name); continue
        W, H = cat[name]["w"], cat[name]["h"]
        im = cut(a, box)
        if im is None: print("empty", name); continue
        k = min(W / im.width, H / im.height)
        w, h = max(1, round(im.width * k)), max(1, round(im.height * k))
        im = im.resize((w, h), Image.LANCZOS)
        out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        out.paste(im, ((W - w) // 2, H - h), im)
        out.save(os.path.join(OBJ, name + ".png")); n += 1
    print("replaced", n)

if __name__ == "__main__":
    main()
