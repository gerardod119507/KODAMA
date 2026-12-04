'use strict';

const {leerRegla} = require('./recurrencia.cjs');

function cargarChrono(cargar) {
  try {
    return cargar();
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND' || !error.message.startsWith("Cannot find module 'chrono-node/es'")) throw error;
    return null;
  }
}

const chrono = typeof KODAMA_CON_CHRONO !== 'undefined' && !KODAMA_CON_CHRONO
  ? null : cargarChrono(() => require('chrono-node/es'));
const ZONA = 'America/La_Paz';
const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const PATRON_DIA = '(?:domingos?|lunes|martes|miercoles|jueves|viernes|sabados?)';
const PATRON_MES = '(?:' + MESES.join('|') + ')';
const PATRON_PERIODO = '(?:(?:de|por|en) la (?:manana|tarde|noche|madrugada)|del mediodia|[ap]\\s*\\.?\\s*m\\b\\.?)';
const HOY = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const norm = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const pad = n => String(n).padStart(2, '0');
const iso = (y, m, d) => String(y).padStart(4, '0') + '-' + pad(m) + '-' + pad(d);
const min = h => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
const hhmm = n => pad(Math.floor(n / 60)) + ':' + pad(n % 60);
const validTime = s => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s || '');
const civil = s => new Date(s + 'T00:00:00.000Z');
const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') &&
  !Number.isNaN(civil(s).getTime()) && civil(s).toISOString().slice(0, 10) === s;

function sumar(fecha, dias) {
  const d = civil(fecha);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

function referencia(ahora) {
  const p = Object.fromEntries(HOY.formatToParts(ahora).map(x => [x.type, x.value]));
  const hoy = iso(p.year, p.month, p.day);
  const hora = p.hour + ':' + p.minute;
  return {hoy, hora, local: new Date(hoy + 'T' + hora + ':00.000Z')};
}

const UNIDADES = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve',
  'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciseis', 'diecisiete', 'dieciocho', 'diecinueve',
  'veinte', 'veintiuno', 'veintidos', 'veintitres', 'veinticuatro', 'veinticinco', 'veintiseis', 'veintisiete',
  'veintiocho', 'veintinueve'];
const DECENAS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const NUMEROS = new Map(UNIDADES.map((numero, i) => [numero, i]));
NUMEROS.set('un', 1).set('una', 1).set('veintiun', 21).set('veintiuna', 21).set('cien', 100);
for (let i = 3; i < DECENAS.length; i++) {
  NUMEROS.set(DECENAS[i], i * 10);
  for (let j = 1; j < 10; j++) NUMEROS.set(DECENAS[i] + ' y ' + UNIDADES[j], i * 10 + j);
}
const NUMERO = '(?:\\d+|' + [...NUMEROS.keys()].sort((a, b) => b.length - a.length).join('|') + ')';
const NUMERO_RELOJ = '(?:\\d{1,2}|' + [...NUMEROS].filter(([, n]) => n <= 59)
  .map(([palabra]) => palabra).sort((a, b) => b.length - a.length).join('|') + ')';

function numero(texto) {
  return /^\d+$/.test(texto) ? Number(texto) : NUMEROS.get(texto);
}

function cantidades(texto) {
  const rx = new RegExp('\\b(' + NUMERO + ')\\s+(?:clases?|sesiones?)\\b', 'g');
  return [...new Set([...norm(texto).matchAll(rx)].map(m => numero(m[1])))];
}

function textoConPosiciones(original) {
  const posiciones = [];
  let texto = '';
  let indice = 0;
  for (const caracter of original) {
    const forma = norm(caracter);
    for (let i = 0; i < forma.length; i++) posiciones.push(indice);
    texto += forma;
    indice += caracter.length;
  }
  posiciones.push(original.length);
  return {texto, posiciones};
}

function entidad(tipo, index, end, datos) {
  return {tipo, posicion: [index, end], ...datos};
}

function solapa(a, b) {
  return a.posicion[0] < b.posicion[1] && b.posicion[0] < a.posicion[1];
}

