# Notas del proyecto · Urban City Online

## Estado (fase 1 + fase 2 + base de la fase 3)

### Hecho
- **Recursos (fase 1):** scripts que recortan automáticamente los 621 sprites de las 4 hojas de tiles
  (alfa + componentes conectados) y los dejan con transparencia limpia. Cabezas (4×8) y cuerpos
  (4×12) cortados, limpiados y alineados por los pies y la barbilla. La hoja de cuerpos no tenía
  rejilla uniforme: se detecta cada figura por su silueta. Se calcula el punto del cuello de cada
  cuadro del cuerpo para que la cabeza nunca flote.
- **Ciudad:** generador determinista (`shared/src/city.ts`) de 101×87 tiles de ciudad + 29 interiores.
  Calles con aceras, línea discontinua y pasos de cebra; plaza central (zona segura y spawn),
  2 barrios residenciales + barrio de viviendas de jugadores, distrito comercial (tienda de ropa,
  cafetería, restaurante), zona industrial con parking, hospital, policía, banco (zona segura),
  gimnasio, discoteca, diner, skatepark, parque con pista de básquet, sede de banda, almacenes,
  playa, puerto con muelle. Edificios **modulares**: parche de pared + parche de tejado + cornisa +
  ventanas + puerta/garaje + aparatos en la azotea + letrero.
- **Personaje (fase 2):** capas sombra → cuerpo → cabeza → nombre; 4 direcciones (al norte solo
  se ve la nuca); andar, correr, golpe, sentarse, KO; parpadeo aleatorio; expresiones según
  acción (habla, enfado, daño, herido, inconsciente, muerto).
- **Mundo:** colisión con edificios, agua y objetos; orden por Y (el jugador pasa por detrás de
  árboles y farolas); puertas con [E] que llevan a interiores con muebles y salida; la cámara
  se limita a la habitación y oculta lo de fuera; ciclo día/noche con farolas y ventanas
  iluminadas; minimapa; nombre de zona al entrar (avisa si es zona segura).
- **Controles:** WASD/flechas, Shift correr, E interactuar, Espacio golpe, X sentarse, Enter chat,
  rueda/botones zoom. Teclas reconfigurables (localStorage `urban.bindings`). Móvil: joystick
  virtual + botones 👊, E, RUN, SIT. Renderiza a la densidad real de la pantalla (nítido en iPhone).
- **Multijugador (base de la fase 3):** servidor WebSocket autoritativo. Valida movimiento
  (velocidad, paredes y atravesar muros), puertas (hay que estar delante), golpes (alcance,
  dirección, recarga, zonas seguras), retroceso, KO y reaparición en el hospital. Interpolación
  de jugadores remotos, solo envía jugadores cercanos, reconexión automática, límite de
  mensajes por conexión, filtro de chat, un solo login por cuenta.
- **Cuentas:** registro/login con scrypt y tokens de sesión (30 días), modo invitado, guarda
  posición, vida y dinero. PostgreSQL si hay `DATABASE_URL`; si no, archivo JSON (solo pruebas).
- **Admin:** comandos de chat `/tp`, `/goto`, `/where`, `/heal`, con permisos comprobados en el servidor.

### Cómo se probó
- `npm test`: 15 pruebas (mapa al día con el generador, spawns y puertas libres, **todas las
  entradas alcanzables andando desde la plaza**, colisión, antitrampas, auth, golpes, cooldown,
  zona segura, comandos de admin, filtro de chat).
- Playwright con Chromium contra el servidor real: 2 jugadores se ven y se mueven, chat,
  correr hacia el norte (nuca visible), entrar y salir del hospital, chocar con la pared,
  combate hasta KO + reaparición, golpe bloqueado en zona segura, vista de iPhone 13.
- **No probado:** en un móvil real, con PostgreSQL real (solo con el almacén en archivo),
  con muchos jugadores a la vez, ni desplegado en un servidor.

### Personajes nuevos (2ª tanda de imágenes)
- `tools/process_characters.py` procesa **todas** las hojas `raw/bodies_<nombre>.png` y `raw/heads_<nombre>.png`,
  ajusta el tamaño solo (cuerpo 50 px de alto, cabeza 40 px de ancho) y guarda el cuello por cuerpo.
  Hojas con 11 o 9 filas (sin correr) reutilizan los cuadros de andar (`ROW_MAPS`).
- Ahora hay **6 cuerpos** (default, black_jacket, crop_hoodie, hoodie_black, offshoulder, red_jacket) y **4 cabezas**
  (default, braids, curly_bun, red_waves). Selector en la pantalla de entrada (‹ ›), recordado en el navegador.
- El servidor solo acepta cabezas/cuerpos que existan (`cleanLook`); se guarda al registrarse.
- Probado: vista previa de las 24 combinaciones en todas las poses; 3 jugadores con aspectos distintos se ven bien entre sí.
- No probado en móvil real. Al iniciar sesión con una cuenta ya creada se usa el aspecto guardado al registrarse (aún no se puede cambiar después).

### Solo horizontal
- En móvil/tablet, si el dispositivo está en vertical aparece una pantalla "Rotate your phone" y el juego se pausa
  (`body.portrait`, `checkOrientation` en `client/src/main.ts`). En ordenador nunca sale.
- Al entrar al juego se pide pantalla completa + bloqueo horizontal (funciona en Android/Chrome; iOS Safari no lo permite,
  ahí solo actúa el aviso). `manifest.webmanifest` con `orientation: landscape` para cuando se añade a la pantalla de inicio.
- Login y HUD compactos para móviles en horizontal.
- Probado en Chromium simulando iPhone 13: vertical → aviso; horizontal → login y juego; girar a vertical en partida → aviso
  y al volver sigue conectado; ventana alta de ordenador → sin aviso. No probado en un iPhone/Android real.

### Mapa e interiores con las imágenes nuevas
- `extract_tilesets.py` recorta también las 9 hojas de interior y los 6 packs de exterior (umbral de alfa por hoja).
- `build_world_assets.py` → catálogo `SIZED` (tamaño en px destino): ~60 muebles con colisión, alfombras, cuadros,
  ventanas, cortinas y lámparas de pared (sin colisión), suelos `fl_*`, paredes de interior `wall_in_*` (sólidas)
  y objetos de exterior (fuente, puestos, carpa, estatua, contenedores, barriles, cajas, depósito de agua,
  marquesina de bus, jardineras, setos, flores, árboles nuevos, vallas metálicas).
- Interiores: 11 tipos con su suelo, pared y muebles (casa con 3 distribuciones que se alternan: dormitorio+salón,
  cocina+comedor, estudio gamer con baño; tienda de ropa, cafetería, restaurante, hospital, policía, banco,
  gimnasio, discoteca, almacén, sede de banda). Felpudo en cada salida.
- Exterior: fuente en la plaza, mercadillo en el puerto y el distrito comercial, zona industrial con contenedores,
  barriles y depósito de agua, flores y setos en barrios y parque, estatua en el parque, palmeras grandes.
- Probado: 16 pruebas (todas las puertas alcanzables); capturas de los 13 interiores y 5 zonas exteriores sin errores.
- No probado en móvil real. Los packs de exterior tienen piezas de estilo fantasía (lava, ruinas, torii) que no se usan.

### HUD con gráficos propios (imagen 1 de la interfaz)
- `raw/ui_hud.png` → `tools/extract_ui.py` lo corta en `client/public/assets/ui/*.png`.
- Barra de vida con marco y corazón (verde / amarilla / roja según la vida), dinero con billete, icono de señal
  online/offline, minimapa con marco y brújula, cartel de zona con escudo de zona segura, aviso [E] con tecla.
  Se usa CSS `border-image` para que los marcos se estiren sin deformar las esquinas.
- Probado en Chromium (ordenador y iPhone 13 horizontal), sin errores ni imágenes rotas. No probado en móvil real.
- Imagen 2 (`raw/ui_touch.png`, cortada por cajas en `extract_ui.py`): joystick y pomo (se iluminan en verde al tocar),
  botones puño, mano (interactuar), zapatilla (correr, se queda verde activado), silla (sentarse), chat (abre el teclado)
  y zoom +/−. Los botones mochila, mapa y ajustes ya están recortados (`btn_bag/map/gear`) para cuando existan esos menús.
- Probado (iPhone 13 horizontal simulado): el joystick mueve al personaje, correr se activa, chat enfoca la caja de texto.
- Imagen 3 (`raw/ui_chat.png`): ventana del chat con marco, pestañas (global activa; amigos/banda/privado dicen
  "coming soon" hasta que existan), caja de texto con botón de enviar, bocadillo de diálogo (nine-slice de Phaser)
  y **8 emotes** (corazón, risa, enfado, ?, !, música, Zzz, dinero). Emotes con teclas 1-8 o con el botón del corazón
  (selector). El servidor los valida (0-7, entero, 1 cada 0,7 s) y los envía a los jugadores cercanos.
- Probado: 2 jugadores (ordenador + iPhone simulado), mensaje con bocadillo, emote por tecla y por selector, ambos los ven;
  prueba automática de emotes en el servidor (17 pruebas). No probado en móvil real.
- Imagen 4 (`raw/ui_windows.png`): **menú del juego** (`client/src/ui/Menu.ts`), se abre con la mochila (arriba a la
  derecha) o con I / Tab; Esc o la X lo cierran; mientras está abierto el personaje no se mueve.
  Pestañas: mochila (16 huecos vacíos, 4 bloqueados, dinero), controles (ayuda), jugadores (conectados según
  `/api/health` + cercanos), clasificación (próximamente) y ajustes (nombres, minimapa, chat, día/noche; se guardan
  en el navegador) con botón de cerrar sesión. Recortadas también ranuras de rareza, botones y tooltip para el inventario.
- Probado: ordenador + iPhone simulado, abrir/cerrar, pestañas, ajustes aplicados, no se mueve con el menú abierto.
- Imagen 5 (`raw/ui_icons.png` 40 iconos sin marco + `raw/ui_icons_framed.png` 26 con marco): se detectan solos
  y se guardan como `icon_<nombre>.png` / `iconf_<nombre>.png`. Usados en el minimapa (tiendas, hospital, banco, gimnasio,
  discoteca, sede de banda, pista, skatepark, barrios, plaza) y en el menú (títulos, controles, ajustes, jugadores, cerrar sesión).
  Los iconos con marco y los de ropa/gorra/llave/misiones quedan listos para inventario, tiendas y misiones.
- Probado en Chromium sin errores.
- Imagen 6 (`raw/ui_title.png`): logo "URBAN CITY" en la pantalla de entrada, ciudad de noche de fondo, icono de la "U"
  como favicon, icono de iPhone (`apple-touch-icon.png`) e iconos del manifest (192/512) para "Añadir a pantalla de inicio".
  La entrada se divide en dos columnas en móviles en horizontal (logo + personaje | formulario).
- Probado: 1100x700, 1366x768 y iPhone 13 horizontal; el botón de invitado queda visible en las tres y el juego arranca.
- **Interfaz completa (las 6 imágenes del prompt integradas).**

### Economía, trabajos, tiendas e inventario (fase 4, primera parte)
- Todo lo decide el **servidor** (`server/src/game.ts`); el cliente solo pide y muestra. Catálogo en `shared/src/items.ts`.
- **Dinero inicial** $250 (cuentas e invitados). Se guarda en la cuenta junto con inventario y aspecto (PostgreSQL: columna `inv`).
- **Recoger basura:** 24 bolsas repartidas por aceras y plazas; [E] cerca (52 px) → +$15; reaparece otra en 20 s.
- **Reparto de pizzas:** en el restaurante o el diner → "Start"; casa al azar marcada en el minimapa y en el mundo,
  150 s, pago $40 + distancia. El servidor rechaza entregas demasiado rápidas (teletransporte).
- **Tiendas** (mostrador de cada local, [E]): cafetería (café $8, bebida energética $15), restaurante/diner (pizza $25, café),
  hospital (botiquín $60), tienda del puerto (energética, café), **tienda de ropa** (cambiar cabeza/ropa con vista previa, $100).
- **Mochila:** 12 huecos, hasta 20 por objeto; tocar un objeto lo usa (cura). No deja usar comida con la vida llena.
- **Clasificación:** los 10 más ricos (`/api/leaderboard`, solo cuentas registradas).
- Comando de pruebas `/money n` (solo admin o `DEV_COMMANDS=1`).
- Probado: 22 pruebas (compras cerca/lejos, sin dinero, objeto de otra tienda, cantidades negativas, curar, basura una sola vez,
  reparto con antitrampas, ropa solo válida y pagando) + recorrido completo en el navegador.
- No probado: con PostgreSQL real (la columna nueva se crea sola con `ALTER TABLE ... IF NOT EXISTS`), en móvil real.
- Faltan iconos propios de comida (se usan el café y la pizza de las hojas de interior); prompt nº 15 en ASSET_PROMPTS.md.

### Editor de mapas (solo administradores)
- Botón del engranaje con marco (debajo de la mochila) o tecla **F2**; solo aparece si el servidor dice que eres admin.
- Herramientas: pincel (B), rectángulo (R), cuentagotas (I), colocar objeto (O), borrar objeto (X), cuadrícula (G),
  deshacer/rehacer (Ctrl+Z / Ctrl+Y), buscador, pestañas Suelo / Objetos / Planos (alfombras, cuadros, grafitis).
  Exportar descarga el mapa en JSON; Importar lo sustituye para todos (pide confirmación; todos recargan).
- Con el editor abierto, WASD / flechas / joystick mueven la cámara y el personaje se queda quieto.
- El servidor comprueba el rol en **cada** operación (`shared/src/edit.ts` → `applyOps`): nombres de suelo/objeto
  existentes, dentro del mapa, máximo 4000 operaciones por mensaje y 8000 objetos. No deja pintar encima de
  edificios, puertas, destinos de puertas ni spawns. Los cambios se envían a todos y se ven al instante.
- El mapa editado se guarda en `server/data/maps/city.json` (o `MAP_FILE`) y tiene prioridad sobre el del repositorio;
  los clientes lo descargan de `/api/map`. Para volver al mapa generado, borrar ese archivo en el servidor.
- Mensajes grandes (más de 8 KB) solo se aceptan de admins.
- Cómo ser admin: con el archivo de pruebas, la primera cuenta registrada; con PostgreSQL:
  `UPDATE users SET role='admin' WHERE lower(name)='tunombre';`. `DEV_COMMANDS=1` hace admin a todos (solo pruebas).
- Probado: 4 pruebas nuevas (26 en total) y en navegador con 2 cuentas reales (admin y jugador): pintar agua, poner
  y deshacer una estatua (el otro jugador lo ve), el jugador normal no ve el botón y su intento de editar se rechaza,
  y tras reiniciar el servidor el cambio sigue ahí.
- Pendiente: editar edificios, puertas, spawns, zonas seguras y NPCs desde el editor (ahora solo suelo y objetos).

### Amigos y bandas (fase 5, primera parte) — solo cuentas registradas
- Servidor: `server/src/social.ts` (+ métodos nuevos en `store.ts`: tablas `friends`, `blocks`, `gangs`, `gang_members`
  en PostgreSQL; en el archivo de pruebas, listas dentro del JSON).
- **Amigos** (Menú > pestaña de personas): añadir por nombre o desde "jugadores cerca", aceptar/rechazar, quitar,
  punto verde si está conectado, botón "Message" para escribirle. **Bloquear**: no puede mandarte solicitudes ni privados.
- **Mensajes privados**: pestaña Privado del chat, `@nombre mensaje` o responder al último. Los comandos `/...` funcionan desde cualquier pestaña.
- **Bandas** (Menú > pestaña de las espadas): crear cuesta $500, nombre 3-16 y etiqueta 2-4 (únicos); rangos líder / oficial /
  miembro; líder y oficiales invitan (a jugadores conectados, la invitación caduca en 2 min); el oficial solo expulsa miembros;
  el líder asciende, degrada, expulsa, cede el liderazgo o disuelve; si el líder se va, hereda un oficial (o el más antiguo);
  máximo 30 miembros. La etiqueta sale delante del nombre `[OWL] Ana` para todos. **Chat de banda** en la pestaña Banda.
- Aviso rojo en la pestaña del chat cuando llega un mensaje a otro canal.
- Clasificación: añadidas las 5 bandas con más miembros.
- Los invitados ven "regístrate" en esas pestañas; el servidor también lo rechaza.
- Probado: 4 pruebas nuevas (30 en total: amistad, bloqueos, privados, bandas con permisos y herencia, invitados) y en el
  navegador con 3 cuentas reales (amistad, privado, crear banda, invitar, unirse, chat de banda, etiquetas).
  La prueba encontró y se corrigió: botones con la clase `mini` del minimapa, y los comandos `/` mandados como privado.
- No probado: con PostgreSQL real (tablas nuevas se crean solas al arrancar), en móvil real.
- Pendiente: sede de banda solo para miembros, guerras de territorio, perfiles de jugador, moderación (denunciar).

### Publicado en city.legendcourt.com + arreglos tras la primera prueba en iPhone real (2-dic)
- Publicado en el servidor de Hetzner (guía en `server/DEPLOY.md`): servicio `urbancity` (puerto 2600), PostgreSQL `urbancity`,
  nginx + certificado Let's Encrypt, DNS `city` creado en Cloudflare con un token de API de solo-DNS (caduca a 30 días: borrarlo).
  Actualizar: `bash /opt/urbancity/server/deploy/update.sh`.
- Fallos vistos en el iPhone y corregidos:
  - **Chat enorme en el móvil** → en táctil es un aviso pequeño con los últimos 3 mensajes (desaparecen a los 8 s); el botón del
    globo lo abre **arriba** (el teclado no lo tapa) y se cierra solo al enviar. En ordenador no cambia.
  - **Ventanas que no se podían bajar** → `html/body` tienen `touch-action:none`; los contenedores con scroll ahora llevan
    `touch-action: pan-y`. Además las ventanas usan el alto **visible** (no `100vh`, que en iOS incluye las barras de Safari)
    y hay un modo compacto para alturas < 340 px.
  - **Mar a rayas** → la "arena" era la esquina de una pieza de orilla. Ahora: arena lisa (pack exterior 6, pieza 38),
    arena/agua sin costuras (`seamless()` en `build_world_assets.py`), fila de arena húmeda y orilla con espuma generada
    (`water_shore`, sólida), agua profunda en las filas de abajo.
  - **Casas pegadas a la izquierda** → la cámara centra la habitación (`applyCameraBounds`).
  - Botones de mochila/editor pegados al de correr → arriba junto al minimapa; controles táctiles se reducen en pantallas bajas.
- **Detección móvil/ordenador** (`client/src/device.ts`): `body.touch` / `body.desktop` / `ios` / `standalone` (se usa
  `pointer: coarse`, no "tiene pantalla táctil"). Móvil: controles táctiles, chat compacto, el aviso de acción muestra la mano en
  vez de la tecla E, y **ayuda "How to play"** la primera vez (también en Menú > Ajustes > How to play, en ordenador sale la de teclado).
  En iPhone/Safari sugiere "Añadir a pantalla de inicio" para tener pantalla completa (Safari no deja ocultar sus barras).
- Probado en Chromium simulando iPhone 13 con ventana de 844x283, 740x340 y 926x390: sin solapes entre joystick, botones, minimapa,
  HUD y chat; menú cabe y hace scroll; casa centrada; playa limpia; ordenador sin cambios (30 pruebas pasan).
- No probado: en el iPhone real tras estos cambios (en especial que el teclado abra al pulsar el globo del chat).
- Si un admin ya guardó un mapa editado (`server/data/maps/city.json`), la playa nueva no se aplica a ese mapa.

### Chat en iPhone: "al tocar la burbuja desaparece todo" (2-dic)
- Causa: Safari de iPhone hace **zoom automático** en cualquier caja de texto con letra < 16 px (la del chat tenía 14 px), y además
  yo ocultaba minimapa/botones al abrir el chat. Arreglo: `body.touch input { font-size: 16px }`; solo se ocultan los botones táctiles
  mientras escribes (`body.typing`); el panel se queda arriba a la izquierda y sigue al `visualViewport` cuando sale el teclado;
  tras cerrar el teclado se hace `scrollTo(0,0)`.
- El botón de enviar actúa en `touchend` (y `mousedown` no quita el foco): si el panel se movía entre el toque y el clic, el toque fallaba.
- Probado en Chromium iPhone 13 (844x283 y 844x390): chat abre/envía/cierra, letra 16 px, sin solapes con minimapa ni botones; ordenador igual.
- No probado: teclado real de iOS (es lo único que sigue sin poder comprobarse desde aquí).

