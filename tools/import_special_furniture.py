#!/usr/bin/env python3
"""Gang hideout, casino and club pieces from raw/interior_special_v2.png (hand-measured boxes, same method as import_home_furniture.py)."""
import json
import os
import numpy as np
from PIL import Image
from import_home_furniture import cut, OBJ, CAT, ROOT

SRC = os.path.join(ROOT, "raw", "interior_special_v2.png")
BOXES = {
    "bs_safe_0": (584, 214, 666, 336), "bs_safe_1": (675, 214, 757, 336), "bs_safe_2": (767, 214, 849, 336),
    "bs_safe_3": (861, 214, 963, 336), "safe": (584, 214, 666, 336),
    "bs_sandbags_0": (966, 214, 1078, 264), "bs_map_table": (404, 206, 574, 342), "ev_palm": (14, 884, 102, 1002),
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
