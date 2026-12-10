# Publicar Urban City Online en Google Play

El juego es una web (city.legendcourt.com). Para Android se empaqueta como **TWA** (Trusted Web Activity): una app que abre la web a pantalla completa, sin barra del navegador. Las actualizaciones del juego llegan solas (es la misma web), no hace falta subir una versión nueva por cada cambio.

## Ya preparado en el repositorio
- `client/public/manifest.webmanifest`: nombre, descripción, icono normal y adaptable (`icon-maskable-512.png`), pantalla completa en horizontal, capturas.
- `privacy.html` → https://city.legendcourt.com/privacy.html (URL de la política de privacidad que pide Google).
- `borrar-cuenta.html` → https://city.legendcourt.com/borrar-cuenta.html (URL de «eliminación de cuenta» que pide Google).
- Borrado de cuenta dentro del juego: teléfono → Cuenta → Borrar mi cuenta.
- Sin anuncios ni compras con dinero real (simplifica el formulario de «Seguridad de los datos»).

## Pasos (se pueden hacer desde el iPhone con Safari)
1. **Cuenta de desarrollador de Google Play**: https://play.google.com/console → crear cuenta (pago único de 25 $, verificación de identidad).
2. **Generar la app**: abre https://www.pwabuilder.com, escribe `https://city.legendcourt.com` y pulsa *Start*. Luego *Package for stores* → *Android* → *Generate*.
   - Package ID: por ejemplo `com.legendcourt.urbancity` (no se puede cambiar después).
   - Descarga el ZIP. Dentro hay: el `.aab` (lo que se sube a Google Play), la **clave de firma** (`signing.keystore` + contraseñas) y `assetlinks.json`.
   - **Guarda la clave de firma y sus contraseñas en un sitio seguro** (iCloud Drive privado, gestor de contraseñas). Sin ella no podrás actualizar la app nunca. **No la subas al repositorio ni la pegues en el chat** (el repo es público).
3. **assetlinks.json**: abre el archivo `assetlinks.json` del ZIP. Contiene el nombre del paquete y una huella SHA-256 (es pública, no es un secreto). Pásale a Claude **ese archivo** (o la huella) y lo pondrá en `client/public/.well-known/assetlinks.json`. Sin esto, la app muestra la barra del navegador arriba.
   - Si usas la «firma de apps de Google Play» (recomendado), en la consola: *Configuración → Integridad de la app* hay otra huella SHA-256; hay que añadirla también al `assetlinks.json`.
4. **Crear la app en Play Console**: nombre «Urban City Online», juego, gratis.
   - Ficha: descripción corta y larga, icono 512×512 (`client/public/icon-512.png`), gráfico destacado 1024×500 (pídeselo a Claude) y capturas (`client/public/screenshots/`).
   - Política de privacidad: `https://city.legendcourt.com/privacy.html`.
   - Seguridad de los datos: se recogen nombre de usuario/ID de cuenta y progreso del juego para el funcionamiento de la app; no se comparten; se cifran en tránsito (HTTPS); el usuario puede pedir que se borren (URL: `https://city.legendcourt.com/borrar-cuenta.html`).
   - Clasificación de contenido: cuestionario IARC (violencia de dibujos/fantasía, chat entre usuarios). Público objetivo: 13+ (o 16+) por el combate y el chat.
5. **Subir el `.aab`** a *Pruebas internas* primero, instalarlo en un Android de prueba, comprobar que entra a pantalla completa y sin barra. Después, *Producción*.

## Pendiente / riesgos
- No probado en un Android real.
- Google puede pedir un periodo de **prueba cerrada** (12 testers durante 14 días) para cuentas de desarrollador personales nuevas antes de producción.
- Si algún día se añaden compras con dinero real, en Android deben ir por Google Play Billing.
