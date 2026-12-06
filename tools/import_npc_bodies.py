"""Adds the owner's new heads (raw/heads_<name>.png) and walk-cycle outfits (raw/bodies_<name>.png, 4x4: S,N,W,E x 4 walk frames,
headless body) to the character set WITHOUT touching the existing ones. Run from the repo root: python3 tools/import_npc_bodies.py
Outfit sheets only have a walk cycle, so: idle/attack/aim... use walk frame 1, run reuses walk 2-4, 'dead' is the idle figure laid down
(rotated for west/east, squashed for south/north). Neck points come from each silhouette."""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage
sys.path.insert(0, str(Path(__file__).resolve().parent))
import process_characters as P

ROOT = Path(__file__).resolve().parent.parent; RAW = ROOT / 'raw'; DST = ROOT / 'client/public/assets/characters'
FW, FH, FEET = 80, 72, (40, 68)
ROWS = ['idle', 'walk1', 'walk2', 'walk3', 'walk4', 'run1', 'run2', 'run3', 'attack', 'hold', 'sit', 'dead', 'hit', 'windup', 'thrust', 'aim', 'reload']
SRC = {'walk1': 0, 'walk2': 1, 'walk3': 2, 'walk4': 3, 'run1': 1, 'run2': 2, 'run3': 3}
DIRS = ['south', 'north', 'west', 'east']


def figures(path):
    b = np.array(Image.open(path).convert('RGBA')); m = b[..., 3] > 110
    lab, n = ndimage.label(m); sz = ndimage.sum(m, lab, range(1, n + 1))
    f = [(i + 1, ndimage.center_of_mass(lab == i + 1)) for i, s in enumerate(sz) if s > sz.max() * .15]
    assert len(f) == 16, (path, len(f))
    f.sort(key=lambda t: t[1][0]); rows = [sorted(f[r * 4:r * 4 + 4], key=lambda t: t[1][1]) for r in range(4)]
    out = [[None] * 4 for _ in range(4)]
    for r in range(4):
        for c in range(4):
            i = rows[r][c][0]; ys, xs = np.nonzero(lab == i); cut = b[ys.min():ys.max() + 1, xs.min():xs.max() + 1].copy()
            keep = ndimage.binary_fill_holes(lab[ys.min():ys.max() + 1, xs.min():xs.max() + 1] == i)
            cut[..., 3] = np.where(keep, 255, 0); cut[~keep] = 0; out[r][c] = cut
    return out


def fit(spr_rgba, s):
    spr = P.downscale(spr_rgba, s); return spr


def body(name):
    fig = figures(RAW / f'bodies_{name}.png')
    h0 = fig[0][0].shape[0]; s = 50 / h0                      # idle figure 50 px tall like the default body
    sheet = np.zeros((FH * len(ROWS), FW * 4, 4), np.uint8); neck = {}
    def put(r, c, spr, key, rot=0):
        h, w = spr.shape[:2]; al = spr[..., 3] > 0
        top = al[:max(1, int(h * .45))]; cols = np.nonzero(top.any(0))[0]; cx = (cols.min() + cols.max() + 1) / 2
        ox, oy = int(round(FEET[0] - cx)), FEET[1] - h
        if rot: ox, oy = int(round(FEET[0] - w / 2)), FEET[1] - h
        cell = sheet[r * FH:(r + 1) * FH, c * FW:(c + 1) * FW]
        for y, x in zip(*np.nonzero(al)):
            X, Y = x + ox, y + oy
            if 0 <= X < FW and 0 <= Y < FH: cell[Y, X] = spr[y, x]
        ys, xs = np.nonzero(cell[..., 3] > 0)
        if rot:
            end = xs.min() if rot > 0 else xs.max(); at = ys[np.abs(xs - end) < 3]
            neck[key] = [int(end) - FEET[0], int(at.mean()) - FEET[1], 90 if rot > 0 else -90]
        else:
            ty = ys.min(); neck[key] = [int(round(xs[ys < ty + 4].mean())) - FEET[0], int(ty) - FEET[1], 0]
    for r, row in enumerate(ROWS):
        for c, d in enumerate(DIRS):
            if row == 'dead':
                base = P.downscale(fig[0][c], s)
                if d in ('west', 'east'):
                    im = Image.fromarray(base).rotate(90 if d == 'west' else -90, expand=True, resample=Image.Resampling.NEAREST); put(r, c, np.array(im), f'{row}_{d}', 1 if d == 'west' else -1)
                else:
                    im = Image.fromarray(base); im = im.resize((im.width, max(1, round(im.height * .66))), Image.Resampling.NEAREST); put(r, c, np.array(im), f'{row}_{d}')
                continue
            put(r, c, P.downscale(fig[SRC.get(row, 0)][c], s), f'{row}_{d}')
    Image.fromarray(sheet).save(DST / f'body_{name}.png'); return neck


def main():
    meta = json.loads((DST / 'characters.json').read_text()); nb = nh = 0
    for f in sorted(RAW.glob('heads_*.png')):
        name = f.stem[6:]
        if name in meta['head']['list']: continue
        P.process_head(str(f), name, str(DST)); meta['head']['list'].append(name); nh += 1
    for f in sorted(RAW.glob('bodies_*.png')):
        name = f.stem[7:]
        if name in meta['body']['list']: continue
        meta['body']['neck'][name] = body(name); meta['body']['list'].append(name); nb += 1
    for k in ('body', 'head'): meta[k]['list'].sort(key=lambda n: (n != 'default', n))
    (DST / 'characters.json').write_text(json.dumps(meta, indent=1))
    print('heads +', nh, 'bodies +', nb, '| total', len(meta['head']['list']), len(meta['body']['list']))


if __name__ == '__main__':
    main()
