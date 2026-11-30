// Acciones que Troco puede hacer. Cada una tiene su declaración (lo que ve el modelo)
// y su función (lo que realmente pasa). Si una acción está en 'off' en la configuración,
// no se le declara al modelo y además ejecutar() la rechaza: el límite está aquí, no en el prompt.
import { memoria } from './memory.js';
import { EXPRESIONES } from './face.js';

const S = (description, extra = {}) => ({ type: 'STRING', description, ...extra });

export const DECLARACIONES = {
  recordar_dato: {
    description: 'Guarda un dato estable sobre Cristian (gustos, nombres, rutinas) para recordarlo siempre. Úsalo cuando él te cuente algo de sí mismo que valga la pena recordar o cuando diga "recuerda que...".',
    parameters: { type: 'OBJECT', properties: { dato: S('El dato, en una frase corta en tercera persona.') }, required: ['dato'] },
  },
  guardar_nota: {
    description: 'Guarda una nota, idea o pendiente que Cristian te dicta ("anota...", "guárdame...").',
    parameters: { type: 'OBJECT', properties: { texto: S('El contenido de la nota.'), etiqueta: S('Una palabra para clasificarla (idea, compra, trabajo...).') }, required: ['texto'] },
  },
  buscar_notas: {
    description: 'Busca en las notas y datos guardados. Úsalo cuando pregunte por algo que te dijo antes y no esté en tu contexto.',
    parameters: { type: 'OBJECT', properties: { consulta: S('Palabras clave a buscar.') }, required: ['consulta'] },
  },
  olvidar: {
    description: 'Borra un dato, nota o resumen por su id (el que aparece entre corchetes). Confirma con Cristian antes si no fue explícito.',
    parameters: { type: 'OBJECT', properties: { id: S('El id, por ejemplo n1abc23.') }, required: ['id'] },
  },
  modo_enfoque: {
    description: 'Inicia (o detiene con minutos=0) un modo enfoque tipo pomodoro: cara concentrada y cuenta regresiva en pantalla. Al terminar, Troco avisa.',
    parameters: { type: 'OBJECT', properties: { minutos: { type: 'INTEGER', description: 'Duración en minutos (por defecto 25). 0 para detenerlo.' } } },
  },
  recordatorio: {
    description: 'Programa un recordatorio dentro de X minutos. Solo funciona mientras la app de Troco esté abierta en la tablet.',
    parameters: { type: 'OBJECT', properties: { minutos: { type: 'INTEGER', description: 'En cuántos minutos.' }, texto: S('Qué hay que recordar.') }, required: ['minutos', 'texto'] },
  },
  poner_cara: {
    description: 'Cambia tu expresión por unos segundos para acompañar lo que dices.',
    parameters: { type: 'OBJECT', properties: { expresion: S('Una expresión.', { enum: ['feliz', 'sorprendido', 'triste', 'pensando', 'enfocado'] }) }, required: ['expresion'] },
  },
};

// `app` expone lo que las acciones necesitan de la interfaz (cara, temporizadores, avisos).
export function crearAcciones(permisos, app) {
  const activas = Object.keys(DECLARACIONES).filter((n) => permisos[n] === 'on');

  const impl = {
    recordar_dato: ({ dato }) => memoria.recordarDato(dato),
    guardar_nota: ({ texto, etiqueta }) => memoria.guardarNota(texto, etiqueta),
    buscar_notas: ({ consulta }) => ({ resultados: memoria.buscar(consulta) }),
    olvidar: ({ id }) => memoria.olvidar(id),
    modo_enfoque: ({ minutos = 25 }) => {
      const m = Math.max(0, Math.min(180, Math.round(Number(minutos) || 0)));
      if (m === 0) {
        app.detenerEnfoque();
        return { ok: true, estado: 'detenido' };
      }
      app.iniciarEnfoque(m);
      return { ok: true, minutos: m };
    },
    recordatorio: ({ minutos, texto }) => {
      const m = Math.max(1, Math.min(24 * 60, Math.round(Number(minutos) || 1)));
      app.programarRecordatorio(m, String(texto));
      return { ok: true, minutos: m, nota: 'Suena solo si la app sigue abierta.' };
    },
    poner_cara: ({ expresion }) => ({ ok: EXPRESIONES[expresion] ? app.cara.expresar(expresion) : false }),
  };

  return {
    declaraciones: activas.map((name) => ({ name, ...DECLARACIONES[name] })),
    async ejecutar(nombre, args) {
      if (!activas.includes(nombre)) return { ok: false, error: 'Esa acción no está permitida.' };
      const r = await impl[nombre](args);
      app.alUsarAccion?.(nombre, args, r);
      return r;
    },
  };
}
