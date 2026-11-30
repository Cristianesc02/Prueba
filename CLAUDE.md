# Troco — instrucciones para el agente que corre en el Mac de Cristian

Cristian no es técnico: **no le pidas que escriba comandos**. Hazlo todo tú y pídele solo lo físico
(conectar el cable, aceptar un aviso en la tablet). Habla en español colombiano, corto.

## Qué es
Troco es una PWA ya publicada en https://cristianesc02.github.io/Prueba/ (rama `gh-pages` de este repo).
Corre 100 % en Chrome de la tablet y habla directo con Gemini Live. **No hay servidor, ni Termux, ni Node en la tablet.**
Ignora cualquier instalación vieja con Termux (`~/troco` con `npm run mock`, `push-to-tablet.sh`, `termux-setup.sh`): ese diseño se abandonó.

Tablet: Lenovo TB336FU, Android 16, arm64, Chrome 158, serial HA2AAARH.

## Tarea: instalar Troco en la tablet
1. `bash scripts/instalar-en-tablet.sh` (consigue adb, espera la tablet, abre Troco en Chrome, toma captura en /tmp/tablet.png).
2. Mira la captura. Instálala como app: menú ⋮ de Chrome → «Agregar a pantalla principal» / «Instalar app» → «Instalar».
   Toca con `adb shell input tap X Y` según la captura (`adb exec-out screencap -p > /tmp/tablet.png` después de cada paso; mira la imagen antes de tocar).
   Chrome crea una app real (WebAPK) con el ícono `icon-512.png`, que abre a pantalla completa.
3. Abre la app instalada desde el launcher y verifica con captura que se ve la cara dormida.
4. La clave de Gemini: pídesela a Cristian y que él la pegue en ⚙ → «Clave de Gemini» → «Probar conexión» → «Guardar»
   (o escríbela tú con `adb shell input text` si él te la da; **nunca** la guardes en el repo ni en archivos).
5. Que toque la cara, acepte el micrófono y le hable. Confirma con captura.

## Cambiar ícono, nombre, cara, acciones
- Ícono: `icon.svg` → regenera `icon-192.png` / `icon-512.png`. Nombre de la app: `manifest.json`.
- Expresiones: `face.js` (`EXPRESIONES`). Acciones: `tools.js`. Valores por defecto: `config.js`.
- Publicar cambios: commit y `git push origin HEAD:gh-pages`. La tablet los recibe sola al reabrir la app
  (si cambiaste ícono o nombre, desinstala y reinstala la app en la tablet).
- Prueba antes de publicar: `node tests/e2e.mjs` (necesita Playwright).
