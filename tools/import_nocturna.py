"""Cut the owner's NOCTURNA sheets (raw/nocturna_*.jpg, ChatGPT art with a baked checkerboard) into game assets.
Run from the repo root: python3 tools/import_nocturna.py
Writes client/public/assets/weapons/nocturna*.png (rifle + the hidden twin-pistol mode "nocturna_fangs"), the four round
ability icons ab_nocturna_*.png, nocturna_fx/*.png animation strips + strips.json + the scope overlays, and the `nocturna`
and `nocturna_fangs` entries of weapons.json. No generated art: everything comes from the supplied sheets.
"""
from pathlib import Path
import json
import sys
import numpy as np
from scipy import ndimage
from PIL import Image, ImageOps

sys.path.insert(0, str(Path(__file__).resolve().parent))
import import_tempest as T   # cut_solid / glow / strip / fit
import import_eclipse as E   # cut_dark: sheets with a DARK baked checkerboard

ROOT = T.ROOT; RAW = ROOT / 'raw'; OUT = ROOT / 'client/public/assets/weapons'; FX = OUT / 'nocturna_fx'
load = lambda n: Image.open(RAW / f'nocturna_{n}.jpg').convert('RGB')


def small(im, length):
    s = length / max(im.size); return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.Resampling.LANCZOS)


def strip(frames, fw, fh, name, rec):
    T.FX = FX; T.strip(frames, fw, fh, name, rec)


def views_of(east, length, tip_row, grip, name, meta, kind='gun', sc=1.0):
    """east view (barrel to the right) -> east/west/north/south; the game rotates nothing else"""
    east = small(east, length); north = east.rotate(90, expand=True, resample=Image.Resampling.BICUBIC)
    v = {'east': east, 'west': ImageOps.mirror(east), 'north': north, 'south': ImageOps.flip(north)}
    rec = {}
    for d, im in v.items():
        w, h = im.size; ty = round(h * tip_row)
        if d == 'east': g, t = [round(w * grip[0]), round(h * grip[1])], [w - 1, ty]
        elif d == 'west': g, t = [round(w * (1 - grip[0])), round(h * grip[1])], [0, ty]
        elif d == 'north': g, t = [round(w * grip[1]), round(h * (1 - grip[0]))], [round(w * tip_row), 0]
        else: g, t = [round(w * (1 - grip[1])), round(h * grip[0])], [round(w * (1 - tip_row)), h - 1]
        im.save(OUT / f'{name}_{d}.png'); rec[d] = {'w': w, 'h': h, 'grip': g, 'tip': t}
    east.save(OUT / f'{name}.png')
    meta['weapons'][name] = {**rec['east'], 'kind': kind, 'sc': sc, 'flair': True, 'views': rec}


def disc_icon(sheet, cx, cy, R, out_px=144):
    a = np.array(sheet.crop((cx - R, cy - R, cx + R, cy + R)).convert('RGB'))
    yy, xx = np.mgrid[-R:R, -R:R]; disc = np.clip((R - np.hypot(xx + .5, yy + .5)) / 1.5, 0, 1)
    return Image.fromarray(np.dstack([a, (disc * 255).astype(np.uint8)]), 'RGBA').resize((out_px, out_px), Image.Resampling.LANCZOS)


def cut_alive(img, box):
    """the alive sheet's baked checkerboard is two neutral greys (about 66 and 114): flood from the border over them"""
    a = np.array(img.crop(box).convert('RGBA')); rgb = a[:, :, :3].astype(int)
    neutral = (rgb.max(2) - rgb.min(2) < 14) & (rgb.mean(2) > 50) & (rgb.mean(2) < 128)
    seed = np.zeros_like(neutral); seed[0, :] = neutral[0, :]; seed[-1, :] = neutral[-1, :]; seed[:, 0] = neutral[:, 0]; seed[:, -1] = neutral[:, -1]
    bg = ndimage.binary_propagation(seed, mask=neutral); fg = ~bg
    lab, n = ndimage.label(ndimage.binary_dilation(fg, iterations=3) & fg); sizes = np.bincount(lab.ravel()); sizes[0] = 0
    keep = np.zeros_like(fg)
    main = lab == sizes.argmax(); near = ndimage.binary_dilation(main, iterations=40)
    for i in range(1, n + 1):
        if sizes[i] > 12 and np.any((lab == i) & near): keep |= lab == i
    a[:, :, 3] = np.where(keep, 255, 0); a[~keep] = 0
    out = Image.fromarray(a); return out.crop(out.getbbox())


