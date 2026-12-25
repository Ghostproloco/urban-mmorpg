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

# Personaje por piezas + armas con animación (sistema nuevo)
El arsenal anterior (7 armas con sprites generados por script) se **eliminó**. El sistema nuevo separa el personaje en piezas que mueven
unos *scripts de animación* (cada fotograma dice dónde va cada pieza): **cuerpo sin manos**, **cabeza** (ya existe), **manos sueltas** y **arma**.
Así una misma animación de golpe, estocada, disparo o recarga sirve para todas las armas: cada arma solo indica dónde se agarra.
Se piden **6 imágenes, una por mensaje**. Adjunta en ChatGPT la primera hoja de cuerpo que me diste (la de la camiseta blanca) como referencia de proporciones.

## 18. Las 6 imágenes del sistema → `raw/parts_body_move.png`, `parts_body_combat.png`, `parts_hands.png`, `weapons_melee.png`, `weapons_guns.png`, `fx_combat.png`
```
I need 6 sprite sheets for the animation system of my ORIGINAL pixel art game: a modern urban top-down 3/4 view 2D multiplayer RPG with chibi characters (big heads, short bodies). Characters are built from SEPARATE PARTS that animation scripts move around: a headless body, loose hands and a held weapon. Generate the sheets one by one, one image per reply, in the order below. Use the attached reference sheet only for the proportions and style of the body.

STYLE FOR ALL 6 IMAGES: crisp dark outline, soft shading, rich detail, vibrant street-style colors, same pixel size and detail level in every image, transparent background, every cell of a sheet exactly the same size with its subject centered, nothing touching between cells, NO text, NO labels, NO ground shadows.

IMAGE 1 - BODY, MOVEMENT: exactly 4 columns and 8 rows. Columns = facing the camera (south), facing away (north), facing left (west), facing right (east). Rows: 1 standing idle, 2-5 walk cycle (4 frames), 6-8 run cycle (3 frames). A headless chibi body with a small neck stub on top and NO head. NO HANDS: every sleeve ends at the wrist with a plain cuff and nothing below it, because the hands are separate sprites. Feet at the bottom center of every cell, identical proportions in every frame.

IMAGE 2 - BODY, COMBAT: same rules and layout (4 columns, 8 rows, no head, no hands). Rows: 1 sitting on the ground, 2 lying knocked out, 3 getting hit (recoil), 4 wind-up (right arm raised back, ready to swing), 5 swing (right arm sweeping forward and down), 6 thrust (right arm extended straight forward), 7 aim (both arms extended forward, shooting stance), 8 reload (both arms bent in front of the belly).

IMAGE 3 - HANDS: only RIGHT hands (I mirror them for the left). 4 columns = front, back, left side, right side. 6 rows: 1 relaxed open hand, 2 closed fist for punching, 3 hand gripping a handle held vertically, 4 hand gripping a handle held horizontally, 5 hand holding a gun grip with the index finger on the trigger, 6 supporting hand cupped palm-up. Bare hands, medium-light skin tone, the wrist cut off cleanly at the bottom, no sleeve, no rings. Each hand is about 25% of the cell width.

IMAGE 4 - MELEE WEAPONS: 4 columns and 6 rows, one weapon per row, the SAME weapon in all 4 cells of its row. Columns = how it looks while held: 1 seen from the front, pointing down and slightly right toward the viewer; 2 seen from behind, pointing up and slightly right; 3 pure left side view, pointing left; 4 pure right side view, pointing right. NO hands. Draw each weapon so its GRIP (where a hand holds it) is at the exact CENTER of its cell and the weapon extends outward from that point. Long weapons reach about 80% of the cell, small ones about 45%. Weapons, top to bottom: wooden baseball bat with taped grip, steel pipe wrench, straight steel sword with a leather-wrapped grip, cartoon frying pan, skateboard deck held by one end, combat knife.

IMAGE 5 - FIREARMS: same layout and rules as image 4, cartoon-style, with NO brand names or real markings. Weapons, top to bottom: pistol, revolver, submachine gun with a big magazine, pump shotgun, rifle, bright sci-fi toy laser blaster. The grip (handle) is at the exact center of each cell and the barrel points outward.

IMAGE 6 - COMBAT EFFECTS: a neat grid. White slash arc in 3 sizes, thrust streak in 4 directions, punch impact star, hit spark, muzzle flash in 4 directions (down, up, left, right), bullet tracer in 4 directions, bright laser bolt in 4 directions, spent shell casing, small smoke puff in 3 frames, dust puff in 3 frames.
```
**Cuando las tengas**, súbemelas todas aquí en el mismo orden (la cuadrícula imperfecta la corrijo yo). Con ellas construyo:
- el cuerpo, la cabeza, las manos y el arma como capas separadas, con la profundidad correcta en cada dirección;
- los **scripts de animación** (golpe, estocada, disparo, recarga) con la posición y el giro de cada pieza en cada fotograma, y los efectos y sonidos que disparan;
- el arsenal otra vez (comprar, equipar, daño, alcance, munición), ahora con las armas nuevas.

## 18b. Cuerpo en combate: 2 hojas de 4 filas (el 18 de 8 filas no lo siguió bien)
La primera vez ChatGPT repitió las poses de andar (adjuntar la hoja anterior hace que las copie). Se piden **2 hojas de 4 filas**, adjuntando la hoja 1 **solo** como referencia de ropa:
- **2A** → `raw/parts_body_combat_a.png`: sentado (figura ~60 % de alto), KO tumbado (más ancha que alta), golpe recibido, preparar el golpe.
- **2B** → `raw/parts_body_combat_b.png`: golpe, estocada, apuntar, recargar.
Los textos exactos están en el historial de la conversación; la idea: describir la ropa con palabras, numerar las filas y decir "DO NOT copy its poses".
Comprobación rápida de que salió bien: figuras sentadas ≈100 px de alto y tumbadas más anchas que altas (en una hoja de 887x1774), no todas ≈170.

## 20. Coches conducibles (imágenes que faltan)
Ahora mismo **todos los coches reutilizan el sprite del tráfico** (`assets/jobs/car.png`, vista lateral) recoloreado por código (`client/src/char/CarArt.ts`). Para que se vean de verdad distintos y giren hacia arriba/abajo, pide esto a ChatGPT (una imagen por modelo, 6 en total; después me las subes):
```
Pixel-art game asset sheet, transparent background, original design (NO real brands, logos, badges or license plates). One car model drawn in a 3/4 top-down city-game view, 4 directions in a single row: facing right, facing down (towards the camera), facing left, facing up (away). Each frame 160x100 px, same scale and ground line in every frame, soft contact shadow under the car, 1px dark outline, flat cartoon shading, headlights and brake lights visible. Wheels as SEPARATE small round sprites below the sheet (one wheel, 24x24) so they can spin. Car model: [CITY HATCH: small white 3-door hatchback | FAMILY SEDAN: red four-door sedan | WORK PICKUP: green pickup with an open bed | STREET SPORT: yellow low two-door sport car | NIGHT MUSCLE: matte black wide muscle coupe with a hood scoop | NEON SUPER: purple low supercar with glowing neon underlights]. Same pixel density as the rest of the city art.
```
Extra opcionales (después): una imagen de **llantas** (4 diseños, 24x24), **pinturas** (mismo coche en 8 colores) y **banderas de carrera** (meta, cuenta atrás 3-2-1).
Cuando estén, construyo: sprites por dirección en `CarLayer` (hoy solo izquierda/derecha), ruedas que giran, y la tienda de pintura/llantas.

## 21. Armory: interior y exterior (hojas que faltan)
Hoy el Armory usa el interior genérico de tienda y un edificio de ladrillo oscuro. Con estas dos hojas tendría su propio aspecto.
- **Interior → `raw/armory_interior.png`**: A) 10 tiles de 48x48 (suelo hormigón, chapa, madera, goma, alfombra, pared de ladrillo oscuro arriba/abajo, esquinas, pared gris, franja amarilla-negra); B) muebles: mostrador con vitrina, caja registradora, paneles de armas, armario de acero, cajas de munición, banco de trabajo, dianas, sacos de arena, cartel OPEN, lámparas, pósters, maniquíes con chaleco y casco.
- **Exterior → `raw/armory_exterior.png`**: A) piezas de fachada (ladrillo oscuro, acero, tejado metálico, puerta doble de acero, persiana, ventanas con rejas, cartel "ARMORY", neón naranja, toldo, franja de peligro, cámara, foco); B) objetos de calle (sacos de arena, barreras, valla, bolardos, cajas, barriles, garita, furgón blindado, farolas, banco); C) 6 tiles de suelo 48x48 (asfalto manchado, hormigón agrietado, grava, acera oscura, bordillo amarillo, rejilla).
- Textos exactos: están en el chat de la sesión del 3 dic 2026 (pedir a Claude que los repita). Siempre fondo transparente y objetos sin tocarse. Cuando estén, se integran con `tools/build_world_assets.py`.

