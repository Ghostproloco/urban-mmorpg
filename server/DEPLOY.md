# Urban City · publicar en city.legendcourt.com

Mismo servidor que Legend Court (Hetzner, usuario `admin`, Termius). Va **aparte**: carpeta `/opt/urbancity`,
servicio `urbancity`, puerto interno **2600** (Legend Court usa 2567), base de datos PostgreSQL `urbancity`,
nginx con su propio archivo. No toca nada de Legend Court.

## 0. DNS (en la web donde compraste el dominio)
Averigua la IP del servidor (en Termius): `curl -4 -s ifconfig.me`
Añade un registro **A**: nombre `city`, valor esa IP. Comprueba (puede tardar unos minutos):
`getent hosts city.legendcourt.com` → debe salir la misma IP.

## 1. Clave de solo lectura para este repositorio
La clave que ya existe solo vale para Legend Court; esta va con un alias propio (`github-urban`).
```bash
ssh-keygen -t ed25519 -f ~/.ssh/urbancity_deploy -N "" -C "urbancity-deploy" -q
printf '\nHost github-urban\n  HostName github.com\n  IdentityFile ~/.ssh/urbancity_deploy\n  IdentitiesOnly yes\n' >> ~/.ssh/config
cat ~/.ssh/urbancity_deploy.pub
```
Copia esa línea → GitHub → `urban-mmorpg` → Settings → Deploy keys → Add deploy key (título `servidor`, **sin** "Allow write access").
```bash
ssh -T git@github-urban 2>&1 | head -1      # debe decir "successfully authenticated"
```

## 2. Código y compilación
```bash
sudo mkdir -p /opt/urbancity && sudo chown admin:admin /opt/urbancity
git clone -b main git@github-urban:Ghostproloco/urban-mmorpg.git /opt/urbancity
cd /opt/urbancity && npm ci --no-audit --no-fund && npm run build
mkdir -p server/data/maps
```
`npm run build` tarda 1-2 minutos. Al final debe salir `✓ built in ...`.

## 3. Base de datos y configuración (la contraseña se genera aquí y no se ve nunca)
```bash
sudo mkdir -p /etc/urbancity && sudo cp /opt/urbancity/server/deploy/env.example /etc/urbancity/server.env
PW=$(openssl rand -hex 24)
sudo -u postgres psql -qc "CREATE ROLE urbancity LOGIN PASSWORD '$PW';"
sudo -u postgres createdb -O urbancity urbancity
echo "DATABASE_URL=postgres://urbancity:$PW@127.0.0.1:5432/urbancity" | sudo tee -a /etc/urbancity/server.env >/dev/null
unset PW
sudo chown admin:admin /etc/urbancity/server.env && sudo chmod 600 /etc/urbancity/server.env
```

## 4. Servicio
```bash
sudo cp /opt/urbancity/server/deploy/urbancity.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now urbancity
sleep 4; curl -s http://127.0.0.1:2600/api/health
```
Debe salir `{"ok":true,"players":0}`. Si no: `journalctl -u urbancity -n 40`.

## 5. nginx + HTTPS
```bash
sudo cp /opt/urbancity/server/deploy/nginx-city.conf /etc/nginx/sites-available/urbancity
sudo ln -sf /etc/nginx/sites-available/urbancity /etc/nginx/sites-enabled/urbancity
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d city.legendcourt.com
```
`nginx -t` debe decir `syntax is ok` y `test is successful`. Certbot pide confirmar y termina con `Successfully deployed certificate`.

## 6. Jugar y hacerte admin
Abre `https://city.legendcourt.com`, pulsa **Register** con tu nombre. Luego (cambia TUNOMBRE):
```bash
sudo -u postgres psql urbancity -c "UPDATE users SET role='admin' WHERE lower(name)=lower('TUNOMBRE');"
```
Debe salir `UPDATE 1`. Cierra sesión y vuelve a entrar: verás el engranaje del editor de mapas.

## Actualizar (cuando haya cambios en main)
```bash
bash /opt/urbancity/server/deploy/update.sh
```
Termina con `OK: {"ok":true,...}` y el último cambio.

## Mirar que va bien
| Qué | Comando |
|---|---|
| Estado | `systemctl status urbancity` |
| Registros | `journalctl -u urbancity -f` |
| Memoria | `systemctl show urbancity -p MemoryCurrent` (límite 350 MB) |
| Copia de la base de datos | `sudo -u postgres pg_dump urbancity > ~/urbancity-$(date +%F).sql` |

