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

### Pendiente (siguientes fases)
- Fase 3: selección de cabeza/cuerpo/color en la creación de personaje (solo hay 1 cabeza y 1 cuerpo), outfits guardados.
- Editor de mapas para admins (pincel, borrador, capas, colisión, puertas, spawns, deshacer, guardar/cargar JSON).
- Fase 4: inventario, equipo (sombreros, armas como capas), tiendas, economía, armas a distancia y recarga.
- Fase 5: bandas, viviendas con muebles, trabajos (pizza, pesca, basura…), amigos, mensajes privados, emotes.
- Fase 6: sonido, lluvia, partículas, panel de admin web, optimización, despliegue.
- Faltan gráficos: ver `ASSET_PROMPTS.md` (muebles de interior, sombreros, armas, NPCs, coches, muelle).
- La fuente del letrero y nombres es del sistema; se puede cambiar por una pixel art libre.