## 22. Bases de las bandas: nave/edificio por distrito (hojas que faltan)
Hoy cada base es un edificio oscuro genérico (`BASE`) con un interior de sala. Con estas imágenes cada banda tendría su propio escondite. Pide **una imagen por base** (5): Industrial, Eastside (Gang HQ), Skatepark, Nightlife, Harbor Front.
```
Pixel-art game asset, transparent background, original design (NO real brands, logos or existing game art). A gang hideout building seen from a 3/4 top-down city-game view, front facade with a double steel door in the middle, 1px dark outline, flat cartoon shading, same pixel density as a 48x48-tile city. Size about 192x144 px, ground line at the bottom, soft shadow. Building: [INDUSTRIAL BASE: corrugated-metal warehouse with a roll-up door, pipes and a yellow-black hazard stripe | EASTSIDE HQ: red-brick three-storey club house with barred windows, graffiti crest and a rooftop antenna | SKATEPARK BASE: concrete bunker with a half-pipe ramp painted on the wall, colourful tags | NIGHTLIFE BASE: black building with a purple neon sign (no readable text) and a velvet-rope entrance | HARBOR BASE: blue shipping-container fortress with a crane arm and rusty chains].
```
Interior (una hoja): `Pixel-art top-down room tileset 48x48 tiles, transparent background: dark steel floor, brick wall top/bottom, corner pieces, a large wall-mounted gang banner (no text), a heavy bank safe (2x2 tiles, 4 damage states: intact, cracked, smoking, open and empty), sandbag barricades, weapon racks, a map table. Original design, no brands.`
Cuando las tengas, súbelas a `raw/` y las integro con `tools/build_world_assets.py` (cada edificio sustituye al genérico `BASE` de su distrito).

## 22b. Bases de las bandas: TILESET exterior e interior (prompts completos)
Mismo estilo que el resto de la ciudad (pixel art, tiles de 48x48, fondo transparente, contorno oscuro de 1 px, sombreado plano, sin marcas ni logos reales). Pide cada hoja por separado y súbela a `raw/` con el nombre indicado.

**A) Exterior de las 5 naves/edificios → `raw/bases_exterior.png`** (una fila por base, 5 filas)
```
Pixel-art tileset sheet, transparent background, 48x48 px tiles, original design (no real brands/logos), 1px dark outline, flat cartoon shading. Five gang hideout building facades, one per row, each built from the same kit of pieces so they can be assembled at any width: (1) left wall edge, (2) middle wall piece x2 variants, (3) right wall edge, (4) double steel door 2 tiles wide, (5) window x2 variants, (6) roof/parapet left, middle, right, (7) gang crest panel (abstract symbol, NO letters), (8) lamp or neon piece, (9) ground strip in front (4 tiles), (10) 3 props: crates, barrels, sandbags. Row 1 INDUSTRIAL BASE: corrugated metal warehouse, roll-up garage door, pipes, yellow-black hazard stripes. Row 2 EASTSIDE HQ: red brick club house, barred windows, rooftop antenna, graffiti crest. Row 3 SKATEPARK BASE: grey concrete bunker, half-pipe painted on the wall, colourful tags. Row 4 NIGHTLIFE BASE: black walls, purple and pink neon strips (no readable text), velvet-rope posts at the door. Row 5 HARBOR BASE: stacked blue and rust shipping containers, crane arm, chains. Keep the same pixel density as a top-down 3/4 city game.
```

**B) Interior común de las bases (suelo, paredes y muebles) → `raw/bases_interior.png`**
```
Pixel-art top-down interior tileset, transparent background, 48x48 px tiles, original design, 1px dark outline, flat cartoon shading. Part A, floors (8 tiles): dark steel plate, worn concrete, cracked concrete, wooden planks, black checker, red carpet, grey rubber, hazard-stripe edge. Part B, walls (top face and bottom face pairs, corners and straight pieces): dark brick, concrete, steel panel, container metal, neon-lit black wall. Part C, objects: heavy bank safe 2x2 tiles in four states (intact, dented, smoking, open and empty), sandbag barricade (straight and corner), weapon racks (rifles, pistols), steel lockers, map table with pins, ammo crates, stacked crates, barrels, wall banner with an abstract crest and NO letters, floodlight on a tripod, sofa, vending machine, door mat, exit sign without text. Objects must not touch each other.
```

**C) Un banner/escudo por banda (opcional) → `raw/bases_crests.png`**: `Pixel-art sheet, transparent background, 5 abstract gang crest emblems 64x64 px (skull-less, no letters, no real logos): bolt, crown, wheel, flame, anchor. Flat colours with a dark outline.`

## 23. Casa de Eventos (y Casa de Admins): por fuera y por dentro
Hoy usan ladrillo rojo/azul genérico y muebles sueltos. Con estas hojas tendrían aspecto propio.

**A) Exterior de la Casa de Eventos → `raw/events_exterior.png`**
```
Pixel-art building kit, transparent background, 48x48 px tiles, original design, no real brands/logos, 1px dark outline, flat cartoon shading, same style as a top-down 3/4 city game. A festive community events hall, 6 tiles wide and 3 tiles tall facade, built from separate pieces: left and right wall edges, middle wall pieces, a big double glass door with golden handles (2 tiles wide), a striped awning in red and gold, string lights, round windows x2, a flat roof with a small stage-light rig and a banner pole (flag with an abstract star, NO letters), a blank hanging sign board (no text, I will add text in code), two potted topiary trees, a red carpet strip in front of the door (4 tiles), velvet-rope posts, two floodlights. Also a smaller set for the ADMIN HOUSE: dark navy stone facade 4x2 tiles, black double door with a silver star emblem, two wall lamps, security camera, hedge pieces.
```

**B) Interior de la Casa de Eventos → `raw/events_interior.png`**
```
Pixel-art top-down interior tileset, transparent background, 48x48 px tiles, original design, 1px dark outline, flat cartoon shading. Part A floors: polished wood dance floor (2 variants), checker dance floor with coloured squares, red carpet (straight and corner), stage wood planks, grey tile. Part B walls (top and bottom faces, corners): warm brick, dark wood panelling, curtain wall in deep red. Part C stage and furniture: a stage 6x2 tiles with a front edge and steps, curtains left and right, spotlight rigs, a DJ booth with turntables, big speakers x2, a podium with microphone, a prize table with golden trophies and gift boxes, a scoreboard board 3x1 tiles (blank, no text), round tables with chairs (2 sizes), long buffet table, balloon clusters (4 colours), confetti piles, party lights on stands, a ticket desk, bench seating, potted palms, a photo wall, a roped VIP area, an arcade machine, wall posters (abstract art, no text).
```

**C) Interior de la Casa de Admins → `raw/admin_interior.png`**
```
Pixel-art top-down interior tileset, transparent background, 48x48 px tiles, original design, flat cartoon shading. Floors: black marble, dark carpet with a thin gold border, grey tile. Walls: slate grey and black marble (top and bottom faces, corners). Objects: long control desk with 3 monitors, big wall screen showing an abstract city map, server rack with blinking lights, round meeting table with 6 chairs, leather sofas, filing cabinets, coffee machine, water cooler, trophy shelf, potted monstera, floor lamps, a locked steel door piece.
```
Cuando las tengas, súbelas a `raw/` y las integro (`tools/build_world_assets.py`): cada base usa su fachada y la sala común con la caja fuerte de 4 estados; la Casa de Eventos gana escenario, pista de baile y marcador.

## 24. Arma limitada "Tempestad" (carabina de riel eléctrica) + habilidad  ·  HECHO: las 6 hojas ya están integradas (`tools/import_tempest.py`)
Diseño original: carabina negra y cobre con bobinas azul eléctrico. Arma de **edición limitada** (numerada, ej. 250 unidades). Disparo normal = rayo rápido. **Botón de habilidad** (cooldown ~20 s): *Sobrecarga* → 3 s de ráfagas que perforan y saltan en cadena entre enemigos cercanos, con tormenta de rayos alrededor del jugador.

