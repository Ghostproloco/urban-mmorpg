"""Slice, clean and align the head and body sheets.

heads.png : 4 columns (S, N, W, E) x 8 rows (expressions)
bodies.png: 4 columns (S, N, W, E) x 12 rows (animation frames)

Each frame is cropped to its alpha bounding box, alpha is binarised (keeps the
pixel-art look, removes the soft glow), downscaled with a box filter, and pasted
into a fixed-size frame anchored so that animations do not slide:
  * bodies: anchored at the feet (bottom centre of the torso)
  * heads : anchored at the chin (bottom centre)
For every body frame we also store the neck point where the head is attached.
Bodies: see tools/build_body_parts.py (raw/parts_body_*.png). Heads: every raw/heads_<name>.png.
Usage: python3 tools/process_characters.py raw client/public/assets/characters
"""
import json, os, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

DIRS = ["south", "north", "west", "east"]
HEAD_ROWS = ["neutral", "blink", "talk", "angry", "hurt", "injured", "unconscious", "dead"]
BODY_ROWS = ["idle", "walk1", "walk2", "walk3", "walk4", "run1", "run2", "run3", "attack", "hold", "sit", "dead"]

BODY_FRAME = (64, 64)  # w, h ; feet at (32, 60)
BODY_FEET = (32, 60)
HEAD_FRAME = (48, 48)  # chin at (24, 44)
HEAD_CHIN = (24, 44)

def clean_cell(cell, thr=110):
    a = cell[..., 3]
    m = a > thr
    lab, n = ndimage.label(m)
    if n == 0:
        return None
    sizes = ndimage.sum(m, lab, range(1, n + 1))
    keep = np.zeros_like(m)
    big = sizes.max()
    for i, s in enumerate(sizes):           # keep main blob and any sizeable part (e.g. emote marks)
        if s > big * 0.02:
            ys, _ = np.nonzero(lab == i + 1)
            if ys.max() - ys.min() < 4 and (ys.min() == 0 or ys.max() == m.shape[0] - 1):
                continue                    # sliver of the neighbouring row cut by the grid
            keep |= lab == i + 1
    keep = ndimage.binary_fill_holes(keep)
    out = cell.copy()
    out[..., 3] = np.where(keep, 255, 0)
    out[~keep] = 0
    return out

def downscale(rgba, s):
    im = Image.fromarray(rgba)
    w, h = max(1, round(im.width * s)), max(1, round(im.height * s))
    # premultiply to avoid dark fringes, box filter, then binarise alpha
    a = rgba[..., 3:4].astype(np.float32) / 255
    pm = np.concatenate([rgba[..., :3] * a, a * 255], -1).astype(np.uint8)
    small = np.array(Image.fromarray(pm).resize((w, h), Image.BOX)).astype(np.float32)
    al = small[..., 3:4] / 255
    rgb = np.where(al > 0, small[..., :3] / np.maximum(al, 1e-3), 0)
    out = np.concatenate([np.clip(rgb, 0, 255), np.where(al > 0.5, 255, 0)], -1).astype(np.uint8)
    return out

def bbox(a):
    ys, xs = np.nonzero(a[..., 3])
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1

# Sheets with fewer rows than the standard 12: which source row feeds each standard row.
ROW_MAPS = {
    12: list(range(12)),
    11: [0, 1, 2, 3, 4, 1, 2, 3, 5, 7, 8, 10],   # crop hoodie: no run rows (walk reused)
    9:  [0, 1, 2, 3, 4, 1, 2, 3, 5, 6, 7, 8],    # off-shoulder: no run rows
}
IDLE_H = 50          # target idle height in game px (feet to neck)
HEAD_W = 40          # target neutral head width in game px

