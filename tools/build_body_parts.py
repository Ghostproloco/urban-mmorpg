"""Assemble the hand-less body sheets (raw/parts_body_*.png) into game frames.

Sources are four 4x4 sheets (columns = south, north, west, east):
  move_a  : idle, walk1, walk2, walk3          move_b : walk4, run1, run2, run3
  combat_a: sit, knocked-out, hit, wind-up     combat_b: swing, thrust, aim, reload
Every figure is cut out by its silhouette, scaled so that all sheets share one neck size, and pasted into
an 80x72 frame. The head attach point (the skin-coloured neck stub) is stored per frame in characters.json.

Usage (from the repo root): python3 tools/build_body_parts.py raw client/public/assets/characters
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import process_characters as pc

ROWS = ["idle", "walk1", "walk2", "walk3", "walk4", "run1", "run2", "run3", "attack", "hold", "sit", "dead",
        "hit", "windup", "thrust", "aim", "reload"]
SRC = {  # animation row -> (sheet, row inside the sheet)
    "idle": ("move_a", 0), "walk1": ("move_a", 1), "walk2": ("move_a", 2), "walk3": ("move_a", 3),
    "walk4": ("move_b", 0), "run1": ("move_b", 1), "run2": ("move_b", 2), "run3": ("move_b", 3),
    "attack": ("combat_b", 0), "hold": ("move_a", 0), "sit": ("combat_a", 0), "dead": ("combat_a", 1),
    "hit": ("combat_a", 2), "windup": ("combat_a", 3), "thrust": ("combat_b", 1), "aim": ("combat_b", 2),
    "reload": ("combat_b", 3),
}
DIRS = ["south", "north", "west", "east"]
FRAME_W, FRAME_H = 80, 72
FEET = (40, 68)
IDLE_H = 50                      # idle figure height in game px
FACTOR_OVERRIDE = {}             # sheet -> manual scale multiplier, if the automatic one needs a nudge


def skin_mask(a):
    r, g, b, al = (a[..., i].astype(int) for i in range(4))
    return (al > 0) & (r > 190) & (g > 105) & (g < 205) & (b < 175) & (r - b > 55)


def read_sheet(path):
    im = np.array(Image.open(path).convert("RGBA"))
    m = im[..., 3] > 110
    lab, n = ndimage.label(m)
    sizes = ndimage.sum(m, lab, range(1, n + 1))
    big = [i + 1 for i, s in enumerate(sizes) if s > sizes.max() * 0.12]
    ch, cw = im.shape[0] / 4, im.shape[1] / 4
    figs = {}
    for i in big:
        ys, xs = np.nonzero(lab == i)
        r, c = int(((ys.min() + ys.max()) / 2) // ch), int(((xs.min() + xs.max()) / 2) // cw)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        cut = im[y0:y1, x0:x1].copy()
        keep = ndimage.binary_fill_holes(lab[y0:y1, x0:x1] == i)
        cut[..., 3] = np.where(keep, 255, 0)
        cut[~keep] = 0
        figs[(r, c)] = cut
    assert len(figs) == 16, (path, len(figs))
    return figs


def neck_of(cut, lying_side=None):
    """(x, y) of the neck attach point in full-resolution figure coordinates; None when no skin is found."""
    sk = skin_mask(cut)
    lab, n = ndimage.label(sk)
    if n == 0:
        return None
    sizes = ndimage.sum(sk, lab, range(1, n + 1))
    comp = lab == (np.argmax(sizes) + 1)
    ys, xs = np.nonzero(comp)
    if comp.sum() < 25:
        return None
    if lying_side == "west":
        return float(xs.min()), float(ys.mean())
    if lying_side == "east":
        return float(xs.max()), float(ys.mean())
    top = ys.min()
    return float(xs[ys <= top + 2].mean()), float(top)


def neck_width(cut):
    sk = skin_mask(cut)
    lab, n = ndimage.label(sk)
    if n == 0:
        return None
    sizes = ndimage.sum(sk, lab, range(1, n + 1))
    comp = lab == (np.argmax(sizes) + 1)
    ys, xs = np.nonzero(comp)
    return int(xs.max() - xs.min() + 1) if comp.sum() >= 25 else None


def build(src, dst, verbose=True):
    sheets = {n: read_sheet(os.path.join(src, f"parts_body_{n}.png")) for n in ("move_a", "move_b", "combat_a", "combat_b")}
    # one common scale: neck stub width of every sheet (south/north views of upright poses) matched to move_a
    med = {}
    for n, figs in sheets.items():
        ws = [neck_width(figs[(r, c)]) for r in range(4) for c in (0, 1) if not (n == "combat_a" and r == 1)]
        ws = [w for w in ws if w]
        med[n] = float(np.median(ws))
    idle_h = np.mean([sheets["move_a"][(0, c)].shape[0] for c in range(4)])
    base = IDLE_H / idle_h
    factor = {n: (med["move_a"] / med[n]) * FACTOR_OVERRIDE.get(n, 1.0) for n in sheets}
    if verbose:
        print("neck widths", {k: round(v, 1) for k, v in med.items()}, "-> scale factors", {k: round(v, 3) for k, v in factor.items()}, "base", round(base, 4))
    out = np.zeros((FRAME_H * len(ROWS), FRAME_W * 4, 4), np.uint8)
    neck = {}
    for ri, row in enumerate(ROWS):
        sheet, sr = SRC[row]
        for ci, d in enumerate(DIRS):
            cut = sheets[sheet][(sr, ci)]
            H, W = cut.shape[:2]
            side = d if (row == "dead" and d in ("west", "east")) else None
            nk = neck_of(cut, side)
            if nk is None:
                ys, xs = np.nonzero(cut[..., 3])
                nk = (float(xs[ys <= ys.min() + 2].mean()), float(ys.min()))
                if verbose: print("  (sin cuello detectado)", row, d)
            s = base * factor[sheet]
            sp = pc.downscale(cut, s)
            h, w = sp.shape[:2]
            nx, ny = nk[0] * w / W, nk[1] * h / H
            ox = int(round(FEET[0] - nx)) if side is None and row != "dead" else (FRAME_W - w) // 2
            ox = max(0, min(FRAME_W - w, ox))
            oy = max(0, FEET[1] - h)
            fx, fy = ci * FRAME_W, ri * FRAME_H
            cell = out[fy:fy + FRAME_H, fx:fx + FRAME_W]
            region = sp[: FRAME_H - oy, :]
            m = region[..., 3] > 0
            cell[oy:oy + region.shape[0], ox:ox + w][m] = region[m]
            rot = 0 if side is None else (90 if side == "west" else -90)
            neck[f"{row}_{d}"] = (int(round(ox + nx)) - FEET[0], int(round(oy + ny)) - FEET[1], rot)
    Image.fromarray(out).save(os.path.join(dst, "body_default.png"))
    return {"frameWidth": FRAME_W, "frameHeight": FRAME_H, "feet": list(FEET), "rows": ROWS, "dirs": DIRS,
            "list": ["default"], "neck": {"default": neck}}


if __name__ == "__main__":
    os.makedirs(sys.argv[2], exist_ok=True)
    meta = build(sys.argv[1], sys.argv[2])
    print("rows", len(meta["rows"]), "frame", meta["frameWidth"], "x", meta["frameHeight"])
