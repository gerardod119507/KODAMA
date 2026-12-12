'use strict';

const {leerRegla} = require('./recurrencia.cjs');

const ZONA = 'America/La_Paz';
const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const PATRON_DIA = '(?:domingos?|lunes|martes|miercoles|jueves|viernes|sabados?)';
const PATRON_MES = '(?:' + MESES.join('|') + ')';
const PATRON_PERIODO = '(?:(?:de|por|en) la (?:manana|tarde|noche|madrugada)|del mediodia|[ap]\\s*\\.?\\s*m\\b\\.?)';
const FESTIVOS = {'navidad': [12, 25], 'nochebuena': [12, 24], 'ano nuevo': [1, 1]};
const formatoFecha = new Intl.DateTimeFormat('es-BO', {timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long'});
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
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

function referencia(ahora) {
  const p = Object.fromEntries(HOY.formatToParts(ahora).map(x => [x.type, x.value]));
  const hoy = iso(p.year, p.month, p.day);
  const hora = p.hour + ':' + p.minute;
  return {hoy, hora};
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
const DIA_DEL_MES = '(?:primer[oa]?|1(?:er|ro|º|°)|' + NUMERO + ')';
const ANIO_DESPUES = '(?:\\s+(?:de|del)(?:\\s+ano)?\\s+(\\d{4}))?';

function numero(texto) {
  return /^\d+$/.test(texto) ? Number(texto) : NUMEROS.get(texto);
}

function numeroDeDia(texto) {
  return /^(?:primer|1(?:er|ro|º|°))/.test(texto) ? 1 : numero(texto);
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

function reservarFestivos(texto, ref, reservar) {
  const nombre = '(navidad|noche\\s?buena|ano nuevo)';
  const patron = new RegExp('\\b(?:(' + NUMERO + ')\\s+dias?\\s+(antes|despues)\\s+d(?:e|el)\\s+' +
    '(?:(?:la|el dia de)\\s+)?)?' + nombre + '(?:\\s+(?:(?:de|del)(?:\\s+ano)?\\s+)?(\\d{4}))?\\b', 'g');
  for (const m of texto.matchAll(patron)) {
    const clave = m[3].replace('noche buena', 'nochebuena');
    const [mes, dia] = FESTIVOS[clave];
    const anio = Number(m[4] || ref.hoy.slice(0, 4));
    const offset = m[1] ? numero(m[1]) * (m[2] === 'antes' ? -1 : 1) : 0;
    const fecha = sumar(iso(anio, mes, dia), offset);
    const siguiente = fecha && !m[4] && fecha < ref.hoy ? sumar(iso(anio + 1, mes, dia), offset) : fecha;
    reservar(m, siguiente, {festivo: clave, anioDicho: Boolean(m[4])});
  }
}

function conciliarFechaYDía(texto, fechas) {
  const ordenadas = fechas.slice().sort((a, b) => a.posicion[0] - b.posicion[0]);
  const salida = [];
  for (let i = 0; i < ordenadas.length; i++) {
    const a = ordenadas[i];
    const b = ordenadas[i + 1];
    const sonDistintas = b && (a.dia === undefined) !== (b.dia === undefined);
    if (!sonDistintas || !a.fecha || !b.fecha ||
        !/^\s*,?\s*(?:(?:en|el|la|dia|fecha)\s+)*$/.test(texto.slice(a.posicion[1], b.posicion[0]))) {
      salida.push(a);
      continue;
    }
    const [semanal, concreta] = a.dia === undefined ? [b, a] : [a, b];
    if (!concreta.calendario && !concreta.festivo) {
      salida.push(a);
      continue;
    }
    const posicion = [a.posicion[0], b.posicion[1]];
    if (civil(concreta.fecha).getUTCDay() === semanal.dia) {
      salida.push({...concreta, posicion});
    } else {
      const fechaOpciones = [semanal.fecha, concreta.fecha];
      const opciones = fechaOpciones.map(f => formatoFecha.format(civil(f)));
      salida.push(entidad('fecha', ...posicion, {
        conflictoFecha: true, fechaOpciones,
        problema: 'Las dos fechas no coinciden. ¿Quieres el ' + opciones[0] + ' o el ' + opciones[1] + '?',
      }));
    }
    i++;
  }
  return salida;
}

function extraerFechas(texto, ref) {
  const fechas = [];
  const reservar = (m, valor, detalle = {}) => {
    const propuesta = {...fechaEntidad(m.index, m.index + m[0].length, valor, ref.hoy), ...detalle};
    if (!fechas.some(f => solapa(f, propuesta))) fechas.push(propuesta);
  };
  for (const m of texto.matchAll(/\b(\d{4})-(\d\d)-(\d\d)\b/g)) {
    reservar(m, iso(m[1], m[2], m[3]), {calendario: true, anioDicho: true});
  }
  for (const m of texto.matchAll(/\b(\d{1,2})([/.-])(\d{1,2})(?:\2(\d{4}|\d{2}))?\b/g)) {
    // Una fracción con punto o guion requiere año. Evita tratar horas o rangos
    // dictados con puntuación como fechas numéricas.
    if (m[2] !== '/' && !m[4]) continue;
    const anio = m[4]?.length === 2 ? 2000 + Number(m[4]) : m[4] || ref.hoy.slice(0, 4);
    reservar(m, iso(anio, m[3], m[1]), {calendario: true, anioDicho: Boolean(m[4])});
  }
  const fechaConAnioAntes = new RegExp('\\b(?:(?:el\\s+)?ano\\s+)?(\\d{4})\\s+(?:el\\s+)?(?:dia\\s+)?(' +
    DIA_DEL_MES + ')\\s+de\\s+(' + PATRON_MES + ')\\b', 'g');
  for (const m of texto.matchAll(fechaConAnioAntes)) {
    reservar(m, iso(m[1], MESES.indexOf(m[3]) + 1, numeroDeDia(m[2])), {calendario: true, anioDicho: true});
  }
  const fechaEnPalabras = new RegExp('\\b(' + DIA_DEL_MES + ')\\s+de\\s+(' + PATRON_MES + ')' + ANIO_DESPUES + '\\b', 'g');
  for (const m of texto.matchAll(fechaEnPalabras)) {
    reservar(m, iso(m[3] || ref.hoy.slice(0, 4), MESES.indexOf(m[2]) + 1, numeroDeDia(m[1])),
      {calendario: true, anioDicho: Boolean(m[3])});
  }
  reservarFestivos(texto, ref, reservar);
  const relativos = {
    'anteayer': -2, 'antes de ayer': -2, 'ayer': -1, 'hoy': 0,
    'esta manana': 0, 'esta tarde': 0, 'esta noche': 0, 'manana': 1, 'pasado manana': 2,
  };
  for (const m of texto.matchAll(/\b(antes de ayer|anteayer|pasado manana|ayer|hoy|esta (?:manana|tarde|noche)|manana)\b/g)) {
    if (m[1] === 'manana' && /\b(?:(?:de|en|por|a) la|esta) $/.test(texto.slice(0, m.index))) continue;
    reservar(m, sumar(ref.hoy, relativos[m[1]]));
  }
  const desplazamiento = new RegExp('\\b(dentro de|en|hace)\\s+(' + NUMERO + ')\\s+(dias?|semanas?)\\b', 'g');
  for (const m of texto.matchAll(desplazamiento)) {
    const n = numero(m[2]);
    const dias = n * (m[3].startsWith('semana') ? 7 : 1);
    reservar(m, sumar(ref.hoy, m[1] === 'hace' ? -dias : dias));
  }

  // Se aplica el calificador de semana a los días de la misma cláusula.
  const semana = /\b(?:(siguiente|proxima) semana|semana (siguiente|proxima|que viene)|(esta) semana|semana (actual))\b/g;
  const separador = /[.;!?]|\b(?:luego|despues|finalmente|a continuacion|por ultimo)\b|\by\s+(?:para|con)\s+(?!(?:amb[oa]s|todas?|todos?|l[oa]s dos)\b)/g;
  const cortes = [-1, ...[...texto.matchAll(separador)].map(m => m.index), texto.length];
  const calificadores = [...texto.matchAll(semana)];
  // «el jueves 17», «el sábado 19»: día de la semana con número, sin mes. Se toma la
  // próxima fecha con ese número solo si cae en ese día; si no, queda la regla de siempre.
  const diaConNumero = new RegExp('\\b(' + PATRON_DIA + ')\\s+(\\d{1,2})\\b(?!\\s*(?::|h\\b|horas?\\b|minutos?\\b|y\\s+(?:media|cuarto)|(?:a|hasta|-)\\s*\\d|de\\s+' + PATRON_MES + '|de la|clases?))', 'g');
  for (const m of texto.matchAll(diaConNumero)) {
    const n = Number(m[2]);
    if (n < 1 || n > 31) continue;
    const [y, mo] = ref.hoy.split('-').map(Number);
    let fecha = iso(y, mo, n);
    if (!validDate(fecha) || fecha < ref.hoy) fecha = mo === 12 ? iso(y + 1, 1, n) : iso(y, mo + 1, n);
    const dia = DIAS.indexOf(m[1].replace(/^(sabado|domingo)s$/, '$1'));
    if (validDate(fecha) && civil(fecha).getUTCDay() === dia) reservar(m, fecha, {calendario: true});
  }
  const dias = new RegExp('\\b(?:(proximo|siguiente)\\s+)?(' + PATRON_DIA + ')\\b', 'g');
  for (const m of texto.matchAll(dias)) {
    const posicion = m.index;
    const inicio = cortes.findLast(corte => corte < posicion);
    const fin = cortes.find(corte => corte > posicion);
    const calificador = calificadores.find(s => s.index > inicio && s.index < fin);
    const modificador = calificador ? (calificador[3] || calificador[4] ? 'esta' : 'siguiente') : m[1] ? 'proximo' : '';
    const dia = DIAS.indexOf(m[2].replace(/^(sabado|domingo)s$/, '$1'));
    const propuesta = entidad('fecha', posicion, posicion + m[0].length,
      {...fechaSemana(dia, ref, modificador), dia, semanaExplicita: Boolean(modificador)});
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
  return conciliarFechaYDía(texto, fechas);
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
  const periodoVerbal = periodo && /[a-z]{3}/.test(m[4]) ? periodo : null;
  const medianoche = hora === 12 && /\bnoche\b/.test(m[4] || '');
  const clase = /\b(?:hasta|termin\w*|finaliz\w*|acab\w*|conclu\w*)\b/.test(cue) ? 'fin' :
    /^(?:de|desde)\s/.test(cue) ? 'desde' : 'inicio';
  // El de una fecha o duración y una cantidad sin unidad horaria no son horas.
  const antes = texto.slice(0, index);
  const despues = texto.slice(fin);
  if (/^\s*(?:semanas?|meses?|dias?|clases?|sesiones?|(?:nuev[oa]\s+)?(?:alumn[oa]s?|estudiantes?))\b/.test(despues) &&
      !m[2] && !m[3] && !periodo) return null;
  if (!cue && !m[2] && !periodo && !/^\s*$/.test(antes)) return null;
  const explicito = hora > 12 || hora === 0 || /^0\d$/.test(m[1]) || hora === 12 && m[2] !== undefined;
  return {index, cursor, fin, clase, periodo, periodoVerbal, hora, minuto, medianoche, explicito};
}

function salidaReloj(reloj, periodo, campo) {
  const {hora, minuto} = reloj;
  const literal = {hora, minuto};
  if (hora > 23 || minuto > 59) return {problema: '¿Cuál es la hora correcta? El horario indicado no es válido.'};
  const elegido = reloj.medianoche ? 'am' : reloj.periodo || periodo;
  if (elegido) {
    const valor = resolverReloj(literal, elegido);
    const clave = campo === 'inicio' ? 'periodoInicio' : 'periodoFin';
    return valor ? {[campo]: valor, [clave]: elegido} : {problema: '¿Cuál es la hora correcta? El horario y el período se contradicen.'};
  }
  if (reloj.explicito) return {[campo]: hhmm(hora * 60 + minuto)};
  const clave = campo === 'inicio' ? 'relojInicio' : 'relojFin';
  return {[clave]: literal, pendiente: 'ampm'};
}

const marcaCorreccion = /^\s*,?\s*(?:perdon(?:ame)?|digo|quise decir|mejor(?: dicho)?|no(?:,?\s+mejor)?|corrijo|o mejor)\s*,?\s*$/;

function corregirFin(relojes, texto) {
  const resultado = [];
  for (const lectura of relojes) {
    const anterior = resultado.at(-1);
    const intervalo = anterior ? texto.slice(anterior.fin, lectura.index) : '';
    const repetida = lectura.index === lectura.cursor && lectura.periodo && lectura.hora === anterior?.hora &&
      /^\s+$/.test(intervalo);
    if (anterior?.clase === 'fin' && (repetida || marcaCorreccion.test(intervalo))) {
      resultado[resultado.length - 1] = {...lectura, clase: 'fin', index: anterior.index};
    } else {
      resultado.push(lectura);
    }
  }
  return resultado;
}

function corregirInicio(relojes, texto) {
  return relojes.filter((actual, i) => {
    const desde = relojes[i + 1];
    const hasta = relojes[i + 2];
    if (actual.clase !== 'inicio' || desde?.clase !== 'desde' || !hasta) return true;
    const previo = texto.slice(actual.fin, desde.index);
    return !(/^\s*$/.test(texto.slice(desde.fin, hasta.index)) &&
      (marcaCorreccion.test(previo) || /^\s*$/.test(previo) && actual.hora === desde.hora && actual.minuto === desde.minuto));
  });
}

function solicitarConfirmacion(datos, reloj) {
  const finPropuesto = datos.fin;
  const relojFin = {hora: reloj.hora, minuto: reloj.minuto};
  const minuto = reloj.minuto ? ':' + pad(reloj.minuto) : '';
  const valor = (reloj.hora % 12 || 12) + minuto;
  const segundoPeriodo = reloj.hora % 12 < 7 ? 'tarde' : 'noche';
  const pregunta = '¿Termina a las ' + valor + ' de la mañana o a las ' + valor + ' de la ' + segundoPeriodo + '?';
  delete datos.fin;
  Object.assign(datos, {relojFin, finPropuesto, confirmaDuracion: true, pendiente: 'ampm',
    problema: 'La clase duraría más de cuatro horas. ' + pregunta});
}

function extraerHoras(texto, bloqueados) {
  const todos = [];
  const cues = /\b(?:(?:(?:va\s+a|debe)\s+)?(?:(?:(?:termina|finaliza|acaba)(?:ra?)?|concluye|concluira?)\s+(?:a\s+)?|dura(?:ra?)?\s+hasta\s+)(?:las?\s+)?|(?:a|de|desde|hasta)(?:\s+(?:las?|el))?\s+)/g;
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
  const relojes = corregirInicio(corregirFin(todos, texto), texto);
  for (let i = 0; i < relojes.length; i++) {
    const a = relojes[i];
    const b = relojes[i + 1];
    const entre = b ? texto.slice(a.fin, b.index) : '';
    const unido = b && !bloqueados.some(x => x.posicion[0] >= a.fin && x.posicion[1] <= b.index);
    const esRango = unido && a.clase !== 'fin' &&
      (a.clase === 'desde' && /^\s*$/.test(entre) ||
       b.clase === 'fin' && /^\s*(?:y\s+)?$/.test(entre) ||
       /^\s*[-–—]\s*$/.test(entre) && Boolean(entre.trim()) ||
       /^\s*[-–—]/.test(texto.slice(b.index, b.fin)));
    if (esRango) {
      const mismoPeriodo = b.periodo && !a.explicito ? b.periodo : null;
      const inicio = salidaReloj(a, mismoPeriodo, 'inicio');
      const finConPeriodoAnterior = !b.periodo && !b.explicito && a.periodoVerbal
        ? resolverReloj(b, a.periodoVerbal) : null;
      const periodoHeredado = inicio.inicio && finConPeriodoAnterior && finConPeriodoAnterior > inicio.inicio ? a.periodoVerbal : null;
      const datos = {...inicio, ...salidaReloj(b, periodoHeredado, 'fin')};
      if (datos.inicio && datos.fin && datos.fin <= datos.inicio) {
        delete datos.fin;
        datos.problema = '¿A qué hora termina? El fin debe ser posterior al inicio.';
      } else if (datos.inicio && datos.fin && min(datos.fin) - min(datos.inicio) > 240 &&
          b.hora >= 1 && b.hora <= 11 && !b.explicito && resolverReloj(b, 'am') > datos.inicio) {
        solicitarConfirmacion(datos, b);
      }
      horas.push(entidad('rango', a.index, b.fin, datos));
      i++;
      continue;
    }
    // Un período final compartido también puede cerrar una lista de horas.
    let periodo = null;
    if (!a.explicito && !a.periodo && a.clase === 'inicio') {
      let anterior = a;
      for (const siguiente of relojes.slice(i + 1)) {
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

function inicioDeMes(mes, anioDicho, hoy) {
  const numeroMes = MESES.indexOf(mes);
  let anio = Number(anioDicho || hoy.slice(0, 4));
  if (!anioDicho && numeroMes + 1 < Number(hoy.slice(5, 7))) anio++;
  return new Date(Date.UTC(anio, numeroMes, 1));
}

function limitesDeMes(texto, hoy, finLista) {
  const hastaInicio = new RegExp('\\bhasta\\s+que\\s+(?:(?:sea|empiece|comience|llegue|arranque)\\s+(?:el mes de\\s+)?|(?:entremos|estemos)\\s+en\\s+)(' +
    PATRON_MES + ')(?:\\s+de\\s+(\\d{4}))?\\b').exec(texto);
  if (hastaInicio) {
    const inicio = inicioDeMes(hastaInicio[1], hastaInicio[2], hoy);
    if (!hastaInicio[2] && inicio.toISOString().slice(0, 10) <= hoy) inicio.setUTCFullYear(inicio.getUTCFullYear() + 1);
    return {hasta: sumar(inicio.toISOString().slice(0, 10), -1), marca: hastaInicio};
  }
  let duranteMes = new RegExp('\\b(?:(?:para|en|durante|todo)\\s+(?:(?:el\\s+)?mes\\s+de\\s+)?|' +
    '(?:por\\s+)?(?:lo\\s+que\\s+(?:queda|resta)|el\\s+resto)\\s+de\\s+)(' +
    PATRON_MES + ')(?:\\s+de\\s+(\\d{4}))?\\b').exec(texto);
  if (!duranteMes && finLista !== undefined) {
    duranteMes = new RegExp('^\\s+(?:de|del mes de)\\s+(' + PATRON_MES + ')(?:\\s+de\\s+(\\d{4}))?\\b')
      .exec(texto.slice(finLista));
    if (duranteMes) duranteMes.index += finLista;
  }
  if (!duranteMes) return {};
  const anio = duranteMes[2] || (/\b(?:queda|resta|resto)\b/.test(duranteMes[0]) ? hoy.slice(0, 4) : null);
  const inicio = inicioDeMes(duranteMes[1], anio, hoy);
  const desde = inicio.toISOString().slice(0, 10);
  inicio.setUTCMonth(inicio.getUTCMonth() + 1, 0);
  return {desde, hasta: inicio.toISOString().slice(0, 10), marca: duranteMes};
}

function aniosSueltos(texto, fechas) {
  const mencion = /\b(?:(?:el\s+)?ano\s+|(?:en|para)\s+(?:el\s+)?)(\d{4})\b(?![-/:])/g;
  return [...texto.matchAll(mencion)].filter(m =>
    !fechas.some(f => solapa(f, {posicion: [m.index, m.index + m[0].length]})))
    .map(m => ({tipo: 'anio', anio: Number(m[1]), posicion: [m.index, m.index + m[0].length]}));
}

function periodosDeMes(texto, ref, fechas, anios) {
  const patron = new RegExp('\\b(' + PATRON_MES + ')' + ANIO_DESPUES + '\\b', 'g');
  const cabecera = /\b(?:(?:por|durante|para|en|todo|de|del)\s+(?:(?:el|los)\s+)?(?:(?:mes|meses)\s+de\s+)?|(?:mes|meses)\s+de\s+)\s*$/;
  const enlace = /^\s*(?:(?:,|\by\b|\be\b|\bo\b)\s*(?:tambien\s+)?(?:(?:en|de|del)\s+)?)?$/;
  const meses = [];
  let conflicto = anios.length > 1;
  for (const m of texto.matchAll(patron)) {
    const posicion = [m.index, m.index + m[0].length];
    if (fechas.some(t => solapa(t, {posicion}))) continue;
    const anterior = meses.at(-1);
    const conector = anterior ? texto.slice(anterior.posicion[1], m.index) : '';
    const enLista = anterior && enlace.test(conector);
    const antes = texto.slice(0, m.index);
    if (!enLista && !cabecera.test(antes)) continue;
    const mes = MESES.indexOf(m[1]) + 1;
    const esResto = /\b(?:queda|resta|resto)\s+de\s*$/.test(antes);
    const referenciaAnio = m[2] || (anios.length === 1 ? anios[0].anio : null) || (esResto ? ref.hoy.slice(0, 4) : null);
    const fechaBase = enLista ? anterior.desde : ref.hoy;
    const primerDia = inicioDeMes(m[1], referenciaAnio, fechaBase);
    const desde = primerDia.toISOString().slice(0, 10);
    primerDia.setUTCMonth(mes, 0);
    const hasta = primerDia.toISOString().slice(0, 10);
    if (anterior && !enLista || /\bo\b/.test(conector)) conflicto = true;
    meses.push({tipo: 'mes', mes: desde.slice(0, 7), desde, hasta, posicion});
  }
  return {meses, conflicto};
}

function rangoCalendario(texto, fechas, hoy) {
  const tipo = 'rango';
  const crear = (posicion, desde, hasta, usadas) => ({tipo, desde, hasta, posicion, usadas});
  const mismoMes = new RegExp('\\b(?:del|desde(?:\\s+el)?)\\s+(?:dia\\s+)?(' + DIA_DEL_MES + ')\\s+' +
    '(?:al|a(?:\\s+el)?|hasta(?:\\s+el)?)\\s+(?:dia\\s+)?(' + DIA_DEL_MES + ')\\s+de\\s+(' + PATRON_MES + ')' +
    ANIO_DESPUES + '\\b').exec(texto);
  if (mismoMes) {
    const posicion = [mismoMes.index, mismoMes.index + mismoMes[0].length];
    const mes = MESES.indexOf(mismoMes[3]) + 1;
    const anio = mismoMes[4] || hoy.slice(0, 4);
    return crear(posicion, iso(anio, mes, numeroDeDia(mismoMes[1])), iso(anio, mes, numeroDeDia(mismoMes[2])),
      fechas.filter(f => solapa(f, {posicion})));
  }
  const dias = fechas.filter(f => f.calendario || f.festivo || f.fecha && f.dia === undefined);
  for (let i = 1; i < dias.length; i++) {
    const [a, b] = dias.slice(i - 1, i + 1);
    const entrada = /\b(?:del?|desde(?:\s+el)?)\s+(?:dia\s+)?$/.exec(texto.slice(0, a.posicion[0]));
    if (!entrada || !/^\s+(?:al|a(?:\s+el)?|hasta(?:\s+el)?)\s+(?:dia\s+)?$/.test(texto.slice(a.posicion[1], b.posicion[0]))) continue;
    let hasta = b.fecha;
    if (a.fecha && hasta && hasta < a.fecha && !b.anioDicho && b.calendario && hasta.slice(5, 7) < a.fecha.slice(5, 7)) {
      hasta = String(Number(a.fecha.slice(0, 4)) + 1) + hasta.slice(4);
    }
    return crear([entrada.index, b.posicion[1]], a.fecha, hasta, [a, b]);
  }
  return null;
}

function agruparDiasYHoras(dias, horarios) {
  if (horarios.length <= 1) return [{dias, horario: horarios[0]}];
  const grupos = [];
  let acumulados = [];
  for (const [i, dia] of dias.entries()) {
    acumulados.push(dia);
    const limite = dias[i + 1]?.posicion[0] ?? Infinity;
    const horas = horarios.filter(h => h.posicion[0] > dia.posicion[0] && h.posicion[0] < limite);
    if (!horas.length) continue;
    if (horas.length > 1 && acumulados.length > 1) return null;
    for (const horario of horas) grupos.push({dias: acumulados, horario});
    acumulados = [];
  }
  return acumulados.length || grupos.length !== horarios.length ? null : grupos;
}

function recurrenciasDeCalendario(texto, ref, fechas, horarios) {
  const anios = aniosSueltos(texto, fechas);
  const rango = rangoCalendario(texto, fechas, ref.hoy);
  const {meses, conflicto} = periodosDeMes(texto, ref, fechas, anios);
  if (!rango && !meses.length) {
    if (!anios.length) return null;
    return {fechas: [...fechas, ...anios.map(a => entidad('fecha', ...a.posicion, {
      cobertura: [a], problema: '¿En qué día y mes del ' + a.anio + ' será la clase?',
    }))], recurrencias: []};
  }
  const dias = fechas.filter(f => f.dia !== undefined).sort((a, b) => a.posicion[0] - b.posicion[0]);
  const {usadas, ...rangoCobertura} = rango || {};
  const cobertura = rango ? [rangoCobertura, ...meses, ...anios] : [...meses, ...anios];
  const [inicio, fin] = [Math.min(...cobertura.map(t => t.posicion[0])), Math.max(...cobertura.map(t => t.posicion[1]))];
  const fechasRestantes = fechas.filter(f => !usadas?.includes(f) && !dias.includes(f));
  if (!dias.length) {
    if (rango) return {fechas: fechasRestantes, recurrencias: [entidad('recurrencia', inicio, fin, {
      cobertura, pendiente: 'fin_recurrencia', problema: '¿Qué días se repiten las clases en ese rango?',
    })]};
    return {fechas: [...fechasRestantes, entidad('fecha', inicio, fin, {
      cobertura, problema: '¿En qué día de ese mes será la clase?',
    })], recurrencias: []};
  }
  const periodos = (rango ? [rango] : meses).map(p => ({desde: p.desde < ref.hoy ? ref.hoy : p.desde, hasta: p.hasta}))
    .filter(p => validDate(p.desde) && validDate(p.hasta) && p.desde <= p.hasta)
    .sort((a, b) => a.desde.localeCompare(b.desde));
  const aviso = rango?.desde && rango.desde < ref.hoy
    ? 'El rango comenzaba el ' + rango.desde + '. La propuesta empieza hoy, ' + ref.hoy + '.' : null;
  const grupos = agruparDiasYHoras(dias, horarios);
  const motivo = !grupos ? '¿Qué horario corresponde a cada día de la serie?' :
    conflicto || rango && meses.length ? '¿Cuál es el período en el que quieres repetir las clases?' :
    !periodos.length ? '¿En qué fechas futuras quieres repetir las clases?' : null;
  const alternativas = grupos || [{dias}];
  const recurrencias = alternativas.map((grupo, i) => {
    const desde = grupo.dias[0].posicion[0];
    const finDias = grupo.dias.at(-1).posicion[1];
    const hasta = Math.max(finDias, grupo.horario?.posicion[1] ?? finDias);
    const regla = periodos.length ? JSON.stringify({desde: periodos[0].desde,
      dias: grupo.dias.map(t => t.dia), semanas: null, hasta: null, periodos}) : null;
    return entidad('recurrencia', desde, hasta, {
      regla, cobertura, ...(aviso ? {aviso} : {}),
      clausula: [i === 0 ? 0 : desde, alternativas[i + 1]?.dias[0].posicion[0] ?? texto.length],
      ...(grupo.horario ? {posicionHorario: grupo.horario.posicion} : {}),
      ...(motivo ? {pendiente: 'fin_recurrencia', problema: motivo} : {}),
    });
  });
  return {fechas: fechasRestantes, recurrencias};
}

function agregarRecurrencia(texto, ref, fechas) {
  const marca = new RegExp('\\b(?:cada(?:\\s+dia)?|(?:todos\\s+)?los(?:\\s+dias)?)\\s+(?=' + PATRON_DIA + '\\b)').exec(texto);
  const repeticion = /\b(?:y\s+(?:asi|lo mismo)|de la misma manera|esta semana(?:\s*,?\s*y)?\s+la[s]?\s+(?:siguiente[s]?|subsiguiente[s]?))\b/.exec(texto);
  const {semanas, fechaLimite} = limites(texto, fechas.filter(f => !marca || f.posicion[0] > marca.index));
  let mes = limitesDeMes(texto, ref.hoy);
  const semanasExplicitas = semanas && /\b(?:por|durante)\s*$/.test(texto.slice(0, semanas.index));
  if (!marca && !repeticion && !semanasExplicitas && !mes.marca) return {fechas};
  const dias = fechas.filter(f => (f.dia !== undefined || !marca && f.fecha && !f.pendiente) &&
    (!marca || f.posicion[0] >= marca.index + marca[0].length) && f !== fechaLimite &&
    (!repeticion || f.posicion[0] < repeticion.index)).sort((a, b) => a.posicion[0] - b.posicion[0]);
  if (!dias.length) {
    const indicio = marca || repeticion || (semanasExplicitas ? semanas : null);
    return indicio ? {fechas, recurrencia: entidad('recurrencia', indicio.index, indicio.index + indicio[0].length,
      {pendiente: 'fin_recurrencia', problema: '¿Qué días quieres repetir las clases?'})} : {fechas};
  }
  // Un «hasta el martes» delimita y no añade otro día a la repetición.
  const diasRegla = [dias[0]];
  for (const f of dias.slice(1)) {
    const anterior = diasRegla.at(-1);
    const enlace = texto.slice(anterior.posicion[1], f.posicion[0]);
    if (!/^\s*,?\s*(?:[ye]\s+)?(?:(?:cada|los?|el)\s*)?$/.test(enlace)) break;
    diasRegla.push(f);
  }
  if (!mes.marca && marca) mes = limitesDeMes(texto, ref.hoy, diasRegla.at(-1).posicion[1]);
  const listaSemanas = /\besta semana\b/.test(texto) && /\bla siguiente\b/.test(texto) && !/\blas siguientes\b/.test(texto)
    ? (/\bla subsiguiente\b/.test(texto) ? 3 : 2) : null;
  const semanaAnclada = /\b(?:siguiente|proxima) semana\b|\bsemana (?:siguiente|proxima|que viene)\b/.test(texto) ||
    !marca && diasRegla.every(dia => /^(?:siguiente|proximo)\b/.test(texto.slice(...dia.posicion)));
  const diaDeSemana = (civil(ref.hoy).getUTCDay() + 6) % 7;
  const siguienteLunes = sumar(ref.hoy, 7 - diaDeSemana);
  const primeraExplicita = diasRegla.filter(f => f.dia === undefined).map(f => f.fecha).sort()[0];
  const desde = [ref.hoy, semanaAnclada && siguienteLunes, mes.desde, primeraExplicita].filter(Boolean).sort().at(-1);
  const limiteEnumerado = listaSemanas ? sumar(ref.hoy, listaSemanas * 7 - diaDeSemana - 1) : null;
  const hasta = fechaLimite?.fecha || mes.hasta || (!semanas && limiteEnumerado) || null;
  const numeroSemanas = semanas && !hasta ? numero(semanas[1]) : null;
  const limitesEnConflicto = (semanas && (fechaLimite || mes.hasta)) || (fechaLimite && mes.hasta);
  const invalido = limitesEnConflicto || fechaLimite && (!fechaLimite.fecha || fechaLimite.pendiente) || hasta && hasta < desde;
  const regla = JSON.stringify({desde, dias: diasRegla.map(f => f.dia ?? civil(f.fecha).getUTCDay()), semanas: numeroSemanas, hasta});
  const fin = Math.max(diasRegla.at(-1).posicion[1], semanas ? semanas.index + semanas[0].length : 0,
    fechaLimite?.posicion[1] || 0, mes.marca ? mes.marca.index + mes.marca[0].length : 0, repeticion?.index || 0);
  const recurrencia = entidad('recurrencia', marca?.index ?? diasRegla[0].posicion[0], fin, {
    regla, ...(!numeroSemanas && !hasta || invalido ? {pendiente: 'fin_recurrencia'} : {}),
    ...(invalido ? {problema: '¿Cuántas semanas o hasta qué fecha futura quieres repetir las clases?'} : {}),
  });
  const fechasRestantes = fechas.filter(f => !diasRegla.includes(f) && f !== fechaLimite && !f.semana);
  return {fechas: fechasRestantes, recurrencia};
}

function rangosDeDias(texto, fechas) {
  const salida = [];
  const dias = fechas.slice().sort((a, b) => a.posicion[0] - b.posicion[0]);
  for (let i = 0; i < dias.length; i++) {
    const inicio = dias[i];
    const fin = dias[i + 1];
    if (inicio.dia != null && fin?.dia != null && /\b(?:de|desde)(?: el)?\s+$/.test(texto.slice(0, inicio.posicion[0])) &&
        /^\s+(?:a|hasta)(?: el)?\s+$/.test(texto.slice(inicio.posicion[1], fin.posicion[0]))) {
      const intervalo = (fin.dia - inicio.dia + 7) % 7;
      for (let dia = 0; dia <= intervalo; dia++) {
        salida.push(entidad('fecha', inicio.posicion[0], fin.posicion[1], {
          fecha: sumar(inicio.fecha, dia), ...(inicio.pendiente ? {pendiente: inicio.pendiente} : {}),
        }));
      }
      i++;
    } else {
      salida.push(inicio);
    }
  }
  return salida;
}

function moverTiempo(t, convertir) {
  const mover = campo => t[campo]?.map(convertir);
  return {...t, posicion: mover('posicion'),
    ...(t.clausula ? {clausula: mover('clausula')} : {}),
    ...(t.posicionHorario ? {posicionHorario: mover('posicionHorario')} : {}),
    ...(t.cobertura ? {cobertura: t.cobertura.map(e => ({...e, posicion: e.posicion.map(convertir)}))} : {}),
  };
}

function recurrenciasYFechas(texto, ref, fechas, horas) {
  const cortes = [0, ...[...texto.matchAll(/\b(?:luego|despues|finalmente|a continuacion|por ultimo|y\s+otr[oa])\b/g)].map(m => m.index), texto.length];
  const resultado = [];
  for (let i = 1; i < cortes.length; i++) {
    const desde = cortes[i - 1];
    const hasta = cortes[i];
    const segmento = texto.slice(desde, hasta);
    const propias = lista => lista.filter(f => f.posicion[0] >= desde && f.posicion[0] < hasta)
      .map(t => moverTiempo(t, p => p - desde));
    const dias = propias(fechas);
    const calendario = recurrenciasDeCalendario(segmento, ref, dias, propias(horas));
    const repeticion = calendario || agregarRecurrencia(segmento, ref, dias);
    const entidades = rangosDeDias(segmento, repeticion.fechas);
    if (repeticion.recurrencia) entidades.push({...repeticion.recurrencia, clausula: [0, segmento.length]});
    if (repeticion.recurrencias) entidades.push(...repeticion.recurrencias);
    resultado.push(...entidades.map(t => moverTiempo(t, p => p + desde)));
  }
  return resultado;
}

function completarRegla(regla, textoOriginal, ctx) {
  const datos = leerRegla(regla);
  const texto = norm(textoOriginal);
  const ref = referencia(ctx.ahora);
  const fechas = extraerFechas(texto, ref);
  const {semanas, fechaLimite} = limites(texto, fechas);
  if (semanas && !fechaLimite) return JSON.stringify({...datos, semanas: numero(semanas[1]), hasta: null});
  if (fechaLimite?.fecha && !semanas) return JSON.stringify({...datos, semanas: null, hasta: fechaLimite.fecha});
  const mes = limitesDeMes(texto, ref.hoy);
  if (mes.hasta) return JSON.stringify({...datos, desde: mes.desde && mes.desde > datos.desde ? mes.desde : datos.desde,
    semanas: null, hasta: mes.hasta});
  return null;
}

function extraerTiempos(original, ctx) {
  const ref = referencia(ctx.ahora);
  const {texto, posiciones} = textoConPosiciones(original);
  const fechas = extraerFechas(texto, ref);
  const duraciones = extraerDuraciones(texto);
  const horas = extraerHoras(texto, [...fechas, ...duraciones]);
  const fechasConRecurrencias = recurrenciasYFechas(texto, ref, fechas, horas);
  // Los desplazamientos usan el mismo texto sin marcas; los offsets se
  // traducen al original después de cruzar todas las entidades.
  const ocupadas = [...fechasConRecurrencias, ...duraciones, ...horas];
  return ocupadas.sort((a, b) => a.posicion[0] - b.posicion[0]).map(t => {
    const salida = moverTiempo(t, i => posiciones[i]);
    if (salida.cobertura) salida.cobertura = salida.cobertura.map(e => ({...e, literal: original.slice(...e.posicion)}));
    return {...salida, texto: original.slice(...salida.posicion)};
  });
}

module.exports = {
  ZONA, normal: norm, normalizar: norm, referencia, extraerTiempos, completarRegla,
  resolverReloj, periodoDe, cantidades, sumar, validDate, validTime, min, hhmm,
};