def process_body(path, name, dst):
    neck_out = {}
    b = np.array(Image.open(path).convert("RGBA"))
    # The body sheet is not an even grid: locate every figure by its silhouette, then
    # cluster figures into 12 rows and 4 columns by their centres.
    m = b[..., 3] > 110
    lab, n = ndimage.label(m)
    sizes = ndimage.sum(m, lab, range(1, n + 1))
    blobs = [i + 1 for i, s_ in enumerate(sizes) if s_ > sizes.max() * 0.15]
    cents = {i: ndimage.center_of_mass(lab == i) for i in blobs}
    def groups(vals, k):
        order = sorted(vals)
        gaps = sorted(range(len(order) - 1), key=lambda j: order[j + 1] - order[j])[-(k - 1):]
        cuts = sorted(order[j] for j in gaps)
        return lambda v: sum(v > c for c in cuts)
    nrows = round(len(cents) / 4)
    rowof = groups([c[0] for c in cents.values()], nrows)
    colof = groups([c[1] for c in cents.values()], 4)
    grid = {}
    for i, (cy, cx) in cents.items():
        grid.setdefault((rowof(cy), colof(cx)), []).append(i)
    assert len(grid) == nrows * 4, (path, len(grid))
    rmap = ROW_MAPS[nrows]
    # scale so the idle-south figure is IDLE_H px tall
    ys_, _ = np.nonzero(np.isin(lab, grid[(0, 0)]))
    scale = IDLE_H / (ys_.max() - ys_.min())
    sheet = np.zeros((BODY_FRAME[1] * 12, BODY_FRAME[0] * 4, 4), np.uint8)
    for r, row in enumerate(BODY_ROWS):
        for c, d in enumerate(DIRS):
            ids = grid[(rmap[r], c)]
            mm = np.isin(lab, ids)
            ys_, xs_ = np.nonzero(mm)
            y0_, y1_, x0_, x1_ = ys_.min(), ys_.max() + 1, xs_.min(), xs_.max() + 1
            cell = b[y0_:y1_, x0_:x1_].copy()
            keep = ndimage.binary_fill_holes(mm[y0_:y1_, x0_:x1_])
            cell[..., 3] = np.where(keep, 255, 0); cell[~keep] = 0
            x0, y0, x1, y1 = bbox(cell)
            spr = downscale(cell[y0:y1, x0:x1], scale)
            h, w = spr.shape[:2]
            al = spr[..., 3] > 0
            # horizontal anchor: centre of the torso (upper 45% rows) so swinging legs/arms don't shift it
            top = al[: max(1, int(h * 0.45))]
            cols = np.nonzero(top.any(0))[0]
            cx = (cols.min() + cols.max() + 1) / 2
            if row == "dead" and d in ("west", "east"):
                cx = w / 2
            ox = int(round(BODY_FEET[0] - cx))
            oy = BODY_FEET[1] - h
            fx, fy = c * BODY_FRAME[0], r * BODY_FRAME[1]
            dst_c = sheet[fy:fy + BODY_FRAME[1], fx:fx + BODY_FRAME[0]]
            # paste with clipping
            sx0, sy0 = max(0, -ox), max(0, -oy)
            dx0, dy0 = max(0, ox), max(0, oy)
            ww = min(w - sx0, BODY_FRAME[0] - dx0); hh = min(h - sy0, BODY_FRAME[1] - dy0)
            region = spr[sy0:sy0 + hh, sx0:sx0 + ww]
            m = region[..., 3] > 0
            dst_c[dy0:dy0 + hh, dx0:dx0 + ww][m] = region[m]
            # neck point (relative to feet anchor): top-centre of the silhouette
            fa = dst_c[..., 3] > 0
            ys, xs = np.nonzero(fa)
            if row == "dead" and d in ("west", "east"):
                # lying sideways: head goes at the skin-coloured end (left for west, right for east)
                end = xs.min() if d == "west" else xs.max()
                rows_at = ys[np.abs(xs - end) < 3]
                neck = (int(end) - BODY_FEET[0], int(rows_at.mean()) - BODY_FEET[1], 90 if d == "west" else -90)
            else:
                ty = ys.min()
                top_xs = xs[ys < ty + 4]
                neck = (int(round(top_xs.mean())) - BODY_FEET[0], int(ty) - BODY_FEET[1], 0)
            neck_out[f"{row}_{d}"] = neck
    Image.fromarray(sheet).save(os.path.join(dst, f"body_{name}.png"))
    return neck_out

HEAD_COLS5 = {"long_straight", "blonde_braids", "black_curls"}   # these sheets have a 5th (extra 3/4 view) column: ignored