**A) Icono del arma + variantes (inventario/tienda) → `raw/tempest_icons.png`**
```
Pixel-art sheet, transparent background, original design, no real brands or logos, 1px dark outline, flat cartoon shading, 3/4 top-down game style. A limited-edition electric rail carbine called "Tempest": matte black body, copper coils, glowing electric-blue core, small gold serial plate. 4 icons 96x96 px in a row: 1) normal, 2) charged (coils glowing bright, sparks), 3) golden collector variant, 4) icon of a lightning bolt inside a hexagon (ability button). Plus a 64x64 "LIMITED EDITION" badge with no text, only a star and a number slot.
```

**B) Arma en la mano, 4 direcciones → `raw/tempest_hand.png`**
```
Pixel-art sprite sheet, transparent background, same style as a 3/4 top-down city game character, 1px dark outline. The Tempest rail carbine (black body, copper coils, blue glowing core) held by a character, 4 directions (down, up, left, right) x 3 frames: idle, aim, recoil. Each frame 64x64 px. Extra row: the same weapon with the core glowing white-blue and tiny lightning sparks around it (overcharge state), 4 directions x 2 frames.
```

**C) Efectos del disparo normal → `raw/tempest_fx.png`**
```
Pixel-art VFX sprite sheet, transparent background, additive-looking bright colours, no outline needed. Row 1: muzzle flash, 5 frames 64x64 (blue-white electric burst). Row 2: bullet projectile, a short bright blue lightning dart 48x16 px, 4 loop frames. Row 3: impact on a target, 6 frames 64x64 (blue spark ring, small arcs). Row 4: lightning chain arc segments, 3 variants 96x16 px, horizontal, to be rotated. Row 5: shell/energy cell ejected, 4 frames 16x16.
```

**D) Efectos de la habilidad "Sobrecarga" → `raw/tempest_ability.png`**
```
Pixel-art VFX sprite sheet, transparent background, bright electric blue, white and violet, original design. Row 1: ground ring of energy appearing around the player, 8 frames 192x192 px (lightning circle, expanding then looping). Row 2: lightning bolt striking from the sky, 7 frames 64x192 px, with impact flash. Row 3: aura around a character, 6 loop frames 96x96 px, crackling electricity. Row 4: big piercing beam segment, 5 frames 128x32 px, horizontal. Row 5: end-of-ability shockwave, 8 frames 256x256 px, with floating sparks. Row 6: scorch mark on the ground that fades, 4 frames 64x64 px.
```

**E) Botón de habilidad (UI) → `raw/tempest_button.png`**
```
Pixel-art UI sheet, transparent background, 96x96 px each. A round ability button: dark metal ring, copper rivets, central lightning-bolt icon in electric blue. 4 states: ready (glowing, pulsing), pressed, cooldown (greyed with a darker sector, 8 progressive fill frames in a second row), and active (white-gold glow while the ability lasts). No text.
```

**F) Piel del jugador al usar la habilidad (opcional) → `raw/tempest_skin.png`**
```
Pixel-art overlay sheet, transparent background, 64x64 px frames matching a 3/4 top-down character: glowing blue eyes, electric sparks on the arms and hair standing up, 4 directions x 2 loop frames. Original design, no real characters.
```

Sonidos (disparo, sobrecarga, trueno, "listo") los puedo generar yo con ElevenLabs. Cuando subas las hojas a `raw/`, las integro: arma limitada con stock en el servidor, botón de habilidad con cooldown validado en el servidor, cadena de rayos y efectos.

## 25. Espada limitada "Eclipse" (katana curva) + habilidad "Corte Lunar" (HECHO: importada con tools/import_eclipse.py)
Diseño original: hoja curva negro obsidiana con filo violeta-carmesí brillante, empuñadura dorada, funda a la espalda. Edición limitada numerada (propongo 100 copias, $1.000.000). Golpe normal = tajo rápido con estela. **Botón de habilidad "Corte Lunar"** (cooldown ~15 s): embestida hacia delante que atraviesa y corta todo en la línea y lanza una onda de media luna; al terminar, un eclipse (anillo oscuro con corona violeta) golpea alrededor.

**A) Iconos y variantes → `raw/eclipse_icons.png`**
```
Pixel-art sheet, transparent background, original design, no real brands or logos, 1px dark outline, flat cartoon shading, 3/4 top-down game style. A limited-edition curved katana called "Eclipse": obsidian-black blade with a glowing violet-crimson cutting edge, gold guard shaped like a crescent moon, black wrapped handle, small gold serial plate. 4 framed icons 96x96 px in a row inside dark metal square frames: 1) normal, 2) charged (edge blazing, violet sparks), 3) golden collector variant, 4) ability icon: a crescent moon cut by a slash inside a hexagon. Plus a 64x64 "LIMITED EDITION" badge with no text, only a star, wings and a number slot "001".
```

**B) Espada en la mano → `raw/eclipse_hand.png`**
```
Pixel-art sprite sheet, transparent background, same style as a 3/4 top-down city game character, 1px dark outline. The Eclipse curved katana (obsidian blade, violet-crimson glowing edge, gold crescent guard). Rows: 1) pointing right (east), idle, 64x64; 2) pointing up (north), 3) pointing down (south), 4) blade raised for a wind-up, 5) blade swung down mid-slash, 6) thrust forward. Extra row: the same sword charged, edge blazing white-violet with small sparks, 4 poses. Plus the sword sheathed diagonally on a character's back, seen from behind and from the side, 64x64.
```

**C) Efectos de los golpes → `raw/eclipse_fx.png`**
```
Pixel-art VFX sprite sheet, transparent background, bright violet, crimson and white, no outline needed, original design. Row 1: slash arc trail, a crescent sweep, 5 frames 96x96 (appear, peak, fade). Row 2: crescent moon wave projectile flying right, 4 loop frames 96x48. Row 3: hit impact, violet-crimson cut sparks, 6 frames 64x64. Row 4: thin diagonal slash lines on the target, 3 variants 64x64. Row 5: dust and spark puff when swinging, 4 frames 48x48.
```

**D) Efectos de la habilidad "Corte Lunar" → `raw/eclipse_ability.png`**
```
Pixel-art VFX sprite sheet, transparent background, violet, crimson, white and a touch of gold, original design. Row 1: dash streak, a long horizontal motion blur with afterimage slashes, 5 frames 192x48. Row 2: big crescent moon wave, 6 frames 160x96. Row 3: eclipse ring on the ground, a dark disc with a glowing violet corona expanding, 8 frames 256x256. Row 4: aura around a character, swirling violet flames, 6 loop frames 96x96. Row 5: summoning rune circle on the floor, 6 frames 192x192. Row 6: slash scar left on the ground that fades, 4 frames 64x64. Row 7: falling petals-of-light sparks, 6 frames 64x64.
```

**E) Botón de habilidad → `raw/eclipse_button.png`**
```
Pixel-art UI sheet, transparent background, 96x96 px each. A round ability button: dark metal ring, gold rivets, central crescent-moon-with-slash icon in violet. 4 states: ready (glowing, pulsing), pressed, cooldown (greyed with a darker sector, then 8 progressive fill frames in a second row), and active (white-gold glow while the ability lasts). No text.
```

**F) Piel del jugador mientras dura la habilidad → `raw/eclipse_skin.png`**
```
Pixel-art overlay sheet on a pure black background (it will be added over the character), 64x64 frames matching a 3/4 top-down character: glowing violet eyes, a wisp of violet fire on the shoulders, trailing ribbons of light, 4 directions (down, up, left, right) x 2 loop frames. Original design, no real characters.
```

Cuando las tengas, súbelas a `raw/` y las integro igual que la Tempestad: arma melee limitada con stock en el servidor, botón de habilidad con embestida y cooldown validados en el servidor, onda de media luna, efectos y sonidos (los genero yo con ElevenLabs).