### Auto-despliegue de Urban City (2-dic)
- `server/deploy/autoupdate.sh` + `urbancity-autoupdate.service/.timer` (cada minuto, copia del esquema de Legend Court con sus protecciones).
  Cambios del juego: instala, compila a `client/dist-next`, prueba el servidor nuevo en otro puerto y SOLO si va bien cambia la web y reinicia;
  si falla algo, no instala (commit marcado malo) o vuelve atrás. Solo docs: `git pull` sin reiniciar. Detalles en `server/DEPLOY.md`.
- Probado con un GitHub de juguete (8 casos). Encontró y se corrigió un fallo real: el candado `flock` lo heredaban los procesos hijos
  (el servidor de prueba lo dejaba cogido y el script no volvía a ejecutarse); ahora los hijos cierran el fd 9.
- Pendiente de instalar en Hetzner (3 comandos en DEPLOY.md). Riesgo: un fallo visual o de lógica que no impide arrancar llega a producción en ~1 min.

### Otra sesión trabajó en este repositorio (2-dic, 15:03)
- El PR nº 1 lo abrió y mezcló la cuenta `Ghostproloco` (commit de `developerric`, otra herramienta): **perfiles de jugador** (bajas, muertes,
  tiempo jugado), **arsenal de 7 armas** con compra, munición y recarga validados por el servidor, y sprites de arma en 4 direcciones
  (`client/public/assets/weapons/`, `tools/build_weapon_poses.py`, `shared/src/weapons.ts`, `client/src/ui/PlayerPanel.ts`).
- Mi rama había quedado atrás (el envío fue rechazado); se hizo `fetch` + `merge` sin forzar nada. Tras la mezcla: tipos OK, 32 pruebas, compila.
- Los iconos de arma son buenos; los sprites "en la mano" (`pose_*.png`, 4x3 celdas de 64 px) son toscos (bloques planos de mano).
  Prompts 16 y 17 de `ASSET_PROMPTS.md` piden sprites dibujados en el mismo formato para reemplazarlos.
- Ojo: `main` se despliega solo, así que lo que suba cualquier sesión llega al juego en ~1 minuto. Conviene decidir quién toca qué.

### Arsenal anterior eliminado (2-dic, a petición de la persona dueña)
- No gustó el arsenal del PR nº 1 (sprites de mano generados por script). Se quitó **todo**: `shared/src/weapons.ts`, `client/public/assets/weapons/`,
  `tools/build_weapon_poses.py`, el panel/botón de arsenal, el combate por armas (vuelve el puñetazo: `PUNCH_*`), mensajes `weapon`/`arsenal`,
  recarga con R y las pruebas de armas. Se **mantienen los perfiles** (bajas, muertes, tiempo jugado, `PlayerPanel`).
- Las columnas `weapons` y `equipped` ya creadas en PostgreSQL quedan sin usar (inofensivas); el código ya no las lee ni escribe.
- El ataque de otros jugadores se sigue viendo: el servidor envía `swing {from}` aunque falle el golpe.
- Probado: tipos, 32 pruebas, y en navegador (2 jugadores): puñetazos bajan vida, no hay botón de armas, el perfil abre, sin errores.
- **Sistema nuevo (pendiente de las imágenes)**, estilo "ganis": cuerpo sin manos + cabeza + manos sueltas + arma como capas, y scripts de
  animación JSON (por fotograma: fila del cuerpo, posición/giro/profundidad de cada mano y del arma, efectos y sonidos). Prompt 18 de `ASSET_PROMPTS.md`.

### Cuerpo nuevo por piezas integrado (2-dic)
- Nuevo cuerpo **sin manos** (sudadera negra con franjas rojas largas) hecho con 4 hojas 4x4 de ChatGPT (`raw/parts_body_move_a/b`, `combat_a/b`),
  ensamblado por `tools/build_body_parts.py`: iguala el tamaño de las hojas con el ancho del cuello, marcos de 80x72, **17 filas**
  (idle, walk1-4, run1-3, attack, hold, sit, dead, hit, windup, thrust, aim, reload) y el punto del cuello de cada fotograma.
- Se **borraron los 6 cuerpos antiguos** (y sus hojas en `raw/`); queda 1 cuerpo `default` con las 4 cabezas. Quien tuviera otro cuerpo guardado
  pasa al nuevo sin error (`cleanLook`). La selección "Outfit" de la entrada y la tienda de ropa ahora solo tiene 1 opción.
- `Character.ts`: al golpear ahora hay **preparar golpe (150 ms) → golpe (150 ms)**, y al recibir daño se ve la fila `hit`. Las filas `thrust`, `aim` y `reload`
  están listas para el sistema de armas.
- Probado: tipos, 32 pruebas (la de aspecto comprueba las filas y los puntos de cuello), y en navegador: andar, correr, secuencia windup→attack→idle,
  y las 6 poses (parado, sentado, KO, golpeado, preparar, golpe) en las 4 direcciones, la entrada, la tienda de ropa y el móvil. Sin errores.
- No probado: en el móvil real. A tamaño de juego el cuerpo mide ~50 px; las franjas de la manga en V al correr de frente se ven poco.
- Pendiente: manos sueltas y armas (imágenes 3 a 6 de `ASSET_PROMPTS.md`, prompt 18) y el sistema de animación por piezas con ellas.

### Imágenes guardadas en `raw/` sin integrar todavía
- `pack_suits_1..4.png`: trajes en grupos, pero cada hoja tiene un formato distinto (4, 6 u 8 filas, varios personajes por hoja)
  y no siguen el formato de 12 filas. Hace falta recortarlas a mano o pedirlas de nuevo (prompt en ASSET_PROMPTS.md).
- `pack_outdoor_1..6.png`: exteriores (algunos de estilo fantasía: lava, ruinas, cuevas). Útiles: fuentes, puestos de mercado, vallas, contenedores, tuberías, paradas.

### Pendiente (siguientes fases)
- Fase 3: selección de cabeza/cuerpo/color en la creación de personaje (solo hay 1 cabeza y 1 cuerpo), outfits guardados.
- Editor de mapas para admins (pincel, borrador, capas, colisión, puertas, spawns, deshacer, guardar/cargar JSON).
- Fase 4: inventario, equipo (sombreros, armas como capas), tiendas, economía, armas a distancia y recarga.
- Fase 5: bandas, viviendas con muebles, trabajos (pizza, pesca, basura…), amigos, mensajes privados, emotes.
- Fase 6: sonido, lluvia, partículas, panel de admin web, optimización, despliegue.
- Faltan gráficos: ver `ASSET_PROMPTS.md` (muebles de interior, sombreros, armas, NPCs, coches, muelle).
- La fuente del letrero y nombres es del sistema; se puede cambiar por una pixel art libre.

## Armas por piezas (manos + arma separadas)
- Hecho: 13 armas (`shared/src/weapons.ts`: puños, cuchillo gratis; sartén, bate, skate, llave, espada; pistola, láser, escopeta, revólver, subfusil, rifle). Estilos: golpe, tajo (windup→swing con estela), estocada, disparo (retroceso + fogonazo + trazador). Servidor valida cooldown, munición, recarga (R), zona segura, alcance, muros; columnas `weapons`/`equipped` en BD.
- Cliente: `client/src/char/Held.ts` dibuja manos (`hands.png`) y arma (`wp_<id>`) sobre el cuerpo sin manos, en los puños de cada fotograma. Botón de arsenal (HUD) con compra/equipar/recargar.
- Piezas: `npm run assets` (`tools/build_weapon_parts.py`) desde `raw/parts_hands.png`, `parts_weapons_melee.png`, `parts_weapons_guns.png`.
- Probado: tsc, vitest (32), build, navegador (Playwright): panel de arsenal, bate/espada/pistola/rifle/escopeta en 4 direcciones.
- NO probado: iPhone real, PostgreSQL con las columnas nuevas, ataque con servidor (solo animación local), tests de servidor de armas.
- Pendiente: afinar anclas de manos (`ANCHORS` en Held.ts) viendo el juego; imagen 6 (efectos); las vistas frente/espalda de las pistolas se giran desde el lado.

## Tienda de armas + perfil con editor (cambios pedidos)
- Quitado el botón de arsenal del HUD. Las armas se compran solo en la **Gun Shop** (edificio nuevo en el mapa, sustituye al "Workshop"; `kind: "weapons"` en shops). El servidor rechaza comprar lejos de ella. Equipar: en la tienda o en la Mochila (fila "Weapons").
- Armas dibujadas a escala 1,7 (`WEAPON_SCALE` en Held.ts).
- Perfil (toque en el jugador o botón PROFILE): muestra cuerpo + cara animados; en el propio, botón EDIT LOOK (cara/cuerpo, gratis: `outfit` con shop "self"). La tienda de ropa sigue costando $100.
- Probado: tsc, 32 tests, build, navegador (comprar/equipar en Gun Shop, perfil, editar y guardar, tamaño de espada/rifle). NO probado: iPhone real, PostgreSQL, tests de servidor para compra de armas.

## Panel de administrador, coches y arreglos
- Botón **ADMIN ▾** (solo admins, arriba a la izquierda) con 4 pestañas: *Me* (dios, atravesar paredes, invisible, munición infinita, velocidad ×1-4, 6 tamaños, curar, todas las armas, dinero), *Go* (teletransporte a cada zona, spawn, coordenadas), *Players* (lista online: ir, traer, +$1000, noquear, expulsar), *World* (anuncio global, curar a todos, basura, hora del día en tu pantalla, abrir editor). Todo son comandos `/…` que el servidor valida (`command()` en game.ts). Los botones no sufren el límite de 800 ms del chat.
- Coches: las ruedas estaban 18 px por debajo de los arcos (y = -19); ahora en y = -39. Sombra ajustada.
- Bugs: (1) expulsar o sesión caducada reconectaba en bucle: ahora el cliente se desconecta; (2) los botones de admin pulsados rápido se perdían por el límite del chat.
- Tests nuevos (45 en total): poderes admin, compra de armas solo en la Gun Shop, look propio gratis.
- NO probado: iPhone real, PostgreSQL. La hora del día solo cambia tu pantalla, no la de los demás.

## Casas de jugador (sistema nuevo)
- Quitada la zona "Player Housing" (ahora "Elm Residences"). Las casas viven en una **región de parcelas** al otro lado del mapa (48 parcelas de 26×20 casillas, `shared/src/housing.ts`), invisible en la ciudad y el minimapa. `ensureHousing()` la añade a cualquier mapa (también a mapas editados y guardados en el servidor).
- Móvil → **My home**: 6 tipos de casa (Studio, Apartment, Townhouse, Loft, Villa, Mansion; sin muebles) × 6 estilos de interior (suelo+pared). Primera casa gratis. Cambiar de tipo cuesta **$250** (se conservan los muebles que caben); cambiar de estilo es gratis. "Go home" te teletransporta; la puerta de salida te devuelve al sitio de donde viniste.
- Decorar: panel inferior con ~90 muebles en 8 categorías; tocar el suelo coloca (con fantasma), "Remove" quita. Máx. 150 piezas. Servidor valida dueño, tipo, posición y límite; los muebles se guardan en el mapa (se persiste con el guardado de mapa del servidor); la propiedad en `users.home` (PostgreSQL JSONB / FileStore).
- Dentro de una casa: zona segura, y chat/snapshots solo con quien esté en la misma parcela. Solo cuentas registradas (no invitados).
- Probado: tsc, 51 pruebas (6 nuevas de casas), build y navegador (crear villa mármol, decorar sofá/cama/alfombra/planta, panel móvil). NO probado: iPhone real, PostgreSQL (columna `home`), visitar casas de otros (no existe aún), tienda de muebles con precios (ahora son gratis).

## Gorros, PK Rewards, perfil nuevo, login automático y pantalla de inicio (dic 2026)
- **Gorros**: capa nueva encima de la cabeza (`hat_<id>`, frames 64×64, `tools/build_hats.py` desde `raw/hat_*_sheet.png`). `Appearance.hat` opcional; el servidor solo deja llevar gorros que tienes (`inv.hat_<id>`).
- **Hat Shop** (antes Warehouse): vende solo la gorra negra ($150). **PK Rewards** (antes Storage): máscara de gas roja con 50.000 knockouts y Void reaper con 100.000; se reclaman allí (servidor valida kills y cercanía).
- **Mapas guardados**: `graftNewShops()` (`shared/src/upgrade.ts`) copia del mapa generado las tiendas nuevas (edificio, puerta, sala, suelo, objetos, carteles) al mapa guardado en `server/data` al arrancar. Sin esto la producción no tendría las tiendas nuevas.
- **Perfil**: avatar andando solo hacia abajo, insignia online, **estado** editable (máx. 60, filtrado, se guarda en `users.status`), stats, gorro puesto, botón ✕ grande y "Close". Editor: cara / ropa (propia) / gorro (propio o ninguno).
- **Login automático**: si hay token guardado entra directo al juego (pantalla "Entering the city…"). Si el token caduca, el servidor manda `auth` y vuelve al login. Móvil → app **Log out** (con confirmación).
- **Pantalla de inicio** nueva: logo, lema, 4 características, contador de jugadores online, pestañas Log in / New account (el creador de personaje solo en New account), Enter envía.
- **Casas**: visitar la casa de un amigo (My home → Visit; el servidor exige amistad aceptada, admin puede todas). Muebles con precio por categoría ($25–$90); quitar devuelve el 50 %.
- Probado: tsc, 57 pruebas (nuevas: gorros, PK, estado, injerto de tiendas, precios y visitas), build, navegador 844×390 y 1280×800: registro, recarga = entra solo, comprar gorra y verla en 4 direcciones, PK Rewards bloqueado, perfil, estado, editor, cerrar, Log out.
- NO probado: iPhone real, PostgreSQL (columna `status`), reclamar los gorros PK desde la interfaz (solo en pruebas del servidor), visitar desde la interfaz (solo servidor).

## Casa con exterior, fighters (NPC), armas automáticas y panel admin nuevo (dic 2026)
- **Salir de la casa**: el cliente aplicaba los cambios de mapa con la guarda de tiles protegidos y dejaba bloqueada la puerta; ahora se aplican con `new Set()` y la puerta interior se ensanchó. Móvil → My home → **Leave home** te lleva a la ciudad. Botón PROFILE del HUD quitado (el perfil está en el móvil → **My profile**).
- **Casas v2**: cada casa tiene **jardín** (28×20, `yardRect`) con edificio exterior (6 modelos con fachada real, árboles, farolas, camino, buzón, valla) y suelo interior siempre de madera (`fl_oak`). Elegir casa = elegir modelo exterior + 7 modelos de paredes interiores (tarjetas con dibujo). Puertas: `home_exit_N` (dentro→jardín), `home_door_N` (jardín→dentro), `home_gate_N` (jardín→ciudad). Nuevas ops de mapa `bld+`/`bld-` (solo ids `home_…`). `ensureHousing` repara mapas guardados. Mapa 623×127.
- **Armas**: dibujadas ×1,9; `auto: true` en láser, SMG y rifle (mantener pulsado el botón de ataque dispara a ráfagas; la tienda muestra "AUTO").
- **Fighters (NPC de pelea)**: `shared/src/mobs.ts` + `server/src/mobs.ts`. Thug / Enforcer / Big Tony (jefe) en 5 campamentos (Industrial Zone, Eastside, Skatepark, Nightlife, Harbor Front). Simulados en el servidor a 10 Hz: persiguen, golpean cada 0,9 s, vuelven a su sitio y reaparecen a los 25 s. Matar paga dinero y suma **NPC KILLS** (perfil, guardado en `users.npc_kills`). No se pegan en zonas seguras ni en casas.
- **Admin nuevo (móvil)**: pantalla completa con carril de pestañas (Powers, Travel, Players, Fights, City), fichas grandes táctiles, buscador de jugadores, ocultan los botones táctiles del juego. Comandos nuevos validados en el servidor: `/mobs [clear|respawn]`, `/mob thug|enforcer|boss [n]`, `/npckills n`, `/setmoney n`, `/heal [nombre]`, `/revive [nombre]`, `/bringall`.
- Probado: tsc cliente y servidor, 60 pruebas (nuevas: fighters, recompensa, npcKills en perfil, comandos admin y permisos), build, navegador 844×390: panel admin (5 pestañas), fighters visibles con barra de vida, el SMG dispara, recibir daño de un fighter, "Leave home" y yard/exterior (pruebas anteriores).
- NO probado: iPhone real, PostgreSQL (columnas `status`, `npc_kills`), mantener pulsado en pantalla táctil real (solo teclado), jefe Big Tony en combate, "My profile" del móvil.
- Pendiente: pintura/llantas y carreras de coches; sprites reales de coches (ver más abajo).

## Coches conducibles (dic 2026)
- **Concesionario**: el antiguo Bait Shop del puerto es ahora el **Car Dealership** (`kind: "cars"`, vendedor Dante). `graftNewShops` ahora también reemplaza una tienda cuyo `kind` cambió (si no, los mapas guardados en producción conservarían el Bait Shop). 6 modelos (`shared/src/vehicles.ts`): City Hatch $1.500, Family Sedan $4.000, Work Pickup $7.500, Street Sport $15.000, Night Muscle $25.000, Neon Super $60.000; velocidad 280–540 px/s (andar 120, correr 200) y vida 120–280.
- **Garaje** = inventario (`inv.car_<id>`). Móvil → **Garage**: "Take out" saca el coche a la calle junto a ti (solo en la calle, no en casas ni tiendas); "Park it" lo guarda. Un coche activo por dueño. Botón mano cerca = subir/bajar. Solo el dueño conduce; otra persona se sienta de **copiloto**; los demás ven el coche y a quien lo lleva (los personajes dentro se ocultan).
- **Servidor** (`server/src/cars.ts`, `CarWorld`): valida compra (cerca del concesionario y dinero), asientos, movimiento del conductor con la velocidad del modelo (mismo `validateMove`, colisiones del mundo), pasajero pegado al coche, y mientras conduces solo se aceptan `move`, chat y `car` (no puertas, tiendas, ataques). **Atropello**: a ≥150 px/s daña a jugadores (no en zonas seguras ni con dios) y a fighters NPC (el conductor cobra recompensa/npcKills); cada impacto resta vida al coche; a 0 se destruye y vuelve al garaje. Morir o desconectar te saca del coche. Admin: `/givecar <modelo>`.
- **Cliente**: `CarLayer` (coche con ruedas que giran, nombre del conductor, barra de vida al dañarse), `CarArt` (recolorea el sprite del tráfico por modelo), tienda con tarjetas (dibujo, barras de velocidad y dureza), app Garage.
- Probado: tsc, 63 pruebas (nuevas: compra solo en concesionario, sacar/subir/copiloto/aparcar, atropello, bloqueo de acciones al conducir), build, navegador 844×390: comprar, sacar, subir con E, conducir (882 px en 2 s frente a ~400 corriendo), bajar.
- NO probado: iPhone real con joystick, atropello en el navegador (solo en pruebas del servidor), copiloto con dos clientes reales, coche destruido, PostgreSQL. Los coches solo se ven de lado (izquierda/derecha) hasta tener los sprites de `ASSET_PROMPTS.md` §20.

## Armería nueva + mapa más grande: Southside (dic 2026)
- **8 armas nuevas** (de las imágenes que subió la dueña, `raw/armory_[a-d].jpg`; `tools/build_armory_weapons.py` recorta una vista lateral hacia la derecha de cada una, quita el fondo ajedrezado por color y la añade a `weapons.json` + icono): Tactical SMG $2.200, Black carbine $2.600, Timber pump $1.800, Battle rifle $3.400, Drum shotgun $4.200, Hunter rifle $4.800 (72 daño, 760 de alcance, lenta), Plasma rifle $5.500, Neon launcher $9.000 (95 daño, 4 balas). Automáticas: tactical, carbine, battle, drum, plasma. Nombres originales, sin marcas. `WeaponDef.shop: "armory"`.
- **Armory** (`kind: "armory"`, vendedor Ghost) en el mapa nuevo; el servidor solo vende estas armas allí y las de antes solo en la Gun Shop.
- **Mapa más grande**: nuevo distrito **Southside** al otro lado del mar (filas 87-126 de las columnas de la ciudad, antes vacías), unido por un **puente de madera** desde el final del muelle del puerto. Zonas: Armory Row (zona segura, junto al puente), Southside Market, Docklands (fighters duros + jefe), Scrapyard (fighters), South Park. Dos campamentos de fighters nuevos. `MAP_H = 127` (no cambia el tamaño del mapa guardado, que ya medía 127 por las casas).
- **Mapas guardados en producción**: `graftDistrict()` (shared/src/upgrade.ts, llamado en `server/src/index.ts` antes de `graftNewShops`) copia el distrito entero (tiles, objetos, edificios, puertas, interiores, zonas, tienda) a un mapa guardado que no lo tiene. Idempotente. `SOUTH_FROM_ROW`/`CITY_COLS` deben coincidir con city.ts (hay prueba).
- Probado: tsc, 67 pruebas (nuevas: constantes, injerto en un mapa "viejo", ruta a pie por el puente, compra en Armory/Gun Shop), build, navegador: el servidor de desarrollo con mapa guardado antiguo recibió Southside; vi Armory Row, Docklands con fighters, la tienda con iconos, la plasma en mano y caminé por el puente (tile 82 → 91).
- NO probado: iPhone real, equilibrio de las armas nuevas, el minimapa no muestra Southside (sigue mostrando solo la ciudad original), los sprites son una sola vista (como las armas anteriores), disparar cada arma nueva en pantalla (solo en mano), la zona Scrapyard/Docklands con muchos jugadores.

