#!/usr/bin/env python3
"""Cuts the 10 ready-made storefronts out of raw/shops_exterior_v2.png into client/public/assets/world/fronts/<id>.png.
The sheet has a soft semi-transparent backdrop: the facades are the big opaque blobs (alpha >= 240). Each is cut with its
own silhouette (holes filled), so nothing of the backdrop leaks. Prints the size of each cut (needed in shared/src/fronts.ts)."""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "raw", "shops_exterior_v2.png")
OUT = os.path.join(ROOT, "client", "public", "assets", "world", "fronts")
IDS = ["clothes", "cafe", "food", "hats", "weapons", "pharmacy", "cars", "bank", "police", "hospital"]  # row 1, then row 2, left to right


def main():
    im = Image.open(SRC).convert("RGBA")
    a = np.array(im)
    mask = ndi.binary_closing(a[:, :, 3] >= 240, iterations=3)
    lab, n = ndi.label(mask)
    sizes = np.bincount(lab.ravel())[1:]
    boxes = []
    for i, sl in enumerate(ndi.find_objects(lab)):
        if sizes[i] > 40000:
            boxes.append((i + 1, sl))
    if len(boxes) != 10:
        raise SystemExit(f"expected 10 storefronts, found {len(boxes)}")
    boxes.sort(key=lambda b: (0 if b[1][0].start < 300 else 1, b[1][1].start))
    os.makedirs(OUT, exist_ok=True)
    for fid, (lbl, sl) in zip(IDS, boxes):
        m = ndi.binary_fill_holes(lab[sl] == lbl)
        crop = a[sl].copy()
        crop[:, :, 3] = np.where(m, 255, 0)
        Image.fromarray(crop, "RGBA").save(os.path.join(OUT, fid + ".png"))
        print(f"{fid}: {crop.shape[1]}x{crop.shape[0]}")


if __name__ == "__main__":
    main()