## 26 · Vitrinas de la Armería (arte definitivo) — HECHO PROVISIONAL
Ahora mismo la vitrina (`client/public/assets/world/objects/arm_showcase.png`) la dibuja `tools/make_showcase.py` píxel a píxel (provisional). Para sustituirla por arte vuestro, pasadle esto a ChatGPT y subid el PNG a `raw/armory_showcase.png`; yo lo recorto y lo pongo en su sitio (el juego dibuja el arma dentro, así que el cristal debe quedar vacío y oscuro).
```
Pixel-art game prop, transparent background, original design, no real brands or logos, 1px dark outline, flat cartoon shading, 3/4 top-down city game style (same as the armory furniture: dark steel, brick-red wood floors, warm lights). A floor-standing weapon display case seen from the front-top: steel base cabinet with a small empty gold-edged price plate, a tall glass front with a dark navy empty interior lit by a warm spotlight from the lid, light-blue glass reflections, a thin lit lid strip. Size about 68x66 px, 4 variants: (1) normal steel, (2) gold-trimmed premium for limited editions, (3) same with a red "SOLD OUT" ribbon on the glass, (4) open door ajar. Weapon NOT included.
```

## 27. Rifle francotirador limitado "Nocturna" (vampiro) + 2 pistolas + 4 botones  ·  HECHO (importado con tools/import_nocturna.py; ver NOTAS.md). Faltan las hojas A (iconos), F (tumbado) y las 4 direcciones limpias de B/E
Diseño (original, sin marcas): rifle de francotirador larguísimo, cuerpo negro mate, culata de hueso pálido con forma de ala de murciélago, detalles carmesí y oro, un ojo rojo que brilla en el cargador, venas rojas que laten. A la espalda lleva dos pistolas gemelas "Colmillos" (negras, cañón con forma de colmillo, empuñadura de hueso). Edición limitada numerada (propongo 75 copias, serie `inv.serial_nocturna`).
Los 4 botones (teclas Q R F G):
1. **Q · Colmillos** — cambia a las dos pistolas gemelas (ráfagas rápidas con las dos manos); pulsar otra vez vuelve al rifle.
2. **R · Silenciador** — pone/quita el silenciador: disparos casi sin ruido, sin fogonazo en el minimapa de otros, un poco menos de alcance.
3. **F · Francotirador tumbado** — el personaje se tira al suelo con el rifle y mira por la mira (cámara con viñeta y retícula); no puede andar, dispara balas especiales que perforan.
4. **G · Mordisco de sangre** — bala carmesí que al impactar le roba vida al enemigo y te cura.
Más una **animación de "vida"** del arma en reposo (el ojo parpadea, las venas laten, el ala de la culata se mueve).

**A) Iconos del arma y de la serie → `raw/nocturna_icons.png`**
```
Pixel-art sheet, transparent background, original design, no real brands or logos, 1px dark outline, flat cartoon shading, 3/4 top-down city game style. A limited-edition vampire sniper rifle called "Nocturna": very long matte-black barrel, pale bone stock shaped like a bat wing, crimson veins, a glowing red eye on the magazine, small gold serial plate. 5 icons 96x96 px in a row: 1) normal, 2) silenced (long suppressor on the barrel), 3) golden collector variant, 4) the twin vampire pistols "Fangs" crossed (black, fang-shaped barrels, bone grips), 5) a 64x64 "LIMITED EDITION" badge with no text, only a bat and a number slot.
```

**B) Rifle en la mano, 4 direcciones → `raw/nocturna_hand.png`**
```
Pixel-art sprite sheet, transparent background, same style as a 3/4 top-down city game character, 1px dark outline. The Nocturna vampire sniper rifle (black body, bone bat-wing stock, crimson veins, red glowing eye) held with two hands by a character, 4 directions (down, up, left, right) x 4 frames: idle, aim, recoil, reload. Each frame 64x64 px (the rifle is very long, let it extend past the hands). Extra row: the same with a long suppressor, 4 directions x 2 frames.
```

**C) Arma en la espalda con las pistolas → `raw/nocturna_back.png`**
```
Pixel-art overlay sheet, transparent background, 64x64 frames matching a 3/4 top-down character seen from 4 directions (down, up, left, right): the long vampire rifle slung diagonally across the back with its bone bat-wing stock sticking out above the shoulder, and two black fang-shaped pistols holstered crossed at the lower back. 2 loop frames per direction (a faint red glow pulsing). Original design, no real brands.
```

**D) Animación de "vida" del arma → `raw/nocturna_alive.png`**
```
Pixel-art animation sheet, transparent background, original design, 1px dark outline. The vampire sniper rifle Nocturna lying in profile, 128x48 px, 12 loop frames showing it "coming alive": the red eye slowly opens, blinks and looks around, crimson veins pulse like a heartbeat, the bone bat-wing stock flaps slightly, tiny red sparkles and a few bats fly out and fade. Second row: 8 frames of a dramatic "awakening" (dark, eye opens, veins light up, red burst, bats scatter) at 128x48 px.
```

**E) Las 2 pistolas "Colmillos" en la mano → `raw/nocturna_pistols.png`**
```
Pixel-art sprite sheet, transparent background, 3/4 top-down city game character style, 1px dark outline. Two black fang-shaped pistols with bone grips and crimson glow, one in each hand of a character, 4 directions (down, up, left, right) x 3 frames: idle, aim, recoil (alternating hands). Each frame 64x64 px. Extra row: muzzle flash in crimson and white, 4 frames 48x48.
```

**F) Personaje tumbado apuntando por la mira → `raw/nocturna_prone.png`**
```
Pixel-art sprite sheet, transparent background, same 3/4 top-down character style as the city game, 1px dark outline. A character lying on the ground aiming the long vampire sniper rifle with a scope, seen from 4 directions (down, up, left, right). Frames 96x64 px: 1) dropping to the floor (3 frames), 2) aiming idle (2 breathing frames), 3) recoil (2 frames), 4) getting up (3 frames). Original design, no real brands.
```

**G) Mira del francotirador (UI a pantalla completa) → `raw/nocturna_scope.png`**
```
Pixel-art UI overlay, 480x270 px, transparent centre. A vampire-themed scope view: a black vignette frame with a circular opening in the middle, thin crimson crosshair with a tiny bat-wing at the top, tick marks in gold, small decorative fangs at the bottom of the circle. 3 frames: normal, locked-on (crosshair turns bright red, pulse), recoil flash.
```

**H) Balas y efectos de disparo → `raw/nocturna_fx.png`**
```
Pixel-art VFX sheet, transparent background, crimson, black, white and a touch of gold, no outline needed, original design. Row 1: sniper bullet flying right, a long thin red tracer with a bat-shaped tip and tiny sparks, 4 loop frames 128x24. Row 2: silenced shot, only a thin dark-red smoke puff, 4 frames 48x48. Row 3: hit impact, red burst with small bats flying away, 6 frames 96x96. Row 4: "blood bite" bullet, a glowing crimson orb with fang marks trailing a ribbon of blood, 4 loop frames 96x48, plus its hit: a heart-shaped red flash that flows back to the shooter, 5 frames 96x96. Row 5: pistol bullets (small red bolts), 3 frames 48x16.
```

**I) Los 4 botones (UI) → `raw/nocturna_buttons.png`**
```
Pixel-art UI sheet, transparent background, 96x96 px each. Four round ability buttons: dark metal ring, gold rivets, thin red glow. Icons: 1) two crossed fang-shaped pistols, 2) a rifle barrel with a suppressor, 3) a scope crosshair over a lying silhouette, 4) a fang dripping a blood drop. 4 states per button in a row: ready (glowing, pulsing), pressed, cooldown (greyed with a darker sector) and active (bright red ring). Plus a row of 8 progressive cooldown-fill frames for one button.
```

**J) Piel del jugador mientras usa la habilidad (opcional) → `raw/nocturna_skin.png`**
```
Pixel-art overlay sheet on a pure black background (it will be added over the character), 64x64 frames matching a 3/4 top-down character: glowing red eyes, small bat wings of dark mist on the shoulders, trailing wisps of crimson light, 4 directions (down, up, left, right) x 2 loop frames. Original design, no real brands.
```

Cuando tengas las hojas, súbelas a `raw/` y las integro como la Tempestad y la Eclipse: arma limitada con stock y número de serie en el servidor, los 4 botones (cambio a pistolas, silenciador, tumbado con mira, mordisco de sangre) con cooldown y reglas validadas en el servidor, el arma en la espalda y los sonidos (los genero yo con ElevenLabs).

