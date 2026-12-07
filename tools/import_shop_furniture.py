#!/usr/bin/env python3
"""Shop/bank furniture from raw/interior_shops_v2.png (hand-measured boxes, same method as import_home_furniture.py)."""
import json
import os
import numpy as np
from PIL import Image
from import_home_furniture import cut, OBJ, CAT, ROOT

SRC = os.path.join(ROOT, "raw", "interior_shops_v2.png")
BOXES = {
    "bank_counter": (8, 26, 194, 104), "reception": (538, 24, 720, 102), "register": (10, 138, 100, 220),
    "arm_register": (10, 138, 100, 220), "clothes_rack": (10, 268, 130, 404), "mannequin": (524, 252, 572, 410),
    "arm_mannequin_vest": (578, 252, 640, 410), "cafe_table": (6, 428, 140, 534), "glass_cabinet": (796, 424, 957, 532),
    "wine_rack": (744, 116, 874, 238), "pantry": (876, 116, 998, 238), "ad_vault_door": (1282, 544, 1528, 702),
    "crate_stack": (964, 884, 1032, 992), "crate": (1040, 848, 1114, 916), "storage_shelf": (1214, 828, 1376, 982),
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
