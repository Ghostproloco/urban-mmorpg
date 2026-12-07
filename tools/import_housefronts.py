#!/usr/bin/env python3
"""Cuts the 4 assembled houses (left column of raw/houses_exterior_v2.png) into client/public/assets/world/fronts/house<N>.png."""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "raw", "houses_exterior_v2.png")
OUT = os.path.join(ROOT, "client", "public", "assets", "world", "fronts")


def main():
    a = np.array(Image.open(SRC).convert("RGBA"))
    lab, _ = ndi.label(ndi.binary_closing(a[:, :, 3] >= 240, iterations=2))
    sizes = np.bincount(lab.ravel())[1:]
    found = [(i + 1, sl) for i, sl in enumerate(ndi.find_objects(lab)) if sizes[i] > 12000 and sl[1].start < 230]
    if len(found) != 4:
        raise SystemExit(f"expected 4 houses, found {len(found)}")
    found.sort(key=lambda f: f[1][0].start)
    os.makedirs(OUT, exist_ok=True)
    for n, (lbl, sl) in enumerate(found, 1):
        m = ndi.binary_fill_holes(lab[sl] == lbl)
        crop = a[sl].copy(); crop[:, :, 3] = np.where(m, 255, 0)
        Image.fromarray(crop, "RGBA").save(os.path.join(OUT, f"house{n}.png"))
        print(f"house{n}: {crop.shape[1]}x{crop.shape[0]}")


if __name__ == "__main__":
    main()
