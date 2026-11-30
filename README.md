# Troco

Asistente personal con cara animada para la tablet. Le hablas, te responde con voz en tiempo real, lo interrumpes hablándole encima, recuerda cosas tuyas y guarda notas.

**Sin servidor, sin Termux, sin cable, sin Mac y sin pagar.** Es una página web que se instala como app: entiende tu voz con Chrome, piensa con Groq (gratis, sin tarjeta) y habla con la voz de la tablet. Gemini Live queda como opción en ⚙.

## Instalarlo (una sola vez)

1. **Publicarlo** (en el computador, 1 minuto): en GitHub, entra a este repositorio → **Settings** → **Pages** (ya está activado desde la rama `gh-pages`). La app vive en `https://cristianesc02.github.io/Prueba/`.
2. **Abrirlo en la tablet**: en Chrome entra a esa dirección → menú ⋮ → **Agregar a pantalla principal** → **Instalar**. Desde ahí abre a pantalla completa con su ícono.
3. **Ponerle la clave gratis**: entra a [console.groq.com/keys](https://console.groq.com/keys) con tu cuenta de Google → **Create API Key** → cópiala. En Troco toca ⚙ (arriba a la derecha), pégala en **Clave gratis de Groq** → **Probar conexión** → **Guardar**.

## Usarlo

| Haces | Troco |
|---|---|
| Tocas la cara dormida | Despierta y escucha (punto rojo = micrófono abierto) |
| Le hablas | Responde con voz; la boca se mueve con lo que dice |
| Le hablas encima | (solo en modo Gemini) se calla y te escucha |
| Tocas mientras habla | Se calla |
| Tocas mientras escucha | Se duerme y cierra el micrófono |
| No dices nada por 45 s | Se duerme solo |

Prueba: "Troco, recuerda que me gusta el café sin azúcar", "anota que mañana llamo al banco", "modo enfoque 25 minutos", "recuérdame en 10 minutos sacar la ropa", "¿qué notas tengo?".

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
