"""Cut the GUI sheets into individual PNGs (client/public/assets/ui). Usage: python3 tools/extract_ui.py"""
import numpy as np
from PIL import Image
from scipy import ndimage

SHEETS = {
    # sheet: {component number (reading order of tools output): name}
    "ui_hud": {1: "hp_frame", 2: "fill_green", 3: "fill_red", 4: "fill_yellow", 5: "pill", 6: "heart", 7: "cash",
               8: "mini_round", 9: "mini_square", 10: "compass", 11: "signal_on", 12: "signal_off",
               13: "toast", 14: "banner", 15: "shield", 16: "prompt"},
}
SCALE = 0.5

for sheet, names in SHEETS.items():
    a = np.array(Image.open(f"raw/{sheet}.png").convert("RGBA"))
    m = ndimage.binary_closing(a[..., 3] > 120, iterations=2)
    lab, n = ndimage.label(m)
    k = 0
    for i, sl in enumerate(ndimage.find_objects(lab)):
        if (lab[sl] == i + 1).sum() <= 300:
            continue
        k += 1
        if k not in names:
            continue
        keep = ndimage.binary_fill_holes(lab[sl] == i + 1) if names[k] not in ("mini_round", "mini_square") else (lab[sl] == i + 1)
        crop = a[sl].copy()
        crop[..., 3] = np.where(keep & (crop[..., 3] > 120), 255, 0)
        im = Image.fromarray(crop)
        im = im.resize((max(1, round(im.width * SCALE)), max(1, round(im.height * SCALE))), Image.LANCZOS)
        al = np.array(im); al[..., 3] = np.where(al[..., 3] > 128, 255, 0)
        Image.fromarray(al).save(f"client/public/assets/ui/{names[k]}.png")
        print(names[k], im.size)
