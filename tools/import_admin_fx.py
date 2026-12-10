"""Cut the firework bursts (6 colours x 6 frames), confetti, sparkler and smoke frames out of raw/events_fx_v2.png
for the admin powers. They sit on black, and the game draws them with ADD blending, so the black disappears.
Usage: python3 tools/import_admin_fx.py
Output: client/public/assets/fx/admin_fx.png (one strip per effect, 96 px cells) + admin_fx.json (frame layout)
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = Image.open(ROOT / "raw/events_fx_v2.png").convert("RGB")
OUT = ROOT / "client/public/assets/fx"
OUT.mkdir(parents=True, exist_ok=True)
CELL = 96

def cells(x0, x1, y0, y1, n, inset=6):
    w = (x1 - x0) / n
    return [(round(x0 + i * w) + inset, y0 + inset, round(x0 + (i + 1) * w) - inset, y1 - inset) for i in range(n)]

def round_mask(cell, r=0.45):
    """fireworks are round: drop everything near the corners/edges (leftover frame lines)"""
    a = np.asarray(cell).copy(); h, w = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    a[(xx - w / 2) ** 2 + (yy - h / 2) ** 2 > (r * w) ** 2] = 0
    return Image.fromarray(a)

def clean(box):
    """crop, drop the dim frame lines and the navy background so only the glow is left (black = invisible in ADD)"""
    a = np.asarray(SRC.crop(box)).astype(float)
    lum, sat = a.max(axis=2), a.max(axis=2) - a.min(axis=2)
    a[(lum < 70) | ((sat < 40) & (lum < 200))] = 0         # background and the grey frame lines
    im = Image.fromarray(a.clip(0, 255).astype("uint8"))
    im.thumbnail((CELL, CELL), Image.NEAREST)
    cell = Image.new("RGB", (CELL, CELL))
    cell.paste(im, ((CELL - im.width) // 2, (CELL - im.height) // 2))
    return cell

def runs(x0, x1, y0, y1, n, gap=5):
    """split a row into frames at the empty columns between bursts (frames grow, so equal cells cut them)"""
    a = np.asarray(SRC.crop((x0, y0, x1, y1))).astype(int)
    sat = (a.max(axis=2) - a.min(axis=2) > 55) & (a.max(axis=2) > 90)
    col = sat.sum(axis=0) > 1
    spans, start, empty = [], None, 0
    for i, c in enumerate(col):
        if c:
            if start is None: start = i
            empty = 0
        elif start is not None:
            empty += 1
            if empty > gap: spans.append((start, i - empty + 1)); start = None
    if start is not None: spans.append((start, len(col)))
    spans = [s for s in spans if s[1] - s[0] > 6]
    spans.sort(key=lambda s: s[0])
    if len(spans) != n: raise SystemExit(f"row {x0},{y0}: found {len(spans)} frames, expected {n}")
    boxes = []
    for a_, b_ in spans:
        rows = np.where(sat[:, a_:b_].sum(axis=1) > 0)[0]
        boxes.append((x0 + a_ - 2, y0 + rows[0] - 2, x0 + b_ + 2, y0 + rows[-1] + 3))
    return boxes

def square(box):
    """grow a box to a square around its centre so every frame keeps the same scale"""
    x0, y0, x1, y1 = box; s = max(x1 - x0, y1 - y0); cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    return (round(cx - s / 2), round(cy - s / 2), round(cx + s / 2), round(cy + s / 2))

ROWS = {}
for name, (x0, x1, y0, y1) in {
    "fw_red": (704, 1108, 274, 352), "fw_gold": (704, 1108, 352, 429), "fw_purple": (704, 1108, 429, 505),
    "fw_blue": (1112, 1531, 274, 352), "fw_green": (1112, 1531, 352, 429), "fw_pink": (1112, 1531, 429, 505),
}.items():
    bx = runs(x0, x1, y0 + 4, y1 - 4, 6)
    big = max(b[2] - b[0] for b in bx + [square(b) for b in bx])
    # same scale for all frames of a burst: crop a square of the size of the biggest one around each centre
    ROWS[name] = [round_mask(clean(((b[0] + b[2]) // 2 - big // 2, (b[1] + b[3]) // 2 - big // 2, (b[0] + b[2]) // 2 + big // 2, (b[1] + b[3]) // 2 + big // 2))) for b in bx]
ROWS["confetti"] = [clean(b) for b in cells(110, 690, 276, 362, 5, 9)]
sp = runs(1194, 1510, 512, 584, 5)
ROWS["sparkler"] = [clean(square(b)) for b in sp]

sheet = Image.new("RGB", (CELL * 6, CELL * len(ROWS)))
layout = {}
for r, (name, frames) in enumerate(ROWS.items()):
    for i, f in enumerate(frames):
        sheet.paste(f, (i * CELL, r * CELL))
    layout[name] = {"row": r, "frames": len(frames)}
# the thin pale frame lines of the source boxes: long straight rows/columns of low-saturation pixels
a = np.asarray(sheet).astype(int); pale = (a.max(axis=2) > 0) & (a.max(axis=2) - a.min(axis=2) < 45)
for y in range(a.shape[0]):
    if abs(y % CELL - CELL / 2) < 26: continue                # never in the middle: that is the burst's white core
    for c0 in range(0, a.shape[1], CELL):
        seg = pale[y, c0:c0 + CELL]
        if seg.sum() >= 18: a[y, c0:c0 + CELL][seg] = 0
for x in range(a.shape[1]):
    if abs(x % CELL - CELL / 2) < 26: continue
    for r0 in range(0, a.shape[0], CELL):
        seg = pale[r0:r0 + CELL, x]
        if seg.sum() >= 18: a[r0:r0 + CELL, x][seg] = 0
# any other 1-2 px straight line away from the centre (the coloured box borders)
on = a.max(axis=2) > 0
for r0 in range(0, a.shape[0], CELL):
    for c0 in range(0, a.shape[1], CELL):
        cell = on[r0:r0 + CELL, c0:c0 + CELL]
        rows, cols = cell.sum(axis=1), cell.sum(axis=0)
        for k in range(CELL):
            if abs(k - CELL / 2) < 26: continue
            nb = lambda v, i: max(v[max(0, i - 3)], v[min(CELL - 1, i + 3)])
            if rows[k] >= 14 and nb(rows, k) < rows[k] * 0.35: a[r0 + k, c0:c0 + CELL] = 0
            if cols[k] >= 14 and nb(cols, k) < cols[k] * 0.35: a[r0:r0 + CELL, c0 + k] = 0
sheet = Image.fromarray(a.astype("uint8"))
sheet.save(OUT / "admin_fx.png")
(OUT / "admin_fx.json").write_text(json.dumps({"cell": CELL, "rows": layout}, indent=1))
print("ok", list(layout))
