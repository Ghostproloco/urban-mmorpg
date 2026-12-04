# Firebase para Urban City

La integración está desactivada hasta configurar y migrar un proyecto real. Publicar el código **no** crea un proyecto de Firebase ni cambia el almacén activo. No activar `STORE_BACKEND=firestore` en una base vacía sin migrar: el servidor lo rechaza.

## Arquitectura

- Firebase Authentication: Google y correo/contraseña con correo verificado. El SDK web gestiona sus credenciales; la contraseña de Firebase no pasa por la API del juego.
- `/api/auth/firebase` recibe un ID token y lo verifica con Firebase Admin (`verifyIdToken(token, true)`, proyecto configurado, firma, caducidad y revocación). El UID del cuerpo de la petición, roles y saldos se ignoran.
- El servidor crea una sesión de juego opaca de una hora. En Firebase el cliente la conserva solo en memoria; al volver a abrir la página obtiene otra sesión mediante Firebase. Los documentos de sesión contienen el hash SHA-256 del token. Se comprueba expiración, usuario deshabilitado y revocación en cada conexión WebSocket. La revocación no desconecta instantáneamente sockets ya abiertos.
- Firestore contiene usuarios, dinero, inventario, armas, estadísticas, viviendas, relaciones, bandas, bases, mercado, stock limitado y otros valores compartidos. Ningún navegador puede leer o escribir directamente esos documentos, ni siquiera su propietario autenticado. `firebase/firestore.rules` deniega todo acceso cliente. Admin usa las credenciales privadas del host y sus permisos IAM, que no dependen de esas reglas.
- Solo un proceso autoritativo puede abrir la ciudad: lease renovable en Firestore. No ejecutar varias réplicas con este diseño. Guarda snapshots independientes, ordena los commits y agrupa cambios síncronos de cartera/mercado/stock en transacciones atómicas. Si una escritura persistente falla, el proceso se detiene para evitar continuar con un saldo sin guardar.
- Progreso periódico cada 30 segundos, además del guardado de las operaciones económicas y desconexiones. Se espera al vaciado de escrituras antes de liberar la autoridad al apagar. Una caída brusca todavía puede perder cambios recientes que no hayan llegado al almacén; no se promete invulnerabilidad ni persistencia absoluta.
- Nueva cuenta = `player`, siempre. Con Firebase no se utiliza `ADMIN_USERS` por apodo: usar `FIREBASE_ADMIN_UIDS` verificados o un rol ya migrado desde la base original. Nunca dar administración al primer registro.
- Los mapas editados siguen en `MAP_FILE`; sprites/mapas base siguen en Git. Conservar su copia de seguridad también. No se guardan megabytes de tiles en un documento Firestore (límite por documento).

## Crear el proyecto y prepararlo

Requiere Node.js 22 o superior, acceso a la cuenta Google propietaria y al host del servidor. No compartir claves privadas en chat ni en GitHub.

1. Crear un proyecto Firebase independiente para Urban City. Crear Firestore en modo nativo y elegir su región antes de importar (por ejemplo, una región UE adecuada al servidor).
2. En Authentication activar Google y Email/Password; seleccionar correo de soporte. Añadir `city.legendcourt.com` a dominios autorizados. Activar política de contraseña mínima de 8 caracteres y protección contra enumeración de correos. Configurar las plantillas y comprobar entrega de verificación y recuperación.
3. Registrar una aplicación web. Sus campos `projectId`, `apiKey`, `authDomain`, `appId` son configuración pública. Copiarlos a las variables del host del ejemplo. No confundirlos con las credenciales Admin.
4. Instalar `firebase-tools` en el equipo de administración y autenticarlo. Desplegar las reglas: `firebase deploy --only firestore:rules --project ID_REAL`. Comprobar que son las reglas denegatorias de este repositorio.
5. Proporcionar ADC al proceso Node. En Google Cloud, identidad de servicio del host; en el VPS actual, archivo de credencial montado fuera del repositorio con acceso solo para el usuario del servicio y `GOOGLE_APPLICATION_CREDENTIALS` apuntando a él. Permisos mínimos para estas operaciones: Firestore (`roles/datastore.user`) y consulta de usuarios Auth (`roles/firebaseauth.viewer`). No usar una clave con rol Owner. No exponer ese archivo en nginx.
6. Revisar cuotas, facturación y alertas de gasto antes de conectar tráfico. Firestore introduce coste por operaciones; este diseño no escribe movimiento en cada frame. Puede configurarse TTL para el campo `expires` de `sessions` para limpiar sesiones; la API rechaza sesiones caducadas aunque TTL no esté activado.

