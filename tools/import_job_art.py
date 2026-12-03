"""Import the two original 2-column job and vehicle atlases with clean alpha."""
import sys
from pathlib import Path
import numpy as np
from scipy import ndimage
from PIL import Image

def extract(path, col, size, target):
    art=np.array(Image.open(path).convert('RGBA'))
    cell=art[:,col*(art.shape[1]//2):(col+1)*(art.shape[1]//2)].copy()
    labels,n=ndimage.label(cell[:,:,3]>200)
    sizes=ndimage.sum(labels>0,labels,range(1,n+1))
    keep=ndimage.binary_fill_holes(labels==(int(sizes.argmax())+1))
    cell[:,:,3]=np.where(keep,255,0)
    ys,xs=np.where(keep)
    img=Image.fromarray(cell).crop((xs.min(),ys.min(),xs.max()+1,ys.max()+1))
    img=img.resize(size,Image.Resampling.BOX)
    img.save(target)

if __name__=='__main__':
    jobs,vehicle,dest=sys.argv[1:4]; dest=Path(dest);dest.mkdir(parents=True,exist_ok=True)
    extract(jobs,0,(32,23),dest/'pizza_box.png')
    extract(jobs,1,(45,12),dest/'trashpick.png')
    extract(vehicle,0,(108,52),dest/'car.png')
    extract(vehicle,1,(20,20),dest/'wheel.png')
