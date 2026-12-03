"""Import isolated generated sprites and ground cells, preserving gameplay dimensions."""
from pathlib import Path
from PIL import Image
import json
root=Path(__file__).resolve().parents[1]
a=root/'client/public/assets/world';meta=json.loads((a/'world.json').read_text())
im=Image.open(root/'raw/refresh/trees.webp').convert('RGBA')
groups=[['tree_green','tree_city','tree_city2','tree_round'],['tree_pink','tree_sakura','tree_cherry','tree_lilac'],['tree_orange','tree_autumn','tree_maple'],['tree_red']]
for i,names in enumerate(groups):
 c=im.crop((i*im.width//4,0,(i+1)*im.width//4,im.height))
 # Remove low-alpha export glow; use alpha silhouette, never neighboring cells.
 c.putalpha(c.getchannel('A').point(lambda a:255 if a>=200 else 0))
 c=c.crop(c.getbbox())
 for name in names:
  m=meta['objects'][name];out=Image.new('RGBA',(m['w'],m['h']))
  sprite=c.copy();sprite.thumbnail((m['w'],m['h']),Image.Resampling.NEAREST)
  out.alpha_composite(sprite,((m['w']-sprite.width)//2,m['h']-sprite.height));out.save(a/m['file'])
im=Image.open(root/'raw/refresh/ground.webp').convert('RGB');w,h=im.size
cells=[(0,0,w//6,h//6),(w//2,0,w,h//2),(0,h//2,w//2,h),(w//2,h//2,w//2+140,h//2+132)]
groups=[['sidewalk1','sidewalk2','sidewalk_moss','sidewalk_dark','plaza_light'],['asphalt'],['grass1','grass2','grass3','grass_lush','grass_flowers','grass_flowers2'],['pavers','cobble1','cobble2','brick_paving']]
for box,names in zip(cells,groups):
 tile=im.crop(box).resize((48,48),Image.Resampling.NEAREST)
 for name in names:
  if name in meta['ground']:tile.save(a/meta['ground'][name])