## Asaltos de bandas (evento automático) (dic 2026)
- Cada 6-11 min (el primero a los 3 min), con alguien conectado, una banda (4 matones, 2 enforcers y un jefe) toma un distrito con fighters. Aviso global con el nombre de la zona; durante 4 min cada baja paga **x3**; si los derrotas todos, aviso de victoria; si no, se van. Los asaltantes no reaparecen. Solo uno a la vez. Admin: `/raid [zona]` o ficha "Start gang raid" en Fights.
- Minimapa: ya cubría Southside (usa toda la altura del mapa); añadido el icono del Armory.
- Probado: tsc, 68 pruebas (nueva: asalto, x3, fin y no reaparecer). NO probado: el asalto en el navegador, el equilibrio (dificultad/recompensa), muchos jugadores a la vez.

## Armería con arte propio (dic 2026)
- Tres hojas del usuario (`raw/armory_floors.png`, `armory_inner.png`, `armory_outer.png`) cortadas con `tools/import_armory.py` (idempotente): 9 suelos `fl_arm_*`, paredes `wall_in_armbrick_t/b`, ~66 objetos `arm_*` (mostrador, vitrinas, racks, taquillas, dianas, sacos de arena, furgón blindado, farolas…), piezas de fachada (`door_armory`, `window_barred*`, `roof_armory`, `wall_armory_dark_brick`) y 6 suelos de calle `arm_*`.
- `city.ts`: nuevo `InteriorKind` "armory" (suelo de madera, mostrador, tienda en `armory: [..., 6.5, 6.6]`) y calle "Armory Row" decorada (sacos, valla, garita, furgón…).
- `refreshArmory` (shared/src/upgrade.ts, llamada en `server/src/index.ts`): mapas guardados con la Armería simple se actualizan solos (se detecta por la puerta); sobrescribe edits de admin en ese bloque.
- Probado: `tsc`, `npm test` (75 ok), build, Playwright (calle + interior, sin errores de consola). NO probado: iPhone real, un mapa guardado en producción con PostgreSQL, piezas sin usar (cartel `sign_armory`, `neon_armory`, `awning_armory`, `garage_armory`, tejado con cámaras) quedan registradas pero sin colocar.

## Coches nuevos, ruedas que giran y sonidos (dic 2026)
- La hoja de 10 coches del usuario (`raw/cars_sheet.png`: taxi, patrulla, ambulancia, furgoneta, pickup, jeep, descapotable, hot rod, blindado, moto; 4 direcciones; 6 llantas) se corta con `tools/import_cars.py` → `client/public/assets/cars/*.png` + `cars.json` (tamaños y centros de rueda de las vistas laterales; dos coches y la moto están medidos a mano en `FIX`).
- `shared/src/vehicles.ts`: 10 modelos a la venta (`CARS_FOR_SALE`) con `art`, `rim` (llanta) y `engine` (voz del motor). Los 6 modelos antiguos (hatch, sedan, sport, muscle, super; pickup se reutiliza) siguen existiendo con `legacy: true` para quien ya los tenga, pero ya no se venden.
- `CarLayer`: sprite según hacia dónde va (este/sur/oeste/norte) y llantas giratorias encima de las ruedas pintadas en las vistas laterales (giran con la distancia recorrida). `CarArt` ahora solo dibuja la imagen en tienda/garaje.
- Sonido (`GameAudio`, todo sintetizado, sin archivos): motor por coche (tono según velocidad con marchas, grave/áspero según modelo; el tuyo y el coche en movimiento más cercano), puerta, choque; armas con sonido propio por arma, recarga (cargador/cerrojo), clic de cargador vacío. La cadencia real la marca el `cooldown` del servidor; la tienda muestra ahora `RoF xxx rpm`, recarga y semiauto/AUTO (`weaponLine`).
- Probado: tsc, `npm test` (77 ok), build, Playwright: los 10 coches salen del garaje, conduje el hot rod en 4 direcciones con llantas doradas girando, `AudioContext` en "running" con motor activo y sin errores de consola. NO probado: cómo SUENA (no tengo oídos aquí; los tonos son ajustables en `GameAudio`/`engine`), iPhone real, ruedas girando en vistas de frente/atrás (no se giran, van pintadas), dos jugadores viendo el coche del otro, el "freeze" de armas (no sé qué significaba, ver mensaje).

## Bandas: horas de base y distritos, policía, misiones nuevas (dic 2026)
- **Horas de base por gang:** `server/src/turf.ts` (`TurfWorld`) suma cada segundo el tiempo que cada gang tiene la Base Industrial (`baseMs`) y sus distritos (`turfMs`); se guarda en un almacén clave-valor nuevo (`Store.loadKv/saveKv`; tabla `kv` en PostgreSQL, campo `kv` en el JSON de desarrollo) y sobrevive a reinicios (cuenta solo mientras el servidor está encendido). Se muestra en el teléfono: pestaña Rankings (arriba) y pestaña Gang & base (abajo), y en el cartel de la base (`INDUSTRIAL BASE • [TAG] • 3h 12m`).
- **Distritos conquistables:** 4 banderas (Eastside, Skatepark, Nightlife, Harbor Front; `shared/src/turf.ts`). Un solo gang en la bandera 20 s la toma; contested = no avanza. Cada minuto el gang dueño cobra $40 por distrito a cada miembro conectado con cuenta. Se borran los datos de gangs eliminados.
- **Policía / wanted:** matar o atropellar a un jugador, o atacar policías da estrellas (máx. 5); salen 2 policías por estrella (NPC `cop`, solo te persiguen a ti) y no entran en zonas seguras. Las estrellas bajan 1 cada 75 s sin delitos. Si caes estando buscado: multa (10 % + 20/estrella, máx. $500) y se borra el historial. Cartel `WANTED ★★★` en pantalla.
- **Misiones diarias nuevas:** Street fighter (5 NPC), Raid breaker (3 raiders), Wheelman (conducir ~12 000 px); Gang territory también cuenta los distritos.
- Tests: 83 ok. Probado en navegador: se ven las banderas y llegan al cliente. NO probado: cartel WANTED en pantalla (solo en test de servidor), tabla de horas con datos reales, ver policías en el cliente (el cuerpo de policía se escoge si existe en `characters.json`, si no uno al azar), PostgreSQL real, iPhone.

## Carreras, mercado de jugadores, logros y lluvia (dic 2026)
- **Carrera callejera** (`server/src/race.ts`, constantes en `shared/src/vehicles.ts`): cada 8–14 min (o `/race`, o el botón "Open street race" del panel admin) se abre una carrera en el spawn durante 1 min; los conductores que entran en el anillo pagan $100 y compiten por 5 checkpoints (Eastside, Harbor Front, Nightlife, Skatepark, meta). El servidor valida cada checkpoint (posición + ir al volante, en orden). Premio: bote + $300 si hay 2+ corredores; solo = no hay premio extra. Cliente: anillo/checkpoint y cartel de estado.
- **Mercado** (`server/src/market.ts`, teléfono > Market): solo cuentas registradas; armas (no puños/cuchillo) y coches aparcados; el objeto queda en depósito, comisión 5 %, máx. 5 ofertas, precio $10–$1.000.000; si el vendedor está desconectado el dinero queda como crédito y se cobra al entrar. Persistido en `kv` ("market").
- **Logros** (`shared/src/achievements.ts`): 11 insignias calculadas en el perfil desde kills/NPC kills/muertes/tiempo (nadie puede darse una).
- **Lluvia compartida:** el cielo llueve en tramos de 5 min elegidos con el reloj del servidor (≈28 %): gotas, tono más oscuro y ruido de lluvia. No llueve dentro de edificios; se apaga con el ajuste "night".
- Tests: 86 ok. Probado en navegador: anillo de carrera + cartel (admin), pestaña Market (vacía), insignias grises en perfil de invitado, lluvia. NO probado: carrera con 2 personas reales, comprar/vender en el navegador, PostgreSQL (tabla `kv`), cómo suena la lluvia, iPhone.
- **Pendiente de la lista:** personalizar coches (pintura/tuning), mejoras de armas (miras/silenciador), radio en coches, prompts de sprites del resto de interiores, anti-trampas extra.

## Cabezas nuevas, ropa al reconectar y perfil (dic 2026)
- **12 cabezas nuevas** (`raw/heads_*.png` → `client/public/assets/characters/head_*.png`, `python3 tools/process_characters.py raw client/public/assets/characters`): long_straight, bald_goatee, bald_clean, bald_scar_beard, wavy_beard, afro_hoops, copper_waves, buzz_stubble, buzz_beard, blonde_braids, black_curls, curly_fade. 3 hojas traen una 5.ª columna extra (`HEAD_COLS5`, se ignora). `clean_cell` descarta ahora tiras finas del recuadro vecino. Las 5 cabezas viejas no cambiaron.
- **Venta:** las 5 originales son gratis (`FREE_HEADS`); las nuevas cuestan $250 (`HEAD_PRICE`) en la tienda de ropa, una sola vez (inventario `head_<id>`). El servidor valida: el editor gratis del perfil solo deja cabezas/ropa que tienes; la tienda cobra ropa + cabeza juntas. Al entrar, si llevas una cabeza que no tienes vuelve a la normal.
- **Bug de reconectar/perfil:** el servidor siempre guardó y restauró la ropa, pero el cliente nunca aplicaba el `look` del `welcome` y dibujaba el del login local (de ahí que el perfil/personaje mostrara otra ropa). `applySelf` ahora aplica el look guardado al personaje, a `session.look` y al perfil.
- Tests: 87 ok (nuevo: compra de cabeza). Probado en navegador: registrar con body teal_bomber/head braids, borrar el look local, reentrar con token → el personaje sale con teal_bomber/braids; hojas de las 12 cabezas revisadas a ojo. NO probado: iPhone real, PostgreSQL, comprar la cabeza desde la tienda en el navegador (solo en test de servidor), calidad de cada expresión una por una.

## Armas más nítidas, "plantarse" al disparar, noticias y racha diaria (dic 2026)
- **Armas con más calidad:** `tools/build_weapon_parts.py` y `build_armory_weapons.py` cortan ahora las armas a 1.9× píxeles (`HI`) y el juego las dibuja a escala 1 (`"sc": 1` en `weapons.json`; antes se agrandaban sprites de 14 px, de ahí lo borroso). Mismo tamaño en el mundo, mucho más detalle. `Held.ts` usa `meta.sc`. Para rehacerlas: `python3 tools/build_weapon_parts.py raw client/public/assets/weapons && python3 tools/build_armory_weapons.py raw client/public/assets/weapons` (en ese orden).
- **"Freeze" / plantarse (`ROOT_MS` en `shared/src/weapons.ts`):** tras cada disparo o golpe no puedes caminar durante `rootMs(arma)` (pistola 260 ms, escopeta 520, hunter 650, lanzagranadas 700; las automáticas ~100-200 ms, así que no se puede correr y disparar), pero sí girar. Lo exige el servidor (`Player.rootUntil` en `onMove`, con 120 ms de margen por lag) y el cliente lo aplica antes para no dar tirones. La línea de stats de las tiendas muestra "plants 0.26s".
- **Noticias:** `shared/src/news.ts` (`NEWS`, el más nuevo arriba; poner id nuevo = se vuelve a abrir una vez a cada jugador). Teléfono > News (con "NEW" si no la ha visto). **Cada actualización visible: añadir una entrada arriba.**
- **Racha diaria:** `/daily` da $75 el día 1 y +$25 por día seguido hasta $225 el día 7; si falta un día vuelve al día 1 (`inv.daily_streak`).
- Tests: 89 ok (plantado y racha). Probado en navegador: armas pistola/smg/escopeta/rifle/hunter/revólver en pantalla (nítidas), disparo de escopeta frena el avance unos 350-500 ms, ventana de noticias sale sola una vez. NO probado: iPhone real (¿se siente bien el tiempo de parada con el joystick?), melee en pantalla, armas del Armory restantes una a una, ajuste fino de los tiempos.
- **Sistemas pendientes de la lista:** pintura/tuning de coches, mejoras de armas (miras/silenciador), radio en coches, anti-trampas extra.

## Controles de combate y accesos rápidos (3 dic 2026)
- Interfaz durante la partida: controles grandes translúcidos abajo, chat/amigos/mapa arriba a la izquierda; minimapa compacto y dos accesos de armas a la derecha (en fila en móvil horizontal).
- El círculo derecho permite pulsar/arrastrar para atacar al norte/sur/este/oeste independientemente del movimiento; en el centro conserva la orientación. El icono central muestra el arma equipada. Automáticas mantienen el disparo según la cadencia existente.
- `WeaponDock`: dos accesos, selección desde armas poseídas mediante los puntos, iconos existentes, selección persistida localmente y revisada contra inventario al reconectar. Equipar y recargar siguen pasando por el servidor. Muestra munición y botón de recarga para armas de fuego.
- El mensaje `attack` admite `dir` opcional (compatible con clientes anteriores). Servidor valida las cuatro direcciones antes de atacar y conserva sus validaciones de daño, cadencia, munición y zonas seguras. Evita disparar en la orientación anterior cuando todavía no llegó el siguiente paquete de movimiento.
- Al abrir un menú, perder foco o salir de la pestaña se liberan joystick, pulsaciones y ataque táctil. Enter abre el chat completo, también en móvil.
- Verificación: typecheck cliente/servidor, 97 tests pasados y 1 PostgreSQL omitido sin configuración; build de producción correcto. Pruebas nuevas: cuatro direcciones sin paquete de movimiento previo, dirección malformada, cadencia al cambiar de dirección y conversión del gesto a eje cardinal.
- NO probado: navegador ni iPhone real. La previsualización gestionada no arrancó: el proceso `tsx` fue rechazado al crear su socket IPC (`EPERM`). Pendiente revisar visualmente en dispositivo real y probar dos dedos, teclado iOS, recarga y cambio de arma durante combate.

## Perfil y móvil a pantalla completa (3 dic 2026)
- Perfil translúcido sobre la ciudad, nombre arriba, personaje animado grande a la derecha y datos a la izquierda; cuatro páginas: Información, Estadísticas, Logros, Estado. Botones inferiores Atrás, Logros, Ocultar/Mostrar botones y Editar (en perfiles ajenos: añadir amigo/mensaje).
- Datos reales del servidor: horas/minutos, conexión, cuenta, pandilla, fecha de alta, salud y arma equipada; dinero solo en el perfil propio. No se inventan contadores de modos que Urban City no implementa ni datos personales de relación/idioma.
- Acceso al inventario desde el perfil propio; mantiene edición de aspecto, permisos de propiedad y estado. Ocultar botones afecta al HUD detrás del perfil y se restablece al cerrarlo.
- Móvil a pantalla completa: 18 accesos con iconos propios existentes, cuadrícula 6 × 3 en horizontal y adaptable a pantallas estrechas. Cuenta, Noticias, Mercado, Recompensa, Inventario, Guía, Vivienda, Configuración, Amigos, Pandillas, Récords, Mensajes, Mapa, Acerca de, Mi perfil, Garaje, Misiones, Ciudadanos. Sin botones de funciones inexistentes. Al pulsar el móvil siempre abre el inicio; Atrás vuelve al inicio desde las aplicaciones.
- CI: comprobación de tipos, pruebas de servidor, build y prueba Chromium de móvil horizontal/escritorio; capturas en el artefacto profile-phone-screenshots. Prueba de servidor adicional: dinero propio y ausencia de cartera ajena en el perfil.
- El ejecutor local no estaba disponible en esta continuación; validación y capturas se ejecutan mediante GitHub Actions. NO se ha probado en iPhone físico.