function fechaEntidad(index, end, fecha, hoy) {
  if (!validDate(fecha)) return entidad('fecha', index, end, {problema: '¿En qué fecha será la clase? Indica una fecha válida.'});
  return entidad('fecha', index, end, fecha < hoy ? {fecha, pendiente: 'pasada'} : {fecha});
}

function fechaSemana(dia, ref, modificador) {
  const hoy = civil(ref.hoy).getUTCDay();
  const offset = (dia - hoy + 7) % 7;
  const desdeLunes = (dia + 6) % 7 - (hoy + 6) % 7;
  if (modificador === 'siguiente') return {fecha: sumar(ref.hoy, desdeLunes + 7)};
  if (modificador === 'esta') {
    const fecha = sumar(ref.hoy, desdeLunes);
    return fecha < ref.hoy ? {fecha, pendiente: 'pasada'} : {fecha};
  }
  if (modificador === 'proximo' && !offset) return {fecha: sumar(ref.hoy, 7)};
  return offset ? {fecha: sumar(ref.hoy, offset)} : {fecha: ref.hoy, pendiente: 'hoy_o_proxima'};
}

function extraerFechas(texto, ref) {
  const fechas = [];
  const reservar = (m, valor) => {
    const propuesta = fechaEntidad(m.index, m.index + m[0].length, valor, ref.hoy);
    if (!fechas.some(f => solapa(f, propuesta))) fechas.push(propuesta);
  };
  for (const m of texto.matchAll(/\b(\d{4})-(\d\d)-(\d\d)\b/g)) reservar(m, iso(m[1], m[2], m[3]));
  for (const m of texto.matchAll(/\b(\d{1,2})([/.-])(\d{1,2})(?:\2(\d{4}|\d{2}))?\b/g)) {
    // Una fracción con punto o guion requiere año. Evita tratar horas o rangos
    // dictados con puntuación como fechas numéricas.
    if (m[2] !== '/' && !m[4]) continue;
    const anio = m[4]?.length === 2 ? 2000 + Number(m[4]) : m[4] || ref.hoy.slice(0, 4);
    reservar(m, iso(anio, m[3], m[1]));
  }
  const fechaEnPalabras = new RegExp('\\b(primero|' + NUMERO + ')\\s+de\\s+(' + PATRON_MES + ')(?:\\s+de(?:l ano)?\\s+(\\d{4}))?\\b', 'g');
  for (const m of texto.matchAll(fechaEnPalabras)) {
    reservar(m, iso(m[3] || ref.hoy.slice(0, 4), MESES.indexOf(m[2]) + 1, m[1] === 'primero' ? 1 : numero(m[1])));
  }
  const relativos = {
    'anteayer': -2, 'antes de ayer': -2, 'ayer': -1, 'hoy': 0,
    'esta manana': 0, 'esta tarde': 0, 'esta noche': 0, 'manana': 1, 'pasado manana': 2,
  };
  for (const m of texto.matchAll(/\b(antes de ayer|anteayer|pasado manana|ayer|hoy|esta (?:manana|tarde|noche)|manana)\b/g)) {
    if (m[1] === 'manana' && /\b(?:(?:de|en|por|a) la|esta) $/.test(texto.slice(0, m.index))) continue;
    reservar(m, sumar(ref.hoy, relativos[m[1]]));
  }

  // Se aplica el calificador de semana a los días de la misma cláusula.
  const semana = /\b(?:(siguiente|proxima) semana|semana (siguiente|proxima)|(esta) semana|semana (actual))\b/g;
  const separador = /[.;!?]|\b(?:luego|despues|finalmente|a continuacion)\b/g;
  const cortes = [-1, ...[...texto.matchAll(separador)].map(m => m.index), texto.length];
  const calificadores = [...texto.matchAll(semana)];
  const dias = new RegExp('\\b(?:(proximo|siguiente)\\s+)?(' + PATRON_DIA + ')\\b', 'g');
  for (const m of texto.matchAll(dias)) {
    const posicion = m.index;
    const inicio = cortes.findLast(corte => corte < posicion);
    const fin = cortes.find(corte => corte > posicion);
    const calificador = calificadores.find(s => s.index > inicio && s.index < fin);
    const modificador = calificador ? (calificador[3] || calificador[4] ? 'esta' : 'siguiente') : m[1] ? 'proximo' : '';
    const dia = DIAS.indexOf(m[2].replace(/^(sabado|domingo)s$/, '$1'));
    const propuesta = entidad('fecha', posicion, posicion + m[0].length, {...fechaSemana(dia, ref, modificador), dia});
    if (!fechas.some(f => solapa(f, propuesta))) fechas.push(propuesta);
  }
  for (const m of calificadores) {
    const inicio = cortes.findLast(corte => corte < m.index);
    const fin = cortes.find(corte => corte > m.index);
    if (fechas.some(f => f.posicion[0] > inicio && f.posicion[0] < fin)) continue;
    const primeraFecha = sumar(ref.hoy, (m[3] || m[4] ? 0 : 7) - (civil(ref.hoy).getUTCDay() + 6) % 7);
    fechas.push(entidad('fecha', m.index, m.index + m[0].length, {
      semana: primeraFecha, problema: '¿Qué día de esa semana será la clase?',
    }));
  }
  return fechas;
}

