"""Cut the weapon and hand sheets into game sprites.

Weapons (raw/parts_weapons_melee.png, raw/parts_weapons_guns.png):
  The sheets come with inconsistent views (some "front/back" views are thin slivers and some side views point the wrong
  way), so ONE good side view per weapon is chosen and normalised to point RIGHT. Every direction in the game is made
  from that sprite by flipping and rotating it at run time, with the grip point stored in weapons.json.
Hands (raw/parts_hands.png): right hands, 6 poses x 4 views, cut and scaled to small game sprites.

Usage (from the repo root): python3 tools/build_weapon_parts.py raw client/public/assets/weapons
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import process_characters as pc

# id, sheet, row, length in game px (longest side), grip as a fraction of the sprite box (x from the rear, y from the top) or None = automatic
MELEE = [("bat", 0, 30, (0.10, None)), ("wrench", 1, 24, (0.12, None)), ("sword", 2, 32, (0.20, None)),
         ("pan", 3, 22, (0.10, None)), ("skateboard", 4, 26, (0.12, None)), ("knife", 5, 17, (0.20, None))]
GUNS = [("pistol", 0, 14, (0.28, 0.66)), ("revolver", 1, 17, (0.25, 0.62)), ("smg", 2, 17, (0.28, 0.58)),
        ("shotgun", 3, 34, (0.30, 0.50)), ("rifle", 4, 34, (0.27, 0.55)), ("laser", 5, 17, (0.40, 0.62))]
HAND_POSES = ["open", "fist", "grip_v", "grip_h", "trigger", "cup"]
HAND_VIEWS = ["south", "north", "west", "east"]
HI = 1.9                          # weapons are cut at 1.9x the old size and drawn at scale 1 (sharper than enlarging 14 px sprites)
HAND_PX = 11                      # hand width in game px
HAND_FRAME = 16


def figures(path, rows, cols=4):
    a = np.array(Image.open(path).convert("RGBA"))
    m = a[..., 3] > 110
    lab, n = ndimage.label(m, structure=np.ones((3, 3)))
    sizes = ndimage.sum(m, lab, range(1, n + 1))
    ch, cw = a.shape[0] / rows, a.shape[1] / cols
    out = {}
    for i, s in enumerate(sizes):
        if s < 0.04 * sizes.max():
            continue
        ys, xs = np.nonzero(lab == i + 1)
        r, c = int(((ys.min() + ys.max()) / 2) // ch), int(((xs.min() + xs.max()) / 2) // cw)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        cut = a[y0:y1, x0:x1].copy()
        keep = ndimage.binary_fill_holes(lab[y0:y1, x0:x1] == i + 1)
        cut[..., 3] = np.where(keep, 255, 0)
        cut[~keep] = 0
        out.setdefault((r, c), []).append(cut)
    return out


def points_right(cut):
    """Guns: the grip hangs below the REAR half, so the rear is where the lower part of the silhouette is."""
    al = cut[..., 3] > 0
    ys, xs = np.nonzero(al)
    mid = ys.min() + (ys.max() - ys.min()) * 0.55
    low = xs[ys > mid]
    return low.mean() < (xs.min() + xs.max()) / 2


def tidy(cut, length):
    h, w = cut.shape[:2]
    s = length / max(h, w)
    sp = pc.downscale(cut, s)
    ys, xs = np.nonzero(sp[..., 3])
    sp = sp[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    return sp, s


def grip_point(sp, gx, gy):
    h, w = sp.shape[:2]
    x = int(round(gx * (w - 1)))
    if gy is None:                       # centre of the silhouette at that column
        col = np.nonzero(sp[:, min(w - 1, x), 3])[0]
        y = float(np.median(col)) if len(col) else h / 2
    else:
        y = gy * (h - 1)
    return [x, int(round(y))]


def build(src, dst):
    os.makedirs(dst, exist_ok=True)
    meta = {}
    melee = figures(os.path.join(src, "parts_weapons_melee.png"), 6)
    guns = figures(os.path.join(src, "parts_weapons_guns.png"), 6)
    for wid, row, length, (gx, gy) in MELEE:
        cut = melee[(row, 3)][0]                       # column 4 = pointing right in every row of this sheet
        sp, s = tidy(cut, length * HI)
        Image.fromarray(sp).save(os.path.join(dst, f"{wid}.png"))
        meta[wid] = {"w": sp.shape[1], "h": sp.shape[0], "grip": grip_point(sp, gx, gy), "kind": "melee", "sc": 1}
        Image.fromarray(pc.downscale(cut, 56 / max(cut.shape[:2]))).save(os.path.join(dst, f"{wid}_icon.png"))
    for wid, row, length, (gx, gy) in GUNS:
        side = [f for c in range(4) for f in guns.get((row, c), []) if f.shape[1] > f.shape[0] * 1.15]
        cut = max(side, key=lambda f: f.shape[0] * f.shape[1])
        if not points_right(cut):
            cut = cut[:, ::-1].copy()
        sp, s = tidy(cut, length * HI)
        Image.fromarray(sp).save(os.path.join(dst, f"{wid}.png"))
        meta[wid] = {"w": sp.shape[1], "h": sp.shape[0], "grip": grip_point(sp, gx, gy), "kind": "gun", "sc": 1}
        Image.fromarray(pc.downscale(cut, 56 / max(cut.shape[:2]))).save(os.path.join(dst, f"{wid}_icon.png"))
    # hands
    hands = figures(os.path.join(src, "parts_hands.png"), 6)
    sheet = np.zeros((HAND_FRAME * len(HAND_POSES), HAND_FRAME * 4, 4), np.uint8)
    hmeta = {}
    for r, pose in enumerate(HAND_POSES):
        for c, view in enumerate(HAND_VIEWS):
            cut = hands[(r, c)][0]
            sp = pc.downscale(cut, HAND_PX / cut.shape[1])
            h, w = sp.shape[:2]
            h = min(h, HAND_FRAME); w = min(w, HAND_FRAME)
            ox, oy = (HAND_FRAME - w) // 2, (HAND_FRAME - h) // 2
            m = sp[:h, :w, 3] > 0
            cell = sheet[r * HAND_FRAME:(r + 1) * HAND_FRAME, c * HAND_FRAME:(c + 1) * HAND_FRAME]
            cell[oy:oy + h, ox:ox + w][m] = sp[:h, :w][m]
            hmeta[f"{pose}_{view}"] = [r * 4 + c]
    Image.fromarray(sheet).save(os.path.join(dst, "hands.png"))
    json.dump({"weapons": meta, "hands": {"frame": HAND_FRAME, "poses": HAND_POSES, "views": HAND_VIEWS}},
              open(os.path.join(dst, "weapons.json"), "w"), indent=1)
    return meta


if __name__ == "__main__":
    m = build(sys.argv[1], sys.argv[2])
    for k, v in m.items():
        print(k, v)