## Identidad Urban Field, Safari y arsenal especial (3 dic 2026)
- `urban.css` centraliza una interfaz propia de terminal urbano (pizarra/verde agua), sustituyendo los marcos dorados, grandes controles circulares y cuadrícula a pantalla completa anterior. Barra superior compacta, mapa plegado por defecto, móvil CIUDAD, dos ranuras estables abajo, movimiento/ataque más pequeños y acción USAR. Correr sigue funcionando al empujar el joystick hasta el borde.
- `viewport.ts`: usa `visualViewport.width/height` y las zonas seguras; actualiza HUD/canvas al cambiar las barras de Safari y evita reajustar el mundo mientras se escribe. Modo compacto cuando el área visible tiene menos de 340 px de alto. Admin/editor flotantes ocultos; Administración se abre desde Cuenta y conserva los permisos del servidor.
- Perfil con pestañas Ficha/Combate/Logros/Estado; menú Central con tarjetas en tres columnas y desplazamiento dentro del panel. Tiendas y ventanas con la misma identidad. El inventario propio y los datos del perfil se conservan.
- Dos hojas del usuario en `raw/special_weapons.jpg` y `raw/special_projectiles.jpg`; `tools/import_special_weapons.py` extrae sprites con alfa real, elimina el damero, produce cuatro direcciones, iconos, proyectiles, impactos y munición. No se inventa arte nuevo. Las vistas laterales oeste son espejo del este; en el lanzagranadas la segunda vista vertical se deriva del frente suministrado.
- Cinco armas en Armory: BRASA F-40 (fuego corto, 3 partículas por unidad), VÍBORA A-12 (ácido, proyectil lento), ARCO T-24 (eléctrica, rápida), MGL-6 (granada con parábola y explosión de área) y CERO K-20 (hielo). Colores, impactos, cadencias, cargadores y sonidos propios. Cada arma consume su cargador y recarga con el sistema existente (sin reservas comprables separadas). Hielo/ácido no aplican estados de congelación/veneno: los números de daño son los del catálogo.
- Nombres convencionales inspirados en modelos/clases: UC-9, R-357, MP-9, M4-C, M870, SP-12, DMR-762, LR-308, etc.; identificadores antiguos intactos para no perder posesiones guardadas.
- Audio sintetizado original: fuego, ácido, arco eléctrico, granada y hielo, recargas de depósito/células, explosión; desbloqueo `touchend` para Safari. No son grabaciones de armas reales.
- Pruebas locales: typecheck y build correctos; 117 pruebas pasadas, 1 PostgreSQL omitida sin configuración. Casos nuevos de sprites, recarga, consumo/cadencia, proyectiles, explosión, compra remota y zonas seguras. Revisión visual de la hoja de recortes.
- Prueba de navegador en CI: WebKit a 844×270, 568×250 y 844×390; Chromium escritorio; comprueba límites y solapes de los controles, menú/perfil, acceso admin, cambio de armas, cuatro direcciones, disparos reales del servidor y Web Audio activo. Capturas en profile-phone-screenshots. Verificado en GitHub Actions (PR #14): WebKit y Chromium correctos, 18 capturas revisadas. Personaje y equipo caben sobre el pie del perfil; estado, controles y armas no se solapan. Corregidos el relleno de vida, la carga inmediata del avatar y la ranura del arma equipada al reconectar. Importador de recursos comprobado idempotente. NO probado en iPhone físico ni escuchado subjetivamente el audio.

## Nivel y habilidades, botón ADMIN de vuelta (dic 2026)
- **Nivel/XP/habilidades** (`shared/src/skills.ts`, todo en `inv.xp` e `inv.sk_<id>`, así se guarda con la cuenta y llega con cada `wallet`): nivel = 1 + XP (total para nivel L = 60·(L−1)², máx. 30), un punto por nivel, 3 habilidades hasta 10: **Puntería** (+3 % daño de armas de fuego, −5 % tiempo plantado), **Dureza** (−2,5 % daño recibido de jugadores, mobs y policía), **Velocidad** (+2 % a pie). El servidor da el XP (`Game.addXp`): matar jugador 40, NPC ≈ recompensa/3, contrato 60, carrera ganada 120, entrega 15, basura 10, daily 10, conducir 5 cada 1500 px. Gastar punto: mensaje `skill` (validado). Daño: `Game.dmgTo`. Teléfono > "Nivel N" (pestaña `skills`); el perfil muestra el nivel. Comando admin `/xp n` para probar.
- **Botón ADMIN:** la interfaz nueva (`urban.css`) lo ocultaba (`display:none !important`) y dejaba las herramientas dentro de Cuenta > Administración. Ahora el botón vuelve, arriba al centro, solo para admins (Cuenta > Administración sigue). Si NO te aparece en producción, tu cuenta no es admin en la base de datos: ver abajo.
- **`ADMIN_USERS`:** variable opcional del servidor (`/etc/urbancity/server.env`): `ADMIN_USERS=tunombre,otro` hace admin a esos nombres al entrar, sin tocar la base de datos (no es un secreto, solo nombres). Alternativa: `UPDATE users SET role='admin' WHERE lower(name)='tunombre';`.
- Tests: 118 ok (nuevo: niveles/habilidades). Probado en navegador: pestaña de habilidades, `/xp 300` → nivel 3, gastar 2 puntos. NO probado: iPhone, PostgreSQL, el efecto real de cada habilidad en un combate, balance de XP.

## Sonidos reales (dic 2026)
- **Generados con ElevenLabs** (API de efectos de sonido, la clave la pone el proxy de la sesión; NO está en el repo): `python3 tools/make_sfx.py [nombre...]` crea los 40 mp3 de `client/public/assets/sfx/` (≈0,7 MB): un disparo por arma (19), recarga (2), cargador vacío, explosión, golpes (puño/hoja/contundente), impacto en cuerpo, puerta/choque/claxon/derrape/arranque de coche, 4 bucles de motor (ralentí, revoluciones, moto, camión), sirena, caja registradora, level up y pasos. Cada sonido se recorta, se normaliza a −1 dB y se rechaza si sale casi mudo (6 salieron mudos y se regeneraron con otro prompt). Para cambiar uno: editar `PROMPTS` y volver a ejecutar con su nombre.
- **`client/src/audio/GameAudio.ts`:** `bank` carga y decodifica las muestras al desbloquear el audio; `play(nombre, volumen, tono)` las reproduce y, si falta alguna, el sonido sintetizado de antes sigue funcionando. Motores: dos bucles (ralentí + revoluciones) mezclados por velocidad con el tono siguiendo la marcha (`sampleEngine`); moto (f≥140) y camión (f≤60) usan su propio bucle. Sirena al subir las estrellas de policía; jingle al subir de nivel; caja al cobrar.
- Probado: los 40 archivos cargan y decodifican en el navegador (Chromium), y disparo, melee, recarga, vacío, explosión y motor reproducen la muestra (no la síntesis). NO probado: **cómo suenan de verdad** (no puedo oírlos), volumen relativo entre armas, que el bucle de motor no haga "clic" al repetir, iPhone/Safari (decodificación mp3 y desbloqueo de audio), disparos a gran velocidad (smg con muestra de 0,4 s).

## Zona de combate y nadar (dic 2026)
- **Zona de combate** (`shared/src/combat.ts`, `ensureCombatZone`): región amurallada de 72×56 casillas al este del mapa (el mapa pasa de 623 a 698 de ancho). Los matones (12 thug, 6 enforcer, 2 boss; `MOB_CAMPS` ahora solo tiene `Combat Zone`) ya **no salen en la ciudad**; las incursiones (`/raid`, evento) también ocurren allí. Entrada: puerta `combat_in` ("Enter the Combat Zone") en la acera sur del camino de la Industrial Zone (casilla 18,31); dentro hay una zona segura ("Combat Zone Gate", 10×10) y la puerta de vuelta `combat_out`. Es determinista e idempotente: se aplica al mapa generado (`npm run map`) y al guardado por admins (`server/src/index.ts`, antes de los `graft*`), así que en producción se añade sola al arrancar (log "map grew: Combat Zone added"). La policía sigue persiguiendo allí.
- **Nadar:** el agua (`water1/2/deep`, no la espuma `water_shore`) ya no es sólida: `CollisionWorld.isWater`. Nadas a `SWIM_SPEED`=0,55 (el servidor lo exige en `onMove`), sin correr, sin atacar/disparar, y los coches (conductor), los matones y los policías no entran. Efecto visual: charco con ondas en `Character.setSwimming`. Escapar de la policía nadando funciona (no te siguen al agua).
- Tests: 120 ok (nadar y zona de combate; el test del editor ya no espera que el agua sea sólida). Probado en navegador: cruzar nadando el mar, entrar por la puerta de la ciudad, zona segura, matones y caminos dentro. NO probado: iPhone, PostgreSQL, dos jugadores en la zona, balance (¿12 thugs + 2 bosses es mucho?), que el mapa de producción (con ediciones de admin) tome bien la región (solo probado con el mapa viejo de pruebas).

## Voces de la ciudad (dic 2026)
- 13 frases en español generadas con ElevenLabs (texto a voz, modelo `eleven_multilingual_v2`; `tools/make_sfx.py`, bloque `VOICES`: Sarah = central de policía, Adam = agente, Daniel = locutor de la ciudad). Archivos `client/public/assets/sfx/voice_*.mp3`.
- `GameAudio.voice(nombre, radio)`: una voz a la vez; con `radio` pasa por filtro de walkie (paso de banda + saturación + chasquidos). Disparadores en `WorldScene`: al subir estrellas de búsqueda (`wanted_1..5`, por radio, junto a la sirena), al perder la búsqueda (`wanted_clear`), un policía a <260 px grita (`cop_1..4`, cada ≥9 s), carrera abierta/ganada y asalto de banda (a partir del texto del aviso del servidor).
- Probado: los 13 archivos cargan; todos los disparadores llaman a la voz correcta con mensajes simulados; la regla de "una voz a la vez" funciona. NO probado: cómo suenan (acento, naturalidad, filtro de radio), iPhone. Para cambiar una frase: editar `VOICES` y `python3 tools/make_sfx.py voice_xxx`.

## Bases con caja fuerte (4 dic 2026)
- Cinco bases interiores: Industrial Zone, Eastside (acceso desde Gang HQ), Skatepark, Nightlife y Harbor Front. Nuevos puestos compactos donde hay espacio; habitaciones de asalto con cobertura lateral, pasillo central, entrada y salida al distrito. Se reutilizan los sprites originales de caja fuerte, armeros, cajas, paredes y suelos. Mapa 721×127; `ensureSafehouses` también actualiza mapas guardados sin sustituir tiendas ni viviendas.
- Conquista autoritativa por impactos: caja de 50 HP, cada ataque válido quita exactamente 1; todos los perdigones de un disparo comparten deduplicación. Espadas en cuatro direcciones, balas y explosiones respetan alcance, paredes, cadencia, munición, vida y pertenencia a pandilla. El último golpe cambia el dueño y restaura 50 HP; fuego aliado no daña la caja. Ocupar un punto ya no captura.
- Se mantienen dueños anteriores, horas acumuladas y renta de los cuatro distritos. Vida parcial y propietarios se guardan. Etiqueta de dueño, barra HP y aviso de conquista en directo; indicación −1 y sonido de impacto cerca de la caja. Las cinco entradas aparecen como destinos GPS del móvil.
- Pruebas locales: typecheck, build y 137 tests correctos; PostgreSQL omitido por falta de base de pruebas. Regeneración de ambos mapas mediante `node --import tsx tools/gen-map.ts` (equivale a `npm run map`, evitando la restricción IPC del entorno). Nuevos tests de conquista, armas, paredes, cuatro direcciones, persistencia y accesos a pie.
- `tools/smoke-bases.mjs` comprueba entradas/salidas de las cinco bases, dibujo de HP y conquista mediante espada y pistola contra servidor real en WebKit (844×390 y 844×270) y Chromium. CI ejecuta este recorrido y guarda capturas junto al recorrido de perfil/móvil. No equivale a probar en un iPhone físico ni combate multitudinario.


## Admin, Manager, casas, idiomas, botones (6 dic 2026)
**Qué se hizo**
- **Caras "flotando"**: en el navegador las 17 caras salen bien pegadas al cuerpo en las 4 direcciones (probado con Playwright). Lo más probable en el iPhone era caché viejo (el servidor no mandaba cabeceras: una hoja de caras vieja con un `characters.json` nuevo). Ahora todo lo estático lleva `Cache-Control: no-cache` + ETag, así que el móvil siempre revalida.
- **Quitado** el aviso "Get out of the car" (se sigue saliendo con USAR) y el texto de la carrera en pantalla (`#racehud` y las etiquetas sobre los aros; los aros se quedan).
- **Bases**: las 5 bases de Codex ya existen (`shared/src/safehouses.ts`). Para el arte propio de cada nave/edificio: prompt nuevo en `ASSET_PROMPTS.md` §22.
- **Plantarse (freeze)**: `plantFactor` (shared/weapons.ts): armas rápidas (≤150 ms de enraizamiento: puños, cuchillo, subfusiles...) solo frenan al 40 %; las pesadas siguen plantando del todo. Tolerancia de lag del servidor de 120 a 200 ms. Cliente y servidor usan la misma regla.
- **Admin** (todo validado en el servidor, panel con pestañas nuevas Bases / Events / Server): `/set <jugador> kills|deaths|npckills|money|xp|hp|stars <n>`, `/turf list|owner <TAG> <zona>|free <zona>|hours <TAG> base|turf <h>|hp <n> <zona>|reset`, `/mute`, `/unmute`, `/freeze`, `/unfreeze`, `/ban` (en memoria, hasta reiniciar) `/unban`, `/giveweapon [jugador] <arma|all>`, `/givecar <modelo> [jugador]`, `/title [jugador] manager|off`, `/stats`, `/event open <título>|pull|prize <jugador> <$>|close`.
- **Perfil**: `PlayerProfile.admin` y `.title`. ADMIN en rojo y MANAGER en dorado. El título Manager lo da un admin (botón "Poner Manager" en Admin > Powers, o `/title manager`); se guarda en `inv.title_manager`.
- **Casa de Admins y Casa de Eventos** (`shared/src/halls.ts`, `ensureHalls`): edificios cerca de la plaza con interior en el este del mapa; son zonas seguras. La puerta de la Casa de Admins lleva `admin: true` y `onDoor` la rechaza en el servidor para quien no sea admin. La Casa de Eventos está abierta a todos; `/event pull` lleva a todos dentro. Mapas guardados por admins se actualizan solos al arrancar.
- **Idiomas** (`client/src/i18n.ts`): es / en / pt / fr. Un traductor recorre el texto de la página y sustituye las frases conocidas (tabla `ROWS`); lo que no esté en la tabla se queda como estaba. Selector en Configuración (por defecto, el idioma del navegador).
- **Botones táctiles**: Configuración > tamaño (S/M/L), transparencia y modo zurdo (`applyTouchPrefs`).
**Cómo se probó**: ver el final de la sesión (tests, Playwright).
**Pendiente / no probado**: iPhone real; PostgreSQL; las traducciones cubren solo las pantallas principales (los textos del servidor y los de los PNJ siguen en su idioma original); `/ban` no sobrevive a un reinicio.

### Arte de bases, Casa de Eventos y Casa de Admins (6 dic 2026)
- Hojas de ChatGPT guardadas en `raw/` (`bases_interior`, `events_exterior`, `events_interior`, `admin_interior`) e importadas con `python3 tools/import_hall_art.py` (suelos `fl_bs_*`/`fl_ev_*`/`fl_ad_*`, paredes `wall_in_bs*`/`ev*`/`ad*`, objetos `bs_*`/`ev_*`/`ad_*`, fachadas `hall_events_front`/`hall_admin_front`).
- `shared/src/hallart.ts` (`refreshHallArt`): repinta suelos/paredes y recoloca el mobiliario de las 5 bases, la Casa de Eventos (escenario, pista de baile, DJ, bufé, alfombra roja) y la Casa de Admins; cambia el edificio generado por la fachada. Se aplica una vez (`map.art`), también a mapas guardados por admins.
- Verificado en navegador (capturas del exterior de la Casa de Eventos y del interior de las 3 clases de sala). Los tests pasan (142).
- NO hecho: la fachada exterior de las 5 bases (falta la hoja `bases_exterior`); la caja fuerte aún no cambia de sprite según su vida (hay 4 estados: `bs_safe_0..3`); la fachada de la Casa de Admins no se ha mirado de cerca.


## Fachadas exteriores de las bases (6 dic 2026)
- Hoja `raw/bases_exterior.png` (5 filas x 16 piezas) cortada por `tools/import_hall_art.py` en `basex_front_i` (pared+puerta compuestas), `basex_crest_i`, `basex_lamp_i`, `basex_crates_i`, `basex_barrels_i`, `basex_sandbags_i`.
- `refreshBaseFronts` (shared/src/hallart.ts, marca `base-fronts-v1`) sustituye el edificio generado de cada base por la fachada con escudo, farolas y cajas/barriles junto a la pared (la puerta queda libre). Eastside conserva su edificio Gang HQ. Se aplica una vez a mapas guardados por admins al arrancar el servidor.
- Probado: `npm test` (142 OK) y capturas en Playwright de Industrial y Harbor Front. NO probado: iPhone real, Skatepark/Nightlife de cerca.
- Pendiente: el sprite de la caja fuerte no cambia con la vida (solo `bs_safe_0..3` importados); la fachada es baja (~1 tile); el viejo rótulo "BASE" se solapa un poco.

## TEMPESTAD: arma limitada con habilidad + tienda de armas en tarjetas + arma a la espalda (4 dic 2026)
**Qué se hizo**
- **Arte** (hojas del dueño `raw/tempest_*.jpg`, cortadas por `tools/import_tempest.py`): 4 vistas en mano, iconos/tarjetas, insignia "001", botón de habilidad (listo/pulsado/enfriando/activo), efectos (disparo, impacto, arcos, anillo, rayos del cielo, aura, onda de choque, marca de quemadura) y piel eléctrica. Salen de `client/public/assets/weapons/tempest*` y `tempest_fx/*.png` (tiras de animación).
- **Arma** `tempest` (`shared/src/weapons.ts`): $1.500.000, solo en la Armería, **edición limitada de 250 copias** numeradas. El servidor cuenta las vendidas (`kv "limited"`, sobrevive a reinicios), guarda el número en `inv.serial_tempest`, avisa a toda la ciudad de cada compra y rechaza con "SOLD OUT" al llegar a 250. `/arms` y `/giveweapon` (admin) se saltan el límite.
- **Habilidad SOBRECARGA** (`AbilityDef`, botón + tecla **Q**; validada en el servidor): 3 s, recarga 20 s desde que se pulsa. Durante la habilidad: cadencia ×1,8, munición gratis, balas que **perforan** (daño ×1,3) y **saltan en cadena** (hasta 3 saltos a ≤140 px, 60 % y cayendo), un **rayo del cielo** cada 0,33 s sobre alguien cercano (16 de daño) y, al acabar, **onda de choque** de 130 px (hasta 26 de daño). Nada daña en zonas seguras ni con paredes por medio. Mensajes nuevos: `ability`, `cooldown`, `arc`, `strike`, `shock`.
- **Cliente**: botón redondo con cuenta atrás (se oculta si el arma en mano no tiene habilidad; respeta tamaño/transparencia/zurdo), anillo en el suelo + aura + piel eléctrica (también se ven en otros jugadores), temblor de cámara, 6 sonidos de ElevenLabs (`shot_tempest`, `tempest_overcharge/thunder/arc/shock/ready`; generados con `tools/make_sfx.py`).
- **Tienda de armas** (Armería y Gun Shop): cuadrícula de armas con precio; al tocar una sale su **tarjeta** (arte grande, estadísticas, habilidad, "quedan N de 250", Comprar/Equipar). Equivale a "toca un arma para comprarla" de la captura de referencia, pero dentro de la ventana de tienda (no son pedestales en el mapa).
- **Arma a la espalda**: la ranura rápida que no llevas en la mano (si no es puños/cuchillo) se dibuja colgada a la espalda, visible para todos (`weapon back` → `SnapPlayer.back`; se ve en las 4 direcciones).
**Cómo se probó**: `npm test` (146 OK; 4 pruebas nuevas: precio/serie/agotada, perforar+cadena, cooldown, espalda), typecheck y Playwright con 2 jugadores: comprar $1.500.000 en la Armería, equipar, Q (anillo, rayos, aura, onda de choque, cuenta atrás 20 s), el otro jugador recibe daño y ve los efectos, arma a la espalda en 4 direcciones, iPhone horizontal emulado (botón bien colocado).
**NO probado**: iPhone real (táctil y rendimiento de los efectos), sonido con altavoz (solo comprobé que los mp3 se generan y cargan), compra con PostgreSQL, dos compradores a la vez de la última copia.
**Pendiente**: el arma en mano no cambia de dibujo con la habilidad (solo aura y piel); la marca de quemadura solo usa su primer fotograma; las pestañas de otras tiendas siguen con filas; añadir pedestales de verdad en la Armería si se quiere.

## ECLIPSE, botones de habilidad nuevos, Riel y vida 50 (5 dic 2026)
**Qué**
- **ECLIPSE**: katana limitada (100 copias numeradas, $1.000.000, Armería). Importada de las 5 hojas `raw/eclipse_*.jpg` con `python3 tools/import_eclipse.py` (espada en mano, strips de efectos en `assets/weapons/eclipse_fx/`, iconos de botón `ab_*.png`, tarjeta `eclipse_card_0.png` compuesta con el sable y el anillo; la insignia es la misma "001" de la Tempestad). La hoja `button` (discos de metal) NO se usa: el usuario pidió botones normales.
- **Habilidades múltiples**: `WeaponDef.abilities[]` (`id, name, desc, cooldown, duration, key`); mensaje `{t:"ability", n}`; cooldown por habilidad (`Player.abReady["arma:id"]`); `cooldown`/`ability` llevan `id`. Cliente: `ui/AbilityBar.ts` (botones redondos de cristal con el efecto dentro, barrido de recarga, teclas Q/R/F; en móvil se apilan encima del pad de ataque).
- ECLIPSE: **Corte Lunar** (Q: dash servidor de hasta 260 px, para en paredes/agua/zona segura, corta a todos en 34 px de la línea, 12 de daño), **Media Luna** (R: proyectil perforante 420 px, 14), **Eclipse** (F: giro de "show off" 0,85 s con aura/runas y luego explosión de 150 px, hasta 22). Ataque normal: sablazo con media luna gigante alternada + sonido propio.
- TEMPESTAD ahora tiene 2 botones: Sobrecarga (Q) y **Riel** (R: rayo de 560 px que atraviesa, 22).
- Sonidos ElevenLabs nuevos (`tools/make_sfx.py`): tempest_beam, eclipse_slash/dash/wave/show/burst.
- **Vida máxima 100 → 50** (`MAX_HP`). Daño de armas ×0,5 (mín. 1), mobs: vida y daño ×0,5, curas ×0,5 (botiquín = toda la vida), coche (golpe) ×0,5, habilidades ×0,5. Así el tiempo para matar se mantiene. Si se quiere otro equilibrio es solo editar `shared/src/weapons.ts` / `mobs.ts` / `items.ts`.
**Cómo se probó**
- `npm test` 148 OK (tests nuevos: Riel, ECLIPSE compra/serie/3 botones/cooldowns; los viejos ajustados a 50 HP); `npm run typecheck` OK.
- Playwright (escritorio y móvil apaisado, servidor con mapa nuevo): comprar ECLIPSE con $1M, tarjeta con 3 habilidades, equipar, 3 botones, sablazo, dash (+268 px y daño al otro jugador), media luna, show-off y explosión, recarga en los botones, Riel con la Tempestad, el otro jugador ve los efectos.
**NO probado**: iPhone real, sonido por altavoces, PostgreSQL, compra simultánea de la última copia, rebote de dash contra otros muros/puertas, equilibrio real de combate con 50 HP (solo cálculo ×0,5).
**Limitaciones / pendiente**: sin lunge del cuerpo al atacar (solo sablazo + animación de espada); el show-off gira con las 4 direcciones del sprite; hoja de iconos (cards) de Eclipse no enviada, la tarjeta de tienda está compuesta; el aura/skin usa solo el frame 0 de la hoja `skin`.

## Asaltos con puertas, granadas altas y quemaduras (4 dic 2026)
- Referencia investigada: blog oficial de GraalOnline Era, base del Banco (entradas, túneles y flanqueos), y documentación comunitaria de conquista. Urban City conserva sus propios mapas, recursos y reglas de caja fuerte de 50 HP/1 por ataque.
- `ensureBaseSiege` actualiza las cinco bases después de las pasadas de arte: dos puertas exteriores, corredor de cobertura y puerta de cámara interior, con paredes bajas reales y rutas de flanqueo. Respeta las fachadas, tiendas, casas y claves de propiedad. `base-siege-v1` hace idempotente la migración de mapas guardados. Se reutilizan las paredes industriales/brick/neón/contenedor y la puerta blindada del arte existente.
- Puertas de 60 HP con colisión dinámica en cliente y servidor. Daño estructural = 35 % del daño de catálogo, redondeado y mínimo 1, con deduplicación por disparo (escopetas no multiplican daño por perdigón). Una puerta rota se reconstruye a los 45 s, posponiéndose si hay un jugador/NPC en el hueco. Los dueños pueden abrirla 5 s con USAR; las peticiones remotas o enemigas se rechazan. El estado de las puertas es temporal y se reinicia al arrancar; las cajas fuertes conservan su vida/propiedad guardadas.
- GL-4 y MGL-6 vuelan por encima de obstáculos y paredes bajas interiores. No atraviesan muros exteriores/edificios ni zonas seguras. El punto de caída debe estar libre y la explosión sigue comprobando línea de visión, por lo que caer en el lado incorrecto de una pared no daña a quien está al otro lado. El trazado visual mantiene la parábola hasta el punto de caída autoritativo.
- BRASA F-40: alcance 210 px, cadencia 160 ms, depósito 50. Sus impactos confirmados prenden a jugadores y NPC de combate durante 3 s: 2 HP cada 600 ms, sin acumular temporizadores por perdigón. Repetir fuego renueva la duración; agua, zonas seguras, muerte y modo dios extinguen el estado. Daño/atribución de bajas y recompensa de NPC se resuelven en el servidor. No afecta a dependientes decorativos de tiendas, que no tienen HP de combate. Llamas visibles con el sprite de fuego ya existente.
- Tamaño visual: lanzallamas/lanzagranadas +28 %, fusiles/escopetas seleccionados +15 %. La escala se aplica también al agarre, apoyo y punta del cañón; no amplía las cajas de impacto. Caja fuerte cambia entre los cuatro sprites de deterioro importados según HP. Aviso de interacción compacto, sin el marco dorado, encima del selector de armas.
- Validación: typecheck y build; 159 pruebas correctas (PostgreSQL omitido sin base de pruebas). Casos de rutas cerradas/abiertas en las cinco bases, deduplicación, reconstrucción sin aplastar actores, acceso de defensores, parábolas, paredes, quemaduras, extinción y bajas/recompensas únicas.
- Recorrido ampliado en `tools/smoke-bases.mjs`: romper puertas y caminar a través de ambas brechas, captura, segundo jugador WebSocket quemado y apagado en agua, NPC quemado y granada sobre las dos líneas de paredes; además de entradas/salidas de las cinco bases en móvil y escritorio. Capturas guardadas por CI. No probado en iPhone físico, PostgreSQL ni partidas multitudinarias; equilibrio de combate requiere observación con jugadores reales.
- Tras fusionar con lo de bases/quemaduras (Codex): también ×0,5 el daño de quemadura (`BURN_DAMAGE` 2→1), BRASA/VÍBORA/ARCO/MGL/CERO y el daño a puertas de base (`server/src/siege.ts`: factor .35→.7 porque el daño de arma bajó a la mitad, así una puerta cuesta los mismos golpes que antes).

## ECLIPSE v2: robo de vida, automática, 3 dashes (5 dic 2026)
- `WeaponDef.lifesteal` (ECLIPSE .5, TEMPESTAD .3, mín. 1 PV): `Game.drain()` se llama en golpe cuerpo a cuerpo, balas, habilidades (zapHit) a jugadores y NPC; mensaje `drain` → maldición (cintas/llamas de la hoja skin) o drenaje azul sobre la víctima y orbes que vuelan al atacante.
- ECLIPSE: automática (mantener ataque), espada ×1.5 y agarre más alto (`holdDelta` en weapons.json), alcance 112.
- Corte Lunar: el botón (Q) ARMA 3 dashes durante 6 s; cada ATAQUE hace dash en esa dirección (230 px, 330 ms entre dashes, corta lo que cruza). Contador de cargas en el botón. Recarga 7 s al gastarlos/expirar.
- Probado: `npm test` (dash armado, 3 cargas, dirección libre, robo de vida) y navegador (ver abajo). NO probado en iPhone ni sonido.

## ECLIPSE v3 + Tormenta (5 dic 2026)
- ECLIPSE: 10 de daño, cooldown 280 ms (rápida, automática), agarre a dos manos (`twoHand` en weapons.json/WeaponDef; mano de apoyo en el pomo), 4º botón **Círculo Maldito** (G: zona de runas 4,5 s, radio 110, tick 500 ms de 2 dmg que maldice y roba vida). **Eclipse (F)** ahora es el show: la espada sale girando, cae clavada en el suelo y estalla.
- **Maldición** (`WeaponDef.curse`): al golpear, la víctima (jugador o NPC) queda maldita 2,5 s: llamas/cintas de la hoja skin pegadas (`Character.setCurse`) y camina al 55 % (`Player.curseUntil` en `onMove`, `Mob.curseUntil` en `mobs.ts`; el cliente de la víctima también se frena con `slowUntil`). Mensaje `curse`.
- TEMPESTAD: 3er botón **Tormenta** (F: 1,8 s de rayos sobre la zona 170 px delante, 5 de daño por rayo).
- Probado: `npm test` 162 OK; navegador de escritorio con 2 jugadores: maldición visible y robo de vida, círculo con llamas, show con la espada clavada, 4 botones. NO probado: Tormenta en navegador (solo test de servidor), iPhone, sonido, que la víctima camine realmente lenta en cliente.

- ECLIPSE a dos manos (5 dic): `Held.ts` recibe `move`/`t`; para armas `twoHand` hay poses propias (`TWO_HAND`): idle = guardia con la hoja en alto y balanceo suave, walk = espada baja hacia delante, run = hoja echada hacia atrás; el brazo de apoyo se dibuja desde el puño de la manga hasta la empuñadura (como en las armas largas). Probado con capturas de las 4 direcciones en parado/andando/corriendo (escritorio); NO probado en iPhone ni en ataque/swing con el brazo de apoyo en todas las direcciones.

- TEMPESTAD más grande (sc .85→1.25) y `flair` en weapons.json (TEMPESTAD y ECLIPSE): animación de sacar el arma (450 ms, sube y gira) y, para armas con vistas fijas, poses de idle (respira), walk (baja) y run (pegada al cuerpo y rebote) moviendo la mano en `Held.ts`. Probado con capturas en 4 direcciones en escritorio. NO probado: iPhone ni la animación de sacar con captura fina (solo se ve ~0,4 s); la pistola no rota (sprites fijos por dirección), por eso las poses son solo de posición.

- TEMPESTAD ahora rota en las poses de mano (`GUN_POSE` en `Held.ts`: idle/walk/run con ángulo y balanceo, usa la textura este girada; al disparar/recargar vuelve a las vistas fijas por dirección). Probado con capturas (escritorio, 4 direcciones). NO probado: iPhone, transición pose→disparo con captura.

## Remote Control (RC) para admins — 2026-12-06
- **Qué**: ADMIN > "Remote Control" abre una ventana a pantalla completa (`client/src/ui/RemotePanel.ts`): lista de jugadores en vivo (refresco 2 s), ficha del jugador (cuenta, nivel, vida, dinero, arma, banda, posición, zona, coche, kills/muertes, estrellas, tiempo online, mute/freeze), acciones (ir, traer, curar, revivir, teletransportar a x y, mensaje privado, mute, freeze, kick, ban, editar números, dar arma/título), pestaña Consola (registro de entradas/salidas/comandos/chat/PM + chat solo entre admins + anuncio) y pestaña Bans.
- **Servidor** (`game.ts`): comandos `/rc list|log|pm|say|warp` solo admins; mensajes `rcplayers` y `rclog` (el registro se envía solo a admins, 300 entradas en memoria; se pierde al reiniciar). Todo comando de admin queda en el registro.
- **Probado**: `npm test` (163 OK, incluye prueba RC: no-admin no recibe nada, lista, PM, warp, registro), typecheck, Playwright 844×390 con dos invitados (lista, ficha, consola).
- **NO probado**: iPhone real, botones de acciones uno a uno en navegador, ban/unban desde la pestaña, muchos jugadores a la vez.
- **Pendiente (ideas estilo Graal RC)**: observar a un jugador (cámara), registro persistente en BD, editor de flags/atributos más amplio, historial de bans persistente.

## Sin zoom con doble toque en móvil — 2026-12-06
- iOS Safari ignora `user-scalable=no`: `client/src/main.ts` bloquea `gesturestart/change/end`, el doble toque (dos `touchend` en <350 ms, salvo en botones/inputs para no perder toques rápidos) y `dblclick`; `style.css` pone `touch-action: manipulation` en botones/inputs.
- **Probado**: typecheck. **NO probado**: iPhone real (no tengo uno aquí); conviene que lo compruebes tocando dos veces en el mapa y en el chat.

## Ciudad nueva + vitrinas de la Armería + una sola base — 2026-12-06
- **Mapa rediseñado** (`shared/src/city.ts`, marca `map.art = ["layout2"]`, `LAYOUT_ART` en `types.ts`): mismas calles y nombres de zonas (turf, mobs, contratos y tests siguen valiendo), pero manzanas mucho más llenas: comercio con paseo y fuente, parque con lago y sauces, zona industrial con fábrica y patio, skatepark rodeado de tiendas, almacenes de Eastside, puerto con pescadería, Southside (chatarrería, mercado, Docklands) más densos y **calles con árboles/bancos**. Edificios "de decorado" (`scenery`) sin puerta para llenar.
- **Mapas guardados antiguos**: `server/src/index.ts` mueve `server/data/maps/city.json` a `city.old-<fecha>.json` (copia de seguridad) si no lleva `layout2` y arranca con el mapa nuevo. Se pierden las ediciones de admin hechas en el editor sobre el mapa viejo (la copia queda en el servidor). Las casas de jugadores (región aparte) no se tocan; quien estaba dentro de un edificio nuevo reaparece en un spawn.
- **Una sola base**: `BASE_DISTRICTS = ['Industrial Zone']` (`safehouses.ts`). Las otras 4 desaparecen (el código de distritos sigue ahí para añadir más). Pruebas ajustadas (distritos de turf se prueban con una bandera sintética).
- **Vitrinas de la Armería**: nuevo objeto sólido `arm_showcase` (`tools/make_showcase.py`, arte provisional dibujado a píxel; prompt para arte definitivo en `ASSET_PROMPTS.md` §26), 15 vitrinas (una por arma, orden por precio con `armoryShowcaseOrder()`), cliente `world/Showcases.ts`: arma flotando con luz, precio en la placa (o TUYA / EN LA MANO / AGOTADA); tocar la vitrina o pulsar USAR al lado abre la tarjeta de compra de esa arma (`ShopWindow.open(shop, look, pick)`). La compra la sigue validando el servidor.
- **Probado**: `npm test` (165 OK; nuevas: 15 vitrinas sólidas y alcanzables, un solo base, marca de layout), typecheck, Playwright 1100×640: vista general del mapa y del Southside, armería, USAR junto a una vitrina abre la tarjeta, clic con ratón en una vitrina abre la tarjeta, y arranque real del servidor con un `city.json` antiguo (se renombra a `city.old-<fecha>.json` y sirve el mapa nuevo con 1 base y 15 vitrinas).
- **NO probado**: iPhone real (toque en vitrina), rendimiento en móvil con más objetos, compra desde vitrina con dinero suficiente (la compra del servidor sí tiene pruebas), el arte provisional de la vitrina en pantalla pequeña.

### Revisión como manager — 2026-12-06
- **GPS**: lista cada nombre una vez (había ~12 "House") y apunta al más cercano al elegirlo.
- **Turf**: al arrancar, los distritos que ya no son base (Eastside, Skatepark, Nightlife, Harbor Front) pierden dueño y daño guardados, para que no cobren impuesto ni cuenten territorios (prueba nueva).
- **Prueba de carga** (`node tools/loadtest.mjs 80 24 ws://localhost:PORT`, bots invitados caminando/chateando/pegando, servidor local sin DEV_COMMANDS): 80 bots conectados a la vez, 0 errores, latencia HTTP p95 7 ms, CPU del servidor ~10–15 % de un núcleo en este contenedor. **Hallazgo**: con 80 jugadores en la misma plaza cada cliente recibe ~155 KB/s (snapshot a 10 Hz con nombre+aspecto de todos). Para beta (10–30 personas) vale; si crece, enviar nombre/aspecto solo al ver al jugador por primera vez.
- **Recorrido del mapa**: 53 puertas/zonas visitadas en navegador móvil (844×390): sin errores de consola ni recursos 404.
- **NO probado**: PostgreSQL real, carga con jugadores reales/móviles reales, el servidor de Hetzner (solo este contenedor).

### Vendedores en su sitio y tiendas con decoración propia — 2026-12-06
- `MapData.shops[].npc` (opcional): dónde se pone el vendedor (detrás del mostrador/barra/recepción, mirando al sur). El cliente lo usa; mapas antiguos sin `npc` usan el sitio de antes.
- Nuevos interiores en `city.ts`: `gunshop` (Gun Shop: mostrador, vitrina, estantes, diana), `carshop` (Car Dealership: recepción, mesas, sofá), `trophy` (PK Rewards: trofeos, vitrinas, estatuas). Hat Shop y Clothing Store siguen con el interior de ropa (vendedor tras la caja).
- **Probado**: tests (166 OK), Playwright: los 10 interiores en pantalla; vendedores tras el mostrador en tienda de ropa, sombreros, cafetería, hospital, Gun Shop, PK Rewards, concesionario y Armería.
- **NO probado**: iPhone real; el vendedor del restaurante/diner queda al extremo de la barra (el sprite de la barra lo tapaba detrás); la Hat Shop sigue pareciéndose a la de ropa (falta decoración propia de gorras).

## Tutorial y trade de espadas (6 dic 2026)
- **Trade** (`server/src/game.ts` `onTrade`, `shared/src/weapons.ts` `tradable`, `TRADE_*`): solo espadas (`sword`, `eclipse`). Oferta del vendedor → el comprador acepta en 30 s. Se pide dinero y/o otra espada. Se revalida todo al aceptar (cercanía ≤170 px y misma zona, dinero, posesión) y el cambio es atómico. Las ediciones limitadas conservan su `serial_<id>`. El arma equipada se resetea a puños. Queda en el log del RC (`trade`).
- **Tutorial** (`client/src/ui/Tutorial.ts`): 7 pasos, estado en `localStorage urban.tutorial.v1`; el servidor paga $150 una vez por cuenta registrada (`inv.tutorial_done`) y solo si compró un arma (`onTutorial`). Los invitados ven "Regístrate para cobrar".
- UI: `client/src/ui/Trade.ts`, botón "Intercambiar espada" en la ficha de otro jugador en línea.
- Probado: `npm test` (171 + 5 nuevos de trade/tutorial), typecheck, Playwright con 2 invitados (oferta → aceptar → eclipse cambia de dueño, tarjeta del tutorial).
- NO probado: iPhone real, trade con cuentas registradas en PostgreSQL, el cobro del tutorial desde el navegador (solo en test de servidor), expiración de 30 s en navegador.
- Pendiente: pasos del tutorial detectados solo en cliente (se pueden marcar sin hacerlos, la recompensa exige igualmente comprar un arma).

## NOCTURNA: rifle vampiro limitado (6 dic 2026)
- **Qué**: arma limitada `nocturna` (75 copias, $2.000.000, Armería) + modo oculto `nocturna_fangs` (2 pistolas gemelas; nadie las compra ni las tiene, solo es el arma "en la mano" en modo Colmillos). Cuatro botones: **Q Colmillos** (cambia de rifle a pistolas, cada modo con su cargador), **R Silenciador** (solo oyen/ven a <260 px, −10 % daño y alcance), **F Francotirador** (tumbado: no anda, mira con la mira, +50 % daño, +25 % alcance, la bala perfora; `nochain` evita la cadena eléctrica), **G Mordisco de sangre** (el siguiente disparo del rifle, hasta 10 s: +40 % daño y cura la mitad).
- **Servidor** (`server/src/game.ts`): `Player.noc`, `shown()` (id visible en snapshot), `cur(p)` (stats/cargador reales), `nocReset` al cambiar de arma, morir; `onAbility` casos `pistols/silencer/prone/bite`; mensaje `noc` (estado a los cercanos); `swing.silent/bite`; `biteHeal`; `onMove` bloquea andar tumbado. Armería: 16.ª vitrina + `graftArmoryCases` (shared/src/upgrade.ts) la injerta en mapas guardados.
- **Arte**: tus 9 hojas, cortadas con `tools/import_nocturna.py` (mano = hoja 2 de rifles; norte/sur son el este girado; pistolas, fx, botones, piel, mira, animación "viva" en 2 filas de 10 frames). El rifle en la mano usa el este de `nocturna_hand2`. Falta la hoja A (iconos): el icono sale del sprite de la mano.
- **Cliente**: mira de francotirador a pantalla completa (`.noc-scope`, se pone roja si alguien está en línea, destello al disparar, la cámara mira por delante), botones con estado encendido (`AbilityBar.setOn`), `Character.vampFx` (latido rojo en el arma, chispas, niebla de sangre al andar), animación de despertar al sacar el arma, tarjeta de la tienda animada (`Shop.liveCard`), efectos de bala/impacto/mordisco, 10 sonidos ElevenLabs (`tools/make_sfx.py`: `shot_nocturna`, `nocturna_*`).
- **Probado**: `npm test` (177 + 5 de Nocturna + 1 del injerto), typecheck, Playwright (2 invitados en la zona industrial): disparo normal 48, mordisco 67 y curación, silenciador, tumbado con mira, pistolas, tarjeta de la tienda, sin errores de consola.
- **NO probado**: iPhone real; audio real en navegador (hay sonidos pero no los oí); remotos viendo a otro jugador tumbado/silenciado en directo (solo se envía el cambio, un jugador que llega después no ve el estado hasta que cambie); mapa de producción con PostgreSQL/guardado.
- **Provisional / pendiente**: el tumbado usa la pose "caído" del cuerpo + el rifle en el suelo (no hay sprites de tumbado; prompt F2 en ASSET_PROMPTS.md §27); en modo Colmillos se dibuja una sola pistola en la mano; la animación de caminar/idle es la del arma (latido, chispas, niebla), no hay hoja nueva del personaje.

## NOCTURNA v2 (arreglos tras ver producción en iPhone)
- **Tumbado (F)**: ya no usa la pose "dead". El cuerpo y la cabeza se giran en el suelo (`Character.proneLayout`: este/oeste de lado, sur con la espalda, norte acortado) y el rifle se dibuja ENCIMA, a la altura de la cabeza, apuntando hacia delante. Sigue sin haber sprites de personaje tumbado reales (ASSET_PROMPTS §27, prompt F2).
- **Automático tumbado**: `NOC_PRONE_CD` 380 ms (en pie 1050 ms), daño ×`NOC_PRONE_DMG` 0,42 (≈20), alcance ×1,25 y perfora; solo 1 de cada 3 disparos gasta bala. El cliente mantiene el disparo mientras se pulsa (`WorldScene`, `burst`).
- **Silenciador visible**: `nocturna_can.png` (recortado de la hoja de mano) se desliza al cañón en 0,6 s con humo, murciélagos y sonido, y se queda puesto (en mano y tumbado).
- **Rifle vivo en la mano**: `nocturna_alive_hold.png` (12 fotogramas alineados de la hoja alive) se anima en `Held` (modo hold). `tools/import_nocturna.py` ahora genera también el rifle estático desde ese mismo lienzo.
- **Efectos nuevos**: murciélagos que salen del rifle (en reposo, al tumbarse, al disparar, Mordisco), anillos de sangre, humo carmesí/violeta, chispas a lo largo de la bala y destello rojo de pantalla con Mordisco.
- Probado: `npm test` (177 ok), typecheck, build y Playwright en escritorio (silenciador, tumbado este/oeste/sur/norte, fuego automático: 5 s → gasta ~2 balas). NO probado: iPhone real, otro jugador viendo el tumbado/silenciador al unirse tarde, sonido.

### Firebase: acceso y persistencia privada (preparado, activación pendiente)
- Google y correo verificado mediante Firebase Auth; intercambio de ID token comprobado con Admin y sesión opaca de una hora. Configuración pública separada de credenciales privadas. Recuperación de contraseña, cierre de sesión y mensajes para Safari.
- Adaptador Firestore para progreso, economía, armas, viviendas, relaciones, bandas y valores compartidos. Reglas deniegan todo acceso directo de navegadores, incluso autenticados; permisos IAM del servidor se configuran aparte. Nuevos usuarios siempre `player`; administración por UID verificado o rol migrado.
- Migración offline PostgreSQL/JSON con verificación, huella y reanudación, preservando IDs/dinero/armas/estadísticas/bandas. Vinculación de cuenta antigua exige contraseña anterior y token Firebase verificado; no se vincula por nombre/email sin esa prueba.
- Lease de una sola autoridad, commits ordenados, snapshots independientes y agrupación atómica de cambios síncronos de cartera/mercado/stock. Espera al guardado en apagado y al reemplazar una conexión. Corregido que cerrar el socket reemplazado pudiera expulsar al nuevo jugador con el mismo ID; hello duplicado no crea dos jugadores.
- Activación explícita `STORE_BACKEND=firestore` + configuración completa + migración verificada + `FIREBASE_DATA_READY=1`. Sin configurar, el juego conserva su almacén/login actuales. No hay proyecto Firebase creado ni credenciales productivas instaladas: la consola no resultó accesible desde este entorno. Guía: `docs/FIREBASE.md` y ejemplo de variables del host.
- Probado localmente: typecheck, 184 pruebas unitarias, compilación; emuladores oficiales Auth/Firestore para reglas denegatorias, unicidad, saldo/rol falsificados, migración y reanudación, vínculo, persistencia tras reinicio y exclusión de una segunda autoridad. Chromium: formulario accesible/desplazable a 844×390, 844×270 y 568×250 y acceso invitado anterior operativo. Nuevas comprobaciones automatizadas en CI.
- No probado todavía: Google OAuth real, IAM/reglas desplegadas, migración de la base de producción ni iPhone físico. WebKit local no pudo arrancar por dependencias del sistema; queda cubierto por el trabajo de CI en su contenedor. Los emuladores no demuestran activación productiva. Conservar copia de PostgreSQL y mapas antes de cambiar de almacén; no prometer que el juego sea imposible de hackear.

- Dependencias de ejecución revisadas: Firebase web 13.4.0, Admin 14.5.1, ws 8.23.1 y override gRPC 1.14.7. `npm audit --omit=dev` devuelve 0 avisos (4 dic 2026); esto no incluye herramientas de desarrollo ni garantiza ausencia de fallos. Admin requiere Node 22 o superior.
- La prueba de arranque del auto-despliegue fuerza `STORE_BACKEND=legacy`: cuando se active Firestore, esa prueba no podrá tomar el lease de la ciudad ni tocar su base real. Verificado con `bash -n server/deploy/autoupdate.sh`.

## Cabezas y trajes nuevos (6 dic)
- `tools/import_npc_bodies.py` añade a `characters.json` sin tocar lo existente: 30 cabezas (`raw/heads_*.png`) y 9 trajes de `raw/bodies_*.png` (hojas 4x4 solo de andar). Idle/ataque/apuntar reutilizan el fotograma de andar 1; correr reutiliza andar 2–4; "caído" es el muñeco tumbado (girado en este/oeste, aplastado en sur/norte, provisional).
- Los vendedores usan `SHOP_LOOKS` (WorldScene) para tener cara y uniforme propios. Los jugadores los compran en la tienda de ropa (cabeza $250, traje de pago).
- Probado: tests (184), typecheck, build, Playwright (vendedor Rex en la armería, sin errores de consola). NO probado: iPhone, todas las combinaciones, animación de caído de cada traje.
- Pendiente: integrar las hojas de ciudad v2 (`raw/*_v2.png`) — suelos, casas, tiendas, interiores — NO integradas todavía.
- Suelos v2: `tools/import_ground_v2.py` reemplaza los píxeles de 24 suelos existentes (mismos ids) con `raw/city_ground_v2.png` (recorte interior + mezcla sin costuras). Hierba 3 y agua 2 son la 1 desplazada para evitar el efecto parches. Copia de los antiguos: git history. NO integrado aún: bordes/transiciones (`ground_edges_v2`), casas, tiendas, edificios, interiores, props, nieve, luces: requieren cambiar el mapa/catálogo `world.json`.

## Atracos GTA: ciudadanos y banco (7 dic 2026)
- **Ciudadanos** (`MOB_KINDS.civilian`, `shared/src/mobs.ts`): 4 por zona en `CIVILIAN_ZONES` (36 en total salvo zonas seguras), pasean cerca de su sitio, huyen al ser atacados. Sin cuerpo de policía/guardia/juez. Se ven con el mismo `MobLayer` (nombre "Citizen", en blanco).
- **Atraco a ciudadano** (`MobWorld.mug`, mensaje `{t:"crime",op:"mug"}`): hace falta arma (no puños), rango `MUG_RANGE` 56 px, no en zona segura. Paga una sola vez $15-70, +1 estrella, el ciudadano huye 12 s. Matar a uno: +2 estrellas, sin dinero ni XP de NPC, reaparece a los 45 s.
- **Atraco al banco** (`server/src/heist.ts`, `{t:"crime",op:"heist"}`): sala "City Bank", junto a una caja fuerte (`safe`, <80 px), con arma. 45 s dentro; sube a 3 estrellas; un policía cada 5 s por la puerta (máx. 3 + estrellas); si sigues vivo y dentro: $2.500-$4.000 + 150 XP. Si sales o caes: sin botín. Un atraco a la vez, 6 min de enfriamiento. Todo lo decide el servidor.
- Cliente: aviso "E · Atracar", "E · Robar la caja del banco" y cuenta atrás "ATRACO · aguanta dentro del banco Ns".
- Tests: +7 (190 → 191 con el ajuste del test de la Zona de Combate para ignorar ciudadanos). Probado en navegador: 19 ciudadanos visibles, los avisos aparecen, el atraco al banco empieza (3 estrellas, cuenta atrás) enviando el mensaje.
- **NO probado**: la tecla E en el navegador de pruebas (el teclado simulado tampoco abre puertas, es del entorno de prueba), el toque en iPhone, un atraco completo en el navegador (45 s), el sonido, el equilibrio del dinero, policías dentro del banco en el cliente, varios jugadores a la vez.
- **Test flaky visto una vez**: "trash pays only after selling at the recycling depot" dio 265 en lugar de 250 en una ejecución y pasó 6 veces más. Sin investigar.
- **Pendiente de esta petición (grande)**: integrar las hojas de ciudad v2 (fachadas, casas, interiores, props), misiones/quests nuevas, robo de tiendas, coches y más. Se hará por partes.
## Cuerpos NPC nuevos (rama local `claude/npc-body-police`, sin publicar)
- Integrados con `tools/import_npc_bodies.py` (46 cuerpos en total): police, courier, bartender, tourist, student, grandma, jogger, rich, gang_red, gang_blue, barista, mailman, mechanic, fisherman, businesswoman, gang_green, gang_purple, gang_yellow, thug, dj, boxer, musician, athlete, gardener, paramedic, pilot, sailor, teacher, scientist, artist, hitman, judge, monk, smuggler.
- Probados en navegador de escritorio (andar en 4 direcciones, cabeza separada): pies en la fila 67, cabeza se mueve <= 3,6 px, 0 errores de consola.
- **Pendiente (móvil real):** salto del cuello del músico (`musician`) hacia el oeste, hasta 3,6 px entre fotogramas en escritorio (pilot también llega a 3,6 px en oeste). No se ve desplazado en capturas; no se ha cambiado su sprite. Reproducir en iPhone antes de tocar nada.
- Sin probar: correr, atacar, cuerpo caído, iPhone, vista dentro de la ciudad.
- `teacher` hacia el oeste: la cabeza varía 4 px en X según el fotograma (cuello derivado -6..-2, como musician y pilot, que tienen 3). Capturas en escritorio sin hueco ni solape; revisar en iPhone junto con el músico.
- Monk: capucha caída sobre los hombros, la cabeza se ve bien en capturas de escritorio. Judge/monk/smuggler llevan ropa larga: sin probar correr/atacar.
- Falta: homeless (se integrará aparte). Publicado en main el 2026-12-07.

## Fachadas de tiendas v2 (8 dic 2026)
- `tools/import_shopfronts.py` corta las 10 fachadas de `raw/shops_exterior_v2.png` (silueta propia, sin fondo) a `client/public/assets/world/fronts/<id>.png`. `shared/src/fronts.ts`: tamaño, puerta y cartel de cada una (`FRONTS`) y `frontLayout` (escala/centrado, lo usan mapa y cliente a la vez).
- `Building.front` (opcional): el cliente (`WorldRenderer.buildFront`) dibuja la imagen en vez de pared/puerta/ventanas; `city.ts` calcula el rectángulo de la puerta con el mismo cálculo, así la puerta dibujada es la real. El nombre de la tienda se escribe sobre el cartel en blanco de la imagen.
- Con fachada: Clothing Store, Cafe, Restaurant, Hat Shop, Gun Shop, Hospital, Police Station, City Bank, Car Dealership. Tamaños de Hat/Gun (6), Bank (7) y Car Dealership (7) ajustados al arte. Sin fachada nueva todavía: Night Diner (11 de ancho), Gym, Neon Club, HQ, PK Rewards, Depot, Armory (arte propio), casas, edificios de decorado, y no hay farmacia exterior.
- `LAYOUT_ART` pasa a `layout3`: **el servidor aparta el mapa guardado (copia `city.old-<fecha>.json`) y usa el nuevo; se pierden las ediciones de admin hechas en el editor** (la copia queda en el servidor).
- Probado: tests (+1: cada fachada tiene imagen, puerta bajo la imagen), `npm run map` (salidas libres), navegador: las 8 fachadas dibujadas (de noche y con lluvia) y entrar por la puerta de las 9 lleva a su interior con el servidor real.
- NO probado: iPhone (rendimiento con imágenes de ~300 px), aspecto de día, colisión al caminar pegado a las fachadas nuevas, el hospital/policía a tamaño pequeño.
- Siguiente: fachadas de casas (`houses_exterior_v2`), edificios altos (`city_buildings_v2`), interiores y props (`street_props_v2`), y las 10 paredes/toldos sueltos de la hoja.

### Casas con fachada (8 dic 2026)
- `tools/import_housefronts.py` corta las 4 casas montadas de `raw/houses_exterior_v2.png` a `fronts/house1..4.png` (`FRONTS`, `free: true`: sin parapeto detrás). Las casas residenciales (`residential()` en `city.ts`) pasan de 6x6 a 5x5 tiles (ancladas igual al suelo) y eligen una de las 4 al azar; la puerta de cada una está donde se ve.
- Probado: tests (192), `npm run map`, navegador: las 4 casas dibujadas y entrar por la puerta de cada una con el servidor real. NO probado: iPhone, de día, casas de apartamentos (siguen con el dibujo antiguo), colisiones pegado a las casas.
- El kit modular (tejados, paredes, porches, buzones) de esa hoja sin usar todavía; las hojas `city_buildings_v2`, `street_props_v2` e interiores siguen pendientes.

### Edificios grandes con fachada (8 dic 2026)
- `tools/import_bigfronts.py` corta de `raw/city_buildings_v2.png` los 7 edificios montados (office, apartments, warehouse, garage, church, school, hotel) a `fronts/`. En uso: **apartments** (2 bloques de Apartments + 1 de decorado, 7x4 tiles), **warehouse** (Depot 11x4 y un almacén de decorado 8x3) y **office** (torre de decorado 7x4). Sin usar aún: garage, church, school, hotel (hay que decidir dónde ponerlos; son anchos y bajos, hace falta rehacer manzanas).
- Probado: tests (192), `npm run map`, navegador: se ven los 3 estilos y se entra por la puerta de Apartments y Depot con el servidor real. NO probado: iPhone, de día, los edificios de decorado de cerca, el arte ampliado ~1,3–2x (se ve algo suave).

### Props de calle nuevos (8 dic 2026)
- `tools/import_street_props.py` corta los sprites de `raw/street_props_v2.png` (blobs opacos) y sobrescribe 64 objetos de `client/public/assets/world/objects/` escalándolos al `w`×`h` ORIGINAL de `world.json` (pegados abajo-centro): el mapa y las colisiones no cambian.
- Cubre farolas, bancos, papeleras, contenedores, buzón, parquímetro, máquinas, puestos, parada de bus, grafitis, vallas, seto, árboles, arbustos, jardineras, rocas, tronco, fuente y estatua.
- No integrado aún: farola doble (el blob sale partido), valla de hierro negra, bicis, rampas, columpios, pozo, canasta, mesa de pícnic, barbacoa, patinete, hidrante, cabina, buzón de prensa, carrito de comida.
- Probado: la hoja de resultados a ojo, `npm test`, typecheck, build y captura en navegador. NO probado en iPhone.

### Muebles de casa nuevos (8 dic 2026)
- `tools/import_home_furniture.py` corta 36 muebles de `raw/interior_home_v2.png` con cajas medidas a mano (esa hoja tiene fondo oscuro opaco, no sirve el alfa) y quita el fondo por color desde el borde. Escala al `w`×`h` original de `world.json`: nada cambia en el mapa.
- Cubre sofá, sillón, tele, estantería, plantas, lámpara, mesa, alfombras, cuadros, cortinas, nevera, cocina, fregadero, mesa, isla, bañera, ducha, váter, lavadora, tocador, camas, armario, mesilla y cómoda.
- Pendiente: escritorio gamer (se rompía el recorte), chimenea, piano, acuario, litera, pósters, guitarras, trastos y las hojas `interior_services/shops/special/floors_walls_v2`.
- Probado: contact sheet de los recortes, `npm test`, typecheck, build. NO probado dentro de una casa en el juego (el teletransporte no entra en interiores; falta entrar por la puerta) ni en iPhone. La cama doble conserva un poco de sombra gris del fondo.

### Muebles de tiendas y banco (8 dic 2026)
- `tools/import_shop_furniture.py` (reutiliza `cut()` de `import_home_furniture.py`) sustituye 15 piezas desde `raw/interior_shops_v2.png`: mostrador y recepción, cajas, perchero, maniquíes, mesa de café, vitrina, estanterías, puerta de cámara, cajas y estantería de almacén.
- Pendiente: expositores de zapatos/gorras, probador, espejo, cafetera, parrilla, coche de exhibición, neumáticos, banco de trabajo, cajeros, bancos de sala, carritos, palés. Y las hojas services/special/floors_walls v2.
- Probado: hoja de recortes a ojo, `npm test`, typecheck, build. NO probado dentro de una tienda en el juego ni en iPhone.

### Muebles de servicios (8 dic 2026)
- `tools/import_service_furniture.py` sustituye 14 piezas desde `raw/interior_services_v2.png`: cama de hospital, desfibrilador (`first_aid`), cinta, banco de pesas, mancuernas, cabina DJ, barra, escenario, sofá esquina, bola de discoteca, taquillas, trofeos, cordón y estantería (`ad_shelf`).
- Probado: entrada real por puerta (mensaje `door`) a una casa y al City Bank: muebles de casa y mostrador se ven bien, sin errores. Hoja de recortes de servicios a ojo; `ad_shelf` no se vio en la hoja (revisar). NO probado en hospital/gimnasio/club dentro del juego ni en iPhone.
- Pendiente: comisaría (celdas, mesas), ayuntamiento, colegio (pupitres, pizarra), biblioteca (mesas), `interior_special_v2`, `interior_floors_walls_v2`.

### Cajas fuertes y escondites (8 dic 2026)
- `tools/import_special_furniture.py` (de `raw/interior_special_v2.png`): `safe` (las del atraco al banco) y `bs_safe_0..3` (4 fotogramas: cerrada, cerrada, humo, abierta), sacos de arena, mesa de mapas y palmera.
- Descartados porque el recorte sale mal: barriles, caja de munición, taquilla, máquina arcade. Pendiente: mansión, ático, almacén, casino, discoteca y `interior_floors_walls_v2`.
- Probado: hoja de recortes a ojo, tests, typecheck, build. NO probado en el juego (la animación de `bs_safe`) ni en iPhone.

### Atraco a cajas, contratos de crimen y policía blindada (9 dic 2026)
- Servidor (`heist.ts`, `robShop`): con arma y junto a una caja (`register`/`arm_register`) dentro de una tienda (no el banco) pulsa E: cobra $150–420, +12 XP, 2 estrellas y un agente entra por la puerta; cada caja tiene 4 min de espera. Constantes `SHOP_ROB_*` en `shared/src/mobs.ts`.
- Contratos diarios nuevos: `mugger` (3 atracos, vale también robar caja, $220) y `heist` (atraco al banco, $600).
- Con 4+ estrellas los agentes nacen con el doble de vida y cuerpo `guard` si existe (`SWAT_STARS`, `SWAT_HP_MULT`).
- Probado: pruebas de servidor nuevas (robo de caja, cooldown, contratos, vida doble). NO probado el prompt «E · Atracar la caja» en el navegador ni en iPhone; el equilibrio de dinero es una primera estimación.

### Fachada de aparcamiento (9 dic 2026)
- Los 2 edificios `garage_industrial` de escenario (zonas de industria/muelles) usan ahora `front: "garage"` (arte ya cortado por `tools/import_bigfronts.py`). `LAYOUT_ART` pasa a `layout4` (el servidor aparta el mapa guardado, con las ediciones del editor, a `city.old-<fecha>.json`).
- Siguen sin usar: `church`, `school` y `hotel` (no hay edificios así en el mapa), y los 12 toldos/paredes de la hoja de tiendas.
- Probado: `npm run map`, tests (195), build, y el PNG a ojo. NO se pudo ver en el juego: el teletransporte de prueba no llegó a esa zona. NO probado en iPhone.

### Playa, calles y parque (9 dic 2026)
- Queja del usuario: playa, calles «repetitivas y feas». `tools/import_beach_props.py` añade 42 objetos NUEVOS `bch_*` (de `raw/beach_park_v2.png`, fondo negro quitado por color) y `tools/import_street_extras.py` 14 `st_*` (hidrante, cabina, kiosco, columpios, parque infantil, balancín, pícnic, barbacoa, canasta, pozo, patinete, puestos) a `world.json`.
- `shared/src/city.ts`: la playa se decora con generador aleatorio PROPIO (semilla fija, no mueve el resto del mapa): sombrillas+tumbonas+toallas, palmeras, tablas, mantas, castillos, conchas, caseta, socorrista, bar tiki, puestos, vóley y barcos/boyas en el mar. Bloque «street life»: 11 % de las baldosas de acera cambian a oscura/musgo/adoquín, alcantarillas y desagües en el asfalto, y mobiliario aleatorio en las aceras. Sunset Park con parque infantil, balancín, pícnic, barbacoa, canasta y pozo.
- `LAYOUT_ART` → `layout5` (se aparta el mapa guardado; se pierden las ediciones del editor, queda copia `city.old-<fecha>.json`).
- Probado: `npm run map`, tests (195), build y capturas en navegador de la playa (3 zonas), Sunset Park, Commercial District y Nightlife. NO probado en iPhone ni el rendimiento con tantos objetos nuevos.
- Pendiente: transiciones suave hierba/acera/arena con `ground_edges_v2` (la playa sigue con arena plana y una franja de espuma), el muelle, y la zona de Southside/puerto.

### Entregarse, robar coches y desguace (10 dic 2026)
- «Hazlo todo» (sistemas): primer bloque. `Heist.surrender` (`server/src/heist.ts`): 1–3 estrellas + agente cerca + no en atraco → multa `min(800, 5 % + 60/estrella)`, estrellas a 0, agentes fuera, teletransporte ante la puerta de la comisaría y 6 s quieto. Botón: tocar el cartel WANTED, o `/entregarse` / `/surrender`. Mensaje `{t:"crime",op:"surrender"}`.
- `CarWorld` (`server/src/cars.ts`): 18 coches aparcados (`npcN`, nombre «Parked») en asfalto de la ciudad. `car enter` junto a uno lo roba: pasa a ser el coche activo del ladrón (`stolen`), +1 estrella; el aparcado vuelve a los 90 s. `car park` de un robado en la zona `Scrapyard` paga 12 % del precio × vida restante; en otro sitio lo abandona. Prompt cliente «E · Robar este coche».
- Constantes en `shared/src/mobs.ts` (`SURRENDER_*`, `NPC_CARS`, `STEAL_STARS`, `CHOP_*`).
- Probado: 2 pruebas de servidor nuevas (entregarse, robar+desguazar), 197 tests, typecheck. NO probado en navegador ni iPhone (el cartel WANTED como botón, el prompt de robar coche, ver los coches aparcados con su arte). Pendiente: persecuciones con coches de policía/helicóptero, escondites, mercado negro, misiones con historia, trabajos, propiedades, día/noche.

### Policía desactivada (10 dic 2026)
- Petición del usuario: quitar policía y estrellas «por ahora». `POLICE_ENABLED = false` en `shared/src/mobs.ts`; `Game.police` lo copia: `addWanted`, `spawnCop` y `spawnCopAt` no hacen nada. Para volver a activarla basta con poner `true`. Los tests de policía/crimen ponen `game.police = true`; hay un test nuevo que comprueba que por defecto no hay estrellas ni agentes.
- `shared/src/jail.ts`: ver «Cárcel de admins» abajo.
- Pedido y rechazado: usar los tilesets de Graal Era (copyright; repo público y producción automática). Propuesto en su lugar el pack CC0 «Zelda-like tilesets and sprites» (opengameart) en una rama aparte.
- Probado: 198 tests, typecheck. NO probado en el navegador ni en iPhone.

### Cárcel de admins (10 dic 2026)
- `ensureJail` (shared/src/jail.ts) añade una celda 14×11 sin puertas al este del mapa (sala y zona segura «Jail», etiqueta CÁRCEL). Se llama al final de `generateCity` y en `server/src/index.ts` para mapas guardados.
- Servidor (`game.ts`): `/jail <nombre> [min] [motivo]` (alias `/carcel`, y `/ban` hace lo mismo en vez de echar); `/unjail` o `/unban` libera. Máximo 7 días. Mapa `jailed` por nombre en minúsculas (vale para invitados) + `inv.jail_until` para cuentas (sobrevive a reinicios). `tickJail` cada segundo: libera al cumplir y devuelve a la celda a quien salga (respawn, teléfono…). Puertas y «salir de casa» bloqueados. No se puede encarcelar a admins. El panel Remote Control lista a los encarcelados en «bans».
- Mensajes nuevos: `{t:"jail",until,reason}` (cartel arriba con cuenta atrás, `#jailbar`) y `{t:"power",kind:"jail",x,y}` (barrotes que caen + chispas + temblor de cámara, dibujado en `jailFx`).
- AdminPanel: botones «Cárcel»/«Liberar» y chips «Cárcel 1h»/«Liberar» por jugador. `window.__game.player()` ahora devuelve también `name` (para pruebas).
- Prompts nuevos en `ASSET_PROMPTS.md` §30 (ciudad moderna en pixel art, rejilla de 16 px ×3): el usuario rechazó los tiles de Kenney por feos; esperamos sus imágenes de ChatGPT.
- Probado: 5 tests nuevos (203 en total), typecheck, build, y en el navegador con dos invitados (admin encarcela → celda + cartel 2:56 + barrotes; /unjail → vuelve a la plaza). Para esa prueba hubo que hacer admin solo al primer invitado (cambio temporal, deshecho). NO probado en iPhone ni con cuentas registradas tras reiniciar el servidor.

### Suelo armonizado (10 dic 2026)
- Queja del usuario (capturas iPhone): el mar tenía franja azul marino / turquesa / azul marino y había baldosas sueltas que no pegaban. Pidió que los tiles se fundan («un poco de tile y seguir»).
- `tools/harmonize_ground.py` (originales en `raw/ground_backup/`): `water_shore` con agua turquesa bajo la espuma, `water_deep` = `water1`, `sidewalk_dark` = `sidewalk1` un 14 % más oscura (era gris azulado).
- `WorldRenderer`: `buildSeaDepth` dibuja un degradado continuo que oscurece el mar con la distancia a la orilla (por tramos de fila, un solo Graphics). Tiles `~soft_*` en el tileset: una baldosa suelta de `SOFT` (musgo, adoquín, pavers, oscura) dentro de acera se pinta como acera con la variante encima y máscara radial suave; `manhole` y `drain` se recortan en redondo sobre asfalto. Funciona también con el mapa guardado en producción (no cambia el mapa, solo cómo se dibuja).
- Probado: typecheck, tests y capturas en navegador (playa y cruce). NO probado en iPhone (rendimiento del degradado incluido).

### Muerte: reaparecer en el sitio y sonido nuevo (10 dic 2026)
- Petición: sonido de muerte «como Graal Era» y revivir donde mueres. No copiamos su sonido (copyright): `player_death` es original, generado con ElevenLabs (`tools/make_sfx.py player_death`: quejido + jingle 8-bit descendente). `GameAudio.death(distancia)` lo toca en cada `died` cercano; si falta el mp3, suena un jingle sintetizado.
- `Game.kill`: al acabar `RESPAWN_MS` el jugador se levanta en su posición; solo si ese punto está bloqueado va a un punto de spawn. Ya no va al hospital. Ojo: se puede «campear» a quien reaparece; si molesta, añadir unos segundos de invulnerabilidad.
- Probado: test nuevo (fake timers), 204 tests, typecheck, navegador (/kill → animación dead → se levanta en 1944,1944, el mp3 carga con 200). NO escuchado el sonido (no hay altavoces aquí) ni probado en iPhone.

### Protección al revivir y poderes de admin (10 dic 2026)
- `Player.god` es ahora un getter: `godMode` (el /god del admin) **o** `shieldUntil` (3 s tras revivir, `SPAWN_SHIELD_MS`). Así todos los caminos de daño que ya miraban `god` respetan la protección. `respawn` lleva `shield` (ms) y el cliente dibuja una burbuja (`shieldFx`).
- Poderes (`Game.power(kind,x,y,n)` → `{t:"power"}` a los cercanos): `/fireworks [n]` (`/fuegos`), `/confetti` (`/confeti`), `/smite <jugador>` (`/rayo`, noquea tras 260 ms; no a admins), `/zap` (solo el rayo, sin daño), `/heal` y `/healall` con brillo verde, y humo + destellos en cada `/tp`/`/goto` del admin (no si va invisible). `jail` usa el mismo mensaje.
- Arte: `tools/import_admin_fx.py` recorta de `raw/events_fx_v2.png` 6 fuegos × 6 fotogramas, confeti y bengala → `client/public/assets/fx/admin_fx.png` (casillas de 96 px, se pinta en ADD). Rayo, burbuja, teletransporte y curación son procedurales.
- Sonidos ElevenLabs nuevos: `firework`, `confetti_pop`, `teleport`, `heal_chime` (el rayo usa `tempest_thunder`). AdminPanel: sección «Poderes», campo «Rayo» y chip «⚡ Rayo» por jugador.
- Probado: 6 tests nuevos (207), typecheck, capturas en navegador de fuegos, rayo, confeti, curación y teletransporte sin errores de consola. NO escuchados los sonidos ni probado en iPhone (rendimiento de los fuegos con muchos jugadores).

### Preparación Play Store (10 dic 2026)
- Borrado de cuenta en el juego (requisito de Google): teléfono → Cuenta → «Borrar mi cuenta» (pide escribir el nombre). Cliente envía `{t:"account",op:"delete",confirm}`; `Game.deleteAccount` sale de la banda, pone `userId=null` (no se vuelve a guardar), echa al jugador con `error code:"deleted"` (el cliente borra la sesión y recarga) y llama `store.deleteUser`: FileStore (usuario, sesiones, amigos, bloqueos, banda), PgStore (DELETE en cascada + bandas vacías), FirestoreStore (usuario, nombre, identidad, sesiones, amigos, bloqueos, banda y el usuario de Firebase Auth).
- Páginas públicas: `client/public/privacy.html` y `borrar-cuenta.html` (ES/EN), enlazadas en Acerca de. Datos descritos según el código real (sin anuncios, sin compras reales, IP solo para limitar intentos, registro de admins solo en memoria). Contacto: «el correo de la ficha de Google Play» (no se pone ningún correo personal en el repo público).
- Manifiesto completado para PWABuilder/TWA (id, scope, descripción, icono adaptable `icon-maskable-512.png`, capturas en `client/public/screenshots/`). Guía paso a paso: `docs/PLAY_STORE.md`. Vite copia `client/public/.well-known/` al build (comprobado), así que el `assetlinks.json` se añadirá ahí cuando el usuario genere el paquete.
- Probado: 2 tests nuevos (209), typecheck, build; navegador con una cuenta registrada (FileStore): botón rojo en Cuenta → prompt → aviso → recarga, y después el login de esa cuenta falla. Las páginas devuelven 200 text/html. NO probado: PgStore ni Firestore reales (sin base de datos aquí), ni un Android real.

### Escaleras y primera planta (10 dic 2026)
- `shared/src/floors.ts` → `ensureUpperFloors(map, meta)` (idempotente; en `generateCity` y en `server/src/index.ts` para el mapa guardado, sin subir `LAYOUT_ART`). Salas con planta: Apartments (×2), Clothing Store, Restaurant, City Bank, Hospital, Neon Club (`UPSTAIRS`).
- En la sala de abajo busca una franja de 2 tiles contra la pared del fondo; si estorban muebles pequeños (`MOVABLE`: plantas, lámparas, alfombras, archivadores…) los quita, nunca cajas, barras, camas ni mostradores. Con el mapa generado quitó: filing, lamp_paper, wardrobe y 3 alfombras.
- La planta se crea al este del mapa (columna nueva), con las mismas paredes y suelo que abajo, muebles propios, etiqueta y zona segura si la de abajo lo es. Puertas `stairs_up_<x>_<y>` («Subir · E») y `stairs_down_<x>_<y>` («Bajar · E»).
- Sprites `stairs_up` / `stairs_down` dibujados por código (`tools/make_stairs.py`, decals planos). Se pueden sustituir por arte de ChatGPT (prompt en ASSET_PROMPTS §31).
- Probado: test nuevo (cada subida tiene bajada y se llega a suelo libre), 210 tests, navegador (Clothing Store: «Subir · E» → 1ª planta → «Bajar» → tienda). NO probado en iPhone ni con el mapa guardado de producción (debería añadirse al arrancar: «map grew: upper floors added»).

### Animaciones con más vida (10 dic 2026)
- `Character.motionFx` (cliente; no toca los sprites del cuerpo): al pasar a `dead` → nube de polvo + anillo (`fallFx`); mientras está muerto → 3 estrellas (`add.star`) girando sobre la cabeza; al levantarse → polvo + estirón (`scaleY` 0,6→1, Back.easeOut); al correr → polvo detrás de los pies cada 170 ms.
- `WorldScene`: el `setScale` de los remotos en cada snapshot se salta mientras hay un tween (si no, cortaba el estirón).
- Ojo: en el móvil el zoom de cámara es 0,5, así que los efectos van al doble de tamaño (las estrellas con Graphics salían de 2 px y no se veían).
- Retroceso del cuerpo al disparar: NO hecho (3 px a zoom 0,5 no se nota; ya hay fogonazo y temblor de cámara).
- Probado: navegador 844×390 (`/kill` a uno mismo → polvo, estrellas, revivir con burbuja; correr → polvo), sin errores de consola. NO probado en iPhone ni con muchos jugadores corriendo a la vez (rendimiento).

### La ciudad de noche + limpieza de playa (10 dic 2026)
- `WorldRenderer.setNight(n, t)`: las ventanas iluminadas (`Light.win`) tienen un umbral propio (`thr`), así que se encienden poco a poco al anochecer; el 45 % «se va a dormir» entre las 01:00 y las 05:15 del ciclo (`sleep` … t<0,22) y cada 6–15 s alguien enciende o apaga una ventana. Transición suave (alpha se acerca 6 % por frame). Las farolas no cambian.
- Solo afecta a los edificios generados con ventanas (`b.windows`); los edificios que son un único sprite no tienen ventanas separadas.
- Servidor: `Game.beachSpots` (tiles de `sand` seca, libres). `spawnTrash` usa la playa el 25 % de las veces → el trabajo de recoger basura también limpia la playa. Test nuevo (211).
- Probado: tests, typecheck, navegador forzando la noche: 38 ventanas; atardecer n=0,2 → 9 encendidas, n=0,5 → 21, noche → 23, madrugada → 14, día → 0; sin errores. NO probado: en iPhone ni el ciclo completo en tiempo real. Pendiente (no hecho): peatones/NPC según la hora y tráfico según la hora.

### Vecinos por la ciudad según la hora (10 dic 2026)
- `shared/src/daytime.ts`: `DAY_LENGTH_MS` (24 min), `dayTime`, `nightFactor` (antes estaban solo en el cliente; ahora el servidor sabe la hora), `WALKERS` (máximos: calle 36, playa 14, noche 10), `walkerShare(role, t)` y `WALKER_SPEED`.
- `server/src/walkers.ts` (`Game.walkers`): vecinos pacíficos aparte de `MobWorld`, así que los golpes, balas y atracos no los tocan. Pasean entre puntos cercanos de acera/plaza (también en zonas seguras), arena o Nightlife; el 18 % de las veces van a un banco libre y se sientan 9–22 s; en la playa se sientan a tomar el sol. Si se atascan, cambian de destino.
- `census` cada 2 s ajusta cuántos hay a la hora: de día mucha gente en la calle, de noche el 25 %; playa solo de media mañana a la tarde; Nightlife solo de noche. Aparecen y se van solo donde ningún jugador lo ve (±960×560 px).
- Snapshot: van en el mensaje `mobs` con `k:"walker"` y `sit`. Cliente (`MobLayer`): sin nombre ni barra de vida, aparecen con fundido y usan la animación `sit`.
- Bancos: el destino es un punto libre delante del banco (el banco es sólido) y al levantarse vuelven a ese punto.
- Probado: 4 tests nuevos (`tests/walkers.test.ts`), typecheck, navegador: plaza y playa (vecinos paseando y sentados en la arena), un vecino sentado en un banco de la calle, sin errores. NO probado: en iPhone, el rendimiento del servidor con muchos jugadores, ni un día completo en tiempo real.

### Trabajo de socorrista (10 dic 2026)
- `shared/src/lifeguard.ts` (constantes y `lifeguardTower`: el objeto `bch_lifeguard` de la playa) y `server/src/lifeguard.ts` (`Game.lifeguard`).
- Turno: junto a la torre (90 px) → E → `{t:"lifeguard",op:"start"}`. Solo con la playa abierta (`walkerShare("beach") > 0.08`, es decir, de día). Dura 4 min; termina al pulsar E otra vez en la torre, al morir, al alejarse más de 2600 px de la torre o al cerrar la playa. Cancela la pizza y la recogida de basura; la pizza se rechaza durante el turno.
- Cada 15–30 s un vecino aparece en el agua (`Walkers.addSwimmer`, `help`) en puntos de mar cerca de la torre, lejos de barcos y boyas (`Lifeguard.sea`). El jugador tiene 45 s para llegar (48 px). Luego el bañista lo sigue (`towedBy`) y, al pisar arena fuera del agua, cobra $90–160 + 12 XP. Si no llega a tiempo, el bañista desaparece y no cobra.
- Cliente: aviso «E · Trabajar de socorrista» / «Terminar turno», marcador con flotador rojo, HUD «Socorrista · m:ss · rescates N», el bañista grita «¡Socorro!» y se ve nadando (`MobLayer.water`). El mensaje `job` lleva `kind` («pizza» o «rescue») para no confundirlo con la entrega de pizza.
- Probado: 5 tests nuevos, todos los tests, typecheck; navegador (con la hora adelantada solo para la prueba, ya revertido): torre → turno → llamada → nadar hasta él → volver a la arena → +$97, sin errores. NO probado: en iPhone (nadar con el joystick hasta el bañista) ni con varios socorristas a la vez.

### Puertas automáticas (10 dic 2026)
- `WorldScene`: al entrar andando o corriendo en el rectángulo de una puerta, se envía `{t:"door"}` solo (el servidor sigue validando igual). Para no rebotar, `doorArmed` solo se rearma cuando estás fuera de todas las puertas; además hay 900 ms de espera.
- Solo cuenta si vas hacia la puerta: `p.dir === door.to.dir` (al entrar se mira al norte y al salir al sur), salvo en escaleras y la puerta de la Combat Zone. E sigue funcionando.
- Probado en el navegador: subir hacia la Gun Shop → dentro; bajar → fuera; pasar de lado por la fachada → no entra. NO probado en iPhone con el joystick.

### Pesca (10 dic 2026)
- `shared/src/fishing.ts`: 12 capturas (`FISH`: basura, comunes… legendaria; algunas solo de día o de noche), `castPoint` (agua a 36 y 64 px delante y tierra bajo los pies), `rollFish(nightFactor)` y `fishMarket(map)` (frente del edificio «FISH MARKET»). Los peces son objetos de la mochila (`fish_<id>`, en `ITEMS`); el álbum es `fishdex_<id>` en el inventario (no ocupa hueco).
- `server/src/fishing.ts` (`Game.fishing`): `{t:"fish",op:"cast"|"reel"|"stop"|"sell"}`. Picada a los 3–9 s y ventana de 0,6–1,2 s según rareza (+300 ms por latencia). Pulsar antes asusta al pez; tarde, se escapa; alejarse 24 px recoge el sedal. Con la mochila llena se devuelve al mar. Legendario: aviso a todo el servidor. El corcho va en el snapshot (`bob`) para que los demás vean tu caña.
- Cliente: caña, sedal y corcho dibujados (`drawFishing`), «¡PICA! · E» grande con vibración, salpicadura, el pez sube sobre tu cabeza y aparece «¡NUEVO!» en el álbum. Fish Market: ventana `FishAlbum` (vender todo + álbum 12 especies). Sonidos ElevenLabs `fish_cast`, `fish_bite` y `fish_catch`.
- Iconos provisionales: `tools/make_fish.py`. Prompt para el arte definitivo en ASSET_PROMPTS §32.
- Probado: 6 tests nuevos; navegador: orilla → «E · Pescar» → «¡PICA!» → E → sardina en la mochila y el álbum → Fish Market «vender ($12)» → ventana del álbum. NO probado: en iPhone (botón E del móvil y la vibración), los sonidos escuchados, ni muchos pescando a la vez.

### Bailes, DJ y fiesta en el Neon Club (10 dic 2026)
- `shared/src/party.ts`: `DANCES` (Saltar, Paso lateral, Giro, Groove), `DANCE_BEAT_MS` 500 (120 BPM), `boothNear` (objeto `dj_booth`: Neon Club, salón de eventos y casas que lo tengan), `DJ_COOLDOWN_MS` 15 s y `PARTY_RADIUS`.
- Servidor: `{t:"dance",move}` → `Player.dance` (en el snapshot; se quita al andar). `{t:"dj",op:"drop"}` junto a la cabina → `djdrop` a los que están cerca (15 s de espera por cabina).
- Cliente: `Character.danceFrame` mueve el cuerpo con el reloj del servidor (`Character.clock`), así todos bailan sincronizados sin enviar nada más. Botones de baile bajo los emotes y tecla B (otra vez = siguiente baile). Dentro de una sala con cabina: música `assets/music/club_loop.mp3` (original, generada con la API de música de ElevenLabs, 32 s en bucle) y focos de colores al ritmo, recortados a la sala con una máscara. Tras un drop: confeti, destello y estrobo durante 3 s.
- Vecinos: nuevo rol `club` (máx. 10; 30 % de día y lleno de noche). Entran y salen por la puerta del club aunque se vea; el 75 % baila al llegar. Los de `night` (calle de Nightlife) bailan a veces.
- Probado: 3 tests nuevos (`tests/party.test.ts`), todos los tests, navegador en el Neon Club: baile con B, música (volumen 0,51), vecinos entrando, prompt del DJ, drop con confeti; las luces no salen de la sala. NO probado: escuchar la música de verdad ni en iPhone (Safari puede pedir un toque antes de sonar).

### Mascotas (10 dic 2026)
- `shared/src/pets.ts`: 4 mascotas (Perro canela $600, Husky $900, Gato naranja $600, Gato negro $900) y `ensurePetShop`, que pone el puesto **Pet Corner** junto al centro de Sunset Park (también en el mapa guardado de producción, desde `server/src/index.ts`).
- Se compran una vez (no se puede tener dos iguales). Se usan desde la mochila: la mascota te sigue; usarla otra vez la manda a casa. No se gasta. Queda guardada en `inv.pet_out` (no ocupa hueco) y vuelve contigo al entrar.
- Servidor: `Player.pet` va en el snapshot (`SnapPlayer.pet`), así los demás ven tu mascota.
- Cliente: `client/src/char/Pet.ts` la dibuja detrás de ti (anda, corre si se queda lejos, se sienta al pararte 1,2 s, aparece a tu lado tras puertas o teletransporte).
- Arte provisional hecho por código: `tools/make_pets.py` → `client/public/assets/pets/`. Prompt para el arte bueno: `ASSET_PROMPTS.md` §33.
- Probado: 3 tests (`tests/pets.test.ts`), todos los tests, navegador: tienda Pet Corner con las 4 mascotas, husky siguiendo y sentándose, gato andando. NO probado: comprar con dinero real de una cuenta en el navegador (el invitado tiene $250; la compra está cubierta por el test), iPhone, ver la mascota de otro jugador con dos navegadores.

### Selfies (10 dic 2026)
- App **Selfie** en el móvil del juego (y tecla P): tu personaje sonríe (emote visible para todos), suena el obturador (`camera_shutter`, ElevenLabs), destello blanco y foto.
- `client/src/ui/Selfie.ts`: captura del canvas (`renderer.snapshot`, sin la interfaz), recorte cercano centrado en ti, marco claro con «URBAN CITY ONLINE», tu nombre, el sitio (sala o distrito) y la fecha.
- «Guardar»: en iPhone abre el menú de compartir (Guardar imagen, WhatsApp…); en ordenador descarga el PNG.
- Icono provisional por código: `tools/make_camera_icon.py` (prompt en `ASSET_PROMPTS.md` §34).
- Probado: navegador (app del móvil y tecla P, foto con marco, descarga del PNG, cerrar devuelve los controles). NO probado: compartir en iPhone real ni el sonido escuchado.

### Tesoros escondidos (10 dic 2026)
- `shared/src/treasure.ts`: 20 cofres junto a árboles, cajas, contenedores… repartidos en una rejilla 4×5 sobre la ciudad (mín. 600 px entre ellos), calculados con semilla fija a partir del mapa. Fuera de salas, casas de jugadores, cárcel y zona de combate.
- El servidor manda la lista en `welcome.treasures` (su mapa es el que cuenta: al arrancar recoloca árboles y el cliente calculaba otros sitios).
- Al pisar uno, el cliente manda `{t:"treasure",i}`; el servidor comprueba distancia (44 px) y que no lo tengas: +$150 y 15 XP, bonus +$600 cada 5, y con los 20: +$5000 y medalla **Explorador** (`inv.medal_explorer`, sale como título en el perfil y se anuncia a todos). Guardado en `inv.treasure_<n>` (no ocupa hueco).
- Cliente `client/src/world/Treasures.ts`: cofre (provisional, `tools/make_treasure.py`, prompt en `ASSET_PROMPTS.md` §35), destello cada 2,6 s que se ve por encima de las hojas, al abrir salto, rayo de luz y monedas.
- Probado: 3 tests (`tests/treasure.test.ts`), navegador: cofre visible junto a un árbol, al pasar por encima +$150 y mensaje «Tesoro escondido 1/20». NO probado: encontrar los 20 a mano en el navegador (sí en el test), iPhone.

### Monopatín y bici (10 dic 2026)
- `shared/src/ride.ts`: Monopatín ($800, 1,4× la velocidad de correr) y Bici ($1500, 1,75×). Puesto **Wheels & Boards** en el Skatepark (`ensureRideShop`, que usa `placeStall`, ahora compartido con Pet Corner).
- Se compran una vez y se usan desde la mochila (montar / bajar), como las mascotas; se recuerda en `inv.ride_out`.
- Servidor: la velocidad extra solo vale fuera de salas (`inRoom`) y fuera del agua; `validateMove` la comprueba como siempre. Dentro de un edificio no te deja montar.
- Cliente: `Character.applyRide` dibuja la tabla / la bici (vista lateral o frontal) y levanta al jugador; con bici mirando al sur, la rueda va delante. Te deslizas (anim «idle») y se ve igual en los demás jugadores.
- Arte provisional por código: `tools/make_rides.py` → `client/public/assets/rides/` (prompt en `ASSET_PROMPTS.md` §36).
- Probado: 3 tests (`tests/ride.test.ts`: compra, a pie 100 px en 200 ms se corrige, en bici se acepta, al bajar vuelve a corregirse, no en interiores), navegador: tienda con los dos, monopatín y bici dibujados en las 3 vistas. NO probado: comprar y montar de verdad en el navegador con una cuenta con dinero (el invitado tiene $250), iPhone.

### Tiempo: lluvia, tormenta y niebla (10 dic 2026)
- `shared/src/weather.ts`: `weatherAt(now)` en tramos de 5 min con el reloj del servidor (los mismos tramos de lluvia que antes; un tercio son tormenta; 10 % niebla). Cliente y servidor lo calculan igual, sin mensajes.
- Servidor: con lluvia los peces raros/épicos/legendarios pican ×2,2 (tormenta ×3) (`rollFish(n, r, rareBoost)`); la playa se vacía (85 % menos bañistas). El socorrista sigue abierto de día.
- Cliente: tormenta con más lluvia inclinada, cielo más oscuro, rayos (doble destello) y trueno (`thunder`, ElevenLabs). Charcos en asfalto y aceras con gotas que hacen ondas. Niebla con nubes suaves que pasan. Mensaje en el chat cuando cambia el tiempo. `scene.skyOverride` fuerza el cielo solo en pantalla para pruebas.
- Probado: 2 tests (`tests/weather.test.ts`), navegador forzando tormenta, niebla y despejado. NO probado: el trueno escuchado, rendimiento en iPhone con lluvia fuerte.

### Eventos sorpresa (10 dic 2026)
- `shared/src/events.ts` + `server/src/events.ts` (`CityEvents`): uno cada 8–14 min (el primero a los 4–8 min de arrancar), anunciado a todos y añadido arriba en Móvil > Mapa como «EVENTO · …».
  - **Cofre dorado** (5 min): en un escondite al azar (`hidingSpots`), con columna de luz. El primero que lo pisa gana $1000–2500 y 30 XP.
  - **Camión de helados** (3 min): furgoneta en una zona animada; E = un helado gratis por persona (objeto `icecream`, cura 30). Suena una melodía (`icecream_jingle`, ElevenLabs).
  - **Concierto en Central Plaza** (3 min): escenario con focos y notas; suena la música del club; quien baile cerca recibe $15 y 2 XP cada 10 s.
- Admin: `/sorpresa gold|icecream|concert` lo lanza ya (`/event` ya era el del salón de eventos).
- Arte provisional por código: `tools/make_events.py` → `client/public/assets/events/` (prompt en `ASSET_PROMPTS.md` §37).
- Probado: 4 tests (`tests/events.test.ts`), navegador con los tres eventos (cofre: +dinero y desaparece; helado en la mochila; propina bailando, música 0,63). NO probado: varios jugadores corriendo a por el cofre a la vez, sonidos escuchados, iPhone.

### Carreras sobre ruedas (10 dic 2026)
- `server/src/race.ts`: `RaceWorld` ahora tiene modo `kind: "car" | "wheels"`. `Game.wheelRace` es la de bici/monopatín: salida en el Skatepark, 3 controles en distritos a 600–2600 px ordenados en vuelta y regreso a la salida (unos 7300 px).
- Solo cuentan los que van montados (bici o monopatín, fuera de edificios y del agua). Inscripción $50; el ganador se lleva el bote + $200 si hay rivales, o recupera la inscripción + $100 si corre solo (contrarreloj). Récord de tiempo en memoria (se reinicia con el servidor) y `inv.wheel_wins`.
- Se abre sola cada 8–14 min (la primera a los 9 min) o con `/carrera` (admin). Círculo rosa de salida y controles azules; aparece en Móvil > Mapa como «CARRERA · …».
- Probado: 2 tests (`tests/wheelrace.test.ts`), navegador: `/carrera`, aviso, destino en el mapa y círculo de salida. NO probado: una carrera completa conduciendo de verdad en el navegador (sí en el test), varios corredores a la vez.

### Torneo de pesca (10 dic 2026)
- `FishTourney` en `server/src/fishing.ts`: uno cada 30–45 min (el primero a los 12–20 min de arrancar) o con `/torneo` (admin). Dura 10 min; cuenta la mejor pieza (por precio) de cada jugador. Al acabar: $1500 / $800 / $400 a los tres primeros (si siguen conectados), XP y `inv.tourney_wins` al ganador. Aviso cuando alguien pasa a liderar.
- Mensaje `{t:"tourney", on, until, top}`; el cliente muestra un cartel arriba con la cuenta atrás y el top 3 (`Hud.setTourney`, solo texto: los nombres no se meten como HTML).
- Probado: 2 tests (`tests/tourney.test.ts`), navegador: `/torneo`, aviso y cartel con la cuenta atrás. NO probado: pescar de verdad durante un torneo en el navegador (el reparto sí en el test).

### Logros y títulos (10 dic 2026)
- `shared/src/medals.ts`: 11 medallas (pescador 25 peces, maestro pescador 12 especies, campeón de torneo, buscatesoros 5 cofres, explorador 20, socorrista 10 rescates, bailarín 10 propinas de concierto, DJ 5 temas, corredor 1 carrera sobre ruedas, velocista 10, amigo de los animales con mascota). Se calculan desde `inv` (contadores nuevos: `rescues_total`, `concert_tips`, `dj_drops`; ya había `wheel_wins`, `tourney_wins`, tesoros).
- Servidor: `checkMedals(p)` en cada `save()` avisa (`{t:"medal"}`) solo de las nuevas (al entrar se cargan sin aviso). `{t:"wear", medal}` elige título (solo si lo tienes); va en el snapshot como `wear`.
- Cliente: app y pestaña «Logros» en el móvil con barras de progreso y botón «Usar título»; el título sale en dorado «…» bajo el nombre (solo texto). Confeti y sonido al ganar una.
- Probado: 2 tests (`tests/medals.test.ts`), navegador: abrir 5 cofres → aviso de medalla, pestaña Logros, título puesto. NO probado: iPhone, otro jugador viendo el título.

### Récords de la semana (10 dic 2026)
- `shared/src/weekly.ts` + `server/src/weekly.ts` (`Weekly`): cuenta por cuenta registrada los peces, cofres, rescates y carreras ganadas (sobre ruedas siempre; de coches solo con rivales) de la semana (lunes 00:00 UTC). Se guarda en `kv "weekly"`.
- El lunes, los tres primeros de cada récord ganan $3000 / $1500 / $750; a quien no esté conectado se le guarda y lo cobra al entrar. Aviso a todos con los ganadores.
- Cartel en Central Plaza (esquina sureste; E · Récords de la semana) y app «Récords de la semana» en el móvil: top 5 de cada récord, cuenta atrás y ganadores de la semana pasada. Nombres solo como texto.
- Arte provisional por código: `tools/make_records_board.py` (prompt en `ASSET_PROMPTS.md` §38). El cartel es decorativo: no bloquea el paso.
- Probado: 2 tests (`tests/weekly.test.ts`: semanas desde el lunes, ranking sin invitados, premios, cobro al volver), navegador: cartel, aviso «E · Récords de la semana», pantalla con datos de prueba (un nombre con `<b>` sale como texto). NO probado: el cambio de semana real en producción, iPhone.

### Cuidar a la mascota (10 dic 2026)
- Objeto `petfood` (Comida para mascota, $25) en el Pet Corner. Usarla con la mascota fuera la deja contenta 12 h (`inv.pet_fed` = minuto de la última comida; `petHappy`).
- `server/src/petcare.ts` (`PetCare`): una mascota contenta que pasea contigo (te has movido en los últimos 10 s) encuentra $5–25 cada 2–3 min. Trucos `{t:"pet", op:"trick", trick}` (sentado / salta / vuelta, 1 cada 1,5 s) que ven todos los de alrededor (`{t:"pettrick"}`).
- Cliente: app «Mascota» en el móvil (solo si tienes una): estado, «Dar de comer», trucos. `Pet.trick` anima sentarse, saltar, girar y comer (corazones); moneda con brillo y «+$».
- Admin: `/mascota` da un husky y 3 comidas (para probar).
- Arte provisional por código: `tools/make_petfood.py` (prompt §39).
- Probado: 2 tests (`tests/petcare.test.ts`), navegador: `/mascota`, app Mascota, dar de comer (comida 3→2, «Contento · 12 h»), salto visible. NO probado: encontrar monedas paseando en el navegador (sí en el test), iPhone.

### Trucos y colores sobre ruedas (10 dic 2026)
- `server/src/ridetricks.ts` (`RideTricks`):
  - **Pintar**: `{t:"ride", op:"paint", ride, color}` junto a Wheels & Boards, $150; guarda `inv.ridecol_<ride>`; el snapshot lleva `rideCol` y todos ven el color.
  - **Trucos**: `{t:"ride", op:"trick", trick}` montado dentro del Skatepark (ollie 10, kickflip 20, 360 30 puntos; ×nº en la cadena hasta ×5; 1 cada 1,1 s; la cadena se corta a los 3 s). Un combo de 3+ trucos paga puntos/10 dólares, como mucho $300 por hora. Récord personal `inv.skate_best`; medalla nueva «Skater» (combo de 300).
- Cliente: aviso «E · Truco (…)» en el Skatepark (va rotando ollie → kickflip → 360); salto, tabla que gira o voltea, texto con los puntos y sonido `skate_trick` (ElevenLabs). App «Bici y monopatín» en el móvil con 8 colores y tu mejor combo.
- Arte: `tools/make_rides.py` ahora saca una copia de cada vista por color (`<ride>_<vista>_<color>.png`).
- Admin: `/ruedas` da monopatín y bici (para probar).
- Probado: 2 tests (`tests/ridetricks.test.ts`: pintar solo en la tienda y pagando, trucos solo en el Skatepark montado, puntos de la cadena, tope por hora), navegador: 3 trucos → «Combo de 3 trucos: 140 puntos · +$14», pintar de verde en la tienda (textura `ride_skateboard_front_green`). NO probado: sonido escuchado, iPhone (el botón E del móvil sirve para el truco), la bici pintada en vista lateral.

### Mercado: peces y objetos de la mochila (10 dic 2026)
- `server/src/market.ts`: nuevo tipo de oferta `item` (`item: "i:<id>"`, `qty`). Se pueden vender peces, café, bebida energética, pizza, botiquín, helado y comida de mascota (`marketSellable`). Se retiran de la mochila al ponerlos a la venta; comprar o recuperarlos exige sitio en la mochila (máx. 20 por pila y huecos libres). Mismo 5 % de comisión y cobro diferido que armas y coches. Solo cuentas registradas.
- Móvil > Mercado: en el desplegable salen tus objetos con «(tienes N)» y una casilla de cantidad; las ofertas de objetos muestran su icono y «×N».
- Probado: 2 tests (`tests/marketitems.test.ts`), navegador con una cuenta local de prueba: poner 2 comidas de mascota a $60 (quedan 1 en la mochila, la oferta sale con icono). NO probado: comprar desde otra cuenta en el navegador (sí en el test), iPhone.
- Nota: `tests/server.test.ts` falló una vez con la máquina cargada y pasó 5 veces seguidas; parece un test sensible al tiempo (no lo he tocado).

### Fiestas en casa (10 dic 2026)
- `shared/src/homeparty.ts` + `server/src/homeparty.ts` (`HomeParties`): `{t:"home", op:"party"}` abre tu casa 15 min (luego 30 min de descanso). Aviso a toda la ciudad y lista `{t:"parties"}` para todos.
- Durante la fiesta cualquiera con cuenta puede entrar (Móvil > Vivienda > Fiestas > Ir) aunque no sea amigo; entra directamente al salón. Los invitados que bailan ganan 2 XP cada 15 s. El anfitrión guarda su récord de invitados (`inv.party_guests_best`); medalla nueva «Anfitrión» (3 a la vez).
- Cliente: bloque «Fiestas» arriba en Vivienda; dentro de una casa en fiesta suenan la música del club y salen las luces de colores (las mismas del Neon Club, recortadas al suelo de la casa).
- Ojo: `shared/src/party.ts` es el de los bailes y el DJ; lo de las casas va en `homeparty.ts`.
- Probado: 1 test (`tests/homeparty.test.ts`: sin fiesta un desconocido no entra, con fiesta sí, XP bailando, récord de invitados, fin y descanso), navegador con dos cuentas locales: anfitrión monta la fiesta, el otro la ve en Vivienda, pulsa Ir, entra con luces y música (volumen 0,5). NO probado: varias fiestas a la vez, iPhone, música escuchada.

## Suelo compuesto: manzana de la plaza (25 dic 2026, rama `claude/plaza-suelo-v3`, sin fusionar)
- Queja del usuario: «los tiles no me gustan nada». Causa: cada baldosa iba suelta (grieta repetida, juntas oscuras, sin bordillos, cuadros al azar, 4 suelos en una pantalla). Prueba en UNA manzana antes de extenderlo.
- `client/src/world/StreetGround.ts`: dibuja `STREET_AREA` (`shared/src/street.ts`, plaza + calles de alrededor, 29×29) como una sola imagen: losas lisas, bordillos (rebajados en los pasos de cebra), remate de piedra en el césped y sombra bajo objetos y fachadas. Solo cambia el dibujo; el mapa y las colisiones son los mismos. Las variantes (musgo, oscura, adoquín suelto) se pintan como losa normal. Se repinta si un admin edita.
- Arte: `tools/import_pave.py` recorta 11 piezas de `raw/ground_edges_v2.png` y `raw/city_ground_v2.png` a `assets/world/pave/`. Nada inventado.
- `shared/src/plaza.ts` (`ensurePlazaBeds`, marca `plaza-beds-v1`): 4 jardines en las esquinas; llega a mapas guardados sin borrar ediciones. No sube `LAYOUT_ART`.
- Joystick: `cardinalFacing` (`client/src/input/direction.ts`) con histéresis: no parpadea entre dos direcciones cerca de la diagonal; se ilumina la flecha de la dirección real. El pad de ataque usa la misma regla.
- **Probado**: 266 pruebas, typecheck, build; Chromium emulando móvil 844×390: antes/después, mapa guardado antiguo con una edición (se conserva), repintado al editar, dedo temblando a 45° (0 cambios de dirección), sin errores de página.
- **NO probado**: iPhone real, rendimiento en móvil, de noche, PostgreSQL.
- (Extendido después a toda la ciudad: ver la sección siguiente.)

## Suelo compuesto en toda la ciudad e interiores (25 dic 2026, misma rama, sin fusionar)
- El usuario aprobó el estilo de la plaza y pidió extenderlo «a todo, hasta los interiores».
- `StreetGround` pinta ahora todo el mapa en trozos de 12×12 baldosas alrededor de la cámara y los reutiliza (unos 12 en pantalla de móvil, unos 4 ms cada uno en escritorio). `shared/src/street.ts` dice qué es cada baldosa. Césped, arena y agua se repiten cada 2 baldosas; hierba, arena y grava se funden; espuma en la orilla; muelle de tablones; bordillos; remates.
- Interiores: suelos `in_*` menos chillones, sombra junto a las paredes, marco oscuro de sección, luz bajo las ventanas y sombra bajo los muebles.
- `shared/src/cozy.ts` (`ensureCozyCity`, marca `cozy-v1`): 159 muebles y alfombras más en salas de la ciudad (no en viviendas de jugadores), tejados de césped → teja, rótulo «Central Plaza» separado. Llega a mapas guardados una vez, sin tocar ediciones.
- Edificios: tejado solo del ancho de la fachada (adiós al parche oscuro del banco), tejados planos lisos, toldos (`raw/shops_exterior_v2.png`) en tiendas pequeñas.
- Fallo anterior arreglado: la capa de noche medía 10×10 px hasta cambiar el tamaño de la pantalla, así que la noche no oscurecía.
- Ojo en el editor: las variantes sueltas de acera (musgo, oscura) se ven como losa normal a propósito.
- **Probado**: 269 pruebas (nueva: en cada sala se llega a todas las puertas, escaleras y mostradores), typecheck, build; Chromium 844×390 táctil emulado: plaza, playa, combate, café, banco, gimnasio, casa, vivienda propia y jardín, noche, lluvia, mapa guardado antiguo; capturas de toda la ciudad y de las salas; sin errores de página.
- **NO probado**: iPhone real y su rendimiento, varios jugadores a la vez, PostgreSQL/Firestore.
- Pendiente: edificios hechos por piezas (gimnasio, Neon Club, HQ, Diner, tiendas de Southside) sin fachada ilustrada propia (prompt en ASSET_PROMPTS §40); primeros 10 minutos de juego.

## Misión inicial: Nico (25 dic 2026, rama `claude/mision-inicial`, sin fusionar)
- Sustituye a la tarjeta «Primeros pasos». Siete pasos (`shared/src/intro.ts`): hablar con Nico en la plaza, repartir una pizza, comprar un arma, vencer a un matón, romper una puerta de la base, banda (se puede dejar para después) y volver.
- `server/src/intro.ts` decide cada paso con acciones ya validadas (`inv.intro`, 100 = terminada). Paga $400 al caer la puerta y $100 al final, una vez y solo a cuentas registradas; medalla «Del barrio» (`intro_won`). Las medallas nuevas van SIEMPRE al final de `MEDALS`.
- Quien ya jugaba (armas, bajas, más de 1 h o tutorial cobrado) no la ve. Se puede saltar.
- Cliente: `ui/Intro.ts` (tarjeta y panel de Nico), flecha junto al jugador y marca en el minimapa (`introTarget` sabe salir de una sala y entrar en otra). Textos en 4 idiomas.
- El cartel del reparto ya no se pisa con el chat (`has-job`). `tools/smoke-profile-phone.mjs` esperaba 19 apps y hay 22.
- **Probado**: 274 pruebas, typecheck, build; Chromium 844×390 táctil: la misión entera con una cuenta y el inicio como invitado, sin errores.
- **NO probado**: iPhone real, terminarla con PostgreSQL/Firestore, jugadores nuevos de verdad.
