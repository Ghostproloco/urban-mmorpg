"""Pet care art (provisional, drawn by code; ASSET_PROMPTS.md §39 has the prompt for the real one):
client/public/assets/pets/petfood.png (bowl of kibble, item icon), pets/heart.png and client/public/assets/ui/icon_paw.png (phone app
icon). Run from the repo root."""
from PIL import Image, ImageDraw

K = (40, 26, 18, 255)

def bowl():
    im = Image.new("RGBA", (24, 18), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for (x, y) in ((6, 5), (9, 3), (12, 4), (15, 3), (17, 6), (8, 7), (11, 6), (14, 6), (5, 8), (18, 8)):   # kibble
        d.ellipse([x - 2, y - 1, x + 1, y + 2], fill=(176, 108, 52, 255), outline=(96, 54, 22, 255))
    d.chord([1, 2, 22, 16], 0, 180, fill=(220, 60, 70, 255), outline=K)                                     # bowl
    d.line([2, 9, 21, 9], fill=K); d.line([4, 11, 19, 11], fill=(250, 120, 120, 255))
    d.rectangle([7, 15, 16, 17], fill=(170, 40, 50, 255), outline=K)
    return im

def paw():
    im = Image.new("RGBA", (32, 32), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    C = (255, 196, 120, 255)
    d.ellipse([8, 14, 24, 28], fill=C, outline=K)
    for (x, y) in ((6, 8), (12, 3), (19, 3), (25, 8)): d.ellipse([x - 3, y - 3, x + 3, y + 4], fill=C, outline=K)
    d.point((12, 17), (255, 236, 200, 255)); d.point((13, 17), (255, 236, 200, 255))
    return im

def heart():
    im = Image.new("RGBA", (9, 8), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.polygon([(0, 2), (2, 0), (4, 2), (6, 0), (8, 2), (8, 3), (4, 7), (0, 3)], fill=(255, 110, 160, 255), outline=(90, 20, 50, 255))
    d.point((2, 2), (255, 220, 235, 255))
    return im

heart().resize((18, 16), Image.NEAREST).save("client/public/assets/pets/heart.png")
bowl().resize((48, 36), Image.NEAREST).save("client/public/assets/pets/petfood.png")
paw().resize((64, 64), Image.NEAREST).save("client/public/assets/ui/icon_paw.png")
print("petfood.png heart.png icon_paw.png")
