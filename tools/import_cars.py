"""Car sprites: raw/cars_sheet.png (10 models x 4 directions + 6 rim styles) -> client/public/assets/cars/.

Layout of the sheet (reading order): rows = taxi, police, ambulance, van, pickup, jeep, convertible, hotrod,
armored, bike; columns = east, south (front), west, north (rear). Last strip = 6 wheels (spun by the game).
Writes <id>_<dir>.png, wheel_<n>.png and cars.json (sizes, wheel centres of the side views).
Usage (repo root): python3 tools/import_cars.py [--debug]
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "client/public/assets/cars")
os.makedirs(OUT, exist_ok=True)
SCALE = 0.5
IDS = ["taxi", "police", "ambulance", "van", "pickup", "jeep", "convertible", "hotrod", "armored", "bike"]
DIRS = ["east", "south", "west", "north"]

sheet = Image.open(os.path.join(ROOT, "raw/cars_sheet.png")).convert("RGBA")
a = np.asarray(sheet)
mask = a[..., 3] > 200
lab, n = ndimage.label(ndimage.binary_dilation(mask, iterations=3), structure=np.ones((3, 3)))
blobs = []
for i in range(1, n + 1):
    sel = (lab == i) & mask
    ys, xs = np.nonzero(sel)
    if len(ys) < 300: continue
    blobs.append((int(xs.min()), int(ys.min()), int(xs.max() + 1), int(ys.max() + 1), lab == i))
blobs.sort(key=lambda b: (round((b[1] + b[3]) / 2 / 60), b[0]))
assert len(blobs) == 46, len(blobs)


def cut(b, scale=SCALE):
    x0, y0, x1, y1, m = b
    t = a.copy(); t[..., 3] = np.where(m & (a[..., 3] > 200), 255, 0)
    im = Image.fromarray(t[y0:y1, x0:x1])
    im = im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.LANCZOS)
    arr = np.asarray(im).copy(); arr[..., 3] = np.where(arr[..., 3] > 128, 255, 0); arr[arr[..., 3] == 0] = 0
    return Image.fromarray(arr)


def wheels_of(im):
    """two wheel circles of a side view: dark tyre ring around a lighter rim, found by brute-force scoring"""
    arr = np.asarray(im).astype(float); H, W = arr.shape[:2]
    lum = arr[..., :3].mean(axis=2); op = arr[..., 3] > 0
    yy, xx = np.mgrid[0:H, 0:W]
    best = []
    for r in range(7, 15):
        for cy in range(int(H * .5), H - r + 2):
            for cx in range(r, W - r + 1, 1):
                d = np.hypot(xx[cy - r - 1:cy + r + 2, cx - r - 1:cx + r + 2] - cx, yy[cy - r - 1:cy + r + 2, cx - r - 1:cx + r + 2] - cy)
                sub = lum[cy - r - 1:cy + r + 2, cx - r - 1:cx + r + 2]; o = op[cy - r - 1:cy + r + 2, cx - r - 1:cx + r + 2]
                ring = (d <= r) & (d > r - 3.2); core = d <= r - 4.5
                if ring.sum() == 0 or core.sum() == 0: continue
                sc = (((sub < 75) & o)[ring]).mean() * 1.0 + (((sub > 85) & o)[core]).mean() * .8 + o[d <= r].mean() * .5
                best.append((sc, cx, cy, r))
    best.sort(reverse=True)
    picked = []
    for sc, cx, cy, r in best:
        if all(abs(cx - px) > 1.6 * max(r, pr) for _, px, _, pr in picked): picked.append((sc, cx, cy, r))
        if len(picked) == 2: break
    return [(0, x, y, r) for _, x, y, r in picked]


# hand-measured where the detector is fooled (hazard stripes, a rider's boots...)
FIX = {("armored", "east"): [[28, 51.7, 10], [105, 51.7, 10]], ("armored", "west"): [[24, 51.7, 10], [98, 52, 10]],
       ("bike", "east"): [[20, 55, 13], [75, 55, 13]], ("bike", "west"): [[15, 55, 13], [73, 55, 13]]}
meta = {"scale": SCALE, "cars": {}, "wheels": 6}
dbg = []
for r, cid in enumerate(IDS):
    entry = {}
    for c, d in enumerate(DIRS):
        im = cut(blobs[r * 4 + c])
        im.save(os.path.join(OUT, f"{cid}_{d}.png"))
        e = {"file": f"{cid}_{d}.png", "w": im.width, "h": im.height}
        if d in ("east", "west"):
            ws = wheels_of(im)
            e["wheels"] = FIX.get((cid, d)) or sorted([[round(x, 1), round(y, 1), round(rad, 1)] for _, x, y, rad in ws])
            dbg.append((cid, d, im, e["wheels"]))
        entry[d] = e
    meta["cars"][cid] = entry
for i in range(6):
    im = cut(blobs[40 + i])
    side = max(im.size); sq = Image.new("RGBA", (side, side)); sq.alpha_composite(im, ((side - im.width) // 2, (side - im.height) // 2))
    sq.save(os.path.join(OUT, f"wheel_{i}.png"))
json.dump(meta, open(os.path.join(OUT, "cars.json"), "w"), indent=1)
bad = [(cid, d, w) for cid, d, _, w in dbg if len(w) != 2]
print("cars:", len(IDS), "wheel detection problems:", bad)
if "--debug" in sys.argv:
    S = 3; rows = Image.new("RGBA", (2 * 140 * S, 10 * 60 * S), (70, 70, 70, 255))
    for k, (cid, d, im, ws) in enumerate(dbg):
        big = im.resize((im.width * S, im.height * S), Image.NEAREST); dr = ImageDraw.Draw(big)
        for x, y, rad in ws: dr.ellipse([(x - rad) * S, (y - rad) * S, (x + rad) * S, (y + rad) * S], outline=(0, 255, 0, 255))
        rows.alpha_composite(big, ((k % 2) * 140 * S, (k // 2) * 60 * S))
    rows.save(os.environ.get("DBG", "/tmp/cars_dbg.png"))
