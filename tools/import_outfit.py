"""Fit an original 4x17 outfit sheet to the existing body animation grid.

Each pose uses the corresponding default body's footprint so held items and
head anchors remain compatible with the rest of the character system.
"""
from pathlib import Path
from PIL import Image
import numpy as np
from scipy import ndimage


def build(source: Path, reference: Path, destination: Path):
    art = Image.open(source).convert("RGBA")
    base = Image.open(reference).convert("RGBA")
    fw, fh = base.width // 4, base.height // 17
    output = Image.new("RGBA", base.size)
    rgba = np.array(art)
    labels, count = ndimage.label(rgba[:, :, 3] > 110)
    sizes = ndimage.sum(labels > 0, labels, range(1, count + 1))
    slices = ndimage.find_objects(labels)
    figures = []
    for i, size in enumerate(sizes, start=1):
        if size < 200:
            continue
        ys, xs = slices[i - 1]
        figures.append((int((ys.start + ys.stop) / 2), int((xs.start + xs.stop) / 2), i, ys, xs))
    if len(figures) != 68:
        raise ValueError(f"expected 68 separate outfit poses, found {len(figures)}")
    figures.sort(key=lambda f: f[0])
    for row in range(17):
        for col, (_, _, component, ys, xs) in enumerate(sorted(figures[row * 4:row * 4 + 4], key=lambda f: f[1])):
            cut = rgba[ys, xs].copy()
            cut[labels[ys, xs] != component] = 0
            cell = Image.fromarray(cut)
            bounds = cell.getchannel("A").getbbox()
            target = base.crop((col * fw, row * fh, (col + 1) * fw, (row + 1) * fh))
            reference_bounds = target.getchannel("A").point(lambda a: 255 if a > 60 else 0).getbbox()
            if not bounds or not reference_bounds:
                raise ValueError(f"missing pose: row {row}, column {col}")
            sprite = cell.crop(bounds)
            bx0, by0, bx1, by1 = reference_bounds
            width, height = bx1 - bx0, by1 - by0
            ratio = min(width / sprite.width, height / sprite.height)
            size = max(1, round(sprite.width * ratio)), max(1, round(sprite.height * ratio))
            sprite = sprite.resize(size, Image.Resampling.BOX)
            px = col * fw + bx0 + (width - size[0]) // 2
            py = row * fh + by1 - size[1]
            output.alpha_composite(sprite, (px, py))
    output.save(destination)


if __name__ == "__main__":
    import sys
    build(*(Path(p) for p in sys.argv[1:4]))
