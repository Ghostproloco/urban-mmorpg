"""Build reproducible 4-direction weapon-and-hand animation atlases.

Each atlas has four columns (south, north, west, east), three 64 px rows
(hold, attack, reload/guard). Input icons are original project art.
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1] / "client/public/assets/weapons"
CELL = 64
NAMES = ("fists", "knife", "sword", "bat", "pistol", "revolver", "smg")
GUNS = {"pistol", "revolver", "smg"}


def icon(name: str) -> Image.Image:
    original = Image.open(ROOT / f"{name}.png").convert("RGBA")
    box = original.getchannel("A").getbbox()
    original = original.crop(box)
    width = 32 if name == "sword" else 26 if name == "bat" else 24
    original.thumbnail((width, 25), Image.Resampling.NEAREST)
    return original


def frame(name: str, direction: str, pose: int) -> Image.Image:
    canvas = Image.new("RGBA", (CELL, CELL))
    draw = ImageDraw.Draw(canvas)
    # Coat cuff, forearm and visible grip: continuation of the body's hold pose.
    # North faces away; the weapon image is layered behind the head in game.
    if direction == "south":
        draw.rectangle((20, 36, 31, 41), fill="#414b58")
        draw.rectangle((28, 35, 38, 40), fill="#bf896b")
        grip = (38, 35)
    elif direction == "north":
        draw.rectangle((25, 38, 34, 42), fill="#414b58")
        draw.rectangle((29, 30, 35, 39), fill="#bf896b")
        grip = (32, 29)
    elif direction == "west":
        draw.rectangle((21, 33, 37, 39), fill="#414b58")
        draw.rectangle((17, 33, 26, 38), fill="#bf896b")
        grip = (17, 34)
    else:
        draw.rectangle((28, 33, 44, 39), fill="#414b58")
        draw.rectangle((39, 33, 48, 38), fill="#bf896b")
        grip = (47, 34)
    item = icon(name)
    if direction == "west":
        item = item.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    elif direction == "north":
        item = item.rotate(90, expand=True, resample=Image.Resampling.NEAREST)
    elif direction == "south":
        item = item.rotate(-90, expand=True, resample=Image.Resampling.NEAREST)
    # The muzzle/blade projects away from the torso; recoil pulls it back.
    recoil = 4 if pose == 1 and name in GUNS else 0
    thrust = 5 if pose == 1 and name not in GUNS else 0
    dx, dy = {"south": (0, 1), "north": (0, -1), "west": (-1, 0), "east": (1, 0)}[direction]
    x = grip[0] - item.width // 2 + dx * (thrust - recoil)
    y = grip[1] - item.height // 2 + dy * (thrust - recoil)
    canvas.alpha_composite(item, (x, y))
    if pose == 1 and name in GUNS:
        # A tiny muzzle flash at the barrel tip. The world also draws a tracer.
        mx, my = grip[0] + dx * 20, grip[1] + dy * 20
        draw = ImageDraw.Draw(canvas)
        draw.polygon([(mx + dx * 6, my + dy * 6), (mx - dy * 4, my + dx * 4),
                      (mx - dx * 3, my - dy * 3), (mx + dy * 4, my - dx * 4)], fill="#ffdf76")
    elif pose == 2 and name in GUNS:
        draw = ImageDraw.Draw(canvas)
        draw.rectangle((grip[0] - 3, grip[1] + 7, grip[0] + 2, grip[1] + 11), fill="#e2b074")
    return canvas


def main() -> None:
    for name in NAMES:
        sheet = Image.new("RGBA", (CELL * 4, CELL * 3))
        for col, direction in enumerate(("south", "north", "west", "east")):
            for pose in range(3):
                sheet.alpha_composite(frame(name, direction, pose), (col * CELL, pose * CELL))
        sheet.save(ROOT / f"pose_{name}.png")


if __name__ == "__main__":
    main()
