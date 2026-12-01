#!/usr/bin/env node
// Imita a `claude -p ... --output-format json` para probar el agente sin Claude Code.
const args = process.argv.slice(2);
const prompt = args[args.indexOf('-p') + 1] || '';
const lento = prompt.includes('lento');
setTimeout(() => {
  const ok = args.includes('stream-json') && args.includes('--verbose') && ['--chrome', '--permission-mode', '--json-schema', '--append-system-prompt-file'].every((f) => args.includes(f)) && args.includes('dontAsk');
  const r = prompt.includes('48392')
    ? { decir: 'El 48392 es la subtarea de DataLayers del METAC-48390; ya está en MAIA y es de John.', tickets: [{ key: 'METAC-48392', padre: 'METAC-48390', maia: true, asignado: 'John', tipo: 'subtarea de DataLayers' }] }
    : { decir: ok ? 'Listo.' : 'FALTAN BANDERAS', detalle: 'No new Analytics criteria are required for this ticket.' };
  process.stdout.write(JSON.stringify({ type: 'result', subtype: 'success', result: '', session_id: 's-123', structured_output: r }) + '\n');
}, lento ? 10000 : 300);
// Avance, como Claude Code en stream-json.
process.stdout.write(JSON.stringify({ type: 'system', subtype: 'init' }) + '\n');
process.stdout.write(JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'mcp__claude-in-chrome__navigate', input: { url: 'https://mail.google.com/mail/u/0/' } }] } }) + '\n');
