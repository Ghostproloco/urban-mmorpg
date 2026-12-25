"""Cuts the clean street pieces out of the owner's sheets for the composed ground (client/src/world/StreetGround.ts).

raw/ground_edges_v2.png -> slab_0..4 (plain sidewalk slabs), bed_n / bed_s / bed_w (stone rim with grass tufts)
raw/city_ground_v2.png  -> curb_n (kerb seen from the front, road below it), curb_s (its top only), curb_w (kerb on the left of the road)
No art is drawn here, only cropped, resized and softened. Usage: python3 tools/import_pave.py
"""
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "client/public/assets/world/pave"; OUT.mkdir(parents=True, exist_ok=True)
E = Image.open(ROOT / "raw/ground_edges_v2.png").convert("RGB")
G = Image.open(ROOT / "raw/city_ground_v2.png").convert("RGB")
T = 48

def crop(im, r, c, x0, y0, x1, y1, size):
    """x0..y1 are fractions of the sheet cell (r, c)"""
    w, h = im.width / 8, im.height / 8
    return im.crop((round((c + x0) * w), round((r + y0) * h), round((c + x1) * w), round((r + y1) * h))).resize(size, Image.Resampling.LANCZOS)

def slab(r, c, box, k):
    a = np.asarray(crop(E, r, c, *box, (T, T))).astype(float)
    # flatten: the slab keeps a third of its own mottling, so nothing on it shouts when it repeats
    mean = np.array([178, 169, 168.])
    a = mean + (a - np.median(a, axis=(0, 1))) * .34
    a = np.clip(a, mean - 16, mean + 9)
    # joints: one soft dark line on the right and bottom edges, a faint light one on the left and top
    a[:, -1] = mean - 30; a[-1, :] = mean - 30
    a[:-1, 0] = mean + 9; a[0, :-1] = mean + 9
    Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(OUT / f"slab_{k}.png")

for k, (r, c, box) in enumerate([
    (0, 1, (.17, .09, .59, .54)), (0, 1, (.65, .14, .95, .52)), (0, 6, (.03, .08, .44, .41)),
    (0, 6, (.50, .08, .91, .40)), (0, 6, (.03, .56, .36, .95))]):
    slab(r, c, box, k)

crop(G, 2, 0, .03, .075, .97, .285, (T, 11)).save(OUT / "curb_n.png")
crop(G, 2, 0, .03, .075, .97, .180, (T, 6)).save(OUT / "curb_s.png")
crop(G, 2, 1, .325, .075, .510, .99, (9, T)).save(OUT / "curb_w.png")

def rim(im, axis, flip):
    """grass side fades out so the tufts melt into the lawn underneath; stone stays solid"""
    a = np.asarray(im.convert("RGBA")).astype(float).copy()
    n = a.shape[axis]; ramp = np.clip(np.arange(n) / (n * .38), 0, 1)
    if flip: ramp = ramp[::-1]
    green = (a[..., 1] > a[..., 0] + 14) & (a[..., 1] > a[..., 2] + 14)
    fade = ramp[:, None] if axis == 0 else ramp[None, :]
    a[..., 3] = np.where(green, 255 * np.broadcast_to(fade, green.shape), 255 * np.clip(np.broadcast_to(fade, green.shape) * 1.6, 0, 1))
    return Image.fromarray(a.astype(np.uint8))

rim(crop(E, 0, 1, .17, .565, .99, .73, (T, 13)), 0, True).save(OUT / "bed_n.png")      # lawn below, pavement above
rim(crop(E, 0, 0, .14, .47, .99, .650, (T, 13)), 0, False).save(OUT / "bed_s.png")     # lawn above, pavement below
rim(crop(E, 0, 2, .465, .07, .650, .97, (13, T)), 1, False).save(OUT / "bed_e.png")    # lawn left, pavement right (west = mirrored)
print("pave pieces:", len(list(OUT.glob("*.png"))))