function periodoDe(texto) {
  const forma = norm(texto).replace(/[.\s]+/g, ' ').trim();
  if (/\ba ?m\b|\b(?:la manana|madrugada)\b/.test(forma)) return 'am';
  if (/\bp ?m\b|\b(?:tarde|noche|mediodia)\b/.test(forma)) return 'pm';
  return null;
}

function resolverReloj(reloj, periodo) {
  if (!reloj) return null;
  const {hora, minuto} = reloj;
  if (!Number.isInteger(hora) || !Number.isInteger(minuto) || hora < 0 || hora > 23 || minuto < 0 || minuto > 59) return null;
  const p = hora === 12 && /\bnoche\b/.test(norm(periodo)) ? 'am' :
    periodo === 'am' || periodo === 'pm' ? periodo : periodoDe(periodo);
  if (!p) return null;
  if (hora > 12 || hora === 0) return (hora >= 12) === (p === 'pm') ? hhmm(hora * 60 + minuto) : null;
  return hhmm((hora % 12 + (p === 'pm' ? 12 : 0)) * 60 + minuto);
}

function extraerDuraciones(texto) {
  const unidad = '(?:horas?|minutos?)';
  const rx = new RegExp('\\b(?:media\\s+hora|(' + NUMERO + ')\\s+(' + unidad + ')(?:\\s+y\\s+(?:(media|cuarto)\\b|(' + NUMERO + ')\\s+minutos?\\b))?)\\b', 'g');
  return [...texto.matchAll(rx)].map(m => {
    const minutos = m[1] ? numero(m[1]) * (m[2].startsWith('hora') ? 60 : 1) +
      (m[3] === 'media' ? 30 : m[3] === 'cuarto' ? 15 : m[4] ? numero(m[4]) : 0) : 30;
    const datos = minutos > 0 && minutos < 1440 ? {minutos} : {problema: '¿Cuánto dura la clase? Indica una duración entre uno y 1439 minutos.'};
    return entidad('duracion', m.index, m.index + m[0].length, datos);
  });
}

const relojPorcion = new RegExp('^(' + NUMERO_RELOJ + ')(?=\\b|[ap]\\s*\\.?\\s*m\\b)' +
  '(?::(\\d{1,2})(?!\\d)|\\s+y\\s+(media|cuarto|(?:' + NUMERO_RELOJ + ')\\s+minutos?|treinta|quince|cuarenta y cinco)\\b)?' +
  '(?:\\s*(' + PATRON_PERIODO + '))?');

