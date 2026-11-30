# Troco · cerebro de trabajo en el Mac

Recibe encargos de la tablet ("¿el 48733 ya está?", "créale la tarea en Mi Semana a John") por la Wi‑Fi de la casa
y los hace con **Claude Code + Claude en Chrome** (ventana visible), siguiendo `reglas.md` (Jira solo lectura, MAIA
solo lo pedido y verificado, Figma sin editar, respuestas de 1–2 frases).

## Instalar (lo hace la sesión de Claude Code en el Mac; Cristian solo acepta permisos)
1. Requisitos: Node 20+, Claude Code con sesión iniciada (`/login`, **no** clave API) y la extensión **Claude in Chrome**
   (1.0.36+) en Chrome, con la misma cuenta.
2. Probar a mano que Chrome funciona sin ventana, en solo lectura:
   `claude -p "Abre lla.atlassian.net/browse/METAC-48392 y dime en una frase el título y el ticket padre. Solo lectura." --chrome --permission-mode dontAsk --allowedTools "mcp__claude-in-chrome__*" --output-format json`
   - Si falla porque `--chrome` no funciona con `-p`, avisar: hay que cambiar a una sesión interactiva.
   - En una sesión interactiva, `/mcp` → `claude-in-chrome` → *View tools* muestra los nombres exactos de las
     herramientas: conviene cambiar el comodín `mcp__claude-in-chrome__*` de `servidor.mjs` por la lista exacta.
3. `./instalar.sh` → muestra **Dirección** y **Código** para poner en la tablet (⚙ → Mac).
4. En la tablet: ⚙ → Mac → Dirección y Código → **Conectar**.
5. Prueba: decirle a Troco «¿el 48392 ya está?» y «revisa el METAC-48151».

## Seguridad
- Solo atiende peticiones con el código de 6 dígitos (en `~/.troco/config.json`).
- Claude Code corre en modo `dontAsk`: solo puede leer y usar Chrome; no ejecuta comandos ni edita archivos.
- Jira solo lectura está en las reglas: Claude en Chrome no permite bloquear clics por sitio desde aquí, así que
  conviene que la cuenta de Jira no tenga permisos de edición o revisar el registro (`~/.troco/agente.log`).
- Los datos de LLA solo pasan por Claude (tu sesión de Claude Code), nunca por Groq.

## Pruebas
`npm test` (usa un Claude Code falso; no necesita cuenta ni internet).
