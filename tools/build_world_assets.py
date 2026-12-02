"""Turn curated extracted pieces into game-ready world assets.

* Ground tiles  -> square TILE x TILE textures cropped from the centre of the source tile
* Objects       -> scaled sprites with collision footprint + y-sort anchor
* Building kit  -> wall/roof texture patches, windows, doors, garages
Writes client/public/assets/world/{ground,objects,building}/*.png and world.json.
Add new pieces by editing CATALOG below: no engine change needed.
Usage: python3 tools/build_world_assets.py out/extracted client/public/assets/world
"""
import json, os, sys
import numpy as np
from PIL import Image

TILE = 48
A, B, C, D = "tileset_city_a", "tileset_buildings", "tileset_city_b", "tileset_city_c"

# name: (sheet, index, crop box as fractions (x0,y0,x1,y1) of the piece)
GROUND = {
    "grass1": (A, 0, (.1, .1, .9, .9)), "grass2": (A, 21, (.1, .1, .9, .9)), "grass3": (A, 33, (.1, .1, .9, .9)),
    "grass_flowers": (A, 17, (.08, .08, .92, .92)),
    "dirt": (A, 19, (.1, .1, .9, .9)),
    "cobble1": (A, 34, (.08, .08, .92, .92)), "cobble2": (A, 52, (.08, .08, .92, .92)),
    "sidewalk1": (A, 6, (.04, .04, .96, .96)), "sidewalk2": (A, 7, (.04, .04, .96, .96)),
    "sidewalk_moss": (A, 23, (.04, .04, .96, .96)), "sidewalk_dark": (A, 25, (.03, .03, .97, .97)),
    "pavers": (B, 78, (.03, .03, .97, .97)), "plaza_light": (B, 73, (.03, .03, .97, .97)),
    "asphalt": (A, 11, (.15, .08, .85, .72)),
    "road_line_h": (A, 27, (.1, .02, .9, .98)),   # white edge lines top/bottom
    "crosswalk_v": (A, 28, (.03, .03, .97, .97)),
    "road_dash_v": (A, 15, (.03, .1, .97, .9)),
    "parking": (A, 30, (.0, .0, 1, 1)), "arrow_up": (A, 32, (.0, .0, 1, 1)),
    "drain": (A, 26, (.0, .0, 1, 1)), "manhole": (A, 42, (.0, .0, 1, 1)),
    "sand": (A, 49, (.0, .0, .45, .35)),
    "water1": (A, 54, (.05, .05, .95, .95)), "water2": (A, 56, (.05, .05, .95, .95)),
    "shore_n": (A, 55, (.0, .0, 1, 1)),
    # interior floors
    "floor_tile_dark": (B, 58, (.03, .03, .97, .97)), "floor_tile_light": (B, 59, (.03, .03, .97, .97)),
    "floor_marble": (B, 60, (.03, .03, .97, .97)), "floor_wood": (B, 61, (.03, .03, .97, .97)),
    "floor_parquet": (B, 62, (.03, .03, .97, .97)), "floor_checker": (B, 77, (.03, .03, .97, .97)),
    "floor_wood_dark": (B, 75, (.03, .03, .97, .97)),
}
# name: (sheet, index, scale, collision footprint [w,h] as fraction of sprite width / px height at feet, kind)
OBJ_S = 0.58
OBJECTS = {
    "tree_green": (A, "81:0", 1.25, (.30, 10), "tree"), "tree_pink": (A, "81:1", 1.25, (.30, 10), "tree"),
    "tree_orange": (A, "81:2", 1.25, (.30, 10), "tree"), "tree_red": (A, "81:3", 1.25, (.30, 10), "tree"),
    "palm": (A, 82, 1.3, (.2, 8), "tree"), "pine": (A, 83, 1.3, (.25, 8), "tree"), "willow": (A, 84, 1.25, (.3, 10), "tree"),
    "bush1": (A, 85, 1.0, (.8, 14), "plant"), "bush2": (A, 86, 1.0, (.8, 14), "plant"),
    "bush_red": (A, 87, 1.0, (.8, 14), "plant"), "bush_white": (A, 88, 1.0, (.8, 14), "plant"),
    "bush_purple": (A, 89, 1.0, (.8, 14), "plant"), "rocks": (A, 97, 1.0, (.8, 14), "plant"),
    "grass_tuft": (A, 98, 0.8, None, "decal"), "stump": (A, 99, 1.0, (.7, 12), "plant"), "log": (A, 100, 1.0, (.9, 12), "plant"),
    "bench_wood": (A, 107, 1.1, (.95, 14), "prop"), "bench_stone": (A, 108, 1.1, (.95, 14), "prop"),
    "bench_metal": (A, 109, 1.1, (.95, 14), "prop"),
    "trash": (A, 110, 1.0, (.8, 10), "prop"), "recycle": (A, 111, 1.0, (.8, 10), "prop"),
    "lamp_curved": (A, 113, 1.5, (.2, 6), "light"), "lamp_classic": (A, 114, 1.5, (.4, 6), "light"),
    "lamp_double": (A, 115, 1.5, (.2, 6), "light"), "lamp_globe": (A, 116, 1.5, (.4, 6), "light"),
    "bollard_light": (A, 117, 1.2, (.6, 6), "light"),
    "fence_rail": (A, 128, 1.1, (1.0, 8), "prop"), "fence_grid": (A, 129, 1.1, (1.0, 8), "prop"),
    "chain_post": (A, 131, 1.1, (1.0, 6), "prop"), "fence_low": (A, 133, 1.1, (1.0, 8), "prop"),
    "cone": (A, 135, 0.9, (.6, 8), "prop"), "barrier": (A, 136, 1.1, (.95, 8), "prop"),
    "barrier_red": (A, 137, 1.1, (.95, 8), "prop"), "barrier_yellow": (A, 142, 1.1, (.95, 8), "prop"),
    "parking_meter": (A, 121, 1.2, (.6, 8), "prop"), "arcade_vending": (A, 122, 1.3, (.9, 14), "prop"),
    "bus_stop": (A, 123, 1.3, (.95, 12), "prop"), "notice_board": (A, 124, 1.3, (.95, 10), "prop"),
    "snack_vending": (A, 125, 1.3, (.9, 14), "prop"), "electric_box": (A, 127, 1.2, (.9, 12), "prop"),
    "planter_orange": (A, 62, 1.0, (.95, 20), "prop"), "planter_long": (A, 63, 1.0, (.95, 20), "prop"),
    "planter_flowers": (A, 150, 1.0, (.95, 20), "prop"),
    "cafe_table": (A, 138, 1.15, (.8, 18), "prop"), "pergola": (A, 139, 1.15, (.95, 14), "prop"),
    "court": (A, 140, 2.0, None, "ground_prop"), "skatepark": (A, 146, 1.6, None, "ground_prop"),
    "graffiti_crown": (A, 102, 0.9, None, "decal"), "graffiti_tag": (A, 103, 0.9, None, "decal"),
    "graffiti_skull": (A, 105, 0.9, None, "decal"),
    "ac_unit": (B, 33, 0.9, None, "roof"), "solar": (B, 39, 0.9, None, "roof"), "dish": (B, 40, 0.9, None, "roof"),
    "pot_palm": (B, 100, 0.95, (.7, 10), "prop"), "pot_plant": (B, 111, 0.95, (.8, 10), "prop"),
    "pot_flowers": (B, 122, 0.95, (.7, 10), "prop"), "pot_topiary": (B, 109, 0.95, (.6, 10), "prop"),
    "planter_pink": (B, 105, 0.95, (.95, 18), "prop"),
}
BUILD_S = 0.95
BUILDING = {
    # wall texture patches (seamless-ish crops of the lower facade part)
    "wall_cream": (B, 0, (.02, .58, .38, .97)), "wall_dark": (B, 1, (.02, .58, .38, .97)),
    "wall_brick_red": (B, 2, (.02, .58, .38, .97)), "wall_navy": (B, 3, (.02, .58, .38, .97)),
    "wall_brick_dark": (B, 15, (.02, .58, .38, .97)), "wall_brick_light": (B, 16, (.02, .58, .38, .97)),
    "wall_wood": (B, 17, (.02, .58, .38, .97)),
    "cornice_cream": (B, 0, (.02, .02, .38, .17)), "cornice_dark": (B, 1, (.02, .02, .38, .17)),
    "cornice_red": (B, 2, (.02, .02, .38, .17)),
    # roof texture patches
    "roof_red": (B, 35, (.12, .05, .88, .75)), "roof_blue": (B, 36, (.12, .05, .88, .75)),
    "roof_slate": (B, 37, (.12, .05, .88, .75)), "roof_green": (B, 38, (.05, .05, .95, .8)),
    "roof_metal": (B, 43, (.03, .15, .97, .85)), "roof_flat": (B, 32, (.25, .25, .9, .78)),
    "parapet": (B, 32, (.3, .82, .9, .99)),
    # whole pieces (crop = full)
    "window_small": (B, 6, None), "window_double": (B, 7, None), "window_plants": (B, 8, None),
    "window_wide_flowers": (B, 9, None), "window_shutter": (B, 13, None), "window_warm": (B, 14, None),
    "window_blinds": (B, 20, None), "window_shop": (B, 21, None), "window_shop_shutter": (B, 22, None),
    "window_shop_wide": (B, 30, None), "window_frame": (B, 31, None), "window_corner": (B, 28, None),
    "door_double_dark": (B, 48, None), "door_dark_lamp": (B, 49, None), "door_wood": (B, 50, None),
    "door_intercom": (B, 51, None), "door_wood_dark": (B, 52, None), "door_neon": (B, 53, None),
    "door_wood_light": (B, 54, None), "door_wood_lamp": (B, 68, None), "door_glass_warm": (B, 69, None),
    "garage_light": (B, 70, None), "garage_industrial": (B, 71, None), "garage_lamps": (B, 72, None),
    "awning_vines": (B, 11, None), "pillar_light": (B, 88, None), "pillar_dark": (B, 91, None),
}

