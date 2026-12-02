"""Extract every individual sprite/tile from the AI-generated tileset sheets.

The sheets are not grid aligned, but each item sits on a soft semi-transparent
halo.  We threshold alpha, label connected components and export each one as a
clean PNG (binary alpha, original colours) plus a JSON index with bounding boxes.
Usage: python3 tools/extract_tilesets.py raw out/extracted
"""
import json, sys, os
import numpy as np
from PIL import Image
from scipy import ndimage

SHEETS = ["tileset_city_a", "tileset_buildings", "tileset_city_b", "tileset_city_c",
          "interior_furniture", "interior_floors_a", "interior_walls_a", "interior_decor_a", "interior_stairs_doors",
          "interior_floors_b", "interior_walls_b", "interior_decor_b", "interior_kitchen_bath",
          "pack_outdoor_1", "pack_outdoor_2", "pack_outdoor_3", "pack_outdoor_4", "pack_outdoor_5", "pack_outdoor_6"]
# sheets whose background is a soft semi-opaque blur need a higher alpha threshold
THRESHOLDS = {"interior_floors_b": 235, "interior_walls_b": 235, "pack_outdoor_3": 120, "pack_outdoor_4": 175, "pack_outdoor_6": 200}

def extract(src_dir, out_dir, alpha_thr=150, min_area=180):
    os.makedirs(out_dir, exist_ok=True)
    index = {}
    for name in SHEETS:
        im = np.array(Image.open(os.path.join(src_dir, name + ".png")).convert("RGBA"))
        mask = im[..., 3] > THRESHOLDS.get(name, alpha_thr)
        mask = ndimage.binary_opening(mask, iterations=1)
        lab, n = ndimage.label(mask)
        objs = ndimage.find_objects(lab)
        items = []
        for i, sl in enumerate(objs):
            if sl is None: continue
            ys, xs = sl
            h, w = ys.stop - ys.start, xs.stop - xs.start
            area = int((lab[sl] == i + 1).sum())
            if area < min_area or w < 10 or h < 10: continue
            items.append((ys.start, xs.start, h, w, i + 1, area))
        # reading order: rows of ~40px then x
        items.sort(key=lambda t: (t[0] // 40, t[1]))
        out = []
        for k, (y, x, h, w, lid, area) in enumerate(items):
            crop = im[y:y + h, x:x + w].copy()
            m = lab[y:y + h, x:x + w] == lid
            m = ndimage.binary_fill_holes(m)
            crop[..., 3] = np.where(m, 255, 0)
            fn = f"{name}_{k:03d}.png"
            Image.fromarray(crop).save(os.path.join(out_dir, fn))
            out.append({"id": f"{name}_{k:03d}", "file": fn, "x": int(x), "y": int(y), "w": int(w), "h": int(h),
                        "fill": round(area / (w * h), 3)})
        index[name] = out
        print(name, len(out), "items")
    with open(os.path.join(out_dir, "index.json"), "w") as f:
        json.dump(index, f, indent=1)

if __name__ == "__main__":
    extract(sys.argv[1], sys.argv[2])