def process_head(path, name, dst):
    hsrc = np.array(Image.open(path).convert("RGBA"))
    ncols = 5 if name in HEAD_COLS5 else 4
    # scale so the neutral front head is HEAD_W px wide
    c0 = clean_cell(hsrc[:int(hsrc.shape[0] / 8), :int(hsrc.shape[1] / ncols)])
    x0, _, x1, _ = bbox(c0)
    HEAD_SCALE = HEAD_W / (x1 - x0)
    ch, cw = hsrc.shape[0] / 8, hsrc.shape[1] / ncols
    sheet = np.zeros((HEAD_FRAME[1] * 8, HEAD_FRAME[0] * 4, 4), np.uint8)
    # use the neutral frame's chin/centre per direction as the reference so emote marks don't shift heads
    ref = {}
    for r, row in enumerate(HEAD_ROWS):
        for c, d in enumerate(DIRS):
            cell = hsrc[int(r * ch):int((r + 1) * ch), int(c * cw):int((c + 1) * cw)]
            cell = clean_cell(cell)
            spr = downscale(cell, HEAD_SCALE)  # keep whole cell so relative position is preserved
            al = spr[..., 3] > 0
            ys, xs = np.nonzero(al)
            if r == 0:
                # main blob only for reference
                lab, n = ndimage.label(al)
                sizes = ndimage.sum(al, lab, range(1, n + 1)); main = lab == (np.argmax(sizes) + 1)
                mys, mxs = np.nonzero(main)
                ref[d] = ((mxs.min() + mxs.max() + 1) / 2, mys.max() + 1)
            cx, by = ref[d]
            ox, oy = int(round(HEAD_CHIN[0] - cx)), int(round(HEAD_CHIN[1] - by))
            fx, fy = c * HEAD_FRAME[0], r * HEAD_FRAME[1]
            dst_c = sheet[fy:fy + HEAD_FRAME[1], fx:fx + HEAD_FRAME[0]]
            for y, x in zip(ys, xs):
                X, Y = x + ox, y + oy
                if 0 <= X < HEAD_FRAME[0] and 0 <= Y < HEAD_FRAME[1]:
                    dst_c[Y, X] = spr[y, x]
    Image.fromarray(sheet).save(os.path.join(dst, f"head_{name}.png"))

def process(src, dst):
    import glob
    os.makedirs(dst, exist_ok=True)
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import build_body_parts          # bodies are assembled from raw/parts_body_*.png (hand-less, long-stripe outfit)
    meta = {"body": build_body_parts.build(src, dst, verbose=False),
            "head": {"frameWidth": HEAD_FRAME[0], "frameHeight": HEAD_FRAME[1], "chin": HEAD_CHIN,
                     "rows": HEAD_ROWS, "dirs": DIRS, "list": []}}
    from import_outfit import build as build_outfit
    for f in sorted(glob.glob(os.path.join(src, "outfit_*.webp")) + glob.glob(os.path.join(src, "outfit_*.png"))):
        name = Path(f).stem[7:]
        build_outfit(Path(f), Path(dst) / "body_default.png", Path(dst) / f"body_{name}.png")
        meta["body"]["list"].append(name)
        meta["body"]["neck"][name] = meta["body"]["neck"]["default"].copy()
    for f in sorted(glob.glob(os.path.join(src, "bodies_*.png"))):          # legacy whole-body sheets (none by default)
        name = os.path.basename(f)[7:-4]
        meta["body"]["neck"][name] = process_body(f, name, dst)
        meta["body"]["list"].append(name)
    for f in sorted(glob.glob(os.path.join(src, "heads_*.webp")) + glob.glob(os.path.join(src, "heads_*.png"))):
        name = Path(f).stem[6:]
        process_head(f, name, dst)
        meta["head"]["list"].append(name)
    for k in ("body", "head"):   # default first
        meta[k]["list"].sort(key=lambda n: (n != "default", n))
    with open(os.path.join(dst, "characters.json"), "w") as f:
        json.dump(meta, f, indent=1)
    print("bodies", meta["body"]["list"], "heads", meta["head"]["list"])

if __name__ == "__main__":
    process(sys.argv[1], sys.argv[2])
