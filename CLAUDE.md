# Urban City Online · instrucciones para quien trabaje en este repositorio
Lee primero `NOTAS.md` (estado, pruebas, pendientes) y `README.md` (estructura y cómo añadir recursos).

## Cómo trabajar con la persona dueña del proyecto
- Habla **español**, claro y directo. Casi todo lo hace **desde el iPhone**: pasos cortos.
- Cuando haga falta una imagen nueva, **no la inventes**: escribe un prompt para ChatGPT
  (en inglés, con el mismo estilo que `ASSET_PROMPTS.md`) y añádelo a ese archivo.
- Termina cada tarea diciendo **qué probaste y qué NO probaste**. No inventes resultados.
- Nunca pidas ni pegues secretos (contraseñas de base de datos, tokens) en el chat ni en el repo.
- Anota en `NOTAS.md` lo que hagas y lo que quede pendiente.

## Reglas técnicas
- Todo lo que decide el juego (movimiento, daño, dinero, inventario, puertas) se valida en el **servidor**.
- Los gráficos salen de `raw/` mediante `tools/`. No uses emojis ni rectángulos como sustitutos de sprites.
- Tras cambiar `shared/src/city.ts` ejecuta `npm run map` (hay una prueba que lo exige).
- Pruebas: `npm test`. Prueba en navegador con Playwright (`require('playwright')`): `npm run build`,
  `DEV_COMMANDS=1 npm start`, abrir `http://localhost:2567`, pulsar `#a-guest`.
  `window.__game` expone `player()`, `remotes()`, `online()` y `teleport(x, y)` para las pruebas.
- No uses gráficos, nombres, mapas ni logos de juegos existentes.
