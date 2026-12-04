"""Cut the owner's ECLIPSE sheets (raw/eclipse_*.jpg, ChatGPT art with a baked checkerboard) into game assets.
Run from the repo root: python3 tools/import_eclipse.py
Writes client/public/assets/weapons/eclipse*.png, eclipse_fx/*.png (animation strips) + strips.json, the round
ability-button icons (ab_*.png, also for TEMPESTAD) and the `eclipse` entry of weapons.json.
No generated art: everything comes from the supplied sheets.
"""
from pathlib import Path
import json
import sys
import numpy as np
from scipy import ndimage
from PIL import Image, ImageOps, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
import import_tempest as T   # the same helpers: cut_solid / glow / strip ...

ROOT = T.ROOT
RAW = ROOT / 'raw'
OUT = ROOT / 'client/public/assets/weapons'
FX = OUT / 'eclipse_fx'


def load(name):
    return Image.open(RAW / f'eclipse_{name}.jpg').convert('RGB')


def strip(frames, fw, fh, name, record):
    T.FX = FX                      # helpers write into T.FX
    T.strip(frames, fw, fh, name, record)


def with_core(fr):
    """eclipse rings: the dark disc in the middle is part of the picture (alpha from saturation would leave a hole)"""
    a = np.array(fr); m = a[:, :, 3] > 70
    filled = ndimage.binary_fill_holes(ndimage.binary_closing(m, iterations=4))
    core = filled & ~m & (a[:, :, :3].max(2) < 120)
    a[core] = (14, 6, 26, 235)
    return Image.fromarray(a, 'RGBA')


def cut_dark(img, box, pad=8):
    """the hand sheet has a DARK baked checkerboard (about 27..65 grey-blue): flood from the border over those pixels"""
    x0, y0, x1, y1 = box
    a = np.array(img.crop((x0 - pad, y0 - pad, x1 + pad, y1 + pad)).convert('RGBA')); rgb = a[:, :, :3].astype(int)
    bgc = (rgb.max(2) < 72) & (rgb[:, :, 2] - rgb[:, :, 0] < 26) & (rgb[:, :, 0] > 18)     # grey-blue checker, no red/purple blade
    seed = np.zeros_like(bgc); seed[0, :] = bgc[0, :]; seed[-1, :] = bgc[-1, :]; seed[:, 0] = bgc[:, 0]; seed[:, -1] = bgc[:, -1]
    bg = ndimage.binary_propagation(seed, mask=bgc)
    lab, n = ndimage.label(~bg); sizes = np.bincount(lab.ravel()); sizes[0] = 0
    keep = ndimage.binary_fill_holes(lab == sizes.argmax())
    a[:, :, 3] = np.where(keep, 255, 0); a[~keep] = 0
    out = Image.fromarray(a); return out.crop(out.getbbox())


