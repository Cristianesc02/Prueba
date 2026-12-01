#!/usr/bin/env node
// Imita a `claude -p ... --output-format json` para probar el agente sin Claude Code.
const args = process.argv.slice(2);
const prompt = args[args.indexOf('-p') + 1] || '';
const lento = prompt.includes('lento');
// Como Claude Code: guarda el chat en ~/.claude/projects y, con --resume, sigue en el mismo.
import { mkdirSync, writeFileSync } from 'node:fs';
const ri = args.indexOf('--resume');
const sesion = ri >= 0 ? args[ri + 1] : 's-' + Math.random().toString(36).slice(2, 8);
const dir = process.env.HOME + '/.claude/projects/' + process.cwd().replace(/[/.]/g, '-');
mkdirSync(dir, { recursive: true });
writeFileSync(dir + '/' + sesion + '.jsonl', '');
setTimeout(() => {
  const ok = args.includes('stream-json') && args.includes('--verbose') && ['--chrome', '--permission-mode', '--json-schema', '--append-system-prompt-file'].every((f) => args.includes(f)) && args.includes('dontAsk');
  const r = prompt.includes('REVISIÓN AUTOMÁTICA')
    ? { correos: args.includes('sonnet') ? [
        { de: 'Mercado Libre', asunto: 'Tu pedido llega hoy', hora: '9:10', importante: true, decir: 'Te llegó un correo de Mercado Libre: tu pedido llega hoy, ten a la mano el código de entrega.' },
        { de: 'Falabella', asunto: '50% en todo', hora: '9:12', importante: false },
        { de: 'Clínica', asunto: 'Cita de control', hora: '9:20', importante: true, decir: 'La clínica te confirmó la cita de control del viernes.', recordatorio: { texto: 'Cita de control', fecha: '2026-12-05', hora: '10:00' } },
      ] : [{ de: 'SIN MODELO', asunto: 'x', importante: true, decir: 'falta --model' }] }
    : prompt.includes('muchas tareas')
    ? { decir: 'Tienes nueve tareas. La primera es una. La segunda es otra. La tercera también. ' + 'bla '.repeat(80), acciones: Array.from({ length: 9 }, (_, i) => ({ ticket: 'METAC-' + i, hacer: 'Hacer la tarea número ' + i, como: 'paso '.repeat(60), prioridad: i ? 'media' : 'urgentísima' })) }
    : prompt.includes('correos')
    ? { decir: `gmail ${ri >= 0 ? 'retomado' : 'nuevo'} ${process.cwd().split('/').pop()} ${prompt.includes('Historial reciente') ? 'con-historial' : ''}` }
    : prompt.includes('musica')
    ? { decir: 'Listo, suena Lofi Beats en el Mac.', spotify: 'https://open.spotify.com/intl-es/playlist/37i9dQZF1DWWQRwui0ExPn?si=abc' }
    : prompt.includes('48392')
    ? { decir: 'El 48392 es la subtarea de DataLayers del METAC-48390; ya está en MAIA y es de John.', tickets: [{ key: 'METAC-48392', padre: 'METAC-48390', maia: true, asignado: 'John', tipo: 'subtarea de DataLayers' }] }
    : { decir: ok ? 'Listo.' : 'FALTAN BANDERAS', detalle: 'No new Analytics criteria are required for this ticket.' };
  process.stdout.write(JSON.stringify({ type: 'result', subtype: 'success', result: '', session_id: sesion, structured_output: r }) + '\n');
}, lento ? 10000 : 300);
// Avance, como Claude Code en stream-json.
process.stdout.write(JSON.stringify({ type: 'system', subtype: 'init' }) + '\n');
process.stdout.write(JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'mcp__claude-in-chrome__navigate', input: { url: 'https://mail.google.com/mail/u/0/' } }] } }) + '\n');