## Migrar sin perder cuentas

1. Hacer copia verificable de PostgreSQL o del JSON original, `server/data/maps` y configuración del host. Detener Urban City y pausar su actualización automática durante el cambio. Conservar el servidor antiguo como reversión.
2. Definir `FIREBASE_PROJECT_ID` y ADC en el entorno privado. Para PostgreSQL conservar `DATABASE_URL`; para JSON usar `--file` con su ruta privada. El origen se lee; no se modifica ni se eliminan cuentas.
3. Ejecutar primero sin `--apply`:

   ```sh
   npm run migrate:firebase -- --source postgres --project ID_REAL
   # Alternativa: --source file --file /ruta/privada/dev.json --project ID_REAL
   ```

4. Comprobar proyecto y cantidades. Repetir con `--apply`. La herramienta rechaza un destino ocupado, un servidor activo, nombres/bandas duplicados y saldos inválidos. Relee todos los documentos antes de marcar la importación completa. Un corte puede reanudarse con el mismo origen y huella; si cambia algún registro del destino, no lo sobreescribe. Para un proyecto deliberadamente vacío existe `--source empty`, nunca para sustituir cuentas existentes.
5. Configurar las variables del ejemplo, activar `STORE_BACKEND=firestore` y `FIREBASE_DATA_READY=1`, arrancar una sola instancia. No borrar `DATABASE_URL` ni el respaldo hasta comprobar la migración.
6. Cada usuario pulsa **Vincular cuenta anterior**, escribe su apodo y contraseña anterior y entra con Google o correo verificado. El servidor comprueba ambas identidades y las vincula atómicamente manteniendo el ID antiguo, dinero, banda, armas y estadísticas. No hay vinculación automática por email o por nombre. Tras vincular se elimina el hash de contraseña anterior. No se importan sesiones antiguas; hay que volver a entrar.
7. Verificar con una cuenta de prueba real Google, otra de correo, recuperación, vínculo de una cuenta real autorizada, cierre de sesión, dos dispositivos, compra y reinicio. Comprobar acceso denegado desde un cliente Firestore y saldo esperado en el servidor. Para revertir después de jugar en Firestore hay que reconciliar el progreso nuevo: apuntar sin más al respaldo antiguo lo perdería.

## Pruebas automatizadas

- `npm run typecheck`, `npm test`, `npm run build`.
- `npm run test:firebase` descarga/ejecuta la suite oficial de emuladores (Java 21). Usa exclusivamente `demo-urban-city`: migración/reanudación, token Auth real de emulador, token falso, vínculo, persistencia tras reinicio, permisos de cliente, unicidad y bloqueo de dos servidores.
- `node tools/smoke-auth-layout.mjs` comprueba formularios en Chromium/WebKit a 844×390, 844×270 y 568×250. Solo simula la configuración pública para ver el formulario: no simula un éxito OAuth.
- Los emuladores no prueban OAuth real de Google, reglas publicadas, IAM real, costes ni Safari en un iPhone físico. No usar `FIRESTORE_EMULATOR_HOST` ni `FIREBASE_AUTH_EMULATOR_HOST` en producción: el servidor se niega a arrancar.
