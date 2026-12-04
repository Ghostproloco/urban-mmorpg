#!/usr/bin/env bash
# Auto-despliegue de Urban City (lo lanza un temporizador de systemd cada minuto).
#  - Mira si hay algo nuevo en la rama main de GitHub. Si no, no hace nada.
#  - Solo documentación/pruebas/herramientas: git pull y listo (no reinicia).
#  - Cambios del juego (client/, shared/, server/src/, dependencias): instala dependencias, compila el cliente en una carpeta
#    aparte, arranca el servidor NUEVO en un puerto de prueba (sin base de datos real), comprueba que responde y sirve la web,
#    y SOLO ENTONCES cambia la carpeta del cliente y reinicia el servicio. Si algo falla en cualquier paso, vuelve a la versión anterior.
#  - Un commit que falla se marca como "malo" y no se reintenta cada minuto (hasta que llegue otro commit).
#  - No toca archivos de systemd ni la configuración secreta: si cambian los unit files, avisa para instalarlos a mano.
# Variables opcionales (para pruebas): REPO_DIR BRANCH HEALTH_URL RESTART_CMD INSTALL_CMD BUILD_CMD STATE_DIR SMOKE_PORT WEBHOOK_URL
set -u
REPO_DIR="${REPO_DIR:-/opt/urbancity}"; BRANCH="${BRANCH:-main}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:2600/api/health}"
RESTART_CMD="${RESTART_CMD:-sudo systemctl restart urbancity}"
INSTALL_CMD="${INSTALL_CMD:-npm ci --no-audit --no-fund --ignore-scripts}"
BUILD_CMD="${BUILD_CMD:-npm -w client run build -- --outDir dist-next --emptyOutDir}"
STATE_DIR="${STATE_DIR:-/var/tmp/urbancity-autoupdate}"
SMOKE_PORT="${SMOKE_PORT:-2599}"

notify() {
  echo "$(date -Is) $1"
  [ -n "${WEBHOOK_URL:-}" ] || return 0
  local j; j=$(printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g')
  curl -fsS -m 8 -H 'Content-Type: application/json' -d "{\"content\":\"$j\"}" "$WEBHOOK_URL" >/dev/null 2>&1 || true
}
healthy() { curl -fsS -m 3 "$1" 2>/dev/null | grep -q '"ok":true'; }
wait_healthy() { local i; for i in $(seq 1 "${2:-15}"); do sleep 1; healthy "$1" && return 0; done; return 1; }

# compila a client/dist-next y, si va bien, lo cambia por client/dist (la web nunca se queda a medias)
build_and_swap() {
  rm -rf client/dist-next
  eval "$BUILD_CMD" >/dev/null 2>&1 || return 1
  [ -f client/dist-next/index.html ] || return 1
  rm -rf client/dist-old
  [ -d client/dist ] && mv client/dist client/dist-old
  mv client/dist-next client/dist
}

main() {
  mkdir -p "$STATE_DIR"
  exec 9>"$STATE_DIR/lock"; flock -n 9 || return 0           # una sola ejecución a la vez (los procesos hijos cierran el fd 9: 9>&-)
  cd "$REPO_DIR" 2>/dev/null || return 0
  git fetch -q origin "$BRANCH" 2>/dev/null || return 0       # sin red: se reintenta al minuto
  local NEW OLD; NEW=$(git rev-parse "origin/$BRANCH" 2>/dev/null) || return 0; OLD=$(git rev-parse HEAD)
  [ "$NEW" = "$OLD" ] && return 0
  [ "$(cat "$STATE_DIR/bad" 2>/dev/null)" = "$NEW" ] && return 0
  local CH SHORT SUBJ; CH=$(git diff --name-only "$OLD" "$NEW")
  git checkout -q "$BRANCH" 2>/dev/null
  if ! git merge --ff-only -q "origin/$BRANCH" 2>/dev/null; then
    echo "$NEW" > "$STATE_DIR/bad"; notify "🚨 Auto-despliegue: no puedo actualizar a ${NEW:0:7} (hay cambios locales en el servidor). Revisa: cd $REPO_DIR && git status"; return 0
  fi
  SHORT=${NEW:0:7}; SUBJ=$(git log -1 --format=%s)

  if echo "$CH" | grep -qE '^(client|shared)/|^server/(src/|package(-lock)?\.json)|^package(-lock)?\.json$|^tsconfig\.base\.json$'; then
    local rollback; rollback() { git reset -q --hard "$OLD"; eval "$INSTALL_CMD" >/dev/null 2>&1; build_and_swap >/dev/null 2>&1; }
    fail() { rollback; echo "$NEW" > "$STATE_DIR/bad"; notify "🚨 Auto-despliegue: $SHORT NO se ha instalado ($1). Sigue la versión anterior ${OLD:0:7}. Cambio: $SUBJ"; }
    if ! eval "$INSTALL_CMD" >/dev/null 2>&1; then fail "fallo al instalar dependencias"; return 0; fi
    if ! build_and_swap; then fail "no compila el cliente"; return 0; fi
    # prueba de humo: la versión nueva debe arrancar, responder y servir la web en un puerto aparte, sin tocar la base de datos real
    mkdir -p "$STATE_DIR/smoke"
    ( PORT="$SMOKE_PORT" STORE_BACKEND=legacy DATABASE_URL= DATA_FILE="$STATE_DIR/smoke/users.json" MAP_FILE="$STATE_DIR/smoke/map.json" \
      exec node --import tsx server/src/index.ts >/dev/null 2>&1 9>&- ) & local SP=$!
    local ok=0
    if wait_healthy "http://127.0.0.1:$SMOKE_PORT/api/health" 15 \
       && curl -fsS -m 3 "http://127.0.0.1:$SMOKE_PORT/" 2>/dev/null | grep -q '<title>' \
       && curl -fsS -m 3 "http://127.0.0.1:$SMOKE_PORT/api/map" 2>/dev/null | grep -q '"palette"'; then ok=1; fi
    kill "$SP" 2>/dev/null; wait "$SP" 2>/dev/null
    if [ "$ok" != 1 ]; then fail "no arranca en la prueba de humo"; return 0; fi
    $RESTART_CMD >/dev/null 2>&1 9>&-
    if ! wait_healthy "$HEALTH_URL" 25; then
      $RESTART_CMD >/dev/null 2>&1 9>&- || true; rollback; $RESTART_CMD >/dev/null 2>&1 9>&- || true
      echo "$NEW" > "$STATE_DIR/bad"
      if wait_healthy "$HEALTH_URL" 25; then
        notify "🚨 Auto-despliegue: $SHORT se reinició pero no respondía. VUELTA ATRÁS a ${OLD:0:7} (ya responde). Cambio: $SUBJ"
      else
        notify "🆘 Auto-despliegue: $SHORT falló y tras la vuelta atrás a ${OLD:0:7} el servidor TAMPOCO responde. Entra por Termius: journalctl -u urbancity -n 50"
      fi
      return 0
    fi
    notify "🚀 Urban City actualizado a $SHORT (servidor reiniciado): $SUBJ"
  else
    notify "📄 Urban City $SHORT (solo documentación/herramientas, sin reiniciar): $SUBJ"
  fi
  echo "$NEW" > "$STATE_DIR/last"
  if echo "$CH" | grep -qE '^server/deploy/.*\.(service|timer)$'; then
    notify "ℹ️ Cambiaron archivos de systemd en server/deploy/: instálalos a mano en Termius (ver server/DEPLOY.md)."
  fi
}
main "$@"; exit $?
