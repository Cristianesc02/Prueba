# Troco — instrucciones para el agente

Cristian no es técnico: **no le pidas que escriba comandos**. Hazlo todo tú y pídele solo lo físico
(tocar algo en la tablet, aceptar un aviso). Habla en español colombiano, corto.

## Qué es
Asistente de voz con cara animada para su tablet (Lenovo TB336FU, Android 16, arm64).

- **Página** (este repo, publicada desde la rama `gh-pages` en https://cristianesc02.github.io/Prueba/):
  casita de 3 cuartos donde vive Troco (`casa.js` lógica + `casa-arte.js` dibujo generado del diseño `diseno/mascota-v7.cjs`;
  la cara de `face.js` va dentro del casco; ⚙ «Cómo se ve» permite volver a solo la cara), cara (`face.js`), widgets y animaciones (`widgets.js`), memoria local (`memory.js`), acciones (`tools.js`),
  escucha de la palabra clave «Hola Troco» (`oido.js`).
- **Cerebros** (⚙): por defecto `gratis.js` = voz de Chrome/Android + Groq (clave gratis, sin tarjeta);
  opcional `live.js` = Gemini Live (a Cristian le pide pago, no lo usa).
- **App de Android** (`android/`, se instala con `troco.apk`): WebView que carga la página y le da, vía
  `nativo.js` ↔ `MainActivity.java`, el reconocimiento de voz y las voces de Android (escucha sin tocar,
  sin bip, voces masculinas). Es lo que usa Cristian.
- No hay servidor, ni Termux, ni Node en la tablet. Ignora el diseño viejo con Termux.
- Todo (notas, timers, claves) vive en el almacenamiento de la app en la tablet.
- Spotify: `spotify.js` usa la API oficial con la cuenta de Cristian (PKCE; Client ID de su app en developer.spotify.com).
  El login abre Chrome → `spotify.html` → `troco://spotify?code=…` → la app. Sin conectar, cae al intent de Android.
- Gmail/Calendar/«pregúntale a Claude»: si Google no está conectado y hay Mac, van al Mac (Claude Code + Chrome).
- Mac sin escribir nada: el agente se anuncia por Bonjour (`_troco._tcp`); la app lo busca (`buscarMac`, o barre la red
  buscando el puerto 7777) y pide `/emparejar`, que muestra «Permitir» en el Mac y devuelve el código.
- Chat 💬 (`chat.js`): historial de voz, Telegram y encargos al Mac (con sus pasos); también se le escribe.
  Acción `encargar_al_mac`: Troco delega solo el trabajo de computador. El agente del Mac usa stream-json para contar
  los pasos, corta a los 8 min y se actualiza solo con `git pull` (rama de trabajo) + reinicio de launchd.
- Spotify «de fábrica»: `CLIENT_ID_TROCO` en `spotify.js` (no es secreto). Con él, la primera vez que pide música se abre el permiso.
- Más módulos: `agenda.js` (recordatorios con fecha/repetición), `integraciones.js` (Telegram: avisos y pedidos
  solo desde su chat; Notion vía puente nativo; Google con inicio de sesión nativo), `claude.js` (cerebro opcional de pago).
- La app de Android también: alarmas del sistema con la app cerrada (`Alarmas.java`, `AlarmReceiver.java`),
  música con Spotify (`musica` en el puente). Al subir `versionCode`, actualiza `version.json` para que la app avise.

## Publicar cambios
1. `node tests/e2e.mjs` (Playwright; simula Gemini, Groq, Chrome y el puente nativo).
2. Commit en la rama de trabajo y `git push origin HEAD:gh-pages`. La tablet lo recibe al reabrir Troco.
3. Si cambias `android/`: compila con `gradle assembleRelease` (SDK en `ANDROID_HOME`, firma con
   `TROCO_KEYSTORE` / `TROCO_KEYSTORE_PASS`) y copia el APK a `troco.apk`. **La llave de firma no está en el
   repo** (huella SHA-1 FC:1E:5A:FD:BF:D7:04:10:D5:8D:C1:78:7A:C3:AA:22:2E:92:4D:3E, registrada en Google); sin la misma llave, la tablet no acepta la actualización y toca desinstalar (antes: ⚙ → Copia de seguridad).

## Reglas
- Nunca guardes claves (Groq, Gemini, Google) en el repo: el repo es público.
- Los límites de las acciones van en código (`tools.js`), no en el prompt.
