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
IF, KB, DB, FB, WB = "interior_furniture", "interior_kitchen_bath", "interior_decor_b", "interior_floors_b", "interior_walls_b"
P5, P6 = "pack_outdoor_5", "pack_outdoor_6"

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
    "sand": ("pack_outdoor_6", 38, (.12, .12, .88, .88)),          # plain sand (the old one was the corner of a shoreline piece)
    "water1": (A, 54, (.05, .05, .95, .95)), "water2": (A, 56, (.05, .05, .95, .95)),
    # interior floors
    "floor_tile_dark": (B, 58, (.03, .03, .97, .97)), "floor_tile_light": (B, 59, (.03, .03, .97, .97)),
    "floor_marble": (B, 60, (.03, .03, .97, .97)), "floor_wood": (B, 61, (.03, .03, .97, .97)),
    "floor_parquet": (B, 62, (.03, .03, .97, .97)), "floor_checker": (B, 77, (.03, .03, .97, .97)),
    "floor_wood_dark": (B, 75, (.03, .03, .97, .97)),
    # interior floors (second sheet)
    **{f"fl_{n}": (FB, i, (.06, .06, .94, .94)) for n, i in [
        ("oak", 0), ("walnut", 1), ("cherry", 2), ("birch", 3), ("herring", 4), ("slate", 5), ("stone", 6),
        ("marble_black", 8), ("marble_white", 9), ("marble_gold", 10), ("tile_beige", 11), ("tile_grey", 12),
        ("tile_dark", 13), ("tile_octa", 14), ("checker", 15), ("tile_pattern", 16), ("tile_floral", 17),
        ("terracotta", 18), ("carpet_beige", 22), ("carpet_dark", 23), ("carpet_red", 24), ("carpet_blue", 25),
        ("carpet_green", 26)]},
    # interior back walls: two tile rows (top with moulding, bottom with baseboard); names start with
    # "wall_" so the collision world treats them as solid
    **{f"wall_in_{n}_t": (WB, i, (.08, .1, .92, .55)) for n, i in [
        ("cream", 0), ("grey", 1), ("spot", 2), ("concrete", 3), ("woodlit", 4), ("marble_black", 5),
        ("marble_white", 6), ("brick", 7), ("brick_white", 8), ("brick_black", 9)]},
    **{f"wall_in_{n}_b": (WB, i, (.08, .5, .92, .95)) for n, i in [
        ("cream", 0), ("grey", 1), ("spot", 2), ("concrete", 3), ("woodlit", 4), ("marble_black", 5),
        ("marble_white", 6), ("brick", 7), ("brick_white", 8), ("brick_black", 9)]},
    "wall_in_edge": (WB, 1, (.3, .35, .7, .75)),
    "grass_lush": (P6, 50, (.08, .08, .92, .92)), "grass_flowers2": (P6, 51, (.08, .08, .92, .92)),
    "cobble_old": (P6, 22, (.08, .08, .92, .92)), "brick_paving": (P6, 32, (.08, .08, .92, .92)),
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

