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

---

# Interfaz (GUI) — una imagen por prompt
Estilo común a todas: pixel art moderno urbano, oscuro (gris azulado #10121a) con acentos amarillo dorado (#ffd166)
y verde (#3fbf6f), contorno oscuro nítido, sombreado suave, fondo transparente, piezas separadas, sin texto.

## 9. HUD → `raw/ui_hud.png`
```
Pixel art game UI sprite sheet for a modern urban top-down 2D RPG. Dark slate panels (#10121a) with
golden yellow (#ffd166) and green (#3fbf6f) accents, crisp dark outline, soft shading, transparent
background, every element separated by empty space, NO text, NO letters, NO numbers.
Elements: empty health bar frame (long horizontal, rounded ends) plus separate green fill, red fill and
yellow fill strips that fit inside it; small heart icon; money pill frame with a green banknote icon;
round minimap frame and square minimap frame with a compass N marker shape (no letter); small
online/offline signal icon (green and red versions); zone name banner ribbon (empty); notification
toast panel (empty); small "safe zone" shield icon; interaction prompt bubble (empty, rounded) with a
small keycap shape on the left.
```

## 10. Controles táctiles → `raw/ui_touch.png`
```
Pixel art mobile game controls sprite sheet for a modern urban 2D RPG, semi-transparent glass look,
dark slate (#10121a) with golden yellow (#ffd166) accents, crisp outline, transparent background,
every element separated, NO text, NO letters.
Elements: virtual joystick base (large circle with subtle direction arrows) and joystick knob (smaller
circle) in 2 states (normal, pressed); 8 round action buttons, each in normal and pressed state, with
these icons: fist (punch), hand (interact), running shoe (sprint), chair (sit), backpack (inventory),
speech bubble (chat), map, gear (settings); small round zoom-in and zoom-out buttons (plus and minus
symbols only).
```

## 11. Chat y bocadillos → `raw/ui_chat.png`
```
Pixel art chat UI sprite sheet for a modern urban 2D RPG, dark slate (#10121a) panels with golden
yellow (#ffd166) accents, crisp outline, transparent background, elements separated, NO text.
Elements: chat window frame (wide, rounded, semi-transparent dark) as 9-slice friendly pieces;
chat input box (empty) with a send arrow button; 4 chat channel tab buttons (empty, in normal and
selected state) with icons: globe, people, star (gang), envelope (private); white speech bubble with
a tail (empty) in 3 sizes; thought bubble; emote bubbles with icons: heart, laugh, angry, question
mark, exclamation mark, music note, sleeping Zzz shape, money.
```

## 12. Ventanas de menú → `raw/ui_windows.png`
```
Pixel art game menu window kit for a modern urban 2D RPG, dark slate (#10121a) with golden yellow
(#ffd166) trim, crisp outline, soft shading, transparent background, elements separated, NO text.
Elements: large empty window panel with header bar (9-slice friendly corners, edges and center
pieces shown separately); close X button (normal, hover); 5 empty tab buttons (normal, selected);
empty item slot square (normal, selected, locked with padlock); item rarity slot borders in grey,
green, blue, purple, gold; long empty button in yellow, dark and red versions (normal, pressed);
vertical scrollbar track and thumb; checkbox (off, on); toggle switch (off, on); slider track and knob;
small coin price tag; tooltip panel (empty).
```

## 13. Iconos del menú → `raw/ui_icons.png`
```
Pixel art icon set for a modern urban 2D RPG menu, 48x48 style, crisp dark outline, soft shading,
vibrant colors, transparent background, icons separated in a neat grid, NO text.
Icons: backpack (inventory), t-shirt (outfits), cap (hats), shopping bag (shop), map, people
(friends), crown with bandana (gang), house key (housing), clipboard with check (daily missions),
briefcase (jobs), trophy (leaderboard), gear (settings), speaker on and muted (sound), bell
(notifications), user silhouette (profile), door with arrow (log out), padlock, plus, trash can,
gift box, lightning bolt (energy), star (experience), coin, banknote stack, diamond (premium).
```

## 14. Logo y pantalla de inicio → `raw/ui_title.png`
```
Original pixel art game logo for a modern urban multiplayer RPG called "URBAN CITY", bold chunky
street-style letters in white with golden yellow (#ffd166) outline and dark shadow, small city skyline
silhouette behind the letters, transparent background. Separately, on the same transparent sheet:
a wide pixel art night city skyline background (buildings with lit windows, purple-blue sky) for a
landscape title screen, and a small app icon version (a stylized yellow "U" over a skyline).
```

## 15. Objetos e iconos de comida y tienda → `raw/items_food.png`
```
Pixel art item icon sheet for a modern urban 2D RPG, 64x64 style, crisp dark outline, soft shading, vibrant colors,
transparent background, every icon separated in a neat grid, NO text.
Icons: coffee cup to go, energy drink can (generic, no brand), soda can, water bottle, slice of pizza, whole pizza box,
burger, hot dog, taco, donut, ice cream cone, sandwich, french fries, apple, first aid kit, bandage, pill bottle,
pizza delivery bag, trash bag, fish, fishing rod, toolbox, phone, wallet.
```

---

# Armas (sprites de mano en 4 direcciones)
Se piden **por hojas de 6 armas** (más calidad y cuadrícula más exacta). Cada fila es un arma y cada columna una dirección.
Yo las pongo como capa sobre el personaje, en su mano, y hago la animación de golpe girándolas.

## 16. Armas en mano → `raw/weapons_melee.png` y `raw/weapons_ranged.png`
Pega este prompt **dos veces**: una cambiando `[WEAPON LIST]` por la lista A (cuerpo a cuerpo) y otra por la lista B (a distancia).
```
Pixel art sprite sheet of original handheld weapons for a modern urban top-down 3/4 view 2D multiplayer RPG with chibi characters (big heads, short bodies). Style: crisp dark outline, soft shading, rich detail, vibrant street-style colors, same pixel size and detail level as a detailed modern pixel art city tileset. Transparent background. NO characters, NO hands, NO arms, NO text, NO labels, nothing touching, no shadows on the ground.

Layout: exactly 4 columns and 6 rows. Every cell is the same square size. One weapon per row (6 different weapons), and the SAME weapon in all 4 cells of its row.

Columns = how the weapon is seen while a character holds it:
1 = character facing the camera (south): weapon seen from the front, pointing down and slightly to the right, toward the viewer.
2 = character facing away (north): weapon seen from behind, pointing up and slightly to the right.
3 = character facing left (west): pure side view, weapon pointing to the left.
4 = character facing right (east): pure side view, weapon pointing to the right.

IMPORTANT: draw every weapon so that its GRIP (the exact spot where a hand would hold it) is at the CENTER of its cell, and the weapon extends outward from that point. Keep a consistent scale: long weapons (bat, pipe, rifle) reach about 80% of the cell size, small ones (pan, pistol, knife) about 45%. Leave at least 10% empty margin inside each cell.

Weapons, from top row to bottom row: [WEAPON LIST]
```
**Lista A, cuerpo a cuerpo** (pégala en lugar de `[WEAPON LIST]`):
```
1 wooden baseball bat with taped grip, 2 steel pipe wrench, 3 cartoon frying pan, 4 skateboard deck held by one end, 5 hockey stick, 6 metal baton with a rubber grip
```
**Lista B, a distancia** (todas ficticias y de dibujos animados, sin marcas ni inscripciones reales):
```
1 chunky cartoon pistol, 2 cartoon submachine gun with a big magazine, 3 cartoon pump shotgun, 4 cartoon assault rifle, 5 bright sci-fi toy laser blaster, 6 water balloon launcher
```

## 17. Iconos de inventario y efectos → `raw/weapons_icons_fx.png`
```
Pixel art sheet for a modern urban 2D RPG, crisp dark outline, soft shading, vibrant colors, transparent background, every element separated in a neat grid, NO text, NO letters.
Part 1, inventory icons (about 64x64 each): the 12 weapons from the two previous sheets, each drawn at a 3/4 angle, plus a fist-shaped boxing glove and a brass knuckle-style ring.
Part 2, effects: a white slash arc in 3 sizes, a punch impact star, a hit spark, a muzzle flash in 4 directions (down, up, left, right), a bullet in 4 directions, a bright laser bolt in 4 directions, a spent shell casing, a small smoke puff in 3 frames, a water splash in 3 frames.
```
**Cuando las tengas:** súbemelas aquí en el mismo orden (con la cuadrícula imperfecta no pasa nada, la corrijo yo). Después hago el sistema de armas completo: equiparlas, que se vean en la mano del personaje, daño y alcance distintos por arma, recargas, balas, retroceso y sonidos.
