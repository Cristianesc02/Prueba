// Acciones que Troco puede hacer. Cada una tiene su declaración (lo que ve el modelo)
// y su función (lo que realmente pasa). Si una acción está en 'off' en la configuración,
// no se le declara al modelo y además ejecutar() la rechaza: el límite está aquí, no en el prompt.
import { memoria } from './memory.js';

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
  borrar_nota: {
    description: 'Borra una nota (o algo que sabes de Cristian, con tipo="datos") buscándola por sus palabras: "borra la nota del pan", "elimina lo de la tinta". Usa palabras clave de la nota.',
    parameters: { type: 'OBJECT', properties: { nota: S('Palabras de la nota a borrar.'), tipo: S('notas o datos', { enum: ['notas', 'datos'] }) }, required: ['nota'] },
  },
  olvidar: {
    description: 'Borra un dato, nota o resumen por su id (el que aparece entre corchetes). Confirma con Cristian antes si no fue explícito.',
    parameters: { type: 'OBJECT', properties: { id: S('El id, por ejemplo n1abc23.') }, required: ['id'] },
  },
  temporizador: {
    description: 'Pone un temporizador (timer) con cuenta regresiva visible en pantalla y alarma al terminar. Úsalo para "pon un timer", "avísame en X minutos", "cuenta X segundos".',
    parameters: {
      type: 'OBJECT',
      properties: { minutos: { type: 'NUMBER', description: 'Minutos (puede ser 0 si solo hay segundos).' }, segundos: { type: 'INTEGER', description: 'Segundos adicionales.' }, etiqueta: S('Nombre corto: "pasta", "descanso"...') },
    },
  },
  cancelar_temporizador: {
    description: 'Cancela temporizadores o recordatorios. Sin etiqueta cancela el más reciente; con etiqueta "todos" los cancela todos.',
    parameters: { type: 'OBJECT', properties: { etiqueta: S('Cuál cancelar (o "todos").') } },
  },
  ver_temporizadores: {
    description: 'Dice qué temporizadores, recordatorios y pomodoro están activos y cuánto les falta.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  modo_enfoque: {
    description: 'Pomodoro / modo enfoque / concentración: arranca bloques de enfoque con descansos, barra de progreso y alarmas. Úsalo de una cuando lo pida. minutos=0 lo detiene.',
    parameters: {
      type: 'OBJECT',
      properties: {
        minutos: { type: 'INTEGER', description: 'Minutos de enfoque por bloque (por defecto 25). 0 para detenerlo.' },
        descanso: { type: 'INTEGER', description: 'Minutos de descanso entre bloques (por defecto 5).' },
        ciclos: { type: 'INTEGER', description: 'Cuántos bloques de enfoque (por defecto 4).' },
      },
    },
  },
  recordatorio: {
    description:
      'Programa un recordatorio con alarma (suena aunque la app esté cerrada, en la app de Android). Usa UNA forma: ' +
      'en_minutos ("en 20 minutos"); hora y/o fecha ("mañana a las 3 pm" → fecha AAAA-MM-DD + hora "15:00"); ' +
      'dias + hora para repetir ("todos los lunes a las 9" → dias ["lunes"], hora "09:00"; también "todos", "entre semana", "fines de semana"); ' +
      'cada_minutos para repetir cada X minutos; con desde/hasta suena solo en ese horario y se repite cada día ' +
      '("cada hora de 8 am a 8 pm todos los días" → cada_minutos 60, desde "08:00", hasta "20:00", dias ["todos"]).',
    parameters: {
      type: 'OBJECT',
      properties: {
        texto: S('Qué hay que recordar.'),
        en_minutos: { type: 'NUMBER', description: 'Dentro de cuántos minutos.' },
        fecha: S('Fecha AAAA-MM-DD (calcúlala con la fecha de hoy).'),
        hora: S('Hora en formato 24 h, HH:MM.'),
        horas: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Si son varias horas (ej. pastilla a las 8 am y 8 pm → ["08:00","20:00"]).' },
        dias: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Días para repetir: lunes, martes... o "todos", "entre semana", "fines de semana".' },
        cada_minutos: { type: 'INTEGER', description: 'Repetir cada X minutos (5 a 1440).' },
        desde: S('Con cada_minutos: hora de inicio del horario, HH:MM (24 h).'),
        hasta: S('Con cada_minutos: hora final del horario (incluida), HH:MM (24 h).'),
      },
      required: ['texto'],
    },
  },
  agregar_tarea: {
    description: 'Agrega una tarea a la lista de pendientes ("tengo que...", "agrega a mis tareas...").',
    parameters: { type: 'OBJECT', properties: { texto: S('La tarea.'), prioridad: S('alta, media o baja.', { enum: ['alta', 'media', 'baja'] }), para: S('Para cuándo (opcional, en palabras).') }, required: ['texto'] },
  },
  completar_tarea: {
    description: 'Marca una tarea como hecha ("ya terminé...", "listo lo de...").',
    parameters: { type: 'OBJECT', properties: { tarea: S('El id o palabras de la tarea.') }, required: ['tarea'] },
  },
  ver_tareas: {
    description: 'Muestra la lista de tareas en pantalla ("qué tengo pendiente", "qué sigo").',
    parameters: { type: 'OBJECT', properties: {} },
  },
  empezar_trabajo: {
    description: 'Empieza a medir el tiempo en un proyecto ("empiezo con el informe"). Si había otro, lo cierra.',
    parameters: { type: 'OBJECT', properties: { proyecto: S('Nombre corto del proyecto.') }, required: ['proyecto'] },
  },
  terminar_trabajo: {
    description: 'Deja de medir el tiempo del proyecto actual ("terminé", "paro").',
    parameters: { type: 'OBJECT', properties: {} },
  },
  informe_tiempo: {
    description: 'Muestra cuánto tiempo ha trabajado por proyecto.',
    parameters: { type: 'OBJECT', properties: { periodo: S('hoy o semana', { enum: ['hoy', 'semana'] }) } },
  },
  buenos_dias: {
    description: 'Resumen para empezar el día: fecha, clima, tareas, recordatorios de hoy. Úsalo con "buenos días", "cómo está mi día", "qué tengo hoy".',
    parameters: { type: 'OBJECT', properties: {} },
  },
  cierre_del_dia: {
    description: 'Cierre del día: qué hizo, cuánto trabajó, qué quedó pendiente. Úsalo con "cerré el día", "terminé por hoy", "resumen del día". Después pregúntale qué hará mañana y agrégalo como tareas.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  pausas_activas: {
    description: 'Activa (o desactiva con minutos=0) recordatorios de pausa activa: agua, estirarse, descansar la vista.',
    parameters: { type: 'OBJECT', properties: { minutos: { type: 'INTEGER', description: 'Cada cuántos minutos (por defecto 50). 0 para apagarlas.' } } },
  },
  enviar_telegram: {
    description: 'Le manda un mensaje al celular de Cristian por Telegram ("mándame esto al celular", "envíame la lista").',
    parameters: { type: 'OBJECT', properties: { texto: S('El mensaje.') }, required: ['texto'] },
  },
  notion: {
    description: 'Guarda una nota o tarea en el Notion de Cristian ("guárdalo en Notion").',
    parameters: { type: 'OBJECT', properties: { texto: S('El contenido.'), tipo: S('nota o tarea', { enum: ['nota', 'tarea'] }) }, required: ['texto'] },
  },
  gmail: {
    description: 'Revisa los correos no leídos de Gmail (remitente, asunto y un resumen). Solo lectura.',
    parameters: { type: 'OBJECT', properties: { cantidad: { type: 'INTEGER', description: 'Cuántos (por defecto 5).' } } },
  },
  casa: {
    description:
      'Casa inteligente (enchufes y luces de Smart Life): prender, apagar, ver si están prendidos o cuánto consumen. ' +
      'El enchufe del estudio se llama "estudio". Úsalo para "prende el estudio", "apaga la luz del estudio", "¿está prendido el estudio?", "qué aparatos tengo".',
    parameters: {
      type: 'OBJECT',
      properties: {
        accion: S('Qué hacer.', { enum: ['prender', 'apagar', 'estado', 'lista'] }),
        dispositivo: S('Nombre o lugar del aparato ("estudio"). Vacío si solo hay uno.'),
      },
      required: ['accion'],
    },
  },
  vigilante_correo: {
    description:
      'El vigilante de Gmail (en la Mac): revisa solo el correo cada rato y avisa por voz SOLO lo importante (pedidos, códigos de entrega, citas, ' +
      'medicamentos, pagos, trabajo); ignora publicidad y spam. Úsalo para activarlo, apagarlo, cambiar cada cuánto o el horario, ' +
      'revisar ya ("revisa si me llegó algo") o saber cómo está.',
    parameters: {
      type: 'OBJECT',
      properties: {
        activo: { type: 'BOOLEAN', description: 'true = activarlo, false = apagarlo. Omitir para no cambiarlo.' },
        cada_minutos: { type: 'INTEGER', description: 'Cada cuántos minutos revisa (5 a 240).' },
        desde: S('Hora en que empieza a revisar, HH:MM (24 h).'),
        hasta: S('Hora en que deja de revisar, HH:MM (24 h).'),
        revisar_ya: { type: 'BOOLEAN', description: 'true = que revise ahora mismo.' },
      },
    },
  },
  calendario: {
    description: 'Muestra los eventos de Google Calendar de hoy o de los próximos días.',
    parameters: { type: 'OBJECT', properties: { dias: { type: 'INTEGER', description: '1 = hoy, 7 = la semana.' } } },
  },
  crear_evento: {
    description: 'Crea un evento en Google Calendar. Confirma con Cristian título, fecha y hora antes de crearlo.',
    parameters: {
      type: 'OBJECT',
      properties: { titulo: S('Título.'), fecha: S('AAAA-MM-DD.'), hora: S('HH:MM (24 h).'), duracion_min: { type: 'INTEGER', description: 'Duración en minutos (60 por defecto).' }, descripcion: S('Detalle opcional.') },
      required: ['titulo', 'fecha', 'hora'],
    },
  },
  respaldo_drive: {
    description: 'Guarda una copia de toda la memoria (notas, tareas, datos) en Google Drive.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  musica: {
    description:
      'Pone música o podcasts en Spotify y la controla. accion: reproducir (con "que" = canción, artista, álbum, playlist, género o podcast; vacío = música aleatoria), ' +
      'buscar (abre la búsqueda en Spotify), pausar, seguir, siguiente, anterior, aleatorio (activa el modo aleatorio), que_suena (qué canción está sonando), volumen ("subir", "bajar" o un porcentaje).',
    parameters: {
      type: 'OBJECT',
      properties: {
        accion: S('Qué hacer.', { enum: ['reproducir', 'buscar', 'pausar', 'seguir', 'siguiente', 'anterior', 'aleatorio', 'que_suena', 'volumen'] }),
        que: S('Qué poner o buscar: "Despacito", "Karol G", "Un verano sin ti", "lofi para concentrarse", "podcast La Pulla". Para volumen: subir, bajar o 0-100.'),
        tipo: S('Qué es.', { enum: ['cancion', 'artista', 'album', 'playlist', 'genero', 'podcast', 'aleatorio'] }),
      },
      required: ['accion'],
    },
  },
  buscar_info: {
    description: 'Busca información en Wikipedia sobre un tema, artista, álbum, podcast, persona o lugar. Úsalo cuando no estés seguro de un dato.',
    parameters: { type: 'OBJECT', properties: { tema: S('Qué buscar.') }, required: ['tema'] },
  },
  buscar_web: {
    description: 'Busca en internet información actual (noticias, precios, horarios, resultados, datos que no sabes o que cambian).',
    parameters: { type: 'OBJECT', properties: { pregunta: S('Qué buscar, como pregunta completa.') }, required: ['pregunta'] },
  },
  google_sheets: {
    description: 'Consulta o edita una hoja de cálculo de Google Sheets de Cristian por su nombre: leer (ver datos), agregar_fila (añadir al final), escribir (cambiar celdas).',
    parameters: {
      type: 'OBJECT',
      properties: {
        accion: S('Qué hacer.', { enum: ['leer', 'agregar_fila', 'escribir'] }),
        hoja: S('Nombre del archivo en Drive (o parte del nombre).'),
        rango: S('Opcional. Pestaña y celdas, ej. "Gastos!A1:D20" o "B5".'),
        valores: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Para agregar_fila/escribir: los valores en orden.' },
      },
      required: ['accion', 'hoja'],
    },
  },
  encargar_al_mac: {
    description:
      'Le delega un trabajo a Claude en el Mac de Cristian, que usa Chrome con sus sesiones: MAIA (ver o crear tareas, "Mi Semana"), Jira (solo leer), Figma, ' +
      'Gmail del trabajo, investigar a fondo en internet, revisar o llenar páginas, redactar textos o documentos, organizar su trabajo. Tarda de segundos a minutos; ' +
      'el resultado llega solo después (se lo dices cuando llegue).',
    parameters: { type: 'OBJECT', properties: { texto: S('La instrucción completa para el Mac, en español, con todos los datos que dio Cristian (fechas: escribe la fecha real).') }, required: ['texto'] },
  },
  preguntar_a_claude: {
    description: 'Abre la app de Claude en la tablet con una pregunta lista (para respuestas largas o trabajos que Cristian quiera hacer allá).',
    parameters: { type: 'OBJECT', properties: { texto: S('Lo que se le pregunta a Claude.') }, required: ['texto'] },
  },
  festivos: {
    description: 'Próximos días festivos (por defecto de Colombia). Úsalo con "cuándo es el próximo festivo", "hay puente".',
    parameters: { type: 'OBJECT', properties: { pais: S('Código del país, CO por defecto.'), cantidad: { type: 'INTEGER', description: 'Cuántos mostrar (por defecto 3).' } } },
  },
  tasa_cambio: {
    description: 'Convierte dinero entre monedas con la tasa del día (USD, COP, EUR...).',
    parameters: { type: 'OBJECT', properties: { cantidad: { type: 'NUMBER', description: 'Cantidad (por defecto 1).' }, de: S('Moneda origen, código ISO (USD).'), a: S('Moneda destino (COP).') }, required: ['de', 'a'] },
  },
  mostrar_notas: {
    description: 'Muestra en pantalla las notas guardadas como post-its (o lo que sabes de Cristian con tipo="datos"). Úsalo cuando pida ver, leer o repasar sus notas.',
    parameters: { type: 'OBJECT', properties: { tipo: S('notas o datos', { enum: ['notas', 'datos'] }), consulta: S('Filtrar por palabras (opcional).') } },
  },
  mostrar_hora: {
    description: 'Muestra un reloj grande con la hora y la fecha.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  clima: {
    description: 'Consulta el clima actual y de hoy de una ciudad y lo muestra en pantalla.',
    parameters: { type: 'OBJECT', properties: { ciudad: S('Ciudad. Si no la dice, usa la de los ajustes.') } },
  },
  poner_cara: {
    description: 'Cambia tu expresión o haz un gesto para acompañar lo que dices (reírte, guiñar, asentir, celebrar...). Úsalo seguido, eres expresivo.',
    parameters: {
      type: 'OBJECT',
      properties: {
        expresion: S('Expresión o gesto.', {
          enum: ['feliz', 'sorprendido', 'triste', 'pensando', 'enfocado', 'bravo', 'enamorado', 'risa', 'guiño', 'asentir', 'negar', 'confundido', 'celebrar', 'cansado'],
        }),
      },
      required: ['expresion'],
    },
  },
};