function leerReloj(texto, index, cue, bloqueados) {
  const cursor = index + cue.length;
  const m = relojPorcion.exec(texto.slice(cursor));
  if (!m) return null;
  const fin = cursor + m[0].length;
  if (bloqueados.some(b => b.posicion[0] < fin && b.posicion[1] > cursor)) return null;

  const hora = numero(m[1]);
  const minuto = m[2] ? Number(m[2]) : m[3] === 'media' ? 30 : m[3] === 'cuarto' ? 15 :
    m[3] ? numero(m[3].replace(/\s+minutos?$/, '')) : 0;
  const periodo = m[4] ? periodoDe(m[4]) : null;
  const medianoche = hora === 12 && /\bnoche\b/.test(m[4] || '');
  const clase = /^hasta|^termin/.test(cue) ? 'fin' : /^(?:de|desde)\s/.test(cue) ? 'desde' : 'inicio';
  // El de una fecha o duración y una cantidad sin unidad horaria no son horas.
  const antes = texto.slice(0, index);
  const despues = texto.slice(fin);
  if (/^\s*(?:semanas?|meses?|dias?|clases?|sesiones?)\b/.test(despues) &&
      !m[2] && !m[3] && !periodo) return null;
  if (!cue && !m[2] && !periodo && !/^\s*$/.test(antes)) return null;
  return {index, cursor, fin, clase, periodo, hora, minuto, medianoche, explicito: hora >= 12 || hora === 0 || /^0\d$/.test(m[1])};
}

function salidaReloj(reloj, periodo, campo) {
  const {hora, minuto} = reloj;
  const literal = {hora, minuto};
  if (hora > 23 || minuto > 59) return {problema: '¿Cuál es la hora correcta? El horario indicado no es válido.'};
  const elegido = reloj.medianoche ? 'am' : reloj.periodo || periodo;
  if (elegido) {
    const valor = resolverReloj(literal, elegido);
    return valor ? {[campo]: valor} : {problema: '¿Cuál es la hora correcta? El horario y el período se contradicen.'};
  }
  if (reloj.explicito) return {[campo]: hhmm(hora * 60 + minuto)};
  const clave = campo === 'inicio' ? 'relojInicio' : 'relojFin';
  return {[clave]: literal, pendiente: 'ampm'};
}

function extraerHoras(texto, bloqueados) {
  const todos = [];
  const cues = /\b(?:(?:a|de|desde|hasta)(?:\s+(?:las?|el))?\s+|(?:termina(?:ra)?|finaliza(?:ra)?)\s+(?:a\s+)?(?:las?\s+)?)/g;
  const registrar = (index, cue) => {
    const reloj = leerReloj(texto, index, cue, bloqueados);
    if (!reloj) return;
    // Una búsqueda sin preposición puede empezar dentro de los minutos,
    // como «30 pm» dentro de «6:30 pm». Pertenece al reloj ya extraído.
    if (todos.some(r => r.cursor < reloj.cursor && reloj.fin <= r.fin)) return;
    const duplicado = todos.findIndex(r => r.cursor === reloj.cursor);
    if (duplicado === -1) todos.push(reloj);
    else if (todos[duplicado].index > index) todos[duplicado] = reloj;
  };
  for (const cue of texto.matchAll(cues)) registrar(cue.index, cue[0]);
  for (const m of texto.matchAll(/\b\d{1,2}:\d{1,2}\b/g)) registrar(m.index, '');
  const horaSinCue = new RegExp('\\b' + NUMERO_RELOJ + '\\s*' + PATRON_PERIODO, 'g');
  for (const m of texto.matchAll(horaSinCue)) registrar(m.index, '');
  // Una corrección puede consistir solamente en el número que se oyó.
  if (new RegExp('^\\s*' + NUMERO_RELOJ + '\\s*$').test(texto)) registrar(texto.search(/\S/), '');

  // Tras «de» se admite un extremo separado por guion, incluso sin «a».
  for (const previo of [...todos]) {
    const conector = /^\s*[-–—]\s*/.exec(texto.slice(previo.fin));
    if (conector) registrar(previo.fin, conector[0]);
  }
  // En una lista dictada se puede omitir «a las» a partir del segundo valor.
  todos.sort((a, b) => a.index - b.index || b.fin - a.fin);
  for (let i = 0; i < todos.length; i++) {
    const anterior = todos[i];
    const conector = /^(?:,\s*|\s+y\s+)/.exec(texto.slice(anterior.fin));
    if (!conector) continue;
    const candidato = leerReloj(texto, anterior.fin, conector[0], bloqueados);
    if (candidato && candidato.fin <= (todos[i + 1]?.index ?? texto.length)) todos.splice(i + 1, 0, candidato);
  }
  todos.sort((a, b) => a.index - b.index || b.fin - a.fin);

  const horas = [];
  for (let i = 0; i < todos.length; i++) {
    const a = todos[i];
    const b = todos[i + 1];
    const entre = b ? texto.slice(a.fin, b.index) : '';
    const unido = b && !bloqueados.some(x => x.posicion[0] >= a.fin && x.posicion[1] <= b.index);
    const esRango = unido && a.clase !== 'fin' &&
      (a.clase === 'desde' && /^\s*$/.test(entre) ||
       b.clase === 'fin' && /^\s*(?:y\s+)?$/.test(entre) ||
       /^\s*[-–—]\s*$/.test(entre) && Boolean(entre.trim()) ||
       /^\s*[-–—]/.test(texto.slice(b.index, b.fin)));
    if (esRango) {
      const contextoFin = b.periodo && !a.explicito ? b.periodo : null;
      const datos = {...salidaReloj(a, contextoFin, 'inicio'), ...salidaReloj(b, null, 'fin')};
      if (datos.inicio && datos.fin && datos.fin <= datos.inicio) {
        delete datos.fin;
        datos.problema = '¿A qué hora termina? El fin debe ser posterior al inicio.';
      }
      horas.push(entidad('rango', a.index, b.fin, datos));
      i++;
      continue;
    }
    // Un período final compartido también puede cerrar una lista de horas.
    let periodo = null;
    if (!a.explicito && !a.periodo && a.clase === 'inicio') {
      let anterior = a;
      for (const siguiente of todos.slice(i + 1)) {
        const intermedio = texto.slice(anterior.fin, siguiente.index);
        const conector = texto.slice(siguiente.index, siguiente.fin);
        if (siguiente.clase !== 'inicio' ||
            !/^\s*(?:,|y)?\s*$/.test(intermedio) ||
            !/(?:,|\by\b)/.test(intermedio || conector)) break;
        if (siguiente.periodo) {
          periodo = siguiente.periodo;
          break;
        }
        anterior = siguiente;
      }
    }
    horas.push(entidad('hora', a.index, a.fin, salidaReloj(a, periodo, a.clase === 'fin' ? 'fin' : 'inicio')));
  }
  return horas;
}