**F2) Falta: personaje tumbado de verdad (sustituye al provisional) → `raw/nocturna_prone.png`**
```
Pixel-art sprite sheet on a solid flat green background (#00ff00), same 3/4 top-down city game character as the game (about 64x96 px, 1px dark outline). A character lying flat on the ground on their belly, holding a very long black sniper rifle with a bone bat-wing stock and a scope pointing forward, 4 directions in 4 columns (down, up, left, right). Row 1: aiming idle (2 breathing frames), row 2: firing recoil (2 frames), row 3: getting down to the floor (3 frames), row 4: getting up (3 frames). Each frame in its own clearly separated cell of 128x128 px, identical size. Original design, no real brands.
```

---

# 28 · RENOVACIÓN VISUAL DE LA CIUDAD: calles, casas, tiendas e interiores (pack de prompts)
**Objetivo:** que la ciudad se vea densa, rica y cuidada, como los buenos MMO 2D clásicos de vista cenital 3/4 (muchos detalles, texturas con tramado, paredes con grosor, suelos variados, objetos por todas partes), pero **con diseño 100 % original**: no copies mapas, edificios, personajes, logos ni nombres de ningún juego existente.
**Reglas para TODAS las hojas** (ya vienen dentro de cada prompt, no las quites):
- Tiles de **48×48 px**, vista **cenital 3/4**, **fondo transparente** (salvo los suelos, que llenan el tile), **contorno oscuro de 1 px**, sombreado con 3 tonos + tramado ligero, paleta cálida y algo desaturada (ladrillo, hormigón, madera), **sin texto, sin letras, sin logos reales**.
- Los objetos **no se tocan entre sí** (hueco de 8 px) para que el script los recorte solo.
- Cada hoja **cuadrícula alineada a 48 px**, un objeto por casilla o por bloque de casillas (indicado como 2x2, 3x2…).
- Pídelas **de una en una** (si pides varias a la vez ChatGPT las mezcla). Súbelas a `raw/` con el nombre indicado y dime «integra la hoja X».
- Si el resultado sale pequeño o borroso, añade: `Output a 2048x2048 px image, perfectly crisp pixel art, no anti-aliasing, no blur, no upscaling artifacts.`

Bloque de estilo (cópialo al principio de cada prompt):
```
STYLE: original 16-bit pixel art for a top-down 3/4 view 2D multiplayer city RPG. 48x48 px tiles, crisp 1px dark outline (not pure black, use a very dark brown/blue), 3-tone shading with light dithering, warm slightly desaturated palette, rich small details (cracks, stains, rust, moss, posters, wires), visible thickness on walls and roofs, soft contact shadow under every object. Light comes from the top-left. Transparent background, no text, no letters, no real brands or logos, nothing copied from existing games. Items never touch each other (8px gap). Aligned strictly to a 48px grid.
```

## 28.1 Suelos y calles → `raw/city_ground_v2.png`
```
[STYLE BLOCK] Sheet of seamless ground tiles, each tile fills its whole 48x48 cell (no transparency), 8 columns x 8 rows = 64 tiles. Row 1 asphalt: plain, light cracks, heavy cracks, patched, oil stains, manhole cover, puddle, tyre marks. Row 2 road markings on asphalt: dashed centre line horizontal, vertical, solid double yellow line horizontal, vertical, crosswalk horizontal, vertical, stop line, arrow. Row 3 road corners and edges: asphalt-to-curb pieces in all 4 straight directions and 4 corners (concrete curb with a visible side face). Row 4 sidewalks: clean slabs, cracked slabs, mossy slabs, dark wet slabs, brick herringbone, grey pavers, tactile yellow strip, drain grate. Row 5 plaza and cobblestone: round cobble light, cobble dark, mixed stone flagstones, big marble tiles, checker plaza, fountain edge, brick path, gravel. Row 6 grass and park: grass 3 variants, grass with flowers, clover, dry grass, dirt path, dirt-to-grass edge pieces x2. Row 7 snow and winter: snow plain, snow footprints, snow-on-sidewalk, ice, slush, snow-to-grass edge x2, frozen puddle. Row 8 beach and harbour: sand, wet sand, sand-to-water edge, shallow water, deep water, wooden pier planks horizontal, vertical, harbour concrete.
```

## 28.2 Fachadas de casas residenciales (kit modular) → `raw/houses_exterior_v2.png`
```
[STYLE BLOCK] Modular exterior kit for residential houses seen from above at 3/4 angle, 4 house styles, one per block of rows. Each style contains: roof pieces (left corner, middle x2 variants, right corner, chimney, dormer window, roof edge/gutter, skylight), wall pieces (left edge, middle, right edge, wall with window x2 variants, wall with shuttered window, wall with air-conditioner), front door 1 tile wide (with step) in 3 colours, double door 2 tiles wide, garage door 3 tiles wide, porch with railing (left, middle, right), porch roof, stairs x3, mailbox, house-number plate WITHOUT digits (blank plate), flower box, balcony. Styles: (1) red-brick two-storey townhouse, (2) wooden clapboard suburban house with pitched roof, (3) modern flat-roof concrete house with large windows, (4) old stone cottage with tiled roof. Snow variants of every roof piece in a separate last block (same pieces with a layer of snow).
```

## 28.3 Fachadas comerciales (tiendas) → `raw/shops_exterior_v2.png`
```
[STYLE BLOCK] Modular storefront kit for city shops, seen top-down 3/4. For each of 10 shop types build a 6-tile-wide by 4-tile-high storefront (a full facade, ready to place): clothes boutique, café, fast-food stand, hat shop, weapon/armory shop (steel shutters), pharmacy (green cross, no text), car dealership (huge glass front), bank (columns, marble), police station (blue lamp), hospital entrance. Every facade has: big display windows with items inside, an awning or sign board (blank board, NO letters, leave it empty so text can be added in-game), a door, wall lights, doorstep, plus 2 small props in front (bench, planter, bike rack, trash can, newspaper stand). Add a separate block of 12 extra wall pieces and 6 awnings in different colours so shops can be varied.
```

## 28.4 Edificios altos, rascacielos y ciudad → `raw/city_buildings_v2.png`
```
[STYLE BLOCK] Kit of tall city buildings seen top-down 3/4, modular so they can be built at any width: office tower (glass facade with reflections, left edge, middle x3, right edge, entrance, rooftop with AC units, antenna, helipad corner), apartment block (brick, fire escapes, balconies with laundry, AC units, satellite dishes, rooftop water tank), warehouse (corrugated metal, roll-up doors, loading dock, pipes), parking garage (open floors with cars silhouettes), church (stone, bell tower, stained-glass window), school (flat building, flag pole without flag design), hotel (marquee entrance, rooftop pool). Include roof pieces, corner pieces, and snow variants.
```

## 28.5 Mobiliario urbano y exterior → `raw/street_props_v2.png`
```
[STYLE BLOCK] Sheet of street furniture and outdoor props, each on its own cell group: street lamp (single, double, curved, with snow), bollard light, traffic light (2 directions), street signs WITHOUT text (blank blue/red/yellow plates), bus stop with shelter, bench (wood, metal), trash can, dumpster open and closed, recycling bins x3, mailbox, fire hydrant, parking meter, payphone, newspaper stand, vending machines x4 (drinks, snacks, ice, gum), food cart, market stall x3 (fruit, flowers, clothes), phone booth, bicycle rack with bikes, skate ramps, graffiti walls x6 (abstract, no letters), billboard blank, fences x8 (wood, chain-link, iron, picket, low wall, hedge, barrier tape, gate), trees x10 (oak, maple, pine, palm, dead, autumn, cherry, snow-covered pine, snow-covered round, bush), flowerbeds x6, rocks x4, logs, puddles, snowmen x2, Christmas lights, fountain, statue, well, playground (swing, slide, seesaw), basketball hoop, picnic table, BBQ, scooter.
```

## 28.6 Interiores: suelos y paredes → `raw/interior_floors_walls_v2.png`
```
[STYLE BLOCK] Interior tileset part 1. FLOORS (each tile fills 48x48, 8 columns): wooden planks x4 colours, parquet, grey carpet, red carpet, blue carpet, beige carpet, white ceramic tile, black-and-white checker, beige tile, dark slate, polished concrete, marble white, marble black, gold marble, hospital green linoleum, police grey linoleum, bank marble, kitchen checker, bathroom blue tile, steel grating, rubber gym mat, stage wood, tatami, brick floor, snow-dusted floor at an entrance. WALLS (3/4 view with visible wall face 2 tiles high plus a thin top edge): plaster white, plaster beige, plaster green, brick red, wood panel, wallpaper striped, wallpaper floral, tiled kitchen, bathroom tiles, concrete, steel panel, glass wall; each in straight, inner corner, outer corner, T-piece and end-cap pieces. Also doors 1 tile wide in 6 styles (wood, glass, steel, double, swing, sliding), door frames, window pieces x6 with curtains open and closed, stairs up and down, and baseboards.
```