// Para no gastar el cupo gratis: a cada pedido solo se le mandan las acciones relacionadas.
const NUCLEO = ['recordatorio', 'temporizador', 'guardar_nota', 'agregar_tarea', 'recordar_dato', 'musica', 'buscar_web', 'encargar_al_mac'];
const GRUPOS = [
  [/recuerd|alarma|avis|despiert|pastilla|medicina|cita/, ['recordatorio', 'ver_temporizadores', 'cancelar_temporizador']],
  [/timer|temporizador|cuenta|minuto|segundo|cancel|cuanto falta|quita/, ['temporizador', 'cancelar_temporizador', 'ver_temporizadores']],
  [/pomodoro|enfoque|concentr|foco|estudiar/, ['modo_enfoque', 'empezar_trabajo', 'pausas_activas']],
  [/nota|anot|apunt|guard|olvid|borr|elimin/, ['guardar_nota', 'buscar_notas', 'mostrar_notas', 'borrar_nota', 'olvidar']],
  [/tarea|pendiente|hecho|hice|termin|lista|sigo|siguiente cosa/, ['agregar_tarea', 'completar_tarea', 'ver_tareas']],
  [/sabes de mi|recuerda que|me gusta|me llamo|mi (mama|papa|novia|esposa|hijo|hija|hermano|hermana|jefe)/, ['recordar_dato', 'mostrar_notas', 'olvidar']],
  [/empiezo|empece|trabaj|proyecto|horas|cuanto tiempo/, ['empezar_trabajo', 'terminar_trabajo', 'informe_tiempo']],
  [/buenos dias|buen dia|mi dia|que tengo hoy|como esta mi dia/, ['buenos_dias', 'calendario']],
  [/cerr|cierre|por hoy|resumen del dia/, ['cierre_del_dia']],
  [/pausa activa|agua|estir/, ['pausas_activas']],
  [/clima|llov|lluvia|temperatura|frio|calor|sol/, ['clima']],
  [/hora|fecha|que dia/, ['mostrar_hora']],
  [/festivo|puente|feriado/, ['festivos']],
  [/dolar|euro|peso|cambio|moneda|cuanto (es|son|vale)/, ['tasa_cambio']],
  [/music|cancion|pon |ponme|reproduc|spotify|podcast|album|playlist|pausa|siguiente|anterior|volumen|sube|baja|artista/, ['musica', 'buscar_info']],
  [/quien|que es|busca|investiga|informacion|noticia|internet|web|google|precio|resultado/, ['buscar_web', 'buscar_info']],
  [/telegram|celular|mandame|enviame|manda/, ['enviar_telegram']],
  [/notion/, ['notion']],
  [/prende|prendas|enciende|apaga|apagues|enchufe|estudio|luz|luces|aparato|casa|consum/, ['casa', 'recordatorio']],
  [/correo|gmail|email|mail|vigila|llego algo|llegue algo/, ['gmail', 'vigilante_correo']],
  [/calendario|agenda|evento|reunion|cita|agend/, ['calendario', 'crear_evento']],
  [/drive|copia|respaldo/, ['respaldo_drive']],
  [/hoja|sheet|excel|tabla|planilla|celda|fila/, ['google_sheets']],
  [/claude/, ['preguntar_a_claude']],
  [/cara|rie|guin|baila|celebr|enoj|bravo|triste/, ['poner_cara']],
];
const sinTilde = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export function accionesPara(textos, disponibles) {
  const t = sinTilde([].concat(textos).join(' '));
  const elegidas = new Set(NUCLEO);
  for (const [re, nombres] of GRUPOS) if (re.test(t)) nombres.forEach((n) => elegidas.add(n));
  return disponibles.filter((d) => elegidas.has(d.name));
}

