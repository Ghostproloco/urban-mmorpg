"""Extract the owner's 5x4 weapon/effect sheets. No generated game art.
Removes only edge-connected neutral checkerboard, retaining enclosed metal details.
Run: python3 tools/import_special_weapons.py
"""
from pathlib import Path
import json
import numpy as np
from scipy import ndimage
from PIL import Image, ImageOps
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'client/public/assets/weapons'
IDS = ['flamer', 'acid', 'tesla', 'grenadier', 'cryo']

def cut(sheet, row, col, particle=False):
    cw, ch = sheet.width / 4, sheet.height / 5
    im = sheet.crop((round(col*cw)+10, round(row*ch)+10, round((col+1)*cw)-10, round((row+1)*ch)-10)).convert('RGBA')
    a = np.array(im); rgb = a[:,:,:3].astype(int)
    neutral = (rgb.max(2)-rgb.min(2) < 22) & (rgb.mean(2) > 68) & (rgb.mean(2) < 235)
    seed = np.zeros_like(neutral); seed[0,:]=neutral[0,:];seed[-1,:]=neutral[-1,:];seed[:,0]=neutral[:,0];seed[:,-1]=neutral[:,-1]
    bg = ndimage.binary_propagation(seed, mask=neutral)
    fg = ~bg
    lab,n = ndimage.label(fg); sizes=np.bincount(lab.ravel()); sizes[0]=0
    # Keep the main silhouette and coloured particles close to it, never JPEG specks.
    main=lab==sizes.argmax(); vicinity=ndimage.binary_dilation(main,iterations=20)
    keep=ndimage.binary_fill_holes(main)
    for i in range(1,n+1):
        if sizes[i]>35 and np.any((lab==i)&vicinity):keep|=lab==i
    if particle: keep &= ~neutral
    a[:,:,3]=np.where(keep,255,0);a[~keep]=0
    result=Image.fromarray(a); return result.crop(result.getbbox())

def small(im, length):
    scale=length/max(im.size)
    return im.resize((max(1,round(im.width*scale)),max(1,round(im.height*scale))),Image.Resampling.NEAREST)

def anchor(im, direction):
    w,h=im.size
    if direction=='east': grip=[round(w*.27),round(h*.77)];tip=[w-1,round(h*.43)]
    elif direction=='west':grip=[round(w*.73),round(h*.77)];tip=[0,round(h*.43)]
    elif direction=='north':grip=[round(w*.5),round(h*.72)];tip=[round(w*.5),0]
    else:grip=[round(w*.5),round(h*.28)];tip=[round(w*.5),h-1]
    return {'w':w,'h':h,'grip':grip,'tip':tip}

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    weapons=Image.open(ROOT/'raw/special_weapons.jpg');effects=Image.open(ROOT/'raw/special_projectiles.jpg')
    path=OUT/'weapons.json'; meta=json.loads(path.read_text())
    for row,wid in enumerate(IDS):
        east=small(cut(weapons,row,2),68)
        # First supplied vertical view faces down; second faces up.
        first=cut(weapons,row,0);second=cut(weapons,row,1)
        north,south=second,first
        # Grenade row first column is another lateral view; derive clean cardinal views from its provided front view.
        if row==3:north=second;south=ImageOps.flip(second)
        views={'east':east,'west':ImageOps.mirror(east),'north':small(north,66),'south':small(south,66)}
        records={}
        for d,im in views.items():
            im.save(OUT/f'{wid}_{d}.png');records[d]=anchor(im,d)
        east.save(OUT/f'{wid}.png');small(east,84).save(OUT/f'{wid}_icon.png')
        meta['weapons'][wid]={**anchor(east,'east'),'kind':'gun','sc':.85,'views':records}
        order = [0,2,1,3] if row in (3,4) else [0,1,2,3]
        for name,col in zip(['shot','impact','trail','ammo'],order):
            im=small(cut(effects,row,col,particle=name!='ammo'),72 if name!='ammo' else 56)
            im.save(OUT/f'{wid}_{name}.png')
    path.write_text(json.dumps(meta,indent=1)+'\n')
if __name__=='__main__':main()
