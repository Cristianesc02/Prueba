# Troco

Asistente personal con cara animada para la tablet. Le hablas, te responde con voz en tiempo real, lo interrumpes hablándole encima, recuerda cosas tuyas y guarda notas.

**Sin servidor, sin Termux, sin cable y sin Mac.** Es una página web que se instala como app y habla directo con Gemini Live.

## Instalarlo (una sola vez)

1. **Publicarlo** (en el computador, 1 minuto): en GitHub, entra a este repositorio → **Settings** → **Pages** → en *Branch* elige `claude/zealous-gates-egnvfw` y carpeta `/ (root)` → **Save**. A los 1–2 minutos queda en `https://cristianesc02.github.io/prueba/`.
2. **Abrirlo en la tablet**: en Chrome entra a esa dirección → menú ⋮ → **Agregar a pantalla principal** → **Instalar**. Desde ahí abre a pantalla completa con su ícono.
3. **Ponerle la clave**: toca ⚙ (arriba a la derecha), pega tu clave de Gemini (gratis en [aistudio.google.com/apikey](https://aistudio.google.com/apikey)), toca **Probar conexión** y **Guardar**.

## Usarlo

| Haces | Troco |
|---|---|
| Tocas la cara dormida | Despierta y escucha (punto rojo = micrófono abierto) |
| Le hablas | Responde con voz; la boca se mueve con lo que dice |
| Le hablas encima | Se calla y te escucha |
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

- **Tiempo real e interrupciones**: Gemini Live es voz a voz y detecta cuándo hablas. Si le hablas encima, corta la respuesta.
- **Modelo**: en "Automático" Troco le pregunta a Google qué modelos de voz tiene tu clave y escoge el mejor, así no se rompe cuando Google cambia los nombres.
- **Memoria**: hay datos sobre ti, notas y un resumen de cada conversación. Al empezar cada conversación se le pasan al modelo.
- **Datos sensibles**: el código (no el prompt) bloquea guardar contraseñas, claves de API y números de tarjeta.
- **Privacidad**: la clave y la memoria solo están en la tablet, pero lo que dices sí viaja a Google. En el plan gratis, Google puede usar esas conversaciones para mejorar sus productos.

## Pruebas

```bash
node tests/e2e.mjs
```

Simula a Gemini con el mismo protocolo y un micrófono falso. Cubre la conversación, las acciones, el bloqueo de datos sensibles, la memoria entre conversaciones, el modo enfoque y el panel.
