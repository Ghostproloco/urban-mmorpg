#!/usr/bin/env python3
"""Cuts the 7 assembled big buildings (left column of raw/city_buildings_v2.png) into client/public/assets/world/fronts/<id>.png.
Each crop box starts below the sheet's label pill; inside it the biggest opaque blob (alpha >= 240) is the building."""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "raw", "city_buildings_v2.png")
OUT = os.path.join(ROOT, "client", "public", "assets", "world", "fronts")
BOXES = {  # id: (x0, y0, x1, y1) on the sheet
    "office": (14, 28, 268, 168), "apartments": (8, 196, 274, 340), "warehouse": (10, 362, 286, 462),
    "garage": (10, 486, 284, 582), "church": (12, 612, 278, 700), "school": (8, 722, 302, 792), "hotel": (8, 822, 298, 915),
}


def main():
    a = np.array(Image.open(SRC).convert("RGBA"))
    os.makedirs(OUT, exist_ok=True)
    for fid, (x0, y0, x1, y1) in BOXES.items():
        crop = a[y0:y1, x0:x1].copy()
        lab, n = ndi.label(ndi.binary_closing(crop[:, :, 3] >= 240, iterations=2))
        sizes = np.bincount(lab.ravel())[1:]
        big = int(np.argmax(sizes)) + 1
        m = ndi.binary_fill_holes(lab == big)
        ys, xs = np.nonzero(m)
        crop[:, :, 3] = np.where(m, 255, 0)
        crop = crop[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        Image.fromarray(crop, "RGBA").save(os.path.join(OUT, fid + ".png"))
        print(f"{fid}: {crop.shape[1]}x{crop.shape[0]}")


if __name__ == "__main__":
    main()