function semanasEn(texto) {
  return new RegExp('\\b(' + NUMERO + ')\\s+semanas?\\b').exec(texto);
}

function limites(texto, fechas) {
  const semanas = semanasEn(texto);
  const fechaLimite = fechas.find(f => /\bhasta(?:\s+(?:el|la|fecha))?\s*$/.test(texto.slice(0, f.posicion[0])));
  return {semanas, fechaLimite};
}

function agregarRecurrencia(texto, ref, fechas) {
  const inicio = new RegExp('\\b(?:cada(?:\\s+dia)?|todos\\s+los)\\s+(?=(?:' + PATRON_DIA + ')\\b)').exec(texto);
  if (!inicio) return {fechas};
  const dias = fechas.filter(f => f.dia !== undefined && f.posicion[0] >= inicio.index + inicio[0].length);
  if (!dias.length) return {fechas};
  const {semanas, fechaLimite} = limites(texto, fechas.filter(f => f.posicion[0] > inicio.index));
  // Un «hasta el martes» delimita y no añade otro día a la repetición.
  const diasRegla = [dias[0]];
  for (const f of dias.slice(1)) {
    const anterior = diasRegla.at(-1);
    const enlace = texto.slice(anterior.posicion[1], f.posicion[0]);
    if (f === fechaLimite || !/^(?:\s*,?\s*(?:[ye]\s+)?(?:cada|los?|el)?\s*)$/.test(enlace)) break;
    diasRegla.push(f);
  }
  if (!diasRegla.length) return {fechas};
  const desdeSemana = /\b(?:siguiente|proxima) semana\b|\bsemana (?:siguiente|proxima)\b/.test(texto);
  const desde = desdeSemana ? sumar(ref.hoy, 7 - (civil(ref.hoy).getUTCDay() + 6) % 7) : ref.hoy;
  const limite = fechaLimite?.fecha;
  const regla = JSON.stringify({desde, dias: diasRegla.map(f => f.dia), semanas: semanas ? numero(semanas[1]) : null, hasta: limite || null});
  const fin = Math.max(diasRegla.at(-1).posicion[1], semanas ? semanas.index + semanas[0].length : 0, fechaLimite?.posicion[1] || 0);
  const recurrencia = entidad('recurrencia', inicio.index, fin, {
    regla, ...(!semanas && !fechaLimite ? {pendiente: 'fin_recurrencia'} : {}),
    ...(fechaLimite && (!limite || limite < desde) ? {problema: '¿Hasta qué fecha futura quieres repetir las clases?'} : {}),
  });
  const fechasRestantes = fechas.filter(f => !diasRegla.includes(f) && f !== fechaLimite && !f.semana);
  return {fechas: fechasRestantes, recurrencia};
}

