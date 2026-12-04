"""Art for the gang bases (interior), the Events Hall and the Admin House, cut from four transparent sheets in raw/:

  raw/bases_interior.png    floors, 5 wall styles, safe in 4 states, racks, lockers, crates, furniture  -> fl_bs_*, wall_in_bs*, objects bs_*
  raw/events_exterior.png   facade kits for the Events Hall and the Admin House                         -> objects hall_events_front / hall_admin_front
  raw/events_interior.png   dance floors, stage, DJ booth, tables, balloons, sofas...                   -> fl_ev_*, wall_in_ev*, objects ev_*
  raw/admin_interior.png    marble floors, control desk, wall screen, sofas, server racks...             -> fl_ad_*, wall_in_ad*, objects ad_*

Every piece is a connected blob of its sheet (index = row, column in reading order, see tools/import_armory.py `blobs`).
Output goes to client/public/assets/world/{ground,objects}/ and world.json is updated (idempotent).
Usage (repo root): python3 tools/import_hall_art.py
"""
import importlib.util, json, os
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location("ia", os.path.join(ROOT, "tools", "import_armory.py"))
ia = importlib.util.module_from_spec(spec); spec.loader.exec_module(ia)
META, OUT = ia.META, ia.OUT


def sheet(name):
    im = ia.load(name + ".png"); return im, ia.blobs(im, minsize=300, dil=2)


def wall_tiles(im, b, name):
    """a wall face (2 tiles tall) -> the two interior wall tiles name_t / name_b"""
    x0, y0, x1, y1, _ = b
    mx = int((x1 - x0) * 0.12)
    face = im.crop((x0 + mx, y0 + 4, x1 - mx, y1 - 4)).convert("RGB").resize((48, 96), Image.LANCZOS)
    for part, box in (("_t", (0, 0, 48, 48)), ("_b", (0, 48, 48, 96))):
        face.crop(box).save(os.path.join(OUT, "ground", name + part + ".png"))
        META["ground"][name + part] = f"ground/{name}{part}.png"


def floor(im, b, name):
    x0, y0, x1, y1, _ = b
    ia.tile(im, (x0 + 6, y0 + 6, x1 - 6, y1 - 6), name)


def put(im, R, name, rc, width, kind="prop", body=None):
    r, c = rc
    ia.obj(name, ia.cut(im, R[r][c]), kind, width=width, body=body)


def region(im, box, name, width, body=None):
    """an assembled picture (e.g. a whole facade) cropped as one object"""
    a = np.asarray(im).copy(); a[..., 3] = np.where(a[..., 3] > 200, 255, 0)
    x0, y0, x1, y1 = box
    ia.obj(name, a[y0:y1, x0:x1], "prop", width=width, body=body)


