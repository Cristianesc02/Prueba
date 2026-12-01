// Valores por defecto de Troco. Todo esto se puede cambiar desde el engranaje (⚙) en la tablet,
// sin tocar código. Lo que cambies allá se guarda en la tablet y tiene prioridad sobre esto.
export const DEFAULTS = {
  nombre: 'Troco',
  // 'gratis' = voz de Chrome + Groq (clave gratis, sin tarjeta). 'gemini' = Gemini Live (clave de Google).
  motor: 'gratis',
  vozSistema: '', // voz de la tablet para el modo gratis ('' = la mejor en español)
  voz: 'Puck', // voces de Gemini: Puck, Charon, Kore, Fenrir, Aoede, Leda, Orus, Zephyr
  personalidad:
    'Eres Troco, el asistente personal de Cristian. Hablas español colombiano, cercano y con ' +
    'buen humor; puedes decir "parce" de vez en cuando, sin exagerar. Respondes corto (1 a 3 ' +
    'frases) salvo que te pidan más detalle. Si no sabes algo, lo dices.',
  colorOjos: '#7cf7ff',
  vista: 'casa', // 'casa' = Troco en su casita · 'cara' = solo la cara grande
  ciudad: '', // para el clima, si no dices cuál
  tonoVoz: 0.85, // un poco más grave: voz masculina // modo gratis: <1 más grave, >1 más agudo
  velocidadVoz: 1.05,
  modeloClaude: 'claude-opus-5-5', // si eliges Claude como cerebro (de pago)
  modelo: 'auto', // 'auto' = Troco elige el mejor modelo de voz en vivo disponible para tu clave
  segundosParaDormir: 45, // sin hablar este tiempo, Troco cierra el micrófono y se duerme
  mostrarSubtitulos: true,
  interrumpirConVoz: true, // le hablas encima y se calla
  respaldoDiario: true,
  pedidosTelegram: true, // le escribes al bot de Telegram y Troco lo hace (solo tu chat) // copia diaria en Google Drive (si está conectado)
  escuchaSiempre: true, // se despierta al oír su nombre ("Hola Troco")
  // Permisos de acciones: 'on' = la puede usar, 'off' = el modelo ni sabe que existe.
  // El límite está en el código (tools.js), no en el prompt.
  acciones: {
    recordar_dato: 'on',
    guardar_nota: 'on',
    buscar_notas: 'on',
    olvidar: 'on',
    borrar_nota: 'on',
    temporizador: 'on',
    cancelar_temporizador: 'on',
    ver_temporizadores: 'on',
    modo_enfoque: 'on',
    recordatorio: 'on',
    mostrar_notas: 'on',
    mostrar_hora: 'on',
    clima: 'on',
    poner_cara: 'on',
    agregar_tarea: 'on',
    completar_tarea: 'on',
    ver_tareas: 'on',
    empezar_trabajo: 'on',
    terminar_trabajo: 'on',
    informe_tiempo: 'on',
    buenos_dias: 'on',
    cierre_del_dia: 'on',
    pausas_activas: 'on',
    tasa_cambio: 'on',
    festivos: 'on',
    buscar_web: 'on',
    google_sheets: 'on',
    preguntar_a_claude: 'on',
    encargar_al_mac: 'on',
    musica: 'on',
    buscar_info: 'on',
    enviar_telegram: 'on',
    notion: 'on',
    gmail: 'on',
    vigilante_correo: 'on',
    casa: 'on',
    calendario: 'on',
    crear_evento: 'on',
    respaldo_drive: 'on',
  },
};

export const VOCES = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Aoede', 'Leda', 'Orus', 'Zephyr'];