## 28.7 Interiores: salón, cocina, baño, dormitorio → `raw/interior_home_v2.png`
```
[STYLE BLOCK] Home furniture and decoration, each object separate: living room (sofa 3 views x 3 colours, armchair, coffee table, TV stand with TV, bookshelf full, fireplace lit and unlit, rug x6 sizes, floor lamp, table lamp, curtains, plants x6, aquarium, piano, console game and controller on floor, wall pictures x12, mirror, clock), kitchen (counter L-shaped pieces, sink with dishes, stove with pots, fridge open and closed, microwave, dining table with 4 chairs, 6 chairs, cupboards, island with stools, coffee machine, fruit bowl, kitchen knife block), bathroom (bathtub with foam, shower, toilet, sink with mirror, washing machine, towel rack, laundry basket), bedroom (double bed x4 colours, single bed, bunk bed, wardrobe open and closed, dresser, nightstand with lamp, desk with PC, gaming chair, posters x8, guitar, skateboard on wall), plus clutter (pizza box, soda cans, clothes on floor, books piles, trash bags, shoes, backpack, boxes).
```

## 28.8 Interiores: tiendas y comercios → `raw/interior_shops_v2.png`
```
[STYLE BLOCK] Shop interiors objects, each separate: shop counters in 5 materials (wood, glass, steel, marble, neon) with straight, corner and end pieces, cash registers x3, display shelves full of goods x10 (clothes folded, shoes, hats, bottles, canned food, medicine boxes, phones, tools, toys, books), clothing racks x4 with hangers, mannequins x6 in outfits, shoe wall, hat wall, mirror stand, fitting room with curtain, café tables x4 with chairs and sugar, espresso machine, pastry display, soda fountain, burger grill, deep fryer, menu board blank, pharmacy shelves, refrigerated cabinet, car showcase platform with turntable, tire rack, tool wall, bank vault door, teller window with glass, ATM x2 (no logos), waiting chairs, ticket machine, security camera, rope barriers, "open" sign WITHOUT letters (blank neon shape), shopping baskets and carts, stock boxes stacked.
```

## 28.9 Interiores: servicios (hospital, policía, ayuntamiento, colegio) → `raw/interior_services_v2.png`
```
[STYLE BLOCK] Service building interiors objects: hospital (beds with monitors x3, IV stand, wheelchair, gurney, medical cabinet, reception desk, waiting chairs row, X-ray screen, operating light, defibrillator, vending machine), police station (reception desk, jail cell bars and bunk x2, evidence shelves, interrogation table with lamp, desk with computer x3, wanted board blank, gun locker, radio, coffee machine, flag pole), city hall (long desk, council chairs in arc, big table, bookshelves, national-flag-free banner blank, statue, plants), school (desks and chairs x6, blackboard blank, globe, lockers x3 colours, books, trophy case), gym (treadmill, weight bench, dumbbell rack, punching bag, boxing ring corner, mats, mirrors, water cooler), library (shelves tall x4, reading tables, ladder, card catalog), event hall (stage, speakers, DJ booth, spotlights, bar counter with stools, dance floor tiles that glow, VIP sofa, balloons).
```

## 28.10 Interiores especiales: casas de bandas, bar nocturno, mansión → `raw/interior_special_v2.png`
```
[STYLE BLOCK] Special interior objects, dark and moody variant of the same style: night club (bar with bottle shelves lit, neon stools, round tables, dance floor tiles in 4 colours, speakers, disco ball, VIP booth), gang hideout (workbench, weapon racks, map table with pins, safe 2x2 in 4 states, sandbags, mattresses, graffiti wall, crates, barrels, lockers, TV with static), mansion (grand staircase 4x3, chandelier, long dining table, fireplace big, marble columns, red carpets runner, portraits blank frames, suit of armor, piano, library), penthouse (glass table, white leather sofa, bar, hot tub), warehouse (shelf racks tall, pallets, forklift, crates, hazard stripes), casino (slot machines x4 with blank screens, card table, roulette table, chips).
```

## 28.11 Vehículos y puerto → `raw/vehicles_harbor_v2.png`
```
[STYLE BLOCK] Top-down 3/4 vehicles, 4 directions each (south, north, west, east): small hatchback, sedan, SUV, pickup, sports car, taxi (blank roof sign), police car (blank), ambulance, delivery van, bus, motorbike, bicycle, scooter, food truck, tow truck, forklift. Harbour: fishing boat, speedboat, sailboat, small yacht, cargo crate stacks x6, shipping containers in 6 colours (horizontal and vertical), crane, bollards, ropes, nets, barrels, lighthouse, wooden dock pieces (straight, corner, end), life rings, fishing rods rack.
```

## 28.12 Nieve y temporada (decoración de invierno) → `raw/winter_v2.png`
```
[STYLE BLOCK] Winter variants: snow-covered versions of benches, bins, cars, lamps, bus stop, fences, roofs, awnings, plus Christmas decorations (trees decorated with lights x3 sizes, wreath on doors, string lights along wall, gift boxes x8, snowman x3, sleigh, candy canes, giant stockings, nativity-free neutral winter market stalls x4), ice rink tiles, frozen fountain, snowdrifts x8, footprints, icicles on roof edges, breath-steam particles frames x4, falling snow flakes 3 sizes.
```

## 28.13 Fondos de ventana y cartelería vacía (para añadir texto en el juego) → `raw/signs_blank_v2.png`
```
[STYLE BLOCK] Blank sign boards ready for in-game text: wooden hanging sign x4, neon sign frames x6 (blank, glowing outline shapes only), shop awning sign x6, hospital blank cross sign, police blank shield, bank plaque, door plaques x6, street name plates x4, traffic signs x12 (blank coloured shapes), billboard frames x3, menu boards x3 (chalk and LED), wall posters x12 (abstract art, NO text), flags poles x2 (blank).
```

**Orden recomendado de pedirlas** (de más a menos impacto visual): 28.1 suelos y calles → 28.2 casas → 28.3 tiendas → 28.6 suelos y paredes de interior → 28.7/28.8 muebles → 28.5 mobiliario urbano → 28.4 edificios altos → 28.9, 28.10, 28.11, 28.12, 28.13.
**Cuando tengas una hoja:** súbela a `raw/` y dime «integra la hoja 28.x». Yo escribo el importador en `tools/`, la recorto a 48×48, la meto en `client/public/assets/world/` y actualizo el mapa para usarla.

---

# 29 · Cuerpos y cabezas para NPCs (variedad)
**Cuerpos (ya hechos y en `raw/bodies_*.png`):** office, guard, chef, builder, skater, nurse, firefighter, doctor, vendor. Pendientes: ver la lista de la sección anterior del chat (courier, police, bartender, barista, mailman, mechanic, fisherman, gardener, tourist, student, grandma, jogger, artist, homeless, businesswoman, rich, dj, boxer, musician, bandas, thug, hitman, smuggler, paramedic, pilot, sailor, judge, teacher, scientist, athlete, monk).
Formato de cuerpo: hoja 4 columnas (sur, norte, oeste, este) × 4 filas (ciclo de andar), cuerpo SIN cabeza con muñón de cuello. Adjunta siempre `raw/bodies_...` de ejemplo.

## 29.1 CABEZAS: formato (adjunta `raw/heads_default.png` como referencia)
Formato fijo de las cabezas del juego: hoja 887×1774, **4 columnas** (sur, norte = nuca, oeste, este) × **8 filas de expresiones** (neutral, ojos cerrados, hablando, enfadado con marca roja, sorprendido con marca amarilla, herido con corte, inconsciente con sangre, KO con ojos en X y lengua).
```
FORMATO CABEZA: Use the attached image as the exact format reference: a sprite sheet of ONE chibi character head for a top-down 3/4 2D city RPG, exactly 4 columns (south/front, north/back of the head, west, east) and 8 rows of expressions in the same order as the reference: neutral, eyes closed (blink), talking, angry (small red anger mark above), surprised (small yellow mark), injured (small cut and blood), unconscious (eyes closed, small blood), knocked out (X eyes, tongue out). Keep exactly the same head size, same position in every cell, same neck-cut at the bottom, same thick dark outline, same 3-tone shading and same pixel density as the reference. Transparent background, perfect equal grid, nothing touching the cell borders, no text, no real brands, no hats (hats are separate). Only the HAIR, SKIN and FACE DETAILS change.
```

