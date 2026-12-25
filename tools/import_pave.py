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

# ---- lawn tufts hanging over dirt, sand or anything without a stone rim (only the green pixels are kept) ----
def green_only(im, axis, flip):
    a = np.asarray(im.convert("RGBA")).astype(float).copy()
    g = (a[..., 1] > a[..., 0] + 12) & (a[..., 1] > a[..., 2] + 20)
    a[..., 3] = np.where(g, 255, 0)
    return Image.fromarray(a.astype(np.uint8))
green_only(crop(E, 0, 0, .14, .515, .99, .575, (T, 5)), 0, False).save(OUT / "tuft_n.png")       # lawn above
green_only(crop(E, 2, 1, .17, .47, .99, .60, (T, 10)), 0, True).save(OUT / "tuft_s.png")          # lawn below
green_only(crop(E, 2, 2, .49, .07, .585, .97, (6, T)), 1, False).save(OUT / "tuft_w.png")         # lawn on the left

# ---- pavements with a softer contrast, so they stay in the background ----
GR = ROOT / "client/public/assets/world/ground"
def calm(im, keep, tint=None):
    a = np.asarray(im.convert("RGB")).astype(float); m = np.median(a, axis=(0, 1)) * .6 + a.mean(axis=(0, 1)) * .4
    if tint is not None: m = np.array(tint, float)
    return Image.fromarray((m + (a - a.mean(axis=(0, 1))) * keep).clip(0, 255).astype(np.uint8))
gr = lambda n: Image.open(GR / f"{n}.png").convert("RGB").resize((T, T), Image.Resampling.LANCZOS)
calm(gr("brick_paving"), .5, (150, 92, 78)).save(OUT / "brick.png")
calm(gr("cobble1"), .5, (172, 160, 148)).save(OUT / "fan.png")
calm(crop(G, 7, 5, .06, .06, .94, .94, (T, T)), .75).save(OUT / "planks.png")
# loose ground and water repeat every 2 tiles instead of every one; the overlap is blended only at the borders
def wide(r, c, keep, tint=None):
    B = 18; a = np.asarray(crop(G, r, c, .07, .07, .93, .93, (2 * T + B, 2 * T + B))).astype(float); t = np.linspace(0, 1, B)
    out = a[:2 * T, :].copy(); k = t[:, None, None]; out[:B] = a[:B] * k + a[2 * T:] * (1 - k)
    a = out; out = a[:, :2 * T].copy(); k = t[None, :, None]; out[:, :B] = a[:, :B] * k + a[:, 2 * T:] * (1 - k)
    return calm(Image.fromarray(out.astype(np.uint8)), keep, tint)
mean = lambda n: np.asarray(gr(n)).astype(float).mean(axis=(0, 1))
wide(5, 0, .8, mean("grass1")).save(OUT / "lawn.png")
wide(7, 3, .55, mean("water1")).save(OUT / "water.png")
wide(7, 0, .6, mean("sand")).save(OUT / "sand.png")
calm(gr("dirt"), .8).save(OUT / "dirt.png")

calm(gr("asphalt"), .7, (74, 70, 80)).save(OUT / "roof.png")

# ---- indoor floors: quieter veins and one thin joint per slab ----
def floor(n, keep, tint=None, joint=0):
    a = np.asarray(calm(gr(n), keep, tint)).astype(float)
    if joint: a[-1, :] -= joint; a[:, -1] -= joint; a[0, :-1] += joint * .4; a[:-1, 0] += joint * .4
    Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(OUT / f"in_{n}.png")
floor("fl_marble_white", .28, (222, 219, 216), 22); floor("fl_marble_black", .34, (52, 50, 58), 16); floor("fl_marble_gold", .42, (58, 52, 50), 16)
floor("fl_ad_marble", .6, (44, 46, 60), 14); floor("fl_stone", .5); floor("fl_checker", .9, (140, 134, 132)); floor("fl_walnut", .75); floor("fl_herring", .75); floor("fl_oak", .8); floor("fl_ev_parquet", .7)
# ---- shop awnings (the sheet has a glowing backdrop: keep what is inside the drawn outline) ----
S = Image.open(ROOT / "raw/shops_exterior_v2.png").convert("RGB"); sw, sh = S.size
from PIL import ImageDraw
for k, name in enumerate(["red", "green", "blue", "wine", "black", "gold"]):
    x0 = [.004, .179, .341, .510, .676, .840][k]; w = .162
    im = S.crop((round(x0 * sw), round(.848 * sh), round((x0 + w) * sw), round(.955 * sh))).resize((168, 66), Image.Resampling.LANCZOS)
    a = np.asarray(im).astype(int); dark = a.sum(axis=2) < 150            # the outline
    al = np.zeros(dark.shape, np.uint8)
    for x in range(dark.shape[1]):
        ys = np.nonzero(dark[:, x])[0]
        if len(ys) > 1 and ys[-1] - ys[0] > 18: al[ys[0]:ys[-1] + 1, x] = 255
    import cv2
    _, lab, st, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(al, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)))
    al = np.where(lab == 1 + st[1:, 4].argmax(), al, 0).astype(np.uint8)
    out = np.dstack([np.asarray(im), al]); Image.fromarray(out).save(OUT / f"awning_{name}.png")
print("pave pieces:", len(list(OUT.glob("*.png"))))