def load(ext, sheet, idx):
    if isinstance(idx, str):           # "81:2" -> split merged component into 4 equal parts
        i, part = map(int, idx.split(":"))
        im = Image.open(os.path.join(ext, f"{sheet}_{i:03d}.png")).convert("RGBA")
        w = im.width / 4
        im = im.crop((int(part * w), 0, int((part + 1) * w), im.height))
        a = np.array(im); ys, xs = np.nonzero(a[..., 3])
        return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    return Image.open(os.path.join(ext, f"{sheet}_{idx:03d}.png")).convert("RGBA")

def resize(im, w, h):
    a = np.array(im).astype(np.float32); al = a[..., 3:4] / 255
    pm = Image.fromarray(np.concatenate([a[..., :3] * al, al * 255], -1).astype(np.uint8))
    s = np.array(pm.resize((max(1, w), max(1, h)), Image.LANCZOS)).astype(np.float32)
    al2 = s[..., 3:4] / 255
    rgb = np.where(al2 > 0.01, s[..., :3] / np.maximum(al2, 1e-3), 0)
    return Image.fromarray(np.concatenate([np.clip(rgb, 0, 255), np.where(al2 > .5, 255, 0)], -1).astype(np.uint8))

def crop_frac(im, f):
    if f is None: return im
    w, h = im.size
    return im.crop((int(f[0] * w), int(f[1] * h), int(f[2] * w), int(f[3] * h)))

