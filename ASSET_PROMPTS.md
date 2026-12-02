# Prompts para generar gráficos con ChatGPT

Copia el prompt tal cual en ChatGPT (generación de imágenes). Cuando tengas la imagen, súbela a
`raw/` con el nombre indicado y pide a Claude que la integre.

Consejos que valen para todos:
- Pide siempre **fondo transparente** y que los elementos **no se toquen entre sí** (dejan hueco),
  así el script los recorta solos.
- Mantén la misma perspectiva: **cenital 3/4, como las hojas que ya tenemos**.

---

## 1. Muebles de interior → `raw/tileset_interior.png`
```
A pixel art sprite sheet of modern interior furniture for a top-down 3/4 view 2D RPG, same style as
a detailed modern city tileset: crisp dark outlines, soft shading, 16-bit-plus detail. Transparent
background. Every item separated by empty space, no item touching another, no text, no labels.
Items: double bed, single bed, sofa (3 views: front, side), armchair, coffee table, dining table with
4 chairs, kitchen counter, fridge, stove, sink, bathtub, toilet, wardrobe, bookshelf, TV on a stand,
desk with computer, office chair, rug (2 sizes), floor lamp, wall clock, framed pictures, potted
plants, hospital bed, reception desk, bank counter with glass, gym treadmill, weight bench,
dumbbell rack, DJ booth, bar counter with stools, clothing racks, mannequins, cash register.
Consistent scale: a door is about 1.5 times the height of a character.
```

## 2. Sombreros y accesorios → `raw/hats.png`
```
A pixel art sprite sheet of hats and head accessories for a 2D top-down RPG character with a big
head (chibi proportions). 4 columns = facing south (front), north (back), west (left), east (right).
One row per item: baseball cap, backwards cap, beanie, bucket hat, durag, headband, sunglasses,
headphones, gold chain (neck), bandana mask. Transparent background, items not touching,
crisp dark outline, soft shading, same palette style as a modern urban pixel art city. No text.
```

## 3. Armas ficticias y objetos en mano → `raw/items.png`
```
A pixel art sprite sheet of fictional, non-realistic handheld items for a 2D top-down urban RPG,
cartoon style, no real-world brands. 4 columns = held while facing south, north, west, east.
Rows: baseball bat, pipe wrench, skateboard, basketball, pizza box, fishing rod, broom, shovel,
toy laser blaster (bright colors, clearly sci-fi), water balloon launcher, smartphone, coffee cup.
Transparent background, items separated, crisp outlines, soft shading. No text.
```

## 4. NPCs (cuerpos con ropa distinta) → `raw/bodies_<nombre>.png`
```
A pixel art sprite sheet of a headless character body for a top-down 2D RPG, exactly 4 columns
(south, north, west, east) and 12 rows: idle, walk frame 1, walk 2, walk 3, walk 4, run 1, run 2,
run 3, punch, holding an item, sitting, lying down knocked out. Short chibi body: neck stub on top,
no head. Outfit: [describe: e.g. black hoodie, grey joggers, red sneakers]. Same proportions and
pixel size in every frame, centered in each cell, transparent background, crisp dark outline.
```

## 5. Cabezas nuevas → `raw/heads_<nombre>.png`
```
A pixel art sprite sheet of a chibi character head for a top-down 2D RPG, exactly 4 columns
(south, north = back of the head, west, east) and 8 rows of expressions: neutral, eyes closed
(blink), talking, angry (small red anger mark), surprised/hurt, injured (small cut), unconscious
(eyes closed, small blood), knocked out (X eyes, tongue out). Hairstyle: [describe]. Skin tone:
[describe]. Same size and position in every cell, transparent background, crisp dark outline.
```

## 6. Coches y motos (decoración) → `raw/vehicles.png`
```
A pixel art sprite sheet of parked modern city vehicles seen from a top-down 3/4 view, for a 2D
urban RPG: compact car, sedan, pickup truck, taxi, police car (generic, no real logos), ambulance,
delivery van, scooter, bicycle. Each one in 2 orientations: horizontal and vertical. Transparent
background, vehicles not touching, crisp outlines, soft shading, no text, no brands.
```

## 7. Muelle y puerto → `raw/harbor.png`
```
A pixel art tileset for a harbor in a top-down 3/4 2D RPG: wooden dock planks (horizontal and
vertical, seamless), dock edges with posts, mooring bollards, ropes, small fishing boat, crates,
barrels, fishing nets, lifebuoy, lighthouse, harbor crane. Transparent background, items separated,
same style as a detailed modern pixel art city tileset. No text.
```

## 8. Trajes (un traje por imagen, formato correcto)
Las hojas de trajes con muchos personajes no se pueden usar: pide **un solo traje por imagen** con este prompt.
```
Pixel art sprite sheet of ONE original headless chibi character body for a top-down 2D RPG.
Exactly 4 columns and 12 rows, transparent background, every cell the same size, nothing touching.
Only one outfit in the whole image.
Columns: 1 facing front, 2 facing away, 3 facing left, 4 facing right.
Rows: 1 standing, 2-5 walking cycle (4 frames), 6-8 running cycle (3 frames), 9 punching,
10 holding a phone, 11 sitting on the ground, 12 lying down knocked out.
Short chunky body with a small neck stub on top and NO head.
Outfit: [black tuxedo with bow tie and black shoes].
Crisp dark outline, soft shading, same proportions in every frame. No text, no labels.
```