def scope_frame(sheet, box, out):
    """dark vignette frame kept; inside the lens the baked checkerboard (low saturation, not bright) becomes transparent,
    the red crosshair, runes and the flash stay"""
    im = sheet.crop(box).convert('RGBA'); a = np.array(im); rgb = a[:, :, :3].astype(int); H, W = a.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    ell = ((xx - .5 * W) / (.245 * W)) ** 2 + ((yy - .515 * H) / (.44 * H)) ** 2 <= 1
    plain = (rgb.max(2) - rgb.min(2) < 45) & (rgb.max(2) < 215)
    a[ell & plain, 3] = 0
    Image.fromarray(a, 'RGBA').resize((960, round(960 * H / W)), Image.Resampling.LANCZOS).save(out)


def main():
    FX.mkdir(parents=True, exist_ok=True)
    meta_path = OUT / 'weapons.json'; meta = json.loads(meta_path.read_text()); strips = {}

    # ---- the rifle in the hand (east view from the second hand sheet; north/south are that view turned) -----------------
    h2 = load('hand2')
    rifle = T.cut_solid(h2, (25, 684, 575, 822))
    views_of(rifle, 92, .30, (.30, .62), 'nocturna', meta, sc=1.2)
    small(rifle, 84).save(OUT / 'nocturna_icon.png')

    # ---- the twin fangs (hidden second mode) -------------------------------------------------------------------------
    pi = load('pistols')
    pe = T.cut_solid(pi, (1943, 170, 2241, 375))
    views_of(pe, 30, .30, (.28, .72), 'nocturna_fangs', meta, sc=1.0)
    small(pe, 84).save(OUT / 'nocturna_fangs_icon.png')
    meta['weapons']['nocturna']['holdDelta'] = 0
    meta_path.write_text(json.dumps(meta, indent=1) + '\n')

    # ---- shop card + the limited badge + the living animation --------------------------------------------------------------
    al = load('alive')
    cell = lambda c, r: (c * 600, round(r * 1792 / 6), (c + 1) * 600, round((r + 1) * 1792 / 6))
    c0 = cell(0, 0); card = cut_alive(al, (c0[0] + 2, c0[1] + 2, c0[2] - 2, c0[3] - 2)); T.fit(card, 176, 176).save(OUT / 'nocturna_card_0.png')
    live = [(0, c) for c in range(4)] + [(1, c) for c in range(4)] + [(2, c) for c in range(4)]           # 12 loop frames
    wake = [(3, 0), (3, 1), (3, 2), (3, 3), (4, 0), (5, 0), (5, 1), (5, 3)]                                 # 8 awakening frames
    def one(rc):
        c, r = rc[1], rc[0]; x0, y0, x1, y1 = cell(c, r)
        f = T.glow(al, (x0, y0, x1, y1), black_bg=False)
        a = np.array(f); m = a[:, :, 3] > 30; lab, n = ndimage.label(ndimage.binary_dilation(m, iterations=12))
        if n: a[lab != np.bincount(lab[lab > 0]).argmax()] = 0
        return Image.fromarray(a, 'RGBA')
    # the rifle itself is solid (not a glow): use the solid cut so it keeps its body, then add the glow on top
    def solid(rc):
        c, r = rc[1], rc[0]; x0, y0, x1, y1 = cell(c, r)
        return cut_alive(al, (x0 + 2, y0 + 2, x1 - 2, y1 - 2))
    frames = [solid(rc) for rc in live + wake]
    T.FX = FX; boxes = [f.getbbox() or (0, 0, 1, 1) for f in frames]
    W = max(b[2] - b[0] for b in boxes); H = max(b[3] - b[1] for b in boxes); s = min(280 / W, 120 / H)
    COLS = 10                                              # two rows: no texture is wider than 4096 px (old iPhones)
    sheet = Image.new('RGBA', (280 * COLS, 120 * ((len(frames) + COLS - 1) // COLS)), (0, 0, 0, 0))
    for i, (f, b) in enumerate(zip(frames, boxes)):
        c = f.crop(b); c = c.resize((max(1, round(c.width * s)), max(1, round(c.height * s))), Image.Resampling.LANCZOS)
        sheet.paste(c, ((i % COLS) * 280 + (280 - c.width) // 2, (i // COLS) * 120 + (120 - c.height) // 2), c)
    sheet.save(FX / 'alive.png'); strips['alive'] = {'fw': 280, 'fh': 120, 'n': len(frames), 'cols': COLS, 'loop': 12, 'wake': 8}

    # ---- scope overlays (normal / locked on / recoil flash) + the bat emblem as the limited badge ------------------------
    sc = load('scope')
    for i, box in enumerate([(86, 39, 1265, 712), (1311, 39, 2489, 712), (690, 725, 1886, 1409)]): scope_frame(sc, box, FX / f'scope_{i}.png')
    bat = np.array(sc.crop((541, 45, 786, 129)).convert('RGBA')).astype(int)
    key = np.clip((bat[:, :, :3].max(2) - 55) / 60, 0, 1); bat[:, :, 3] = key * 255
    bi = Image.fromarray(bat.astype(np.uint8), 'RGBA'); bi = bi.crop(bi.getbbox()); T.fit(bi, 96, 112).save(OUT / 'nocturna_badge.png')

    # ---- effects ----------------------------------------------------------------------------------------------------------
    fx = load('fx'); g = lambda box: T.glow(fx, box)
    tracer = [g((i * 600, 0, i * 600 + 600, 356)) for i in range(4)]
    puff = [g((i * 400, 356, i * 400 + 400, 716)) for i in range(4)]
    impact = [g((i * 400, 716, i * 400 + 400, 1094)) for i in range(6)]
    orb = [g((i * 400, 1094, i * 400 + 400, 1300)) for i in range(4)]
    hearts = [g((i * 400, 1300, i * 400 + 400, 1476)) for i in range(4)]
    pb = [g((i * 400, 1476, i * 400 + 400, 1792)) for i in range(3)]
    def fit1(im, w, h, name): T.fit(im.crop(im.getbbox()), w, h).save(OUT / name)
    fit1(tracer[0], 160, 28, 'nocturna_shot.png'); fit1(tracer[2], 160, 28, 'nocturna_trail.png'); fit1(impact[1], 96, 96, 'nocturna_impact.png')
    fit1(pb[0], 48, 16, 'nocturna_ammo.png')
    fit1(pb[0], 44, 14, 'nocturna_fangs_shot.png'); fit1(pb[1], 44, 14, 'nocturna_fangs_trail.png'); fit1(impact[0], 48, 48, 'nocturna_fangs_impact.png'); fit1(pb[0], 48, 16, 'nocturna_fangs_ammo.png')
    fit1(orb[0], 96, 48, 'nocturna_bite_shot.png')
    strip(tracer, 160, 28, 'tracer', strips); strip(puff[:4], 64, 64, 'puff', strips); strip(impact[:5], 96, 96, 'impact', strips)
    strip(orb, 96, 48, 'bite', strips); strip(hearts, 96, 96, 'bitehit', strips); strip(pb, 48, 16, 'pbullet', strips)

    # ---- the four round buttons: ready state of each row (disc centres measured on the supplied sheet) ------------------------
    bt = load('buttons'); R = 158
    for row, (name, cy) in enumerate([('pistols', 240), ('silencer', 610), ('prone', 960), ('bite', 1302)]):
        disc_icon(bt, 704, cy, R).save(OUT / f'ab_nocturna_{name}.png')
        disc_icon(bt, 2112, cy, R).save(OUT / f'ab_nocturna_{name}_on.png')

    # ---- skin overlay (black background = additive), 4 directions x 2 frames --------------------------------------------------
    sk = load('skin'); frames = []
    for r in range(2):
        for c in range(4):
            frames.append(T.glow(sk, (round(12 + c * 600), round(10 + r * 900), round(12 + c * 600 + 575), round(10 + r * 900 + 875)), black_bg=True))
    strip(frames, 96, 144, 'skin', strips)
    (FX / 'strips.json').write_text(json.dumps(strips, indent=1) + '\n')
    print('ok', strips)


if __name__ == '__main__':
    main()