## Quitarlo del todo
```bash
sudo systemctl disable --now urbancity && sudo rm /etc/systemd/system/urbancity.service
sudo rm /etc/nginx/sites-enabled/urbancity /etc/nginx/sites-available/urbancity && sudo systemctl reload nginx
sudo -u postgres dropdb urbancity && sudo -u postgres dropuser urbancity
sudo rm -r /opt/urbancity /etc/urbancity
```

## Notas
- El mapa que editen los admins se guarda en `/opt/urbancity/server/data/maps/city.json` (no se pisa al actualizar).
- `DEV_COMMANDS` **no** se pone en producción (haría admin a todo el mundo).
- Probado antes de publicar: servidor con PostgreSQL 16 real (prueba `tests/pg.test.ts` + partida con 3 cuentas),
  el comando exacto del servicio, y que no se puede leer código del servidor con rutas raras (`/../`, `%2e%2e`).
  No probado aún: el servidor real de Hetzner, nginx, certbot y el DNS (eso lo hacemos con estos pasos).

## Actualizaciones automáticas (el servidor se actualiza solo desde `main`)
Cada minuto, `server/deploy/autoupdate.sh` mira si hay algo nuevo en `main`:
| Cambio en `main` | Qué hace el servidor |
|---|---|
| Solo documentación, pruebas o herramientas | `git pull` y listo. No reinicia |
| Juego (`client/`, `shared/`, `server/src/`, dependencias) | Instala dependencias **sin ejecutar scripts**, compila el cliente en una carpeta aparte, arranca el servidor **nuevo en un puerto de prueba** (sin base de datos real) y comprueba que responde, sirve la web y el mapa. **Solo entonces** cambia la carpeta de la web y reinicia el servicio |
| Algo falla en cualquier paso (instalar, compilar, prueba de humo) | No toca nada: sigue la versión anterior y el commit se marca como malo (no se reintenta cada minuto) |
| Tras reiniciar no responde en 25 s | **Vuelve a la versión anterior**, reinicia otra vez y avisa si ni así responde |
| Archivos `.service` / `.timer` | No los instala solos: avisa para instalarlos a mano |
No pisa nada de `server/data/` (mapa editado por admins) ni `/etc/urbancity/server.env`. Cada reinicio dura 2-3 segundos: los jugadores conectados se reconectan solos.

**Instalarlo (una sola vez, Termius):**
```bash
cd /opt/urbancity && git pull --ff-only
sudo cp server/deploy/urbancity-autoupdate.service server/deploy/urbancity-autoupdate.timer /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now urbancity-autoupdate.timer
systemctl list-timers urbancity-autoupdate.timer --no-pager
```
**Probarlo ahora y ver qué hizo:**
```bash
sudo systemctl start urbancity-autoupdate.service
journalctl -u urbancity-autoupdate -n 20 --no-pager
```
Si no hay nada nuevo no escribe nada. **Pausarlo:** `sudo systemctl stop urbancity-autoupdate.timer` · **Reanudar:** `sudo systemctl start urbancity-autoupdate.timer`

**Avisos a Discord (opcional).** Sin esto solo quedan en `journalctl`. Crea un webhook en tu servidor de Discord y guárdalo en el servidor sin pegarlo en ningún chat:
```bash
read -rs -p "Pega el webhook y pulsa intro: " W; echo
echo "WEBHOOK_URL=$W" | sudo tee /etc/urbancity/autoupdate.env >/dev/null && sudo chmod 600 /etc/urbancity/autoupdate.env; unset W
```

**Qué NO hace:** no prueba la base de datos real (la prueba de humo usa un archivo temporal; un cambio de esquema roto se detecta al reiniciar y se revierte el código, pero no los datos), ni cambia `/etc/urbancity/server.env`. Un fallo *visual* o de lógica que no impida arrancar sí llega a producción en ~1 minuto. Quien pueda hacer un commit a `main` controla el código que corre en el servidor: protege la cuenta de GitHub con verificación en dos pasos.
**Probado** con un "GitHub" de juguete y un servidor real de prueba: sin cambios, solo documentación, cambio bueno, error de tipos del cliente (no instala), servidor roto (no instala), mismo commit roto (no reintenta), arreglo posterior (se instala) y reinicio que no arranca (vuelta atrás y vuelve a responder).
