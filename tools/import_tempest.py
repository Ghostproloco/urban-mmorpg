"""Cut the owner's TEMPESTAD sheets (raw/tempest_*.jpg, ChatGPT art with a baked checkerboard) into game assets.
Run from the repo root: python3 tools/import_tempest.py
Writes client/public/assets/weapons/tempest*.png, tempest_fx/*.png (animation strips) and the `tempest` entry of
weapons.json + tempest_fx/strips.json. No generated art: everything comes from the supplied sheets.
"""
from pathlib import Path
import json
import numpy as np
from scipy import ndimage
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / 'raw'
OUT = ROOT / 'client/public/assets/weapons'
FX = OUT / 'tempest_fx'


def load(name):
    return Image.open(RAW / f'tempest_{name}.jpg').convert('RGB')


def cut_solid(img, box, pad=8):
    """a solid sprite on the baked checkerboard: remove the edge-connected neutral grey, keep the rest (enclosed metal too)"""
    x0, y0, x1, y1 = box
    im = img.crop((x0 - pad, y0 - pad, x1 + pad, y1 + pad)).convert('RGBA')
    a = np.array(im); rgb = a[:, :, :3].astype(int)
    neutral = (rgb.max(2) - rgb.min(2) < 22) & (rgb.mean(2) > 68) & (rgb.mean(2) < 235)
    seed = np.zeros_like(neutral)
    seed[0, :] = neutral[0, :]; seed[-1, :] = neutral[-1, :]; seed[:, 0] = neutral[:, 0]; seed[:, -1] = neutral[:, -1]
    bg = ndimage.binary_propagation(seed, mask=neutral)
    fg = ~bg
    lab, n = ndimage.label(fg); sizes = np.bincount(lab.ravel()); sizes[0] = 0
    main = lab == sizes.argmax(); vicinity = ndimage.binary_dilation(main, iterations=24)
    keep = ndimage.binary_fill_holes(main)
    for i in range(1, n + 1):
        if sizes[i] > 60 and np.any((lab == i) & vicinity): keep |= lab == i
    a[:, :, 3] = np.where(keep, 255, 0); a[~keep] = 0
    out = Image.fromarray(a)
    return out.crop(out.getbbox())


def glow(img, box, black_bg=False):
    """an energy effect on a dark baked background: alpha from colour saturation and white-hot cores"""
    im = img.crop(box).convert('RGB')
    a = np.array(im).astype(float)
    if black_bg:
        al = np.clip(a.max(2) / 110.0, 0, 1)
    else:
        sat = a.max(2) - a.min(2)
        al = np.clip((sat - 22) / 75.0 + np.maximum(0, a.mean(2) - 185) / 45.0, 0, 1)
    al = ndimage.gaussian_filter(al, .6)
    out = np.dstack([np.clip(a * 1.12, 0, 255), al * 255]).astype(np.uint8)
    res = Image.fromarray(out, 'RGBA')
    return res