## 29.2 Lista de cabezas (pega cada línea tras el FORMATO CABEZA, en `LOOK:`)
Súbelas como `raw/heads_<nombre>.png`.
1. `heads_office_man`: short neat side-parted black hair, light skin, clean-shaven, thin eyebrows.
2. `heads_office_woman`: shoulder-length straight chestnut hair with a side fringe, light-medium skin.
3. `heads_old_man`: bald on top with white hair at the sides, white moustache, wrinkles, light skin.
4. `heads_grandma`: short curly silver hair, rosy cheeks, soft wrinkles, small round glasses, medium skin.
5. `heads_jogger`: high ponytail of blonde hair with a sweatband, tanned skin.
6. `heads_punk`: green mohawk, ear piercings, small scar on the eyebrow, light skin.
7. `heads_afro_woman`: big round natural afro, dark brown skin, gold earrings.
8. `heads_dreads`: long black dreadlocks with a few gold beads, medium-dark skin.
9. `heads_asian_short`: short straight black hair with a fringe, light-olive skin.
10. `heads_asian_long`: long black straight hair, half up in a bun, light skin.
11. `heads_latino_slick`: slicked-back black hair, thin goatee, medium skin, gold stud.
12. `heads_red_freckles`: messy orange-red hair, many freckles, light skin.
13. `heads_blonde_surfer`: wavy shoulder-length sun-bleached blonde hair, tanned skin, light stubble.
14. `heads_big_beard`: bald head, big full black beard, thick eyebrows, medium skin.
15. `heads_grey_beard`: grey short hair, grey short beard, tired eyes, light skin.
16. `heads_bob_pink`: pink bob haircut with a straight fringe, light skin, small stud earrings.
17. `heads_blue_hair`: short spiky electric-blue hair, light-medium skin.
18. `heads_cornrows`: tight cornrows, dark skin, small scar on the cheek.
19. `heads_twin_buns`: black hair in two high buns, medium skin, round cheeks.
20. `heads_nerd`: messy brown hair, big round glasses, light skin, slight smile.
21. `heads_tattooed`: shaved sides with short black hair on top, face tattoo lines (abstract, no letters), medium skin.
22. `heads_long_white`: very long straight white-silver hair, pale skin, calm eyes.
23. `heads_turban_free_arabic`: short black wavy hair, trimmed beard, olive skin, thick eyebrows.
24. `heads_braids_blonde`: two long blonde braids over the shoulders, tanned skin, freckles.
25. `heads_bald_woman`: smooth bald head, long earrings, dark skin, bold eyebrows.
26. `heads_mullet`: retro mullet in dark brown, thin moustache, light skin.
27. `heads_scarred_veteran`: buzz cut grey hair, big scar across one eye, stubble, medium skin.
28. `heads_kid`: short messy brown hair, big eyes, round face, missing front tooth, light skin.
29. `heads_pigtails`: short ponytails with ribbons (abstract, no text), light-medium skin.
30. `heads_gold_hair_glam`: voluminous styled blonde wavy hair, glam makeup, light skin.

**Consejos:** pídelas de una en una; si cambia el tamaño o la cuadrícula añade `Do not resize the head, keep the exact same grid and cell size as the reference.`; si dibuja sombrero, añade `NO hat, NO cap.`

---
# 30 · Ciudad moderna en pixel art «clásico online» (rehacer suelo, calles y casas)
Objetivo: un mundo coherente de pixel art moderno, colorido y limpio, como los RPG online 2D clásicos de ciudad, pero **con diseño 100 % nuestro**. El problema del arte actual es que mezcla resoluciones; por eso aquí **todo se dibuja en una rejilla de 16 px por tile** y el juego lo amplía ×3 (48 px) sin suavizado. El script de importación ajusta cada hoja a esa rejilla.

Bloque de estilo (cópialo al principio de cada prompt):
```
STYLE: original modern-city pixel art for a top-down 2D online RPG, drawn on a strict 16x16 pixel grid per tile (as if each tile were 16x16 real pixels, then scaled up with nearest neighbour: big square pixels, absolutely no anti-aliasing, no blur, no gradients). Bright, saturated, cheerful palette with clean colour ramps (max 4 shades per material), 1px darker outline on objects, top-down view with a slight 3/4 tilt so building fronts are visible. Light from the top-left. Contemporary city: asphalt, concrete, glass, brick, neon, palm trees, parked cars. No text, no letters, no real brands or logos, nothing copied from existing games. Perfectly aligned grid, every tile seamless with its neighbours.
```

## 30.1 Suelo de calle (sin costuras) → `raw/px_ground.png`
```
[STYLE BLOCK] Output a 1024x1024 image: a grid of 8 columns x 8 rows of tiles, each tile exactly 128x128 output pixels (= 16x16 art pixels, each art pixel an 8x8 block). Every tile fills its cell completely and tiles seamlessly. Row 1: dark asphalt plain x4 variants (subtle speckles), asphalt with a small crack, asphalt with an oil stain, manhole, drain grate. Row 2: white dashed centre line vertical, horizontal; yellow double line vertical, horizontal; zebra crosswalk vertical, horizontal; parking bay line; white arrow. Row 3: light grey concrete sidewalk slabs x4 variants, sidewalk with tree pit, sidewalk with small crack, tactile yellow strip, brick red paving. Row 4: curb pieces between sidewalk and asphalt: top, bottom, left, right, 4 outer corners. Row 5: bright green grass x4 variants (tiny blades and a few flowers), grass with flowers, hedge top, dirt path, grass-to-sidewalk edge. Row 6: plaza stone tiles cream x2, plaza checker, round cobble, wooden deck, rubber playground floor, basketball court floor with line, gravel. Row 7: sand x3, wet sand, sand-to-water edge with white foam (top, left, right, corner). Row 8: turquoise water x2 animated frames, deep water, water-to-concrete harbour edge x4, pier planks.
```

## 30.2 Casas modernas (fachada + tejado, listas para colocar) → `raw/px_houses.png`
```
[STYLE BLOCK] Output a 2048x2048 image with 8 complete detached modern houses, each fully separated by transparent space, each about 6 tiles wide by 6 tiles tall (roof seen from above on top, front facade with door and windows visible at the bottom). Houses: (1) white cubic modern villa with flat roof, solar panels and big glass windows, (2) blue wooden suburban house with grey pitched roof and porch, (3) red brick two-storey townhouse with chimney, (4) beige stucco house with orange tile roof and palm tree, (5) dark grey modern house with wooden slats and roof terrace, (6) small yellow bungalow with garden fence, (7) green apartment block 3 floors with balconies and AC units, (8) pink beach house on stilts. Each has a centred front door (1 tile wide) at the bottom edge, front steps, mailbox, small lights. Transparent background around each house.
```

## 30.3 Tiendas y edificios de servicios → `raw/px_shops.png`
```
[STYLE BLOCK] Output a 2048x2048 image with 9 complete city buildings, each fully separated by transparent space, about 7 tiles wide by 6 tiles tall, flat roofs with AC units, vents and water tanks seen from above, front facade at the bottom with a big entrance door centred on the bottom edge. Buildings: clothing store (mannequins in glass windows, striped awning), café (terrace awning, small tables), burger diner (retro chrome, neon strip), gun shop (steel shutters, bars), bank (white columns, marble steps), hospital (white with a red cross, glass doors), police station (blue and white, blue lamp), night club (purple neon, black facade), gym (big windows with weights visible). Every sign board is EMPTY (blank coloured panel, no letters) so the game can write the name.
```

## 30.4 Árboles, farolas y mobiliario moderno → `raw/px_props.png`
```
[STYLE BLOCK] Output a 2048x2048 image, transparent background, objects separated by at least 16 output pixels: palm tree x2, round green tree x3, pine x1, autumn tree, hedge pieces, flower bed, street lamp (single, double), traffic light, stop-less blank road sign, bus stop with glass shelter (no text), bench x2, trash bin x2, fire hydrant, vending machine (no text), phone booth, mailbox, parking meter, bike rack with bikes, scooter, newspaper box (no text), fountain 3x3 tiles, planter boxes, traffic cone, barrier, café table with umbrella, ATM (no text), dumpster, recycling bins, car (red, blue, white, black, taxi yellow without text) seen top-down 2x3 tiles each.
```