def main():
    # ---------------- gang bases, interior ----------------
    im, R = sheet("bases_interior")
    for c, n in enumerate(["steel", "concrete", "cracked", "wood", "checker", "carpet", "rubber"]):
        floor(im, R[0][c], "fl_bs_" + n)
    for (r, c), n in {(1, 1): "wall_in_bsbrick", (1, 4): "wall_in_bsconcrete", (1, 8): "wall_in_bssteel", (1, 12): "wall_in_bscontainer", (1, 16): "wall_in_bsneon"}.items():
        wall_tiles(im, R[r][c], n)
    for i in range(4):
        put(im, R, f"bs_safe_{i}", (2, i), 60, body=(.6, 14))
    for i, (rc, w) in enumerate([((2, 4), 84), ((2, 5), 84), ((2, 6), 72), ((2, 7), 52)]):
        put(im, R, f"bs_sandbags_{i}", rc, w, body=(.95, 12))
    for i, rc in enumerate([(3, 0), (3, 1), (3, 2), (3, 3)]):
        put(im, R, f"bs_rack_{i}", rc, 70, "decal")
    put(im, R, "bs_lockers", (3, 4), 96, body=(.95, 14)); put(im, R, "bs_locker", (3, 5), 34, body=(.95, 14))
    put(im, R, "bs_map_table", (3, 6), 112, body=(.9, 16))
    put(im, R, "bs_ammo_green", (3, 7), 40, body=(.9, 10)); put(im, R, "bs_ammo_open", (3, 8), 40, body=(.9, 10)); put(im, R, "bs_ammo_small", (4, 0), 36, body=(.9, 8))
    put(im, R, "bs_crates", (5, 0), 84, body=(.95, 18)); put(im, R, "bs_chest", (5, 1), 40, body=(.9, 10))
    put(im, R, "bs_barrel_red", (5, 2), 38, body=(.8, 10)); put(im, R, "bs_barrel_blue", (5, 3), 36, body=(.8, 10)); put(im, R, "bs_cable", (5, 4), 28, body=(.8, 8))
    put(im, R, "bs_banner", (5, 5), 56, "decal"); put(im, R, "bs_floodlight", (5, 6), 38, body=(.5, 8))
    put(im, R, "bs_sofa", (5, 7), 118, body=(.95, 16)); put(im, R, "bs_vending", (5, 8), 50, body=(.9, 12)); put(im, R, "bs_mat", (5, 9), 58, "decal")

    # ---------------- events hall, interior ----------------
    im, R = sheet("events_interior")
    for c, n in enumerate(["parquet", "parquet2", "dance", "carpet", "carpet_corner", "planks", "tile"]):
        floor(im, R[0][c], "fl_ev_" + n)
    for (r, c), n in {(0, 7): "wall_in_evbrick", (0, 11): "wall_in_evwood", (0, 15): "wall_in_evcurtain"}.items():
        wall_tiles(im, R[r][c], n)
    put(im, R, "ev_stage", (1, 0), 300, body=(.95, 24)); put(im, R, "ev_speaker", (1, 1), 46, body=(.9, 12))
    put(im, R, "ev_dj", (1, 2), 190, body=(.9, 18)); put(im, R, "ev_podium", (1, 3), 46, body=(.8, 10)); put(im, R, "ev_prizes", (1, 4), 130, body=(.95, 14))
    put(im, R, "ev_board", (2, 0), 140, "decal"); put(im, R, "ev_table4", (2, 1), 84, body=(.7, 12)); put(im, R, "ev_table2", (2, 2), 70, body=(.7, 10))
    put(im, R, "ev_buffet", (2, 3), 190, body=(.95, 14))
    for i, c in enumerate(range(4, 8)):
        put(im, R, f"ev_balloons_{i}", (2, c), 38, body=(.4, 6))
    put(im, R, "ev_lights", (3, 0), 44, body=(.5, 8)); put(im, R, "ev_discoball", (3, 1), 34, body=(.4, 8)); put(im, R, "ev_led", (3, 2), 40, body=(.5, 8))
    put(im, R, "ev_ticket", (3, 3), 88, body=(.9, 14)); put(im, R, "ev_sofa", (3, 4), 104, body=(.95, 14)); put(im, R, "ev_sofa_corner", (3, 5), 112, body=(.95, 14)); put(im, R, "ev_seat", (3, 6), 44, body=(.9, 12))
    put(im, R, "ev_palm", (4, 0), 76, body=(.4, 10)); put(im, R, "ev_palm_small", (4, 1), 50, body=(.4, 8)); put(im, R, "ev_photowall", (4, 2), 150, body=(.95, 14))
    put(im, R, "ev_rope_a", (4, 3), 46, body=(.8, 6)); put(im, R, "ev_rope_b", (4, 4), 46, body=(.8, 6)); put(im, R, "ev_arcade", (4, 5), 54, body=(.9, 12))
    for i, c in enumerate(range(6, 11)):
        put(im, R, f"ev_poster_{i}", (4, c), 38, "decal")

    # ---------------- admin house, interior ----------------
    im, R = sheet("admin_interior")
    for c, n in enumerate(["marble", "carpet", "tile"]):
        floor(im, R[0][c], "fl_ad_" + n)
    wall_tiles(im, R[0][3], "wall_in_adslate"); wall_tiles(im, R[0][7], "wall_in_admarble")
    put(im, R, "ad_screen", (1, 0), 240, "decal")
    for i in range(3):
        put(im, R, f"ad_rack_{i}", (1, 1 + i), 44, body=(.9, 12))
    put(im, R, "ad_desk", (1, 4), 200, body=(.95, 20)); put(im, R, "ad_table", (2, 0), 150, body=(.8, 18))
    put(im, R, "ad_sofa", (2, 1), 130, body=(.95, 14)); put(im, R, "ad_armchair", (2, 2), 60, body=(.9, 12)); put(im, R, "ad_coffee", (2, 3), 92, body=(.9, 12))
    put(im, R, "ad_sofa2", (2, 4), 112, body=(.95, 14)); put(im, R, "ad_lamp", (2, 5), 34, body=(.4, 8))
    put(im, R, "ad_cabinet", (3, 0), 44, body=(.9, 12)); put(im, R, "ad_drawers", (3, 1), 88, body=(.95, 12)); put(im, R, "ad_shelf", (3, 2), 140, body=(.95, 14))
    put(im, R, "ad_coffeemachine", (3, 3), 56, body=(.9, 10)); put(im, R, "ad_water", (3, 4), 36, body=(.8, 8)); put(im, R, "ad_trophies", (3, 5), 112, body=(.95, 14))
    put(im, R, "ad_plant", (3, 6), 52, body=(.5, 8)); put(im, R, "ad_plant2", (3, 7), 52, body=(.5, 8)); put(im, R, "ad_lamp2", (3, 8), 28, body=(.4, 8)); put(im, R, "ad_lamp3", (3, 9), 58, body=(.3, 8))
    put(im, R, "ad_vault_door", (4, 0), 96, "decal"); put(im, R, "ad_camera", (4, 3), 34, "decal"); put(im, R, "ad_monitors", (4, 4), 72, body=(.8, 10))
    put(im, R, "ad_planter", (4, 9), 130, body=(.95, 12))

    # ---------------- facades (assembled from the kit, one picture each) ----------------
    im, R = sheet("events_exterior")
    a = np.asarray(im)
    def span(rows):
        bs = [b for r, c in rows for b in [R[r][c]]]
        return min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs)
    ev = span([(1, c) for c in range(5)])                                                    # the facade row (pillar to pillar)
    region(im, ev, "hall_events_front", 300, body=(1.0, 16))
    region(im, span([(5, c) for c in range(7)]), "hall_admin_front", 300, body=(1.0, 16))
    ia.obj("hall_flag", ia.cut(im, R[0][6]), "decal", width=44) if len(R[0]) > 6 else None
    put(im, R, "hall_topiary", (2, 0), 40, body=(.6, 8)); put(im, R, "hall_rope", (2, 2), 46, body=(.8, 6))
    put(im, R, "hall_carpet", (2, 4), 200, "decal"); put(im, R, "hall_floodlight", (2, 5), 40, body=(.5, 8))

    # ---------------- gang base facades (5 rows of 16 pieces: 4 wall, door, 2 windows, 3 roof, crest, lamp, ground, crates, barrels, sandbags) ----------------
    im, R = sheet("bases_exterior")
    full = np.asarray(im).copy(); full[..., 3] = np.where(full[..., 3] > 200, 255, 0)
    for i, row in enumerate(R):
        if len(row) < 16: continue
        parts = [row[0], row[1], row[4], row[2], row[3]]                       # left edge, wall, double door, wall, right edge
        W = sum(b[2] - b[0] for b in parts); H = max(b[3] - b[1] for b in parts)
        canvas = np.zeros((H, W, 4), np.uint8); x = 0
        for b in parts:
            piece = full[b[1]:b[3], b[0]:b[2]].copy(); piece[~b[4][b[1]:b[3], b[0]:b[2]]] = 0   # only this blob's pixels
            h = b[3] - b[1]; canvas[H - h:H, x:x + b[2] - b[0]] = np.where(piece[..., 3:4] > 0, piece, canvas[H - h:H, x:x + b[2] - b[0]]); x += b[2] - b[0]
        ia.obj(f"basex_front_{i}", canvas, "prop", width=190, body=(1.0, 14))
        ia.obj(f"basex_crest_{i}", ia.cut(im, row[10]), "decal", width=30)
        ia.obj(f"basex_lamp_{i}", ia.cut(im, row[11]), "decal", width=24)
        ia.obj(f"basex_crates_{i}", ia.cut(im, row[13]), "prop", width=44, body=(.9, 12))
        ia.obj(f"basex_barrels_{i}", ia.cut(im, row[14]), "prop", width=46, body=(.9, 12))
        ia.obj(f"basex_sandbags_{i}", ia.cut(im, row[15]), "prop", width=48, body=(.9, 10))

    json.dump(META, open(os.path.join(OUT, "world.json"), "w"), indent=1)
    n = sum(1 for k in META["objects"] if k.split("_")[0] in ("bs", "ev", "ad", "hall", "basex"))
    print("ok:", n, "objects")


if __name__ == "__main__":
    main()