// `app` expone lo que las acciones necesitan de la interfaz (cara, temporizadores, avisos).
export function crearAcciones(permisos, app) {
  const activas = Object.keys(DECLARACIONES).filter((n) => permisos[n] === 'on');

  const impl = {
    recordar_dato: ({ dato }) => memoria.recordarDato(dato),
    guardar_nota: ({ texto, etiqueta }) => memoria.guardarNota(texto, etiqueta),
    buscar_notas: ({ consulta }) => ({ resultados: memoria.buscar(consulta) }),
    olvidar: ({ id }) => memoria.olvidar(id),
    borrar_nota: ({ nota, tipo }) => app.borrarNota(nota, tipo),
    temporizador: ({ minutos = 0, segundos = 0, etiqueta = '' }) => {
      const ms = (Number(minutos) || 0) * 60000 + (Number(segundos) || 0) * 1000;
      if (ms < 1000 || ms > 24 * 3600000) return { ok: false, error: 'Duración no válida.' };
      return app.crearTimer('timer', ms, etiqueta);
    },
    cancelar_temporizador: ({ etiqueta }) => app.cancelarTimer(etiqueta),
    ver_temporizadores: () => app.verTimers(),
    modo_enfoque: ({ minutos = 25, descanso = 5, ciclos = 4 }) => {
      const m = Math.max(0, Math.min(180, Math.round(Number(minutos) || 0)));
      if (m === 0) return app.detenerEnfoque();
      const d = Math.max(1, Math.min(60, Math.round(Number(descanso) || 5)));
      const c = Math.max(1, Math.min(12, Math.round(Number(ciclos) || 4)));
      return app.iniciarEnfoque(m, d, c);
    },
    recordatorio: (args) => app.crearRecordatorio(args),
    agregar_tarea: ({ texto, prioridad, para }) => app.agregarTarea(texto, prioridad, para),
    completar_tarea: ({ tarea }) => app.completarTarea(tarea),
    ver_tareas: () => app.verTareas(),
    empezar_trabajo: ({ proyecto }) => app.empezarTrabajo(proyecto),
    terminar_trabajo: () => app.terminarTrabajo(),
    informe_tiempo: ({ periodo }) => app.informeTiempo(periodo),
    buenos_dias: () => app.buenosDias(),
    cierre_del_dia: () => app.cierreDelDia(),
    pausas_activas: ({ minutos = 50 }) => app.pausasActivas(minutos),
    tasa_cambio: (args) => app.tasaCambio(args),
    festivos: (args) => app.festivos(args),
    buscar_web: ({ pregunta }) => app.buscarWeb(pregunta),
    google_sheets: (args) => app.sheets(args),
    preguntar_a_claude: ({ texto }) => app.preguntarAClaude(texto),
    encargar_al_mac: ({ texto }) => app.encargarMac(texto),
    musica: (args) => app.musica(args),
    buscar_info: ({ tema }) => app.buscarInfo(tema),
    enviar_telegram: ({ texto }) => app.enviarTelegram(texto),
    notion: ({ texto, tipo }) => app.guardarEnNotion(texto, tipo),
    gmail: ({ cantidad }) => app.gmail(cantidad),
    vigilante_correo: (args) => app.vigilanteCorreo(args),
    casa: (args) => app.casa(args),
    calendario: ({ dias }) => app.calendario(dias),
    crear_evento: (args) => app.crearEvento(args),
    respaldo_drive: () => app.respaldoDrive(),
    mostrar_notas: ({ tipo = 'notas', consulta = '' }) => app.mostrarNotas(tipo, consulta),
    mostrar_hora: () => app.mostrarHora(),
    clima: ({ ciudad }) => app.clima(ciudad),
    poner_cara: ({ expresion }) => ({ ok: app.cara.reaccionar(expresion) }),
  };

  // Algunos modelos repiten la misma acción en un turno (notas duplicadas): se ejecuta una sola vez.
  const hechas = new Map();
  return {
    declaraciones: activas.map((name) => ({ name, ...DECLARACIONES[name] })),
    nuevoTurno: () => hechas.clear(),
    async ejecutar(nombre, args) {
      if (!activas.includes(nombre)) return { ok: false, error: 'Esa acción no está permitida.' };
      const clave = nombre + JSON.stringify(args);
      if (hechas.has(clave)) return { ...hechas.get(clave), nota: 'Ya lo hiciste en este turno; no lo repitas.' };
      const r = await impl[nombre](args);
      hechas.set(clave, r);
      app.alUsarAccion?.(nombre, args, r);
      return r;
    },
  };
}