# name: (sheet, index, target width px, collision footprint (fraction of width, px height) or None, kind)
SIZED = {
    # --- furniture ---
    "bed_double": (IF, 0, 118, (.9, 60), "prop"), "bed_single": (IF, 1, 56, (.9, 56), "prop"),
    "sofa": (IF, 2, 104, (.92, 26), "prop"), "armchair": (IF, 4, 46, (.85, 22), "prop"),
    "table_coffee": (IF, 5, 70, (.9, 18), "prop"), "table_dining": (IF, 3, 92, (.9, 40), "prop"),
    "bookshelf": (IF, 6, 64, (.95, 18), "prop"), "kitchen": (IF, 7, 140, (.98, 26), "prop"),
    "fridge": (IF, 8, 46, (.95, 18), "prop"), "wardrobe": (IF, 9, 92, (.97, 18), "prop"),
    "tv_stand": (IF, 10, 116, (.95, 18), "prop"), "stove": (IF, 11, 44, (.95, 18), "prop"),
    "gaming_chair": (IF, 12, 34, (.7, 12), "prop"), "lamp_floor": (IF, 13, 28, (.5, 8), "prop"),
    "plant_palm": (IF, 14, 44, (.6, 12), "prop"), "desk_gaming": (IF, 15, 104, (.95, 22), "prop"),
    "plant_monstera": (IF, 18, 40, (.6, 12), "prop"), "plant_snake": (IF, 19, 28, (.6, 10), "prop"),
    "bed_hospital": (IF, 20, 100, (.9, 40), "prop"), "reception": (IF, 21, 112, (.95, 26), "prop"),
    "bank_counter": (IF, 22, 132, (.98, 26), "prop"), "treadmill": (IF, 23, 58, (.8, 30), "prop"),
    "weight_bench": (IF, 24, 70, (.8, 26), "prop"), "dumbbells": (IF, 25, 64, (.9, 18), "prop"),
    "dj_booth": (IF, 26, 122, (.95, 26), "prop"), "bar": (IF, 27, 136, (.98, 30), "prop"),
    "clothes_rack": (IF, 28, 96, (.95, 16), "prop"), "mannequin": (IF, 29, 26, (.7, 8), "prop"),
    "register": (IF, 30, 82, (.95, 20), "prop"),
    "sink_counter": (KB, 20, 112, (.98, 24), "prop"), "kitchen_island": (KB, 26, 126, (.95, 30), "prop"),
    "wine_rack": (KB, 11, 36, (.95, 14), "prop"), "pantry": (KB, 12, 48, (.95, 14), "prop"),
    "glass_cabinet": (KB, 10, 50, (.95, 14), "prop"), "dresser": (KB, 33, 52, (.95, 16), "prop"),
    "shoe_rack": (KB, 34, 52, (.95, 16), "prop"), "closet": (KB, 35, 60, (.95, 16), "prop"),
    "vanity": (KB, 38, 92, (.95, 18), "prop"), "shower": (KB, 40, 76, (.95, 30), "prop"),
    "bathtub": (KB, 41, 86, (.95, 26), "prop"), "toilet": (KB, 42, 30, (.8, 14), "prop"),
    "double_sink": (KB, 44, 86, (.95, 18), "prop"), "washer": (KB, 45, 44, (.95, 16), "prop"),
    "nightstand": (KB, 55, 32, (.9, 12), "prop"), "desk_laptop": (KB, 73, 86, (.95, 20), "prop"),
    "lockers": (KB, 75, 66, (.95, 14), "prop"), "storage_shelf": (KB, 76, 66, (.95, 14), "prop"),
    "safe": (KB, 78, 40, (.9, 14), "prop"), "first_aid": (KB, 79, 34, (.9, 10), "prop"),
    "vending_drinks": (KB, 80, 50, (.95, 16), "prop"), "filing": (KB, 74, 34, (.9, 12), "prop"),
    "plant_tall": (KB, 17, 46, (.6, 12), "prop"), "plant_stand": (KB, 27, 38, (.6, 12), "prop"),
    "plant_flowers": (DB, 13, 36, (.7, 10), "prop"), "plant_bonsai": (DB, 18, 40, (.7, 10), "prop"),
    "plant_bamboo": (DB, 16, 40, (.8, 10), "prop"), "plant_tree": (DB, 15, 36, (.6, 10), "prop"),
    "lamp_arc": (DB, 20, 40, (.4, 8), "prop"), "lamp_paper": (DB, 21, 22, (.8, 8), "prop"),
    "basketball": (DB, 76, 18, None, "decal"),
    "item_coffee": (DB, 82, 40, None, "item"), "item_pizza": (DB, 83, 56, None, "item"), "cactus": (DB, 78, 20, (.8, 6), "prop"),
    "bin_office": (DB, 84, 20, (.8, 6), "prop"),
    # --- rugs & wall decorations (drawn flat, no collision) ---
    **{f"rug_{n}": (DB, i, w, None, "decal") for n, i, w in [
        ("persian", 0, 118), ("navy", 1, 104), ("beige", 2, 104), ("diamond", 3, 110), ("round_beige", 4, 80),
        ("round_black", 5, 80), ("zebra", 6, 120), ("gold", 7, 120)]},
    "mat": (FB, 77, 50, None, "decal"),
    **{f"pic_{n}": (DB, i, w, None, "wall") for n, i, w in [
        ("city", 32, 54), ("mountain", 33, 50), ("wave", 34, 48), ("sunset", 35, 54), ("vinyl", 37, 34),
        ("jersey", 38, 34), ("mirror", 31, 30)]},
    **{f"win_{n}": (DB, i, w, None, "wall") for n, i, w in [
        ("night", 44, 66), ("day", 45, 62), ("rain", 46, 60), ("dusk", 47, 62), ("arch", 48, 58)]},
    **{f"curtain_{n}": (DB, i, 66, None, "wall") for n, i in [("beige", 49), ("black", 50), ("red", 51), ("white", 52)]},
    "wall_lamp": (DB, 26, 26, None, "wall"), "wall_sconce": (DB, 28, 12, None, "wall"),
    # --- outdoor ---
    "fountain": (P5, 132, 150, (.86, 50), "prop"), "market_stall": (P5, 160, 120, (.95, 22), "prop"),
    "market_tent": (P5, 155, 118, (.9, 20), "prop"), "statue": (P5, 133, 60, (.7, 18), "prop"),
    "map_board": (P5, 121, 76, (.9, 10), "prop"), "mailbox": (P5, 125, 24, (.8, 8), "prop"),
    "bus_sign": (P5, 120, 24, (.4, 6), "prop"), "crate_stack": (P5, 156, 46, (.95, 16), "prop"),
    "barrel_wood": (P5, 163, 30, (.9, 12), "prop"), "hay": (P5, 164, 48, (.95, 18), "prop"),
    "tree_round": (P5, 60, 96, (.2, 10), "tree"), "tree_sakura": (P5, 61, 96, (.2, 10), "tree"),
    "tree_autumn": (P5, 62, 96, (.2, 10), "tree"), "tree_lilac": (P5, 64, 92, (.2, 10), "tree"),
    "palm_big": (P5, 65, 84, (.15, 8), "tree"),
    "flowers_white": (P5, 85, 40, (.8, 10), "plant"), "flowers_red": (P5, 86, 40, (.8, 10), "plant"),
    "flowers_mix": (P5, 87, 40, (.8, 10), "plant"), "hedge": (P5, 68, 70, (.98, 16), "plant"),
    "dumpster_green": (P6, 92, 66, (.95, 18), "prop"), "dumpster_blue": (P6, 91, 50, (.95, 18), "prop"),
    "trash_bags": (P6, 93, 46, (.9, 12), "prop"), "crate": (P6, 95, 32, (.95, 12), "prop"),
    "barrel_red": (P6, 103, 26, (.9, 10), "prop"), "barrel_blue": (P6, 104, 26, (.9, 10), "prop"),
    "water_tower": (P6, 117, 92, (.8, 20), "prop"), "bus_shelter": (P6, 118, 120, (.95, 14), "prop"),
    "bench_park": (P6, 122, 66, (.95, 12), "prop"), "fence_chain": (P6, 67, 120, (1.0, 8), "prop"),
    "planter_pink": (P6, 124, 74, (.95, 16), "prop"), "planter_yellow": (P6, 125, 72, (.95, 16), "prop"),
    "planter_purple": (P6, 132, 64, (.95, 16), "prop"), "planter_vines": (P6, 131, 86, (.95, 18), "prop"),
    "tree_city": (P6, 110, 100, (.2, 10), "tree"), "tree_city2": (P6, 111, 100, (.2, 10), "tree"),
    "tree_cherry": (P6, 109, 100, (.2, 10), "tree"), "tree_maple": (P6, 112, 100, (.2, 10), "tree"),
    "bush_round": (P6, 120, 64, (.85, 14), "plant"),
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

SEAMLESS = {"sand", "water1", "water2"}

def seamless(im):
    """Make a texture tile without visible seams: cross-fade it with a half-shifted copy."""
    a = np.array(im.convert("RGB")).astype(np.float32)
    h, w = a.shape[:2]
    mx = np.sin(np.pi * (np.arange(w) + .5) / w)[None, :]
    my = np.sin(np.pi * (np.arange(h) + .5) / h)[:, None]
    m = np.clip((mx * my) ** 0.8, 0, 1)[..., None]
    shifted = np.roll(np.roll(a, w // 2, axis=1), h // 2, axis=0)
    out = a * m + shifted * (1 - m)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).convert("RGBA")

def shore_tiles(dst, meta):
    """Procedural beach tiles that tile horizontally: damp sand and the wet-sand / foam / water edge."""
    sand = np.array(Image.open(os.path.join(dst, "ground", "sand.png")).convert("RGB")).astype(np.float32)
    water = np.array(Image.open(os.path.join(dst, "ground", "water1.png")).convert("RGB")).astype(np.float32)
    T = TILE
    damp = np.clip(sand * np.array([.9, .87, .84]), 0, 255)
    wet = np.clip(sand * np.array([.72, .68, .66]), 0, 255)
    deep = np.clip(water * np.array([.78, .82, .9]), 0, 255)
    xs = np.arange(T)
    edge = 22 + 3 * np.sin(2 * np.pi * xs / T * 2) + 1.4 * np.sin(2 * np.pi * xs / T * 5 + 1)   # periodic: tiles seamlessly
    out = np.zeros((T, T, 3), np.float32)
    foam = np.array([242, 250, 255], np.float32); lite = np.array([170, 226, 240], np.float32)
    for y in range(T):
        for x in range(T):
            d = y - edge[x]
            if d < -6: c = wet[y, x]
            elif d < -2.5: c = wet[y, x] * .35 + foam * .65
            elif d < 0.5: c = foam
            elif d < 3: c = water[y, x] * .45 + lite * .55
            else: c = water[y, x]
            out[y, x] = c
    for name, arr in (("sand_damp", damp), ("water_shore", out), ("water_deep", deep)):
        Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).save(os.path.join(dst, "ground", name + ".png"))
        meta["ground"][name] = f"ground/{name}.png"

def main(ext, dst):
    meta = {"tile": TILE, "ground": {}, "objects": {}, "building": {}}
    for sub in ("ground", "objects", "building"):
        os.makedirs(os.path.join(dst, sub), exist_ok=True)
    for name, (sh, i, f) in GROUND.items():
        im = crop_frac(load(ext, sh, i), f).convert("RGBA")
        im = resize(im, TILE, TILE)
        if name in SEAMLESS:
            im = seamless(im)
        a = np.array(im); a[..., 3] = 255; Image.fromarray(a).save(os.path.join(dst, "ground", name + ".png"))
        meta["ground"][name] = f"ground/{name}.png"
    shore_tiles(dst, meta)
    for name, (sh, i, sc, foot, kind) in OBJECTS.items():
        im = load(ext, sh, i)
        s = OBJ_S * sc
        im = resize(im, round(im.width * s), round(im.height * s))
        im.save(os.path.join(dst, "objects", name + ".png"))
        o = {"file": f"objects/{name}.png", "w": im.width, "h": im.height, "kind": kind}
        if foot:
            o["body"] = [round(im.width * foot[0]), foot[1]]
        meta["objects"][name] = o
    for name, (sh, i, tw, foot, kind) in SIZED.items():
        im = load(ext, sh, i)
        h = round(im.height * tw / im.width)
        im = resize(im, tw, h)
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
