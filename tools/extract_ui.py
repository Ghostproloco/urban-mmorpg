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
# sheets cut by explicit boxes (x, y, w, h) in source pixels
BOXES = {
    "ui_touch": {
        "joy_base": (25, 192, 317, 323), "joy_base_on": (25, 529, 317, 322),
        "joy_knob": (352, 308, 113, 119), "joy_knob_on": (474, 309, 114, 118),
        "btn_punch": (617, 131, 172, 175), "btn_punch_on": (798, 130, 167, 176),
        "btn_hand": (1015, 131, 173, 176), "btn_hand_on": (1194, 131, 169, 175),
        "btn_run": (617, 327, 172, 176), "btn_run_on": (798, 327, 169, 176),
        "btn_sit": (1015, 327, 173, 176), "btn_sit_on": (1195, 327, 170, 176),
        "btn_bag": (617, 524, 173, 177), "btn_bag_on": (798, 525, 169, 177),
        "btn_chat": (1013, 525, 173, 177), "btn_chat_on": (1194, 525, 171, 177),
        "btn_map": (608, 722, 175, 178), "btn_map_on": (791, 722, 172, 180),
        "btn_gear": (1008, 722, 176, 181), "btn_gear_on": (1192, 722, 173, 181),
        "btn_plus": (1395, 400, 119, 122), "btn_minus": (1395, 545, 119, 124),
    },
    "ui_chat": {
        "chat_panel": (854, 130, 555, 276), "chat_input": (58, 398, 546, 66), "chat_send": (604, 398, 92, 66),
        "tab_global": (31, 547, 158, 85), "tab_friends": (190, 547, 155, 86), "tab_gang": (346, 547, 153, 86), "tab_pm": (500, 547, 154, 86),
        "tab_global_on": (28, 651, 162, 96), "tab_friends_on": (190, 651, 156, 96), "tab_gang_on": (346, 652, 153, 95), "tab_pm_on": (499, 652, 155, 95),
        "bubble": (834, 570, 178, 137),
        "emote_0": (25, 795, 178, 180), "emote_1": (213, 795, 177, 180), "emote_2": (400, 795, 177, 180),
        "emote_3": (588, 794, 176, 181), "emote_4": (774, 794, 176, 181), "emote_5": (960, 794, 177, 181),
        "emote_6": (1147, 794, 176, 181), "emote_7": (1333, 794, 179, 181),
    },
    "ui_windows": {
        "win_panel": (25, 32, 628, 451), "win_close": (1281, 25, 102, 102), "win_close_on": (1402, 25, 103, 102),
        "wtab_bag": (1315, 149, 200, 73), "wtab_fight": (1315, 230, 200, 73), "wtab_people": (1315, 310, 200, 73),
        "wtab_trophy": (1315, 391, 200, 73), "wtab_gear": (1315, 471, 200, 73), "wtab_bag_on": (1080, 144, 214, 76),
        "slot": (23, 541, 125, 126), "slot_on": (157, 541, 123, 126), "slot_lock": (290, 541, 125, 126),
        "slot_grey": (449, 546, 110, 111), "slot_green": (569, 546, 110, 111), "slot_blue": (689, 546, 111, 111),
        "slot_purple": (810, 546, 111, 111), "slot_gold": (931, 546, 114, 111),
        "btn_yellow": (28, 701, 339, 85), "btn_yellow_on": (28, 797, 338, 81), "btn_dark": (395, 702, 306, 85),
        "btn_dark_on": (392, 797, 309, 80), "btn_red": (727, 701, 310, 86), "btn_red_on": (725, 797, 312, 80),
        "check_off": (1135, 607, 71, 72), "check_on": (1244, 607, 76, 72),
        "toggle_off": (1101, 711, 124, 77), "toggle_on": (1249, 711, 123, 77),
        "tooltip": (396, 898, 603, 118),
    },
}

for sheet, boxes in BOXES.items():
    a = np.array(Image.open(f"raw/{sheet}.png").convert("RGBA"))
    for name, (x, y, w, h) in boxes.items():
        crop = a[y:y + h, x:x + w].copy()
        keep = ndimage.binary_fill_holes(crop[..., 3] > 200)
        crop[..., 3] = np.where(keep, 255, 0)
        im = Image.fromarray(crop).resize((round(w * SCALE), round(h * SCALE)), Image.LANCZOS)
        al = np.array(im); al[..., 3] = np.where(al[..., 3] > 128, 255, 0)
        Image.fromarray(al).save(f"client/public/assets/ui/{name}.png")
    print(sheet, len(boxes), "pieces")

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


# ---- icon grids: detected automatically, named in reading order ----
ICONS = {
    "ui_icons": ("icon", ["bag", "shirt", "cap", "shopbag", "map", "friends", "gang", "key",
                          "missions", "briefcase", "trophy", "gear", "sound", "mute", "bell", "user",
                          "logout", "lock", "plus", "trash", "gift", "energy", "star", "coin",
                          "cash", "diamond", "tools", "dumbbell", "basketball", "skateboard", "spray", "city",
                          "shop", "house", "court", "bench", "lamp", "tree", "cone", "safe"]),
    "ui_icons_framed": ("iconf", ["bag", "shirt", "cap", "shopbag", "map", "friends",
                                  "gang", "key", "missions", "briefcase", "trophy", "gear",
                                  "sound", "mute", "bell", "user", "logout", "lock",
                                  "plus", "trash", "gift", "energy", "star", "coin", "cash", "diamond"]),
}
ICON_PX = 64
for sheet, (prefix, names) in ICONS.items():
    a = np.array(Image.open(f"raw/{sheet}.png").convert("RGBA"))
    m = ndimage.binary_fill_holes(a[..., 3] > 200)
    lab, n = ndimage.label(m)
    found = []
    for i, sl in enumerate(ndimage.find_objects(lab)):
        if (lab[sl] == i + 1).sum() > 1500:
            found.append((round(sl[0].start / 200), sl[1].start, sl, i + 1))
    found.sort()
    assert len(found) == len(names), (sheet, len(found))
    for (_, _, sl, lid), name in zip(found, names):
        crop = a[sl].copy()
        keep = ndimage.binary_fill_holes(lab[sl] == lid)
        crop[..., 3] = np.where(keep, 255, 0)
        im = Image.fromarray(crop)
        k = ICON_PX / max(im.size)
        im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
        al = np.array(im); al[..., 3] = np.where(al[..., 3] > 128, 255, 0)
        Image.fromarray(al).save(f"client/public/assets/ui/{prefix}_{name}.png")
    print(sheet, len(names), "icons")


# ---- title screen: logo, skyline background and app icons ----
t = np.array(Image.open("raw/ui_title.png").convert("RGBA"))
def cut(x, y, w, h):
    c = t[y:y + h, x:x + w].copy()
    c[..., 3] = np.where(ndimage.binary_fill_holes(c[..., 3] > 200), 255, 0)
    return Image.fromarray(c)
logo = cut(60, 15, 957, 571)
logo.resize((640, round(571 * 640 / 957)), Image.LANCZOS).save("client/public/assets/ui/logo.png")
cut(28, 618, 1482, 365).convert("RGB").save("client/public/assets/ui/title_bg.jpg", quality=88)
icon = cut(1135, 201, 347, 350)
for size, name in [(512, "icon-512.png"), (192, "icon-192.png"), (180, "apple-touch-icon.png"), (32, "favicon.png")]:
    icon.resize((size, size), Image.LANCZOS).save(f"client/public/{name}")
print("title screen assets")