def main(ext, dst):
    meta = {"tile": TILE, "ground": {}, "objects": {}, "building": {}}
    for sub in ("ground", "objects", "building"):
        os.makedirs(os.path.join(dst, sub), exist_ok=True)
    for name, (sh, i, f) in GROUND.items():
        im = crop_frac(load(ext, sh, i), f).convert("RGBA")
        im = resize(im, TILE, TILE)
        a = np.array(im); a[..., 3] = 255; Image.fromarray(a).save(os.path.join(dst, "ground", name + ".png"))
        meta["ground"][name] = f"ground/{name}.png"
    for name, (sh, i, sc, foot, kind) in OBJECTS.items():
        im = load(ext, sh, i)
        s = OBJ_S * sc
        im = resize(im, round(im.width * s), round(im.height * s))
        im.save(os.path.join(dst, "objects", name + ".png"))
        o = {"file": f"objects/{name}.png", "w": im.width, "h": im.height, "kind": kind}
        if foot:
            o["body"] = [round(im.width * foot[0]), foot[1]]
        meta["objects"][name] = o
    for name, (sh, i, f) in BUILDING.items():
        im = crop_frac(load(ext, sh, i), f)
        s = BUILD_S
        if name.startswith(("wall_", "roof_")):
            im = resize(im, TILE, TILE)           # one tile-sized repeatable patch
            a = np.array(im); a[..., 3] = 255; im = Image.fromarray(a)
        elif name.startswith(("cornice", "parapet")):
            im = resize(im, TILE, max(6, round(im.height * TILE / im.width)))
            a = np.array(im); a[..., 3] = 255; im = Image.fromarray(a)
        else:
            im = resize(im, round(im.width * s), round(im.height * s))
        im.save(os.path.join(dst, "building", name + ".png"))
        meta["building"][name] = {"file": f"building/{name}.png", "w": im.width, "h": im.height}
    with open(os.path.join(dst, "world.json"), "w") as fh:
        json.dump(meta, fh, indent=1)
    print(len(meta["ground"]), "ground,", len(meta["objects"]), "objects,", len(meta["building"]), "building pieces")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
