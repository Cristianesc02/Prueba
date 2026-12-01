// El chat: todo lo que hablas con Troco y lo que le encargas al Mac, guardado en la tablet (💬).
const KEY = 'troco.chat.v1';
const MAX = 200;
let lista = [];
try {
  lista = JSON.parse(localStorage.getItem(KEY) || '[]');
} catch {}
let alCambiar = null;
let t = null;
const guardar = () => {
  clearTimeout(t);
  t = setTimeout(() => localStorage.setItem(KEY, JSON.stringify(lista.slice(-MAX))), 400);
  alCambiar?.();
};

export const chat = {
  get lista() {
    return lista;
  },
  set alCambiar(f) {
    alCambiar = f;
  },
  // Un mensaje nuevo. quien: 'tu' | 'troco' | 'mac'.
  agregar(quien, texto, extra = {}) {
    const m = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), quien, texto: String(texto || ''), cuando: Date.now(), ...extra };
    lista.push(m);
    if (lista.length > MAX) lista = lista.slice(-MAX);
    guardar();
    return m.id;
  },
  // Texto que llega por partes (la voz de Troco va saliendo de a pedazos).
  anexar(quien, texto) {
    const u = lista[lista.length - 1];
    if (u && u.quien === quien && !u.tipo && Date.now() - u.cuando < 60000) {
      u.texto += texto;
      guardar();
      return u.id;
    }
    return chat.agregar(quien, texto);
  },
  actualizar(id, cambios) {
    const m = lista.find((x) => x.id === id);
    if (!m) return;
    Object.assign(m, cambios);
    guardar();
  },
  borrar() {
    lista = [];
    guardar();
  },
};
