# Troco

Asistente personal con cara animada para la tablet. Le hablas, te responde con voz en tiempo real, lo interrumpes hablándole encima, recuerda cosas tuyas y guarda notas.

**Sin servidor, sin Termux, sin cable, sin Mac y sin pagar.** Es una página web que se instala como app: entiende tu voz con Chrome, piensa con Groq (gratis, sin tarjeta) y habla con la voz de la tablet. Gemini Live queda como opción en ⚙.

## Instalarlo (una sola vez)

1. **Publicarlo** (en el computador, 1 minuto): en GitHub, entra a este repositorio → **Settings** → **Pages** (ya está activado desde la rama `gh-pages`). La app vive en `https://cristianesc02.github.io/Prueba/`.
2. **Abrirlo en la tablet**: en Chrome entra a esa dirección → menú ⋮ → **Agregar a pantalla principal** → **Instalar**. Desde ahí abre a pantalla completa con su ícono.
3. **Ponerle la clave gratis**: entra a [console.groq.com/keys](https://console.groq.com/keys) con tu cuenta de Google → **Create API Key** → cópiala. En Troco toca ⚙ (arriba a la derecha), pégala en **Clave gratis de Groq** → **Probar conexión** → **Guardar**.

## App de Android (recomendada)

En la tablet abre `https://cristianesc02.github.io/Prueba/troco.apk` (o ⚙ → **Descargar la app de Troco**) e instálala. Android pedirá permitir instalar desde Chrome y Play Protect puede avisar que es una app desconocida: **Más detalles → Instalar de todas formas**. La app abre la misma página (se actualiza sola) pero usa el oído y las voces de Android: escucha sin tocar, sin "bip", con todas las voces del sistema. Su memoria es aparte de la de Chrome: para pasar tus notas usa ⚙ → Copia de seguridad en Chrome y ⚙ → Restaurar en la app.

## Conectar Google (Gmail, Calendar, Drive) — una sola vez, ~10 min

Google exige que el dueño de la cuenta registre la app. No pide tarjeta.

1. Entra a [console.cloud.google.com](https://console.cloud.google.com) con tu cuenta → arriba, **Seleccionar proyecto → Proyecto nuevo** → nombre `Troco` → Crear.
2. Menú → **APIs y servicios → Biblioteca**: busca y **habilita** `Gmail API`, `Google Calendar API`, `Google Drive API` y `Google Sheets API`.
3. Menú → **Google Auth Platform** (o «Pantalla de consentimiento de OAuth») → **Comenzar**: nombre `Troco`, tu correo, público **Externo** → Crear. En **Público → Usuarios de prueba** agrega tu propio correo.
4. **Clientes → Crear cliente → Android**: nombre del paquete `co.troco.app`, huella SHA-1 `FC:1E:5A:FD:BF:D7:04:10:D5:8D:C1:78:7A:C3:AA:22:2E:92:4D:3E` → Crear.
5. En la tablet: Troco → ⚙ → **Conectar mi cuenta de Google** → elige tu cuenta. Saldrá «Google no verificó esta app»: toca **Continuar** (la app es tuya) y acepta los permisos.

Después: «¿tengo correos nuevos?», «¿qué tengo hoy en el calendario?», «agéndame reunión con Juan el jueves a las 10», «haz una copia en Drive», «¿qué dice mi hoja de Gastos?», «agrega a la hoja Gastos: almuerzo, 25000».

## Usarlo

| Haces | Troco |
|---|---|
| Dices «Hola Troco» (o «Oye Troco», «Troco, …») | Despierta solo. Si dices todo seguido («Hola Troco, pon un timer de 5 minutos») lo hace de una |
| Tocas la cara dormida | Despierta y escucha (punto rojo = micrófono abierto) |
| Le hablas | Responde con voz; la boca se mueve con lo que dice |
| Le hablas encima | (solo en modo Gemini) se calla y te escucha |
| Tocas mientras habla | Se calla |
| Tocas mientras escucha | Se duerme y cierra el micrófono |
| No dices nada por 45 s | Se duerme solo |

Qué le puedes pedir:

| Para | Dile, por ejemplo | Qué ves |
|---|---|---|
| Timer | "pon un timer de 10 minutos para la pasta", "cuenta 30 segundos" | Reloj con anillo arriba a la derecha y alarma al terminar |
| Pomodoro | "modo enfoque", "pomodoro de 50 minutos con 10 de descanso, 3 veces" | Barra arriba con la fase y los ciclos; alarmas entre bloques |
| Recordatorio | "recuérdame en 20 minutos sacar la ropa" | Reloj 🔔 y alarma con el texto |
| Cancelar / consultar | "cancela el timer", "¿cuánto falta?" | El reloj se borra / te dice el tiempo |
| Notas | "anota que el lunes llevo el carro al taller" | Post-it que vuela al contador 📝 |
| Ver notas | "¿qué notas tengo?", "muéstrame las notas del carro" | Post-its en pantalla (o toca 📝) |
| Recordar de ti | "recuerda que me gusta el café sin azúcar" | Tarjeta morada que vuela al 🧠 |
| Qué sabe de ti | "¿qué sabes de mí?" | Tarjetas con lo que sabe (o toca 🧠) |
| Olvidar | "olvida lo del café" | Tarjeta de borrado |
| Hora | "¿qué hora es?" | Reloj gigante |
| Clima | "¿cómo está el clima en Medellín?" | Tarjeta con temperatura, máx/mín y lluvia |
| Caras | "pon cara de sorprendido" | Cambia de expresión |
| Conversar | Cualquier pregunta | Responde con voz y subtítulos |

**Escucha siempre** (se apaga en ⚙): al abrir la app tócala una vez y desde ahí queda esperando su nombre (👂 arriba a la izquierda). Mientras espera, lo que se oye pasa por el reconocimiento de voz de Google.

Mientras duerme, juega solo: bosteza, espía con un ojo, sueña con corazones, silba, cabecea, se estira y ronca con burbujas.

## Personalizar

Todo desde ⚙: nombre, voz, personalidad, color de ojos, qué acciones puede usar y cuándo se duerme. En **Memoria** ves y borras lo que guardó, y puedes sacar una copia de seguridad.

Para cambios más profundos:

| Qué | Dónde |
|---|---|
| Expresiones de la cara | `face.js` → `EXPRESIONES` |
| Acciones nuevas | `tools.js` (declaración + función) |
| Valores por defecto | `config.js` |

## Cómo funciona

```
Tablet (Chrome)
 ├─ Cara SVG (face.js)
 ├─ Micrófono → PCM 16 kHz, con cancelación de eco ──┐
 ├─ Memoria en la tablet (memory.js)                 │  WebSocket
 ├─ Acciones con permisos en código (tools.js)       │  (Gemini Live)
 └─ Parlante ◀── PCM 24 kHz ◀────────────────────────┘
```

- **Dos cerebros** (se elige en ⚙): *Groq* (por defecto, gratis): Chrome convierte tu voz en texto, Groq responde y la tablet lo dice en voz alta. *Gemini Live*: voz a voz en tiempo real, y si le hablas encima se calla; puede pedir pago según tu cuenta.
- **Modelo**: Troco le pregunta al servicio qué modelos tiene tu clave y escoge el mejor, así no se rompe cuando cambian los nombres.
- **Memoria**: hay datos sobre ti, notas y un resumen de cada conversación. Al empezar cada conversación se le pasan al modelo.
- **Datos sensibles**: el código (no el prompt) bloquea guardar contraseñas, claves de API y números de tarjeta.
- **Privacidad**: las claves y la memoria solo están en la tablet, pero lo que dices sí sale: tu voz pasa por Google (reconocimiento de Chrome) y el texto por Groq (o Google, si usas Gemini).

## Pruebas

```bash
node tests/e2e.mjs
```

Simula a Gemini con el mismo protocolo y un micrófono falso. Cubre la conversación, las acciones, el bloqueo de datos sensibles, la memoria entre conversaciones, el modo enfoque y el panel.
