#!/usr/bin/env bash
# Actualiza Urban City desde GitHub (rama main), recompila el cliente y reinicia el servicio.
# Uso:  bash /opt/urbancity/server/deploy/update.sh
set -euo pipefail
cd /opt/urbancity
BRANCH="${BRANCH:-main}"
echo "== descargando $BRANCH"
git fetch -q origin "$BRANCH"
git checkout -q "$BRANCH"
git reset -q --hard "origin/$BRANCH"
echo "== instalando dependencias"
npm ci --no-audit --no-fund --loglevel=error
echo "== compilando el cliente"
npm run build --silent >/dev/null
echo "== reiniciando"
sudo systemctl restart urbancity
for i in $(seq 1 20); do
  if curl -fs http://127.0.0.1:2600/api/health >/dev/null; then
    echo "OK: $(curl -s http://127.0.0.1:2600/api/health)  ($(git log -1 --format='%h %s'))"
    exit 0
  fi
  sleep 1
done
echo "ERROR: el servidor no responde. Mira: journalctl -u urbancity -n 50" >&2
exit 1