def frames_at(img, centres, half, y0, y1, **kw):
    """one effect frame per centre: the glow around it (components that touch the middle of the cell), nothing of its neighbours"""
    out = []
    for c in centres:
        x0 = max(0, c - half); fr = glow(img, (x0, y0, min(2400, c + half), y1), **kw)
        a = np.array(fr); m = a[:, :, 3] > 40
        lab, n = ndimage.label(ndimage.binary_dilation(m, iterations=10))
        mid = np.zeros_like(m); cx = c - x0; mid[:, max(0, cx - half // 2):cx + half // 2] = True
        keep = np.isin(lab, np.unique(lab[mid & (lab > 0)])) if n else m
        a[~keep] = 0; out.append(Image.fromarray(a, 'RGBA'))
    return out


def fit(im, w, h):
    s = min(w / im.width, h / im.height)
    return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.Resampling.LANCZOS)


def strip(frames, fw, fh, name, record, trim=True):
    """frames -> one transparent strip of fw x fh cells, each frame scaled by the same factor and centred"""
    boxes = [f.getbbox() or (0, 0, 1, 1) for f in frames]
    cropped = [f.crop(b) for f, b in zip(frames, boxes)]
    s = min(fw / max(c.width for c in cropped), fh / max(c.height for c in cropped))
    sheet = Image.new('RGBA', (fw * len(frames), fh), (0, 0, 0, 0))
    for i, c in enumerate(cropped):
        r = c.resize((max(1, round(c.width * s)), max(1, round(c.height * s))), Image.Resampling.LANCZOS)
        sheet.paste(r, (i * fw + (fw - r.width) // 2, (fh - r.height) // 2 if name not in ('strike',) else fh - r.height), r)
    sheet.save(FX / f'{name}.png')
    record[name] = {'fw': fw, 'fh': fh, 'n': len(frames)}


def blank(img, rects):
    a = np.array(img)
    for x0, y0, x1, y1 in rects: a[y0:y1, x0:x1] = a[0, 0] if False else (30, 30, 34)
    return Image.fromarray(a)


def main():
    OUT.mkdir(parents=True, exist_ok=True); FX.mkdir(parents=True, exist_ok=True)
    meta_path = OUT / 'weapons.json'; meta = json.loads(meta_path.read_text())

    # ---- in the hand: four views of the carbine --------------------------------------------------------------
    hand = load('hand')
    east = cut_solid(hand, (1275, 134, 1727, 284))
    north = cut_solid(hand, (871, 28, 929, 375))
    def small(im, length): s = length / max(im.size); return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.Resampling.LANCZOS)
    east = small(east, 68); north = small(north, 66); south = ImageOps.flip(north)
    views = {'east': east, 'west': ImageOps.mirror(east), 'north': north, 'south': south}
    rec = {}
    for d, im in views.items():
        w, h = im.size
        if d == 'east': grip, tip = [round(w * .27), round(h * .77)], [w - 1, round(h * .43)]
        elif d == 'west': grip, tip = [round(w * .73), round(h * .77)], [0, round(h * .43)]
        elif d == 'north': grip, tip = [round(w * .5), round(h * .72)], [round(w * .5), 0]
        else: grip, tip = [round(w * .5), round(h * .28)], [round(w * .5), h - 1]
        im.save(OUT / f'tempest_{d}.png'); rec[d] = {'w': w, 'h': h, 'grip': grip, 'tip': tip}
    east.save(OUT / 'tempest.png'); small(cut_solid(hand, (1275, 134, 1727, 284)), 84).save(OUT / 'tempest_icon.png')
    meta['weapons']['tempest'] = {**rec['east'], 'kind': 'gun', 'sc': 1.25, 'flair': True, 'views': rec}
    meta_path.write_text(json.dumps(meta, indent=1) + '\n')

    # ---- shop cards, ability icon and the limited badge --------------------------------------------------------
    icons = load('icons')
    for name, box in {'card_0': (80, 90, 601, 615), 'card_1': (666, 87, 1188, 615), 'card_2': (1246, 90, 1768, 615), 'ability_icon': (1820, 90, 2320, 615), 'badge': (134, 786, 546, 1204)}.items():
        im = cut_solid(icons, box); im = fit(im, 176, 176) if name != 'badge' else fit(im, 96, 112)
        im.save(OUT / f'tempest_{name}.png')

    # ---- the ability button: ready / pressed / cooldown / active (the disc centres on the supplied sheet) ------------
    btn = load('button'); R = 226
    yy, xx = np.mgrid[-R:R, -R:R]
    disc = np.clip((R - np.hypot(xx + .5, yy + .5)) / 1.5, 0, 1)
    for name, cx in {'ready': 340, 'pressed': 912, 'cooldown': 1485, 'active': 2058}.items():
        a = np.array(btn.crop((cx - R, 369 - R, cx + R, 369 + R)).convert('RGB'))
        im = Image.fromarray(np.dstack([a, (disc * 255).astype(np.uint8)]), 'RGBA')
        im.resize((144, 144), Image.Resampling.LANCZOS).save(OUT / f'tempest_btn_{name}.png')

    # ---- projectile, impact, trail and ammo cell (same names as the other energy weapons) -------------------------
    fx = load('fx'); strips = {}
    row = lambda y0, y1, n, i, pad=0: (round(i * 2400 / n) + pad, y0, round((i + 1) * 2400 / n) - pad, y1)
    muzzle = [glow(fx, row(30, 440, 5, i)) for i in range(5)]
    dart = [glow(fx, row(470, 660, 4, i)) for i in range(4)]
    impact = [glow(fx, row(690, 1090, 6, i)) for i in range(6)]
    arcs = [glow(fx, row(1140, 1385, 3, i)) for i in range(3)]
    cells = [glow(fx, row(1470, 1760, 4, i)) for i in range(4)]
    def one(im, w, h, name): fit(im.crop(im.getbbox()), w, h).save(OUT / name)
    one(dart[0], 72, 24, 'tempest_shot.png'); one(impact[1], 72, 72, 'tempest_impact.png')
    one(dart[2], 72, 24, 'tempest_trail.png'); one(cells[0], 56, 56, 'tempest_ammo.png')
    strip(muzzle, 64, 64, 'muzzle', strips); strip(dart, 72, 24, 'dart', strips); strip(impact[:5], 72, 72, 'spark', strips)
    strip(arcs, 128, 20, 'arc', strips)
    # ---- the Sobrecarga ability sheet -----------------------------------------------------------------------------
    ab = blank(load('ability'), [(0, 0, 340, 56), (0, 292, 340, 340), (0, 714, 372, 762), (0, 1030, 600, 1072), (0, 1222, 592, 1262), (0, 1556, 402, 1604)])
    rows = {'ring': (60, 300, [150 + 300 * i for i in range(8)], 175, (192, 192)),
            'strike': (340, 735, [150, 480, 828, 1182, 1542, 1878, 2208], 185, (64, 192)),
            'aura': (740, 1030, [144, 438, 732, 1020, 1308, 1602], 160, (96, 96)),
            'beam': (1076, 1218, [222, 666, 1128, 1590, 2034], 225, (128, 32)),
            'shock': (1262, 1585, [150, 480, 828, 1176, 1518, 1902, 2250], 190, (256, 256)),
            'scorch': (1606, 1792, [114, 384, 630, 894], 110, (64, 64))}
    for name, (y0, y1, centres, half, (fw, fh)) in rows.items():
        frames = frames_at(ab, centres, half, y0, y1)
        if name == 'scorch':                                   # dark burn marks, not light: the darkness is the alpha
            frames = []
            for c in centres:
                a = np.array(ab.crop((c - half, y0, c + half, y1))).astype(float); lum = a.mean(2)
                al = ndimage.gaussian_filter(np.clip((a.max(2) - a.min(2) - 26) / 70, 0, 1), .8)   # the coloured rim only: the grey checker squares stay out
                frames.append(Image.fromarray(np.dstack([a, np.clip(al, 0, 1) * 255]).astype(np.uint8), 'RGBA'))
        strip(frames, fw, fh, name, strips)
    # ---- the skin overlay (black background = additive) -------------------------------------------------------------
    sk = load('skin'); frames = []
    for r in range(2):
        for c in range(4):
            frames.append(glow(sk, (round(12 + c * 600), round(10 + r * 900), round(12 + c * 600 + 575), round(10 + r * 900 + 875)), black_bg=True))
    strip(frames, 96, 144, 'skin', strips)
    (FX / 'strips.json').write_text(json.dumps(strips, indent=1) + '\n')
    print('ok', strips)


if __name__ == '__main__':
    main()