def icon(im, size=96, rot=0):
    im = im.crop(im.getbbox())
    if rot: im = im.rotate(rot, expand=True, resample=Image.Resampling.BICUBIC)
    im = T.fit(im.crop(im.getbbox()), size - 14, size - 14)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0)); out.paste(im, ((size - im.width) // 2, (size - im.height) // 2), im)
    return out


def main():
    FX.mkdir(parents=True, exist_ok=True)
    meta_path = OUT / 'weapons.json'; meta = json.loads(meta_path.read_text())
    strips = {}

    # ---- the katana in the hand (east view; the game rotates it for the swing) -------------------------------------
    hand = load('hand')
    east = cut_dark(hand, (690, 138, 1030, 192))
    def small(im, length): s = length / max(im.size); return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.Resampling.LANCZOS)
    e = small(east, 78); w, h = e.size
    e.save(OUT / 'eclipse.png'); small(east, 84).save(OUT / 'eclipse_icon.png')
    meta['weapons']['eclipse'] = {'w': w, 'h': h, 'grip': [round(w * .1), round(h * .5)], 'kind': 'melee', 'sc': 1.5, 'holdDelta': -28, 'twoHand': True, 'flair': True}
    meta_path.write_text(json.dumps(meta, indent=1) + '\n')

    # ---- sword effects ------------------------------------------------------------------------------------------------
    fx = load('fx')
    cell = lambda n, i: (i * 2400 // n, 0)
    slash = [T.glow(fx, (i * 480, 0, i * 480 + 480, 445)) for i in range(5)]
    wave = [T.glow(fx, (i * 600, 450, i * 600 + 600, 712)) for i in range(4)]
    impact = [T.glow(fx, (i * 400, 720, i * 400 + 400, 1075)) for i in range(5)]
    cuts = [T.glow(fx, (i * 400, 1080, i * 400 + 400, 1445)) for i in range(3)]
    puff = [T.glow(fx, (i * 400, 1450, i * 400 + 400, 1790)) for i in range(3)]
    strip(slash[:4], 176, 160, 'slash', strips); strip(wave, 160, 112, 'wave', strips); strip(impact, 112, 112, 'impact', strips)
    strip(cuts, 128, 128, 'cut', strips); strip(puff, 96, 96, 'puff', strips)

    # ---- the ability sheet ----------------------------------------------------------------------------------------------
    ab = load('ability')
    dash = []
    for c, half, y0, y1 in [(645, 250, 0, 235), (1170, 330, 0, 235), (1710, 300, 0, 235), (2250, 150, 0, 235)]:
        dash.append(T.frames_at(ab, [c], half, y0, y1)[0])
    strip(dash, 256, 64, 'dash', strips)
    centres = [150 + 300 * i for i in range(8)]
    ring = [with_core(f) for f in T.frames_at(ab, centres, 150, 597, 897)]
    strip(ring, 192, 192, 'ring', strips)
    strip(T.frames_at(ab, centres[:6], 150, 897, 1197), 128, 112, 'aura', strips)
    rune = T.frames_at(ab, centres[:6], 150, 1197, 1497)
    strip(rune, 192, 192, 'rune', strips)

    # ---- the skin overlay (black background = additive): eyes, hand flames and ribbons --------------------------------
    sk = load('skin'); frames = []
    for r, (y0, y1) in enumerate([(150, 880), (930, 1745)]):
        for c in range(4):
            frames.append(T.glow(sk, (12 + c * 600, y0, 12 + c * 600 + 575, y1), black_bg=True))
    strip(frames, 96, 120, 'skin', strips)
    (FX / 'strips.json').write_text(json.dumps(strips, indent=1) + '\n')

    # ---- round-button icons: one glowing effect per ability --------------------------------------------------------------
    def frame_of(path, n, i):
        im = Image.open(path).convert('RGBA'); fw = im.width // n
        return im.crop((i * fw, 0, (i + 1) * fw, im.height))
    icons = {
        'eclipse_dash': icon(cuts[2], rot=0),
        'eclipse_wave': icon(wave[1]),
        'eclipse_eclipse': icon(ring[4]),
        'tempest_overcharge': icon(frame_of(OUT / 'tempest_fx/strike.png', 7, 3)),
        'eclipse_curse': icon(rune[3]),
        'tempest_storm': icon(frame_of(OUT / 'tempest_fx/ring.png', 8, 4)),
        'tempest_beam': icon(frame_of(OUT / 'tempest_fx/beam.png', 5, 2), rot=40),
    }
    for k, im in icons.items(): im.save(OUT / f'ab_{k}.png')

    # ---- shop card: the katana over the eclipse corona (there is no cards sheet for it) --------------------------------------
    card = Image.new('RGBA', (176, 176), (0, 0, 0, 0))
    bg = Image.new('RGBA', (176, 176), (20, 10, 38, 255))
    yy, xx = np.mgrid[0:176, 0:176]; d = np.hypot(xx - 88, yy - 88) / 125
    glowv = np.clip(1 - d, 0, 1) ** 1.6
    base = np.dstack([20 + 90 * glowv, 10 + 20 * glowv, 38 + 120 * glowv, np.full((176, 176), 255)]).astype(np.uint8)
    card = Image.fromarray(base, 'RGBA')
    r = T.fit(ring[5].crop(ring[5].getbbox()), 170, 170); card.alpha_composite(r, ((176 - r.width) // 2, (176 - r.height) // 2))
    sw = small(east, 190).rotate(40, expand=True, resample=Image.Resampling.BICUBIC); sw = T.fit(sw.crop(sw.getbbox()), 150, 150)
    card.alpha_composite(sw, ((176 - sw.width) // 2, (176 - sw.height) // 2))
    mask = Image.new('L', (176, 176), 0); ImageDraw.Draw(mask).rounded_rectangle((0, 0, 175, 175), 14, fill=255)
    card.putalpha(mask); card.save(OUT / 'eclipse_card_0.png')
    (OUT / 'eclipse_badge.png').write_bytes((OUT / 'tempest_badge.png').read_bytes())
    print('ok', strips)


if __name__ == '__main__':
    main()
