"""Hats: cut one row of a 4x6 hat sheet (columns = south, north, west, east) into a 4-frame 48x48 strip
aligned with the head frames (characters.json head: 48x48, chin at 24,44).

Usage: python3 tools/build_hats.py   (writes client/public/assets/hats/<id>.png and hats.json)
"""
import json
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

OUT = "client/public/assets/hats"
# id: (sheet, row, target width in px of the front view, bottom y of the front view in the 48x48 head frame, cover)
HATS = {
    "cap": ("raw/hat_cap_sheet.png", 0, 39, 27, "top"),
    "gasmask": ("raw/hat_gasmask_sheet.png", 3, 48, 46, "full"),
    "reaper": ("raw/hat_reaper_sheet.png", 5, 50, 47, "full"),
}
NAMES = {"cap": "Black cap", "gasmask": "Red gas mask", "reaper": "Void reaper"}
COLS, ROWS = 4, 6
FRAME = 64          # hat frame; the 48x48 head frame sits at PAD,PAD inside it
PAD = 8
HEAD_L, HEAD_R = 4, 44          # head silhouette left/right in the frame


def cut(sheet: np.ndarray, row: int, col: int):
    h, w = sheet.shape[:2]
    cw, ch = w // COLS, h // ROWS
    cell = sheet[row * ch:(row + 1) * ch, col * cw:(col + 1) * cw]
    lum = cell[:, :, :3].max(2)
    fg = lum > 36
    lab, n = ndi.label(fg)
    sizes = ndi.sum(fg, lab, range(1, n + 1))
    keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s > 0.03 * sizes.max()])
    keep = ndi.binary_closing(keep, structure=np.ones((9, 9)), iterations=1)
    keep = ndi.binary_fill_holes(keep)
    keep = ndi.binary_dilation(keep, structure=np.ones((3, 3)), iterations=7)    # include the black outline
    keep = ndi.binary_fill_holes(keep)
    lab, n = ndi.label(keep)                                                          # drop stray specks
    if n > 1: keep = lab == (np.argmax(ndi.sum(keep, lab, range(1, n + 1))) + 1)
    rgba = np.dstack([cell[:, :, :3], (keep * 255).astype(np.uint8)])
    ys, xs = np.nonzero(keep)
    return Image.fromarray(rgba.astype(np.uint8), "RGBA").crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def shrink(img: Image.Image, f: float):
    w, h = max(1, round(img.width * f)), max(1, round(img.height * f))
    return img.convert("RGBa").resize((w, h), Image.BOX).convert("RGBA")


def main():
    import os
    os.makedirs(OUT, exist_ok=True)
    meta = {}
    for hid, (path, row, width, bottom, cover) in HATS.items():
        sheet = np.array(Image.open(path).convert("RGBA"))
        views = [cut(sheet, row, c) for c in range(4)]
        f = width / views[0].width
        strip = Image.new("RGBA", (FRAME * 4, FRAME), (0, 0, 0, 0))
        for d, v in enumerate(views):
            s = shrink(v, f)
            if d == 2:   x = PAD + HEAD_R - s.width + 1    # west: brim points left, back of the hat on the back of the head
            elif d == 3: x = PAD + HEAD_L
            else:        x = (FRAME - s.width) // 2
            y = PAD + bottom - s.height + (1 if d == 1 and cover == "top" else 0)
            strip.alpha_composite(s, (d * FRAME + x, y))
        strip.save(f"{OUT}/{hid}.png")
        icon = shrink(views[0], 64 / max(views[0].size))
        icon.save(f"{OUT}/{hid}_icon.png")
        meta[hid] = {"name": NAMES[hid], "cover": cover, "frame": FRAME, "pad": PAD}
    json.dump(meta, open(f"{OUT}/hats.json", "w"), indent=1)
    print("hats:", ", ".join(meta))


if __name__ == "__main__":
    main()
