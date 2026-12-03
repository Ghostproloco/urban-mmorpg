"""Armory art: floors, walls, furniture and street objects cut from three transparent sheets.

  raw/armory_floors.png  15 floor variants (3 rows x 5)      -> ground tiles fl_arm_*
  raw/armory_inner.png   interior walls + furniture           -> ground wall_in_armbrick_t/b + objects arm_*
  raw/armory_outer.png   facade pieces, street objects, tiles -> building/*, objects arm_*, ground arm_*

Every piece is a connected blob of the sheet (reading order = row, then x). Output goes to
client/public/assets/world/{ground,objects,building}/ and world.json is updated (idempotent).
Usage (repo root): python3 tools/import_armory.py
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import process_characters as pc

OUT = os.path.join(ROOT, "client/public/assets/world")
META = json.load(open(os.path.join(OUT, "world.json")))


def load(name):
    return Image.open(os.path.join(ROOT, "raw", name)).convert("RGBA")


def blobs(im, minsize=200, dil=3):
    a = np.asarray(im)
    m = a[..., 3] > 200
    lab, n = ndimage.label(ndimage.binary_dilation(m, iterations=dil), structure=np.ones((3, 3)))
    found = []
    for i in range(1, n + 1):
        sel = (lab == i) & m
        if sel.sum() < minsize:
            continue
        ys, xs = np.nonzero(sel)
        found.append((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1, lab == i))
    found.sort(key=lambda b: (b[1] + b[3]) / 2)
    rows, cur = [], []
    for b in found:
        if cur and (b[1] + b[3]) / 2 - np.mean([(c[1] + c[3]) / 2 for c in cur]) > 60:
            rows.append(cur); cur = []
        cur.append(b)
    rows.append(cur)
    return [sorted(r, key=lambda b: b[0]) for r in rows]


def cut(im, b):
    x0, y0, x1, y1, mask = b
    a = np.asarray(im).copy()
    a[..., 3] = np.where(mask & (a[..., 3] > 200), 255, 0)
    a[a[..., 3] == 0] = 0
    return a[y0:y1, x0:x1]


def sprite(arr, scale=None, width=None):
    s = scale if scale else width / arr.shape[1]
    sp = pc.downscale(arr, s)
    ys, xs = np.nonzero(sp[..., 3])
    return sp[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def tile(im, box, name):
    t = im.crop(box).convert("RGB").resize((48, 48), Image.LANCZOS)
    t.save(os.path.join(OUT, "ground", name + ".png"))
    META["ground"][name] = f"ground/{name}.png"


def obj(name, arr, kind="prop", scale=None, width=None, body=None):
    sp = sprite(arr, scale, width)
    Image.fromarray(sp).save(os.path.join(OUT, "objects", name + ".png"))
    e = {"file": f"objects/{name}.png", "w": int(sp.shape[1]), "h": int(sp.shape[0]), "kind": kind}
    if body: e["body"] = [int(round(body[0] * sp.shape[1])), body[1]]
    META["objects"][name] = e


def piece(name, arr, width=None, scale=None):
    sp = sprite(arr, scale, width)
    Image.fromarray(sp).save(os.path.join(OUT, "building", name + ".png"))
    META["building"][name] = {"file": f"building/{name}.png", "w": int(sp.shape[1]), "h": int(sp.shape[0])}


def patch(name, im, box):
    """48x48 wall/roof texture patch (building kit)"""
    t = im.crop(box).convert("RGBA").resize((48, 48), Image.LANCZOS)
    t.save(os.path.join(OUT, "building", name + ".png"))
    META["building"][name] = {"file": f"building/{name}.png", "w": 48, "h": 48}


def main():
    # ---------------- floors (3 rows x 5 cells) ----------------
    fl = load("armory_floors.png")
    cells = {(0, 0): "concrete", (0, 1): "concrete_cracked", (0, 2): "concrete_stain", (0, 3): "steel", (0, 4): "steel_worn",
             (1, 0): "wood", (1, 1): "wood_worn", (1, 3): "rubber", (2, 0): "carpet"}
    xs = [40, 322, 600, 875, 1157]; ys = [128, 410, 705]; W = 252; H = 252
    for (r, c), n in cells.items():
        x, y = xs[c], ys[r]
        tile(fl, (x + 30, y + 30, x + W - 30, y + H - 30), "fl_arm_" + n)

    # ---------------- interior sheet ----------------
    inn = load("armory_inner.png"); R = blobs(inn)
    g = lambda r, c: cut(inn, R[r][c])
    # walls: brick top / bottom (tile patches from the middle of the picture)
    for (r, c), n in {(0, 5): "wall_in_armbrick_t", (1, 0): "wall_in_armbrick_b"}.items():
        x0, y0, x1, y1, _ = R[r][c]
        tile(inn, (x0 + 14, y0 + 8, x1 - 14, y1 - 8), n)
    # counter: the three pieces are one long counter
    cx0 = min(R[2][i][0] for i in range(3)); cx1 = max(R[2][i][2] for i in range(3))
    cy0 = min(R[2][i][1] for i in range(3)); cy1 = max(R[2][i][3] for i in range(3))
    a = np.asarray(inn).copy(); a[..., 3] = np.where(a[..., 3] > 200, 255, 0)
    obj("arm_counter", a[cy0:cy1, cx0:cx1], width=204, body=(.98, 24))
    S = 0.30
    obj("arm_register", g(2, 3), scale=S, body=(.9, 10))
    obj("arm_rack_empty", g(3, 0), "decal", scale=S)
    obj("arm_rack_rifles", g(3, 1), "decal", scale=S)
    obj("arm_rack_pistols", g(3, 2), "decal", scale=S)
    obj("arm_cabinet", g(3, 3), scale=S, body=(.95, 14))
    obj("arm_stand_shotguns", g(4, 0), scale=S, body=(.9, 14))
    obj("arm_shelf_ammo", g(4, 1), scale=S, body=(.95, 14))
    obj("arm_locker", g(4, 2), scale=S, body=(.95, 14))
    obj("arm_locker_open", g(4, 3), scale=S, body=(.95, 14))
    obj("arm_crates_wood", g(4, 4), scale=S, body=(.9, 14))
    obj("arm_cases_metal", g(4, 5), scale=S, body=(.9, 14))
    obj("arm_workbench", g(5, 0), scale=S, body=(.95, 18))
    obj("arm_bench_clean", g(5, 1), scale=S, body=(.95, 18))
    obj("arm_target_human", g(5, 2), scale=S * 1.2, body=(.8, 8))
    obj("arm_target_round", g(5, 3), scale=S * 1.2, body=(.8, 8))
    obj("arm_sandbags", g(5, 4), scale=S, body=(.95, 14))
    obj("arm_sandbags_corner", g(5, 5), scale=S, body=(.9, 14))
    obj("arm_shutter", g(6, 0), "decal", scale=S)
    obj("arm_open_sign", g(6, 1), "decal", scale=S)
    obj("arm_lamp", g(6, 2), "decal", scale=S)
    for i in range(3):
        obj(f"arm_poster{i + 1}", g(6, 3 + i), "decal", scale=S)
    obj("arm_extinguisher", g(6, 6), "decal", scale=S)
    obj("arm_firstaid", g(6, 7), "decal", scale=S)
    obj("arm_tv", g(7, 0), "decal", scale=S)
    obj("arm_stool", g(7, 1), scale=S, body=(.7, 8))
    obj("arm_armchair", g(7, 2), scale=S, body=(.9, 16))
    obj("arm_plant", g(7, 3), scale=S, body=(.6, 10))
    obj("arm_trash", g(7, 4), scale=S, body=(.7, 8))
    obj("arm_barrel", g(7, 5), scale=S, body=(.8, 10))
    obj("arm_pallet", g(7, 6), "decal", scale=S)
    obj("arm_camo_net", g(7, 7), "decal", scale=S)
    obj("arm_mannequin_vest", g(7, 8), scale=S * 1.2, body=(.6, 8))
    obj("arm_mannequin_helmet", g(7, 9), scale=S * 1.2, body=(.6, 8))

    # ---------------- exterior sheet ----------------
    out = load("armory_outer.png"); O = blobs(out, minsize=200, dil=2)
    h = lambda r, c: cut(out, O[r][c])
    # building kit
    def inner_box(b, mx, my):
        return (b[0] + mx, b[1] + my, b[2] - mx, b[3] - my)
    patch("wall_armory_dark_brick", out, inner_box(O[0][0], 90, 40))
    patch("wall_armory_dark_steel", out, inner_box(O[0][1], 90, 40))
    patch("roof_armory", out, inner_box(O[0][2], 40, 12))
    piece("door_armory", h(0, 4), width=84)
    piece("garage_armory", h(0, 5), width=140)
    piece("window_barred", h(1, 0), width=60)
    piece("window_barred_wide", h(1, 1), width=130)
    piece("awning_armory", h(1, 4), width=100)
    piece("sign_armory", h(1, 2), width=90)
    piece("neon_armory", h(1, 3), width=74)
    # roof props
    obj("arm_camera", h(1, 6), "decal", scale=0.34)
    obj("arm_floodlight", h(1, 7), "decal", scale=0.34)
    # street objects
    T = [("arm_sandbag_line", (3, 0), .33, (.95, 12)), ("arm_sandbag_corner", (3, 1), .33, (.9, 12)), ("arm_sandbag_half", (3, 2), .33, (.9, 10)),
         ("arm_jersey", (3, 3), .36, (.95, 10)), ("arm_fence", (3, 4), .5, (1.0, 8)), ("arm_fence_corner", (3, 5), .45, (.9, 8)),
         ("arm_barbed", (3, 6), .45, (1.0, 8)), ("arm_bollard", (3, 7), .4, (.8, 6)), ("arm_gate_arm", (3, 8), .35, (.5, 10)),
         ("arm_crates", (4, 0), .30, (.95, 16)), ("arm_cases", (4, 1), .30, (.95, 14)), ("arm_barrels", (4, 2), .30, (.95, 12)),
         ("arm_jerrycan", (4, 3), .30, (.8, 8)), ("arm_dumpster", (4, 4), .38, (.95, 18)), ("arm_tyres", (4, 5), .30, (.9, 12)),
         ("arm_booth", (4, 6), .38, (.95, 18)), ("arm_floodpole", (4, 7), .40, (.3, 6)), ("arm_streetlamp", (4, 8), .40, (.3, 6)),
         ("arm_bench", (4, 9), .33, (.95, 14)), ("arm_target_board", (4, 10), .36, (.8, 8)),
         ("arm_van_left", (5, 0), .38, (.95, 18)), ("arm_van_right", (5, 1), .38, (.95, 18)), ("arm_camo_crates", (5, 2), .33, (.95, 16)),
         ("arm_street_sign", (5, 3), .40, (.3, 6)), ("arm_trash_can", (5, 4), .40, (.7, 8)), ("arm_bush", (5, 5), .35, (.8, 12)),
         ("arm_bush_small", (5, 6), .35, (.8, 10))]
    for name, (r, c), s, body in T:
        kind = "light" if name in ("arm_floodpole", "arm_streetlamp") else "prop"
        obj(name, h(r, c), kind, scale=s, body=body)
    obj("arm_tuft", h(5, 8), "decal", scale=.45)
    # ground tiles (6 cells in the last row)
    for i, n in enumerate(["asphalt", "cracked", "gravel", "stone", "curb", "grate"]):
        b = O[6][i]
        tile(out, (b[0] + 12, b[1] + 12, b[2] - 12, b[3] - 12), "arm_" + n)

    json.dump(META, open(os.path.join(OUT, "world.json"), "w"), indent=1)
    print("ok:", sum(1 for k in META["objects"] if k.startswith("arm_")), "objects,", sum(1 for g in META["ground"] if "arm" in g), "ground tiles")


if __name__ == "__main__":
    main()