function completarRegla(regla, textoOriginal, ctx) {
  const datos = leerRegla(regla);
  const texto = norm(textoOriginal);
  const fechas = extraerFechas(texto, referencia(ctx.ahora));
  const {semanas, fechaLimite} = limites(texto, fechas);
  if (semanas && !fechaLimite) return JSON.stringify({...datos, semanas: numero(semanas[1]), hasta: null});
  if (fechaLimite?.fecha && !semanas) return JSON.stringify({...datos, semanas: null, hasta: fechaLimite.fecha});
  return null;
}

function fechasChrono(texto, ref, ocupadas) {
  if (!chrono) return [];
  return chrono.casual.parse(texto, {instant: ref.local, timezone: 0}, {forwardDate: true}).flatMap(r => {
    const segmento = texto.slice(r.index, r.index + r.text.length);
    if (!r.start.isCertain('day') || r.end || !/\b(?:dia[s]?|semana[s]?|mes(?:es)?|ano[s]?)\b/.test(segmento)) return [];
    const fecha = iso(r.start.get('year'), r.start.get('month'), r.start.get('day'));
    const propuesta = fechaEntidad(r.index, r.index + r.text.length, fecha, ref.hoy);
    return ocupadas.some(x => solapa(x, propuesta)) ? [] : [propuesta];
  });
}

function sugerenciasReconocedor(reconocedor, texto, ref, ocupadas) {
  return reconocedor(texto, ref.local).flatMap(t => {
    if (ocupadas.some(o => solapa(o, t))) return [];
    if (t.tipo === 'fecha' && validDate(t.fecha) && /\b(?:dias?|semanas?|meses?|anos?|mes|pronto)\b/.test(norm(texto.slice(...t.posicion)))) {
      return [fechaEntidad(...t.posicion, t.fecha, ref.hoy)];
    }
    if (t.tipo === 'duracion' && t.minutos > 0 && t.minutos < 1440 &&
        Number.isInteger(t.minutos) && /\b(?:horas?|minutos?)\b/.test(norm(texto.slice(...t.posicion)))) return [t];
    return [];
  });
}

function extraerTiempos(original, ctx) {
  const ref = referencia(ctx.ahora);
  const {texto, posiciones} = textoConPosiciones(original);
  const fechas = extraerFechas(texto, ref);
  const duraciones = extraerDuraciones(texto);
  const recurrente = agregarRecurrencia(texto, ref, fechas);
  const horas = extraerHoras(texto, [...fechas, ...duraciones]);
  // Los desplazamientos usan el mismo texto sin marcas; los offsets se
  // traducen al original después de cruzar todas las entidades.
  const ocupadas = [...recurrente.fechas, ...duraciones, ...horas];
  if (recurrente.recurrencia) ocupadas.push(recurrente.recurrencia);
  if (ctx.chrono !== false) ocupadas.push(...fechasChrono(texto, ref, ocupadas));
  if (ctx.reconocedor) ocupadas.push(...sugerenciasReconocedor(ctx.reconocedor, texto, ref, ocupadas));
  return ocupadas.sort((a, b) => a.posicion[0] - b.posicion[0]).map(t => {
    const posicion = t.posicion.map(i => posiciones[i]);
    return {...t, posicion, texto: original.slice(...posicion)};
  });
}

module.exports = {
  ZONA, normal: norm, normalizar: norm, referencia, extraerTiempos, completarRegla,
  resolverReloj, periodoDe, cantidades, sumar, validDate, validTime, min, hhmm,
};
