// Cerebro opcional: Claude (API de Anthropic, de pago por uso con la clave de Cristian).
// Recibe y devuelve el mismo formato que Groq (estilo OpenAI) para que gratis.js no cambie.
const SDK = 'https://esm.sh/@anthropic-ai/sdk@1.11.0';
export const MODELOS_CLAUDE = [
  { id: 'claude-opus-5-5', nombre: 'Claude Opus 5.5 (el más inteligente)' },
  { id: 'claude-sonnet-5-5', nombre: 'Claude Sonnet 5.5 (rápido y muy capaz)' },
  { id: 'claude-haiku-5-5', nombre: 'Claude Haiku 5.5 (el más económico)' },
];

const clave = () => localStorage.getItem('troco.clave.claude') || '';
let cliente = null;
let claveCliente = '';

async function obtenerCliente() {
  if (!clave()) throw new Error('Falta la clave de Claude: ponla en ⚙.');
  if (!cliente || claveCliente !== clave()) {
    const { default: Anthropic } = await import(SDK);
    // La clave vive solo en esta tablet; la página llama directo a la API.
    cliente = new Anthropic({ apiKey: clave(), dangerouslyAllowBrowser: true, maxRetries: 2 });
    claveCliente = clave();
  }
  return cliente;
}

// Historial estilo OpenAI → mensajes de Claude.
function convertir(messages) {
  const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const out = [];
  const agregar = (role, bloques) => {
    const ultimo = out[out.length - 1];
    if (ultimo && ultimo.role === role && role === 'user') ultimo.content.push(...bloques);
    else out.push({ role, content: bloques });
  };
  for (const m of messages) {
    if (m.role === 'user') agregar('user', [{ type: 'text', text: String(m.content || ' ') }]);
    else if (m.role === 'tool') agregar('user', [{ type: 'tool_result', tool_use_id: m.tool_call_id, content: String(m.content) }]);
    else if (m.role === 'assistant') {
      // Lo que respondió Claude se devuelve tal cual (incluye su razonamiento, que debe volver intacto).
      if (m._claude) out.push({ role: 'assistant', content: m._claude });
      else if (m.content) out.push({ role: 'assistant', content: [{ type: 'text', text: String(m.content) }] });
    }
  }
  return { system, messages: out };
}

export async function pedirClaude(messages, tools, modelo = 'claude-opus-5-5') {
  const c = await obtenerCliente();
  const { system, messages: msgs } = convertir(messages);
  let r;
  try {
    r = await c.beta.messages.create({
      model: modelo,
      max_tokens: 4096,
      system,
      messages: msgs,
      tools: (tools || []).map((t) => ({ name: t.function.name, description: t.function.description, input_schema: t.function.parameters })),
      output_config: { effort: 'low' }, // conversación por voz: respuestas rápidas
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    });
  } catch (e) {
    if (e?.status === 401) throw Object.assign(new Error('La clave de Claude no es válida. Revísala en ⚙.'), { final: true });
    if (e?.status === 429) throw new Error('Claude está ocupado o se alcanzó el límite. Intenta en un momento.');
    if (e?.status === 400 && /credit|balance/i.test(e.message)) throw Object.assign(new Error('Tu cuenta de Claude no tiene saldo.'), { final: true });
    throw e;
  }
  if (r.stop_reason === 'refusal') return { role: 'assistant', content: 'Con eso no te puedo ayudar, parce.', _claude: r.content };
  const texto = r.content.filter((b) => b.type === 'text').map((b) => b.text).join(' ').trim();
  const usos = r.content.filter((b) => b.type === 'tool_use');
  return {
    role: 'assistant',
    content: texto || null,
    tool_calls: usos.length ? usos.map((b) => ({ id: b.id, type: 'function', function: { name: b.name, arguments: JSON.stringify(b.input || {}) } })) : undefined,
    _claude: r.content,
  };
}

export async function probarClaude(claveNueva, modelo) {
  const { default: Anthropic } = await import(SDK);
  const c = new Anthropic({ apiKey: claveNueva, dangerouslyAllowBrowser: true, maxRetries: 0 });
  const r = await c.messages.create({ model: modelo, max_tokens: 1024, output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'Responde solo: listo' }] });
  return r.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
}