**Orden recomendado:** 30.1 primero (el suelo cambia el aspecto de todo), después 30.2, 30.3 y 30.4. Súbelas a `raw/` con el nombre indicado y dime «integra la hoja 30.X». Si salen borrosas, añade: `Crisp pixel art only, every art pixel is an exact square block of identical colour.`

---
# 31 · Escaleras interiores → `raw/stairs_v2.png`
Ahora son dibujos hechos por código (`tools/make_stairs.py`); con esta hoja se sustituyen.
```
[STYLE BLOCK] Transparent background, 4 objects with 32px gaps, top-down 3/4 view for interiors: (1) wooden staircase going UP toward the back wall, 2 tiles wide x 3 tiles tall (96x144 px), steps getting lighter and slightly narrower toward the top, dark wooden side stringers and a banister on the right; (2) the same in white marble with a gold handrail; (3) an opening in the floor with stairs going DOWN into darkness, 2x2 tiles, metal railing on left, right and back sides; (4) the same opening with a wooden railing. No text, nothing copied from existing games.
```

---
# 32 · Peces y capturas → `raw/fish.png`
Ahora son iconos provisionales hechos por código (`tools/make_fish.py`, 32×32 en `client/public/assets/ui/fish/`).
```
Original 2D pixel-art game icon sheet, crisp hard-edged pixels, no anti-aliasing, 1px dark outline, soft top-left light, vivid but natural colours. Transparent background. 12 icons in a 4x3 grid, each icon centred in its own 128x128 cell with empty space around it, every creature seen from the side facing LEFT: (1) old brown leather boot with seaweed, (2) rusty dented drink can with no text or logo, (3) small silver-blue sardine, (4) green-striped mackerel, (5) silver gilt-head sea bream with a gold band over the eyes, (6) grey sea bass, (7) pale pink squid, (8) red octopus with curled tentacles, (9) yellow round pufferfish with little spikes, (10) purple stingray seen from above with a long tail, (11) blue swordfish with a long bill, (12) legendary golden leviathan fish, glowing, with fancy fins and sparkles. No text, no logos, nothing copied from existing games.
```
Cuando la tengas, súbela como `raw/fish.png` y dime «integra los peces».

---
# 33 · Mascotas → `raw/pets.png`
Ahora son dibujos provisionales hechos por código (`tools/make_pets.py`, hojas de 48×48 en `client/public/assets/pets/`).
```
Original 2D pixel-art game sprite sheet, crisp hard-edged pixels, no anti-aliasing, 1px dark outline, soft top-left light, top-down 3/4 view like a modern city RPG. Transparent background. 4 small pets, one per block of rows: (1) light-brown mixed-breed dog with a red collar, (2) grey and white husky with blue eyes, (3) orange tabby cat, (4) black cat with green eyes and a small bell. For each pet draw 3 rows (facing DOWN, facing UP, facing RIGHT) of 5 frames each: 4 walking frames and 1 sitting frame. Every frame is centred in its own 96x96 cell, the animal about 60 px long, feet at the same height in every frame. No text, no logos, nothing copied from existing games.
```
Cuando la tengas, súbela como `raw/pets.png` y dime «integra las mascotas».

---
# 34 · Icono de la app Selfie → `raw/icon_camera.png`
Ahora es un dibujo provisional (`tools/make_camera_icon.py`).
```
Flat game UI icon, same style as a set of chunky cartoon app icons with a thick dark navy outline and soft shading: a compact photo camera seen from the front, light grey body, big blue lens with a white shine, small yellow flash and a red shutter button. Centered, 256x256, transparent background, no text, no brand or logo.
```

---
# 35 · Cofre del tesoro → `raw/treasure_chest.png`
Ahora es un dibujo provisional (`tools/make_treasure.py`, 40×36).
```
Original 2D pixel-art game object, crisp hard-edged pixels, no anti-aliasing, 1px dark outline, soft top-left light, top-down 3/4 view like a modern city RPG. Transparent background. A small closed wooden treasure chest with gold bands and a gold lock, slightly dusty, about 40x36 px drawn inside a 128x128 canvas, plus a second frame of the same chest open with gold coins and a soft glow inside. No text, no logos, nothing copied from existing games.
```

---
# 36 · Monopatín y bici → `raw/rides.png`
Ahora son dibujos provisionales (`tools/make_rides.py`).
```
Original 2D pixel-art game sprite sheet, crisp hard-edged pixels, no anti-aliasing, 1px dark outline, soft top-left light, top-down 3/4 view like a modern city RPG. Transparent background, each sprite centred in its own 128x128 cell: (1) red skateboard with yellow wheels seen from the side, about 60 px long, (2) the same skateboard seen from the front/back (narrow, vertical), (3) blue city bike seen from the side, about 72 px long, wheels touching the bottom of the drawing, saddle and handlebar, no rider, (4) the same bike seen from the front (narrow: front wheel, handlebar, lamp). No text, no logos, nothing copied from existing games.
```

---
# 37 · Eventos: cofre dorado, helado y nota → `raw/events.png`
Ahora son dibujos provisionales (`tools/make_events.py`).
```
Original 2D pixel-art game sprite sheet, crisp hard-edged pixels, no anti-aliasing, 1px dark outline, soft top-left light, top-down 3/4 view like a modern city RPG. Transparent background, each sprite centred in its own 128x128 cell: (1) a shiny golden treasure chest with red bands and sparkles, about 44 px wide, (2) an ice cream cone with a pink and a vanilla scoop and a cherry, about 28x44 px, usable as an item icon and as the sign on top of an ice cream van, (3) a white double music note, about 24 px. No text, no logos, nothing copied from existing games.
```

---
# 38 · Cartel de récords de la plaza → `raw/records_board.png`
Ahora es un dibujo provisional (`tools/make_records_board.py`, 80×88).
```
Original 2D pixel-art game object, crisp hard-edged pixels, no anti-aliasing, 1px dark outline, soft top-left light, top-down 3/4 view like a modern city RPG. Transparent background. A wooden notice board on two legs for a city plaza, with a small wooden roof, dark green felt, a golden trophy at the top and four short rows of blank lines with gold, silver and bronze dots (no readable text), about 80x88 px drawn inside a 128x128 canvas. No text, no logos, nothing copied from existing games.
```

---
# 39 · Comida de mascota, corazón e icono de huella → `raw/petcare.png`
Ahora son dibujos provisionales (`tools/make_petfood.py`).
```
Original 2D pixel-art game sprite sheet, crisp hard-edged pixels, no anti-aliasing, 1px dark outline, soft top-left light, top-down 3/4 view like a modern city RPG. Transparent background, each sprite centred in its own 128x128 cell: (1) a red pet bowl full of brown kibble, about 48x36 px, usable as an item icon, (2) a small pink pixel heart, about 18x16 px, (3) an orange paw print app icon, about 64x64 px. No text, no logos, nothing copied from existing games.
```

---
# 40 · Fachadas que faltan → `raw/shops_exterior_v3.png`
Estos locales siguen hechos por piezas. Mismo estilo que `raw/shops_exterior_v2.png` (súbela a ChatGPT como referencia de estilo).
```
Original 2D pixel-art storefront sheet, same style as the attached reference: front view, thick dark outline, warm lit windows, soft shading, two gooseneck lamps above a blank dark signboard. Flat pure magenta background (#FF00FF), no glow behind the buildings. 8 storefronts in a 4x2 grid, each about 300x280 px with at least 30 px of empty space around it, one clear door each, plants or props at the foot: (1) gym with dumbbells and treadmills behind the glass, (2) night club, black facade with purple and blue neon tubes and a rope barrier, (3) 1950s style diner in chrome and red, (4) gang headquarters, dark brick with a steel door and a security camera, (5) grocery store with fruit crates, (6) bakery with bread and cakes in the window, (7) fish market with an ice display, (8) skate shop with boards in the window. Every signboard is EMPTY: no letters, no logos, nothing copied from existing games or brands.
```
Cuando la tengas, súbela con ese nombre y dime «integra las fachadas nuevas».
