"""Draws the phone 'Selfie' app icon (client/public/assets/ui/icon_camera.png), flat style like the other ui icons.
Provisional art made by code; ASSET_PROMPTS.md §34 has the prompt for the real one. Run from the repo root."""
from PIL import Image, ImageDraw

S = 4; W = 64 * S
im = Image.new("RGBA", (W, W), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
OUT = (34, 38, 52, 255)
def rr(box, r, fill, outline=OUT, w=3):
    d.rounded_rectangle([v * S for v in box], r * S, fill=fill, outline=outline, width=w * S)
rr((20, 10, 38, 20), 3, (120, 132, 158, 255))                # top hump
rr((6, 16, 58, 54), 8, (176, 190, 214, 255))                  # body
d.rectangle([9 * S, 19 * S, 55 * S, 27 * S], fill=(206, 218, 236, 255))   # top highlight band
rr((44, 20, 53, 26), 2, (255, 198, 9, 255), w=2)             # flash
d.ellipse([18 * S, 22 * S, 46 * S, 50 * S], fill=(230, 235, 245, 255), outline=OUT, width=3 * S)   # lens ring
d.ellipse([23 * S, 27 * S, 41 * S, 45 * S], fill=(59, 157, 225, 255), outline=OUT, width=2 * S)    # glass
d.ellipse([27 * S, 30 * S, 33 * S, 36 * S], fill=(255, 255, 255, 220))      # shine
rr((10, 12, 17, 17), 1, (220, 60, 70, 255), w=2)             # shutter button
im.resize((64, 64), Image.LANCZOS).save("client/public/assets/ui/icon_camera.png")
print("ok icon_camera.png")
